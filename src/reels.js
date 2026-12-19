/**
 * I rulli.
 *
 * Ogni rullo e' la striscia reale del server disegnata due volte in colonna:
 * il contenitore interno scorre e la maschera mostra solo 3 righe. Quando
 * l'offset supera la lunghezza della striscia si riporta a zero: il salto e'
 * invisibile perche' il contenuto si ripete esattamente.
 */

import { Container, Graphics, Sprite, BlurFilter } from 'pixi.js';
import { GRID, themeOf } from './config.js';

const easeOutQuart = (t) => 1 - (1 - t) ** 4;
const easeOutQuint = (t) => 1 - (1 - t) ** 5;
// Arrivo con leggero overshoot e assestamento del rullo.
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export class Reels extends Container {
  constructor({ textures, strips, symbolKeys, theme, onTick, onStop }) {
    super();
    this.theme = theme ?? themeOf('nilo');
    this.textures = textures;
    this.strips = strips;
    this.symbolKeys = symbolKeys;
    this.onTick = onTick;
    this.onStop = onStop;

    this.cell = GRID.cellW;
    this.cellH = GRID.cellH;
    this.size = GRID.symbol;
    this.width3 = GRID.cols * this.cell;
    this.height3 = GRID.rows * this.cellH;

    this.reels = [];
    this.offsets = new Array(GRID.cols).fill(0);
    this.stops = new Array(GRID.cols).fill(0);
    this.idle = false;
    // velocita' leggermente diversa per rullo: i rulli non sembrano una lastra unica
    this.idleSpeeds = Array.from({ length: GRID.cols }, (_, r) => 0.30 + r * 0.018);
    this.motionBlur = new BlurFilter({ strength: 5, quality: 2, kernelSize: 5 });

    this.linesLayer = new Graphics();
    this.linesLayer.eventMode = 'none';

    this.#build();
  }

  #build() {
    // Fondo scuro dei rulli
    const bg = new Graphics();
    bg.rect(0, 0, this.width3, this.height3).fill({ color: this.theme.chipBar });
    bg.rect(0, 0, this.width3, this.height3 * 0.45).fill({ color: this.theme.gold, alpha: 0.07 });
    bg.rect(0, this.height3 * 0.6, this.width3, this.height3 * 0.4).fill({ color: 0x000000, alpha: 0.22 });
    this.addChild(bg);

    for (let r = 0; r < GRID.cols; r++) {
      const col = new Container();
      col.x = r * this.cell;

      // Velo caldo per colonna: alterna leggermente per non sembrare piatto
      const shade = new Graphics();
      shade.rect(0, 0, this.cell, this.height3)
        .fill({ color: 0x000000, alpha: r % 2 ? 0.1 : 0.2 });
      col.addChild(shade);

      const inner = new Container();
      const strip = this.strips[r];
      const sprites = [];

      for (let copy = 0; copy < 2; copy++) {
        for (let i = 0; i < strip.length; i++) {
          const sprite = new Sprite(this.textures[this.symbolKeys[strip[i]]]);
          sprite.width = this.size;
          sprite.height = this.size;
          sprite.anchor.set(0.5);
          sprite.x = this.cell / 2;
          sprite.y = (copy * strip.length + i) * this.cellH + this.cellH / 2;
          inner.addChild(sprite);
          sprites.push(sprite);
        }
      }

      const mask = new Graphics();
      mask.rect(0, 0, this.cell, this.height3).fill(0xffffff);
      col.addChild(mask);
      inner.mask = mask;

      col.addChild(inner);
      this.addChild(col);
      this.reels.push({ col, inner, sprites, strip, anim: null, lastTick: 0, budget: 0 });
    }

    // Divisori colorati fra i rulli (dettaglio da cabinet classico)
    const div = new Graphics();
    for (let i = 1; i < GRID.cols; i++) {
      const x = i * this.cell;
      const c = i % 2 ? (this.theme?.gold ?? 0xe0483a) : (this.theme?.goldLight ?? 0x2fb0a8);
      for (let y = 0; y < this.height3; y += 30) {
        div.rect(x - 1.5, y + 3, 3, 17).fill({ color: c, alpha: 0.65 });
      }
    }
    div.eventMode = 'none';
    this.addChild(div);

    // Sfumatura in alto/basso per dare profondita'
    const vignette = new Graphics();
    vignette.rect(0, 0, this.width3, 26).fill({ color: 0x0a0402, alpha: 0.45 });
    vignette.rect(0, this.height3 - 26, this.width3, 26).fill({ color: 0x0a0402, alpha: 0.45 });
    vignette.eventMode = 'none';
    this.addChild(vignette);

    this.addChild(this.linesLayer);
  }

  #applyOffset(r) {
    const reel = this.reels[r];
    const L = reel.strip.length;
    const offset = ((this.offsets[r] % L) + L) % L;
    reel.inner.y = -offset * this.cellH;
    reel.visibleOffset = offset;
  }

  /** Posiziona i rulli sul risultato gia' deciso dal server. */
  setGrid(stops) {
    this.idle = false;
    stops.forEach((stop, r) => {
      this.stops[r] = stop;
      this.offsets[r] = stop;
      this.reels[r].anim = null;
      this.#applyOffset(r);
    });
    this.clearHighlight();
  }

  /** Rotazione libera mentre si aspetta la risposta del server. */
  startIdle() {
    this.idle = true;
    this.filters = [this.motionBlur];
  }

  /**
   * Ferma i rulli esattamente sugli stop indicati.
   * @returns {Promise<void>} risolta quando tutti i rulli sono fermi
   */
  stopAt(stops, { duration = 1250, stagger = 190, teaserReel = -1, onTeaser } = {}) {
    this.idle = false;
    this.filters = null;
    return new Promise((resolve) => {
      let pending = GRID.cols;
      const now = performance.now();

      stops.forEach((stop, r) => {
        const reel = this.reels[r];
        const L = reel.strip.length;
        const current = this.offsets[r];
        const delta = ((stop - current) % L + L) % L;
        // almeno 2 giri pieni + il tratto per arrivare allo stop
        const distance = delta + L * 2;
        const isTeaser = r === teaserReel;

        reel.anim = {
          from: current,
          to: current + distance,
          target: stop,
          start: now + r * stagger,
          duration: duration + (isTeaser ? 950 : 0),
          easing: isTeaser ? easeOutQuint : easeOutBack,
          fired: false,
          done: false,
        };

        reel.onDone = () => {
          this.stops[r] = stop;
          this.offsets[r] = stop;
          this.#applyOffset(r);
          reel.anim = null;
          this.onStop?.(r, isTeaser);
          // Il rullo successivo "si accende" appena quello prima si ferma:
          // e' il momento in cui parte la tensione del near-miss.
          if (teaserReel === r + 1) onTeaser?.(teaserReel);
          if (--pending === 0) resolve();
        };
      });
    });
  }

  /**
   * "Fermati subito": accorcia le animazioni in corso a ~140ms.
   * Non cambia l'esito — gli stop sono gia' quelli decisi dal server —
   * toglie solo l'attesa: e' quello che uno si aspetta toccando STOP.
   * @returns {boolean} true se c'era qualcosa da accelerare
   */
  hurry(now = performance.now()) {
    let active = false;
    for (const reel of this.reels) {
      const anim = reel.anim;
      if (!anim || anim.fired) continue;
      active = true;
      const total = Math.max(1, anim.duration);
      const elapsed = Math.max(0, now - anim.start);
      // salta a meta' strada (o piu' avanti) e chiude in ~140ms
      const boost = Math.min(0.92, Math.max(0.55, elapsed / total + 0.45));
      const remaining = 140;
      anim.duration = remaining / (1 - boost);
      anim.start = now - boost * anim.duration;
    }
    return active;
  }

  update(dt, now) {
    for (let r = 0; r < this.reels.length; r++) {
      const reel = this.reels[r];
      const anim = reel.anim;

      if (anim) {
        if (now < anim.start) continue;
        const p = Math.min(1, (now - anim.start) / anim.duration);
        const value = anim.from + (anim.to - anim.from) * anim.easing(p);
        this.#advance(r, value, now);
        if (p >= 1 && !anim.fired) {
          anim.fired = true;
          reel.onDone?.();
        }
      } else if (this.idle) {
        this.#advance(r, this.offsets[r] + this.idleSpeeds[r] * dt, now);
      }
    }
  }

  #advance(r, value, now) {
    const reel = this.reels[r];
    const previous = this.offsets[r];
    this.offsets[r] = value;
    this.#applyOffset(r);

    // Tick: uno ogni simbolo attraversato, ma mai piu' di uno ogni 55ms.
    // Cosi' il suono si dirada da solo quando il rullo rallenta.
    const crossed = Math.abs(value - previous);
    reel.budget += crossed;
    if (reel.budget >= 1 && now - reel.lastTick > 55) {
      reel.budget = 0;
      reel.lastTick = now;
      this.onTick?.(r);
    }
  }

  /** Evidenzia le celle vincenti e attenua il resto. */
  highlight(wins) {
    this.clearHighlight();
    if (!wins?.length) return;

    const winning = new Set();
    for (const win of wins) {
      for (const pos of win.positions) winning.add(`${pos.reel}:${pos.row}`);
    }

    for (let r = 0; r < GRID.cols; r++) {
      const reel = this.reels[r];
      const stop = this.stops[r];
      for (let row = 0; row < GRID.rows; row++) {
        const sprite = reel.sprites[stop + row];
        if (!sprite) continue;
        if (winning.has(`${r}:${row}`)) {
          sprite.alpha = 1;
          sprite.scale.set((this.size / sprite.texture.width) * 1.06);
        } else {
          sprite.alpha = 0.3;
          sprite.scale.set(this.size / sprite.texture.width);
        }
      }
    }
  }

  clearHighlight() {
    for (const reel of this.reels) {
      // ripristina solo la finestra visibile: 15 sprite, non 940
      for (let i = 0; i < GRID.rows; i++) {
        const sprite = reel.sprites[(reel.visibleOffset ?? 0) + i];
        if (!sprite) continue;
        sprite.alpha = 1;
        sprite.scale.set(this.size / sprite.texture.width);
      }
    }
    this.linesLayer.clear();
    this.focusedLine = -1;
  }

  /** Disegna le linee vincenti sopra i rulli. */
  drawLines(wins) {
    const g = this.linesLayer;
    g.clear();
    if (!wins?.length) return;

    wins.forEach((win, index) => {
      const active = this.focusedLine === -1 || this.focusedLine === index;
      const points = win.positions.map((p) => ({
        x: p.reel * this.cell + this.cell / 2,
        y: p.row * this.cellH + this.cellH / 2,
      }));

      // alone luminosa sotto la linea
      if (active) {
        g.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) g.lineTo(points[i].x, points[i].y);
        g.stroke({ width: 16, color: this.theme.goldLight, alpha: 0.18, cap: 'round', join: 'round' });
        g.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) g.lineTo(points[i].x, points[i].y);
        g.stroke({ width: 10, color: this.theme.gold, alpha: 0.35, cap: 'round', join: 'round' });
      }

      g.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) g.lineTo(points[i].x, points[i].y);
      g.stroke({
        width: active ? 6 : 3,
        color: this.theme.goldLight,
        alpha: active ? 0.95 : 0.25,
        cap: 'round',
        join: 'round',
      });

      if (active) {
        const first = points[0];
        g.circle(first.x, first.y, 6).fill({ color: 0xffffff, alpha: 0.85 });
        g.circle(first.x, first.y, 11).stroke({ width: 2, color: this.theme.goldLight, alpha: 0.5 });
      }
    });
  }

  /** Centro di una cella in coordinate del contenitore dei rulli. */
  cellCenter(reel, row) {
    return {
      x: reel * this.cell + this.cell / 2,
      y: row * this.cellH + this.cellH / 2,
    };
  }
}
