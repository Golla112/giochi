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
import { Button, darken, makeText } from './ui.js';
import { Tweens, delay, ease } from './tween.js';
import { audio } from './audio.js';
import { api, newKey } from './api.js';
import { openModal, paytableHtml } from './paytable.js';
import { asset } from './assets.js';
import { bridge } from './bridge.js';
import { layout } from './layout.js';
import { drawWorldGlyph, playBonusScene } from './bonus-scene.js';

const short = (label) => label.replace(/\s*\([^)]*\)\s*$/, '');

/** Tema grafico -> mondo, per cambiare cabinet e atmosfera a ogni slot. */
const WORLD_BY_THEME = {
  corona: 'corona', gelo: 'nordico', sole: 'egitto', olimpo: 'olimpo',
  tuono: 'tuono', cosmo: 'spazio', pirata: 'pirata', show: 'show',
  dolce: 'dolce', frutti: 'frutta', mare: 'oceano', bosco: 'giungla',
};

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
    this.world = this.cfg.world ?? WORLD_BY_THEME[this.cfg.theme] ?? 'corona';
    this.bet = session.betCents;
    this.balance = session.balanceCents;
    bridge.balance(this.balance);
    this.bonus = session.bonus;
    this.provablyFair = session.provablyFair;
    this.hasFreeSpins = Boolean(this.cfg.freeSpins);

    // Animazione dei simboli premium vincenti, scelta dal nome del simbolo.
    this.premiumAnim = {};
    let pi = 0;
    for (const s of this.cfg.symbols) {
      if (s.kind !== 'premium') continue;
      const l = short(s.label).toLowerCase();
      this.premiumAnim[s.key] = /occhio|eye/.test(l) ? 'eye'
        : /corona|crown/.test(l) ? 'crown'
          : /gemma|diamante|stella|moneta|calice/.test(l) ? 'shine'
            : (pi % 2 ? 'shine' : 'default');
      pi++;
    }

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
    audio.startMusic(this.world);
    this.#buildBackground();
    this.#buildAmbient();
    this.#buildHeader();
    this.#buildMachine();
    this.#buildFloat();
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
      this.#tickAmbient(dt);
      this.#tickFeature(dt);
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
    audio.stopMusic();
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

  /** Ambiente vivo: raggi di luce e particelle del tema dietro il cabinet. */
  #buildAmbient() {
    const cv = document.createElement('canvas');
    cv.width = STAGE.w;
    cv.height = STAGE.h;
    const ctx = cv.getContext('2d');
    ctx.translate(STAGE.w / 2, -80);
    for (let i = 0; i < 9; i++) {
      ctx.save();
      ctx.rotate(-0.9 + i * 0.22);
      const grd = ctx.createLinearGradient(0, 0, 0, STAGE.h);
      grd.addColorStop(0, cssColor(this.theme.goldLight, 0.17));
      grd.addColorStop(0.7, cssColor(this.theme.gold, 0.035));
      grd.addColorStop(1, cssColor(this.theme.gold, 0));
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-160, STAGE.h);
      ctx.lineTo(160, STAGE.h);
      ctx.lineTo(18, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    this.rays = new Sprite(Texture.from(cv));
    this.rays.anchor.set(0.5, 0);
    this.rays.position.set(STAGE.w / 2, -20);
    this.rays.alpha = 0.55;
    this.rays.eventMode = 'none';
    this.app.stage.addChild(this.rays);

    this.ambient = [];
    this.ambientClock = 0;
    const spark = this.textures.spark ?? this.textures.coin;
    const coin = this.textures.coin ?? spark;
    const soft = ['nordico', 'oceano', 'spazio', 'dolce'].includes(this.world);
    const tint = {
      nordico: 0xe2f6ff, oceano: 0x9fe8ff, spazio: 0xd8c8ff, dolce: 0xffd6ec,
      egitto: 0xffe6a8, corona: 0xffe6a8, tuono: 0xbfe8ff, show: 0xffe0b0,
    }[this.world];
    for (let i = 0; i < 28; i++) {
      const spr = new Sprite(i % 4 === 0 ? coin : spark);
      if (!spr.texture) continue;
      const size = soft ? 10 + Math.random() * 26 : 11 + Math.random() * 20;
      spr.width = size;
      spr.height = size;
      spr.anchor.set(0.5);
      if (tint) spr.tint = tint;
      spr.alpha = 0.22 + Math.random() * 0.4;
      spr.x = Math.random() * STAGE.w;
      spr.y = Math.random() * STAGE.h;
      if (['spazio', 'dolce', 'show'].includes(this.world)) spr.rotation = Math.random() * Math.PI;
      this.app.stage.addChild(spr);
      this.ambient.push({
        spr,
        vy: (this.world === 'nordico' ? 18 : 8) + Math.random() * 28,
        vx: (Math.random() - 0.5) * 16,
        amp: 10 + Math.random() * 28,
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.3,
        base: spr.alpha,
      });
    }
  }

  #tickAmbient(dt) {
    if (!this.rays) return;
    this.ambientClock += dt;
    const bonus = this.#bonusActive();
    const tease = this.teaseReel >= 0;
    this.rays.rotation = Math.sin(this.ambientClock * 0.00016) * 0.1;
    this.rays.alpha = (bonus || tease ? 0.82 : 0.48) + Math.sin(this.ambientClock * 0.0013) * 0.1;
    const s = dt / 1000;
    const boost = bonus ? 1.7 : tease ? 1.4 : 1;
    for (const p of this.ambient) {
      p.spr.y -= p.vy * s * boost;
      p.spr.x += (p.vx + Math.sin(this.ambientClock * 0.001 + p.phase) * p.amp) * s;
      if (p.spr.y < -34) { p.spr.y = STAGE.h + 34; p.spr.x = Math.random() * STAGE.w; }
      if (p.spr.x < -34) p.spr.x = STAGE.w + 34;
      else if (p.spr.x > STAGE.w + 34) p.spr.x = -34;
      p.spr.rotation += p.spin * s * boost;
      p.spr.alpha = Math.min(0.85, p.base * (bonus ? 1.5 : 1) * (0.55 + 0.45 * Math.sin(this.ambientClock * 0.0015 + p.phase)));
    }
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
      width: back.s, height: back.s, radius: back.s / 2, label: '‹', fontSize: 36, weight: '900', letterSpacing: 0, circular: true, bevel: true,
      fill: 0x1a1226, stroke: this.theme.gold, textColor: this.theme.goldLight,
      textStroke: darken(this.theme.gold, 0.7), textStrokeWidth: 4,
      onPress: () => { audio.play('click'); this.onExit?.(); },
    });
    this.backButton.position.set(back.x, back.y);
    this.backButton.alpha = 0.95;
    this.app.stage.addChild(this.backButton);

    this.muteButton = new Button({
      width: mute.s, height: mute.s, radius: mute.s / 2, label: '♪', fontSize: 25, weight: '900', letterSpacing: 0, circular: true, bevel: true,
      fill: 0x1a1226, stroke: this.theme.gold, textColor: this.theme.goldLight,
      textStroke: darken(this.theme.gold, 0.7), textStrokeWidth: 3,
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

    // Tetto scenico diverso per ogni mondo
    const poly = (pts, color) => {
      frame.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) frame.lineTo(pts[i][0], pts[i][1]);
      frame.closePath().fill({ color, alpha: 1 });
    };
    const line = (pts, width, color, alpha = 1) => {
      frame.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) frame.lineTo(pts[i][0], pts[i][1]);
      frame.stroke({ width, color, alpha, cap: 'round', join: 'round' });
    };
    const starPts = (ox, oy, r1, r2, n) => {
      const out = [];
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? r2 : r1;
        out.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r]);
      }
      return out;
    };

    switch (this.world) {
      case 'egitto': {
        frame.roundRect(-8, 0, fw + 16, 28, 8).fill({ color: th.panelEdge, alpha: 1 });
        frame.roundRect(-8, 0, fw + 16, 28, 8).stroke({ width: 4, color: th.gold, alpha: 1 });
        frame.rect(-8, 7, fw + 16, 4).fill({ color: th.gold, alpha: 0.75 });
        frame.rect(-8, 19, fw + 16, 3).fill({ color: th.gold, alpha: 0.45 });
        const wingL = [[cx - 24, 14], [cx - 132, 3], [cx - 96, 15], [cx - 142, 19], [cx - 88, 27], [cx - 24, 26]];
        const wingR = wingL.map(([x, y]) => [fw - x, y]);
        poly(wingL, th.gold); poly(wingR, th.gold);
        line(wingL, 1.5, th.goldLight, 0.8); line(wingR, 1.5, th.goldLight, 0.8);
        frame.circle(cx, 14, 18).fill({ color: th.gold, alpha: 1 });
        frame.circle(cx, 14, 12).fill({ color: th.start, alpha: 1 });
        frame.circle(cx - 4, 10, 4).fill({ color: 0xffffff, alpha: 0.4 });
        break;
      }
      case 'olimpo': {
        const ped = [[-8, 32], [cx, -7], [fw + 8, 32]];
        poly(ped, th.panelEdge); line(ped, 4, th.gold);
        line([[24, 26], [cx, 2], [fw - 24, 26]], 2, th.goldLight, 0.7);
        for (let x = 52; x <= fw - 52; x += 46) {
          frame.moveTo(x, 18).lineTo(x, 31).stroke({ width: 3, color: th.gold, alpha: 0.55 });
        }
        frame.circle(cx, -2, 9).fill({ color: th.gold, alpha: 1 });
        frame.circle(cx, -2, 5).fill({ color: th.start, alpha: 1 });
        for (const x of [4, fw - 4]) frame.circle(x, 30, 7).fill({ color: th.gold, alpha: 1 });
        break;
      }
      case 'tuono': {
        const roof = [[-8, 32], [10, 8], [fw * 0.26, 20], [fw * 0.43, 2], [cx, -3], [fw * 0.57, 2], [fw * 0.74, 20], [fw - 10, 8], [fw + 8, 32]];
        poly(roof, th.panelEdge); line(roof, 4, th.gold);
        const bolt = [[cx + 32, 1], [cx - 34, 18], [cx - 4, 18], [cx - 26, 33], [cx + 36, 13], [cx + 6, 13]];
        poly(bolt, th.goldLight); line(bolt, 2.5, th.gold);
        frame.circle(cx - 96, 15, 4).fill({ color: th.startEdge ?? th.goldLight, alpha: 0.9 });
        frame.circle(cx + 96, 15, 4).fill({ color: th.startEdge ?? th.goldLight, alpha: 0.9 });
        break;
      }
      case 'spazio': {
        frame.ellipse(cx, 32, fw / 2 + 10, 34).fill({ color: th.panelEdge, alpha: 1 });
        frame.ellipse(cx, 32, fw / 2 + 10, 34).stroke({ width: 4, color: th.gold, alpha: 1 });
        frame.rect(-8, 32, fw + 16, 10).fill({ color: th.panelEdge, alpha: 1 });
        frame.moveTo(-8, 32).lineTo(fw + 8, 32).stroke({ width: 3, color: th.goldLight, alpha: 0.6 });
        frame.ellipse(cx, 12, 74, 17).stroke({ width: 3.5, color: th.goldLight, alpha: 0.85 });
        frame.circle(cx, 12, 19).fill({ color: th.start, alpha: 1 });
        frame.circle(cx, 12, 19).stroke({ width: 3.5, color: th.gold, alpha: 1 });
        frame.ellipse(cx - 6, 6, 8, 4).fill({ color: 0xffffff, alpha: 0.35 });
        for (const [sx, sy, sr] of [[70, 8, 3], [126, 22, 2], [fw - 70, 8, 3], [fw - 126, 22, 2], [190, 14, 2]]) {
          frame.circle(sx, sy, sr).fill({ color: th.goldLight, alpha: 0.9 });
        }
        break;
      }
      case 'pirata': {
        frame.roundRect(-8, 0, fw + 16, 30, 8).fill({ color: th.panelEdge, alpha: 1 });
        frame.roundRect(-8, 0, fw + 16, 30, 8).stroke({ width: 4, color: th.gold, alpha: 1 });
        for (const y of [7, 15, 23]) frame.moveTo(-2, y).lineTo(fw + 2, y).stroke({ width: 1.5, color: th.gold, alpha: 0.25 });
        frame.circle(cx, 14, 21).stroke({ width: 5, color: th.gold, alpha: 1 });
        frame.circle(cx, 14, 7).fill({ color: th.panel, alpha: 1 });
        frame.circle(cx, 14, 7).stroke({ width: 2, color: th.goldLight, alpha: 1 });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          frame.moveTo(cx + Math.cos(a) * 7, 14 + Math.sin(a) * 7)
            .lineTo(cx + Math.cos(a) * 20, 14 + Math.sin(a) * 20)
            .stroke({ width: 3, color: th.gold, alpha: 0.95 });
        }
        for (const x of [30, fw - 30]) frame.circle(x, 15, 5).fill({ color: th.start, alpha: 0.95 });
        break;
      }
      case 'show': {
        frame.roundRect(-8, 0, fw + 16, 30, 12).fill({ color: th.panelEdge, alpha: 1 });
        frame.roundRect(-8, 0, fw + 16, 30, 12).stroke({ width: 4, color: th.gold, alpha: 1 });
        for (let i = 0; i < 10; i++) {
          const x = 22 + i * ((fw - 44) / 9);
          if (Math.abs(x - cx) < 44) continue;
          frame.circle(x, 15, 9).fill({ color: i % 2 ? th.start : th.goldLight, alpha: 0.85 });
          frame.circle(x, 15, 9).stroke({ width: 2, color: th.gold, alpha: 0.9 });
        }
        const star = starPts(cx, 14, 24, 10, 5);
        poly(star, th.goldLight); line(star, 3, th.gold);
        poly([[-6, 28], [54, 28], [30, 8]], th.start);
        poly([[fw + 6, 28], [fw - 54, 28], [fw - 30, 8]], th.start);
        break;
      }
      case 'dolce': {
        for (let x = 6; x <= fw - 6; x += 36) {
          frame.circle(x, 14, 19).fill({ color: Math.round(x / 36) % 2 ? th.start : th.goldLight, alpha: 0.9 });
          frame.circle(x, 14, 19).stroke({ width: 2.5, color: th.gold, alpha: 0.9 });
        }
        frame.rect(-8, 14, fw + 16, 19).fill({ color: th.panelEdge, alpha: 1 });
        frame.moveTo(-8, 32).lineTo(fw + 8, 32).stroke({ width: 3, color: th.gold, alpha: 0.9 });
        frame.circle(cx, 12, 23).fill({ color: th.panel, alpha: 1 });
        frame.circle(cx, 12, 23).stroke({ width: 4, color: th.gold, alpha: 1 });
        frame.circle(cx, 12, 15).stroke({ width: 3, color: th.start, alpha: 0.95 });
        frame.circle(cx, 12, 7).fill({ color: th.goldLight, alpha: 0.95 });
        break;
      }
      case 'frutta':
      case 'giungla': {
        for (let x = 2; x <= fw - 2; x += 54) {
          frame.ellipse(x, 15, 34, 19).fill({ color: th.start, alpha: 0.9 });
          frame.ellipse(x, 15, 34, 19).stroke({ width: 2.5, color: th.gold, alpha: 0.85 });
        }
        frame.rect(-8, 16, fw + 16, 17).fill({ color: th.panelEdge, alpha: 1 });
        frame.moveTo(-8, 32).lineTo(fw + 8, 32).stroke({ width: 3, color: th.gold, alpha: 0.9 });
        frame.circle(cx - 12, 14, 14).fill({ color: th.goldLight, alpha: 1 });
        frame.circle(cx + 12, 16, 14).fill({ color: th.gold, alpha: 1 });
        line([[cx - 12, 2], [cx, -2], [cx + 8, 2]], 3, th.gold, 0.95);
        break;
      }
      case 'oceano': {
        for (let x = 12; x <= fw - 12; x += 52) {
          const pts = [[x - 34, 30], [x - 22, 10], [x, 2], [x + 22, 10], [x + 34, 30]];
          poly(pts, th.panelEdge); line(pts, 3, th.gold, 0.95);
        }
        frame.rect(-8, 29, fw + 16, 5).fill({ color: th.gold, alpha: 0.8 });
        frame.circle(cx, 16, 22).fill({ color: th.start, alpha: 0.95 });
        frame.circle(cx, 16, 22).stroke({ width: 3.5, color: th.gold, alpha: 1 });
        for (let i = 0; i < 5; i++) {
          const a = Math.PI + (i / 4) * Math.PI;
          frame.moveTo(cx, 18).lineTo(cx + Math.cos(a) * 18, 18 + Math.sin(a) * 16)
            .stroke({ width: 2.5, color: th.goldLight, alpha: 0.9 });
        }
        break;
      }
      case 'nordico': {
        const peaks = [[-8, 32], [18, 8], [fw * 0.3, 22], [cx - 44, -2], [cx, 18], [cx + 44, -2], [fw * 0.7, 22], [fw - 18, 8], [fw + 8, 32]];
        poly(peaks, th.panelEdge); line(peaks, 4, th.goldLight, 0.95);
        line([[cx - 44, -2], [cx, 18], [cx + 44, -2]], 2.5, th.gold, 0.85);
        const rune = [[cx, 0], [cx + 11, 14], [cx, 28], [cx - 11, 14]];
        poly(rune, th.gold); line(rune, 2, th.goldLight);
        for (const [sx, sy] of [[60, 14], [116, 22], [fw - 60, 14], [fw - 116, 22]]) {
          frame.circle(sx, sy, 3.2).fill({ color: 0xffffff, alpha: 0.8 });
        }
        break;
      }
      default: {
        // Corona / regale: tetto a corona con gemme
        const crown = [[-8, 32], [0, 4], [34, 25], [80, 9], [cx - 46, 22], [cx, -2], [cx + 46, 22], [fw - 80, 9], [fw - 34, 25], [fw, 4], [fw + 8, 32]];
        poly(crown, th.panelEdge); line(crown, 4, th.gold);
        frame.rect(-8, 28, fw + 16, 4).fill({ color: th.gold, alpha: 0.9 });
        frame.circle(cx, 13, 21).fill({ color: th.gold, alpha: 1 });
        frame.circle(cx, 13, 15).fill({ color: th.panel, alpha: 1 });
        frame.moveTo(cx, 4).lineTo(cx + 8, 13).lineTo(cx, 22).lineTo(cx - 8, 13).closePath()
          .fill({ color: th.start, alpha: 1 });
        for (const x of [34, fw - 34]) {
          frame.circle(x, 18, 7).fill({ color: th.start, alpha: 1 });
          frame.circle(x - 2, 16, 2.4).fill({ color: 0xffffff, alpha: 0.5 });
        }
        break;
      }
    }

    // Stipiti laterali con il glifo del mondo
    for (const side of [0, 1]) {
      const rx = side === 0 ? 7 : fw - 31;
      frame.roundRect(rx, fh / 2 - 52, 24, 104, 10).fill({ color: th.panelEdge, alpha: 0.95 });
      frame.roundRect(rx, fh / 2 - 52, 24, 104, 10).stroke({ width: 2.5, color: th.gold, alpha: 0.95 });
      frame.roundRect(rx + 4, fh / 2 - 48, 16, 96, 7).stroke({ width: 1, color: th.goldLight, alpha: 0.45 });
      drawWorldGlyph(frame, this.world, rx + 12, fh / 2, 8.5, th.goldLight, th.ink);
      frame.circle(rx + 12, fh / 2 - 42, 2.4).fill({ color: th.goldLight, alpha: 0.8 });
      frame.circle(rx + 12, fh / 2 + 42, 2.4).fill({ color: th.goldLight, alpha: 0.8 });
    }
    // Pannelli sul tetto: contatore linee a LED (sinistra) e targa del mondo (destra)
    frame.roundRect(24, 6, 128, 22, 8).fill({ color: 0x07110b, alpha: 0.94 });
    frame.roundRect(24, 6, 128, 22, 8).stroke({ width: 2, color: th.gold, alpha: 0.95 });
    for (let i = 0; i < 4; i++) frame.circle(36 + i * 5.5, 17, 1.9).fill({ color: i === 0 ? 0x7dff8a : th.gold, alpha: i === 0 ? 0.95 : 0.45 });
    frame.roundRect(162, 6, 98, 22, 8).fill({ color: th.panel, alpha: 0.94 });
    frame.roundRect(162, 6, 98, 22, 8).stroke({ width: 2, color: th.gold, alpha: 0.95 });

    // Basamento con targhetta del nome della slot
    frame.roundRect(0, fh - 24, fw, 24, 12).fill({ color: th.panel, alpha: 0.98 });
    frame.roundRect(0, fh - 24, fw, 24, 12).stroke({ width: 3.5, color: th.gold, alpha: 1 });
    frame.roundRect(cx - 250, fh - 21, 500, 18, 9).fill({ color: th.ink, alpha: 0.72 });
    frame.roundRect(cx - 250, fh - 21, 500, 18, 9).stroke({ width: 1.5, color: th.gold, alpha: 0.8 });
    for (const x of [cx - 240, cx + 240]) frame.circle(x, fh - 12, 3.6).fill({ color: th.goldLight, alpha: 0.85 });

    frame.position.set(fx, fy);
    if (layout.wide) frame.scale.set(layout.frameScale);
    this.app.stage.addChild(frame);

    // Testi del cabinet: contatore linee a LED, targa del mondo, nome della slot
    const cab = new Container();
    cab.position.set(fx, fy);
    if (layout.wide) cab.scale.set(layout.frameScale);
    const WORLD_NAMES = {
      corona: 'CORONA', tuono: 'TEMPESTA', olimpo: 'OLIMPO', egitto: 'EGITTO', frutta: 'FRUTTA',
      pirata: 'CARAIBI', spazio: 'SPAZIO', oceano: 'OCEANO', dolce: 'DOLCI', giungla: 'GIUNGLA',
      nordico: 'NORD', show: 'CABARET',
    };
    this.linesLed = makeText(`LINEE ${this.cfg.lineCount}`, {
      size: 13, fill: 0x8dff9a, font: 'Consolas, "Courier New", monospace', weight: '800', shadow: false, letterSpacing: 1,
    });
    this.linesLed.anchor.set(0.5);
    this.linesLed.position.set(99, 17);
    cab.addChild(this.linesLed);
    this.worldLabel = makeText(WORLD_NAMES[this.world] ?? 'SLOT', {
      size: 11, fill: th.goldLight, weight: '800', shadow: false, letterSpacing: 1.6,
    });
    this.worldLabel.anchor.set(0.5);
    this.worldLabel.position.set(211, 17);
    cab.addChild(this.worldLabel);
    this.namePlate = makeText(this.cfg.name.toUpperCase(), {
      size: 12, fill: th.goldLight, font: 'Arial Black', weight: '900', shadow: false, letterSpacing: 1.2,
    });
    this.namePlate.anchor.set(0.5);
    try { this.namePlate.style.stroke = { color: th.ink, width: 3 }; } catch { /* senza contorno */ }
    this.namePlate.position.set(cx, fh - 12);
    if (this.namePlate.width > 474) this.namePlate.scale.set(474 / this.namePlate.width);
    cab.addChild(this.namePlate);
    this.app.stage.addChild(cab);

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
      animStyles: this.premiumAnim,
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

    this.#buildTopFeature();
  }

  /** Targhetta-calderone del Bonus sul tetto, legata al moltiplicatore. */
  #buildTopFeature() {
    const th = this.theme;
    const root = new Container();
    root.position.set(STAGE.w / 2, BOX.frame.y + 12);
    this.featureGlow = new Graphics();
    root.addChild(this.featureGlow);

    const body = new Graphics();
    // targhetta in lacca sul tetto
    body.roundRect(-78, -26, 156, 52, 24).fill({ color: th.panel, alpha: 0.97 });
    body.roundRect(-78, -26, 156, 52, 24).stroke({ width: 4, color: th.gold, alpha: 1 });
    body.roundRect(-72, -20, 144, 40, 18).stroke({ width: 1.4, color: th.goldLight, alpha: 0.5 });
    body.roundRect(-76, -25, 152, 20, 20).fill({ color: 0xffffff, alpha: 0.06 });
    // calderone a sinistra
    const bx = -42;
    body.circle(bx - 17, 4, 6).stroke({ width: 3, color: th.gold, alpha: 1 });
    body.circle(bx + 17, 4, 6).stroke({ width: 3, color: th.gold, alpha: 1 });
    body.circle(bx, 6, 17).fill({ color: 0x140a14, alpha: 1 });
    body.circle(bx, 6, 17).stroke({ width: 3.5, color: th.gold, alpha: 1 });
    body.ellipse(bx, -2, 20, 6.5).fill({ color: th.gold, alpha: 1 });
    body.ellipse(bx, -2, 15, 4.2).fill({ color: th.start, alpha: 0.92 });
    body.roundRect(bx - 11, 21, 7, 5, 2).fill({ color: th.gold, alpha: 1 });
    body.roundRect(bx + 4, 21, 7, 5, 2).fill({ color: th.gold, alpha: 1 });
    // medaglia del moltiplicatore a destra
    body.circle(32, 0, 22).fill({ color: th.gold, alpha: 1 });
    body.circle(32, 0, 17.5).fill({ color: th.panel, alpha: 1 });
    body.circle(32, 0, 17.5).stroke({ width: 2, color: th.goldLight, alpha: 0.9 });
    body.ellipse(26, -8, 6, 3).fill({ color: 0xffffff, alpha: 0.32 });
    root.addChild(body);

    this.featureText = makeText('BONUS', { size: 9, fill: th.goldLight, weight: '900', shadow: false });
    this.featureText.anchor.set(0.5);
    this.featureText.position.set(32, 0);
    root.addChild(this.featureText);

    this.feature = root;
    this.featureClock = 0;
    this.featureBurst = null;
    this.app.stage.addChild(root);
  }

  #tickFeature(dt) {
    if (!this.feature) return;
    this.featureClock += dt;
    const t = this.featureClock / 1000;
    const now = performance.now();
    const active = this.#bonusActive();
    const tease = this.teaseReel >= 0;
    let burst = 0;
    if (this.featureBurst) {
      const p = (now - this.featureBurst.start) / this.featureBurst.duration;
      if (p >= 1) this.featureBurst = null;
      else burst = 1 - p;
    }
    const power = active || burst > 0 || tease;
    const th = this.theme;
    const g = this.featureGlow;
    g.clear();
    const pulse = 0.5 + 0.5 * Math.sin(t * (active ? 6 : 3.2));
    // alone attorno alla targhetta e alla medaglia
    g.roundRect(-86 - burst * 10, -34 - burst * 10, 172 + burst * 20, 68 + burst * 20, 30)
      .stroke({ width: 2 + burst * 4, color: th.goldLight, alpha: (power ? 0.32 : 0.07) + pulse * 0.1 + burst * 0.45 });
    g.circle(32, 0, 26 + pulse * 4 + burst * 14)
      .fill({ color: th.gold, alpha: (power ? 0.22 : 0.06) + pulse * 0.08 + burst * 0.25 });
    const bx = -42;
    // fiamma sotto il calderone
    const fl = power ? 1 : 0.32;
    for (let i = 0; i < 3; i++) {
      const fx = bx + (i - 1) * 8;
      const h = (8 + 7 * pulse + i * 2) * fl;
      const wob = Math.sin(t * 9 + i * 2.1) * 2.5;
      g.moveTo(fx - 5, 30).lineTo(fx + wob, 30 - h - 6 * fl).lineTo(fx + 5, 30).closePath()
        .fill({ color: i === 1 ? 0xffe36a : 0xff9a3a, alpha: 0.75 * fl });
    }
    // occhi del guardiano nella pancia del calderone
    const eye = active ? 0.85 + 0.15 * pulse : burst > 0 ? burst : tease ? 0.55 + 0.45 * pulse : 0.22;
    for (const ex of [-7, 7]) {
      g.circle(bx + ex, 8, 2.6).fill({ color: 0xffd27a, alpha: eye });
      g.circle(bx + ex, 8, 4.8).fill({ color: 0xff9a3a, alpha: eye * 0.22 });
    }
    // scintille che salgono quando il Bonus e' attivo
    if (power) {
      for (let i = 0; i < 7; i++) {
        const yy = 14 - ((t * 26 + i * 9) % 48);
        const xx = bx + Math.sin(t * 2.4 + i * 1.9) * (10 + (i % 3) * 4);
        const aa = Math.max(0, 1 - (-yy + 12) / 48);
        g.circle(xx, yy, 1.6 + (i % 2))
          .fill({ color: i % 2 ? th.goldLight : (th.startEdge ?? 0xffffff), alpha: 0.45 + 0.45 * aa });
      }
    }
    this.feature.y = BOX.frame.y + 8 + Math.sin(t * 2.4) * 1.6 - (power ? 1 : 0);
    this.feature.rotation = active ? Math.sin(t * 3.1) * 0.025 : tease ? Math.sin(t * 11) * 0.02 : 0;
    this.feature.scale.set(1.12 + burst * 0.18 + (active ? 0.02 * pulse : 0));
  }

  #setFeatureDisplay(multiplier = null) {
    if (!this.featureText) return;
    if (multiplier && multiplier > 1) {
      this.featureText.text = `×${multiplier}`;
      this.featureText.style.fontSize = 19;
      this.featureText.style.fill = 0xffffff;
    } else {
      this.featureText.text = 'BONUS';
      this.featureText.style.fontSize = 8.5;
      this.featureText.style.fill = this.theme.goldLight;
    }
    this.featureText.position.set(32, 0);
  }

  #buildFloat() {
    this.floatLayer = new Container();
    this.floatLayer.eventMode = 'none';
    this.app.stage.addChild(this.floatLayer);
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
    bg.roundRect(0, 5, w, h, 18).fill({ color: 0x000000, alpha: 0.45 });
    bg.roundRect(-3, -3, w + 6, h + 6, 19).fill({ color: this.theme.msgEdge, alpha: 0.12 });
    // bordo scuro esterno + corpo
    bg.roundRect(0, 0, w, h, 18).fill({ color: darken(this.theme.msgEdge, 0.62), alpha: 1 });
    bg.roundRect(2.5, 2.5, w - 5, h - 5, 15.5).fill({ color: this.theme.msgBg, alpha: 0.98 });
    // gradiente: luce in alto, profondita' in basso
    bg.roundRect(4.5, 4.5, w - 9, h * 0.44, 13).fill({ color: 0xffffff, alpha: 0.1 });
    bg.roundRect(4.5, h * 0.56, w - 9, h * 0.38, 13).fill({ color: 0x000000, alpha: 0.24 });
    // riflesso lucido superiore
    bg.roundRect(22, 6.5, w - 44, Math.max(4, h * 0.16), 8).fill({ color: 0xffffff, alpha: 0.1 });
    bg.roundRect(2.5, 2.5, w - 5, h - 5, 15.5).stroke({ width: 1.4, color: 0xffffff, alpha: 0.2 });
    bg.roundRect(0, 0, w, h, 18).stroke({ width: 3, color: this.theme.msgEdge, alpha: 0.95 });
    // diamanti decorativi ai lati
    for (const dx of [18, w - 18]) {
      bg.moveTo(dx, h / 2 - 6).lineTo(dx + 6, h / 2).lineTo(dx, h / 2 + 6).lineTo(dx - 6, h / 2).closePath()
        .fill({ color: this.theme.gold, alpha: 0.9 });
      bg.circle(dx - 1.5, h / 2 - 2, 1.4).fill({ color: 0xffffff, alpha: 0.6 });
    }
    root.addChild(bg);

    this.msgText = makeText('', {
      size: 25, fill: this.theme.goldLight, font: FONT.ui, weight: '800', letterSpacing: 0.8,
    });
    try {
      this.msgText.style.stroke = { color: darken(this.theme.msgBg, 0.72), width: 5 };
    } catch { /* niente contorno */ }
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
    g.roundRect(0, 3, w, h, 14).fill({ color: 0x000000, alpha: 0.35 });
    g.roundRect(0, 0, w, h, 14).fill({ color: 0x0a0711, alpha: 0.78 });
    g.roundRect(2, 2, w - 4, h * 0.46, 12).fill({ color: 0xffffff, alpha: 0.05 });
    g.roundRect(0, 0, w, h, 14).stroke({ width: 2, color: this.theme.panelEdge, alpha: 0.75 });
    g.roundRect(3.5, 3.5, w - 7, h - 7, 11).stroke({ width: 1, color: 0xffffff, alpha: 0.1 });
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
        sep.moveTo(cw * i, 9).lineTo(cw * i, h - 9)
          .stroke({ width: 1.2, color: this.theme.panelEdge, alpha: 0.5 });
        // diamante al centro del separatore
        sep.moveTo(cw * i, h / 2 - 4.5).lineTo(cw * i + 4.5, h / 2)
          .lineTo(cw * i, h / 2 + 4.5).lineTo(cw * i - 4.5, h / 2).closePath()
          .fill({ color: this.theme.gold, alpha: 0.9 });
        sep.circle(cw * i - 1, h / 2 - 1.4, 1).fill({ color: 0xffffff, alpha: 0.6 });
        root.addChild(sep);
      }
      if (item.type === 'scatter') {
        // Pannello scatter con tre lampade che si accendono ad ogni simbolo
        const capY = h >= 54 ? 17 : 14;
        const lampY = h >= 54 ? 38 : 33;
        const t = makeText(item.free ? 'SCATTER · 3+ GRATIS' : 'SCATTER · 3+ PAGA', {
          size: 13, fill: this.theme.goldLight, weight: '800', letterSpacing: 1.4, shadow: false,
        });
        t.anchor.set(0.5);
        t.position.set(cx, capY);
        root.addChild(t);
        const gap = 21;
        for (let k = 0; k < 3; k++) {
          const c = new Container();
          c.position.set(cx + (k - 1) * gap, lampY);
          const lg = new Graphics();
          c.addChild(lg);
          root.addChild(c);
          this.scatterLamps.push({ c, g: lg, lit: false });
        }
        this.#setScatterLamps(0);
      } else {
        const t = makeText(item.text, {
          size: 17, fill: this.theme.text, weight: '800', letterSpacing: 1.4, shadow: true,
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
      g.circle(0, 1.5, 8).fill({ color: 0x000000, alpha: 0.5 });
      g.circle(0, 0, 7.5).fill({ color: lit ? 0xffe36a : 0x1b1626, alpha: 1 });
      if (lit) {
        g.circle(0, 0, 5).fill({ color: 0xffffff, alpha: 0.5 });
        g.circle(-2, -2, 1.8).fill({ color: 0xffffff, alpha: 0.8 });
      }
      g.circle(0, 0, 7.5).stroke({ width: 2, color: lit ? 0xfff6c8 : this.theme.panelEdge, alpha: lit ? 1 : 0.7 });
      lamp.c.scale.set(lit ? 1.12 : 1);
    });
  }

  #tickLights(dt) {
    if (this.linesLed) {
      this.linesLed.alpha = 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(performance.now() / 170));
    }
    if (this.spinGlow) {
      const p = 0.5 + 0.5 * Math.sin(performance.now() / 480);
      this.spinGlow.alpha = 0.55 + 0.45 * p;
      this.spinGlow.scale.set(0.99 + 0.025 * p);
    }
    if (!this.lightsLayer || !this.chaseLights?.length) return;
    this.lightPhase += dt;
    const g = this.lightsLayer;
    g.clear();
    const th = this.theme;
    const bonus = this.#bonusActive();
    const tease = this.teaseReel >= 0;
    for (let i = 0; i < this.chaseLights.length; i++) {
      const [x, y] = this.chaseLights[i];
      const wave = 0.5 + 0.5 * Math.sin(this.lightPhase * (bonus ? 0.014 : tease ? 0.02 : 0.006) + i * 0.85);
      const on = 0.2 + 0.8 * wave * wave;
      const odd = (bonus || tease) && i % 2 === 1;
      g.circle(x, y, bonus ? 8.5 : 7).fill({ color: odd ? th.start : th.gold, alpha: 0.14 + on * 0.26 });
      g.circle(x, y, 3.5).fill({ color: odd ? (th.startEdge ?? 0xffffff) : th.goldLight, alpha: 0.3 + on * 0.7 });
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
    const wy = f.win?.y ?? cy;
    const by = f.bet.y ?? f.y;

    const makeField = (cfg, y, label, text, size = 27) => {
      const root = new Container();
      root.position.set(cfg.x, y);
      this.app.stage.addChild(root);

      const g = new Graphics();
      fieldBox(g, cfg.w, f.h, { fill: 0x0b0713, edge: this.theme.gold });
      // rifiniture: bordo scuro, luce interna e gradiente
      g.roundRect(0, 0, cfg.w, f.h, 14).stroke({ width: 3, color: darken(this.theme.gold, 0.6), alpha: 0.9 });
      g.roundRect(4, 4, cfg.w - 8, f.h * 0.42, 11).fill({ color: 0xffffff, alpha: 0.06 });
      g.roundRect(4, f.h * 0.58, cfg.w - 8, f.h * 0.38, 11).fill({ color: 0x000000, alpha: 0.22 });
      root.addChild(g);

      // Etichetta dentro il riquadro, in alto: niente sovrapposizioni in wide.
      const lab = makeText(label, {
        size: 11, fill: this.theme.gold, weight: '900', letterSpacing: 2.4, shadow: false,
      });
      lab.anchor.set(0.5, 0);
      lab.position.set(cfg.w / 2, 8);
      root.addChild(lab);
      const rule = new Graphics();
      const rw = Math.min(lab.width + 26, cfg.w - 44);
      rule.roundRect(cfg.w / 2 - rw / 2, 24, rw, 1.5, 0.75).fill({ color: this.theme.gold, alpha: 0.4 });
      rule.moveTo(cfg.w / 2, 21.5).lineTo(cfg.w / 2 + 3, 24.75).lineTo(cfg.w / 2, 28)
        .lineTo(cfg.w / 2 - 3, 24.75).closePath().fill({ color: this.theme.goldLight, alpha: 0.75 });
      root.addChild(rule);

      const val = makeText(text, { size, fill: this.theme.goldLight, font: FONT.ui, weight: '800', letterSpacing: 0.5 });
      val.anchor.set(0.5);
      val.position.set(cfg.w / 2, f.h / 2 + 11);
      root.addChild(val);
      return val;
    };

    this.balanceText = makeField(f.credit, cy, 'SALDO', money(this.balance), 26);
    this.winText = makeField(f.win ?? { x: 244, w: 190 }, wy, 'VINCITA', money(0), 26);
    this.betText = makeField(f.bet, by, 'PUNTATA', money(this.bet), 24);

    const step = 38;
    this.minusButton = new Button({
      width: step, height: step, radius: step / 2, label: '−', fontSize: 26, weight: '900', letterSpacing: 0, bevel: true, circular: true,
      fill: this.theme.panel, stroke: this.theme.gold, textColor: this.theme.goldLight,
      textStroke: 0x000000, textStrokeWidth: 3,
      onPress: () => this.#changeBet(-1),
    });
    this.minusButton.position.set(f.bet.x + 7, by + (f.h - step) / 2);
    this.app.stage.addChild(this.minusButton);

    this.plusButton = new Button({
      width: step, height: step, radius: step / 2, label: '+', fontSize: 26, weight: '900', letterSpacing: 0, bevel: true, circular: true,
      fill: this.theme.panel, stroke: this.theme.gold, textColor: this.theme.goldLight,
      textStroke: 0x000000, textStrokeWidth: 3,
      onPress: () => this.#changeBet(1),
    });
    this.plusButton.position.set(f.bet.x + f.bet.w - step - 7, by + (f.h - step) / 2);
    this.app.stage.addChild(this.plusButton);
  }

  #buildButtons() {
    const b = BOX.buttons;
    const btnH = b.h;

    this.paytableButton = new Button({
      width: b.paytable.w, height: btnH, radius: 18, label: 'PAGHE', fontSize: 25, weight: '900', letterSpacing: 2,
      bevel: true, fill: 0x150e24, stroke: this.theme.gold, textColor: this.theme.goldLight,
      textStroke: 0x000000, textStrokeWidth: 4,
      onPress: () => this.#openInfo(),
    });
    this.paytableButton.position.set(b.paytable.x, b.paytable.y ?? b.y);
    this.app.stage.addChild(this.paytableButton);

    this.autoButton = new Button({
      width: b.auto.w, height: btnH, radius: 18, label: 'AUTO', fontSize: 25, weight: '900', letterSpacing: 2,
      bevel: true, fill: this.theme.panel, stroke: this.theme.gold, textColor: this.theme.goldLight,
      textStroke: 0x000000, textStrokeWidth: 4,
      onPress: () => this.#toggleAuto(),
    });
    this.autoButton.position.set(b.auto.x, b.auto.y ?? b.y);
    this.app.stage.addChild(this.autoButton);

    // Icone disegnate accanto alla scritta (libretto per PAGHE, doppia freccia per AUTO).
    const ic = this.theme.goldLight;
    const addIcon = (btn, draw, iw) => {
      const g = new Graphics();
      draw(g);
      const tw = btn.label.width;
      const gap = 10;
      const total = iw + gap + tw;
      const x0 = btn._w / 2 - total / 2;
      g.position.set(x0 + iw / 2, btn._h / 2);
      btn.label.position.x = x0 + iw + gap + tw / 2;
      btn.addChild(g);
    };
    addIcon(this.paytableButton, (g) => {
      g.roundRect(-10.5, -11.5, 21, 25, 4).fill({ color: 0x000000, alpha: 0.45 });
      g.roundRect(-10, -13, 20, 25, 4).fill({ color: darken(this.theme.panel, 0.25), alpha: 0.95 });
      g.roundRect(-10, -13, 20, 25, 4).stroke({ width: 2.4, color: ic, alpha: 0.95 });
      g.moveTo(2, -13).lineTo(10, -5).lineTo(2, -5).closePath().fill({ color: ic, alpha: 0.9 });
      g.roundRect(-5.5, -2, 11, 2.2, 1.1).fill({ color: ic, alpha: 0.9 });
      g.roundRect(-5.5, 2.8, 11, 2.2, 1.1).fill({ color: ic, alpha: 0.9 });
      g.roundRect(-5.5, 7.6, 7, 2.2, 1.1).fill({ color: ic, alpha: 0.9 });
    }, 21);
    addIcon(this.autoButton, (g) => {
      // ombra
      g.moveTo(-11, -10.5).lineTo(1, -0.5).lineTo(-11, 9.5).closePath().fill({ color: 0x000000, alpha: 0.45 });
      g.moveTo(2, -10.5).lineTo(14, -0.5).lineTo(2, 9.5).closePath().fill({ color: 0x000000, alpha: 0.45 });
      // frecce
      g.moveTo(-13, -12).lineTo(0, -1.5).lineTo(-13, 9).closePath().fill({ color: ic, alpha: 0.95 });
      g.moveTo(0, -12).lineTo(13, -1.5).lineTo(0, 9).closePath().fill({ color: ic, alpha: 0.95 });
      g.moveTo(-11.5, -9).lineTo(-4, -2.8).lineTo(-11.5, -1).closePath().fill({ color: 0xffffff, alpha: 0.35 });
    }, 26);

    const st = BOX.start;
    // Alone luminoso dietro il tasto principale, pulsante in #tickLights
    const gcx = st.x + st.w / 2;
    const gcy = st.y + st.h / 2;
    const glow = new Graphics();
    glow.pivot.set(gcx, gcy);
    glow.position.set(gcx, gcy);
    this.spinGlow = glow;
    this.app.stage.addChild(glow);

    // Tasto largo (portrait o colonna wide): testo grande, altrimenti proporzionato.
    const big = st.w >= 500;
    const fs = big ? 56 : 44;
    this.spinButton = new Button({
      width: st.w, height: st.h, radius: 28, label: 'GIRA', sub: 'tocca per girare',
      fontSize: fs, weight: '900', letterSpacing: big ? 4 : 3,
      subSize: big ? 20 : 17, subWeight: '700', subColor: 0xf4fff0,
      fill: this.theme.start, stroke: this.theme.startEdge, textColor: 0xffffff,
      textStroke: darken(this.theme.start, 0.68), textStrokeWidth: 6,
      bevel: true,
      // Mentre gira lo stesso tasto ferma i rulli subito.
      onPress: () => (this.busy || this.loopRunning ? this.#hurry() : this.requestPlay()),
    });
    this.spinButton.position.set(st.x, st.y);
    // Testo spostato a destra per lasciare spazio al medaglione.
    const labelX = st.w / 2 + (big ? 16 : 22);
    this.spinButton.label.position.set(labelX, st.h / 2 - (big ? 15 : 11));
    this.spinButton.subText.position.set(labelX, st.h / 2 + (big ? 26 : 21));

    // Medaglione: cerchio con anello oro e triangolo di gioco (quadrato in STOP).
    const makeMark = (isStop) => {
      const c = new Container();
      const ring = new Graphics();
      ring.circle(0, 3, 32).fill({ color: 0x000000, alpha: 0.4 });
      ring.circle(0, 0, 32).fill({ color: darken(this.theme.start, 0.55), alpha: 0.92 });
      ring.circle(0, 0, 32).stroke({ width: 4, color: this.theme.gold, alpha: 1 });
      ring.circle(0, 0, 27).stroke({ width: 1.6, color: 0xffffff, alpha: 0.3 });
      ring.ellipse(-5, -14, 17, 7).fill({ color: 0xffffff, alpha: 0.22 });
      ring.circle(-20, -20, 2.6).fill({ color: 0xffffff, alpha: 0.5 });
      c.addChild(ring);
      const m = new Graphics();
      if (isStop) {
        m.roundRect(-11, -9, 26, 26, 5).fill({ color: 0x000000, alpha: 0.35 });
        m.roundRect(-13, -13, 26, 26, 5).fill({ color: 0xffffff, alpha: 0.96 });
        m.roundRect(-13, -13, 26, 9, 5).fill({ color: 0xffffff, alpha: 0.35 });
      } else {
        m.moveTo(-6, -10).lineTo(18, 4).lineTo(-6, 16).closePath().fill({ color: 0x000000, alpha: 0.35 });
        m.moveTo(-9, -14).lineTo(15, 0).lineTo(-9, 14).closePath().fill({ color: 0xffffff, alpha: 0.96 });
        m.moveTo(-9, -14).lineTo(-2, -8.4).lineTo(-9, -4).closePath().fill({ color: 0xffffff, alpha: 0.35 });
      }
      c.addChild(m);
      return c;
    };
    const medX = big ? 68 : 52;
    this.playIcon = makeMark(false);
    this.stopIcon = makeMark(true);
    this.playIcon.position.set(medX, st.h / 2);
    this.stopIcon.position.set(medX, st.h / 2);
    this.stopIcon.visible = false;
    this.spinButton.addChild(this.playIcon, this.stopIcon);
    this.app.stage.addChild(this.spinButton);
    this._spinStop = null;
    this.#syncSpinIcon();
  }

  /** Alone del tasto GIRA/STOP: verde mentre si gioca, rosso in pausa. */
  #drawSpinGlow(stop) {
    const st = BOX.start;
    const g = this.spinGlow;
    if (!g) return;
    g.clear();
    const col = stop ? 0xff5a5a : this.theme.start;
    g.roundRect(st.x - 16, st.y - 10, st.w + 32, st.h + 30, 36).fill({ color: col, alpha: 0.3 });
    g.roundRect(st.x - 8, st.y - 4, st.w + 16, st.h + 18, 31).fill({ color: col, alpha: 0.28 });
    g.roundRect(st.x - 2, st.y + 16, st.w + 4, st.h - 8, 26).fill({ color: 0x000000, alpha: 0.42 });
  }

  /** Cambia icona e colori del tasto grande in base a GIRA / STOP / GRATIS. */
  #syncSpinIcon() {
    const btn = this.spinButton;
    if (!btn) return;
    const stop = btn.label.text === 'STOP';
    if (this._spinStop === stop) return;
    this._spinStop = stop;
    if (this.playIcon) this.playIcon.visible = !stop;
    if (this.stopIcon) this.stopIcon.visible = stop;
    const th = this.theme;
    const fill = stop ? 0xc92f3d : th.start;
    btn.setColors({
      fill,
      stroke: stop ? 0xffd2c8 : th.startEdge,
      textColor: 0xffffff,
      textStroke: darken(fill, 0.68),
    });
    this.#drawSpinGlow(stop);
  }

  #buildFooter() {
    const fy = BOX.footer.y + 6;
    const line = new Graphics();
    line.roundRect(30, fy - 0.75, STAGE.w - 60, 1.5, 0.75).fill({ color: this.theme.gold, alpha: 0.28 });
    line.roundRect(30, fy - 0.75, 60, 1.5, 0.75).fill({ color: 0xffffff, alpha: 0.12 });
    line.moveTo(18, fy - 4.5).lineTo(22.5, fy).lineTo(18, fy + 4.5).lineTo(13.5, fy).closePath()
      .fill({ color: this.theme.gold, alpha: 0.85 });
    line.moveTo(STAGE.w - 18, fy - 4.5).lineTo(STAGE.w - 13.5, fy).lineTo(STAGE.w - 18, fy + 4.5).lineTo(STAGE.w - 22.5, fy).closePath()
      .fill({ color: this.theme.gold, alpha: 0.85 });
    this.app.stage.addChild(line);

    const left = makeText('BIGBET365  ·  PROVABLY FAIR', {
      size: 11, fill: this.theme.goldLight, weight: '800', letterSpacing: 2.6, shadow: false,
    });
    left.anchor.set(0, 0.5);
    left.position.set(32, fy);
    left.alpha = 0.62;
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
      tone === 'win' ? this.theme.win
        : tone === 'tease' ? 0xffe36a
          : tone === 'alert' ? 0xff9a8a : this.theme.goldLight;
    if (tone === 'win' || tone === 'tease') {
      this.msgText.scale.set(1.35);
      this.tweens.to(this.msgText.scale, { x: 1, y: 1 }, { duration: 420, easing: ease.outBack });
    }
  }

  #bonusActive() {
    return Boolean(this.bonus?.active && this.bonus.spinsRemaining > 0);
  }

  #syncBonusUI() {
    const active = this.#bonusActive();
    this.#setFeatureDisplay(active ? this.bonus.multiplier : null);
    this.reels?.setBonusMode(active);
    this.spinButton.setLabel(active ? 'GRATIS' : 'GIRA');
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
    this.spinButton.setLabel(spinning ? 'STOP' : 'GIRA');
    this.spinButton.subText.text = active
      ? `×${this.bonus.multiplier} · ${this.bonus.spinsRemaining} giri`
      : spinning
        ? 'tocca per fermare'
        : 'tocca per girare';
    this.#syncSpinIcon();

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
        if (r.nextServerSeedHash) {
          // Il server ha gia' installato un nuovo seed segreto per i prossimi giri.
          this.provablyFair = { ...this.provablyFair, serverSeedHash: r.nextServerSeedHash };
        }
        const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        document.getElementById('reveal-out').innerHTML =
          `<div class="seed"><div><b>server seed</b><code>${esc(r.serverSeed)}</code></div>
           <div><b>client seed</b><code>${esc(r.clientSeed)}</code></div>
           <div><b>nonce</b> ${esc(r.nonce)} · <b>spin</b> ${esc(r.spins)}</div>
           <div><b>nuovo seed (hash)</b><code>${esc(r.nextServerSeedHash ?? '')}</code></div></div>`;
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
      audio.stopTease();
      this.teaseReel = -1;
      this.reels.endTease(true);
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
    if (result.teaser) this.#setScatterLamps(result.teaser.scattersSeen ?? 2);
    await this.reels.stopAt(result.stops, {
      duration: quick ? 360 : 1250,
      stagger: quick ? 55 : 190,
      teaserReel: result.teaser?.reel ?? -1,
      onTeaser: (r) => {
        if (!this.hurryUp) this.#startTease(r, result.grid, result.teaser?.scattersSeen ?? 2);
      },
    });
    audio.stopLoop();

    // Fine suspense: se l'ultimo rullo non chiude il Bonus, near-miss
    if (result.teaser) {
      if (!quick) await this.#endTease(result.teaser.reel);
      else {
        this.teaseReel = -1;
        this.reels.endTease(true);
        audio.stopTease();
        try { this.teaseGlow.visible = false; } catch {}
      }
    }
    audio.stopTease();

    // Simboli speciali atterrati: si illuminano subito
    this.reels.showSpecials(result.grid, this.cfg.symbols);
    this.#setScatterLamps(result.scatterCount ?? 0);
    if (result.scatterCount > 0) {
      audio.play('scatter');
      this.reels.flashBorder(0xffe9a8, 900 + result.scatterCount * 180);
      if (result.scatterCount >= 3) this.#scatterCelebrate(result.grid);
      if (!this.hurryUp) await this.#wait(result.scatterCount >= 3 ? 520 : 220);
    }
    if (this.winText) this.winText.text = money(0);

    this.bet = result.betCents;
    this.#updateBet();
    this.balance = result.balanceCents;
    this.hud.targetBalance = result.balanceCents;
    bridge.balance(result.balanceCents);
    this.bonus = result.bonus;

    await this.#present(result);
    audio.stopTease();
    this.teaseReel = -1;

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
        this.#floatLine(result.wins[i]);
        this.message(`LINEA ${result.wins[i].line} PAGA ${money(result.wins[i].winCents)}`, 'win');
        await this.#wait(this.hurryUp ? 60 : 300);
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
      this.#floatTotal(result.winCents);
      if (this.#bonusActive()) this.featureBurst = { start: performance.now(), duration: 900 };

      const big = result.winCents >= this.bet * 20;
      // Jingle sempre piu' ricco al salire dell'importo vinto
      const ratio = result.winCents / this.bet;
      audio.play(
        ratio >= 100 ? 'epicwin'
          : ratio >= 50 ? 'megawin'
            : ratio >= 20 ? 'bigwin'
              : ratio >= 6 ? 'win2' : 'win',
      );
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
      if (this.winText) this.winText.text = money(0);
      this.message(this.#bonusActive()
        ? `FREE SPINS ×${this.bonus.multiplier} — ${this.bonus.spinsRemaining} giri`
        : 'Nessuna vincita');
    }

    if (result.awarded) {
      audio.play('bonus');
      this.#shake(600); this.#flash();
      this.reels.flashBorder(this.theme.goldLight, 1600);
      this.#setScatterLamps(3);
      this.#playFeatureBonus(result.awarded);
      const center = { x: STAGE.w / 2, y: STAGE.h / 2 };
      this.particles.burst(center.x, center.y, { count: 34, kind: 'spark', spread: 2 });
      this.particles.burst(center.x, center.y, { count: 22, kind: 'coin', spread: 2 });
      this.message(`BONUS ATTIVATO — FREE SPINS ×${result.awarded.multiplier} · ${result.awarded.spins} giri`, 'win');
      // Scena del Bonus diversa per mondo: ruota (Olimpo/Tuono), libro (Egitto),
      // medaglione del mondo (tutti gli altri).
      const retrigger = Boolean(result.isFreeSpin);
      const sceneAward = retrigger
        ? {
          ...result.awarded,
          spins: this.cfg.retrigger || this.cfg.freeSpinsRetrigger || 5,
          multiplier: result.bonus?.multiplier ?? result.awarded.multiplier,
        }
        : result.awarded;
      await playBonusScene({
        app: this.app,
        tweens: this.tweens,
        theme: this.theme,
        world: this.world,
        awarded: sceneAward,
        retrigger,
        isDead: () => this.dead,
      });
    }

    if (!this.#bonusActive() && result.isFreeSpin && result.bonus?.winTotalCents > 0) {
      await this.#showOverlay('BONUS COMPLETATO', `Vincita totale ${money(result.bonus.winTotalCents)}`, 2100);
      this.message(`Bonus completato: ${money(result.bonus.winTotalCents)}`, 'win');
    }
  }

  /** Attiva il calderone/guardiano: fiamma, occhi, scintille e moltiplicatore. */
  #playFeatureBonus(awarded) {
    this.#setFeatureDisplay(awarded?.multiplier ?? 2);
    this.featureBurst = { start: performance.now(), duration: 2200 };
    if (this.floatLayer) {
      const label = makeText(`×${awarded.multiplier}`, {
        size: 58, fill: 0xffe36a, font: FONT.display, weight: '700', shadow: false,
      });
      label.anchor.set(0.5);
      label.position.set(STAGE.w / 2, 214);
      try { label.style.stroke = { color: this.theme.ink, width: 8 }; } catch {}
      label.scale.set(0.35);
      label.alpha = 0;
      this.floatLayer.addChild(label);
      this.tweens.to(label.scale, { x: 1.3, y: 1.3 }, { duration: 440, easing: ease.outBack });
      this.tweens.to(label, { alpha: 1 }, { duration: 180 });
      setTimeout(() => {
        if (this.dead) return;
        this.tweens.to(label, { alpha: 0, y: 186 }, {
          duration: 320, onComplete: () => { try { label.destroy(); } catch {} },
        });
      }, 1350);
    }
    try {
      this.particles.burst(STAGE.w / 2 - GRID.x, 150 - GRID.y, { count: 26, kind: 'spark', spread: 1.9 });
      this.particles.burst(STAGE.w / 2 - GRID.x, 150 - GRID.y, { count: 16, kind: 'coin', spread: 1.6 });
    } catch {}
  }

  /** Etichetta animata della linea vincente sopra i rulli. */
  #floatLine(win) {
    const t = makeText(`LINEA ${win.line}  PAGA ${money(win.winCents)}`, {
      size: 30, fill: 0xfff6cc, weight: '900', shadow: false,
    });
    t.anchor.set(0.5);
    t.position.set(STAGE.w / 2, 552);
    try { t.style.stroke = { color: this.theme.ink, width: 7 }; } catch {}
    t.scale.set(0.55);
    t.alpha = 0.25;
    this.floatLayer.addChild(t);
    this.tweens.to(t.scale, { x: 1.02, y: 1.02 }, { duration: 180, easing: ease.outBack });
    this.tweens.to(t, { alpha: 1 }, { duration: 110 });
    setTimeout(() => {
      if (this.dead) return;
      this.tweens.to(t, { alpha: 0, y: 536 }, {
        duration: 220, onComplete: () => { try { t.destroy(); } catch {} },
      });
    }, 560);
  }

  /** Vincita totale che esplode al centro dei rulli. */
  #floatTotal(cents) {
    if (!(cents > 0)) return;
    const mult = this.#bonusActive() ? `  ×${this.bonus.multiplier}` : '';
    const t = makeText(`+ ${money(cents)}${mult}`, {
      size: 72, fill: this.theme.goldLight, font: FONT.display, weight: '700', shadow: false,
    });
    t.anchor.set(0.5);
    t.position.set(STAGE.w / 2, 336);
    try { t.style.stroke = { color: this.theme.ink, width: 10 }; } catch {}
    t.scale.set(0.3);
    t.alpha = 0;
    this.floatLayer.addChild(t);
    this.tweens.to(t.scale, { x: 1, y: 1 }, { duration: 420, easing: ease.outBack });
    this.tweens.to(t, { alpha: 1 }, { duration: 180 });
    setTimeout(() => {
      if (this.dead) return;
      this.tweens.to(t.scale, { x: 1.22, y: 1.22 }, { duration: 260, easing: ease.outCubic });
      this.tweens.to(t, { alpha: 0 }, {
        duration: 300, onComplete: () => { try { t.destroy(); } catch {} },
      });
    }, 1100);
  }

  /** Scatter: esplosione di scintille e monete su ogni simbolo Bonus. */
  #scatterCelebrate(grid) {
    if (!grid) return;
    const kinds = new Map((this.cfg.symbols ?? []).map((s) => [s.id, s.kind]));
    for (let r = 0; r < grid.length; r++) {
      for (let row = 0; row < grid[r].length; row++) {
        if (kinds.get(grid[r][row]) !== 'scatter') continue;
        const c = this.reels.cellCenter(r, row);
        this.particles.burst(c.x, c.y, { count: 16, kind: 'spark', spread: 1.5 });
        this.particles.burst(c.x, c.y, { count: 9, kind: 'coin', spread: 1.3 });
      }
    }
    this.#shake(320);
    this.#flash();
    this.bgPulse();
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
        const mult = this.#bonusActive() ? ` ×${this.bonus.multiplier}` : '';
        if (this.winText) this.winText.text = money(v);
        this.message(`VINCITA ${money(v)}${mult}`, 'win');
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

  /** Anticipo: l'ultimo rullo resta in suspense, illuminato e rallentato. */
  #startTease(reel, grid, seen = 2) {
    if (reel < 0) return;
    this.teaseReel = reel;
    this.reels.beginTease(reel);
    // Accende subito gli Scatter gia' atterrati nei primi rulli
    if (grid) this.reels.showSpecials(grid, this.cfg.symbols, reel);
    this.#setScatterLamps(seen);
    const x = GRID.x + reel * GRID.cellW;
    const g = this.teaseGlow;
    g.clear();
    g.roundRect(x - 4, GRID.y - 4, GRID.cellW + 8, GRID.rows * GRID.cellH + 8, 14)
      .fill({ color: 0xffe9a8, alpha: 0.06 })
      .stroke({ width: 5, color: this.theme.goldLight, alpha: 0.85 });
    g.roundRect(x + 4, GRID.y + 4, GRID.cellW - 8, GRID.rows * GRID.cellH - 8, 10)
      .stroke({ width: 2, color: 0xffffff, alpha: 0.45 });
    g.visible = true;
    this.teaseAlpha = 1;
    this.message('SUSPENSE! Ultimo rullo…', 'tease');
    audio.startTease();
    const c = this.reels.cellCenter(reel, 1);
    this.particles.burst(c.x, c.y, { count: 12, kind: 'spark', spread: 1.25 });
  }

  #updateTease(dt) {
    if (!this.teaseGlow?.visible) return;
    if (this.teaseReel >= 0) this.teaseAlpha = 1;
    else this.teaseAlpha = Math.max(0, this.teaseAlpha - dt / 420);
    const pulse = 0.55 + 0.45 * Math.sin(performance.now() / 75);
    this.teaseGlow.alpha = this.teaseAlpha * (0.5 + 0.5 * pulse);
    if (this.teaseAlpha <= 0) this.teaseGlow.visible = false;
  }

  /** L'ultimo rullo si ferma senza Bonus: lampo, suono e messaggio near-miss. */
  async #endTease(reel) {
    if (this.teaseReel !== reel) {
      this.reels.endTease(true);
      audio.stopTease();
      this.teaseReel = -1;
      return;
    }
    this.teaseReel = -1;
    this.reels.endTease(false);
    audio.stopTease();
    audio.nearMiss();
    this.#shake(240);
    this.reels.flashBorder(0xffc27a, 540);
    this.message('Quasi! Mancava uno Scatter', 'alert');
    const c = this.reels.cellCenter(reel, 1);
    this.particles.burst(c.x, c.y, { count: 12, kind: 'spark', spread: 1.3 });
    if (!this.hurryUp) await this.#wait(420);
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
