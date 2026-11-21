/**
 * Aviator — crash game.
 *
 * Il client disegna soltanto: il moltiplicatore che vede e' il tempo trascorso
 * dal decollo (orologio del server), il punto di volo via lo sa solo il server.
 * L'incasso vale il moltiplicatore al momento in cui il server riceve la
 * richiesta: qui non c'e' nessun numero che il browser possa inventare.
 *
 * La "folla" (giocatori, puntate, incassi degli altri) e' scenografia: non
 * esiste un round condiviso, quindi quei nomi sono generati sul posto.
 */

import { Assets, Container, Graphics, Sprite } from 'pixi.js';

import { FONT, STAGE, money } from './config.js';
import { Button, makeText } from './ui.js';
import { audio } from './audio.js';
import { api } from './api.js';
import { Tweens } from './tween.js';
import { asset } from './assets.js';
import { bridge } from './bridge.js';

const C = {
  accent: 0xff2d7a,
  accentDark: 0x8a0030,
  panel: 0x0b0b11,
  panelEdge: 0x26262f,
  text: 0xf2f2f6,
  dim: 0x9696a4,
  green: 0x27b544,
  greenEdge: 0xc6ffd2,
  gold: 0xffd24a,
  red: 0xff3b5c,
};

const AREA = { x: 24, y: 224, w: 672, h: 596 };
const BOX = {
  back: { x: 16, y: 22, s: 50 },
  mute: { x: 654, y: 22, s: 50 },
  logo: { y: 2, h: 88 },
  ticker: { x: 24, y: 96, w: 672, h: 106 },
  crowd: { y: 114 },
  bar: { y: 136, w: 632 },
  history: { y: 150, h: 40 },
  panel: { x: 24, y: 848, w: 672, h: 504 },
  fields: { y: 876, h: 76, credit: { x: 44, w: 296 }, bet: { x: 360, w: 316 } },
  chips: { y: 970, h: 56 },
  action: { x: 44, y: 1044, w: 632, h: 158 },
  footer: { y: 1254 },
};

const QUICK_BETS = [100, 200, 500, 1000];
const CROWD_BETS = [100, 200, 500, 1000, 2000, 5000];
const LETTERS = 'dlgmsprktvnbazcf';
const REVEAL_MS = 1650;

const nick = () => `${LETTERS[Math.floor(Math.random() * LETTERS.length)]}***${Math.floor(Math.random() * 10)}`;



export class CrashGame {
  constructor(app, session, { onExit } = {}) {
    this.app = app;
    this.onExit = onExit;
    this.sessionId = session.sessionId;
    this.cfg = session.game;
    this.bet = session.betCents;
    this.balance = session.balanceCents;
    bridge.balance(this.balance);

    this.state = 'idle'; // idle | flying | watching | ended
    this.round = null;
    this.skew = 0;
    this.history = [];
    this.dead = false;
    this.tweens = new Tweens();
    this.hud = { balance: session.balanceCents, target: session.balanceCents };
    this.chips = [];
    this.crowdEntries = [];

    const players = 900 + Math.floor(Math.random() * 900);
    this.crowd = {
      players,
      spots: Math.round(players / 5),
      placed: Math.round(players / 5) * 0.62,
    };
  }

  async init() {
    const dir = asset('assets/games/aviator');
    this.tex = {
      bg: await Assets.load(`${dir}/bg.jpg`),
      plane: await Assets.load(`${dir}/plane.png`),
      title: await Assets.load(`${dir}/title.png`),
    };

    this.#buildBackground();
    this.#buildHeader();
    this.#buildCrowd();
    this.#buildHistory();
    this.#buildStage();
    this.#buildPanel();

    this._tick = (ticker) => {
      if (this.dead) return;
      this.tweens.update(Math.min(60, ticker.deltaMS));
      this.#tickHud();
      this.#updateChips(performance.now());
      if (this.state === 'flying') {
        const m = this.#currentMult();
        this.#drawFlight(m);
        this.#liveUi(m);
        this.#crowdSpawn(m);
      } else if (this.state === 'watching') {
        const m = this.#glide();
        this.#drawFlight(m);
        this.multText.text = `${m.toFixed(2)}x`;
        this.#crowdSpawn(m);
        if (m >= this.revealTo) this.#finishReveal(m);
      } else if (this.state === 'ended' && this.frozenMult) {
        this.#drawFlight(this.frozenMult, this.crashed);
      }
    };
    this.app.ticker.add(this._tick);

    this._onKey = (e) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      if (this.state === 'idle') this.play();
      else if (this.state === 'flying') this.cashout();
    };
    window.addEventListener('keydown', this._onKey);

