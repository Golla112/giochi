import { Container, Graphics, Rectangle, Text } from 'pixi.js';
import { FONT } from './config.js';

/** Colori di riserva: i bottoni del gioco passano sempre i colori del tema. */
const COLORS = {
  panel: 0x241106,
  panelEdge: 0x8a5a12,
  text: 0xf6ecd7,
  textDim: 0xc9a878,
  gold: 0xd69f2c,
  goldLight: 0xffe9a8,
};

/** Disegna un pannello arrotondato su un Graphics (v8: fill/stroke inline). */
export function drawPanel(g, {
  w, h, r = 18, fill = COLORS.panel, alpha = 1, stroke = null,
  strokeWidth = 2, strokeAlpha = 1,
}) {
  g.clear();
  g.roundRect(0, 0, w, h, r).fill({ color: fill, alpha });
  if (stroke !== null) {
    g.roundRect(0, 0, w, h, r).stroke({ width: strokeWidth, color: stroke, alpha: strokeAlpha });
  }
  return g;
}

const lighten = (hex, amt) => {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  const f = (v) => Math.min(255, Math.round(v + (255 - v) * amt));
  return (f(r) << 16) | (f(g) << 8) | f(b);
};

export const darken = (hex, amt) => {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  const f = (v) => Math.max(0, Math.round(v * (1 - amt)));
  return (f(r) << 16) | (f(g) << 8) | f(b);
};

export class Button extends Container {
  constructor({
    width = 160,
    height = 72,
    radius = 18,
    label = '',
    sub = '',
    fill = COLORS.panel,
    stroke = COLORS.panelEdge,
    textColor = COLORS.text,
    fontSize = 28,
    weight = '700',
    subColor = COLORS.textDim,
    onPress = null,
    circular = false,
    bevel = false,
    font = FONT.ui,
    letterSpacing = 0.5,
    textStroke = null,
    textStrokeWidth = 0,
    subSize = 15,
    subWeight = '600',
  } = {}) {
    super();
    this._w = width;
    this._h = height;
    this._opts = {
      radius, fill, stroke, textColor, circular, bevel, weight, subColor,
      textStroke, textStrokeWidth, fontSize, subSize, subWeight,
    };
    this.enabled = true;
    this._hover = false;

    this.bg = new Graphics();
    this.addChild(this.bg);

    this.label = new Text({
      text: label,
      style: {
        fontFamily: font,
        fontSize,
        fontWeight: weight,
        fill: textColor,
        letterSpacing,
        align: 'center',
        dropShadow: { color: 0x000000, alpha: 0.55, blur: 4, distance: 2, angle: Math.PI / 2 },
      },
    });
    if (textStroke) {
      try {
        this.label.style.stroke = { color: textStroke, width: textStrokeWidth || 4 };
      } catch { /* niente contorno */ }
    }
    this.label.anchor.set(0.5);
    this.label.position.set(width / 2, sub ? height / 2 - 11 : height / 2);
    this.addChild(this.label);

    if (sub) {
      this.subText = new Text({
        text: sub,
        style: {
          fontFamily: font,
          fontSize: subSize,
          fontWeight: subWeight,
          fill: subColor,
          align: 'center',
          letterSpacing: 0.4,
          dropShadow: { color: 0x000000, alpha: 0.5, blur: 3, distance: 1, angle: Math.PI / 2 },
        },
      });
      this.subText.anchor.set(0.5);
      this.subText.position.set(width / 2, height / 2 + 19);
      this.addChild(this.subText);
    }

    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.hitArea = new Rectangle(0, 0, width, height);

    this.on('pointerover', () => { this._hover = true; this.redraw(); });
    this.on('pointerout', () => { this._hover = false; this.redraw(); });
    this.on('pointerdown', () => { if (this.enabled) this.scale.set(0.965); });
    this.on('pointerup', () => { this.scale.set(1); });
    this.on('pointerupoutside', () => { this.scale.set(1); });
    this.on('pointertap', () => {
      if (!this.enabled) return;
      onPress?.();
    });

    this.redraw();
  }

  /** Cambia i colori principali e ridisegna (es. GIRA verde -> STOP rosso). */
  setColors({ fill, stroke, textColor, textStroke } = {}) {
    if (fill !== undefined) this._opts.fill = fill;
    if (stroke !== undefined) this._opts.stroke = stroke;
    if (textColor !== undefined) this._opts.textColor = textColor;
    if (textStroke !== undefined) this._opts.textStroke = textStroke;
    this.redraw();
  }

