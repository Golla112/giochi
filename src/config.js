/** Layout e palette. Stage logico verticale 720x1080 (telefono), scalato in CSS. */

export const STAGE = { w: 720, h: 1400 };

export const GRID = {
  cols: 5,
  rows: 3,
  cellW: 128,
  cellH: 128,
  symbol: 116,
  x: 42,
  y: 164,
};

/** Riquadri del cabinet, in coordinate di stage. */
export const BOX = {
  header: { back: { x: 16, y: 24, s: 52 }, mute: { x: 652, y: 24, s: 52 } },
  logo: { y: 12, h: 104 },
  frame: { x: 12, y: 128, w: 696, h: 456 },
  chips: { y: 596, h: 58 },
  msg: { x: 30, y: 664, w: 660, h: 64 },
  info: { x: 30, y: 740, w: 660, h: 58 },
  fields: {
    y: 824,
    h: 76,
    credit: { x: 30, w: 190 },
    win: { x: 230, w: 190 },
    bet: { x: 432, w: 258 },
  },
  buttons: {
    y: 920,
    h: 96,
    paytable: { x: 30, w: 318 },
    auto: { x: 372, w: 318 },
  },
  start: { x: 30, y: 1048, w: 660, h: 164 },
  footer: { y: 1258 },
};

/** Colori delle linee (chip sotto i rulli). */
export const LINE_COLORS = [
  0x29c8d8, 0xe0399b, 0xe0392e, 0xe8d22b, 0x3ec46a,
  0xe08a2b, 0x9a6bff, 0x2b9ae0, 0xb8e02b, 0xe05a8a,
  0x29c8a8, 0xd82b6b, 0xf0a72b, 0x7de02b, 0x2b6be0,
  0xc02be0, 0xe0c02b, 0x2be0c0, 0xe04b2b, 0x8ae02b,
];

