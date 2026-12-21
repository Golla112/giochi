/**
 * Server HTTP delle slot.
 *
 * Espone solo API: il client e' Vite (in dev con proxy, in produzione da /dist).
 * Tutto il caso di gioco e' qui: il browser riceve risultati, non li calcola.
 */

import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

import { config } from './config.js';
import { GameError } from './errors.js';
import { BET_OPTIONS, MAX_BET, MIN_BET } from './game/resolve.js';
import { gameConfig, gameRTP, verifyOperatorSignature } from './game/service.js';
import { signLaunch, verifyLaunch } from './auth/launch.js';
import { GAME_DEFS, catalog, hasGame } from './games/index.js';
import { VIRTUAL, VIRTUAL_RTP, isWinner, validStake, virtualPublicConfig } from './virtual/math.js';
import { VirtualService } from './virtual/service.js';
import { CASINO_GAMES, CASINO_RTP, CasinoService, casinoPublicConfig, isCasino } from './casino/index.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

// Origini autorizzate a mostrare i giochi in iframe (il sito dello sportsbook).
// Oltre alle origini di default si possono aggiungere altre con EMBED_ORIGINS
// (separate da virgole o spazi, sintassi CSP).
const EMBED_ANCESTORS = Array.from(new Set([
  "'self'",
  'https://bigbet365.vercel.app',
  'https://*.vercel.app',
  'http://localhost:*',
  'http://127.0.0.1:*',
  ...(process.env.EMBED_ORIGINS ?? '').split(/[\s,]+/).filter(Boolean),
])).join(' ');

// ── Header di sicurezza ──────────────────────────────────────────────────────
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', `default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss:; frame-ancestors ${EMBED_ANCESTORS}; base-uri 'self'; form-action 'self'`);
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// ── Rate limiting in memoria (per IP) ────────────────────────────────────────
const rateBuckets = new Map();
function rateLimit({ windowMs, max, keyFn }) {
  return (req, res, next) => {
    const key = keyFn ? keyFn(req) : (req.ip || req.socket?.remoteAddress || 'unknown');
    const now = Date.now();
    let b = rateBuckets.get(key);
    if (!b || now - b.start > windowMs) { b = { start: now, count: 0 }; rateBuckets.set(key, b); }
    b.count += 1;
    if (b.count > max) {
      res.status(429).json({ error: 'Troppe richieste: riprova più tardi', code: 'RATE_LIMITED' });
      return;
    }
    next();
  };
}
// Pulizia periodica per evitare leak di memoria.
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of rateBuckets) if (now - b.start > 10 * 60_000) rateBuckets.delete(k);
}, 60_000).unref();

const rlSpin = rateLimit({ windowMs: 60_000, max: 120 });
const rlSession = rateLimit({ windowMs: 60_000, max: 30 });
const rlTopup = rateLimit({ windowMs: 60_000, max: 10 });

/** Configurazioni pubbliche, una per gioco, calcolate una volta all'avvio. */
const CONFIGS = new Map();
for (const def of GAME_DEFS) CONFIGS.set(def.id, gameConfig(def.id));
CONFIGS.set('vfootball', virtualPublicConfig());
for (const g of CASINO_GAMES) CONFIGS.set(g.id, casinoPublicConfig(g.id));

/** Un solo campionato virtuale per processo: tutti i client vedono la stessa partita. */
const virtual = new VirtualService();

/** Tavoli del casinò: round in corso per sessione, saldo sullo store. */
let casino = null;

const DEFAULT_GAME = GAME_DEFS[0].id;

const configFor = (gameId) => CONFIGS.get(hasGame(gameId) ? gameId : DEFAULT_GAME) ?? CONFIGS.get(DEFAULT_GAME);

let store = null;

async function initStore() {
  if (config.databaseUrl) {
    const { PostgresStore } = await import('./store/postgres.js');
    const s = new PostgresStore();
    await s.init();
    console.log('[store] PostgreSQL attivo');
    return s;
  }
  if (!config.allowDemo) {
    throw new Error('DATABASE_URL mancante: in produzione serve un database persistente');
  }
  const { MemoryStore } = await import('./store/memory.js');
  console.log('[store] ATTENZIONE: store in memoria (solo sviluppo). Imposta DATABASE_URL per la persistenza.');
  return new MemoryStore();
}

