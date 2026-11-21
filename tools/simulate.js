/**
 * Simulazione Monte Carlo dell'intero gioco (base game + free spins),
 * con lo STESSO codice che gira in produzione (server/game/resolve.js).
 *
 *   node tools/simulate.js --game frutti --spins 5000000
 *   node tools/simulate.js --game nilo --spins 20000000 --bet 200 --write
 *
 * Produce RTP, hit frequency, frequenza bonus, volatilita' e coda di vincita.
 */

import fs from 'node:fs';
import path from 'node:path';
import { getGame } from '../server/games/index.js';
import { computeRTP } from '../server/games/rtp.js';
import { resolveSpin } from '../server/game/resolve.js';

const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return def;
  const next = args[i + 1];
  return next && !next.startsWith('--') ? next : true;
};

const GAME_ID = String(arg('game', 'nilo'));
const SPINS = Number(arg('spins', 5_000_000));
const BET = Number(arg('bet', 200));
const SEED = Number(arg('seed', Date.now() % 2147483647));
const WRITE = Boolean(arg('write', false));
const QUIET = Boolean(arg('quiet', false));

const game = getGame(GAME_ID);

/** PRNG veloce (xoshiro-like) per la simulazione: distribuzione uniforme. */
function sfc32(a, b, c, d) {
  return function () {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  };
}

const rand32 = sfc32(SEED, SEED ^ 0x9e3779b9, 0x1b873593, 0x85ebca6b);

let bonus = game.emptyBonus();
let totalBet = 0;
let totalWin = 0;
let baseBet = 0;
let baseWin = 0;
let fsWin = 0;
let fsSpins = 0;
let triggers = 0;
let hits = 0;
let sumX = 0;
let sumX2 = 0;
let sumX3 = 0;
let maxWinX = 0;
const buckets = { '0': 0, '0-1x': 0, '1-2x': 0, '2-5x': 0, '5-10x': 0, '10-25x': 0, '25-50x': 0, '50x+': 0 };

const started = Date.now();
const progressEvery = Math.max(1, Math.floor(SPINS / 10));

for (let i = 0; i < SPINS; i++) {
  const wasFree = bonus.active && bonus.spinsRemaining > 0;
  const r = resolveSpin({ game, bonus, betCents: BET, rand32, collect: false });
  bonus = r.bonus;

  if (wasFree) {
    fsSpins++;
    fsWin += r.winCents;
  } else {
    totalBet += BET;
    baseBet += BET;
    baseWin += r.winCents;
  }
  totalWin += r.winCents;

  if (r.awarded) triggers++;

  const x = r.winCents / BET;
  if (x > 0) hits++;
  sumX += x;
  sumX2 += x * x;
  sumX3 += x * x * x;
  if (x > maxWinX) maxWinX = x;
  if (x === 0) buckets['0']++;
  else if (x < 1) buckets['0-1x']++;
  else if (x < 2) buckets['1-2x']++;
  else if (x < 5) buckets['2-5x']++;
  else if (x < 10) buckets['5-10x']++;
  else if (x < 25) buckets['10-25x']++;
  else if (x < 50) buckets['25-50x']++;
  else buckets['50x+']++;

  if (!QUIET && (i + 1) % progressEvery === 0) {
    const pct = ((i + 1) / SPINS) * 100;
    const rtp = (totalWin / totalBet) * 100;
    process.stdout.write(`\r  ${pct.toFixed(0).padStart(3)}%  spin ${(i + 1).toLocaleString('it-IT')}  RTP ${rtp.toFixed(3)}%   `);
  }
}
if (!QUIET) process.stdout.write('\n');

const elapsed = (Date.now() - started) / 1000;
const mean = sumX / SPINS;
const variance = sumX2 / SPINS - mean * mean;
const sd = Math.sqrt(Math.max(variance, 0));
const skew = sd > 0 ? (sumX3 / SPINS - 3 * mean * variance - mean ** 3) / sd ** 3 : 0;