/** Palette per tema: ogni gioco ha la sua, la struttura e' la stessa. */
export const THEMES = {
  nilo: {
    ink: 0x1a0c03,
    gold: 0xd69f2c,
    goldLight: 0xffe9a8,
    panel: 0x2a1207,
    panelEdge: 0x8a5a12,
    text: 0xf6ecd7,
    textDim: 0xc9a878,
    msgBg: 0x2a0b0b,
    msgEdge: 0xd69f2c,
    start: 0x3c9a3a,
    startEdge: 0xfff2c0,
    chipBar: 0x1c0d05,
    win: 0x9ff0a0,
  },
  cleo: {
    ink: 0x2a0e12,
    gold: 0xe0aa3a,
    goldLight: 0xfff4cc,
    panel: 0x2a0e1a,
    panelEdge: 0x8a5a12,
    text: 0xf6ecd7,
    textDim: 0xe0c090,
    msgBg: 0x2a0a12,
    msgEdge: 0xe0aa3a,
    start: 0xd0482a,
    startEdge: 0xffe0a0,
    chipBar: 0x4a1630,
    win: 0x9ff0a0,
  },
  drago: {
    ink: 0x1a0406,
    gold: 0xe8b23a,
    goldLight: 0xfff0c0,
    panel: 0x2a0608,
    panelEdge: 0x9a2a12,
    text: 0xfff2e0,
    textDim: 0xe0b088,
    msgBg: 0x2a0406,
    msgEdge: 0xe8b23a,
    start: 0x1f8a6a,
    startEdge: 0xfff0c0,
    chipBar: 0x3a0a10,
    win: 0x9ff0c0,
  },
  valhalla: {
    ink: 0x07131c,
    gold: 0x9fd6f0,
    goldLight: 0xeafcff,
    panel: 0x0d2130,
    panelEdge: 0x3f7d9a,
    text: 0xeaf6ff,
    textDim: 0x9dbfd2,
    msgBg: 0x07161f,
    msgEdge: 0x9fd6f0,
    start: 0x2f6fd0,
    startEdge: 0xd8f2ff,
    chipBar: 0x081924,
    win: 0x9fe8ff,
  },
  abisso: {
    ink: 0x03131a,
    gold: 0x4fd8c8,
    goldLight: 0xd8fff8,
    panel: 0x06252e,
    panelEdge: 0x2a8a8a,
    text: 0xe8ffff,
    textDim: 0x8fc8c8,
    msgBg: 0x041a20,
    msgEdge: 0x4fd8c8,
    start: 0xd85a2a,
    startEdge: 0xffe0c0,
    chipBar: 0x041c22,
    win: 0x9fffd8,
  },
  orbita: {
    ink: 0x06040f,
    gold: 0x22e0ff,
    goldLight: 0xd8f8ff,
    panel: 0x140c2a,
    panelEdge: 0x6a4ad8,
    text: 0xeef0ff,
    textDim: 0xa8a8e0,
    msgBg: 0x0f0820,
    msgEdge: 0x22e0ff,
    start: 0xd81a8a,
    startEdge: 0xffd8f0,
    chipBar: 0x0a0618,
    win: 0x7fffe0,
  },
  zucchero: {
    ink: 0x2b0f22,
    gold: 0xff8ac0,
    goldLight: 0xfff2fa,
    panel: 0x2e1230,
    panelEdge: 0xc85a9a,
    text: 0xfff4fb,
    textDim: 0xd8a8c8,
    msgBg: 0x2a0c22,
    msgEdge: 0xff8ac0,
    start: 0x36c98a,
    startEdge: 0xf0fff8,
    chipBar: 0x220a1c,
    win: 0xa8ffd8,
  },
  frutti: {
    ink: 0x2a0508,
    gold: 0xffd24a,
    goldLight: 0xfff2b0,
    panel: 0x2a0612,
    panelEdge: 0xd0301f,
    text: 0xfff0f0,
    textDim: 0xffb3a8,
    msgBg: 0x2a0410,
    msgEdge: 0xff5a4a,
    start: 0x2f9e3f,
    startEdge: 0xfff2c0,
    chipBar: 0x1a0310,
    win: 0x9ff0a0,
  },
  sole: {
    ink: 0x160b05,
    gold: 0xd69f2c,
    goldLight: 0xffe9a8,
    panel: 0x2a1408,
    panelEdge: 0x8a5a12,
    text: 0xf6ecd7,
    textDim: 0xc9a878,
    msgBg: 0x2a0b0b,
    msgEdge: 0xd69f2c,
    start: 0x3c9a3a,
    startEdge: 0xfff2c0,
    chipBar: 0x1c0d05,
    win: 0x9ff0a0,
  },
  giada: {
    ink: 0x08030a,
    gold: 0xe8b23a,
    goldLight: 0xfff0c0,
    panel: 0x220506,
    panelEdge: 0x8a2a1a,
    text: 0xfff2e0,
    textDim: 0xd8a888,
    msgBg: 0x1a0406,
    msgEdge: 0xe8b23a,
    start: 0x1f8a6a,
    startEdge: 0xfff0c0,
    chipBar: 0x120305,
    win: 0x9ff0c0,
  },
  gelo: {
    ink: 0x02080d,
    gold: 0x9fd6f0,
    goldLight: 0xeafcff,
    panel: 0x0a2036,
    panelEdge: 0x3f7d9a,
    text: 0xeaf6ff,
    textDim: 0x9dbfd2,
    msgBg: 0x04121c,
    msgEdge: 0x9fd6f0,
    start: 0x2f6fd0,
    startEdge: 0xd8f2ff,
    chipBar: 0x051420,
    win: 0x9fe8ff,
  },
  mare: {
    ink: 0x01100f,
    gold: 0x4fd8c8,
    goldLight: 0xd8fff8,
    panel: 0x05222c,
    panelEdge: 0x2a8a8a,
    text: 0xe8ffff,
    textDim: 0x8fc8c8,
    msgBg: 0x03181e,
    msgEdge: 0x4fd8c8,
    start: 0xd85a2a,
    startEdge: 0xffe0c0,
    chipBar: 0x041a20,
    win: 0x9fffd8,
  },
  cosmo: {
    ink: 0x06040f,
    gold: 0x22e0ff,
    goldLight: 0xd8f8ff,
    panel: 0x140c2a,
    panelEdge: 0x6a4ad8,
    text: 0xeef0ff,
    textDim: 0xa8a8e0,
    msgBg: 0x0f0820,
    msgEdge: 0x22e0ff,
    start: 0xd81a8a,
    startEdge: 0xffd8f0,
    chipBar: 0x0a0618,
    win: 0x7fffe0,
  },
  dolce: {
    ink: 0x2b0f22,
    gold: 0xff8ac0,
    goldLight: 0xfff2fa,
    panel: 0x2e1230,
    panelEdge: 0xc85a9a,
    text: 0xfff4fb,
    textDim: 0xd8a8c8,
    msgBg: 0x2a0c22,
    msgEdge: 0xff8ac0,
    start: 0x36c98a,
    startEdge: 0xf0fff8,
    chipBar: 0x220a1c,
    win: 0xa8ffd8,
  },
  fiamma: {
    ink: 0x120203,
    gold: 0xff8a3a,
    goldLight: 0xffd8a8,
    panel: 0x2a0a06,
    panelEdge: 0x9a3a12,
    text: 0xfff0e0,
    textDim: 0xd8a888,
    msgBg: 0x1c0503,
    msgEdge: 0xff8a3a,
    start: 0xe0a02a,
    startEdge: 0xfff0c0,
    chipBar: 0x160403,
    win: 0x9fffc0,
  },
  bosco: {
    ink: 0x02100a,
    gold: 0x8fe07a,
    goldLight: 0xe0ffd0,
    panel: 0x06251a,
    panelEdge: 0x2f9e5a,
    text: 0xeafff0,
    textDim: 0xa8d8b0,
    msgBg: 0x04180f,
    msgEdge: 0x8fe07a,
    start: 0xd8a02a,
    startEdge: 0xfff2c0,
    chipBar: 0x03140c,
    win: 0xb0ffb0,
  },
  corona: {
    ink: 0x0b0314,
    gold: 0xe8c86a,
    goldLight: 0xfff4d0,
    panel: 0x1c0a2e,
    panelEdge: 0x6a3a9a,
    text: 0xf4ecff,
    textDim: 0xc0b0e0,
    msgBg: 0x140620,
    msgEdge: 0xe8c86a,
    start: 0x8a3ad8,
    startEdge: 0xffe8ff,
    chipBar: 0x0e0418,
    win: 0xb8ffd8,
  },
  tuono: {
    ink: 0x020812,
    gold: 0x8adcd8,
    goldLight: 0xe8ffff,
    panel: 0x061a2c,
    panelEdge: 0x2a6a8a,
    text: 0xeaf8ff,
    textDim: 0xa0c0d8,
    msgBg: 0x04121e,
    msgEdge: 0x8adcd8,
    start: 0xd8a02a,
    startEdge: 0xfff0c0,
    chipBar: 0x03101a,
    win: 0x9fe8ff,
  },
  olimpo: {
    ink: 0x0a0a1e,
    gold: 0xc8a02a,
    goldLight: 0xfff6d0,
    panel: 0x141a3e,
    panelEdge: 0x3a4a8a,
    text: 0xeef4ff,
    textDim: 0xa8b8d8,
    msgBg: 0x0c1024,
    msgEdge: 0xc8a02a,
    start: 0x2a6ae0,
    startEdge: 0xd8f0ff,
    chipBar: 0x080a18,
    win: 0x9fffd8,
  },
  pirata: {
    ink: 0x04100e,
    gold: 0xe8b23a,
    goldLight: 0xffe9a8,
    panel: 0x0a2420,
    panelEdge: 0x2f8a6a,
    text: 0xfff4e0,
    textDim: 0xd8c0a0,
    msgBg: 0x061a16,
    msgEdge: 0xe8b23a,
    start: 0xb02a2a,
    startEdge: 0xffe0c0,
    chipBar: 0x04120f,
    win: 0x9ff0c0,
  },
  show: {
    ink: 0x14020a,
    gold: 0xffb03a,
    goldLight: 0xfff0c0,
    panel: 0x2a0618,
    panelEdge: 0xa02a5a,
    text: 0xfff0f6,
    textDim: 0xe0a8c0,
    msgBg: 0x1e0410,
    msgEdge: 0xffb03a,
    start: 0xe02a8a,
    startEdge: 0xffe0f0,
    chipBar: 0x160309,
    win: 0xb0ffd8,
  },
};

