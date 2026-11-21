/**
 * Calibrazione della matematica.
 *
 * L'RTP analitico (server/games/rtp.js) e' esatto, senza campionamento: si puo'
 * fare una bisezione sul peso dei wild senza rumore statistico.
 *
 *   node tools/tune.js <game> <targetRTP>
 *   node tools/tune.js frutti 0.80
 *
 * Stampa il peso da incollare in server/games/index.js (campo `weights`).
 */

import { GAME_DEFS } from '../server/games/index.js';
import { createMath } from '../server/games/math.js';
import { computeRTP, rowMarginals } from '../server/games/rtp.js';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const id = args[0] ?? 'nilo';
const target = Number(args[1] ?? 0.8);

const def = GAME_DEFS.find((g) => g.id === id);
if (!def) {
  console.error(`Gioco sconosciuto "${id}". Disponibili: ${GAME_DEFS.map((g) => g.id).join(', ')}`);
  process.exit(1);
}

const withWild = (w) => createMath({ ...def, weights: { [def.wildKey]: w } });
const rtpAt = (w) => computeRTP(withWild(w)).rtp;

let lo = 0.01;
let hi = 8;
if (rtpAt(lo) > target) {
  console.error(`RTP al peso minimo gia' sopra il target (${(rtpAt(lo) * 100).toFixed(2)}%): abbassa la paytable.`);
  process.exit(1);
}
if (rtpAt(hi) < target) {
  console.error(`RTP al peso massimo sotto il target (${(rtpAt(hi) * 100).toFixed(2)}%): alza la paytable.`);
  process.exit(1);
}

for (let i = 0; i < 70; i++) {
  const mid = (lo + hi) / 2;
  if (rtpAt(mid) < target) lo = mid;
  else hi = mid;
}

const wild = Number(((lo + hi) / 2).toFixed(6));
const g = withWild(wild);
const report = computeRTP(g);

console.log(`gioco           : ${def.name} (${def.id})`);
console.log(`target RTP      : ${(target * 100).toFixed(2)}%`);
console.log(`peso ${def.wildKey.padEnd(10)}: ${wild}`);
console.log(`RTP calcolato   : ${(report.rtp * 100).toFixed(4)}%`);
console.log(`  linee         : ${(report.baseLine * 100).toFixed(3)}%`);
console.log(`  scatter       : ${(report.baseScatter * 100).toFixed(3)}%`);
console.log(`  free spins    : ${(report.freeSpins * 100).toFixed(3)}%`);
if (g.hasFreeSpins) console.log(`trigger bonus   : 1 su ${Math.round(1 / report.triggerProb)}`);
console.log('');

const rows = rowMarginals(g);
console.log(`marginali per rullo (riga alta):`);
for (let r = 0; r < 5; r++) {
  const m = rows[r][0];
  console.log(`  rullo ${r + 1}: ` + g.SYMBOL_ORDER.map((k, i) => `${k} ${(m[i] * 100).toFixed(2)}`).join('  '));
}
console.log('');
console.log(`incolla in server/games/index.js -> weights: { ${def.wildKey}: ${wild} }`);
