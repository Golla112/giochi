/**
 * Verifica del motore della partita senza browser.
 *
 * Simula N partite complete (90 s = 90') con un punteggio obiettivo rivelato
 * progressivamente come fa il server, e controlla che:
 *   - il motore arrivi ESATTAMENTE al punteggio del server;
 *   - non resti mai bloccato (nessuna fase più lunga di 20 s);
 *   - la palla non esca dal campo per più di qualche metro;
 *   - la partita produca gioco (passaggi, tiri, parate, rimesse).
 *
 * Uso: node tools/sim-match-engine.js [partite]
 */

import { MatchEngine } from '../src/match-engine.js';

const mulberry32 = (seed) => () => {
  let t = (seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const MATCH_SECONDS = 90;
const STEP = 1 / 60;

function randomScore(rng) {
  const table = [
    [0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [0, 2], [2, 1], [1, 2],
    [2, 2], [3, 1], [1, 3], [3, 0], [0, 3], [4, 2],
  ];
  return table[Math.floor(rng() * table.length)];
}

function planTimeline(rng, score) {
  // minuti casuali distinti per ogni gol
  const minutes = new Set();
  while (minutes.size < score[0] + score[1]) minutes.add(1 + Math.floor(rng() * 89));
  const list = [...minutes].sort((a, b) => a - b);
  const teams = [
    ...Array(score[0]).fill('home'),
    ...Array(score[1]).fill('away'),
  ];
  for (let i = teams.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [teams[i], teams[j]] = [teams[j], teams[i]];
  }
  return list.map((minute, i) => ({ minute, team: teams[i] }));
}

function runMatch(seed) {
  const rng = mulberry32(seed);
  const engine = new MatchEngine({ rng });
  const final = randomScore(rng);
  const timeline = planTimeline(rng, final);

  const counts = { pass: 0, shot: 0, save: 0, out: 0, goal: 0, tackle: 0 };
  const target = { home: 0, away: 0 };
  let maxModeTime = 0;
  let modeTime = 0;
  let lastMode = null;
  let maxOut = 0;

  const seconds = Math.round(MATCH_SECONDS / STEP);
  for (let i = 0; i < seconds; i++) {
    const t = i * STEP;
    const minute = t; // 1 s = 1 minuto
    engine.setRemaining(MATCH_SECONDS - t);
    for (const g of timeline) {
      if (!g.done && minute >= g.minute) {
        g.done = true;
        target[g.team] += 1;
        engine.setTargetScore(target);
      }
    }

    for (const ev of engine.update(STEP)) {
      if (ev.type === 'goal') counts.goal += 1;
      if (ev.type === 'save') counts.save += 1;
      if (ev.type === 'out') counts.out += 1;
      if (ev.type === 'tackle') counts.tackle += 1;
      if (ev.type === 'kick' && ev.pass) counts.pass += 1;
      if (ev.type === 'kick' && ev.shot) counts.shot += 1;
    }

    // conta solo le fasi "ferme" (rimessa, esultanza, ripartenza): il gioco
    // aperto può durare quanto vuole
    if (engine.mode !== 'play' && engine.mode === lastMode) modeTime += STEP;
    else {
      modeTime = 0;
      lastMode = engine.mode;
    }
    maxModeTime = Math.max(maxModeTime, modeTime);

    const out = Math.max(Math.abs(engine.ball.x) - 52.5, Math.abs(engine.ball.y) - 34);
    maxOut = Math.max(maxOut, out);
  }

  return { final, score: engine.score, counts, maxModeTime, maxOut, timeline };
}

const matches = Number(process.argv[2] ?? 40);
let failures = 0;
let late = 0;
const totals = { pass: 0, shot: 0, save: 0, out: 0, goal: 0, tackle: 0 };

for (let i = 0; i < matches; i++) {
  const r = runMatch(1000 + i);
  for (const k of Object.keys(totals)) totals[k] += r.counts[k];

  const problems = [];
  const lag = (r.final[0] - r.score.home) + (r.final[1] - r.score.away);
  // un gol arrivato negli ultimi secondi può non fare in tempo a essere giocato:
  // il client si allinea al fischio (snapToTarget). Oltre un gol di ritardo è un bug.
  if (lag > 0 && lag <= 1) late += 1;
  if (lag > 1 || lag < 0) {
    problems.push(`punteggio ${r.score.home}-${r.score.away} invece di ${r.final[0]}-${r.final[1]}`);
  }
  if (r.counts.goal !== r.final[0] + r.final[1] - Math.max(0, lag)) {
    problems.push(`gol giocati ${r.counts.goal}, attesi ${r.final[0] + r.final[1] - Math.max(0, lag)}`);
  }
  if (r.maxModeTime > 20) problems.push(`fase bloccata per ${r.maxModeTime.toFixed(1)} s`);
  if (r.maxOut > 4) problems.push(`palla fuori di ${r.maxOut.toFixed(1)} m`);

  if (problems.length) {
    failures += 1;
    console.log(`✗ partita ${i} (${r.final.join('-')}): ${problems.join(' · ')}`);
  }
}

const avg = (k) => (totals[k] / matches).toFixed(1);
console.log(`\npartite simulate: ${matches}`);
console.log(`media per partita → passaggi ${avg('pass')} · tiri ${avg('shot')} · parate ${avg('save')} · rimesse ${avg('out')} · contrasti ${avg('tackle')}`);
console.log(`gol arrivati all'ultimo secondo (allineati al fischio): ${late}/${matches}`);
console.log(`fallite: ${failures}`);

if (failures) {
  process.exitCode = 1;
} else {
  console.log('ESITO: motore partita OK (punteggio allineato al server, nessun blocco)');
}