const sessionPayload = (state) => ({
  sessionId: state.session.id,
  gameId: state.session.game ?? DEFAULT_GAME,
  betCents: state.session.betCents,
  balanceCents: state.player.balanceCents,
  currency: state.player.currency,
  bonus: {
    active: state.bonus.active,
    spinsRemaining: state.bonus.spinsRemaining,
    spinsTotal: state.bonus.spinsTotal,
    multiplier: state.bonus.multiplier,
    winTotalCents: state.bonus.winTotalCents,
    triggeredBy: state.bonus.triggeredBy,
  },
  provablyFair: {
    serverSeedHash: state.session.serverSeedHash,
    clientSeed: state.session.clientSeed,
    nonce: state.session.nonce,
  },
  game: configFor(state.session.game),
});

const handle = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const cleanRef = (v) => String(v ?? '').trim().slice(0, 64);
const cleanKey = (v) => String(v ?? '').trim().slice(0, 80);
const cleanGame = (v) => (hasGame(String(v ?? '')) ? String(v) : DEFAULT_GAME);

app.get('/api/health', (req, res) => {
  res.json({ ok: true, store: config.databaseUrl ? 'postgres' : 'memory', uptime: process.uptime() });
});

/** Catalogo per la lobby. */
app.get('/api/games', (req, res) => {
  res.json({ games: catalog(), defaultGame: DEFAULT_GAME });
});

app.get('/api/config/:game?', (req, res) => {
  res.json(configFor(req.params.game));
});

/** Numeri di gioco per l'operatore: il client non li mostra mai. */
app.get('/api/rtp/:game?', (req, res) => {
  const id = cleanGame(req.params.game);
  if (isCasino(id)) {
    res.json({ game: id, kind: 'casino', note: CASINO_RTP[id] ?? '' });
    return;
  }
  if (id === 'vfootball') {
    res.json({
      game: id,
      kind: 'virtual',
      analytic: VIRTUAL_RTP,
      margin: VIRTUAL.margin,
      markets: ['oneX2', 'dc', 'ou', 'combo'],
      note: 'quota = 1 / (p * (1 + margine)): ogni mercato rende 1/(1+margine) qualunque esito esca',
    });
    return;
  }
  res.json(gameRTP(id));
});

// ── Sessione (demo / integrazione diretta) ──────────────────────────────────
app.post('/api/session', rlSession, handle(async (req, res) => {
  if (!config.allowDemo) {
    throw new GameError(401, 'Le sessioni demo sono disattivate: usa /api/operator/session');
  }
  const playerRef = cleanRef(req.body?.playerRef);
  if (!playerRef) throw new GameError(400, 'playerRef obbligatorio');

  const state = await store.openSession({
    playerRef,
    game: cleanGame(req.body?.game),
    clientSeed: req.body?.clientSeed,
    startingBalanceCents: config.demoBalanceCents,
  });
  res.json(sessionPayload(state));
}));

app.get('/api/session/:id', rlSession, handle(async (req, res) => {
  const state = await store.load(req.params.id);
  res.json(sessionPayload(state));
}));

app.post('/api/session/:id/reveal', rlTopup, handle(async (req, res) => {
  const revealed = await store.reveal(req.params.id);
  res.json(revealed);
}));

// ── Giro ────────────────────────────────────────────────────────────────────
app.post('/api/spin', rlSpin, handle(async (req, res) => {
  const sessionId = cleanRef(req.body?.sessionId);
  if (!sessionId) throw new GameError(400, 'sessionId obbligatorio');

  const betCents = Number(req.body?.betCents);
  if (!BET_OPTIONS.includes(betCents)) {
    throw new GameError(400, `Puntata non valida: usa una di ${BET_OPTIONS.join(', ')} centesimi`);
  }
  if (betCents < MIN_BET || betCents > MAX_BET) throw new GameError(400, 'Puntata fuori range');

  // La chiave di idempotenza e' generata dal server: il client non puo' forzare
  // o riutilizzare chiavi per manipolare la cache degli esiti.
  const idempotencyKey = crypto.randomUUID();

  const result = await store.spin(sessionId, { betCents, idempotencyKey });
  res.json(result);
}));

// ── Demo: ricarica crediti finti ─────────────────────────────────────────────
app.post('/api/demo/topup', rlTopup, handle(async (req, res) => {
  if (!config.allowDemo) throw new GameError(403, 'Disponibile solo in demo');
  const sessionId = cleanRef(req.body?.sessionId);
  const state = await store.load(sessionId);
  const balanceCents = await store.topUp(state.player.id, config.demoBalanceCents);
  res.json({ balanceCents });
}));

