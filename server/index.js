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
import { gameConfig, gameRTP, verifyOperatorRead, verifyOperatorSignature } from './game/service.js';
import { signLaunch, verifyLaunch } from './auth/launch.js';
import { GAME_DEFS, catalog, hasGame } from './games/index.js';
import { VIRTUAL, VIRTUAL_RTP, isWinner, validStake, virtualPublicConfig } from './virtual/math.js';
import { VirtualService } from './virtual/service.js';
import { CASINO_GAMES, CASINO_RTP, CasinoService, casinoPublicConfig, isCasino } from './casino/index.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

// In produzione (ALLOW_DEMO=false, come su Render) niente eccezioni localhost.
const IS_PROD = process.env.NODE_ENV === 'production' || !config.allowDemo;

// Dietro il proxy di Render: senza questo Express vede per tutti gli utenti lo
// stesso IP interno, e il rate limit diventerebbe un unico contatore condiviso.
// Con trust proxy = 1 (un solo salto fidato) req.ip e' l'IP reale del client.
if (IS_PROD) app.set('trust proxy', 1);

// Origini autorizzate a mostrare i giochi in iframe (il sito dello sportsbook).
// Oltre alle origini di default si possono aggiungere altre con EMBED_ORIGINS
// (separate da virgole o spazi, sintassi CSP). Localhost solo fuori produzione.
const EMBED_ANCESTORS = Array.from(new Set([
  "'self'",
  'https://bigbet365.vercel.app',
  ...(process.env.EMBED_ORIGINS ?? '').split(/[\s,]+/).filter(Boolean),
  ...(IS_PROD ? [] : ['http://localhost:*', 'http://127.0.0.1:*']),
])).join(' ');

// CDN degli asset: se impostata, il browser carica immagini/audio/font dalla CDN.
const ASSET_BASE = (config.assetBaseUrl || '').replace(/\/+$/, '');
let ASSET_ORIGIN = '';
if (ASSET_BASE) {
  try {
    const u = new URL(ASSET_BASE);
    if (u.protocol !== 'https:' && IS_PROD) throw new Error('serve https');
    ASSET_ORIGIN = u.origin;
  } catch {
    console.warn('[cdn] ASSET_BASE_URL non valido, asset serviti da questo server');
  }
}
const assetOriginList = ASSET_ORIGIN ? ` ${ASSET_ORIGIN}` : '';
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${assetOriginList}`,
  `font-src 'self' data:${assetOriginList}`,
  `media-src 'self' data: blob:${assetOriginList}`,
  `connect-src 'self'${assetOriginList}`,
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "object-src 'none'",
  `frame-ancestors ${EMBED_ANCESTORS}`,
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

// ── Header di sicurezza ──────────────────────────────────────────────────────
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', CSP);
  // Niente X-Frame-Options: il gioco vive in iframe sul sito, e solo lì
  // (CSP frame-ancestors limita le origini ammesse).
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Origin-Agent-Cluster', '?1');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// ── Rate limiting in memoria (per IP) ────────────────────────────────────────
// Contatori separati per limite (name): un poll sul virtual non consuma il
// budget degli spin. Limiti tarati per fermare solo script/brute force: un
// utente normale resta molto sotto soglia (es. poll virtual 75/min, spin ~40/min).
const rateBuckets = new Map();
function rateLimit({ name, windowMs, max, keyFn }) {
  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${name}:${keyFn ? keyFn(req) : ip}`;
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

const rlSpin = rateLimit({ name: 'spin', windowMs: 60_000, max: 240 });
const rlPoll = rateLimit({ name: 'poll', windowMs: 60_000, max: 600 });
const rlSession = rateLimit({ name: 'session', windowMs: 60_000, max: 60 });
const rlTopup = rateLimit({ name: 'topup', windowMs: 60_000, max: 30 });
const rlLaunch = rateLimit({ name: 'launch', windowMs: 60_000, max: 60 });
const rlOperator = rateLimit({ name: 'operator', windowMs: 60_000, max: 120 });

/** Launch token già scambiati (monouso): jti -> scadenza in ms. */
const usedLaunchTokens = new Map();
function consumeLaunchJti(data) {
  const now = Date.now();
  for (const [jti, exp] of usedLaunchTokens) if (exp <= now) usedLaunchTokens.delete(jti);
  if (!data?.jti) return false;
  if (usedLaunchTokens.has(data.jti)) return false;
  usedLaunchTokens.set(data.jti, (data.exp ?? 0) * 1000 + 1000);
  return true;
}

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

