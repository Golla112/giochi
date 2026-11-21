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
    credit: { x: 30, w: 315 },
    bet: { x: 355, w: 335 },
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

/** Tema di un gioco, con fallback sul primo. */
export const themeOf = (id) => THEMES[id] ?? THEMES.nilo;