// ── Integrazione sportsbook: sessione firmata server-to-server ──────────────
app.post('/api/operator/session', handle(async (req, res) => {
  const playerRef = cleanRef(req.body?.playerRef);
  if (!playerRef) throw new GameError(400, 'playerRef obbligatorio');

  const ok = verifyOperatorSignature({
    playerRef,
    timestamp: req.get('x-operator-ts'),
    signature: req.get('x-operator-signature'),
  });
  if (!ok) throw new GameError(401, 'Firma operatore non valida');

  // In produzione: saldo letto dal wallet dello sportsbook via API.
  const rawBalance = req.body?.balanceCents;
  const operatorBalance = rawBalance !== undefined && rawBalance !== null && rawBalance !== '';
  const startingBalanceCents = operatorBalance ? Number(rawBalance) : config.demoBalanceCents;
  if (!Number.isInteger(startingBalanceCents) || startingBalanceCents < 0) {
    throw new GameError(400, 'balanceCents non valido');
  }

  let state = await store.openSession({
    playerRef,
    game: cleanGame(req.body?.game),
    clientSeed: req.body?.clientSeed,
    startingBalanceCents,
  });

  // Il credito della slot deve essere il saldo del conto. Se il playerRef
  // esisteva gia' (stesso giocatore riaperto), il wallet tiene il saldo di
  // quando e' nato e la slot mostra un credito diverso dal conto: lo
  // riallineiamo al saldo dichiarato dall'operatore.
  if (operatorBalance && state.player.balanceCents !== startingBalanceCents) {
    await store.topUp(state.player.id, startingBalanceCents);
    state = await store.load(state.session.id);
  }
  // Token per aprire *questa* sessione dentro il sito dell'operatore
  // (iframe/componente): scade in 15 minuti e non ricrea nulla al reload.
  res.json({
    ...sessionPayload(state),
    launchToken: signLaunch({ sessionId: state.session.id }, config.operatorSecret),
  });
}));

/**
 * Scambio del launch token: restituisce la sessione gia' creata dall'operatore.
 * Non apre sessioni nuove, quindi ricaricare la pagina non resetta il saldo.
 */
app.post('/api/launch', handle(async (req, res) => {
  const data = verifyLaunch(req.body?.token, config.operatorSecret);
  if (!data?.sessionId) throw new GameError(401, 'Launch token non valido o scaduto');
  const state = await store.load(data.sessionId);
  res.json(sessionPayload(state));
}));

// ── Giochi da tavolo del casinò ─────────────────────────────────────────────
app.get('/api/casino/:game/state', handle(async (req, res) => {
  const game = cleanGame(req.params.game);
  if (!isCasino(game)) throw new GameError(404, 'Gioco non trovato');
  const sessionId = cleanRef(req.query.sessionId);
  if (!sessionId) throw new GameError(400, 'sessionId obbligatorio');
  res.json(await casino.state(sessionId, game));
}));

app.post('/api/casino/:game/start', rlSpin, handle(async (req, res) => {
  const game = cleanGame(req.params.game);
  if (!isCasino(game)) throw new GameError(404, 'Gioco non trovato');
  const sessionId = cleanRef(req.body?.sessionId);
  if (!sessionId) throw new GameError(400, 'sessionId obbligatorio');
  const { betCents, bets, spots } = req.body ?? {};
  res.json(await casino.start(sessionId, game, { betCents, bets, spots }));
}));

app.post('/api/casino/:game/action', rlSpin, handle(async (req, res) => {
  const game = cleanGame(req.params.game);
  if (!isCasino(game)) throw new GameError(404, 'Gioco non trovato');
  const sessionId = cleanRef(req.body?.sessionId);
  if (!sessionId) throw new GameError(400, 'sessionId obbligatorio');
  res.json(await casino.action(sessionId, game, { action: req.body?.action }));
}));

// ── Virtual football ────────────────────────────────────────────────────────

/**
 * Pagamento delle puntate a partita chiusa.
 * Gira al primo poll dopo il fischio finale e anche per i round precedenti:
 * se il client chiude l'app a meta' partita, la puntata viene comunque pagata
 * alla richiesta successiva (nessuna puntata resta 'open' per sempre).
 */
async function settleVirtualRounds(now) {
  const current = virtual.indexAt(now);
  for (const index of [current - 2, current - 1, current]) {
    const round = virtual.roundAt(VIRTUAL.epoch + index * VIRTUAL.cycleMs + 1);
    if (now < round.endAt) continue;
    if (!virtual.claimSettlement(round.id)) continue;
    try {
      const open = await store.virtualOpenBets(round.id);
      for (const bet of open) {
        const won = isWinner(bet, round.score);
        const winCents = won ? Math.round((bet.stakeCents * bet.oddsX1000) / 1000) : 0;
        await store.finishVirtualBet(bet.id, { winCents, status: won ? 'won' : 'lost' });
      }
    } catch (err) {
      virtual.releaseSettlement(round.id);
      throw err;
    }
    virtual.releaseExposure(round.id);
  }
}