const sessionPayload = (state, { withToken = false } = {}) => ({
  sessionId: state.session.id,
  gameId: state.session.game ?? DEFAULT_GAME,
  betCents: state.session.betCents,
  balanceCents: state.player.balanceCents,
  currency: state.player.currency,
  ...(withToken ? { sessionToken: state.session.accessToken } : {}),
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

function tokenEquals(a, b) {
  const x = Buffer.from(String(a ?? ''), 'utf8');
  const y = Buffer.from(String(b ?? ''), 'utf8');
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}

/**
 * Verifica il token di sessione (header x-session-token) e restituisce lo stato.
 * Il sessionId da solo non basta più: senza token le API di gioco rifiutano.
 */
async function requireSessionAccess(req, sessionId) {
  if (!sessionId) throw new GameError(400, 'sessionId obbligatorio');
  const state = await store.load(sessionId);
  const token = String(req.get('x-session-token') ?? '').trim();
  if (!state.session.accessToken || !tokenEquals(token, state.session.accessToken)) {
    throw new GameError(401, 'Sessione non autorizzata: token mancante o non valido', 'SESSION_TOKEN');
  }
  return state;
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, store: config.databaseUrl ? 'postgres' : 'memory', uptime: process.uptime() });
});

/** Catalogo per la lobby. */
app.get('/api/games', (req, res) => {
  res.json({ games: catalog(), defaultGame: DEFAULT_GAME, assetBaseUrl: ASSET_ORIGIN ? ASSET_BASE : null });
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
  res.json(sessionPayload(state, { withToken: true }));
}));

app.get('/api/session/:id', rlSession, handle(async (req, res) => {
  const state = await requireSessionAccess(req, cleanRef(req.params.id));
  res.json(sessionPayload(state));
}));

app.post('/api/session/:id/reveal', rlTopup, handle(async (req, res) => {
  const sessionId = cleanRef(req.params.id);
  await requireSessionAccess(req, sessionId);
  if (casino.hasActiveRound(sessionId)) {
    throw new GameError(409, 'Finisci la mano in corso prima di rivelare il seed', 'ROUND_ACTIVE');
  }
  const revealed = await store.reveal(sessionId);
  // Butta scarpe e contatore RNG della sessione: le prossime mani usano il nuovo seed.
  casino.resetRng(sessionId);
  res.json(revealed);
}));

// ── Giro ────────────────────────────────────────────────────────────────────
app.post('/api/spin', rlSpin, handle(async (req, res) => {
  const sessionId = cleanRef(req.body?.sessionId);
  await requireSessionAccess(req, sessionId);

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
  const state = await requireSessionAccess(req, sessionId);
  const balanceCents = await store.topUp(state.player.id, config.demoBalanceCents);
  res.json({ balanceCents });
}));

// ── Integrazione sportsbook: sessione firmata server-to-server ──────────────
app.post('/api/operator/session', rlOperator, handle(async (req, res) => {
  const playerRef = cleanRef(req.body?.playerRef);
  if (!playerRef || !/^[A-Za-z0-9_.:-]{1,64}$/.test(playerRef)) {
    throw new GameError(400, 'playerRef obbligatorio o non valido');
  }
  const game = String(req.body?.game ?? '');
  if (!hasGame(game)) throw new GameError(400, 'Gioco non valido');

  const startingBalanceCents = Number(req.body?.balanceCents);
  if (!Number.isInteger(startingBalanceCents) || startingBalanceCents < 0 || startingBalanceCents > 100_000_000) {
    throw new GameError(400, 'balanceCents non valido');
  }

  const ok = verifyOperatorSignature({
    playerRef,
    game,
    balanceCents: startingBalanceCents,
    timestamp: req.get('x-operator-ts'),
    nonce: req.get('x-operator-nonce'),
    signature: req.get('x-operator-signature'),
  });
  if (!ok) throw new GameError(401, 'Firma operatore non valida');

  let state = await store.openSession({
    playerRef,
    game,
    startingBalanceCents,
  });

  // Allinea il wallet della sessione al saldo dichiarato dall'operatore (firmato).
  if (state.player.balanceCents !== startingBalanceCents) {
    await store.topUp(state.player.id, startingBalanceCents);
    state = await store.load(state.session.id);
  }
  // Token per aprire *questa* sessione dentro il sito dell'operatore (iframe):
  // scade in pochi minuti, e' monouso e non contiene denaro ne' seed.
  res.json({
    ...sessionPayload(state),
    launchToken: signLaunch({ sessionId: state.session.id }, config.operatorSecret),
  });
}));

/** Lettura server-to-server dello stato sessione (usata dal wallet del sito). */
app.get('/api/operator/session/:id', rlOperator, handle(async (req, res) => {
  const sessionId = cleanRef(req.params.id);
  const ok = verifyOperatorRead({
    sessionId,
    timestamp: req.get('x-operator-ts'),
    signature: req.get('x-operator-signature'),
  });
  if (!ok) throw new GameError(401, 'Firma operatore non valida');
  const state = await store.load(sessionId);
  res.json({
    sessionId: state.session.id,
    playerRef: state.player.playerRef,
    game: state.session.game,
    balanceCents: state.player.balanceCents,
  });
}));

/**
 * Scambio del launch token: restituisce la sessione gia' creata dall'operatore
 * più il token di sessione per le API di gioco. Il launch token vale una volta sola.
 */
app.post('/api/launch', rlLaunch, handle(async (req, res) => {
  const data = verifyLaunch(req.body?.token, config.operatorSecret);
  if (!data?.sessionId) throw new GameError(401, 'Launch token non valido o scaduto');
  if (!consumeLaunchJti(data)) throw new GameError(401, 'Launch token gia utilizzato');
  const state = await store.load(data.sessionId);
  res.json(sessionPayload(state, { withToken: true }));
}));

