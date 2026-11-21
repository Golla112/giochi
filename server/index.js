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
import { GAME_DEFS, catalog, hasGame, isCrash } from './games/index.js';
import { CRASH, crashPublicConfig, msForMultiplier, multiplierAt } from './crash/math.js';
import { crashPointFor, simulateCrash } from './crash/service.js';
import { VIRTUAL, VIRTUAL_RTP, isWinner, validStake, virtualPublicConfig } from './virtual/math.js';
import { VirtualService } from './virtual/service.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

/** Configurazioni pubbliche, una per gioco, calcolate una volta all'avvio. */
const CONFIGS = new Map();
for (const def of GAME_DEFS) CONFIGS.set(def.id, gameConfig(def.id));
CONFIGS.set('aviator', crashPublicConfig());
CONFIGS.set('vfootball', virtualPublicConfig());

/** Un solo campionato virtuale per processo: tutti i client vedono la stessa partita. */
const virtual = new VirtualService();

const DEFAULT_GAME = GAME_DEFS[0].id;
const CRASH_BETS = crashPublicConfig().betOptions;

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
  if (isCrash(id)) {
    res.json({
      game: id,
      kind: 'crash',
      analytic: CRASH.targetRtp,
      edge: CRASH.edge,
      growth: CRASH.growth,
      note: 'incasso a qualunque moltiplicatore vale esattamente 1 - edge',
    });
    return;
  }
  res.json(gameRTP(id));
});