const betView = (bet) => ({
  id: bet.id,
  market: bet.market,
  selection: bet.selection,
  label: bet.label,
  oddsX1000: bet.oddsX1000,
  stakeCents: bet.stakeCents,
  winCents: bet.winCents,
  status: bet.status,
});

app.get('/api/virtual/state', handle(async (req, res) => {
  const sessionId = cleanRef(req.query.sessionId);
  const now = Date.now();
  await settleVirtualRounds(now);

  const round = virtual.roundAt(now);
  const state = virtual.publicState(round, now);

  let balanceCents = null;
  let bets = [];
  let lastBets = [];
  if (sessionId) {
    const { player } = await store.load(sessionId);
    balanceCents = player.balanceCents;
    const all = await store.virtualBets(sessionId);
    // giocate dell'evento in corso + quelle aperte sui prossimi eventi
    bets = all.filter((b) => b.roundId === state.id || b.status === 'open').map(betView);
    // gli esiti della partita precedente restano visibili nel round dopo
    lastBets = all
      .filter((b) => b.roundId !== state.id && b.status !== 'open')
      .slice(-3)
      .map(betView);
  }

  res.json({ ...state, bets, lastBets, balanceCents });
}));

app.post('/api/virtual/bet', rlSpin, handle(async (req, res) => {
  const sessionId = cleanRef(req.body?.sessionId);
  if (!sessionId) throw new GameError(400, 'sessionId obbligatorio');

  const stakeCents = Number(req.body?.stakeCents);
  if (!validStake(stakeCents)) {
    throw new GameError(400, `Puntata non valida: da ${VIRTUAL.minStakeCents / 100} € a ${VIRTUAL.maxStakeCents / 100} €`);
  }

  const now = Date.now();
  // si puo' puntare sulla partita corrente e su quelle gia' programmate
  const wanted = cleanRef(req.body?.roundId);
  const round = wanted ? virtual.roundForBet(wanted, now) : virtual.roundAt(now);
  if (!round) throw new GameError(400, 'Evento non disponibile: scegli uno dei prossimi', 'NO_ROUND');
  if (virtual.phaseOf(round, now) !== 'betting') {
    throw new GameError(409, 'Scommesse chiuse: la partita e\' iniziata', 'BETS_CLOSED');
  }

  const pick = virtual.selectionOf(round, String(req.body?.market ?? ''), String(req.body?.selection ?? ''));
  if (!pick) throw new GameError(400, 'Quota inesistente');

  // Rischio del banco: se su questa selezione il banco pagherebbe troppo,
  // l'importo viene limitato (o la quota sospesa). Non cambia l'esito: cambia
  // solo quanto si puo' caricare su una singola quota.
  const selKey = `${pick.market}:${pick.selection}`;
  const maxStakeCents = virtual.maxStakeFor(round.id, selKey, pick.oddsX1000);
  if (maxStakeCents < VIRTUAL.minStakeCents) {
    throw new GameError(409, 'Quota sospesa: limite del banco raggiunto su questa selezione', 'SUSPENDED');
  }
  if (stakeCents > maxStakeCents) {
    const err = new GameError(400, `Limite su questa quota: massimo ${(maxStakeCents / 100).toFixed(2).replace('.', ',')} €`, 'LIMIT');
    err.maxStakeCents = maxStakeCents;
    throw err;
  }

  const { bet, balanceCents } = await store.placeVirtualBet(sessionId, {
    id: crypto.randomUUID(),
    roundId: round.id,
    market: pick.market,
    selection: pick.selection,
    label: pick.label,
    oddsX1000: pick.oddsX1000,
    stakeCents,
  });

  virtual.registerBet(round.id, selKey, stakeCents, pick.oddsX1000);
  res.json({ bet: betView(bet), balanceCents, roundId: round.id });
}));

// ── No indexing: sito scolastico, non commerciale ────────────────────────────
app.use((req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  next();
});

// ── Static (build Vite) ─────────────────────────────────────────────────────
const dist = path.join(process.cwd(), 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(dist, 'index.html'));
  });
}

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status ?? 500;
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({
    error: err.message ?? 'Errore interno',
    code: err.code,
    ...(err.maxStakeCents !== undefined ? { maxStakeCents: err.maxStakeCents } : {}),
  });
});

const server = await (async () => {
  store = await initStore();
  casino = new CasinoService(store);
  if (!config.allowDemo && !config.operatorSecret) {
    console.warn('[security] ATTENZIONE: ALLOW_DEMO=false ma OPERATOR_SECRET non impostato: nessuna sessione creabile.');
  }
  const listener = app.listen(config.port, () => {
    const { port } = listener.address();
    console.log(`[slots] http://localhost:${port}  (${catalog().map((d) => d.id).join(', ')})`);
  });
  return listener;
})();

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