const analytic = computeRTP(game);

const report = {
  generatedAt: new Date().toISOString(),
  game: game.id,
  spins: SPINS,
  betCents: BET,
  seed: SEED,
  elapsedSeconds: Number(elapsed.toFixed(1)),
  spinsPerSecond: Math.round(SPINS / elapsed),
  rtp: Number(((totalWin / totalBet) * 100).toFixed(4)),
  analyticRtp: Number((analytic.rtp * 100).toFixed(4)),
  rtpDelta: Number(((totalWin / totalBet - analytic.rtp) * 100).toFixed(4)),
  baseGameRtp: Number(((baseWin / totalBet) * 100).toFixed(3)),
  freeSpinsRtp: Number(((fsWin / totalBet) * 100).toFixed(3)),
  hitFrequency: Number(((hits / SPINS) * 100).toFixed(2)),
  bonusFrequency: Number(((triggers / SPINS) * 100).toFixed(3)),
  oneInBonus: triggers > 0 ? Math.round(SPINS / triggers) : null,
  freeSpinsTotal: fsSpins,
  freeSpinsShare: Number(((fsSpins / SPINS) * 100).toFixed(2)),
  volatilityIndex: Number(sd.toFixed(3)),
  skewness: Number(skew.toFixed(2)),
  maxWinX: Number(maxWinX.toFixed(1)),
  distribution: Object.fromEntries(
    Object.entries(buckets).map(([k, v]) => [k, Number(((v / SPINS) * 100).toFixed(2))]),
  ),
  components: {
    lines: Number((analytic.baseLine * 100).toFixed(3)),
    scatter: Number((analytic.baseScatter * 100).toFixed(3)),
    freeSpins: Number((analytic.freeSpins * 100).toFixed(3)),
  },
  triggerProbability: Number(analytic.triggerProb.toFixed(5)),
};

if (!QUIET) {
  console.log('');
  console.log('─────────────────────────────────────────────');
  console.log(`  gioco                ${game.name} (${game.id})`);
  console.log(`  spin simulati        ${SPINS.toLocaleString('it-IT')} in ${elapsed.toFixed(1)}s (${report.spinsPerSecond.toLocaleString('it-IT')}/s)`);
  console.log(`  RTP simulato         ${report.rtp.toFixed(3)}%`);
  console.log(`  RTP analitico        ${report.analyticRtp.toFixed(3)}%   (delta ${report.rtpDelta >= 0 ? '+' : ''}${report.rtpDelta.toFixed(3)}%)`);
  console.log(`  RTP base game        ${report.baseGameRtp.toFixed(2)}%`);
  if (game.hasFreeSpins) {
    console.log(`  RTP free spins       ${report.freeSpinsRtp.toFixed(2)}%  (${report.freeSpinsTotal.toLocaleString('it-IT')} giri gratis, ${report.freeSpinsShare.toFixed(2)}% dei giri)`);
    console.log(`  bonus               1 su ${report.oneInBonus} giri`);
  } else {
    console.log('  free spins           non previsti da questo gioco');
  }
  console.log(`  hit frequency        ${report.hitFrequency.toFixed(2)}% dei giri`);
  console.log(`  volatilita' (sd)     ${report.volatilityIndex}  skew ${report.skewness}`);
  console.log(`  vincita massima      ${report.maxWinX}x puntata`);
  console.log('  distribuzione        ' + Object.entries(report.distribution).map(([k, v]) => `${k}: ${v}%`).join('  '));
  console.log('─────────────────────────────────────────────');
}

if (WRITE) {
  const dir = path.join(process.cwd(), 'data');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `rtp-${game.id}.json`);
  fs.writeFileSync(file, JSON.stringify(report, null, 2));
  console.log(`report salvato in data/rtp-${game.id}.json`);
}

export default report;
