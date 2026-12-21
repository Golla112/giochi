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

import { Assets, Container, Graphics, Sprite } from 'pixi.js';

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
function fieldBox(g, w, h, { fill, edge, radius = 8 }) {
  g.roundRect(0, 0, w, h, radius).fill({ color: fill });
  g.roundRect(0, 0, w, h, radius).stroke({ width: 2, color: edge, alpha: 0.85 });
  g.roundRect(3, 3, w - 6, h - 6, radius - 2).stroke({ width: 1, color: 0x000000, alpha: 0.45 });
}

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

    this.chrome = {
      bg: await Assets.load(`${dir}/bg.jpg?v=3`),
      frame: await Assets.load(`${dir}/frame.png?v=3`),
      title: await Assets.load(`${dir}/title.png?v=3`),
    };
  }

  #buildBackground() {
    const base = new Graphics();
    base.rect(0, 0, STAGE.w, STAGE.h).fill({ color: 0x080304 });
    this.app.stage.addChild(base);

    // Copertura proporzionale: l'immagine riempie tutto lo stage senza
    // stirarsi (in orizzontale viene ritagliata ai lati).
    const bg = new Sprite(this.chrome.bg);
    const tw = this.chrome.bg.width || STAGE.w;
    const th = this.chrome.bg.height || STAGE.h;
    const s = Math.max(STAGE.w / tw, STAGE.h / th);
    bg.width = tw * s;
    bg.height = th * s;
    bg.position.set((STAGE.w - bg.width) / 2, (STAGE.h - bg.height) / 2);
    this.app.stage.addChild(bg);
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
      width: back.s, height: back.s, radius: back.s / 2, label: '‹', fontSize: 30, circular: true,
      fill: 0x140a04, stroke: this.theme.gold, textColor: this.theme.goldLight,
      onPress: () => { audio.play('click'); this.onExit?.(); },
    });
    this.backButton.position.set(back.x, back.y);
    this.backButton.alpha = 0.85;
    this.app.stage.addChild(this.backButton);

    this.muteButton = new Button({
      width: mute.s, height: mute.s, radius: mute.s / 2, label: '♪', fontSize: 22, circular: true,
      fill: 0x140a04, stroke: this.theme.gold, textColor: this.theme.goldLight,
      onPress: () => {
        const muted = audio.toggleMute();
        this.muteButton.setLabel(muted ? '✕' : '♪');
      },
    });
    this.muteButton.position.set(mute.x, mute.y);
    this.muteButton.alpha = 0.85;
    this.app.stage.addChild(this.muteButton);
  }

  #buildMachine() {
    const frame = new Sprite(this.chrome.frame);
    frame.position.set(BOX.frame.x, BOX.frame.y);
    if (layout.wide) frame.scale.set(layout.frameScale);
    this.app.stage.addChild(frame);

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
      g.roundRect(0, 0, w, h, 5).fill({ color });
      g.roundRect(0, h / 2, w, h / 2, 5).fill({ color: 0x000000, alpha: 0.16 });
      g.roundRect(0, 0, w, h, 5).stroke({ width: 1.5, color: 0x1a0c03, alpha: 0.5 });
      chip.addChild(g);

      const t = makeText(String(i + 1), {
        size: rows === 1 ? 18 : 16, fill: 0x1a0c03, weight: '800', shadow: false,
      });
      t.anchor.set(0.5);
      t.position.set(w / 2, h / 2);
      chip.addChild(t);

      chip.alpha = 0.6;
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
    bg.roundRect(0, 0, w, h, 8).fill({ color: this.theme.msgBg });
    bg.roundRect(0, 0, w, h, 8).stroke({ width: 3, color: this.theme.msgEdge, alpha: 0.8 });
    bg.roundRect(4, 4, w - 8, h - 8, 6).stroke({ width: 1, color: 0xffffff, alpha: 0.12 });
    bg.roundRect(0, 0, w, h / 2, 8).fill({ color: 0xffffff, alpha: 0.04 });
    root.addChild(bg);

    this.msgText = makeText('', {
      size: 26, fill: this.theme.goldLight, font: FONT.display, weight: '700', letterSpacing: 1,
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
    g.roundRect(0, 0, w, h, 8).fill({ color: this.theme.panel, alpha: 0.5 });
    g.roundRect(0, 0, w, h, 8).stroke({ width: 1.5, color: this.theme.panelEdge, alpha: 0.55 });
    root.addChild(g);

    const wild = this.cfg.symbols.find((s) => s.kind === 'wild');
    const scatter = this.cfg.symbols.find((s) => s.kind === 'scatter');
    const items = [
      `${this.cfg.lineCount} LINEE`,
      wild ? `WILD: ${short(wild.label).toUpperCase()}` : null,
      scatter ? (this.hasFreeSpins ? '3+ SCATTER = GIRI GRATIS' : `SCATTER: ${short(scatter.label).toUpperCase()}`) : null,
    ].filter(Boolean);

    const cw = w / items.length;
    items.forEach((text, i) => {
      const t = makeText(text, {
        size: 17, fill: this.theme.textDim, weight: '700', letterSpacing: 1, shadow: false,
      });
      t.anchor.set(0.5);
      t.position.set(cw * (i + 0.5), h / 2);
      root.addChild(t);

      if (i > 0) {
        const sep = new Graphics();
        sep.moveTo(cw * i, 10).lineTo(cw * i, h - 10)
          .stroke({ width: 1, color: this.theme.panelEdge, alpha: 0.4 });
        root.addChild(sep);
      }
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
      size: 12, fill: this.theme.textDim, weight: '800', letterSpacing: 2, shadow: false,
    });
    creditLabel.anchor.set(0, 1);
    creditLabel.position.set(f.credit.x, cy - 5);
    this.app.stage.addChild(creditLabel);

    this.balanceText = makeText(money(this.balance), {
      size: 32, fill: this.theme.goldLight, font: FONT.display, weight: '700',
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
      size: 12, fill: this.theme.textDim, weight: '800', letterSpacing: 2, shadow: false,
    });
    betLabel.anchor.set(0, 1);
    betLabel.position.set(f.bet.x, by - 5);
    this.app.stage.addChild(betLabel);

    this.betText = makeText(money(this.bet), {
      size: 30, fill: this.theme.goldLight, font: FONT.display, weight: '700',
    });
    this.betText.anchor.set(0.5);
    this.betText.position.set(f.bet.w / 2, f.h / 2);
    betRoot.addChild(this.betText);

    const step = 52;
    this.minusButton = new Button({
      width: step, height: step, radius: 7, label: '−', fontSize: 26, bevel: true,
      fill: this.theme.panel, stroke: this.theme.goldLight, textColor: this.theme.goldLight,
      onPress: () => this.#changeBet(-1),
    });
    this.minusButton.position.set(f.bet.x + 8, by + (f.h - step) / 2);
    this.app.stage.addChild(this.minusButton);

    this.plusButton = new Button({
      width: step, height: step, radius: 7, label: '+', fontSize: 24, bevel: true,
      fill: this.theme.panel, stroke: this.theme.goldLight, textColor: this.theme.goldLight,
      onPress: () => this.#changeBet(1),
    });
    this.plusButton.position.set(f.bet.x + f.bet.w - step - 8, by + (f.h - step) / 2);
    this.app.stage.addChild(this.plusButton);
  }

  #buildButtons() {
    const b = BOX.buttons;

    this.paytableButton = new Button({
      width: b.paytable.w, height: b.h, radius: 10, label: 'PAYTABLE', fontSize: 24, bevel: true,
      fill: this.theme.panel, stroke: this.theme.goldLight, textColor: this.theme.goldLight,
      onPress: () => this.#openInfo(),
    });
    this.paytableButton.position.set(b.paytable.x, b.paytable.y ?? b.y);
    this.app.stage.addChild(this.paytableButton);

    this.autoButton = new Button({
      width: b.auto.w, height: b.h, radius: 10, label: 'AUTOPLAY', fontSize: 24, bevel: true,
      fill: this.theme.start, stroke: this.theme.startEdge, textColor: 0xffffff,
      onPress: () => this.#toggleAuto(),
    });
    this.autoButton.position.set(b.auto.x, b.auto.y ?? b.y);
    this.app.stage.addChild(this.autoButton);

    const st = BOX.start;
    this.spinButton = new Button({
      width: st.w, height: st.h, radius: 14, label: 'START', sub: 'o tocca qui', fontSize: 52,
      fill: this.theme.start, stroke: this.theme.startEdge, textColor: 0xffffff, bevel: true,
      // Mentre gira lo stesso tasto ferma i rulli subito.
      onPress: () => (this.busy || this.loopRunning ? this.#hurry() : this.requestPlay()),
    });
    this.spinButton.position.set(st.x, st.y);
    this.spinButton.subText.style.fontSize = 21;
    this.spinButton.subText.style.fill = 0xd8ffd0;
    this.app.stage.addChild(this.spinButton);
  }

  #buildFooter() {
    const left = makeText('PROVABLY FAIR', {
      size: 13, fill: this.theme.textDim, weight: '700', letterSpacing: 2, shadow: false,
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
      chip.alpha = index < 0 ? 0.6 : i === index ? 1 : 0.22;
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
    this.spinButton.setLabel(active ? 'GRATIS' : 'START');
    if (this.spinButton.subText) {
      this.spinButton.subText.text = active
        ? `×${this.bonus.multiplier} · ${this.bonus.spinsRemaining} giri`
        : 'o tocca qui';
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
        : 'o tocca qui';

    this.minusButton.setEnabled(!spinning && !active && this.#betIndex() > 0);
    this.plusButton.setEnabled(!spinning && !active && this.#betIndex() < this.cfg.betOptions.length - 1);

    // L'autoplay si spegne anche mentre gira: era il motivo per cui il STOP
    // sembrava non funzionare (il tasto era disabilitato per tutto il giro).
    this.autoButton.setEnabled(this.autoRemaining > 0 ? true : !spinning && !active);
    this.autoButton.setLabel(this.autoRemaining > 0 ? `STOP ${this.autoRemaining}` : 'AUTOPLAY');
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
      this.autoButton.setLabel('AUTOPLAY');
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
        this.autoButton.setLabel(this.autoRemaining > 0 ? `STOP ${this.autoRemaining}` : 'AUTOPLAY');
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
        this.message('Saldo insufficiente: ricarica dal PAYTABLE', 'alert');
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
    if (result.wins.length > 0) {
      this.reels.highlight(result.wins);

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