  redraw() {
    const { radius, fill, stroke, circular, textColor, bevel } = this._opts;
    const w = this._w;
    const h = this._h;
    const g = this.bg;
    g.clear();

    const on = this.enabled;
    const hov = this._hover && on;
    const base = on ? (hov ? lighten(fill, 0.16) : fill) : 0x15111d;
    const hi = lighten(base, 0.55);
    const edge = on ? (hov ? lighten(stroke, 0.35) : stroke) : 0x352f48;
    const edgeLo = darken(edge, 0.58);

    if (circular) {
      const r = Math.min(w, h) / 2;
      const cx = w / 2;
      const cy = h / 2;
      if (on) g.circle(cx, cy, r + 6).fill({ color: hi, alpha: hov ? 0.3 : 0.12 });
      // ombra e anello esterno
      g.circle(cx, cy + 3, r).fill({ color: 0x000000, alpha: on ? 0.45 : 0.18 });
      g.circle(cx, cy, r).fill({ color: edgeLo, alpha: on ? 1 : 0.55 });
      g.circle(cx, cy, r - 2.8).fill({ color: base, alpha: 1 });
      // luce in alto e profondita' in basso
      g.ellipse(cx, cy - r * 0.36, r * 0.76, r * 0.52).fill({ color: hi, alpha: on ? (hov ? 0.42 : 0.3) : 0.06 });
      g.ellipse(cx, cy + r * 0.5, r * 0.68, r * 0.38).fill({ color: 0x000000, alpha: on ? 0.26 : 0.08 });
      // riflesso lucido
      g.ellipse(cx - r * 0.1, cy - r * 0.48, r * 0.42, r * 0.18).fill({ color: 0xffffff, alpha: on ? (hov ? 0.5 : 0.32) : 0.05 });
      g.circle(cx, cy, r - 5.5).stroke({ width: 1.5, color: hi, alpha: on ? 0.5 : 0.1 });
      g.circle(cx, cy, r).stroke({ width: 3, color: edge, alpha: on ? 1 : 0.45 });
      if (hov) g.circle(cx, cy, r + 1).stroke({ width: 2, color: lighten(stroke, 0.6), alpha: 0.85 });
    } else {
      // alone luminoso all'hover
      if (on) g.roundRect(-4, -4, w + 8, h + 8, radius + 4).fill({ color: hi, alpha: hov ? 0.26 : 0.1 });
      // ombra esterna
      g.roundRect(0, 5, w, h, radius).fill({ color: 0x000000, alpha: on ? 0.46 : 0.18 });
      // bordo scuro esterno + corpo
      g.roundRect(0, 0, w, h, radius).fill({ color: edgeLo, alpha: on ? 1 : 0.55 });
      g.roundRect(3, 3, w - 6, h - 6, Math.max(2, radius - 2)).fill({ color: base, alpha: 1 });
      // gradiente verticale: luce in alto, profondita' in basso
      g.roundRect(5, 5, w - 10, h * 0.44, Math.max(2, radius - 4))
        .fill({ color: hi, alpha: on ? (hov ? 0.36 : 0.26) : 0.05 });
      g.roundRect(5, h * 0.56, w - 10, h * 0.38, Math.max(2, radius - 4))
        .fill({ color: 0x000000, alpha: on ? 0.26 : 0.07 });
      if (bevel) {
        g.roundRect(7, 6, w - 14, Math.max(4, h * 0.2), Math.max(3, radius - 5))
          .fill({ color: 0xffffff, alpha: on ? (hov ? 0.24 : 0.16) : 0.02 });
      }
      // linea di luce superiore e di profondita' inferiore
      if (on) {
        g.roundRect(radius + 4, 7.5, w - (radius + 4) * 2, Math.max(2, h * 0.06), 2)
          .fill({ color: 0xffffff, alpha: hov ? 0.55 : 0.4 });
        g.roundRect(10, h - 8, w - 20, 2.5, 1.25).fill({ color: hi, alpha: 0.22 });
      }
      // bordo interno luminoso e bordo colorato
      g.roundRect(3, 3, w - 6, h - 6, Math.max(2, radius - 2))
        .stroke({ width: 1.6, color: hi, alpha: on ? 0.5 : 0.1 });
      g.roundRect(0, 0, w, h, radius).stroke({ width: 3, color: edge, alpha: on ? 1 : 0.45 });
      // borchie dorate ai lati per i bottoni grandi
      if (bevel && on && h >= 60 && !this.subText) {
        for (const x of [17, w - 17]) {
          g.circle(x, h / 2, 3.6).fill({ color: edge, alpha: 0.95 });
          g.circle(x, h / 2, 2).fill({ color: lighten(edge, 0.55), alpha: 0.85 });
          g.circle(x - 0.8, h / 2 - 0.9, 0.9).fill({ color: 0xffffff, alpha: 0.6 });
        }
      }
      if (hov) g.roundRect(1.5, 1.5, w - 3, h - 3, Math.max(2, radius - 1)).stroke({ width: 1.5, color: lighten(stroke, 0.55), alpha: 0.8 });
    }

    this.label.style.fill = on ? textColor : 0x5b5470;
    if (this._opts.textStroke) {
      try {
        this.label.style.stroke = { color: on ? this._opts.textStroke : 0x2a2438, width: this._opts.textStrokeWidth || 4 };
      } catch { /* niente contorno */ }
    }
    if (this.subText) this.subText.style.fill = on ? this._opts.subColor : 0x453e58;
  }