    this.message('Piazza la puntata e decolla');
    this.#drawFlight(1);
    this.#updateControls();
  }

  destroy() {
    this.dead = true;
    this.state = 'idle';
    clearInterval(this.pollTimer);
    if (this._tick) this.app.ticker.remove(this._tick);
    if (this._onKey) window.removeEventListener('keydown', this._onKey);
    this.app.stage.removeChildren().forEach((c) => {
      try { c.destroy({ children: true }); } catch { /* gia' distrutto */ }
    });
  }

  // ── costruzione ─────────────────────────────────────────────────────────
  #buildBackground() {
    const base = new Graphics();
    base.rect(0, 0, STAGE.w, STAGE.h).fill({ color: 0x050308 });
    this.app.stage.addChild(base);

    const bg = new Sprite(this.tex.bg);
    bg.width = STAGE.w;
    bg.height = STAGE.h;
    this.app.stage.addChild(bg);
  }

  #buildHeader() {
    const title = new Sprite(this.tex.title);
    const ratio = title.texture.width / title.texture.height;
    let h = BOX.logo.h;
    let w = h * ratio;
    const maxW = 440;
    if (w > maxW) { w = maxW; h = w / ratio; }
    title.width = w;
    title.height = h;
    title.anchor.set(0.5);
    title.position.set(STAGE.w / 2, BOX.logo.y + BOX.logo.h / 2);
    this.app.stage.addChild(title);

    this.backButton = new Button({
      width: BOX.back.s, height: BOX.back.s, radius: BOX.back.s / 2, label: '‹', fontSize: 30, circular: true,
      fill: 0x14141c, stroke: 0x4a4a58, textColor: C.text,
      onPress: () => { audio.play('click'); this.onExit?.(); },
    });
    this.backButton.position.set(BOX.back.x, BOX.back.y);
    this.app.stage.addChild(this.backButton);

    this.muteButton = new Button({
      width: BOX.mute.s, height: BOX.mute.s, radius: BOX.mute.s / 2, label: '♪', fontSize: 22, circular: true,
      fill: 0x14141c, stroke: 0x4a4a58, textColor: C.text,
      onPress: () => {
        const muted = audio.toggleMute();
        this.muteButton.setLabel(muted ? '✕' : '♪');
      },
    });
    this.muteButton.position.set(BOX.mute.x, BOX.mute.y);
    this.app.stage.addChild(this.muteButton);
  }

  /** Scheda in alto: folla collegata, puntate in corso e storico dei voli. */
  #buildCrowd() {
    const t = BOX.ticker;
    const card = new Graphics();
    card.roundRect(t.x, t.y, t.w, t.h, 20).fill({ color: 0x0a0910, alpha: 0.78 });
    card.roundRect(t.x, t.y, t.w, t.h, 20).stroke({ width: 1.5, color: 0x3c2a3a, alpha: 0.55 });
    this.app.stage.addChild(card);

    const dot = new Graphics();
    dot.circle(40, BOX.crowd.y, 4.5).fill({ color: 0x35d06a });
    this.app.stage.addChild(dot);

    this.crowdPlayers = makeText('', { size: 16, fill: 0xd8d8e2, weight: '800', shadow: false });
    this.crowdPlayers.anchor.set(0, 0.5);
    this.crowdPlayers.position.set(52, BOX.crowd.y);
    this.app.stage.addChild(this.crowdPlayers);

    this.crowdBets = makeText('', { size: 14, fill: C.dim, weight: '800', letterSpacing: 1, shadow: false });
    this.crowdBets.anchor.set(1, 0.5);
    this.crowdBets.position.set(676, BOX.crowd.y);
    this.app.stage.addChild(this.crowdBets);

    this.crowdBar = new Graphics();
    this.crowdBar.position.set(44, BOX.bar.y);
    this.app.stage.addChild(this.crowdBar);

    this.#syncCrowd();
  }

  #syncCrowd() {
    const barW = BOX.bar.w;
    const ratio = Math.min(1, this.crowd.placed / this.crowd.spots);
    this.crowdPlayers.text = `${this.crowd.players.toLocaleString('it-IT')} giocatori`;
    this.crowdBets.text = `PUNTATE ${Math.round(this.crowd.placed)}/${this.crowd.spots}`;
    this.crowdBar.clear();
    this.crowdBar.roundRect(0, 0, barW, 4, 2).fill({ color: 0x1c1a24 });
    if (ratio > 0.01) {
      this.crowdBar.roundRect(0, 0, Math.max(6, barW * ratio), 4, 2).fill({ color: C.accent, alpha: 0.9 });
    }
  }

  #buildHistory() {
    this.historyLayer = new Container();
    this.historyLayer.position.set(24, BOX.history.y);
    this.app.stage.addChild(this.historyLayer);
  }

  #renderHistory() {
    const layer = this.historyLayer;
    layer.removeChildren().forEach((c) => c.destroy({ children: true }));

    const items = this.history.slice(-8);
    const w = 68;
    const gap = 8;
    const total = items.length * w + Math.max(0, items.length - 1) * gap;
    let x = (STAGE.w - total) / 2;

    for (const x100 of items) {
      const m = x100 / 100;
      const color = m >= 10 ? 0xc02060 : m >= 2 ? 0x6a2a8a : 0x2a4a8a;
      const g = new Graphics();
      g.roundRect(0, 0, w, BOX.history.h, 10).fill({ color, alpha: 0.95 });
      g.roundRect(0, 0, w, BOX.history.h, 10).stroke({ width: 1.5, color: 0x000000, alpha: 0.35 });
      layer.addChild(g);
      g.position.x = x;

      const t = makeText(`${m.toFixed(2)}x`, { size: 17, fill: 0xffffff, weight: '800', shadow: false });
      t.anchor.set(0.5);
      t.position.set(x + w / 2, BOX.history.h / 2 + 1);
      layer.addChild(t);

      x += w + gap;
    }
  }

  #buildStage() {
    // scheda del volo: stacca l'area di gioco dal fondo e le da' un bordo
    const card = new Graphics();
    card.roundRect(AREA.x - 10, AREA.y - 12, AREA.w + 20, AREA.h + 12, 22).fill({ color: 0x060409, alpha: 0.42 });
    card.roundRect(AREA.x - 10, AREA.y - 12, AREA.w + 20, AREA.h + 12, 22).stroke({ width: 1.5, color: 0xffffff, alpha: 0.05 });
    this.app.stage.addChild(card);

    this.curve = new Graphics();
    this.curve.eventMode = 'none';
    this.app.stage.addChild(this.curve);

    this.floatLayer = new Container();
    this.floatLayer.eventMode = 'none';
    this.app.stage.addChild(this.floatLayer);

    this.plane = new Sprite(this.tex.plane);
    this.plane.anchor.set(0.5);
    this.plane.height = 100;
    this.plane.width = 100 * (this.plane.texture.width / this.plane.texture.height);
    this.plane.visible = false;
    this.app.stage.addChild(this.plane);

    this.multText = makeText('1.00x', {
      size: 124, fill: 0xffffff, font: FONT.ui, weight: '800', letterSpacing: -2,
    });
    this.multText.anchor.set(0.5);
    this.multText.position.set(STAGE.w / 2, AREA.y + 190);
    this.app.stage.addChild(this.multText);

    // messaggio in alto nella scheda: il centro resta libero per il numero e
    // per l'aereo, che altrimenti ci passa sopra a meta' volo
    this.msgText = makeText('', { size: 24, fill: C.dim, weight: '700' });
    this.msgText.anchor.set(0.5);
    this.msgText.position.set(STAGE.w / 2, AREA.y + 50);
    this.app.stage.addChild(this.msgText);
  }

  #buildPanel() {
    const p = BOX.panel;
    const root = new Container();
    root.position.set(p.x, p.y);
    this.app.stage.addChild(root);

    const bg = new Graphics();
    bg.roundRect(0, 0, p.w, p.h, 22).fill({ color: C.panel, alpha: 0.95 });
    bg.roundRect(0, 0, p.w, p.h, 22).stroke({ width: 2, color: C.panelEdge, alpha: 0.9 });
    root.addChild(bg);

    const handle = new Graphics();
    handle.roundRect(p.w / 2 - 34, -1, 68, 3, 2).fill({ color: C.accent, alpha: 0.6 });
    root.addChild(handle);

    const f = BOX.fields;
    const field = (opts) => {
      const box = new Container();
      box.position.set(opts.x - p.x, f.y - p.y);
      root.addChild(box);

      const g = new Graphics();
      g.roundRect(0, 0, opts.w, f.h, 12).fill({ color: 0x15151d });
      g.roundRect(0, 0, opts.w, f.h, 12).stroke({ width: 2, color: C.panelEdge });
      box.addChild(g);

      const label = makeText(opts.label, {
        size: 13, fill: C.dim, weight: '800', letterSpacing: 2, shadow: false,
      });
      label.anchor.set(0, 1);
      label.position.set(opts.x - p.x, f.y - p.y - 8);
      root.addChild(label);

      const value = makeText(opts.value, { size: 30, fill: C.text, weight: '800' });
      value.anchor.set(0.5);
      value.position.set(opts.w / 2, f.h / 2);
      box.addChild(value);
      return { box, value };
    };

    const credit = field({ x: f.credit.x, w: f.credit.w, label: 'SALDO', value: money(this.balance) });
    this.balanceText = credit.value;

    const bet = field({ x: f.bet.x, w: f.bet.w, label: 'PUNTATA', value: money(this.bet) });
    this.betText = bet.value;

    const step = 46;
    this.minus = new Button({
      width: step, height: step, radius: 10, label: '−', fontSize: 26, bevel: true,
      fill: 0x1c1c26, stroke: 0x4a4a58, textColor: C.text,
      onPress: () => this.#changeBet(-1),
    });
    this.minus.position.set(f.bet.x - p.x + 8, f.y - p.y + (f.h - step) / 2);
    root.addChild(this.minus);

    this.plus = new Button({
      width: step, height: step, radius: 10, label: '+', fontSize: 24, bevel: true,
      fill: 0x1c1c26, stroke: 0x4a4a58, textColor: C.text,
      onPress: () => this.#changeBet(1),
    });
    this.plus.position.set(f.bet.x - p.x + f.bet.w - step - 8, f.y - p.y + (f.h - step) / 2);
    root.addChild(this.plus);

    const ch = BOX.chips;
    const cw = (p.w - 32 - 3 * 12) / 4;
    this.quickButtons = QUICK_BETS.map((cents, i) => {
      const b = new Button({
        width: cw, height: ch.h, radius: 12, label: money(cents), fontSize: 22, bevel: true,
        fill: 0x1c1c26, stroke: 0x4a4a58, textColor: C.text,
        onPress: () => this.#setBet(cents),
      });
      b.position.set(16 + i * (cw + 12), ch.y - p.y);
      root.addChild(b);
      return b;
    });

    const a = BOX.action;
    this.actionButton = new Button({
      width: a.w, height: a.h, radius: 16, label: 'SCOMMESSA', sub: money(this.bet), fontSize: 40,
      fill: C.green, stroke: C.greenEdge, textColor: 0xffffff, bevel: true,
      onPress: () => (this.state === 'idle' ? this.play() : this.cashout()),
    });
    this.actionButton.position.set(a.x - p.x, a.y - p.y);
    this.actionButton.subText.style.fontSize = 24;
    this.actionButton.subText.style.fill = 0xd8ffde;
    root.addChild(this.actionButton);

    const minX = ((this.cfg.minCashoutX100 || 101) / 100).toFixed(2);
    const foot = makeText(`PROVABLY FAIR · INCASSO MIN ${minX}x`, {
      size: 13, fill: C.dim, weight: '700', letterSpacing: 2, shadow: false,
    });
    foot.anchor.set(0.5);
    foot.alpha = 0.6;
    foot.position.set(p.w / 2, BOX.footer.y - p.y);
    root.addChild(foot);
  }

  // ── disegno del volo ────────────────────────────────────────────────────
  #point(p, m) {
    const x0 = AREA.x + 16;
    const x1 = AREA.x + AREA.w - 30;
    const y0 = AREA.y + AREA.h - 30;
    const y1 = AREA.y + 60;
    return {
      x: x0 + (x1 - x0) * p ** 0.62,
      y: y0 - (y0 - y1) * p ** 1.1,
    };
  }

  #drawFlight(m, crashed = false) {
    const g = this.curve;
    g.clear();

    const progress = Math.min(0.995, 1 - 1 / Math.max(1, m));
    const steps = 44;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      pts.push(this.#point((progress * i) / steps, m));
    }

    const first = pts[0];
    const last = pts[pts.length - 1];

    g.moveTo(first.x, first.y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.lineTo(last.x, AREA.y + AREA.h);
    g.lineTo(first.x, AREA.y + AREA.h);
    g.closePath();
    g.fill({ color: crashed ? 0x5a0010 : 0x8a0030, alpha: 0.45 });

    const drawLine = (width, color, alpha) => {
      g.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
      g.stroke({ width, color, alpha, cap: 'round', join: 'round' });
    };
    drawLine(16, crashed ? C.red : C.accent, 0.22);
    drawLine(7, crashed ? C.red : C.accent, 1);

    if (m <= 1.001) {
      // a terra: l'aereo resta parcheggiato in pista invece di sparire
      const parked = this.state === 'idle';
      this.plane.visible = parked;
      if (parked) {
        this.plane.position.set(AREA.x + 130, AREA.y + AREA.h - 58);
        this.plane.rotation = -0.2;
        this.plane.alpha = 0.92;
      }
    } else {
      const a = pts[pts.length - 3] ?? first;
      const angle = Math.max(-0.6, Math.min(0.12, Math.atan2(last.y - a.y, last.x - a.x)));
      this.plane.visible = true;
      this.plane.position.set(last.x, last.y);
      this.plane.rotation = angle;
      this.plane.alpha = crashed ? 0.55 : 1;
    }
  }

  // ── folla (scenografia) ─────────────────────────────────────────────────
  #crowdRound() {
    const n = 15 + Math.floor(Math.random() * 13);
    const entries = [];
    for (let i = 0; i < n; i++) {
      // stessa forma della coda reale: pochi volano tanto, molti si fermano presto
      const u = Math.max(1e-3, Math.random());
      const cashX100 = Math.max(110, Math.min(200000, Math.floor((0.55 / u) * 100)));
      entries.push({
        name: nick(),
        betCents: CROWD_BETS[Math.floor(Math.random() ** 2 * CROWD_BETS.length)],
        cashX100,
        tMs: (Math.log(cashX100 / 100) / this.cfg.growth) * 1000,
        shown: false,
      });
    }
    entries.sort((a, b) => a.tMs - b.tMs);
    this.crowdEntries = entries;

    this.crowd.players += Math.floor(Math.random() * 17) - 6;
    this.crowd.placed = Math.min(this.crowd.spots, this.crowd.placed + 2 + Math.random() * 9);
    this.#syncCrowd();
  }

  #crowdSpawn(m) {
    const elapsed = Math.max(0, Date.now() + this.skew - (this.round?.startedAt ?? 0));
    let spawn = 0;
    for (const e of this.crowdEntries) {
      if (e.shown) continue;
      if (e.tMs > elapsed && e.cashX100 / 100 > m) continue;
      e.shown = true;
      if (spawn++ >= 2 || this.chips.length >= 7) continue;
      this.#spawnChip(e);
    }
  }

  #spawnChip(entry) {
    const m = entry.cashX100 / 100;
    const p = this.#point(1 - 1 / m, m);

    const text = `${entry.name}  ${m.toFixed(2)}x`;
    const t = makeText(text, { size: 15, fill: 0xd8ffde, weight: '800', shadow: false });
    const w = t.width + 22;
    const h = 26;

    const c = new Container();
    const g = new Graphics();
    g.roundRect(0, 0, w, h, 13).fill({ color: 0x08200f, alpha: 0.88 });
    g.roundRect(0, 0, w, h, 13).stroke({ width: 1, color: C.green, alpha: 0.6 });
    c.addChild(g);

    t.anchor.set(0.5);
    t.position.set(w / 2, h / 2 + 1);
    c.addChild(t);

    // sfalsate a rotazione: due incassi ravvicinati non si sovrappongono mai
    this._chipSeq = (this._chipSeq || 0) + 1;
    const jitter = (Math.random() - 0.5) * 140;
    const x = Math.max(AREA.x + 6, Math.min(AREA.x + AREA.w - w - 6, p.x - w / 2 + jitter));
    c.position.set(x, Math.max(AREA.y + 8, p.y - 40 - (this._chipSeq % 4) * 26));
    c.alpha = 0;
    this.floatLayer.addChild(c);
    this.chips.push({ c, born: performance.now(), y0: c.y });
  }

  #updateChips(now) {
    if (!this.chips.length) return;
    const keep = [];
    for (const chip of this.chips) {
      const k = (now - chip.born) / 2000;
      if (k >= 1 || this.dead) {
        chip.c.destroy({ children: true });
        continue;
      }
      chip.c.y = chip.y0 - 64 * k;
      chip.c.alpha = k < 0.1 ? k / 0.1 : k > 0.72 ? (1 - k) / 0.28 : 1;
      keep.push(chip);
    }
    this.chips = keep;
  }

  #clearChips() {
    for (const chip of this.chips) chip.c.destroy({ children: true });
    this.chips = [];
  }

  // ── stato ───────────────────────────────────────────────────────────────
  #tickHud() {
    if (!this.balanceText) return;
    this.hud.balance += (this.hud.target - this.hud.balance) * 0.25;
    if (Math.abs(this.hud.target - this.hud.balance) < 1) this.hud.balance = this.hud.target;
    this.balanceText.text = money(Math.round(this.hud.balance));
  }

  #updateControls() {
    const idle = this.state === 'idle';
    this.minus.setEnabled(idle && this.#betIndex() > 0);
    this.plus.setEnabled(idle && this.#betIndex() < this.cfg.betOptions.length - 1);
    this.quickButtons.forEach((b) => b.setEnabled(idle));
  }

  #betIndex() {
    const i = this.cfg.betOptions.indexOf(this.bet);
    return i < 0 ? 0 : i;
  }

  #setBet(cents) {
    if (this.state !== 'idle' || !this.cfg.betOptions.includes(cents)) return;
    this.bet = cents;
    this.betText.text = money(this.bet);
    if (this.actionButton.subText) this.actionButton.subText.text = money(this.bet);
    this.#updateControls();
    audio.play('click');
  }

  #changeBet(dir) {
    if (this.state !== 'idle') return;
    const options = this.cfg.betOptions;
    const next = Math.max(0, Math.min(options.length - 1, this.#betIndex() + dir));
    this.#setBet(options[next]);
  }

  message(text, tone = 'dim') {
    if (!this.msgText) return;
    this.msgText.text = text;
    this.msgText.style.fill =
      tone === 'good' ? 0x8dffa6 : tone === 'bad' ? 0xff8090 : tone === 'live' ? C.accent : C.dim;
  }

  #currentMult() {
    const elapsed = Math.max(0, Date.now() + this.skew - this.round.startedAt);
    return Math.exp((this.cfg.growth * elapsed) / 1000);
  }

  /**
   * Contatore: mostra SEMPRE il moltiplicatore vero (arrotondato per difetto al
   * centesimo), aggiornato ~5 volte al secondo. Il salto irregolare viene dal
   * tempo che passa fra un aggiornamento e l'altro (~3 centesimi a 1,2x, ~60 a
   * 10x), non da un numero inventato che insegue: quello che leggi e' quello che
   * il server ti paga, cosi' non esiste piu' il caso "premo su 1,20x e mi dice
   * che era gia' volato a 1,25x".
   */
  #liveUi(m) {
    const now = performance.now();
    if (now - (this._uiAt || 0) < 190) return;
    this._uiAt = now;

    const shown = Math.max(1, Math.floor(m * 100) / 100);
    const label = shown.toFixed(2);
    if (label === this._shown) return;
    this._shown = label;
    this.multText.text = `${label}x`;

    // sotto l'incasso minimo il bottone e' spento: in quella fascia il volo
    // puo' ancora cadere, non e' un tasto che si puo' premere
    const min = (this.cfg.minCashoutX100 || 101) / 100;
    const armed = shown >= min;
    if (armed !== this._armed) {
      this._armed = armed;
      this.actionButton.setEnabled(armed);
    }
    this.actionButton.setLabel(armed ? `INCASSA ${label}x` : `INCASSA ${min.toFixed(2)}x`);
    if (this.actionButton.subText) {
      this.actionButton.subText.text = armed
        ? money(Math.round(this.bet * shown))
        : `min ${min.toFixed(2)}x`;
    }
  }

  // ── round ───────────────────────────────────────────────────────────────
  async play() {
    if (this.state !== 'idle' || this.dead) return;

    try {
      const res = await api.crashStart(this.sessionId, this.bet);
      if (this.dead) return;

      this.round = res;
      this.skew = res.now - Date.now();
      this.state = 'flying';
      this.crashed = false;
      this.frozenMult = 0;
      this._shown = '';
      this._uiAt = 0;
      this.tapped = false;

      this.balance = res.balanceCents;
      this.hud.target = res.balanceCents;
      bridge.balance(this.balance);

      this.#clearChips();
      this.#crowdRound();

      this.multText.style.fill = 0xffffff;
      this.multText.text = '1.00x';
      this.message('Volo… incassa prima che voli via', 'live');
      this._armed = false;
      this.actionButton.setEnabled(false);
      this.actionButton.setLabel(`INCASSA ${((this.cfg.minCashoutX100 || 101) / 100).toFixed(2)}x`);
      if (this.actionButton.subText) {
        this.actionButton.subText.text = `min ${((this.cfg.minCashoutX100 || 101) / 100).toFixed(2)}x`;
      }
      this.actionButton.redraw();
      this.#updateControls();

      audio.play('click');
      this.#watch();
    } catch (err) {
      this.message(err.status === 402 ? 'Saldo insufficiente' : err.message, 'bad');
      this.#toast(err.message);
    }
  }

  #watch() {
    clearInterval(this.pollTimer);
        // 110ms: il volo e' finito da pochissimo quando lo schermo lo scopre, cosi'
    // non si puo' premere a lungo su un aereo che il server ha gia' fatto volare via
    this.pollTimer = setInterval(async () => {
      if (this.state !== 'flying' || this.dead) return;
      try {
        const st = await api.crashState(this.sessionId, this.round.roundId);
        if (this.state !== 'flying') return;
        if (st.busted) this.#crash(st.crashX100);
      } catch { /* rete: si riprova al prossimo giro */ }
    }, 110);
  }

  async cashout() {
    if (this.state !== 'flying' || this.dead || !this._armed) return;
    this.state = 'cashing';
    this.tapped = true;
    this.actionButton.setLabel('INCASSO…');

    try {
      const shownX100 = Math.round(Number(this._shown || 1) * 100);
      const res = await api.crashCashout(this.sessionId, this.round.roundId, shownX100);
      if (this.dead) return;

      if (res.busted) {
        this.state = 'flying';
        this.#crash(res.crashX100, true);
        return;
      }

      await this.#win(res.multiplierX100, res.winCents);
    } catch (err) {
      this.state = 'flying';
      this.#toast(err.message);
    }
  }

  #crash(crashX100, late = false) {
    if (this.state !== 'flying' && this.state !== 'cashing') return;
    this.state = 'ended';
    clearInterval(this.pollTimer);

    const m = crashX100 / 100;
    this.frozenMult = m;
    this.crashed = true;
    this.multText.style.fill = C.red;
    this.multText.text = `${m.toFixed(2)}x`;
    this.#drawFlight(m, true);
    this.message(late ? `Troppo tardi: volato via a ${m.toFixed(2)}x` : `VOLATO VIA A ${m.toFixed(2)}x`, 'bad');
    this.#pushHistory(crashX100);
    audio.play('stop');

    this.actionButton.setLabel('SCOMMESSA');
    if (this.actionButton.subText) this.actionButton.subText.text = money(this.bet);
    setTimeout(() => this.#reset(), 1400);
  }

  /**
   * Incasso riuscito: il volo NON si ferma. La curva continua a salire fino al
   * punto di crash vero — cosi' si vede quanto sarebbe arrivato.
   */
  async #win(x100, winCents) {
    if (this.state !== 'cashing') return;
    this.state = 'watching';
    clearInterval(this.pollTimer);

    const m0 = x100 / 100;
    this.balance += winCents;
    this.hud.target = this.balance;
    bridge.balance(this.balance);
    this.multText.style.fill = 0xffffff;
    this.multText.text = `${m0.toFixed(2)}x`;
    this.message(`INCASSATO ${money(winCents)} · resta a guardare`, 'good');
    audio.play('win');

    this.actionButton.setLabel('INCASSATO');
    this.actionButton.setEnabled(false);
    if (this.actionButton.subText) this.actionButton.subText.text = `+${money(winCents)}`;

    let crashX100 = x100;
    try {
      const s = await api.crashSettle(this.sessionId, this.round.roundId);
      crashX100 = Math.max(x100, s.crashX100);
    } catch { /* se la rete cade si rivela il punto incassato */ }

    this.revealFrom = m0;
    this.revealTo = crashX100 / 100;
    this.revealAt = performance.now();
  }

  /** Salita verso il punto di crash dopo l'incasso (log-lineare, ~1,6 s). */
  #glide() {
    const k = Math.min(1, (performance.now() - this.revealAt) / REVEAL_MS);
    const from = Math.log(this.revealFrom);
    const to = Math.log(Math.max(this.revealFrom * 1.0001, this.revealTo));
    return Math.exp(from + (to - from) * k);
  }

  #finishReveal(m) {
    if (this.state !== 'watching') return;
    this.state = 'ended';
    this.frozenMult = m;
    this.crashed = true;
    this.multText.style.fill = C.red;
    this.multText.text = `${m.toFixed(2)}x`;
    this.#drawFlight(m, true);
    this.message(`è volato via a ${m.toFixed(2)}x`);
    this.#pushHistory(Math.round(m * 100));
    audio.play('stop');

    this.actionButton.setLabel('SCOMMESSA');
    this.actionButton.setEnabled(true);
    if (this.actionButton.subText) this.actionButton.subText.text = money(this.bet);
    setTimeout(() => this.#reset(), 1300);
  }

  #pushHistory(x100) {
    this.history.push(x100);
    if (this.history.length > 12) this.history.shift();
    this.#renderHistory();
  }

  #reset() {
    if (this.dead) return;
    this.state = 'idle';
    this.round = null;
    this._shown = '';
    this._uiAt = 0;
    this.tapped = false;
    this.frozenMult = 0;
    this.crashed = false;
    this.revealTo = 0;
    this.curve.clear();
    this.#clearChips();
    this.plane.visible = false;
    this.multText.text = '1.00x';
    this.multText.style.fill = 0xffffff;
    this.message('Piazza la puntata e decolla');
    this.actionButton.setLabel('SCOMMESSA');
    this.actionButton.setEnabled(true);
    if (this.actionButton.subText) this.actionButton.subText.text = money(this.bet);
    this.#updateControls();
    this.#drawFlight(1);
  }

  #toast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), 3000);
  }
}