// ── Giochi da tavolo del casinò ─────────────────────────────────────────────
app.get('/api/casino/:game/state', rlPoll, handle(async (req, res) => {
  const game = cleanGame(req.params.game);
  if (!isCasino(game)) throw new GameError(404, 'Gioco non trovato');
  const sessionId = cleanRef(req.query.sessionId);
  await requireSessionAccess(req, sessionId);
  res.json(await casino.state(sessionId, game));
}));

app.post('/api/casino/:game/start', rlSpin, handle(async (req, res) => {
  const game = cleanGame(req.params.game);
  if (!isCasino(game)) throw new GameError(404, 'Gioco non trovato');
  const sessionId = cleanRef(req.body?.sessionId);
  await requireSessionAccess(req, sessionId);
  const { betCents, bets, spots } = req.body ?? {};
  res.json(await casino.start(sessionId, game, { betCents, bets, spots }));
}));

app.post('/api/casino/:game/action', rlSpin, handle(async (req, res) => {
  const game = cleanGame(req.params.game);
  if (!isCasino(game)) throw new GameError(404, 'Gioco non trovato');
  const sessionId = cleanRef(req.body?.sessionId);
  await requireSessionAccess(req, sessionId);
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

app.get('/api/virtual/state', rlPoll, handle(async (req, res) => {
  const sessionId = cleanRef(req.query.sessionId);
  const now = Date.now();
  await settleVirtualRounds(now);

  const round = virtual.roundAt(now);
  const state = virtual.publicState(round, now);

  let balanceCents = null;
  let bets = [];
  let lastBets = [];
  if (sessionId) {
    const { player } = await requireSessionAccess(req, sessionId);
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
  await requireSessionAccess(req, sessionId);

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

// Nessun motore di ricerca deve indicizzare il sito delle slot.
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send('User-agent: *\nDisallow: /\n');
});

// ── Static (build Vite) ─────────────────────────────────────────────────────
// In produzione la pagina si apre SOLO come iframe dal sito (?embed=1&...#launch=).
// Un accesso diretto (browser, crawler, link condiviso) riceve un 403 senza gioco.
const BLOCKED_HTML = `<!doctype html><html lang="it"><head><meta charset="utf-8">
<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
<title>Accesso riservato</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0e0704;color:#cfc6b8;font:16px system-ui,sans-serif;text-align:center}p{opacity:.8}</style>
</head><body><div><h1>Accesso riservato</h1><p>Apri il gioco dal sito.</p></div></body></html>`;

// ── Asset statici: cache e CDN ──────────────────────────────────────────────
// Cartelle di asset "pesanti" (immagini, audio, font). I bundle JS/CSS di Vite
// stanno nella stessa cartella /assets ma sono file con hash: non vanno in CDN.
const ASSET_DIRS = new Set(['games', 'audio', 'casino', 'francesi', 'siciliane']);
const isCdnAsset = (p) => p.startsWith('/assets/') && ASSET_DIRS.has(p.split('/')[2] ?? '');

// Con CDN configurata il processo Node non manda i byte: reindirizza alla CDN.
// In sviluppo (o senza CDN) gli asset restano serviti da qui, con cache lunga.
app.use((req, res, next) => {
  if (!ASSET_ORIGIN || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
  if (!isCdnAsset(req.path)) return next();
  res.redirect(301, `${ASSET_BASE}${req.path}`);
});

app.use('/assets', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
});

const dist = path.join(process.cwd(), 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, {
    index: false,
    etag: true,
    setHeaders: (res, filePath) => {
      const p = filePath.replace(/\\/g, '/');
      if (p.includes('/assets/')) {
        // Bundle con hash: immutabili. Asset pubblici: cache 7 giorni.
        const hashed = /[-.][A-Za-z0-9_-]{8,}\.(?:js|css)$/.test(p);
        res.setHeader('Cache-Control', hashed
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=604800, stale-while-revalidate=86400');
      } else if (p.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    if (IS_PROD && req.query.embed !== '1') {
      res.setHeader('Cache-Control', 'no-store');
      res.status(403).type('html').send(BLOCKED_HTML);
      return;
    }
    // Pagina del gioco: il browser deve ricontrollare sempre l'HTML, che
    // punta ai bundle con hash. Assets e API hanno già la loro cache.
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(dist, 'index.html'));
  });
}

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status ?? 500;
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({
    error: status >= 500 ? 'Errore interno' : (err.message ?? 'Errore'),
    code: err.code,
    ...(err.maxStakeCents !== undefined ? { maxStakeCents: err.maxStakeCents } : {}),
  });
});

const server = await (async () => {
  store = await initStore();
  casino = new CasinoService(store);
  // Mani dei tavoli lasciate in sospeso: dopo l'inattività il banco le chiude
  // da solo (stai automatico) e accredita la vincita anche se il client è chiuso.
  setInterval(() => {
    casino.sweepIdle().catch((err) => console.error('[casino] sweepIdle', err?.message ?? err));
  }, 5000).unref();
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