  setEnabled(value) {
    this.enabled = value;
    this.cursor = value ? 'pointer' : 'default';
    this.redraw();
    return this;
  }

  setLabel(text) {
    this.label.text = text;
    return this;
  }
}

/**
 * Fiche da casinò cliccabile: cerchio colorato con valore, simbolo € sopra e
 * stato selezionato (bordo oro). Usata nella barra puntate del casinò.
 */
export class ChipButton extends Container {
  constructor({
    width = 56,
    height = 66,
    value = 1,
    label = '',
    color = 0x2f6fd0,
    selected = false,
    onPress = null,
  } = {}) {
    super();
    this._w = width;
    this._h = height;
    this._color = color;
    this._selected = selected;
    this._hover = false;
    this._value = value;
    this.enabled = true;

    this.bg = new Graphics();
    this.addChild(this.bg);

    const cx = width / 2;
    const cy = height - width / 2;

    this.euro = new Text({
      text: '€',
      style: {
        fontFamily: FONT.ui,
        fontSize: 12,
        fontWeight: '900',
        fill: COLORS.goldLight,
        align: 'center',
      },
    });
    this.euro.anchor.set(0.5);
    this.euro.position.set(cx, 8);
    this.addChild(this.euro);

    this.label = new Text({
      text: label,
      style: {
        fontFamily: FONT.ui,
        fontSize: label.length > 3 ? 11 : 14,
        fontWeight: '900',
        fill: 0xffffff,
        align: 'center',
        dropShadow: { color: 0x000000, alpha: 0.65, blur: 3, distance: 1, angle: Math.PI / 2 },
      },
    });
    this.label.anchor.set(0.5);
    this.label.position.set(cx, cy);
    this.addChild(this.label);

    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.hitArea = new Rectangle(0, 0, width, height);

    this.on('pointerover', () => { this._hover = true; this.redraw(); });
    this.on('pointerout', () => { this._hover = false; this.redraw(); });
    this.on('pointerdown', () => { if (this.enabled) this.scale.set(0.95); });
    this.on('pointerup', () => { this.scale.set(1); });
    this.on('pointerupoutside', () => { this.scale.set(1); });
    this.on('pointertap', () => {
      if (!this.enabled) return;
      onPress?.();
    });

    this.redraw();
  }

  redraw() {
    const g = this.bg;
    g.clear();
    const cx = this._w / 2;
    const cy = this._h - this._w / 2;
    const r = this._w / 2 - 3;
    const base = lighten(this._color, this._hover ? 0.18 : 0);
    const edge = this._selected ? COLORS.goldLight : this._hover ? COLORS.gold : lighten(this._color, 0.35);

    // Ombra sotto la fiche
    g.circle(cx, cy + 2, r + 2).fill({ color: 0x000000, alpha: 0.45 });
    // Bordo esterno (anello)
    g.circle(cx, cy, r).fill({ color: edge });
    // Corpo della fiche
    g.circle(cx, cy, r - 4).fill({ color: base });
    // Tacche bianche sul bordo
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = cx + Math.cos(a) * (r - 2);
      const y = cy + Math.sin(a) * (r - 2);
      g.rect(x - 2.2, y - 2.2, 4.4, 4.4).fill({ color: 0xffffff, alpha: 0.85 });
    }
    // Cerchio interno
    g.circle(cx, cy, r - 9).fill({ color: 0x000000, alpha: 0.18 });
    g.circle(cx, cy, r - 9).stroke({ width: 1.5, color: 0xffffff, alpha: 0.35 });
    // Lucido in alto
    g.ellipse(cx, cy - r * 0.45, r * 0.55, r * 0.22).fill({ color: 0xffffff, alpha: 0.18 });
    // Evidenzia la fiche attiva
    if (this._selected) {
      g.circle(cx, cy, r + 2.5).stroke({ width: 2.5, color: COLORS.goldLight, alpha: 0.95 });
    }
    this.euro.style.fill = this._selected ? COLORS.goldLight : COLORS.textDim;
  }

  setSelected(value) {
    if (this._selected === value) return;
    this._selected = value;
    this.redraw();
  }
}

/** Testo con ombra morbida, per importi e titoli. */
export function makeText(text, {
  size = 24, fill = COLORS.text, font = FONT.ui, weight = '700',
  align = 'center', letterSpacing = 0, shadow = true,
} = {}) {
  return new Text({
    text,
    style: {
      fontFamily: font,
      fontSize: size,
      fontWeight: weight,
      fill,
      align,
      letterSpacing,
      ...(shadow ? { dropShadow: { color: 0x000000, alpha: 0.55, blur: 6, distance: 2, angle: Math.PI / 2 } } : {}),
    },
  });
}

export function fadeIn(container, duration = 200) {
  container.alpha = 0;
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / duration);
    container.alpha = p;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
