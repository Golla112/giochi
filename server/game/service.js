/**
 * Logica applicativa condivisa: costruisce la risposta di gioco che il client
 * riceve. Gli store (Postgres / memoria) si occupano solo di persistenza e
 * atomicita': qui c'e' solo trasformazione di dati.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

import { resolveSpin } from './resolve.js';
import { getGame, publicConfig } from '../games/index.js';
import { computeRTP } from '../games/rtp.js';
import { newClientSeed, newServerSeed, seedHash } from './rng.js';
import { config } from '../config.js';

/**
 * Configurazione di gioco pubblica: il client non inventa nulla.
 * Nessun dato di RTP: non deve comparire in gioco.
 */
export function gameConfig(gameId) {
  return publicConfig(getGame(gameId));
}

/** Numeri per l'operatore (non usati dal client). */
export function gameRTP(gameId) {
  const g = getGame(gameId);
  const math = computeRTP(g);
  const reportPath = path.join(process.cwd(), 'data', `rtp-${g.id}.json`);
  let report = null;
  try {
    if (fs.existsSync(reportPath)) report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  } catch {
    report = null;
  }
  return {
    game: g.id,
    analytic: Number(math.rtp.toFixed(5)),
    components: {
      lines: Number(math.baseLine.toFixed(5)),
      scatter: Number(math.baseScatter.toFixed(5)),
      freeSpins: Number(math.freeSpins.toFixed(5)),
    },
    oneIn: math.oneIn === Infinity ? null : Math.round(math.oneIn),
    verified: report
      ? {
        spins: report.spins,
        rtp: report.rtp / 100,
        hitFrequency: report.hitFrequency / 100,
        volatility: report.volatilityIndex,
        generatedAt: report.generatedAt,
      }
      : null,
  };
}

export function newSessionSecrets(clientSeed) {
  const serverSeed = newServerSeed();
  return {
    serverSeed,
    serverSeedHash: seedHash(serverSeed),
    clientSeed: clientSeed && String(clientSeed).slice(0, 64) || newClientSeed(),
  };
}

/** Stato bonus "vuoto" (nessuna sessione attiva). */
export function noBonus() {
  return {
    id: null,
    active: false,
    spinsRemaining: 0,
    multiplier: 1,
    spinsTotal: 0,
    winTotalCents: 0,
    triggeredBy: 0,
  };
}

/**
 * Esegue un giro: unico punto in cui il gioco "accade".
 */
export function playSpin({ session, bonus, betCents, rand32 }) {
  const game = getGame(session.game);

  const engineBonus = {
    active: bonus.active,
    spinsRemaining: bonus.spinsRemaining,
    multiplier: bonus.multiplier,
    spinsTotal: bonus.spinsTotal,
    winTotal: bonus.winTotalCents,
    triggeredBy: bonus.triggeredBy,
  };

  const r = resolveSpin({ game, bonus: engineBonus, betCents, rand32 });

  return {
    r,
    game,
    chargeCents: r.isFreeSpin ? 0 : betCents,
    newBonus: {
      active: r.bonus.active,
      spinsRemaining: r.bonus.spinsRemaining,
      multiplier: r.bonus.multiplier,
      spinsTotal: r.bonus.spinsTotal,
      winTotalCents: r.bonus.winTotal + (r.isFreeSpin ? r.winCents : 0),
      triggeredBy: r.bonus.triggeredBy,
      openedThisSpin: Boolean(r.awarded) && !r.isFreeSpin,
    },
  };
}

/** Risposta HTTP di un giro (quella che il client disegna). */
export function spinPayload({ game, r, session, betCents, balanceCents, bonus }) {
  const lineBet = betCents / game.LINE_COUNT;

  const wins = r.evaluation.wins.map((w) => ({
    line: w.line,
    symbol: w.symbol,
    length: w.length,
    pay: w.pay,
    winCents: Math.round(w.pay * lineBet * r.multiplier),
    positions: w.positions,
  }));

  return {
    sessionId: session.id,
    game: game.id,
    nonce: Number(session.nonce),
    betCents,
    lineBetCents: lineBet,
    isFreeSpin: r.isFreeSpin,
    multiplier: r.multiplier,
    stops: r.stops,
    grid: r.grid,
    wins,
    lineWinCents: r.lineWinCents,
    scatterWinCents: r.scatterWinCents,
    winCents: r.winCents,
    scatterCount: r.scatterCount,
    // Il risultato e' gia' deciso: il teaser dice solo come raccontarlo.
    teaser: r.teaser,
    awarded: r.awarded
      ? { spins: r.awarded.spins, multiplier: r.awarded.multiplier, scatterCount: r.awarded.scatterCount }
      : null,
    bonus: {
      active: bonus.active,
      spinsRemaining: bonus.spinsRemaining,
      spinsTotal: bonus.spinsTotal,
      multiplier: bonus.multiplier,
      winTotalCents: bonus.winTotalCents,
      triggeredBy: bonus.triggeredBy,
    },
    balanceCents,
    provablyFair: { nonce: Number(session.nonce) },
  };
}

/** Nonce già usati per le richieste firmate dall'operatore (anti-replay). */
const usedOperatorNonces = new Map();
function pruneNonces(now) {
  for (const [nonce, exp] of usedOperatorNonces) {
    if (exp <= now) usedOperatorNonces.delete(nonce);
  }
}

/**
 * Firma HMAC lato operatore per la creazione sessione:
 * `playerRef:timestamp:game:balanceCents:nonce`.
 * Timestamp entro la tolleranza e nonce monouso (anti-replay).
 */
export function verifyOperatorSignature({ playerRef, timestamp, signature, game, balanceCents, nonce }) {
  if (!config.operatorSecret) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  const drift = Math.abs(Date.now() / 1000 - ts);
  if (drift > config.operatorTimestampToleranceSec) return false;
  const n = typeof nonce === 'string' ? nonce.trim() : '';
  if (n.length < 8 || n.length > 80) return false;

  const expected = crypto
    .createHmac('sha256', config.operatorSecret)
    .update(`${playerRef}:${ts}:${game}:${balanceCents}:${n}`)
    .digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signature ?? ''), 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  const now = Date.now();
  pruneNonces(now);
  if (usedOperatorNonces.has(n)) return false;
  usedOperatorNonces.set(n, now + config.operatorTimestampToleranceSec * 2000);
  return true;
}

/** Firma HMAC per letture server-to-server (es. saldo sessione per il wallet). */
export function verifyOperatorRead({ sessionId, timestamp, signature }) {
  if (!config.operatorSecret) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  if (Math.abs(Date.now() / 1000 - ts) > config.operatorTimestampToleranceSec) return false;
  const expected = crypto
    .createHmac('sha256', config.operatorSecret)
    .update(`${sessionId}:${ts}`)
    .digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signature ?? ''), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
