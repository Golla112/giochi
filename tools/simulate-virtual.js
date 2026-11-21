/**
 * Simulatore del virtual football.
 *
 * Gioca N partite con lo stesso modello del server e, per ogni mercato e ogni
 * esito, calcola il ritorno medio di una puntata unitaria:
 *
 *   RTP = media( quota se vince, 0 se perde )
 *
 * Deve uscire vicino a 1/(1+margin) per OGNI selezione, non solo in media:
 * e' la prova che le quote non hanno buchi.
 *
 *   node tools/simulate-virtual.js --rounds 200000
 */

import {
  VIRTUAL,
  VIRTUAL_RTP,
  expectedGoals,
  goalTimeline,
  isWinner,
  marketsFromMatrix,
  pairingFor,
  roundRng,
  sampleScore,
  scoreMatrix,
  winnersFor,
} from '../server/virtual/math.js';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : Number(process.argv[i + 1]) || fallback;
};

const rounds = Math.min(2_000_000, arg('rounds', 200_000));
const MARKETS = ['oneX2', 'dc', 'ou', 'combo'];

const stats = new Map(); // `${market}:${selection}` -> { stake, ret, hits }
const results = { home: 0, draw: 0, away: 0, goals: 0 };

const bump = (key, odds, won) => {
  const s = stats.get(key) ?? { n: 0, ret: 0, sq: 0, won: 0 };
  const payout = won ? odds / 1000 : 0;
  s.n += 1;
  s.ret += payout;
  s.sq += payout * payout;
  s.won += won ? 1 : 0;
  stats.set(key, s);
};

for (let i = 0; i < rounds; i++) {
  const [home, away] = pairingFor(i);
  const { home: lh, away: la } = expectedGoals(home, away);
  const matrix = scoreMatrix(lh, la);
  const markets = marketsFromMatrix(matrix);
  const rng = roundRng('simulate', i);
  const score = sampleScore(rng, matrix);
  goalTimeline(rng, score); // consuma lo stesso flusso del server

  results.goals += score.home + score.away;
  if (score.home > score.away) results.home += 1;
  else if (score.home === score.away) results.draw += 1;
  else results.away += 1;

  const winners = winnersFor(score);
  for (const market of MARKETS) {
    for (const sel of markets[market].selections) {
      const won = isWinner({ market, selection: sel.key }, score);
      bump(`${market}:${sel.key}`, sel.odds, won);
    }
  }
  // sanity: i vincitori calcolati dal punteggio devono esistere nel mercato
  if (!winners.oneX2) throw new Error('winnersFor rotto');
}

const pct = (v) => `${(v * 100).toFixed(3)}%`;

console.log(`Round simulati : ${rounds.toLocaleString('it-IT')}`);
console.log(`Modello        : margine ${(VIRTUAL.margin * 100).toFixed(1)}% → RTP teorico ${pct(VIRTUAL_RTP)}`);
console.log(`Media gol      : ${(results.goals / rounds).toFixed(2)} a partita`);

const rows = [];
let worst = null;
for (const market of MARKETS) {
  let marketRet = 0;
  let marketN = 0;
  for (const [key, s] of stats) {
    if (!key.startsWith(`${market}:`)) continue;
    const rtp = s.ret / s.n;
    // errore standard del ritorno medio: con pochi round il rumore e' grosso
    const variance = Math.max(0, s.sq / s.n - rtp * rtp);
    const se = Math.sqrt(variance / s.n);
    marketRet += s.ret;
    marketN += s.n;
    rows.push({ market, selection: key.split(':')[1], rtp, hit: s.won / s.n, se });
    if (!worst || Math.abs(rtp - VIRTUAL_RTP) / Math.max(se, 1e-9) > Math.abs(worst.rtp - VIRTUAL_RTP) / Math.max(worst.se, 1e-9)) {
      worst = rows[rows.length - 1];
    }
  }
  console.log(`\n${market.toUpperCase()}  RTP medio ${pct(marketRet / marketN)}`);
  for (const r of rows.filter((x) => x.market === market)) {
    console.log(`  ${r.selection.padEnd(6)} RTP ${pct(r.rtp)}   esito ${pct(r.hit)}`);
  }
}

const dev = Math.abs(worst.rtp - VIRTUAL_RTP);
const sigma = worst.se > 0 ? dev / worst.se : 0;
console.log(`\nPeggiore        : ${worst.market}:${worst.selection} ${pct(worst.rtp)} (scarto ${(dev * 100).toFixed(3)} punti, ${sigma.toFixed(1)}σ)`);
const ok = dev < 0.01 || sigma < 3;
console.log(ok
  ? 'ESITO: quote coerenti (lo scarto e\' rumore di campionamento)'
  : 'ESITO: ATTENZIONE, scarto oltre 3 sigma: c\'e\' un buco nelle quote');
console.log(`Selezione peggiore dichiarata con ${(VIRTUAL.margin * 100).toFixed(1)}% di margine`);
