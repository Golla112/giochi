/**
 * RTP analitico esatto, per qualsiasi gioco del catalogo.
 *
 * Il dettaglio che sfugge a quasi tutti: il peso e' sulla POSIZIONE DI STOP,
 * non sul simbolo. Le tre righe visibili sono i simboli consecutivi che
 * seguono lo stop, quindi la riga in alto ha la distribuzione pesata e le due
 * sotto quella della striscia cosi' com'e'. Ignorarlo gonfia l'RTP di punti
 * percentuali: qui ogni linea usa la marginale della PROPRIA riga.
 *
 * Il calcolo delle linee e' un DP sui rulli (stato = simbolo candidato + run):
 * esatto e istantaneo. La Monte Carlo in tools/simulate.js resta la verifica
 * indipendente del gioco intero.
 */

import { ROWS, REELS } from '../engine/lines.js';

/** Marginali per (rullo, riga, simbolo). */
export function rowMarginals(g) {
  const { strips, weights } = g.reels;
  const n = g.SYMBOL_ORDER.length;
  return strips.map((strip, r) => {
    const L = strip.length;
    let total = 0;
    for (let i = 0; i < L; i++) total += weights[r][i];

    const rows = [];
    for (let row = 0; row < ROWS; row++) {
      const m = new Float64Array(n);
      for (let i = 0; i < L; i++) m[strip[(i + row) % L]] += weights[r][i] / total;
      rows.push(m);
    }
    return rows;
  });
}

/** E[pay] di una linea, in unita' di puntata di linea. */
export function lineEV(g, margByRow, line) {
  const n = g.SYMBOL_ORDER.length;
  const SIZE = n * 6;
  const { PAY, WILD, SCATTER } = g;
  let cur = new Float64Array(SIZE);

  const first = margByRow[0][line[0]];
  for (let sym = 0; sym < n; sym++) {
    const p = first[sym];
    if (p === 0 || sym === SCATTER) continue;
    cur[sym * 6 + 1] += p;
  }

  let ev = 0;
  const payOf = (sym, len) => (sym === SCATTER ? 0 : PAY[sym * 6 + len]);

  for (let k = 1; k < 5; k++) {
    const next = new Float64Array(SIZE);
    const m = margByRow[k][line[k]];
    for (let st = 0; st < SIZE; st++) {
      const p = cur[st];
      if (p === 0) continue;
      const w = (st / 6) | 0;
      const len = st % 6;

      for (let x = 0; x < n; x++) {
        const q = m[x];
        if (q === 0) continue;

        // Lo scatter chiude la linea: una run di soli wild non paga nulla,
        // una run di simbolo vero ha gia' maturato la vincita.
        if (x === SCATTER) {
          if (w !== WILD && len >= 3) ev += p * q * payOf(w, len);
          continue;
        }

        if (x === w || x === WILD) {
          if (len + 1 <= 5) next[w * 6 + len + 1] += p * q;
        } else if (w === WILD) {
          next[x * 6 + len + 1] += p * q;
        } else if (len >= 3) {
          ev += p * q * payOf(w, len);
        }
      }
    }
    cur = next;
  }

  for (let st = 0; st < SIZE; st++) {
    const p = cur[st];
    if (p === 0) continue;
    const len = st % 6;
    if (len < 3) continue;
    ev += p * payOf((st / 6) | 0, len);
  }
  return ev;
}

/** RTP delle linee, in unita' di puntata totale. */
export function linesRTP(g, margByRow) {
  let total = 0;
  for (const line of g.LINES) total += lineEV(g, margByRow, line);
  return total / g.LINES.length;
}

/** Distribuzione esatta degli scatter visibili (0..3) in una finestra di 3 righe. */
export function scatterWindowDist(g, reel) {
  const strip = g.reels.strips[reel];
  const w = g.reels.weights[reel];
  const L = strip.length;
  const dist = new Float64Array(4);
  let total = 0;
  for (let i = 0; i < L; i++) total += w[i];
  for (let i = 0; i < L; i++) {
    let count = 0;
    for (let k = 0; k < 3; k++) if (strip[(i + k) % L] === g.SCATTER) count++;
    dist[count] += w[i] / total;
  }
  return dist;
}

/** Distribuzione esatta del numero totale di scatter sui rulli. */
export function scatterDistribution(g) {
  let dist = new Float64Array(16);
  dist[0] = 1;
  for (let r = 0; r < REELS; r++) {
    const reelDist = scatterWindowDist(g, r);
    const next = new Float64Array(16);
    for (let a = 0; a < 16; a++) {
      if (dist[a] === 0) continue;
      for (let k = 0; k < 4 && a + k < 16; k++) next[a + k] += dist[a] * reelDist[k];
    }
    dist = next;
  }
  return dist;
}

/**
 * RTP completo in unita' di puntata totale (1 = puntata intera).
 */
export function computeRTP(g) {
  const rm = rowMarginals(g);
  const baseLine = linesRTP(g, rm);

  const sdist = scatterDistribution(g);
  let scatterRTP = 0;
  let p3 = 0;
  let p4 = 0;
  let p5 = 0;
  for (let count = 3; count < 16; count++) {
    const p = sdist[count];
    if (p === 0) continue;
    const pays = g.SCATTER_PAY[Math.min(count, 5)];
    if (pays) scatterRTP += p * pays;
    if (count === 3) p3 += p;
    else if (count === 4) p4 += p;
    else p5 += p;
  }

  const pTriggerAny = p3 + p4 + p5;

  // Giochi senza free spins: RTP = linee + scatter.
  if (!g.hasFreeSpins) {
    return {
      rtp: baseLine + scatterRTP,
      baseLine,
      baseScatter: scatterRTP,
      freeSpins: 0,
      triggerProb: pTriggerAny,
      oneIn: pTriggerAny > 0 ? 1 / pTriggerAny : Infinity,
      expectedFreeSpins: 0,
      p3, p4, p5,
    };
  }

  // Con free spins: i giri extra possono retriggerare.
  const retriggerPerSession = g.RETRIGGER * pTriggerAny;
  const retriggerFactor = retriggerPerSession < 0.95 ? 1 / (1 - retriggerPerSession) : 20;

  let fsRTP = 0;
  let expectedSpins = 0;
  for (const [count, p] of [[3, p3], [4, p4], [5, p5]]) {
    if (p === 0) continue;
    const award = g.FREE_SPINS[count];
    if (!award) continue;
    const totalSpins = award.spins * retriggerFactor;
    expectedSpins += p * totalSpins;
    // un free spin vale: linee * moltiplicatore + scatter (non moltiplicato)
    fsRTP += p * totalSpins * (award.multiplier * baseLine + scatterRTP);
  }

  return {
    rtp: baseLine + scatterRTP + fsRTP,
    baseLine,
    baseScatter: scatterRTP,
    freeSpins: fsRTP,
    triggerProb: pTriggerAny,
    oneIn: pTriggerAny > 0 ? 1 / pTriggerAny : Infinity,
    expectedFreeSpins: expectedSpins,
    p3, p4, p5,
  };
}