export const THEME_KEYS = ['ink', 'gold', 'goldLight', 'panel', 'panelEdge', 'text', 'textDim', 'msgBg', 'msgEdge', 'start', 'startEdge', 'chipBar', 'win'];

export const FONT = {
  display: 'Georgia, "Times New Roman", serif',
  ui: '"Segoe UI", system-ui, -apple-system, sans-serif',
};

export const money = (cents) => {
  const v = (cents / 100).toFixed(2).replace('.', ',');
  return `${v} €`;
};

/** Hash deterministico di una stringa (per variazioni per-slot). */
function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Sposta tonalita'/saturazione/luminosita' di un colore hex (numero). */
function shiftColor(num, hueDeg, satMul, lightAdd) {
  const hex = '#' + num.toString(16).padStart(6, '0');
  const [r0, g0, b0] = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)].map((v) => v / 255);
  const max = Math.max(r0, g0, b0);
  const min = Math.min(r0, g0, b0);
  const l0 = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l0 > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r0) h = ((g0 - b0) / d + (g0 < b0 ? 6 : 0)) / 6;
    else if (max === g0) h = ((b0 - r0) / d + 2) / 6;
    else h = ((r0 - g0) / d + 4) / 6;
  }
  h = ((((h * 360 + hueDeg) % 360) + 360) % 360) / 360;
  s = Math.max(0, Math.min(1, s * satMul));
  const l = Math.max(0.04, Math.min(0.96, l0 + lightAdd));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const to = (t) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  const c = (v) => Math.round(Math.max(0, Math.min(255, v * 255)));
  return (c(to(h + 1 / 3)) << 16) | (c(to(h)) << 8) | c(to(h - 1 / 3));
}

/** Tema di un gioco, con fallback sul primo.
 *  Se viene passato un `seed` (id della slot), il tema base viene variato
 *  per-slot, cosi' ogni slot ha una macchina visivamente distinta. */
export const themeOf = (id, seed) => {
  const base = THEMES[id] ?? THEMES.nilo;
  // Ogni mondo ha la sua palette: niente rotazione di tonalita' casuale,
  // altrimenti slot diverse finiscono con gli stessi colori sbagliati.
  if (!seed) return base;
  const h = hashStr(seed);
  const out = { ...base };
  // Variazione minima solo sull'accento, per distinguere giochi dello stesso mondo.
  const hue = (h % 31) - 15;
  out.gold = shiftColor(base.gold, hue, 1.0, ((h >>> 8) % 3 - 1) * 0.03);
  out.goldLight = shiftColor(base.goldLight, hue, 1.0, 0);
  return out;
};
