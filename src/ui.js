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
  } = {}) {
    super();
    this._w = width;
    this._h = height;
    this._opts = { radius, fill, stroke, textColor, circular, bevel, weight, subColor, fillHover: COLORS.panelEdge };
    this.enabled = true;
    this._hover = false;

    this.bg = new Graphics();
    this.addChild(this.bg);

    this.label = new Text({
      text: label,
      style: {
        fontFamily: FONT.ui,
        fontSize,
        fontWeight: weight,
        fill: textColor,
        letterSpacing: 0.5,
        align: 'center',
      },
    });
    this.label.anchor.set(0.5);
    this.label.position.set(width / 2, sub ? height / 2 - 10 : height / 2);
    this.addChild(this.label);

    if (sub) {
      this.subText = new Text({
        text: sub,
        style: { fontFamily: FONT.ui, fontSize: 15, fontWeight: '600', fill: subColor, align: 'center' },
      });
      this.subText.anchor.set(0.5);
      this.subText.position.set(width / 2, height / 2 + 16);
      this.addChild(this.subText);
    }

    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.hitArea = new Rectangle(0, 0, width, height);

    this.on('pointerover', () => { this._hover = true; this.redraw(); });
    this.on('pointerout', () => { this._hover = false; this.redraw(); });
    this.on('pointerdown', () => { if (this.enabled) this.scale.set(0.97); });
    this.on('pointerup', () => { this.scale.set(1); });
    this.on('pointerupoutside', () => { this.scale.set(1); });
    this.on('pointertap', () => {
      if (!this.enabled) return;
      onPress?.();
    });

    this.redraw();
  }

  redraw() {
    const { radius, fill, stroke, circular, textColor } = this._opts;
    const w = this._w;
    const h = this._h;
    const g = this.bg;
    g.clear();

    const base = this.enabled ? (this._hover ? lighten(fill, 0.14) : fill) : 0x14101f;
    const edge = this.enabled ? (this._hover ? COLORS.gold : stroke) : 0x2a2340;

    if (circular) {
      g.circle(w / 2, h / 2, Math.min(w, h) / 2).fill({ color: base, alpha: 1 });
      g.circle(w / 2, h / 2, Math.min(w, h) / 2 - 3)
        .stroke({ width: 3, color: edge, alpha: this.enabled ? 0.95 : 0.5 });
      g.circle(w / 2, h / 2 - 4, Math.min(w, h) / 2 - 10)
        .fill({ color: COLORS.goldLight, alpha: this.enabled ? 0.08 : 0.02 });
    } else {
      g.roundRect(0, 0, w, h, radius).fill({ color: base, alpha: 1 });
      // smusso: luce in alto, ombra in basso, come i tasti di un cabinet
      if (this._opts.bevel) {
        g.roundRect(3, 3, w - 6, h / 2 - 3, Math.max(2, radius - 2))
          .fill({ color: 0xffffff, alpha: this.enabled ? 0.16 : 0.03 });
        g.roundRect(3, h / 2, w - 6, h / 2 - 4, Math.max(2, radius - 2))
          .fill({ color: 0x000000, alpha: this.enabled ? 0.2 : 0.05 });
      }
      g.roundRect(0, 0, w, h, radius).stroke({ width: 2, color: edge, alpha: this.enabled ? 0.9 : 0.45 });
      g.roundRect(3, 3, w - 6, h - 6, Math.max(2, radius - 3))
        .stroke({ width: 1, color: 0xffffff, alpha: this.enabled ? 0.12 : 0.02 });
      // riflesso lucido in alto, come un gettone da casinò
      if (this.enabled) {
        g.roundRect(radius, 5, w - radius * 2, Math.max(6, h * 0.3), Math.max(4, radius - 6))
          .fill({ color: 0xffffff, alpha: this._hover ? 0.16 : 0.1 });
      }
    }

    this.label.style.fill = this.enabled ? textColor : 0x5b5470;
    if (this.subText) this.subText.style.fill = this.enabled ? this._opts.subColor : 0x453e58;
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
