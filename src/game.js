/**
 * Orchestrazione del gioco sul client.
 *
 * Regola d'oro: il client NON decide nulla. Riceve grid, stop, vincite,
 * free spins e moltiplicatore dal server e li mette in scena.
 *
 * Layout verticale da telefono (stage 720x1080): logo, cornice con i rulli,
 * chip delle linee, barra messaggi, campi credito/puntata, PAYTABLE+AUTOPLAY
 * e il grande START. Nessun dato di RTP, ne' qui ne' nel paytable.
 */

import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';

import { BOX, FONT, GRID, LINE_COLORS, STAGE, money, themeOf } from './config.js';
import { Reels } from './reels.js';
import { Particles } from './particles.js';
import { Button, makeText } from './ui.js';
import { Tweens, delay, ease } from './tween.js';
import { audio } from './audio.js';
import { api, newKey } from './api.js';
import { openModal, paytableHtml } from './paytable.js';
import { asset } from './assets.js';
import { bridge } from './bridge.js';
import { layout } from './layout.js';

const short = (label) => label.replace(/\s*\([^)]*\)\s*$/, '');

/** Riquadro incassato, come i display del cabinet. */
function fieldBox(g, w, h, { fill, edge, radius = 14 }) {
  g.roundRect(0, 4, w, h, radius).fill({ color: 0x000000, alpha: 0.4 });
  g.roundRect(0, 0, w, h, radius).fill({ color: fill, alpha: 0.94 });
  g.roundRect(2, 2, w - 4, h * 0.48, Math.max(2, radius - 2)).fill({ color: 0xffffff, alpha: 0.06 });
  g.roundRect(2, h * 0.55, w - 4, h * 0.43, Math.max(2, radius - 2)).fill({ color: 0x000000, alpha: 0.22 });
  g.roundRect(0, 0, w, h, radius).stroke({ width: 2, color: edge, alpha: 0.9 });
  g.roundRect(4, 4, w - 8, h - 8, Math.max(2, radius - 4)).stroke({ width: 1, color: 0xffffff, alpha: 0.08 });
}

