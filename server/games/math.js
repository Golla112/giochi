/**
 * Motore di gioco puro, parametrico sul gioco.
 *
 * `createMath(def)` prende la definizione di un gioco (simboli, paytable,
 * linee, strisce, pesi) e restituisce tutto cio' che serve a giocarlo:
 * valutazione delle linee, estrazione pesata degli stop, free spins.
 *
 * Stesso codice per ogni slot del catalogo: cambia solo la definizione.
 * Nessun I/O: gira identico nel server, nel simulatore e nel tuner.
 */

import { ROWS, REELS } from '../engine/lines.js';

// ── strisce ────────────────────────────────────────────────────────────────
function mulberry32(seed) {
  let a = seed >>> 0;
  return function rnd() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Costruisce le 5 strisce da un conteggio per simbolo.
 * Gli scatter vengono prima sparsi a distanza regolare (sono l'evento raro),
 * poi il resto viene mescolato con un PRNG a seed fisso: le strisce sono
 * identiche a ogni avvio, quindi la matematica non cambia a runtime.
 */
function buildStrips(def, S) {
  const counts = def.stripCounts;
  const length = Object.values(counts).reduce((a, b) => a + b, 0);

  const expand = () => {
    const out = [];
    for (const [key, count] of Object.entries(counts)) {
      for (let i = 0; i < count; i++) out.push(S[key]);
    }
    return out;
  };

  const buildOne = (seed) => {
    const rnd = mulberry32(seed);
    const strip = new Array(length).fill(null);

    const scatterCount = counts[def.scatterKey] ?? 0;
    if (scatterCount > 0) {
      const gap = Math.floor(length / scatterCount);
      for (let i = 0; i < scatterCount; i++) {
        const base = i * gap + Math.floor(gap / 2);
        const jitter = Math.floor((rnd() - 0.5) * (gap * 0.5));
        strip[(base + jitter + length) % length] = S[def.scatterKey];
      }
    }

    const pool = expand().filter((id) => id !== S[def.scatterKey]);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    let p = 0;
    for (let i = 0; i < length; i++) if (strip[i] === null) strip[i] = pool[p++];

    // evita triplette identiche consecutive: brutte quando il rullo si ferma li'
    for (let pass = 0; pass < 400; pass++) {
      let fixed = true;
      for (let i = 0; i < length; i++) {
        const a = strip[i];
        const b = strip[(i + 1) % length];
        const c = strip[(i + 2) % length];
        if (a === b && b === c) {
          const swapWith = Math.floor(rnd() * length);
          if (strip[swapWith] !== a) {
            const t = strip[i];
            strip[i] = strip[swapWith];
            strip[swapWith] = t;
            fixed = false;
          }
        }
      }
      if (fixed) break;
    }
    return strip;
  };

  const strips = def.seeds.map(buildOne);
  return { strips, weights: applyWeights(strips, def.weights ?? {}, S) };
}

/**
 * Pesi per posizione. Base 1; il peso dei wild e' il knob di calibrazione
 * dell'RTP (e' il simbolo che sposta di piu' la curva).
 */
export function applyWeights(strips, weightsCfg, S) {
  return strips.map((strip) => {
    const w = new Float64Array(strip.length).fill(1);
    for (const [key, weight] of Object.entries(weightsCfg)) {
      if (weight === 1) continue;
      const id = S[key];
      for (let i = 0; i < strip.length; i++) if (strip[i] === id) w[i] = weight;
    }
    return w;
  });
}

// ── gioco ──────────────────────────────────────────────────────────────────
export function createMath(def) {
  const SYMBOL_ORDER = def.symbolOrder;
  const n = SYMBOL_ORDER.length;
  const S = {};
  SYMBOL_ORDER.forEach((key, i) => { S[key] = i; });

  const WILD = S[def.wildKey];
  const SCATTER = S[def.scatterKey];

  const PAY = new Int32Array(n * 6);
  for (const [key, pays] of Object.entries(def.paytable)) {
    const id = S[key];
    if (id === undefined) throw new Error(`[${def.id}] paytable: simbolo sconosciuto "${key}"`);
    for (let len = 3; len <= 5; len++) PAY[id * 6 + len] = pays[len - 3];
  }

  const LINES = def.lines;
  const LINE_COUNT = LINES.length;
  const SCATTER_PAY = def.scatterPay ?? {};
  const FREE_SPINS = def.freeSpins ?? null;
  const RETRIGGER = def.retrigger ?? 0;
  const reels = buildStrips(def, S);

  const SYMBOL_INFO = SYMBOL_ORDER.map((key, id) => ({
    id,
    key,
    label: def.labels?.[key] ?? key,
    kind: key === def.wildKey ? 'wild' : key === def.scatterKey ? 'scatter' : (def.premium ?? []).includes(key) ? 'premium' : 'low',
  }));

  /** Pagamento di una linea, in unita' di puntata di linea. */
  function linePay(s) {
    if (s[0] === SCATTER) return 0;
    let win = s[0];
    if (win === WILD) {
      let k = 0;
      while (k < 5 && s[k] === WILD) k++;
      win = k < 5 ? s[k] : WILD;
      if (win === SCATTER) return 0; // il wild non sostituisce lo scatter
    }
    let len = 0;
    for (let i = 0; i < 5; i++) {
      if (s[i] === win || s[i] === WILD) len++;
      else break;
    }
    if (len < 3) return 0;
    return PAY[win * 6 + len];
  }

  function evaluateGrid(grid, collect = true) {
    const wins = collect ? [] : null;
    let lineWin = 0;
    const s = new Int32Array(5);

    for (let l = 0; l < LINE_COUNT; l++) {
      const line = LINES[l];
      for (let r = 0; r < REELS; r++) s[r] = grid[r][line[r]];
      const pay = linePay(s);
      if (pay > 0) {
        lineWin += pay;
        if (collect) {
          const symbol = s[0] === WILD ? (Array.from(s).find((x) => x !== WILD) ?? WILD) : s[0];
          let len = 0;
          for (let i = 0; i < 5; i++) {
            if (s[i] === symbol || s[i] === WILD) len++;
            else break;
          }
          wins.push({
            line: l + 1,
            symbol: SYMBOL_ORDER[symbol === SCATTER ? WILD : symbol],
            length: len,
            pay,
            positions: line.map((row, reel) => ({ reel, row })),
          });
        }
      }
    }

    let scatterCount = 0;
    for (let r = 0; r < REELS; r++) {
      for (let row = 0; row < ROWS; row++) if (grid[r][row] === SCATTER) scatterCount++;
    }
    const scatterPay = SCATTER_PAY[Math.min(scatterCount, 5)] ?? 0;

    return { lineWin, scatterCount, scatterPay, wins: wins ?? [], totalPay: lineWin + scatterPay };
  }

  function pickStop(weights, rand32) {
    let total = 0;
    for (let i = 0; i < weights.length; i++) total += weights[i];
    let target = (rand32() / 4294967296) * total;
    for (let i = 0; i < weights.length; i++) {
      target -= weights[i];
      if (target < 0) return i;
    }
    return weights.length - 1;
  }

  function buildGrid(strips, stops) {
    const grid = [];
    for (let r = 0; r < REELS; r++) {
      const strip = strips[r];
      const L = strip.length;
      const col = new Array(ROWS);
      for (let row = 0; row < ROWS; row++) col[row] = strip[(stops[r] + row) % L];
      grid.push(col);
    }
    return grid;
  }

  function spinReels(rand32, collect = true) {
    const stops = new Array(REELS);
    for (let r = 0; r < REELS; r++) stops[r] = pickStop(reels.weights[r], rand32);
    const grid = buildGrid(reels.strips, stops);
    return { stops, grid, evaluation: evaluateGrid(grid, collect) };
  }

  /**
   * Teaser / near-miss: quando i primi rulli mostrano scatter ma il trigger
   * non e' arrivato. Il risultato e' gia' deciso: questo dice solo come
   * raccontarlo.
   */
  function computeTeaser(grid, scatterCount) {
    if (!FREE_SPINS || scatterCount >= 3) return null;
    const perReel = grid.map((col) => col.filter((s) => s === SCATTER).length);
    // Suspense sull'ultimo rullo: i primi rulli hanno gia' mostrato due
    // Scatter, l'ultimo e' quello che potrebbe chiudere il Bonus.
    let seen = 0;
    for (let r = 0; r < REELS - 1; r++) seen += perReel[r];
    if (seen < 2 || perReel[REELS - 1] > 0) return null;
    return { reel: REELS - 1, scattersSeen: seen, symbol: def.scatterKey };
  }

  function freeSpinsAward(scatterCount) {
    if (!FREE_SPINS || scatterCount < 3) return null;
    const key = Math.min(scatterCount, 5);
    const award = FREE_SPINS[key];
    if (!award) return null;
    return { spins: award.spins, multiplier: award.multiplier, scatterCount: key };
  }

  function emptyBonus() {
    return { active: false, spinsRemaining: 0, multiplier: 1, spinsTotal: 0, winTotal: 0, triggeredBy: 0 };
  }

  function applyAward(bonus, award) {
    if (!award) return bonus;
    return {
      ...bonus,
      active: true,
      spinsRemaining: bonus.spinsRemaining + award.spins,
      spinsTotal: bonus.spinsTotal + award.spins,
      multiplier: award.multiplier,
      triggeredBy: award.scatterCount,
    };
  }

  function applyRetrigger(bonus) {
    return {
      ...bonus,
      spinsRemaining: bonus.spinsRemaining + RETRIGGER,
      spinsTotal: bonus.spinsTotal + RETRIGGER,
    };
  }

  function consumeFreeSpin(bonus) {
    const spinsRemaining = Math.max(0, bonus.spinsRemaining - 1);
    return { ...bonus, spinsRemaining, active: spinsRemaining > 0 };
  }

  return {
    id: def.id,
    name: def.name,
    tagline: def.tagline,
    theme: def.theme,
    S,
    WILD,
    SCATTER,
    PAY,
    LINES,
    LINE_COUNT,
    SYMBOL_ORDER,
    SYMBOL_INFO,
    paytable: def.paytable,
    SCATTER_PAY,
    FREE_SPINS,
    RETRIGGER,
    hasFreeSpins: Boolean(FREE_SPINS),
    betOptions: def.betOptions,
    defaultBet: def.defaultBet,
    reels,
    linePay,
    evaluateGrid,
    pickStop,
    buildGrid,
    spinReels,
    computeTeaser,
    freeSpinsAward,
    emptyBonus,
    applyAward,
    applyRetrigger,
    consumeFreeSpin,
  };
}