// ── Sessione (demo / integrazione diretta) ──────────────────────────────────
app.post('/api/session', handle(async (req, res) => {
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

app.get('/api/session/:id', handle(async (req, res) => {
  const state = await store.load(req.params.id);
  res.json(sessionPayload(state));
}));

app.post('/api/session/:id/reveal', handle(async (req, res) => {
  const revealed = await store.reveal(req.params.id);
  res.json(revealed);
}));

// ── Giro ────────────────────────────────────────────────────────────────────
app.post('/api/spin', handle(async (req, res) => {
  const sessionId = cleanRef(req.body?.sessionId);
  if (!sessionId) throw new GameError(400, 'sessionId obbligatorio');

  const betCents = Number(req.body?.betCents);
  if (!BET_OPTIONS.includes(betCents)) {
    throw new GameError(400, `Puntata non valida: usa una di ${BET_OPTIONS.join(', ')} centesimi`);
  }
  if (betCents < MIN_BET || betCents > MAX_BET) throw new GameError(400, 'Puntata fuori range');

  const idempotencyKey = cleanKey(req.body?.idempotencyKey) || crypto.randomUUID();

  const result = await store.spin(sessionId, { betCents, idempotencyKey });
  res.json(result);
}));

// ── Demo: ricarica crediti finti ─────────────────────────────────────────────
app.post('/api/demo/topup', handle(async (req, res) => {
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

  const state = await store.openSession({
    playerRef,
    game: cleanGame(req.body?.game),
    clientSeed: req.body?.clientSeed,
    // In produzione: saldo letto dal wallet dello sportsbook via API.
    startingBalanceCents: Number(req.body?.balanceCents ?? config.demoBalanceCents),
  });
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

// ── Crash game (Aviator) ────────────────────────────────────────────────────
/**
 * Un round alla volta per sessione: la puntata si paga al decollo, l'incasso
 * vale il moltiplicatore al momento in cui il server riceve la richiesta.
 */
app.post('/api/crash/start', handle(async (req, res) => {
  const sessionId = cleanRef(req.body?.sessionId);
  if (!sessionId) throw new GameError(400, 'sessionId obbligatorio');

  const betCents = Number(req.body?.betCents);
  if (!CRASH_BETS.includes(betCents)) throw new GameError(400, 'Puntata non valida');

  const state = await store.load(sessionId);
  if (!isCrash(state.session.game)) throw new GameError(400, 'Questa sessione non e\' un crash game');

  const { round, balanceCents } = await store.startCrash(sessionId, {
    betCents,
    crashFor: crashPointFor,
  });

  res.json({
    roundId: round.id,
    startedAt: round.startedAt,
    now: Date.now(),
    betCents: round.betCents,
    balanceCents,
    growth: CRASH.growth,
    minCashoutX100: CRASH.minCashoutX100,
    provablyFair: {
      serverSeedHash: state.session.serverSeedHash,
      clientSeed: state.session.clientSeed,
      nonce: round.nonce,
    },
  });
}));

app.post('/api/crash/cashout', handle(async (req, res) => {
  const sessionId = cleanRef(req.body?.sessionId);
  const roundId = cleanRef(req.body?.roundId);
  if (!sessionId || !roundId) throw new GameError(400, 'sessionId e roundId obbligatori');

  const round = await store.crashRound(sessionId, roundId);
  const elapsed = Math.max(0, Date.now() - round.startedAt);
  // Il click immediato vale il minimo incassabile: sotto quella soglia non si
  // puo' scendere, cosi' non si "incassa a 1.00" senza rischio.
  const serverX100 = Math.max(CRASH.minCashoutX100, Math.floor(multiplierAt(elapsed) * 100));

  // Il client manda il moltiplicatore che aveva A SCHERMO: paga quello, cosi'
  // non capita piu' di premere su 1.20x e sentirsi dire che era gia' volato a
  // 1.25x. Per costruzione non e' un buco: il valore viene tagliato a quello
  // vero del server (non si puo' incassare piu' di quanto valga il volo) e
  // chiedere di meno fa solo incassare meno, quindi non c'e' vantaggio a
  // mentire. L'RTP resta identico: P(crash >= x) = (1 - edge) / x per ogni x.
  const asked = Math.round(Number(req.body?.multiplierX100));
  const multX100 = Number.isFinite(asked)
    ? Math.max(CRASH.minCashoutX100, Math.min(serverX100, asked))
    : serverX100;

  const out = await store.crashCashout(sessionId, roundId, {
    multX100,
    minCashoutX100: CRASH.minCashoutX100,
  });

  res.json({
    busted: Boolean(out.busted),
    already: Boolean(out.already),
    multiplierX100: out.round.cashedX100 ?? multX100,
    crashX100: out.round.crashX100,
    winCents: out.winCents ?? 0,
    balanceCents: out.balanceCents,
    nonce: out.round.nonce,
  });
}));

/**
 * Stato del round mentre e' in volo. Il punto di crash NON esce finche' il
 * round non e' finito: il client non puo' sapere quando vola via.
 */
app.post('/api/crash/state', handle(async (req, res) => {
  const sessionId = cleanRef(req.body?.sessionId);
  const roundId = cleanRef(req.body?.roundId);
  if (!sessionId || !roundId) throw new GameError(400, 'sessionId e roundId obbligatori');

  const round = await store.crashRound(sessionId, roundId);
  const elapsed = Math.max(0, Date.now() - round.startedAt);

  if (round.cashedX100 !== null) {
    res.json({
      flying: false,
      busted: false,
      cashedX100: round.cashedX100,
      winCents: round.winCents,
      balanceCents: (await store.load(sessionId)).player.balanceCents,
    });
    return;
  }

  if (elapsed >= msForMultiplier(round.crashX100 / 100)) {
    const { balanceCents } = await store.settleCrash(sessionId, roundId);
    res.json({ flying: false, busted: true, crashX100: round.crashX100, winCents: 0, balanceCents });
    return;
  }

  res.json({
    flying: true,
    elapsedMs: elapsed,
    multiplierX100: Math.max(CRASH.minCashoutX100, Math.floor(multiplierAt(elapsed) * 100)),
  });
}));

/** Il client chiede com'e' finito un round (dopo il volo o dopo l'incasso). */
app.post('/api/crash/settle', handle(async (req, res) => {
  const sessionId = cleanRef(req.body?.sessionId);
  const roundId = cleanRef(req.body?.roundId);
  if (!sessionId || !roundId) throw new GameError(400, 'sessionId e roundId obbligatori');

  const { round, balanceCents } = await store.settleCrash(sessionId, roundId);
  res.json({
    crashX100: round.crashX100,
    cashedX100: round.cashedX100,
    busted: Boolean(round.busted) || round.cashedX100 === null,
    winCents: round.winCents,
    balanceCents,
    nonce: round.nonce,
  });
}));

/** Solo operatore: verifica Monte Carlo del 60%. */
app.get('/api/crash/rtp', (req, res) => {
  const rounds = Math.min(1000000, Number(req.query.rounds) || 100000);
  const cashX100 = Math.min(100000, Math.max(101, Number(req.query.cash) || 200));
  res.json(simulateCrash({ rounds, cashX100 }));
});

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

app.post('/api/virtual/bet', handle(async (req, res) => {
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
