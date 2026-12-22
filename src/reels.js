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

const paramScale = (size, texWidth) => size / texWidth;

const easeOutQuart = (t) => 1 - (1 - t) ** 4;
const easeOutQuint = (t) => 1 - (1 - t) ** 5;
// Arrivo con leggero overshoot e assestamento del rullo.
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export class Reels extends Container {
  constructor({ textures, strips, symbolKeys, theme, onTick, onStop, animStyles }) {
    super();
    this.theme = theme ?? themeOf('nilo');
    this.textures = textures;
    this.strips = strips;
    this.symbolKeys = symbolKeys;
    this.onTick = onTick;
    this.onStop = onStop;
    // Animazione dei simboli premium vincenti: chiave simbolo -> stile
    this.animStyles = animStyles ?? {};
    this.winCells = [];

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
    this.fxLayer = new Graphics();
    this.fxLayer.eventMode = 'none';
    this.ringLayer = new Graphics();
    this.ringLayer.eventMode = 'none';
    this.specials = [];
    this.pops = new Map();
    this.bonusMode = false;
    this.borderFlash = { start: 0, duration: 0, color: 0xffffff };
    this.tease = null;
    this.nearMiss = null;
    this.currentWins = null;

    this.#build();
  }

  #build() {
    // Fondo scuro dei rulli con gradiente e celle integrali
    const bg = new Graphics();
    bg.rect(0, 0, this.width3, this.height3).fill({ color: this.theme.panel ?? this.theme.chipBar, alpha: 1 });
    bg.rect(0, 0, this.width3, this.height3).fill({ color: this.theme.start, alpha: 0.16 });
    const bands = 18;
    for (let i = 0; i < bands; i++) {
      const t = i / (bands - 1);
      bg.rect(0, (this.height3 / bands) * i, this.width3, this.height3 / bands + 1)
        .fill({ color: 0x000000, alpha: 0.04 + t * 0.22 });
    }
    bg.rect(0, 0, this.width3, this.height3 * 0.42).fill({ color: this.theme.gold, alpha: 0.09 });
    // Piastre delle celle: danno profondita' e fanno risaltare i simboli
    for (let r = 0; r < GRID.cols; r++) {
      for (let row = 0; row < GRID.rows; row++) {
        const px = r * this.cell + 5;
        const py = row * this.cellH + 5;
        const cw = this.cell - 10;
        const ch = this.cellH - 10;
        bg.roundRect(px, py, cw, ch, 14).fill({ color: 0x05030a, alpha: (r + row) % 2 ? 0.34 : 0.24 });
        bg.roundRect(px, py, cw, ch, 14).stroke({ width: 1.5, color: this.theme.goldLight, alpha: 0.13 });
      }
    }
    this.addChild(bg);

    for (let r = 0; r < GRID.cols; r++) {
      const col = new Container();
      col.x = r * this.cell;

      // Velo per colonna: alterna leggermente per non sembrare piatto
      const shade = new Graphics();
      shade.rect(0, 0, this.cell, this.height3)
        .fill({ color: 0x000000, alpha: r % 2 ? 0.06 : 0.14 });
      shade.rect(0, 0, 3, this.height3).fill({ color: 0x000000, alpha: 0.35 });
      shade.rect(this.cell - 3, 0, 3, this.height3).fill({ color: 0x000000, alpha: 0.35 });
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

    // Divisori sottili fra i rulli con piccolo diamante in alto
    const div = new Graphics();
    for (let i = 1; i < GRID.cols; i++) {
      const x = i * this.cell;
      div.rect(x - 1, 0, 2, this.height3).fill({ color: this.theme.gold, alpha: 0.34 });
      div.rect(x - 0.5, 0, 1, this.height3).fill({ color: this.theme.goldLight, alpha: 0.35 });
      for (let row = 1; row < GRID.rows; row++) {
        const cy = row * this.cellH;
        div.moveTo(x - 6, cy).lineTo(x, cy - 6).lineTo(x + 6, cy).lineTo(x, cy + 6).closePath()
          .fill({ color: this.theme.gold, alpha: 0.75 });
      }
    }
    div.eventMode = 'none';
    this.addChild(div);

    // Sfumatura e riflesso vetro in alto/basso
    const vignette = new Graphics();
    for (let i = 0; i < 10; i++) {
      vignette.rect(0, i * 4, this.width3, 5).fill({ color: 0x050308, alpha: 0.5 - i * 0.045 });
      vignette.rect(0, this.height3 - 40 + i * 4, this.width3, 5).fill({ color: 0x050308, alpha: 0.05 + i * 0.045 });
    }
    vignette.rect(0, 0, this.width3, 12).fill({ color: 0xffffff, alpha: 0.08 });
    vignette.eventMode = 'none';
    this.addChild(vignette);

    this.addChild(this.fxLayer);
    this.addChild(this.ringLayer);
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
          duration: duration + (isTeaser ? 1650 : 0),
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
    this.#updateFx(now);
  }

  /** Attiva gli aloni pulsanti su Wild e Scatter presenti nella griglia. */
  /** Accende il rullo in suspense: colonna illuminata, scanner e frecce. */
  beginTease(reel) {
    if (reel < 0) return;
    this.tease = { reel, start: performance.now() };
    this.nearMiss = null;
  }

  /** Fine suspense: hit=true se il Bonus e' scattato, altrimenti near-miss. */
  endTease(hit = false) {
    if (this.tease && !hit) this.nearMiss = { reel: this.tease.reel, start: performance.now() };
    this.tease = null;
  }

  showSpecials(grid, symbols = [], maxReel = GRID.cols) {
    for (const s of this.specials) {
      if (s.sprite && !s.sprite.destroyed) {
        s.sprite.rotation = 0;
        s.sprite.scale.set(paramScale(this.size, s.sprite.texture.width));
      }
    }
    this.specials = [];
    if (!grid) return;
    const kinds = new Map(symbols.map((s) => [s.id, s.kind]));
    for (let r = 0; r < Math.min(GRID.cols, maxReel); r++) {
      for (let row = 0; row < GRID.rows; row++) {
        const kind = kinds.get(grid[r]?.[row]);
        if (kind === 'scatter' || kind === 'wild') {
          const reel = this.reels[r];
          const sprite = reel?.sprites[(this.stops[r] ?? 0) + row];
          this.specials.push({ r, row, kind, sprite });
        }
      }
    }
  }

  clearSpecials() {
    this.specials = [];
  }

  /** Fa rimbalzare i simboli vincenti appena comparsi. */
  popCells(cells = [], duration = 950) {
    const now = performance.now();
    for (const c of cells) {
      const reel = this.reels[c.reel];
      if (!reel) continue;
      const sprite = reel.sprites[(this.stops[c.reel] ?? 0) + c.row];
      if (!sprite) continue;
      this.pops.set(`${c.reel}:${c.row}`, {
        sprite, start: now, duration, delay: c.reel * 55,
      });
    }
  }

  /** Lampo luminoso sul bordo del riquadro rulli. */
  flashBorder(color = 0xffffff, duration = 1200) {
    this.borderFlash = { start: performance.now(), duration, color };
  }

  /** Modalita' free spins: il bordo respira con il colore del tema. */
  setBonusMode(on) {
    this.bonusMode = Boolean(on);
    if (!this.bonusMode) this.ringLayer.clear();
  }

  #updateFx(now) {
    // Simboli speciali: alone e cornice che pulsano
    const fg = this.fxLayer;
    fg.clear();
    const t = now / 1000;

    // Suspense / anticipo: il rullo che deve ancora fermarsi si accende
    if (this.tease) {
      const { reel, start } = this.tease;
      const el = Math.max(0, now - start);
      const x = reel * this.cell;
      const pulse = 0.5 + 0.5 * Math.sin(el / 85);
      fg.roundRect(x + 2, 2, this.cell - 4, this.height3 - 4, 14)
        .fill({ color: 0xffe9a8, alpha: 0.06 + 0.08 * pulse });
      fg.roundRect(x + 2, 2, this.cell - 4, this.height3 - 4, 14)
        .stroke({ width: 4 + 3 * pulse, color: 0xffe36a, alpha: 0.45 + 0.5 * pulse });
      fg.roundRect(x + 8, 7, this.cell - 16, this.height3 - 14, 10)
        .stroke({ width: 1.5, color: 0xffffff, alpha: 0.18 + 0.3 * pulse });
      // Scanner luminoso che scende lungo la colonna
      const scanY = 10 + ((el / 4.2) % (this.height3 - 36));
      fg.roundRect(x + 9, scanY, this.cell - 18, 5, 2.5)
        .fill({ color: 0xffffff, alpha: 0.35 + 0.35 * pulse });
      fg.roundRect(x + 9, scanY - 8, this.cell - 18, 4, 2)
        .fill({ color: 0xffe36a, alpha: 0.25 });
      // Frecce che indicano il rullo in suspense
      const ay = 20 + 5 * pulse;
      fg.moveTo(x + this.cell / 2 - 12, ay - 9).lineTo(x + this.cell / 2 + 12, ay - 9)
        .lineTo(x + this.cell / 2, ay + 5).closePath().fill({ color: 0xffe36a, alpha: 0.65 + 0.3 * pulse });
      const by = this.height3 - 20 - 5 * pulse;
      fg.moveTo(x + this.cell / 2 - 12, by + 9).lineTo(x + this.cell / 2 + 12, by + 9)
        .lineTo(x + this.cell / 2, by - 5).closePath().fill({ color: 0xffe36a, alpha: 0.65 + 0.3 * pulse });
      // Scintille ai bordi della colonna
      for (let i = 0; i < 5; i++) {
        const sy = ((el / 6 + i * 78) % this.height3);
        const sr = 2 + 2.5 * (0.5 + 0.5 * Math.sin(el / 70 + i * 1.7));
        fg.circle(x + 7, sy, sr).fill({ color: 0xffffff, alpha: 0.5 + 0.4 * pulse });
        fg.circle(x + this.cell - 7, sy, sr).fill({ color: 0xffffff, alpha: 0.5 + 0.4 * pulse });
      }
    }

    // Near-miss: lampo breve sulla colonna che ha appena mancato lo Scatter
    if (this.nearMiss) {
      const age = now - this.nearMiss.start;
      if (age > 700) this.nearMiss = null;
      else {
        const a = 1 - age / 700;
        const x = this.nearMiss.reel * this.cell;
        fg.roundRect(x + 2, 2, this.cell - 4, this.height3 - 4, 14)
          .fill({ color: 0xff8a6a, alpha: 0.18 * a });
        fg.roundRect(x + 2, 2, this.cell - 4, this.height3 - 4, 14)
          .stroke({ width: 5, color: 0xffb27a, alpha: 0.8 * a });
      }
    }
    for (const s of this.specials) {
      const cx = s.r * this.cell + this.cell / 2;
      const cy = s.row * this.cellH + this.cellH / 2;
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.4 + s.r * 0.8 + s.row * 0.6);
      const color = s.kind === 'scatter' ? 0xffe36a : (this.theme.goldLight ?? 0xffffff);
      const size = this.cell - 14;
      fg.roundRect(cx - size / 2, cy - size / 2, size, size, 16)
        .fill({ color, alpha: 0.06 + 0.12 * pulse });
      fg.roundRect(cx - size / 2, cy - size / 2, size, size, 16)
        .stroke({ width: 2.5 + 2 * pulse, color, alpha: 0.5 + 0.45 * pulse });
      fg.roundRect(cx - size / 2 + 5, cy - size / 2 + 5, size - 10, size - 10, 12)
        .stroke({ width: 1.2, color: 0xffffff, alpha: 0.16 + 0.26 * pulse });
      // scintilla agli angoli
      const sp = 3 + 3 * pulse;
      for (const [ox, oy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        fg.circle(cx + ox * (size / 2 - 6), cy + oy * (size / 2 - 6), sp * 0.55)
          .fill({ color: 0xffffff, alpha: 0.35 + 0.5 * pulse });
      }
      // Il simbolo Wild ondeggia, lo Scatter vibra appena
      if (s.sprite && !s.sprite.destroyed) {
        const base = paramScale(this.size, s.sprite.texture.width);
        const key = `${s.r}:${s.row}`;
        if (s.kind === 'wild') {
          if (!this.pops.has(key)) s.sprite.scale.set(base * (1 + 0.07 * pulse));
          s.sprite.rotation = Math.sin(t * 3.2 + s.r * 0.7) * 0.05;
        } else {
          if (!this.pops.has(key)) s.sprite.scale.set(base * (1 + 0.035 * pulse));
          s.sprite.rotation = Math.sin(t * 2.6 + s.row) * 0.03;
        }
      }
    }

    // In suspense i simboli speciali gia' atterrati pulsano piu' forte
    if (this.tease) {
      const boost = 0.5 + 0.5 * Math.sin(now / 90);
      fg.circle(this.tease.reel * this.cell + this.cell / 2, this.height3 / 2, 220)
        .stroke({ width: 2, color: 0xffe36a, alpha: 0.08 + 0.1 * boost });
    }

    // Rimbalzo dei simboli vincenti
    for (const [key, p] of this.pops) {
      const elapsed = now - p.start - p.delay;
      const base = paramScale(this.size, p.sprite.texture.width) * 1.06;
      if (elapsed < 0) { p.sprite.scale.set(base); continue; }
      const k = Math.min(1, elapsed / p.duration);
      const amp = 0.26 * (1 - k);
      const scale = base * (1 + amp * Math.sin(k * Math.PI * 3));
      p.sprite.scale.set(scale);
      if (k >= 1) this.pops.delete(key);
    }

    // ── Animazione dei simboli premium vincenti ───────────────────────────
    // Ogni premium ha il suo gesto (occhio che sbatte, corona che saltella,
    // gemma con riflesso) piu' raggi, anelli e scintille attorno alla cella.
    if (this.winCells.length) {
      const winDur = 1900;
      for (const c of this.winCells) {
        const age = now - c.start;
        if (age < 0) continue;
        if (age > winDur || !c.sprite || c.sprite.destroyed) { c.done = true; continue; }
        const t = age / 1000;
        const kIn = Math.min(1, age / 160);
        const fade = Math.min(1, (winDur - age) / 320);
        const pulse = 0.5 + 0.5 * Math.sin(t * 6.3);
        const base = paramScale(this.size, c.sprite.texture.width) * 1.06;
        const cx = c.r * this.cell + this.cell / 2;
        const cy = c.row * this.cellH + this.cellH / 2;
        let sx = base;
        let sy = base;
        let rot = 0;
        if (c.style === 'eye') {
          // occhio che si apre e si chiude: due battiti di palpebra
          const bp = age % 640;
          const blink = bp < 70 ? 0.1 : bp < 120 ? 0.1 + ((bp - 70) / 50) * 0.9 : 1;
          sx = base * (1 + 0.09 * pulse);
          sy = base * blink * (1 + 0.04 * pulse);
        } else if (c.style === 'crown') {
          const bounce = Math.abs(Math.sin(t * 5.2));
          sx = base * (1 + 0.16 * bounce);
          sy = base * (1 + 0.16 * bounce);
          rot = Math.sin(t * 7) * 0.05;
        } else if (c.style === 'shine') {
          sx = base * (1 + 0.11 * pulse);
          sy = sx;
          rot = Math.sin(t * 4) * 0.04;
        } else {
          sx = base * (1 + 0.1 * pulse);
          sy = sx;
          rot = Math.sin(t * 5 + c.r) * 0.045;
        }
        c.sprite.scale.set(sx, sy);
        c.sprite.rotation = rot;

        // Raggi rotanti attorno al simbolo
        const rays = 10;
        const rotRays = t * 1.5;
        const aRays = (0.2 + 0.28 * pulse) * fade * kIn;
        const gold = this.theme.goldLight ?? 0xffffff;
        for (let i = 0; i < rays; i++) {
          const a = rotRays + (i / rays) * Math.PI * 2;
          const len = this.cell * (0.4 + 0.12 * Math.sin(t * 5 + i));
          const w = 0.12;
          fg.moveTo(cx + Math.cos(a - w) * this.cell * 0.19, cy + Math.sin(a - w) * this.cell * 0.19)
            .lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len)
            .lineTo(cx + Math.cos(a + w) * this.cell * 0.19, cy + Math.sin(a + w) * this.cell * 0.19)
            .closePath().fill({ color: gold, alpha: aRays });
        }
        const ringR = this.cell * (0.4 + 0.06 * pulse);
        fg.circle(cx, cy, ringR).stroke({ width: 3, color: gold, alpha: 0.7 * fade * kIn });
        fg.circle(cx, cy, ringR + 7 + 3 * pulse).stroke({ width: 1.6, color: 0xffffff, alpha: 0.34 * fade * kIn });
        // Riflesso che attraversa corona e gemme
        if (c.style === 'shine' || c.style === 'crown') {
          const g = (age % 940) / 940;
          const gx = cx - this.cell * 0.46 + g * this.cell * 0.92;
          fg.moveTo(gx - 10, cy - 48).lineTo(gx + 1, cy - 48).lineTo(gx + 16, cy + 48).lineTo(gx + 5, cy + 48)
            .closePath().fill({ color: 0xffffff, alpha: 0.42 * fade * (1 - g) });
        }
        // Scintille in orbita
        for (let i = 0; i < 4; i++) {
          const a = t * 2.3 + i * 1.7;
          const px = cx + Math.cos(a) * this.cell * 0.46;
          const py = cy + Math.sin(a * 1.3) * this.cell * 0.42;
          fg.circle(px, py, 2.2 + 1.5 * pulse).fill({ color: 0xffffff, alpha: 0.6 * fade * kIn });
        }
      }
      this.winCells = this.winCells.filter((c) => !c.done);
    }

    // Bordo: lampo singolo o respiro continuo in free spins
    const rg = this.ringLayer;
    rg.clear();
    const flashP = this.borderFlash.duration > 0
      ? (now - this.borderFlash.start) / this.borderFlash.duration : 2;
    if (flashP >= 0 && flashP < 1) {
      const a = Math.sin(flashP * Math.PI);
      const col = this.borderFlash.color;
      rg.roundRect(1, 1, this.width3 - 2, this.height3 - 2, 16)
        .stroke({ width: 8 + 8 * a, color: col, alpha: 0.35 + 0.55 * a });
      rg.roundRect(6, 6, this.width3 - 12, this.height3 - 12, 12)
        .stroke({ width: 2, color: 0xffffff, alpha: 0.35 * a });
    } else if (this.borderFlash.duration > 0) {
      this.borderFlash.duration = 0;
    }
    if (this.bonusMode) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.8);
      const col = this.theme.goldLight ?? 0xffffff;
      rg.roundRect(1, 1, this.width3 - 2, this.height3 - 2, 16)
        .stroke({ width: 6 + 3 * pulse, color: col, alpha: 0.35 + 0.35 * pulse });
      rg.roundRect(2, 2, this.width3 - 4, this.height3 - 4, 15)
        .stroke({ width: 2, color: this.theme.gold, alpha: 0.5 + 0.3 * pulse });
      rg.roundRect(4, 4, this.width3 - 8, this.height3 - 8, 14)
        .stroke({ width: 1.5 + pulse, color: this.theme.start, alpha: 0.25 + 0.35 * pulse });
    }

    // Linee vincenti animate (scia luminosa in movimento)
    this.#renderLines(now);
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
    const special = new Set(this.specials.map((s) => `${s.r}:${s.row}`));
    const now = performance.now();
    this.winCells = [];

    for (let r = 0; r < GRID.cols; r++) {
      const reel = this.reels[r];
      const stop = this.stops[r];
      for (let row = 0; row < GRID.rows; row++) {
        const sprite = reel.sprites[stop + row];
        if (!sprite) continue;
        if (winning.has(`${r}:${row}`)) {
          sprite.alpha = 1;
          sprite.scale.set(paramScale(this.size, sprite.texture.width) * 1.06);
          // Simbolo premium vincente: gli si assegna la sua animazione
          const id = reel.strip[(stop + row) % reel.strip.length];
          const key = this.symbolKeys[id];
          const style = this.animStyles[key];
          if (style) {
            this.winCells.push({ r, row, sprite, key, style, start: now + r * 70, done: false });
          }
        } else {
          sprite.alpha = special.has(`${r}:${row}`) ? 1 : 0.3;
          sprite.scale.set(paramScale(this.size, sprite.texture.width));
        }
      }
    }
  }

  clearHighlight() {
    this.pops.clear();
    this.winCells = [];
    this.currentWins = null;
    for (const reel of this.reels) {
      // ripristina solo la finestra visibile: 15 sprite, non 940
      for (let i = 0; i < GRID.rows; i++) {
        const sprite = reel.sprites[(reel.visibleOffset ?? 0) + i];
        if (!sprite) continue;
        sprite.alpha = 1;
        sprite.rotation = 0;
        sprite.scale.set(this.size / sprite.texture.width);
      }
    }
    this.linesLayer.clear();
    this.focusedLine = -1;
  }

  /** Disegna le linee vincenti sopra i rulli. */
  drawLines(wins) {
    this.currentWins = wins ?? null;
    this.#renderLines(performance.now());
  }

  #renderLines(now) {
    const g = this.linesLayer;
    g.clear();
    const wins = this.currentWins;
    if (!wins?.length) return;
    const t = now / 1000;

    wins.forEach((win, index) => {
      const active = this.focusedLine === -1 || this.focusedLine === index;
      const points = win.positions.map((p) => ({
        x: p.reel * this.cell + this.cell / 2,
        y: p.row * this.cellH + this.cellH / 2,
      }));
      const pulse = 0.5 + 0.5 * Math.sin(t * 5 + index * 0.9);

      const trace = () => {
        g.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) g.lineTo(points[i].x, points[i].y);
      };

      // alone luminoso sotto la linea
      if (active) {
        trace();
        g.stroke({ width: 18 + 4 * pulse, color: this.theme.goldLight, alpha: 0.16 + 0.08 * pulse, cap: 'round', join: 'round' });
        trace();
        g.stroke({ width: 11, color: this.theme.gold, alpha: 0.3 + 0.12 * pulse, cap: 'round', join: 'round' });
      }

      trace();
      g.stroke({
        width: active ? 5.5 + pulse * 1.5 : 3,
        color: this.theme.goldLight,
        alpha: active ? 0.85 + 0.15 * pulse : 0.22,
        cap: 'round',
        join: 'round',
      });

      if (!active) return;

      // Anelli pulsanti sulle celle vincenti
      for (const p of points) {
        const rr = 16 + 5 * pulse;
        g.circle(p.x, p.y, rr).stroke({ width: 2.5, color: this.theme.goldLight, alpha: 0.3 + 0.35 * pulse });
        g.circle(p.x, p.y, rr + 6).stroke({ width: 1.2, color: 0xffffff, alpha: 0.15 + 0.2 * pulse });
      }

      // Scia di luce che percorre la linea (due punti sfalsati)
      if (points.length > 1) {
        for (const offset of [0, 0.5]) {
          const total = points.length - 1;
          const travel = ((now / 820 + index * 0.37 + offset) % 1) * total;
          const seg = Math.min(total - 1, Math.floor(travel));
          const f = travel - seg;
          const a = points[seg];
          const b = points[seg + 1];
          const bx = a.x + (b.x - a.x) * f;
          const by = a.y + (b.y - a.y) * f;
          g.circle(bx, by, 18).fill({ color: this.theme.goldLight, alpha: 0.16 });
          g.circle(bx, by, 9).fill({ color: this.theme.gold, alpha: 0.5 });
          g.circle(bx, by, 4.5).fill({ color: 0xffffff, alpha: 0.95 });
        }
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
