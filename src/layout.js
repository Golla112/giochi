/**
 * Layout adattivo del client.
 *
 * Verticale (telefono / schermo stretto): stage 720x1400, come prima.
 * Orizzontale (desktop / embed a schermo pieno): stage largo quanto il
 * contenitore (altezza logica 900) così il gioco riempie tutto lo schermo
 * invece di restare una colonna 9:16 al centro.
 *
 * I valori vengono scritti dentro STAGE/GRID/BOX (config.js) e CASINO_BOX
 * PRIMA di costruire il gioco: le classi leggono questi oggetti al volo.
 */

import { STAGE, GRID, BOX } from './config.js';

const WIDE_H = 900;
const WIDE_MIN_ASPECT = 1.15;

export const CASINO_BOX = {};

/** Stato del layout corrente, letto da main.js e casino.js. */
export const layout = {
  wide: false,
  mode: 'tall',
  frameX: 0,
  frameY: 0,
  frameScale: 1,
  panelX: 0,
  panelW: 0,
  deckX: 0,
  deckY: 0,
  deckScale: 1,
};

function resetPortrait() {
  STAGE.w = 720;
  STAGE.h = 1400;

  Object.assign(GRID, {
    cols: 5, rows: 3, cellW: 128, cellH: 128, symbol: 116, x: 42, y: 164,
  });

  Object.assign(BOX, {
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
  });

  Object.assign(CASINO_BOX, {
    back: { x: 16, y: 16, s: 52 },
    help: { x: 368, y: 16, s: 52 },
    mute: { x: 652, y: 16, s: 52 },
    balance: { x: 432, y: 16, w: 208, h: 52 },
    view: { x: 0, y: 84, w: 720, h: 756 },
    info: 866,
    detail: 900,
    banner: { y: 760 },
    footer: 1372,
  });

  layout.wide = false;
  layout.mode = 'tall';
  layout.frameX = 0;
  layout.frameY = 0;
  layout.frameScale = 1;
  layout.panelX = 0;
  layout.panelW = 0;
  layout.deckX = 0;
  layout.deckY = 0;
  layout.deckScale = 1;
}

function applySlotWide() {
  const W = STAGE.w;
  const H = STAGE.h;

  const colW = Math.round(Math.min(460, Math.max(340, W * 0.26)));
  const colX = W - colW - 28;
  const leftW = colX - 24;
  const cx = colX / 2;

  // Il cabinet resta proporzionato: si ingrandisce fino a riempire l'area
  // a sinistra (e in altezza fino ai comandi).
  const k = Math.max(0.8, Math.min(1.25, (leftW - 20) / 696, (668 - 92) / 456));
  const cell = Math.round(128 * k);
  const scale = cell / 128;
  const frameW = 696 * scale;
  const frameH = 456 * scale;
  const frameX = Math.round(cx - frameW / 2);
  const frameY = 92;

  Object.assign(GRID, {
    cols: 5,
    rows: 3,
    cellW: cell,
    cellH: cell,
    symbol: Math.round(116 * scale),
    x: Math.round(frameX + 30 * scale),
    y: Math.round(frameY + 36 * scale),
  });

  const msgW = Math.min(leftW - 32, 840);

  Object.assign(BOX, {
    header: {
      back: { x: 16, y: 16, s: 52 },
      mute: { x: W - 68, y: 16, s: 52 },
    },
    logo: { y: 8, h: 68, cx },
    frame: { x: frameX, y: frameY, w: frameW, h: frameH },
    chips: { y: 676, h: 54, cx, w: Math.min(frameW, msgW) },
    msg: { x: Math.round(cx - msgW / 2), y: 736, w: msgW, h: 62 },
    info: { x: Math.round(cx - msgW / 2), y: 804, w: msgW, h: 46 },
    fields: {
      y: 118,
      h: 74,
      credit: { x: colX, y: 126, w: colW },
      bet: { x: colX, y: 220, w: colW },
    },
    buttons: {
      y: 326,
      h: 76,
      paytable: { x: colX, y: 326, w: colW },
      auto: { x: colX, y: 412, w: colW },
    },
    start: { x: colX, y: 560, w: colW, h: 220 },
    footer: { y: 872 },
  });

  layout.frameX = frameX;
  layout.frameY = frameY;
  layout.frameScale = scale;
  layout.panelX = colX;
  layout.panelW = colW;
  layout.mode = 'slot-wide';
}

function applyCasinoWide() {
  const W = STAGE.w;
  const H = STAGE.h;

  const panelW = Math.round(Math.min(640, Math.max(440, W * 0.36)));
  const panelX = W - panelW;
  const pad = 12;
  const s = (panelW - pad * 2) / 720;
  const virtualTop = 830;

  const balW = panelW - 32 - 112 - 12;
  const helpX = panelX + 16 + balW + 12;
  const muteX = helpX + 60;

  Object.assign(CASINO_BOX, {
    back: { x: 16, y: 16, s: 52 },
    help: { x: helpX, y: 16, s: 52 },
    mute: { x: muteX, y: 16, s: 52 },
    balance: { x: panelX + 16, y: 16, w: balW, h: 52 },
    view: { x: 0, y: 0, w: panelX, h: H },
    info: 138,
    detail: 178,
    banner: { y: 108 },
    footer: 846,
  });

  layout.panelX = panelX;
  layout.panelW = panelW;
  layout.deckX = panelX + pad;
  layout.deckY = 230 - virtualTop * s;
  layout.deckScale = s;
  layout.mode = 'casino-wide';
}

/**
 * Applica il layout per il tipo di gioco e la dimensione del contenitore.
 * @param {'slot'|'casino'|'virtual'} kind
 * @param {{width:number,height:number}} rect
 */
export function applyLayout(kind, rect) {
  resetPortrait();
  const aspect = rect.height > 0 ? rect.width / rect.height : 1;
  const wide = kind !== 'virtual' && aspect >= WIDE_MIN_ASPECT;
  if (wide) {
    STAGE.h = WIDE_H;
    STAGE.w = Math.round(WIDE_H * aspect);
    layout.wide = true;
    if (kind === 'casino') applyCasinoWide();
    else applySlotWide();
  }
  document.documentElement.dataset.layout = layout.wide ? 'wide' : 'tall';
  return layout;
}