const cssColor = (num, a = 1) => {
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r},${g},${b},${a})`;
};

export class SlotGame {
  constructor(app, session, { onExit } = {}) {
    this.app = app;
    this.onExit = onExit;
    this.sessionId = session.sessionId;
    this.cfg = session.game;
    this.theme = themeOf(this.cfg.theme ?? this.cfg.id, this.cfg.id);
    this.bet = session.betCents;
    this.balance = session.balanceCents;
    bridge.balance(this.balance);
    this.bonus = session.bonus;
    this.provablyFair = session.provablyFair;
    this.hasFreeSpins = Boolean(this.cfg.freeSpins);

    this.tweens = new Tweens();
    this.busy = false;
    this.loopRunning = false;
    this.autoRemaining = 0;
    this.hurryUp = false;
    this._wake = null;
    this.teaseAlpha = 0;
    this.dead = false;
    this.hud = { balance: session.balanceCents, targetBalance: session.balanceCents };
  }

  async init() {
    await this.#loadTextures();
    this.#buildBackground();
    this.#buildHeader();
    this.#buildMachine();
    this.#buildChips();
    this.#buildMessageBar();
    this.#buildInfo();
    this.#buildFields();
    this.#buildButtons();
    this.#buildOverlay();
    this.#buildFooter();
    this.buildBgCoins();

    this._tick = (ticker) => {
      if (this.dead) return;
      const dt = Math.min(60, ticker.deltaMS);
      this.tweens.update(dt);
      this.reels.update(dt, performance.now());
      this.particles.update(dt);
      this.#updateTease(dt);
      this.#tickHud(dt);
      this.#tickLamps();
      this.#tickLights(dt);
      this.updateBgCoins(dt);
    };
    this.app.ticker.add(this._tick);

    this._onKey = (e) => {
      if (e.code !== 'Space') return;
      if (!document.getElementById('modal')?.classList.contains('hidden')) return;
      e.preventDefault();
      this.requestPlay();
    };
    window.addEventListener('keydown', this._onKey);

    this.#syncBonusUI();
    this.#tickHud(0);
    this.message('Piazza la tua puntata');

    if (this.bonus.active && this.bonus.spinsRemaining > 0) {
      this.#toast('Bonus in corso ripreso dal server');
      await delay(900);
      this.requestPlay();
    }
  }

  destroy() {
    this.dead = true;
    if (this._tick) this.app.ticker.remove(this._tick);
    if (this._onKey) window.removeEventListener('keydown', this._onKey);
    this.app.stage.removeChildren().forEach((child) => {
      try { child.destroy({ children: true }); } catch { /* gia' distrutto */ }
    });
  }

  // ── costruzione ─────────────────────────────────────────────────────────
  async #loadTextures() {
    const dir = asset(`assets/games/${this.cfg.id}`);
    const sheet = await Assets.load(`${dir}/symbols.json`);

    this.keys = {};
    this.textures = {};
    for (const s of this.cfg.symbols) {
      this.keys[s.id] = s.key;
      this.textures[s.key] = sheet.textures[s.key];
    }
    if (!this.textures[this.cfg.symbols[0].key]) throw new Error('Atlas simboli non caricato');

    // Dimensioni dell'atlas per il paytable (miniature 56px).
    const size = sheet.data?.meta?.size ?? sheet.meta?.size ?? null;
    this.atlas = size
      ? { cols: Math.round(size.w / 256), rows: Math.round(size.h / 256) }
      : { cols: 6, rows: Math.ceil((this.cfg.symbols.length + 3) / 6) };

    // Ogni slot ha la sua illustrazione dedicata; se manca torna al fondo del tema.
    let bgTex;
    try {
      bgTex = await Assets.load(`${dir}/art-bg.jpg?v=4`);
    } catch {
      bgTex = await Assets.load(`${dir}/bg.jpg?v=3`);
    }
    this.chrome = {
      bg: bgTex,
      frame: await Assets.load(`${dir}/frame.png?v=3`),
      title: await Assets.load(`${dir}/title.png?v=3`),
    };
  }

  #buildBackground() {
    const T = this.theme;
    // Fondo procedurale ricco: luci, raggi, bokeh e vignettatura.
    const cv = document.createElement('canvas');
    cv.width = STAGE.w;
    cv.height = STAGE.h;
    const ctx = cv.getContext('2d');
    const lin = ctx.createLinearGradient(0, 0, 0, STAGE.h);
    lin.addColorStop(0, cssColor(T.panel, 1));
    lin.addColorStop(0.45, '#0a0712');
    lin.addColorStop(1, '#050409');
    ctx.fillStyle = lin;
    ctx.fillRect(0, 0, STAGE.w, STAGE.h);

    // Alone luminoso in alto e bagliore del pulsante in basso
    let rg = ctx.createRadialGradient(STAGE.w / 2, 170, 20, STAGE.w / 2, 170, 520);
    rg.addColorStop(0, cssColor(T.gold, 0.34));
    rg.addColorStop(0.55, cssColor(T.gold, 0.08));
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, STAGE.w, STAGE.h);
    rg = ctx.createRadialGradient(STAGE.w / 2, STAGE.h - 120, 20, STAGE.w / 2, STAGE.h - 120, 460);
    rg.addColorStop(0, cssColor(T.start, 0.22));
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, STAGE.w, STAGE.h);

    // Raggi di luce diagonali
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const x = 80 + i * 100;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 70, 0);
      ctx.lineTo(x - 160 + i * 40, STAGE.h * 0.68);
      ctx.lineTo(x - 230 + i * 40, STAGE.h * 0.68);
      ctx.closePath();
      ctx.fillStyle = cssColor(T.gold, 0.028);
      ctx.fill();
    }
    ctx.restore();

    // Bokeh e polvere dorata
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * STAGE.w;
      const y = Math.random() * STAGE.h;
      const r = 4 + Math.random() * 30;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = cssColor(i % 3 ? T.gold : T.goldLight, 0.025 + Math.random() * 0.07);
      ctx.fill();
    }
    const base = new Sprite(Texture.from(cv));
    this.app.stage.addChild(base);

    // Scenografia del gioco (sbiadita) sopra il fondo
    const bg = new Sprite(this.chrome.bg);
    const tw = this.chrome.bg.width || STAGE.w;
    const th = this.chrome.bg.height || STAGE.h;
    const s = Math.max(STAGE.w / tw, STAGE.h / th);
    bg.width = tw * s;
    bg.height = th * s;
    bg.position.set((STAGE.w - bg.width) / 2, (STAGE.h - bg.height) / 2);
    bg.alpha = 1;
    this.app.stage.addChild(bg);

    // Vignettatura per far staccare il cabinet
    const ov = document.createElement('canvas');
    ov.width = STAGE.w;
    ov.height = STAGE.h;
    const o = ov.getContext('2d');
    const vg = o.createRadialGradient(STAGE.w / 2, 520, 220, STAGE.w / 2, 640, 900);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.62, 'rgba(3,2,8,0.2)');
    vg.addColorStop(1, 'rgba(2,1,6,0.62)');
    o.fillStyle = vg;
    o.fillRect(0, 0, STAGE.w, STAGE.h);
    const topGlow = o.createLinearGradient(0, 0, 0, 180);
    topGlow.addColorStop(0, 'rgba(0,0,0,0.42)');
    topGlow.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = topGlow;
    o.fillRect(0, 0, STAGE.w, 180);
    const overlay = new Sprite(Texture.from(ov));
    this.app.stage.addChild(overlay);
  }

  #buildHeader() {
    const title = new Sprite(this.chrome.title);
    const ratio = title.texture.width / title.texture.height;
    let h = BOX.logo.h;
    let w = h * ratio;
    // Largo al massimo quanto basta a non finire sotto i tasti tondi.
    const logoCx = BOX.logo.cx ?? STAGE.w / 2;
    const maxW = Math.min(STAGE.w - 180, BOX.logo.cx !== undefined ? 520 : STAGE.w - 180);
    if (w > maxW) {
      w = maxW;
      h = w / ratio;
    }
    title.width = w;
    title.height = h;
    title.anchor.set(0.5);
    title.position.set(logoCx, BOX.logo.y + BOX.logo.h / 2);
    this.app.stage.addChild(title);

    const { back, mute } = BOX.header;
    this.backButton = new Button({
      width: back.s, height: back.s, radius: back.s / 2, label: '‹', fontSize: 32, circular: true,
      fill: 0x0e0a18, stroke: this.theme.gold, textColor: this.theme.goldLight,
      onPress: () => { audio.play('click'); this.onExit?.(); },
    });
    this.backButton.position.set(back.x, back.y);
    this.backButton.alpha = 0.95;
    this.app.stage.addChild(this.backButton);

    this.muteButton = new Button({
      width: mute.s, height: mute.s, radius: mute.s / 2, label: '♪', fontSize: 22, circular: true,
      fill: 0x0e0a18, stroke: this.theme.gold, textColor: this.theme.goldLight,
      onPress: () => {
        const muted = audio.toggleMute();
        this.muteButton.setLabel(muted ? '✕' : '♪');
      },
    });
    this.muteButton.position.set(mute.x, mute.y);
    this.muteButton.alpha = 0.95;
    this.app.stage.addChild(this.muteButton);
  }

  #buildMachine() {
    const { x: fx, y: fy, w: fw, h: fh } = BOX.frame;
    const th = this.theme;
    const cx = fw / 2;
    const frame = new Graphics();
    // Ombra e corpo in lacca del cabinet
    frame.roundRect(-14, -6, fw + 28, fh + 30, 30).fill({ color: 0x000000, alpha: 0.55 });
    frame.roundRect(0, 0, fw, fh, 24).fill({ color: th.panel, alpha: 0.97 });
    frame.roundRect(3, 4, fw - 6, fh * 0.42, 21).fill({ color: 0xffffff, alpha: 0.075 });
    frame.roundRect(0, 0, fw, fh, 24).stroke({ width: 5, color: th.gold, alpha: 1 });
    frame.roundRect(7, 7, fw - 14, fh - 14, 18).stroke({ width: 1.6, color: th.goldLight, alpha: 0.55 });
    frame.roundRect(15, 15, fw - 30, fh - 30, 13).stroke({ width: 2, color: 0x000000, alpha: 0.5 });

    // Tetto del tempietto con tegole e medaglione centrale
    frame.moveTo(-9, 33).lineTo(7, 0).lineTo(fw - 7, 0).lineTo(fw + 9, 33).closePath()
      .fill({ color: th.panelEdge, alpha: 1 });
    frame.moveTo(7, 0).lineTo(fw - 7, 0).lineTo(fw + 9, 33).lineTo(-9, 33).closePath()
      .stroke({ width: 4, color: th.gold, alpha: 1 });
    frame.roundRect(4, -3, fw - 8, 10, 5).fill({ color: th.gold, alpha: 1 });
    frame.roundRect(10, -1, fw - 20, 3, 2).fill({ color: th.goldLight, alpha: 0.9 });
    for (let x = 26; x < fw - 20; x += 38) {
      frame.moveTo(x, 8).lineTo(x + 8, 27).stroke({ width: 1.6, color: th.gold, alpha: 0.4 });
    }
    frame.moveTo(8, 31).lineTo(fw - 8, 31).stroke({ width: 2, color: th.goldLight, alpha: 0.5 });
    for (const x of [4, fw - 4]) {
      frame.circle(x, 29, 7).fill({ color: th.gold, alpha: 1 });
      frame.circle(x - 1.5, 27.5, 2.2).fill({ color: th.goldLight, alpha: 0.9 });
    }
    frame.circle(cx, 9, 21).fill({ color: th.gold, alpha: 1 });
    frame.circle(cx, 9, 15).fill({ color: th.panel, alpha: 1 });
    frame.moveTo(cx, 0).lineTo(cx + 8, 9).lineTo(cx, 18).lineTo(cx - 8, 9).closePath()
      .fill({ color: th.start, alpha: 1 });
    frame.moveTo(cx, 3).lineTo(cx + 4, 9).lineTo(cx, 12).lineTo(cx - 4, 9).closePath()
      .fill({ color: 0xffffff, alpha: 0.32 });

    // Basamento con targhetta dorata
    frame.roundRect(0, fh - 24, fw, 24, 12).fill({ color: th.panel, alpha: 0.98 });
    frame.roundRect(0, fh - 24, fw, 24, 12).stroke({ width: 3.5, color: th.gold, alpha: 1 });
    frame.roundRect(cx - 48, fh - 19, 96, 13, 6).fill({ color: th.gold, alpha: 1 });
    frame.roundRect(cx - 38, fh - 15.5, 76, 6, 3).fill({ color: th.start, alpha: 0.9 });
    frame.circle(cx - 38, fh - 12.5, 3.4).fill({ color: 0xffffff, alpha: 0.75 });
    frame.circle(cx + 38, fh - 12.5, 3.4).fill({ color: 0xffffff, alpha: 0.75 });

    frame.position.set(fx, fy);
    if (layout.wide) frame.scale.set(layout.frameScale);
    this.app.stage.addChild(frame);

    // Lampadine a inseguimento lungo il bordo
    this.chaseLights = [];
    const addLight = (x, y) => {
      if (x > cx - 34 && x < cx + 34 && y < 36) return;
      this.chaseLights.push([x, y]);
    };
    for (let x = 26; x <= fw - 26; x += 28) addLight(x, 12);
    for (let x = 26; x <= fw - 26; x += 28) addLight(x, fh - 9);
    for (let y = 48; y <= fh - 40; y += 28) {
      addLight(11, y);
      addLight(fw - 11, y);
    }
    this.lightsLayer = new Graphics();
    this.lightsLayer.position.set(fx, fy);
    if (layout.wide) this.lightsLayer.scale.set(layout.frameScale);
    this.app.stage.addChild(this.lightsLayer);
    this.lightPhase = 0;

    this.reels = new Reels({
      textures: this.textures,
      strips: this.cfg.strips,
      symbolKeys: this.keys,
      theme: this.theme,
      onTick: () => audio.play('tick'),
      onStop: () => audio.play('stop'),
    });
    this.reels.position.set(GRID.x, GRID.y);
    this.app.stage.addChild(this.reels);

    this.particleLayer = new Container();
    this.particleLayer.position.set(GRID.x, GRID.y);
    this.particleLayer.eventMode = 'none';
    this.app.stage.addChild(this.particleLayer);
    this.particles = new Particles(this.particleLayer, this.textures);

    this.teaseGlow = new Graphics();
    this.teaseGlow.visible = false;
    this.app.stage.addChild(this.teaseGlow);
  }

  #buildChips() {
    const n = this.cfg.lineCount;
    const rows = n > 10 ? 2 : 1;
    const perRow = Math.ceil(n / rows);
    const gap = 6;
    const h = 26;
    const limitW = BOX.chips.w ?? BOX.msg.w;
    const cx = BOX.chips.cx ?? STAGE.w / 2;
    const w = Math.floor(Math.min(rows === 1 ? 92 : 62, (limitW - gap * (perRow - 1)) / perRow));
    const blockH = rows * h + (rows - 1) * gap;
    const blockY = BOX.chips.y + (BOX.chips.h - blockH) / 2;
    this.chips = [];

    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / perRow);
      const count = Math.min(perRow, n - row * perRow);
      const inRow = i % perRow;
      const total = count * w + gap * (count - 1);
      const x0 = cx - total / 2;

      const chip = new Container();
      chip.position.set(x0 + inRow * (w + gap), blockY + row * (h + gap));

      const g = new Graphics();
      const color = LINE_COLORS[i % LINE_COLORS.length];
      g.roundRect(0, 1, w, h, 6).fill({ color: 0x000000, alpha: 0.35 });
      g.roundRect(0, 0, w, h, 6).fill({ color: 0x0d0a15, alpha: 0.95 });
      g.roundRect(0, 0, w, 4, 3).fill({ color, alpha: 0.95 });
      g.roundRect(0, 0, w, h, 6).stroke({ width: 1.4, color, alpha: 0.8 });
      g.circle(w - 9, h / 2 + 1, 2.6).fill({ color, alpha: 0.95 });
      chip.addChild(g);

      const t = makeText(String(i + 1), {
        size: rows === 1 ? 16 : 14, fill: 0xf2eaf8, weight: '800', shadow: false,
      });
      t.anchor.set(0.5);
      t.position.set(w / 2 - 3, h / 2 + 1);
      chip.addChild(t);

      chip.alpha = 0.7;
      this.app.stage.addChild(chip);
      this.chips.push(chip);
    }
  }

  #buildMessageBar() {
    const { x, y, w, h } = BOX.msg;
    const root = new Container();
    root.position.set(x, y);
    this.app.stage.addChild(root);

    const bg = new Graphics();
    bg.roundRect(0, 4, w, h, 16).fill({ color: 0x000000, alpha: 0.42 });
    bg.roundRect(0, 0, w, h, 16).fill({ color: this.theme.msgBg, alpha: 0.96 });
    bg.roundRect(2, 2, w - 4, h * 0.5, 14).fill({ color: 0xffffff, alpha: 0.07 });
    bg.roundRect(2, h * 0.52, w - 4, h * 0.44, 14).fill({ color: 0x000000, alpha: 0.18 });
    bg.roundRect(0, 0, w, h, 16).stroke({ width: 2.5, color: this.theme.msgEdge, alpha: 0.9 });
    bg.roundRect(4, 4, w - 8, h - 8, 12).stroke({ width: 1, color: 0xffffff, alpha: 0.14 });
    root.addChild(bg);

    this.msgText = makeText('', {
      size: 25, fill: this.theme.goldLight, font: FONT.ui, weight: '800', letterSpacing: 0.4,
    });
    this.msgText.anchor.set(0.5);
    this.msgText.position.set(w / 2, h / 2);
    root.addChild(this.msgText);
  }

  #buildInfo() {
    const { x, y, w, h } = BOX.info;
    const root = new Container();
    root.position.set(x, y);
    this.app.stage.addChild(root);

    const g = new Graphics();
    g.roundRect(0, 0, w, h, 14).fill({ color: 0x0a0711, alpha: 0.72 });
    g.roundRect(0, 0, w, h, 14).stroke({ width: 1.5, color: this.theme.panelEdge, alpha: 0.6 });
    root.addChild(g);

    const wild = this.cfg.symbols.find((s) => s.kind === 'wild');
    const scatter = this.cfg.symbols.find((s) => s.kind === 'scatter');
    const items = [
      { type: 'text', text: `${this.cfg.lineCount} LINEE` },
      wild ? { type: 'text', text: `WILD · ${short(wild.label).toUpperCase()}` } : null,
      scatter ? { type: 'scatter', free: this.hasFreeSpins } : null,
    ].filter(Boolean);

    const cw = w / items.length;
    this.scatterLamps = [];
    this.scatterCount = 0;
    items.forEach((item, i) => {
      const cx = cw * (i + 0.5);
      if (i > 0) {
        const sep = new Graphics();
        sep.moveTo(cw * i, 10).lineTo(cw * i, h - 10)
          .stroke({ width: 1, color: this.theme.panelEdge, alpha: 0.4 });
        root.addChild(sep);
      }
      if (item.type === 'scatter') {
        // Pannello scatter con tre lampade che si accendono ad ogni simbolo
        const t = makeText(item.free ? 'SCATTER · 3+ GRATIS' : 'SCATTER · 3+ PAGA', {
          size: 12, fill: this.theme.goldLight, weight: '800', letterSpacing: 1.2, shadow: false,
        });
        t.anchor.set(0.5);
        t.position.set(cx, 17);
        root.addChild(t);
        const gap = 24;
        for (let k = 0; k < 3; k++) {
          const c = new Container();
          c.position.set(cx + (k - 1) * gap, 38);
          const lg = new Graphics();
          c.addChild(lg);
          root.addChild(c);
          this.scatterLamps.push({ c, g: lg, lit: false });
        }
        this.#setScatterLamps(0);
      } else {
        const t = makeText(item.text, {
          size: 16, fill: this.theme.textDim, weight: '700', letterSpacing: 1, shadow: false,
        });
        t.anchor.set(0.5);
        t.position.set(cx, h / 2);
        root.addChild(t);
      }
    });
  }

  /** Accende le lampade scatter in base al numero di simboli usciti. */
  #setScatterLamps(count) {
    this.scatterCount = count;
    (this.scatterLamps ?? []).forEach((lamp, i) => {
      const lit = i < Math.min(count, 3);
      lamp.lit = lit;
      const g = lamp.g;
      g.clear();
      g.circle(0, 2, 9.5).fill({ color: 0x000000, alpha: 0.5 });
      g.circle(0, 0, 9).fill({ color: lit ? 0xffe36a : 0x1b1626, alpha: 1 });
      if (lit) {
        g.circle(0, 0, 6).fill({ color: 0xffffff, alpha: 0.5 });
        g.circle(-2.5, -2.5, 2.2).fill({ color: 0xffffff, alpha: 0.8 });
      }
      g.circle(0, 0, 9).stroke({ width: 2, color: lit ? 0xfff6c8 : this.theme.panelEdge, alpha: lit ? 1 : 0.7 });
      lamp.c.scale.set(lit ? 1.12 : 1);
    });
  }

  #tickLights(dt) {
    if (!this.lightsLayer || !this.chaseLights?.length) return;
    this.lightPhase += dt;
    const g = this.lightsLayer;
    g.clear();
    const th = this.theme;
    for (let i = 0; i < this.chaseLights.length; i++) {
      const [x, y] = this.chaseLights[i];
      const wave = 0.5 + 0.5 * Math.sin(this.lightPhase * 0.006 + i * 0.85);
      const on = 0.2 + 0.8 * wave * wave;
      g.circle(x, y, 7).fill({ color: th.gold, alpha: 0.14 + on * 0.24 });
      g.circle(x, y, 3.4).fill({ color: th.goldLight, alpha: 0.3 + on * 0.7 });
      if (on > 0.7) g.circle(x, y, 1.5).fill({ color: 0xffffff, alpha: (on - 0.7) * 2.6 });
    }
  }

  #tickLamps() {
    if (!this.scatterLamps?.length) return;
    const t = performance.now() / 1000;
    const hot = this.scatterCount >= 3;
    this.scatterLamps.forEach((lamp, i) => {
      if (!lamp.lit) return;
      const pulse = hot ? 0.14 : 0.07;
      lamp.c.scale.set(1.12 + pulse * Math.sin(t * (hot ? 9 : 5) + i * 0.8));
    });
  }

  #buildFields() {
    const f = BOX.fields;
    const cy = f.credit.y ?? f.y;
    const by = f.bet.y ?? f.y;

    const creditRoot = new Container();
    creditRoot.position.set(f.credit.x, cy);
    this.app.stage.addChild(creditRoot);

    const cg = new Graphics();
    fieldBox(cg, f.credit.w, f.h, { fill: this.theme.msgBg, edge: this.theme.panelEdge });
    creditRoot.addChild(cg);
    const creditLabel = makeText('CREDITO', {
      size: 11, fill: this.theme.goldLight, weight: '800', letterSpacing: 2.2, shadow: false,
    });
    creditLabel.alpha = 0.8;
    creditLabel.anchor.set(0, 1);
    creditLabel.position.set(f.credit.x, cy - 5);
    this.app.stage.addChild(creditLabel);

    this.balanceText = makeText(money(this.balance), {
      size: 31, fill: this.theme.goldLight, font: FONT.ui, weight: '800',
    });
    this.balanceText.anchor.set(0.5);
    this.balanceText.position.set(f.credit.w / 2, f.h / 2);
    creditRoot.addChild(this.balanceText);

    const betRoot = new Container();
    betRoot.position.set(f.bet.x, by);
    this.app.stage.addChild(betRoot);

    const bg = new Graphics();
    fieldBox(bg, f.bet.w, f.h, { fill: this.theme.msgBg, edge: this.theme.panelEdge });
    betRoot.addChild(bg);
    const betLabel = makeText('PUNTATA', {
      size: 11, fill: this.theme.goldLight, weight: '800', letterSpacing: 2.2, shadow: false,
    });
    betLabel.alpha = 0.8;
    betLabel.anchor.set(0, 1);
    betLabel.position.set(f.bet.x, by - 5);
    this.app.stage.addChild(betLabel);

    this.betText = makeText(money(this.bet), {
      size: 29, fill: this.theme.goldLight, font: FONT.ui, weight: '800',
    });
    this.betText.anchor.set(0.5);
    this.betText.position.set(f.bet.w / 2, f.h / 2);
    betRoot.addChild(this.betText);

    const step = 50;
    this.minusButton = new Button({
      width: step, height: step, radius: step / 2, label: '−', fontSize: 26, bevel: true, circular: true,
      fill: this.theme.panel, stroke: this.theme.gold, textColor: this.theme.goldLight,
      onPress: () => this.#changeBet(-1),
    });
    this.minusButton.position.set(f.bet.x + 12, by + (f.h - step) / 2);
    this.app.stage.addChild(this.minusButton);

    this.plusButton = new Button({
      width: step, height: step, radius: step / 2, label: '+', fontSize: 24, bevel: true, circular: true,
      fill: this.theme.panel, stroke: this.theme.gold, textColor: this.theme.goldLight,
      onPress: () => this.#changeBet(1),
    });
    this.plusButton.position.set(f.bet.x + f.bet.w - step - 12, by + (f.h - step) / 2);
    this.app.stage.addChild(this.plusButton);
  }

  #buildButtons() {
    const b = BOX.buttons;

    this.paytableButton = new Button({
      width: b.paytable.w, height: b.h, radius: 16, label: 'PAGHE', fontSize: 22, bevel: true,
      fill: 0x0d0a16, stroke: this.theme.gold, textColor: this.theme.goldLight,
      onPress: () => this.#openInfo(),
    });
    this.paytableButton.position.set(b.paytable.x, b.paytable.y ?? b.y);
    this.app.stage.addChild(this.paytableButton);

    this.autoButton = new Button({
      width: b.auto.w, height: b.h, radius: 16, label: 'AUTO', fontSize: 22, bevel: true,
      fill: this.theme.panel, stroke: this.theme.gold, textColor: this.theme.goldLight,
      onPress: () => this.#toggleAuto(),
    });
    this.autoButton.position.set(b.auto.x, b.auto.y ?? b.y);
    this.app.stage.addChild(this.autoButton);

    const st = BOX.start;
    // Alone luminoso dietro il tasto principale
    const glow = new Graphics();
    glow.roundRect(st.x - 8, st.y + 4, st.w + 16, st.h + 4, 28).fill({ color: this.theme.start, alpha: 0.28 });
    glow.roundRect(st.x - 2, st.y + 16, st.w + 4, st.h - 12, 24).fill({ color: 0x000000, alpha: 0.35 });
    this.app.stage.addChild(glow);
    this.spinButton = new Button({
      width: st.w, height: st.h, radius: 22, label: 'START', sub: 'tocca per girare', fontSize: 46,
      fill: this.theme.start, stroke: this.theme.startEdge, textColor: 0xffffff, bevel: true,
      // Mentre gira lo stesso tasto ferma i rulli subito.
      onPress: () => (this.busy || this.loopRunning ? this.#hurry() : this.requestPlay()),
    });
    this.spinButton.position.set(st.x, st.y);
    this.spinButton.subText.style.fontSize = 19;
    this.spinButton.subText.style.fill = 0xf4fff0;
    this.spinButton.label.style.letterSpacing = 2;
    this.app.stage.addChild(this.spinButton);
  }

  #buildFooter() {
    const left = makeText('BIGBET365  ·  PROVABLY FAIR', {
      size: 11, fill: this.theme.textDim, weight: '800', letterSpacing: 2.2, shadow: false,
    });
    left.anchor.set(0, 0.5);
    left.position.set(30, BOX.footer.y + 6);
    left.alpha = 0.55;
    this.app.stage.addChild(left);
  }

  #buildOverlay() {
    const overlay = new Container();
    overlay.visible = false;
    overlay.alpha = 0;

    const dim = new Graphics();
    dim.rect(0, 0, STAGE.w, STAGE.h).fill({ color: 0x080301, alpha: 0.72 });
    overlay.addChild(dim);

    const w = 620;
    const h = 250;
    const x = (STAGE.w - w) / 2;
    const y = (STAGE.h - h) / 2;

    const panel = new Graphics();
    panel.roundRect(x, y, w, h, 14).fill({ color: this.theme.panel, alpha: 0.97 });
    panel.roundRect(x, y, w, h, 14).stroke({ width: 4, color: this.theme.gold, alpha: 0.9 });
    panel.roundRect(x + 8, y + 8, w - 16, h - 16, 10).stroke({ width: 1, color: this.theme.goldLight, alpha: 0.25 });
    overlay.addChild(panel);

    this.overlayTitle = makeText('', {
      size: 48, fill: this.theme.goldLight, font: FONT.display, weight: '700', letterSpacing: 2,
    });
    this.overlayTitle.anchor.set(0.5);
    this.overlayTitle.position.set(STAGE.w / 2, y + 102);
    overlay.addChild(this.overlayTitle);

    this.overlaySub = makeText('', { size: 22, fill: this.theme.text, weight: '600' });
    this.overlaySub.anchor.set(0.5);
    this.overlaySub.position.set(STAGE.w / 2, y + 168);
    overlay.addChild(this.overlaySub);

    this.overlay = overlay;
    this.app.stage.addChild(overlay);
  }

  // ── stato e HUD ─────────────────────────────────────────────────────────
  #tickHud(dt) {
    if (!this.balanceText) return;
    const k = 1 - Math.exp(-dt / 130);
    this.hud.balance += (this.hud.targetBalance - this.hud.balance) * k;
    if (Math.abs(this.hud.targetBalance - this.hud.balance) < 1) this.hud.balance = this.hud.targetBalance;
    this.balanceText.text = money(Math.round(this.hud.balance));
  }

  #updateBet() {
    this.betText.text = money(this.bet);
  }

  #focusChips(index) {
    this.chips?.forEach((chip, i) => {
      chip.alpha = index < 0 ? 0.7 : i === index ? 1 : 0.24;
      chip.scale.set(i === index && index >= 0 ? 1.08 : 1);
    });
  }

  /** Testo della barra messaggi. */
  message(text, tone = 'idle') {
    if (!this.msgText) return;
    this.msgText.text = text;
    this.msgText.style.fill =
      tone === 'win' ? this.theme.win : tone === 'alert' ? 0xff9a8a : this.theme.goldLight;
    if (tone === 'win') {
      this.msgText.scale.set(1.35);
      this.tweens.to(this.msgText.scale, { x: 1, y: 1 }, { duration: 420, easing: ease.outBack });
    }
  }

  #bonusActive() {
    return Boolean(this.bonus?.active && this.bonus.spinsRemaining > 0);
  }

  #syncBonusUI() {
    const active = this.#bonusActive();
    this.reels?.setBonusMode(active);
    this.spinButton.setLabel(active ? 'GRATIS' : 'START');
    if (this.spinButton.subText) {
      this.spinButton.subText.text = active
        ? `×${this.bonus.multiplier} · ${this.bonus.spinsRemaining} giri`
        : 'tocca per girare';
    }
    if (active) this.message(`FREE SPINS ×${this.bonus.multiplier} — ${this.bonus.spinsRemaining} giri`);
    this.#updateControls();
  }

  #updateControls() {
    const active = this.#bonusActive();
    const spinning = this.busy || this.loopRunning;

    // Durante il giro il tasto grande diventa STOP: resta sempre premibile.
    this.spinButton.setEnabled(true);
    this.spinButton.setLabel(spinning ? 'STOP' : 'START');
    this.spinButton.subText.text = active
      ? `×${this.bonus.multiplier} · ${this.bonus.spinsRemaining} giri`
      : spinning
        ? 'tocca per fermare'
        : 'tocca per girare';

    this.minusButton.setEnabled(!spinning && !active && this.#betIndex() > 0);
    this.plusButton.setEnabled(!spinning && !active && this.#betIndex() < this.cfg.betOptions.length - 1);

    // L'autoplay si spegne anche mentre gira: era il motivo per cui il STOP
    // sembrava non funzionare (il tasto era disabilitato per tutto il giro).
    this.autoButton.setEnabled(this.autoRemaining > 0 ? true : !spinning && !active);
    this.autoButton.setLabel(this.autoRemaining > 0 ? `STOP ${this.autoRemaining}` : 'AUTO');
  }

  /** Ferma subito: accorcia rulli e attese, l'esito resta quello del server. */
  #hurry() {
    if (!this.busy && !this.loopRunning) return;
    this.hurryUp = true;
    this.reels.hurry();
    this._wake?.();
    audio.play('click');
  }

  /** Attesa interrompibile dal tasto STOP. */
  #wait(ms) {
    return new Promise((resolve) => {
      if (this.dead || this.hurryUp) return resolve();
      const done = () => {
        clearTimeout(timer);
        if (this._wake === done) this._wake = null;
        resolve();
      };
      const timer = setTimeout(done, ms);
      this._wake = done;
    });
  }

  #betIndex() {
    const i = this.cfg.betOptions.indexOf(this.bet);
    return i < 0 ? 0 : i;
  }

  #changeBet(dir) {
    if (this.busy || this.#bonusActive()) return;
    const options = this.cfg.betOptions;
    const next = Math.max(0, Math.min(options.length - 1, this.#betIndex() + dir));
    if (options[next] === this.bet) return;
    this.bet = options[next];
    this.#updateBet();
    this.#updateControls();
    this.message('Piazza la tua puntata');
    audio.play('click');
  }

  #toggleAuto() {
    if (this.autoRemaining > 0) {
      this.autoRemaining = 0;
      this.autoButton.setLabel('AUTO');
      this.message('Autoplay fermato');
      audio.play('click');
      return;
    }
    if ((this.busy && !this.loopRunning) || this.#bonusActive()) return;
    this.autoRemaining = 10;
    this.autoButton.setLabel('STOP 10');
    this.message('Autoplay: 10 giri');
    audio.play('click');
    this.requestPlay();
  }

  #openInfo() {
    audio.play('click');
    openModal(paytableHtml({
      cfg: this.cfg,
      state: { provablyFair: this.provablyFair },
      atlas: this.atlas,
      theme: this.theme,
    }));

    document.getElementById('topup')?.addEventListener('click', async () => {
      try {
        const res = await api.topUp(this.sessionId);
        this.balance = res.balanceCents;
        this.hud.targetBalance = res.balanceCents;
        bridge.balance(res.balanceCents);
        this.#updateControls();
        this.#toast('Crediti ricaricati');
      } catch (err) {
        this.#toast(err.message);
      }
    });

    document.getElementById('reveal-seed')?.addEventListener('click', async () => {
      try {
        const r = await api.reveal(this.sessionId);
        const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        document.getElementById('reveal-out').innerHTML =
          `<div class="seed"><div><b>server seed</b><code>${esc(r.serverSeed)}</code></div>
           <div><b>client seed</b><code>${esc(r.clientSeed)}</code></div>
           <div><b>nonce</b> ${esc(r.nonce)} · <b>spin</b> ${esc(r.spins)}</div></div>`;
      } catch (err) {
        document.getElementById('reveal-out').textContent = err.message;
      }
    });
  }

  #toast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  // ── gioco ───────────────────────────────────────────────────────────────
  async requestPlay() {
    if (this.busy || this.loopRunning || this.dead) return;
    this.loopRunning = true;

    try {
      await this.#spinOnce();

      while (this.#bonusActive() && !this.dead) {
        audio.startLoop();
        await this.#spinOnce();
      }

      while (this.autoRemaining > 0 && !this.dead) {
        await this.#wait(420);
        if (this.autoRemaining === 0 || this.dead) break;
        this.autoRemaining -= 1;
        this.autoButton.setLabel(this.autoRemaining > 0 ? `STOP ${this.autoRemaining}` : 'AUTO');
        await this.#spinOnce();
      }
    } catch (err) {
      console.error(err);
      if (!this.dead) this.#toast('Errore di gioco');
    } finally {
      this.loopRunning = false;
      this.busy = false;
      if (!this.dead) this.#updateControls();
    }
  }

  async #spinOnce() {
    this.busy = true;
    this.hurryUp = false;
    this.#updateControls();
    this.reels.clearHighlight();
    this.reels.clearSpecials();
    this.reels.setBonusMode(this.#bonusActive());
    this.#setScatterLamps(0);
    this.#focusChips(-1);

    const active = this.#bonusActive();
    this.message(active ? `FREE SPINS ×${this.bonus.multiplier} — ${this.bonus.spinsRemaining} giri` : 'Gira…');

    audio.startLoop();
    this.reels.startIdle();
    this.#spinTilt(true);

    let result;
    try {
      result = await api.spin(this.sessionId, this.bet, newKey());
    } catch (err) {
      this.reels.idle = false;
      audio.stopLoop();
      this.busy = false;
      this.#updateControls();
      if (err.status === 402) {
        this.message('Saldo insufficiente: ricarica da PAGHE', 'alert');
        this.#toast('Saldo insufficiente');
      } else if (err.status === 404) {
        this.message('Sessione scaduta: torna alla lobby', 'alert');
        this.#toast('Sessione scaduta');
      } else {
        this.message('Errore di rete', 'alert');
        this.#toast(err.message ?? 'Errore di rete');
      }
      throw err;
    }

    if (this.dead) return;

    // Se STOP era gia' stato premuto mentre aspettavamo il server, i rulli
    // si fermano subito invece di fare il giro completo.
    const quick = this.hurryUp;
    this.#spinTilt(false);
    this.slam();
    await this.reels.stopAt(result.stops, {
      duration: quick ? 360 : 1250,
      stagger: quick ? 55 : 190,
      teaserReel: result.teaser?.reel ?? -1,
      onTeaser: (r) => {
        if (!this.hurryUp) this.#startTease(r);
      },
    });
    audio.stopLoop();

    // Simboli speciali atterrati: si illuminano subito
    this.reels.showSpecials(result.grid, this.cfg.symbols);
    this.#setScatterLamps(result.scatterCount ?? 0);
    if (result.scatterCount > 0) {
      audio.play('scatter');
      this.reels.flashBorder(0xffe9a8, 900 + result.scatterCount * 180);
      if (!this.hurryUp) await this.#wait(result.scatterCount >= 3 ? 420 : 220);
    }

    this.bet = result.betCents;
    this.#updateBet();
    this.balance = result.balanceCents;
    this.hud.targetBalance = result.balanceCents;
    bridge.balance(result.balanceCents);
    this.bonus = result.bonus;

    await this.#present(result);

    this.#syncBonusUI();
    this.busy = false;
    this.hurryUp = false;
    this.#updateControls();
  }

  async #present(result) {
    this.reels.showSpecials(result.grid, this.cfg.symbols);
    if (result.wins.length > 0) {
      this.reels.highlight(result.wins);
      // I simboli vincenti rimbalzano appena comparsi
      const cells = [];
      const seen = new Set();
      for (const win of result.wins) {
        for (const pos of win.positions) {
          const key = `${pos.reel}:${pos.row}`;
          if (!seen.has(key)) { seen.add(key); cells.push(pos); }
        }
      }
      this.reels.popCells(cells);

      const maxFocus = Math.min(result.wins.length, 6);
      for (let i = 0; i < maxFocus && !this.dead; i++) {
        this.reels.focusedLine = i;
        this.reels.drawLines(result.wins);
        this.#focusChips(result.wins[i].line);
        await this.#wait(260);
      }
      this.reels.focusedLine = -1;
      this.reels.drawLines(result.wins);
      this.#focusChips(-1);

      const first = result.wins[0].positions[0];
      const center = this.reels.cellCenter(first.reel, first.row);
      this.particles.burst(center.x, center.y, {
        count: Math.min(40, 12 + Math.round(result.winCents / this.bet)),
        kind: 'coin',
      });
      this.particles.burst(center.x, center.y, { count: 16, kind: 'spark', spread: 1.6 });
      // scossa dello schermo sulle vincite grosse
      if (result.winCents >= this.bet * 20) { this.#shake(520); this.#flash(); }

      const big = result.winCents >= this.bet * 20;
      audio.play(big ? 'bigwin' : 'win');
      if (result.winCents >= this.bet * 100) {
        this.#shake(700); this.#flash(); this.confetti(1800); this.#explosionRing(); this.bgPulse();
        await this.#showOverlay('EPIC WIN', money(result.winCents), 2400);
      } else if (result.winCents >= this.bet * 50) {
        this.#shake(560); this.#flash();
        await this.#showOverlay('MEGA WIN', money(result.winCents), 2000);
      } else if (big) {
        this.#shake(420); this.#flash();
        await this.#showOverlay('BIG WIN', money(result.winCents), 1600);
      }
      await this.#countUp(result.winCents);
      audio.play('coin');
    } else {
      this.reels.clearHighlight();
      this.message(this.#bonusActive()
        ? `FREE SPINS ×${this.bonus.multiplier} — ${this.bonus.spinsRemaining} giri`
        : 'Nessuna vincita');
    }

    if (result.awarded) {
      audio.play('bonus');
      this.#shake(600); this.#flash();
      this.reels.flashBorder(this.theme.goldLight, 1600);
      this.#setScatterLamps(3);
      const center = { x: STAGE.w / 2, y: STAGE.h / 2 };
      this.particles.burst(center.x, center.y, { count: 30, kind: 'spark', spread: 2 });
      this.particles.burst(center.x, center.y, { count: 20, kind: 'coin', spread: 2 });
      this.message(`FREE SPINS ×${result.awarded.multiplier} — ${result.awarded.spins} giri`);
      await this.#showOverlay(
        `FREE SPINS ×${result.awarded.multiplier}`,
        `${result.awarded.spins} giri gratuiti · ${result.awarded.scatterCount} scatter`,
        1900,
      );
    }

    if (!this.#bonusActive() && result.isFreeSpin && result.bonus?.winTotalCents > 0) {
      await this.#showOverlay('BONUS COMPLETATO', `Vincita totale ${money(result.bonus.winTotalCents)}`, 2100);
      this.message(`Bonus completato: ${money(result.bonus.winTotalCents)}`, 'win');
    }
  }

  /** Conta la vincita nella barra messaggi. */
  #countUp(cents) {
    const start = performance.now();
    const ms = this.hurryUp ? 220 : Math.min(1200, 400 + cents / 25);
    return new Promise((resolve) => {
      const step = () => {
        if (this.dead) return resolve();
        const p = Math.min(1, (performance.now() - start) / ms);
        const v = Math.round(cents * (1 - (1 - p) ** 3));
        this.message(`VINCITA ${money(v)}`, 'win');
        if (p < 1) setTimeout(step, 16);
        else resolve();
      };
      step();
    });
  }

  /** Scossa breve dello stage sulle vincite grosse. */
  #shake(duration = 400) {
    const stage = this.app.stage;
    const baseX = stage.x;
    const baseY = stage.y;
    const start = performance.now();
    const tick = () => {
      if (this.dead) { stage.position.set(baseX, baseY); return; }
      const t = (performance.now() - start) / duration;
      if (t >= 1) { stage.position.set(baseX, baseY); return; }
      const amp = (1 - t) * 14;
      stage.x = baseX + (Math.random() - 0.5) * amp * 2;
      stage.y = baseY + (Math.random() - 0.5) * amp * 2;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /** Flash bianco breve sulle vincite grosse. */
  #flash() {
    const flash = new Graphics();
    flash.rect(0, 0, STAGE.w, STAGE.h).fill({ color: 0xffffff, alpha: 0.35 });
    this.app.stage.addChild(flash);
    this.tweens.to(flash, { alpha: 0 }, { duration: 380, easing: ease.outCubic, onComplete: () => { try { flash.destroy(); } catch {} } });
  }

  /** Inclinazione prospettica durante lo spin. */
  #spinTilt(on) {
    const stage = this.app.stage;
    const targetSkew = on ? 0.05 : 0;
    const targetScale = on ? 1.015 : 1;
    this.tweens.to(stage.skew, { x: targetSkew }, { duration: on ? 260 : 320, easing: on ? ease.outCubic : ease.outBack });
    this.tweens.to(stage.scale, { x: targetScale, y: targetScale }, { duration: on ? 260 : 320, easing: on ? ease.outCubic : ease.outBack });
  }

  /** Anello esplosivo dal centro. */
  #explosionRing() {
    const ring = new Graphics();
    ring.circle(STAGE.w / 2, STAGE.h / 2, 10).stroke({ width: 8, color: this.theme.goldLight, alpha: 0.9 });
    this.app.stage.addChild(ring);
    let r = 10;
    const tick = () => {
      if (this.dead) { try { ring.destroy(); } catch {} return; }
      r += 18;
      ring.clear();
      ring.circle(STAGE.w / 2, STAGE.h / 2, r).stroke({ width: Math.max(1, 8 - r / 60), color: this.theme.goldLight, alpha: Math.max(0, 1 - r / 260) });
      if (r < 260) requestAnimationFrame(tick);
      else try { ring.destroy(); } catch {}
    };
    requestAnimationFrame(tick);
  }

  /** Pioggia di confetti colorati. */
  #confetti(duration = 1800) {
    const colors = [0xff5a7a, 0xffd166, 0x06d6a0, 0x118ab2, 0x9b5de5, 0xf15bb5, 0xfee440];
    const pieces = [];
    const layer = this.app.stage;
    for (let i = 0; i < 120; i++) {
      const g = new Graphics();
      const w = 6 + Math.random() * 10;
      const h = 4 + Math.random() * 8;
      g.rect(-w / 2, -h / 2, w, h).fill({ color: colors[i % colors.length] });
      g.position.set(Math.random() * STAGE.w, -20 - Math.random() * 80);
      g.rotation = Math.random() * Math.PI;
      layer.addChild(g);
      pieces.push({ g, vx: (Math.random() - 0.5) * 260, vy: 200 + Math.random() * 400, spin: (Math.random() - 0.5) * 12, life: duration, age: 0 });
    }
    const start = performance.now();
    const tick = () => {
      if (this.dead) { pieces.forEach(p => p.g.destroy()); return; }
      const dt = 16;
      let alive = false;
      for (const p of pieces) {
        p.age += dt;
        if (p.age > p.life) { p.g.visible = false; continue; }
        alive = true;
        p.g.x += p.vx * (dt / 1000);
        p.g.y += p.vy * (dt / 1000);
        p.vy += 600 * (dt / 1000);
        p.g.rotation += p.spin * (dt / 1000);
        p.g.alpha = Math.max(0, 1 - p.age / p.life);
      }
      if (alive && performance.now() - start < duration + 600) requestAnimationFrame(tick);
      else pieces.forEach(p => { try { p.g.destroy(); } catch {} });
    };
    requestAnimationFrame(tick);
  }

  /** Monete fluttuanti sullo sfondo. */
  buildBgCoins() {
    this.bgCoins = [];
    const layer = new Container();
    this.app.stage.addChildAt(layer, 0);
    this.bgCoinLayer = layer;
    const tex = this.textures?.coin;
    if (!tex) return;
    for (let i = 0; i < 18; i++) {
      const s = new Sprite(tex);
      s.anchor.set(0.5);
      const size = 18 + Math.random() * 26;
      s.width = size; s.height = size;
      s.x = Math.random() * STAGE.w;
      s.y = Math.random() * STAGE.h;
      s.alpha = 0.08 + Math.random() * 0.12;
      s.rotation = Math.random() * Math.PI;
      layer.addChild(s);
      this.bgCoins.push({ s, vy: -(12 + Math.random() * 28), vx: (Math.random() - 0.5) * 8, spin: (Math.random() - 0.5) * 1.2 });
    }
  }

  updateBgCoins(dt) {
    if (!this.bgCoins?.length) return;
    const s = dt / 1000;
    for (const c of this.bgCoins) {
      c.s.y += c.vy * s;
      c.s.x += c.vx * s;
      c.s.rotation += c.spin * s;
      if (c.s.y < -40) { c.s.y = STAGE.h + 40; c.s.x = Math.random() * STAGE.w; }
      if (c.s.x < -40) c.s.x = STAGE.w + 40;
      if (c.s.x > STAGE.w + 40) c.s.x = -40;
    }
  }

  /** Pioggia di confetti colorati. */
  confetti(duration = 1800) {
    const colors = [0xff5a7a, 0xffd166, 0x06d6a0, 0x118ab2, 0x9b5de5, 0xf15bb5, 0xfee440];
    const pieces = [];
    const layer = this.app.stage;
    for (let i = 0; i < 120; i++) {
      const g = new Graphics();
      const w = 6 + Math.random() * 10;
      const h = 4 + Math.random() * 8;
      g.rect(-w / 2, -h / 2, w, h).fill({ color: colors[i % colors.length] });
      g.position.set(Math.random() * STAGE.w, -20 - Math.random() * 80);
      g.rotation = Math.random() * Math.PI;
      layer.addChild(g);
      pieces.push({ g, vx: (Math.random() - 0.5) * 260, vy: 200 + Math.random() * 400, spin: (Math.random() - 0.5) * 12, life: duration, age: 0 });
    }
    const start = performance.now();
    const tick = () => {
      if (this.dead) { pieces.forEach(p => p.g.destroy()); return; }
      const dt = 16;
      let alive = false;
      for (const p of pieces) {
        p.age += dt;
        if (p.age > p.life) { p.g.visible = false; continue; }
        alive = true;
        p.g.x += p.vx * (dt / 1000);
        p.g.y += p.vy * (dt / 1000);
        p.vy += 600 * (dt / 1000);
        p.g.rotation += p.spin * (dt / 1000);
        p.g.alpha = Math.max(0, 1 - p.age / p.life);
      }
      if (alive && performance.now() - start < duration + 600) requestAnimationFrame(tick);
      else pieces.forEach(p => { try { p.g.destroy(); } catch {} });
    };
    requestAnimationFrame(tick);
  }

  /** Colpo secco dei rulli all'arrivo. */
  slam() {
    const r = this.reels;
    r.scale.set(1.06);
    this.tweens.to(r.scale, { x: 1, y: 1 }, { duration: 260, easing: ease.outElastic });
  }

  /** Bagliore dello sfondo sulle vincite epiche. */
  bgPulse() {
    if (!this.bgCoinLayer) return;
    this.bgCoinLayer.alpha = 1.6;
    this.tweens.to(this.bgCoinLayer, { alpha: 1 }, { duration: 900, easing: ease.outCubic });
  }

  #startTease(reel) {
    const x = GRID.x + reel * GRID.cellW;
    const g = this.teaseGlow;
    g.clear();
    g.roundRect(x + 2, GRID.y, GRID.cellW - 4, GRID.rows * GRID.cellH, 6)
      .fill({ color: 0xffe9a8, alpha: 0.16 })
      .stroke({ width: 3, color: this.theme.goldLight, alpha: 0.55 });
    g.visible = true;
    this.teaseAlpha = 1;
    audio.play('scatter');
  }

  #updateTease(dt) {
    if (!this.teaseGlow?.visible) return;
    this.teaseAlpha = Math.max(0, this.teaseAlpha - dt / 1400);
    this.teaseGlow.alpha = this.teaseAlpha * (0.55 + 0.45 * Math.sin(performance.now() / 90));
    if (this.teaseAlpha <= 0) this.teaseGlow.visible = false;
  }

  #showOverlay(title, sub, duration = 1800) {
    return new Promise((resolve) => {
      if (this.dead) return resolve();
      this.overlay.visible = true;
      this.overlayTitle.text = title;
      this.overlaySub.text = sub;
      this.tweens.to(this.overlay, { alpha: 1 }, { duration: 220, easing: ease.outCubic });
      setTimeout(() => {
        if (this.dead) return resolve();
        this.tweens.to(this.overlay, { alpha: 0 }, {
          duration: 260,
          easing: ease.outCubic,
          onComplete: () => {
            this.overlay.visible = false;
            resolve();
          },
        });
      }, duration);
    });
  }
}
