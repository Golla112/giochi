/**
 * Giochi da tavolo del casinò — interfaccia (Pixi) sopra il tavolo 3D.
 *
 * Quattro tavoli: Blackjack, Baccarat, Roulette e Sette e Mezzo con carte
 * siciliane. Tutto il caso di gioco è deciso dal server (carte, esiti,
 * vincite); qui si disegna il tavolo 3D, si animano carte, fiches e pallina,
 * e si mandano le scelte del giocatore (carta, stai, raddoppia, dividi,
 * puntate).
 */

import { Container, Graphics, Rectangle } from 'pixi.js';

import { STAGE, money } from './config.js';
import { CASINO_BOX as BOX, layout } from './layout.js';
import { Button, ChipButton, makeText } from './ui.js';
import { audio } from './audio.js';
import { api } from './api.js';
import { bridge } from './bridge.js';
import { Casino3D, rouletteSpot, baccaratSpot, feltWorld } from './casino3d.js';
import {
  buildSlipHtml, baccaratLabel, baccaratOdds, rouletteLabel, rouletteMarket, rouletteOdds,
} from './betslip.js';
import { openModal, closeModal } from './paytable.js';

const C = {
  bg: 0x0a0710,
  panel: 0x15101d,
  panelAlt: 0x1f1729,
  line: 0x33283f,
  text: 0xf7f0e4,
  dim: 0x9d8fa8,
  dimSoft: 0x6c6178,
  gold: 0xe8b84b,
  goldDeep: 0x3a2a10,
  accent: 0x2fbf71,
  accentDeep: 0x143d27,
  red: 0xff6b6b,
  redDeep: 0x3a1418,
  win: 0xffe08a,
};

const TITLES = {
  blackjack: 'BLACKJACK',
  baccarat: 'BACCARAT',
  roulette: 'ROULETTE',
  setteemezzo: 'SETTE E MEZZO',
};

const SUBS = {
  blackjack: 'TAVOLO 3D · 6 MAZZI',
  baccarat: 'TAVOLO 3D · PUNTO BANCO',
  roulette: 'TAVOLO 3D · UN SOLO ZERO',
  setteemezzo: 'TAVOLO 3D · CARTE SICILIANE',
};

const FOOTERS = {
  blackjack: 'BLACKJACK PAGA 3 A 2 · IL BANCO STA SU TUTTE LE 17 · PAREGGIO RESTITUITO',
  baccarat: 'PUNTO 1:1 · BANCO 19:20 (COMMISSIONE 5%) · PAREGGIO 8:1',
  roulette: 'ROULETTE EUROPEA · 37 CASELLE · LA PARTAGE: CON LO 0 RIMBORSO 50% · PIENO 35:1 · CAVALLO 17:1',
  setteemezzo: '7 E MEZZO REALE (2 CARTE) PAGA 2:1 · IL BANCO STA DA 6 IN SU · PARITÀ AL BANCO',
};

const CHIP_VALUES = [50, 100, 200, 500, 1000, 2000, 5000];
const CHIP_COLORS = {
  50: 0x8b5a2b,
  100: 0x2f6fd0,
  200: 0xc0392b,
  500: 0x1f8a4d,
  1000: 0x2a2624,
  2000: 0x7a2fa0,
  5000: 0xd4a017,
};

const chipColor = (cents) => {
  let pick = CHIP_COLORS[50];
  let best = 50;
  for (const v of CHIP_VALUES) {
    if (cents >= v && v >= best) { best = v; pick = CHIP_COLORS[v]; }
  }
  return pick;
};

// importo in euro, senza simboli della fiche
const chipLabel = (cents) => (cents % 100 === 0
  ? `${cents / 100} €`
  : `${(cents / 100).toFixed(2).replace('.', ',')} €`);

const half = (v) => {
  const n = Math.round(v * 2) / 2;
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
};

// importo con segno: +1,50 € / −1,50 €
const signed = (cents) => (cents > 0 ? `+${money(cents)}` : `−${money(-cents)}`);

const numColor = (n) => (n === 0 ? 'green' : [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].includes(n) ? 'red' : 'black');

const TONES = {
  primary: { fill: 0x1b6b40, stroke: 0x63e39a, color: 0xf4fff8 },
  gold: { fill: 0x4a3410, stroke: C.gold, color: 0xffe9b0 },
  ghost: { fill: 0x241b32, stroke: 0x51416a, color: C.text },
  danger: { fill: C.redDeep, stroke: C.red, color: 0xffdada },
  dark: { fill: 0x1a1424, stroke: 0x302840, color: C.dimSoft },
};

export class CasinoGame {
  constructor(app, session, { onExit } = {}) {
    this.app = app;
    this.onExit = onExit;
    this.sessionId = session.sessionId;
    this.cfg = session.game ?? {};
    this.game = this.cfg.id ?? session.gameId ?? 'blackjack';
    this.balance = session.balanceCents ?? 0;
    this.betOptions = (this.cfg.betOptions ?? CHIP_VALUES).filter((v) => CHIP_COLORS[v] !== undefined || true);
    this.bet = this.cfg.defaultBet ?? 200;
    this.minBet = this.cfg.minBetCents ?? 50;
    this.maxTotal = this.cfg.maxTotalCents ?? 5000;
    this.maxSpot = this.cfg.maxBetCents ?? 5000;
    const cardsInit = this.game === 'blackjack' || this.game === 'setteemezzo';
    // Tavoli a carte: fino a 3 caselle di puntata sul panno (sinistra, centro, destra).
    this.spotPx = [274, 512, 750];
    this.spotPy = 560;
    this.activeSpot = 1;
    this.spots = cardsInit ? [0, this.bet, 0] : [0, 0, 0];
    this.spotStacks = cardsInit ? [[], [this.bet], []] : [[], [], []];
    this.chipStack = cardsInit ? this.spotStacks[1] : [];
    this.roundSlots = [];

    this.time = 0;
    this.gen = 0;
    this.round = null;
    this.phase = 'setup';
    this.revealed = true;
    this.revealAt = 0;
    this._baccaratRevealed = false;
    this.busy = false;
    this.dead = false;

    /** Puntate locali prima della distribuzione. */
    this.placed = { player: 0, banker: 0, tie: 0 };
    this.bets = [];
    this.lastBets = [];
    this.lastPlaced = { player: 0, banker: 0, tie: 0 };
    /** Ultima puntata dei tavoli a carte (per RIPETI dopo un azzeramento). */
    this.lastCardSpots = null;
    /** Ordine delle fiches piazzate: serve per ANNULLA ULTIMA. */
    this.placeLog = [];
    this.history = [];
    this.rTab = 'p0';
    this.#restoreLast();

    this.warnText = '';
    this.warnUntil = 0;
    this.chipsY = 990;

    bridge.balance(this.balance);
  }

  async init() {
    this.#buildShell();
    this.#mount3D();
    this.#buildHud();
    this.#bind3dInput();
    this.#setupRotateHint();

    this._tick = (ticker) => {
      const dt = Math.min(80, ticker.deltaMS) / 1000;
      this.time += dt;
      this.c3d?.update(dt);
      this.c3d?.render();
      if (!this.revealed && this.revealAt && this.time >= this.revealAt) this.#onReveal();
    };
    this.app.ticker.add(this._tick);

    await this.#fetchState();
  }

  destroy() {
    this.dead = true;
    if (this._tick) this.app.ticker.remove(this._tick);
    if (this._rotateCleanup) this._rotateCleanup();
    window.removeEventListener('resize', this._place3d);
    if (this._slipResize) window.removeEventListener('resize', this._slipResize);
    if (this.slipEl) {
      if (this._slipClick) this.slipEl.removeEventListener('click', this._slipClick);
      this.slipEl.remove();
      this.slipEl = null;
    }
    if (this._hudDown && this.app?.canvas) {
      this.app.canvas.removeEventListener('pointerdown', this._hudDown);
      this.app.canvas.removeEventListener('pointermove', this._hudMove);
    }
    clearInterval(this._placeTimer);
    this.c3d?.destroy();
    this.c3d = null;
    this.app.stage.removeChildren().forEach((c) => {
      try { c.destroy({ children: true }); } catch { /* già distrutto */ }
    });
  }

  async #fetchState() {
    try {
      const s = await api.casinoState(this.game, this.sessionId);
      if (this.dead) return;
      this.#setBalance(s.balanceCents);
      if (s.round) {
        this.gen += 1;
        this.#adopt(s.round);
      } else {
        this.round = null;
        this.phase = 'setup';
        this.revealed = true;
        this.#render();
      }
    } catch (err) {
      this.#warn(err?.message ?? 'Connessione persa');
    }
  }

  /* ── shell: barra alta, saldo, bottone indietro ──────────────────────── */

  #buildShell() {
    const wide = layout.wide;
    const px = wide ? layout.panelX + layout.panelW / 2 : STAGE.w / 2;
    const bg = new Graphics();
    if (wide) {
      // Desktop: tutta l'interfaccia è disegnata dentro la scena 3D.
    } else {
      bg.rect(0, 0, STAGE.w, BOX.view.y).fill({ color: C.bg });
      bg.rect(0, BOX.view.y + BOX.view.h, STAGE.w, STAGE.h - BOX.view.y - BOX.view.h).fill({ color: C.bg });
      // barra alta: velluto scuro con filo d'oro
      bg.rect(0, 0, STAGE.w, 84).fill({ color: 0x130e1e });
      bg.rect(0, 0, STAGE.w, 30).fill({ color: 0xffffff, alpha: 0.025 });
      bg.rect(0, 82, STAGE.w, 2).fill({ color: C.gold, alpha: 0.5 });
      bg.rect(0, 84, STAGE.w, 1).fill({ color: 0x000000, alpha: 0.5 });
    }
    this.app.stage.addChild(bg);

    // Elementi grafici del pannello ridisegnati a ogni render (tray delle fiches).
    this.panelDecor = new Graphics();
    this.app.stage.addChild(this.panelDecor);

    this.backButton = new Button({
      width: BOX.back.s, height: BOX.back.s, radius: 16, label: '‹', fontSize: 30,
      fill: 0x20182e, stroke: 0x4a3a5e, textColor: C.text, bevel: true,
      onPress: () => { audio.play('click'); this.onExit?.(); },
    });
    this.backButton.position.set(BOX.back.x, BOX.back.y);
    this.backButton.visible = !wide;
    this.app.stage.addChild(this.backButton);

    const brand = makeText(TITLES[this.game] ?? 'CASINÒ', { size: 26, fill: 0xffe4a6, weight: '800', letterSpacing: 1.8, shadow: false });
    brand.anchor.set(0, 0.5);
    brand.position.set(82, 34);
    brand.visible = !wide;
    this.app.stage.addChild(brand);

    const sub = makeText(SUBS[this.game] ?? 'TAVOLO 3D', { size: 10, fill: C.dim, weight: '700', letterSpacing: 2.2, shadow: false });
    sub.anchor.set(0, 0.5);
    sub.position.set(84, 56);
    sub.visible = !wide;
    this.app.stage.addChild(sub);

    const pill = new Graphics();
    if (!wide) {
      pill.roundRect(BOX.balance.x, BOX.balance.y, BOX.balance.w, BOX.balance.h, 16)
        .fill({ color: 0x1e162b }).stroke({ width: 1.5, color: 0x8a6a2c, alpha: 0.9 });
      pill.roundRect(BOX.balance.x + 2, BOX.balance.y + 2, BOX.balance.w - 4, 22, 13)
        .fill({ color: 0xffffff, alpha: 0.05 });
    }
    this.app.stage.addChild(pill);

    const lbl = makeText('SALDO', { size: 10, fill: C.dim, weight: '800', letterSpacing: 1.6, shadow: false });
    lbl.anchor.set(1, 0.5);
    lbl.position.set(BOX.balance.x + BOX.balance.w - 16, 33);
    lbl.visible = !wide;
    this.app.stage.addChild(lbl);

    this.balanceText = makeText(money(this.balance), { size: 22, fill: C.gold, weight: '800', shadow: false });
    this.balanceText.anchor.set(1, 0.5);
    this.balanceText.position.set(BOX.balance.x + BOX.balance.w - 16, 56);
    this.balanceText.visible = !wide;
    this.app.stage.addChild(this.balanceText);

    this.muteButton = new Button({
      width: BOX.mute.s, height: BOX.mute.s, radius: 16, label: '♪', fontSize: 22,
      fill: 0x20182e, stroke: 0x4a3a5e, textColor: C.text, bevel: true,
      onPress: () => {
        const muted = audio.toggleMute();
        this.muteButton.setLabel(muted ? '✕' : '♪');
      },
    });
    this.muteButton.position.set(BOX.mute.x, BOX.mute.y);
    this.muteButton.visible = !wide;
    this.app.stage.addChild(this.muteButton);

    this.helpButton = new Button({
      width: BOX.help.s, height: BOX.help.s, radius: 16, label: '?', fontSize: 22,
      fill: 0x20182e, stroke: 0x4a3a5e, textColor: C.text, bevel: true,
      onPress: () => { audio.play('click'); this.#openHelp(); },
    });
    this.helpButton.position.set(BOX.help.x, BOX.help.y);
    this.helpButton.visible = !wide;
    this.app.stage.addChild(this.helpButton);

    if (!wide) {
      // bordo del riquadro 3D
      const frame = new Graphics();
      frame.rect(0, BOX.view.y, STAGE.w, 2).fill({ color: 0x251b33 });
      frame.rect(0, BOX.view.y + BOX.view.h - 2, STAGE.w, 2).fill({ color: 0x251b33 });
      this.app.stage.addChild(frame);

      // pannello dei comandi: una fascia in rilievo sotto il tavolo
      const deck = new Graphics();
      deck.roundRect(10, 848, 700, 500, 26).fill({ color: 0x130e1d })
        .stroke({ width: 1.5, color: 0x8a6a2c, alpha: 0.55 });
      deck.roundRect(14, 852, 692, 60, 22).fill({ color: 0xffffff, alpha: 0.03 });
      deck.roundRect(28, 856, 664, 2, 1).fill({ color: C.gold, alpha: 0.28 });
      this.app.stage.addChild(deck);
    }

    // banner del risultato, sopra il tavolo 3D
    this.banner = new Container();
    this.bannerBg = new Graphics();
    this.banner.addChild(this.bannerBg);
    this.bannerText = makeText('', { size: 26, fill: C.text, weight: '800', shadow: false });
    this.bannerText.anchor.set(0.5);
    this.bannerText.position.set(0, 38);
    this.banner.addChild(this.bannerText);
    this.banner.position.set(wide ? layout.panelX / 2 : STAGE.w / 2, BOX.banner.y);
    this.banner.visible = false;
    this.app.stage.addChild(this.banner);

    const footer = makeText(FOOTERS[this.game] ?? '', { size: 10, fill: C.dimSoft, weight: '700', letterSpacing: 1.2, shadow: false });
    footer.anchor.set(0.5);
    footer.position.set(STAGE.w / 2, BOX.footer);
    footer.visible = !wide;
    this.app.stage.addChild(footer);
  }

  /* ── tavolo 3D ───────────────────────────────────────────────────────── */

  #mount3D() {
    const host = document.getElementById('stage') ?? document.body;
    try {
      this.c3d = new Casino3D({ width: BOX.view.w, height: BOX.view.h, view: BOX.view, game: this.game });
    } catch (err) {
      console.warn('[casino] tavolo 3D non disponibile', err);
      this.c3d = null;
      return;
    }

    host.appendChild(this.c3d.canvas);
    this.app.canvas.style.position = 'relative';
    this.app.canvas.style.zIndex = '3';

    this._place3d = () => {
      const r = this.app.canvas.getBoundingClientRect();
      if (!r.width) return;
      this.#placeSlip();
      const key = `${Math.round(r.left)}|${Math.round(r.top)}|${Math.round(r.width)}|${Math.round(r.height)}`;
      if (key === this._placeKey) return;
      this._placeKey = key;
      this.c3d?.place(r);
    };
    this._place3d();
    requestAnimationFrame(() => this._place3d());
    setTimeout(() => this._place3d(), 120);
    setTimeout(() => this._place3d(), 500);
    window.addEventListener('resize', this._place3d);
    this._placeTimer = setInterval(() => this._place3d(), 400);
  }

  /* ── HUD ─────────────────────────────────────────────────────────────── */

  #buildHud() {
    const wide = layout.wide;
    const px = wide ? layout.panelX + layout.panelW / 2 : STAGE.w / 2;
    this.infoText = makeText('', { size: 24, fill: C.text, weight: '800', shadow: false });
    this.infoText.anchor.set(0.5);
    this.infoText.position.set(px, BOX.info);
    this.app.stage.addChild(this.infoText);

    this.detailText = makeText('', { size: 15, fill: C.dim, weight: '700', shadow: false });
    this.detailText.anchor.set(0.5);
    this.detailText.position.set(px, BOX.detail);
    if (wide) {
      this.detailText.style.wordWrap = true;
      this.detailText.style.wordWrapWidth = layout.panelW - 40;
      this.detailText.style.align = 'center';
    }
    this.app.stage.addChild(this.detailText);

    this.controls = new Container();
    this.app.stage.addChild(this.controls);

    this.chipsRow = new Container();
    this.app.stage.addChild(this.chipsRow);

    // cronologia degli esiti (numeri alla roulette, esiti agli altri tavoli)
    this.historyRow = new Container();
    if (wide) {
      // Desktop: tavolo a schermo intero, comandi e schedina in HTML sopra la grafica.
      this.infoText.visible = false;
      this.detailText.visible = false;
      this.controls.visible = false;
      this.chipsRow.visible = false;
      this.historyRow.visible = false;
    } else {
      this.historyRow.position.set(STAGE.w / 2, 1312);
      // In verticale la roulette usa il panno grande a pagine: niente posto
      // per la striscia dello storico (resta nella schedina su desktop).
      if (this.game === 'roulette') this.historyRow.visible = false;
    }
    this.app.stage.addChild(this.historyRow);

    this.chipsY = {
      blackjack: 918, setteemezzo: 918, baccarat: 1088, roulette: 1200,
    }[this.game] ?? 978;

    const cardsTable = this.game === 'blackjack' || this.game === 'setteemezzo';
    const n = this.betOptions.length;
    const gap = 6;
    // Fiches circolari a sinistra, riquadro puntata a destra.
    const infoW = 196;
    const chipsW = 688 - infoW - 14;
    const chipW = Math.max(40, Math.min(56, Math.floor((chipsW - gap * Math.max(0, n - 1)) / Math.max(1, n))));
    const rowW = n * chipW + Math.max(0, n - 1) * gap;
    const rowX = 16 + Math.max(0, Math.floor((chipsW - rowW) / 2));
    this.chipBtns = this.betOptions.map((value, i) => {
      const btn = new ChipButton({
        width: chipW,
        height: 66,
        value,
        label: chipLabel(value).replace(' €', ''),
        color: CHIP_COLORS[value] ?? C.gold,
        selected: cardsTable ? this.#activeStack().includes(value) : value === this.bet,
        onPress: () => {
          if (this.busy) return;
          if (cardsTable) { this.#addCardChip(value); return; }
          audio.play('click');
          this.bet = value;
          this.#render();
        },
      });
      btn.position.set(rowX + i * (chipW + gap), this.chipsY);
      this.chipsRow.addChild(btn);
      return { value, btn };
    });

    // Riquadro a destra delle fiches: totale accumulato / fiche scelta.
    const infoX = 16 + chipsW + 14;
    this.chipsInfoBg = new Graphics();
    this.chipsRow.addChild(this.chipsInfoBg);
    this.chipsInfoTitle = makeText('', { size: 10, fill: C.dim, weight: '800', letterSpacing: 1.2, shadow: false });
    this.chipsInfoTitle.anchor.set(0, 0.5);
    this.chipsInfoTitle.position.set(infoX + 14, this.chipsY + 18);
    this.chipsRow.addChild(this.chipsInfoTitle);
    this.chipsInfoValue = makeText('', { size: 20, fill: 0xffe9b0, weight: '800', shadow: false });
    this.chipsInfoValue.anchor.set(0, 0.5);
    this.chipsInfoValue.position.set(infoX + 14, this.chipsY + 44);
    this.chipsRow.addChild(this.chipsInfoValue);

    this.clearChipBtn = new Button({
      width: 66, height: 26, radius: 9, label: 'AZZERA', fontSize: 9, weight: '800',
      fill: 0x2a2038, stroke: 0x51416a, textColor: C.dim, bevel: false,
      onPress: () => {
        if (this.busy) return;
        this.#clearCardSpots();
        audio.play('click');
        this.c3d?.syncChips(this.#setupChipSpecs());
        this.#render();
      },
    });
    this.clearChipBtn.position.set(infoX + infoW - 76, this.chipsY + 8);
    this.clearChipBtn.visible = cardsTable;
    this.chipsRow.addChild(this.clearChipBtn);

  }

  /** Cornice del vassoio fiches e del pannello comandi (solo layout largo). */
  #drawPanelDecor() {
    if (!this.panelDecor) return;
    this.panelDecor.clear();
  }

  #chipTotal() {
    return this.chipStack.reduce((s, v) => s + v, 0);
  }

  #activeStack() {
    return this.spotStacks[this.activeSpot] ?? [];
  }

  #cardTotal() {
    return this.spots.reduce((s, v) => s + v, 0);
  }

  #spotWorld(i) {
    return feltWorld(this.spotPx[i] ?? 512, this.spotPy);
  }

  /** Controlla se le caselle del tavolo a carte formano una puntata valida. */
  #cardReady() {
    const used = this.spots.filter((v) => v > 0);
    if (!used.length) return { ok: false, reason: 'empty', total: 0, count: 0 };
    if (used.some((v) => v < this.minBet)) return { ok: false, reason: 'min', total: this.#cardTotal(), count: used.length };
    const total = this.#cardTotal();
    if (total > this.maxTotal) return { ok: false, reason: 'max', total, count: used.length };
    if (total > this.balance) return { ok: false, reason: 'funds', total, count: used.length };
    return { ok: true, reason: '', total, count: used.length };
  }

  #setActiveSpot(i) {
    if (this.busy || this.round) return;
    if (i < 0 || i > 2) return;
    this.activeSpot = i;
    this.chipStack = this.spotStacks[i];
    audio.play('click');
    this.#render();
  }

  #addCardChip(value) {
    if (this.busy || this.round) return;
    const total = this.#cardTotal();
    if (this.spots[this.activeSpot] + value > this.maxSpot) {
      this.#warn(`Massimo ${money(this.maxSpot)} per casella`);
      audio.play('stop');
      return;
    }
    if (total + value > this.maxTotal) {
      this.#warn(`Puntata totale massima ${money(this.maxTotal)}`);
      audio.play('stop');
      return;
    }
    if (total + value > this.balance) {
      this.#warn('Saldo insufficiente');
      audio.play('stop');
      return;
    }
    this.spotStacks[this.activeSpot].push(value);
    this.spots[this.activeSpot] += value;
    this.placeLog.push({ kind: 'cards', spot: this.activeSpot, value });
    this.chipStack = this.spotStacks[this.activeSpot];
    audio.play('coin');
    this.c3d?.syncChips(this.#setupChipSpecs());
    this.#render();
  }

  #clearCardSpots() {
    this.spots = [0, 0, 0];
    this.spotStacks = [[], [], []];
    this.chipStack = this.spotStacks[this.activeSpot];
    this.placeLog = [];
  }

  #paintChips() {
    const cardsTable = this.game === 'blackjack' || this.game === 'setteemezzo';
    for (const { value, btn } of this.chipBtns) {
      const on = cardsTable ? this.#activeStack().includes(value) : value === this.bet;
      btn.setSelected(on);
    }
    if (!this.chipsInfoBg) return;
    const infoX = 16 + (688 - 196 - 14) + 14;
    this.chipsInfoBg.clear()
      .roundRect(infoX, this.chipsY - 2, 196, 70, 16)
      .fill({ color: 0x1e162b, alpha: 0.95 })
      .stroke({ width: 1.5, color: 0x6e5530, alpha: 0.65 });
    this.chipsInfoBg.roundRect(infoX + 4, this.chipsY + 2, 188, 22, 12)
      .fill({ color: 0xffffff, alpha: 0.04 });
    if (cardsTable) {
      this.chipsInfoTitle.text = this.#cardTotal() > 0 ? 'PUNTATA TOTALE' : 'NESSUNA FICHE';
      this.chipsInfoValue.text = money(this.#cardTotal());
      this.clearChipBtn.visible = true;
      this.clearChipBtn.setEnabled(this.#cardTotal() > 0 && !this.busy);
    } else {
      this.chipsInfoTitle.text = 'FICHE SELEZIONATA';
      this.chipsInfoValue.text = money(this.bet);
      this.clearChipBtn.visible = false;
    }
  }

  #mkBtn({ x, y, w, h, label, sub = '', fontSize = 20, tone = 'ghost', enabled = true, onPress }) {
    const t = TONES[tone] ?? TONES.ghost;
    const b = new Button({
      width: w, height: h, radius: 16, label, sub, fontSize, weight: '800', subColor: C.dim, bevel: true,
      fill: t.fill, stroke: t.stroke, textColor: t.color,
      onPress: () => {
        if (this.busy) return;
        audio.play('click');
        onPress();
      },
    });
    b.position.set(x, y);
    b.setEnabled(enabled !== false && !this.busy);
    this.controls.addChild(b);
    return b;
  }

  #addAmt(btn, w, h, cents) {
    if (!cents) return;
    const amt = makeText(money(cents), { size: 11, fill: C.win, weight: '800', shadow: false });
    amt.anchor.set(0.5);
    amt.position.set(w / 2, h - 10);
    btn.addChild(amt);
  }

  #warn(text) {
    this.warnText = text;
    this.warnUntil = this.time + 2.8;
    this.#render();
    setTimeout(() => {
      if (this.dead) return;
      if (this.time >= this.warnUntil - 0.1) this.#render();
    }, 2900);
  }

  #setBalance(v) {
    if (v === null || v === undefined) return;
    this.balance = v;
    if (this.balanceText) this.balanceText.text = money(v);
    bridge.balance(v);
  }

  /* ── telefono in verticale: invito a ruotare (una volta per sessione) ── */

  #setupRotateHint() {
    if (layout.wide || typeof document === 'undefined') return;
    let dismissed = false;
    try { dismissed = sessionStorage.getItem('casino.rotate.dismissed') === '1'; } catch { /* ignora */ }
    if (dismissed) return;
    const el = document.createElement('div');
    el.id = 'casino-rotate';
    el.innerHTML = `
      <div class="cr-card">
        <div class="cr-icon" aria-hidden="true">▭</div>
        <h3>Ruota il telefono</h3>
        <p>Il tavolo 3D si vede meglio in orizzontale: più spazio per carte, fiches e puntate.</p>
        <button type="button" id="casino-rotate-ok">Continua in verticale</button>
      </div>`;
    document.body.appendChild(el);
    this._rotateEl = el;

    const isPortraitPhone = () => window.innerWidth <= 900 && window.innerHeight > window.innerWidth;
    const sync = () => {
      // Con il layout largo (desktop o telefono ruotato) l'avviso non serve.
      el.classList.toggle('show', !layout.wide && isPortraitPhone());
    };
    const onResize = () => sync();
    const onOk = () => {
      try { sessionStorage.setItem('casino.rotate.dismissed', '1'); } catch { /* ignora */ }
      el.classList.remove('show');
    };
    el.querySelector('#casino-rotate-ok')?.addEventListener('click', onOk);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    sync();
    this._rotateCleanup = () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      el.remove();
      this._rotateEl = null;
    };
  }

  /* ── guida del tavolo: regole, limiti e gioco responsabile ───────────── */

  #openHelp() {
    const cfg = this.cfg ?? {};
    const rules = Array.isArray(cfg.rules) ? cfg.rules : [];
    const opts = this.betOptions ?? [];
    const html = `
      <div class="pt">
        <h2>${TITLES[this.game] ?? 'Casinò'}</h2>
        <p class="lead">${cfg.tagline ?? SUBS[this.game] ?? 'Tavolo 3D'}</p>
        <h3>Come si gioca</h3>
        <ul class="rules">${rules.map((r) => `<li>${r}</li>`).join('')}</ul>
        <h3>Limiti del tavolo</h3>
        <p class="note">Puntata minima ${money(this.minBet)} · massima ${money(this.maxTotal)} per mano.</p>
        <p class="note">Gettoni disponibili: ${opts.map((v) => money(v)).join(' · ')}.</p>
        <h3>Gioco responsabile</h3>
        <p class="note">Gioco dimostrativo: nessun denaro reale. Ogni esito è deciso dal server con generatore verificabile (HMAC-SHA256). Il ritorno a lungo termine dipende dalle puntate scelte: gioca con moderazione.</p>
        <div class="actions">
          <button class="ghost" id="casino-help-topup">Ricarica crediti</button>
          <button class="ghost" id="casino-help-close">Chiudi</button>
        </div>
      </div>`;
    openModal(html);
    document.getElementById('casino-help-close')?.addEventListener('click', closeModal);
    document.getElementById('casino-help-topup')?.addEventListener('click', async () => {
      await this.#topUp();
      closeModal();
    });
  }

  /* ── azioni verso il server ──────────────────────────────────────────── */

  #rouletteTotal() {
    return this.#rouletteTotalOf(this.bets);
  }

  #rouletteTotalOf(bets) {
    return bets.reduce((s, b) => s + b.stakeCents, 0);
  }

  #repeatRoulette() {
    this.#repeatLast();
  }

  /** Ultima puntata salvata (per il pulsante RIPETI). */
  #savedLastTotal() {
    if (this.game === 'blackjack' || this.game === 'setteemezzo') {
      return (this.lastCardSpots?.spots ?? []).reduce((s, v) => s + v, 0);
    }
    if (this.game === 'baccarat') return this.#baccaratTotalOf(this.lastPlaced);
    return this.#rouletteTotalOf(this.lastBets);
  }

  #hasUndo() {
    if (this.game === 'blackjack' || this.game === 'setteemezzo') return this.spots.some((v) => v > 0);
    if (this.game === 'baccarat') return this.#baccaratTotal() > 0;
    return this.bets.length > 0;
  }

  /** Toglie l'ultima fiche piazzata. */
  #undoLast() {
    if (this.busy || this.round) return;
    if (this.game === 'blackjack' || this.game === 'setteemezzo') {
      let s = this.activeSpot;
      if (!this.spotStacks[s]?.length) s = this.spotStacks.findIndex((st) => st.length > 0);
      if (s < 0) return;
      const value = this.spotStacks[s].pop();
      if (value === undefined) return;
      this.spots[s] = Math.max(0, this.spots[s] - value);
      this.activeSpot = s;
      this.chipStack = this.spotStacks[s];
      this.placeLog = this.placeLog.filter((e) => e.kind === 'cards');
      if (this.placeLog.length) this.placeLog.pop();
    } else if (this.game === 'baccarat') {
      const last = this.placeLog[this.placeLog.length - 1];
      if (last?.kind === 'baccarat') {
        this.placeLog.pop();
        this.placed[last.on] = Math.max(0, this.placed[last.on] - last.value);
      } else {
        const on = ['tie', 'banker', 'player'].find((k) => this.placed[k] > 0);
        if (!on) return;
        this.placed[on] -= Math.min(this.placed[on], this.bet);
      }
    } else {
      const last = this.placeLog[this.placeLog.length - 1];
      if (last?.kind === 'roulette') {
        this.placeLog.pop();
        const b = this.bets.find((x) => x.type === last.type && String(x.key) === String(last.key));
        if (b) {
          b.stakeCents -= last.value;
          if (b.stakeCents <= 0) this.bets = this.bets.filter((x) => x !== b);
        }
      } else if (this.bets.length) {
        this.bets.pop();
      }
    }
    audio.play('click');
    this.c3d?.syncChips(this.#setupChipSpecs());
    this.#render();
  }

  /** Rimette le stesse fiches dell'ultima puntata (senza avviare il gioco). */
  #repeatLast() {
    if (this.busy) return;
    const total = this.#savedLastTotal();
    if (!total) return;
    if (total > this.balance) {
      this.#warn('Saldo insufficiente per ripetere la puntata');
      audio.play('stop');
      return;
    }
    if (this.round) this.#reset();
    if (this.game === 'blackjack' || this.game === 'setteemezzo') {
      if (!this.lastCardSpots) return;
      this.spots = [...this.lastCardSpots.spots];
      this.spotStacks = this.lastCardSpots.stacks.map((s) => [...s]);
      this.activeSpot = Math.max(0, this.spots.findIndex((v) => v > 0));
      this.chipStack = this.spotStacks[this.activeSpot];
      this.placeLog = [];
    } else if (this.game === 'baccarat') {
      this.placed = { ...this.lastPlaced };
      this.placeLog = ['player', 'banker', 'tie']
        .filter((k) => this.placed[k] > 0)
        .map((k) => ({ kind: 'baccarat', on: k, value: this.placed[k] }));
    } else {
      this.bets = this.lastBets.map((b) => ({ ...b }));
      this.placeLog = this.bets.map((b) => ({ kind: 'roulette', type: b.type, key: b.key, value: b.stakeCents }));
    }
    audio.play('coin');
    this.c3d?.syncChips(this.#setupChipSpecs());
    this.#render();
  }

  /** Salva l'ultima puntata del tavolo, così resta anche dopo un refresh. */
  #rememberLast() {
    const data = {};
    if (this.game === 'blackjack' || this.game === 'setteemezzo') {
      data.cardSpots = { spots: [...this.spots], stacks: this.spotStacks.map((s) => [...s]) };
      this.lastCardSpots = { spots: [...this.spots], stacks: this.spotStacks.map((s) => [...s]) };
    } else if (this.game === 'baccarat') {
      data.placed = { ...this.placed };
    } else {
      data.bets = this.bets.map((b) => ({ ...b }));
    }
    try { localStorage.setItem(`casino.last.${this.game}`, JSON.stringify(data)); } catch { /* modalità privata */ }
  }

  #restoreLast() {
    try {
      const raw = localStorage.getItem(`casino.last.${this.game}`);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (this.game === 'roulette' && Array.isArray(data.bets)) {
        this.lastBets = data.bets.filter((b) => b && typeof b.type === 'string' && Number(b.stakeCents) > 0);
      } else if (this.game === 'baccarat' && data.placed) {
        this.lastPlaced = {
          player: Math.max(0, Number(data.placed.player) || 0),
          banker: Math.max(0, Number(data.placed.banker) || 0),
          tie: Math.max(0, Number(data.placed.tie) || 0),
        };
      } else if (data.cardSpots && Array.isArray(data.cardSpots.spots) && Array.isArray(data.cardSpots.stacks)) {
        const spots = data.cardSpots.spots.slice(0, 3).map((v) => Math.max(0, Number(v) || 0));
        while (spots.length < 3) spots.push(0);
        const total = spots.reduce((s, v) => s + v, 0);
        if (total > 0 && total <= this.maxTotal) {
          const stacks = spots.map((v, i) => (Array.isArray(data.cardSpots.stacks[i])
            ? data.cardSpots.stacks[i].map((x) => Number(x) || 0).filter((x) => x > 0)
            : (v > 0 ? [v] : [])));
          this.lastCardSpots = { spots, stacks };
          if (total <= this.balance) {
            this.spots = [...spots];
            this.spotStacks = stacks.map((s) => [...s]);
            this.activeSpot = Math.max(0, spots.findIndex((v) => v > 0));
            this.chipStack = this.spotStacks[this.activeSpot];
          }
        }
      }
    } catch { /* dato non valido: si riparte senza ultima puntata */ }
  }

  #baccaratTotal() {
    return this.placed.player + this.placed.banker + this.placed.tie;
  }

  #baccaratTotalOf(p) {
    return p.player + p.banker + p.tie;
  }

  #repeatBaccarat() {
    this.#repeatLast();
  }

  async #start(payload) {
    if (this.busy) return;
    if (this.game === 'blackjack' || this.game === 'setteemezzo') {
      const cr = this.#cardReady();
      if (!cr.ok) {
        if (cr.reason === 'min') this.#warn(`Scegli almeno una fiche da ${money(this.minBet)}`);
        else if (cr.reason === 'max') this.#warn(`Puntata totale massima ${money(this.maxTotal)}`);
        else if (cr.reason === 'funds') this.#warn('Saldo insufficiente: ricarica o scegli una fiche più bassa');
        else this.#warn(`Tocca una casella e aggiungi almeno ${money(this.minBet)}`);
        audio.play('stop');
        return;
      }
      this.roundSlots = this.spots.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0);
      payload = { spots: this.roundSlots.map((i) => this.spots[i]) };
    } else if (this.game === 'baccarat') {
      const total = this.#baccaratTotal();
      if (total < 1) return;
      if (total > this.balance) { this.#warn('Saldo insufficiente'); audio.play('stop'); return; }
      payload = {
        bets: ['player', 'banker', 'tie'].filter((k) => this.placed[k] > 0).map((k) => ({ on: k, stakeCents: this.placed[k] })),
      };
      this.lastPlaced = { ...this.placed };
    } else if (this.game === 'roulette') {
      if (!this.bets.length) return;
      const total = this.#rouletteTotal();
      if (total > this.balance) { this.#warn('Saldo insufficiente'); audio.play('stop'); return; }
      payload = { bets: this.bets.map((b) => ({ type: b.type, key: b.key, stakeCents: b.stakeCents })) };
      this.lastBets = this.bets.map((b) => ({ ...b }));
    }

    this.busy = true;
    this.#render();
    try {
      const res = await api.casinoStart(this.game, this.sessionId, payload);
      if (this.dead) return;
      this.gen += 1;
      this.#rememberLast();
      if (this.game === 'baccarat') this.placed = { player: 0, banker: 0, tie: 0 };
      this.#setBalance(res.balanceCents);
      this.#adopt(res.round);
      this._actGuardUntil = performance.now() + 180;
      audio.play('coin');
    } catch (err) {
      this.#error(err);
    } finally {
      this.busy = false;
      this.#render();
    }
  }

  async #act(action) {
    if (this.busy) return;
    // Evita che il click che ha avviato la mano colpisca per sbaglio il
    // pulsante d'azione comparso nello stesso punto (risposta server veloce).
    if (performance.now() < (this._actGuardUntil ?? 0)) return;
    const hand = this.round?.hands?.[this.round.activeHand];
    if (hand && (action === 'double' || action === 'split')) {
      if (action === 'double' && hand.betCents > this.balance) { this.#warn('Saldo insufficiente per raddoppiare'); return; }
      if (action === 'split' && hand.betCents > this.balance) { this.#warn('Saldo insufficiente per dividere'); return; }
    }

    this.busy = true;
    this.#render();
    try {
      const res = await api.casinoAction(this.game, this.sessionId, action);
      if (this.dead) return;
      this.#setBalance(res.balanceCents);
      this.#adopt(res.round);
    } catch (err) {
      this.#error(err);
    } finally {
      this.busy = false;
      this.#render();
    }
  }

  #error(err) {
    audio.play('stop');
    this.#warn(err?.message ?? 'Errore');
    if (err?.code === 'NO_ROUND' || err?.code === 'ROUND_ACTIVE') {
      this.#fetchState().catch(() => {});
    }
  }

  #reset() {
    if (this.busy) return;
    if (this.game === 'roulette') {
      this.c3d?.clearChips({ toDealer: true });
      this.bets = [];
    } else if (this.game === 'baccarat') {
      this.c3d?.clearChips({ toDealer: true });
      this.placed = { player: 0, banker: 0, tie: 0 };
    }
    this.round = null;
    this.phase = 'setup';
    this.revealed = true;
    this.revealAt = 0;
    this._baccaratRevealed = false;
    this.gen += 1;
    this.placeLog = [];
    this.roundSlots = [];
    this.c3d?.syncCards([], { sicilian: this.game === 'setteemezzo', exit: 'collect' });
    this.c3d?.syncChips(this.#setupChipSpecs());
    this.#render();
  }

  async #topUp() {
    if (this.busy) return;
    this.busy = true;
    try {
      const r = await api.topUp(this.sessionId);
      this.#setBalance(r.balanceCents);
      audio.play('coin');
    } catch (err) {
      this.#error(err);
    } finally {
      this.busy = false;
      this.#render();
    }
  }

  /* ── puntate locali ──────────────────────────────────────────────────── */

  #addZone(on) {
    if (this.busy || this.round) return;
    const total = this.#baccaratTotal();
    if (total + this.bet > this.balance) { this.#warn('Saldo insufficiente'); audio.play('stop'); return; }
    if (total + this.bet > this.maxTotal) { this.#warn(`Puntata totale massima ${money(this.maxTotal)}`); audio.play('stop'); return; }
    this.placed[on] += this.bet;
    this.placeLog.push({ kind: 'baccarat', on, value: this.bet });
    audio.play('coin');
    this.c3d?.syncChips(this.#setupChipSpecs());
    this.#render();
  }

  #addRouletteBet(type, key = '') {
    if (this.busy || this.round) return;
    const total = this.#rouletteTotal();
    if (total + this.bet > this.balance) { this.#warn('Saldo insufficiente'); audio.play('stop'); return; }
    if (total + this.bet > this.maxTotal) { this.#warn(`Puntata totale massima ${money(this.maxTotal)}`); audio.play('stop'); return; }
    const found = this.bets.find((b) => b.type === type && String(b.key) === String(key));
    if (found) found.stakeCents += this.bet;
    else this.bets.push({ type, key: String(key), stakeCents: this.bet });
    this.placeLog.push({ kind: 'roulette', type, key: String(key), value: this.bet });
    audio.play('coin');
    this.c3d?.syncChips(this.#setupChipSpecs());
    this.#render();
  }

  #rouletteStake(type, key = '') {
    return this.bets.find((b) => b.type === type && String(b.key) === String(key))?.stakeCents ?? 0;
  }

  #clearRoulette() {
    if (this.busy || !this.bets.length) return;
    this.c3d?.clearChips({ toDealer: true });
    this.bets = [];
    this.placeLog = [];
    this.#render();
  }

  /* ── scena: carte e fiches ───────────────────────────────────────────── */

  #setupChipSpecs() {
    const g = this.gen + 1; // il prossimo round userà queste stesse chiavi
    if (this.game === 'blackjack' || this.game === 'setteemezzo') {
      const specs = [];
      for (let s = 0; s < 3; s++) {
        const stack = this.spotStacks[s] ?? [];
        if (!stack.length) continue;
        const pos = this.#spotWorld(s);
        specs.push(...this.#stackSpecs(stack, pos, `${g}:spot:${s}`));
      }
      return specs;
    }
    if (this.game === 'baccarat') {
      return ['player', 'banker', 'tie']
        .filter((k) => this.placed[k] > 0)
        .map((k) => ({
          key: `${g}:bc:${k}`, pos: baccaratSpot(k), color: chipColor(this.placed[k]),
          label: chipLabel(this.placed[k]).replace(' €', ''),
        }));
    }
    if (this.game === 'roulette') {
      return this.bets.map((b) => ({
        key: `${g}:rc:${b.type}:${b.key}`, pos: rouletteSpot(b), color: chipColor(b.stakeCents),
        label: chipLabel(b.stakeCents).replace(' €', ''),
      }));
    }
    return [];
  }

  /** Fiches da mostrare per una casella: al massimo 6 in pila, le più basse
   *  si fondono in un'unica fiche con il totale, così la pila non sale troppo. */
  #stackSpecs(stack, pos, prefix, max = 6) {
    let chips = stack.map((v) => ({ value: v, label: chipLabel(v).replace(' €', ''), color: chipColor(v) }));
    if (chips.length > max) {
      const keep = chips.slice(-(max - 1));
      const rest = chips.slice(0, chips.length - (max - 1));
      const sum = rest.reduce((a, c) => a + c.value, 0);
      chips = [
        { value: sum, label: chipLabel(sum).replace(' €', ''), color: chipColor(sum) },
        ...keep,
      ];
    }
    return chips.map((c, k) => ({
      key: `${prefix}:${k}`,
      pos: { x: pos.x, y: 0.04 + k * 0.065, z: pos.z },
      color: c.color,
      label: c.label,
    }));
  }

  #syncChipSpecsFor(round) {
    const g = this.gen;
    if (round.game === 'blackjack' || round.game === 'setteemezzo') {
      const used = this.roundSlots.length ? this.roundSlots : [1];
      const counts = {};
      const specs = [];
      (round.hands ?? []).forEach((h, i) => {
        // La casella (slot) è già l'indice del posto sul panno: dopo un
        // refresh del browser il round non porta con sé roundSlots.
        const si = Number.isInteger(h.slot) && h.slot >= 0 && h.slot <= 2
          ? h.slot
          : (used[Math.min(i, used.length - 1)] ?? 1);
        const k = counts[si] ?? 0;
        counts[si] = k + 1;
        const stake = h.betCents ?? 0;
        if (!(stake > 0)) return;
        const pos = this.#spotWorld(si);
        specs.push({
          key: `${g}:rcard:${h.id ?? i}`,
          pos: { x: pos.x, y: 0.04 + k * 0.065, z: pos.z },
          color: chipColor(stake),
          label: chipLabel(stake).replace(' €', ''),
        });
      });
      return specs;
    }
    if (round.game === 'baccarat') {
      return round.bets
        .filter((b) => b.stakeCents > 0)
        .map((b) => ({
          key: `${g}:bc:${b.on}`, pos: baccaratSpot(b.on), color: chipColor(b.stakeCents),
          label: chipLabel(b.stakeCents).replace(' €', ''),
        }));
    }
    if (round.game === 'roulette') {
      return round.bets.map((b) => ({
        key: `${g}:rc:${b.type}:${b.key}`, pos: rouletteSpot(b), color: chipColor(b.stakeCents),
        label: chipLabel(b.stakeCents).replace(' €', ''),
      }));
    }
    return [];
  }

  #syncCardsFor(round, { hideBaccarat = false, baccaratReveal = false } = {}) {
    const g = this.gen;
    const specs = [];

    if (round.game === 'blackjack') {
      const dn = round.dealer.cards.length;
      round.dealer.cards.forEach((c, i) => {
        specs.push({
          key: `${g}:bj:d:${i}`, card: c, faceDown: !!c.hidden,
          pos: { x: (i - (dn - 1) / 2) * 0.8, y: 0.036, z: -0.62 }, flat: (i - (dn - 1) / 2) * 0.07,
        });
      });
      // Carte raggruppate per casella: ogni casella resta ferma al proprio
      // posto e, se viene divisa, solo le mani di quella casella si affiancano.
      const cardW = 0.7 * 1.38;
      const groups = new Map();
      round.hands.forEach((h, hi) => {
        const slot = h.slot ?? hi;
        if (!groups.has(slot)) groups.set(slot, []);
        groups.get(slot).push({ h, hi });
      });
      const anchors = [...groups.keys()].sort((a, b) => a - b).map((slot) => ({
        slot, x: this.#spotWorld(slot).x,
      }));
      anchors.forEach(({ slot, x }) => {
        const list = groups.get(slot) ?? [];
        const k = list.length;
        if (!k) return;
        // Spazio laterale disponibile senza invadere le altre caselle.
        const dist = anchors.filter((a) => a.slot !== slot).map((a) => Math.abs(a.x - x));
        const nearest = dist.length ? Math.min(...dist) : Infinity;
        const roomy = !Number.isFinite(nearest) || nearest > 2.2;

        if (k === 1) {
          // Mano singola: due carte aperte come sul tavolo vero.
          const s = 1;
          const cw = cardW * s;
          const len = list[0].h.cards.length;
          const gap = Math.max(0.11, Math.min(0.52, (1.42 - cw) / Math.max(1, len - 1)));
          const { h, hi } = list[0];
          h.cards.forEach((c, ci) => {
            specs.push({
              key: `${g}:bj:h:${h.id ?? hi}:${ci}`, card: c, faceDown: !!c.hidden, scale: s,
              pos: {
                x: x + (ci - (len - 1) / 2) * gap,
                y: 0.036 + ci * 0.0006,
                z: 0.92,
              },
              flat: ((ci * 7 + hi * 3) % 5 - 2) * 0.035,
            });
          });
          return;
        }

        // Mani divise (fino a 6): ogni mano è un pacchetto separato, disposto
        // in una griglia ordinata (max 3 per riga). Niente mani accavallate
        // o schiacciate anche dopo 4-5 divisioni.
        const cols = k <= 4 ? 2 : 3;
        const rows = Math.ceil(k / cols);
        const s = k <= 2 ? 0.72 : k <= 4 ? 0.62 : 0.52;
        const cw = cardW * s;
        const maxBlockW = roomy ? 2.6 : Math.max(1.45, Math.min(1.72, nearest - 0.16));
        const colStep = Math.min(maxBlockW / cols, cw + 0.2);
        const cardStep = Math.max(0.12, cw * 0.3);
        const rowStep = 0.66;
        list.forEach(({ h, hi }, idx) => {
          const row = Math.floor(idx / cols);
          const inRow = row === rows - 1 ? k - row * cols : cols;
          const col = idx - row * cols;
          const handX = x + (col - (inRow - 1) / 2) * colStep;
          // Riga 0 davanti (verso il giocatore), righe successive dietro.
          const handZ = 1.06 - row * rowStep;
          const len = h.cards.length;
          h.cards.forEach((c, ci) => {
            specs.push({
              key: `${g}:bj:h:${h.id ?? hi}:${ci}`, card: c, faceDown: !!c.hidden,
              scale: s,
              pos: {
                x: handX + (ci - (len - 1) / 2) * cardStep,
                y: 0.036 + row * 0.018 + idx * 0.001 + ci * 0.0004,
                z: handZ + row * 0.02,
              },
              flat: (ci - (len - 1) / 2) * 0.018,
            });
          });
        });
      });
      const res = this.c3d?.syncCards(specs, { sicilian: false, step: 0.12, startDelay: 0.05 }) ?? { added: 0, total: 0 };
      this.#dealTicks(res, 0.12, 0.05);
      return res;
    }

    if (round.game === 'baccarat') {
      const base = { player: { x: -1.86, z: -0.06 }, banker: { x: 1.86, z: -0.06 } };
      // Ordine di distribuzione reale: Punto, Banco, Punto, Banco, poi le terze carte.
      const pc = round.player.cards;
      const bc = round.banker.cards;
      const maxLen = Math.max(pc.length, bc.length);
      for (let i = 0; i < maxLen; i++) {
        for (const side of ['player', 'banker']) {
          const cards = side === 'player' ? pc : bc;
          const c = cards[i];
          if (!c) continue;
          const b = base[side];
          const len = cards.length;
          specs.push({
            key: `${g}:bac:${side}:${i}`, card: hideBaccarat ? null : c, faceDown: hideBaccarat,
            pos: { x: b.x + (i - (len - 1) / 2) * 0.8, y: 0.036 + i * 0.0006, z: b.z + (i === 2 ? 0.18 : 0) },
            flat: (i - 0.5) * 0.05,
          });
        }
      }
      const opts = baccaratReveal
        ? { sicilian: false, step: 0.15, startDelay: 0.06, flipStep: 0.4, flipAfter: 0.05, flipDur: 0.5 }
        : { sicilian: false, step: 0.15, startDelay: 0.06 };
      const res = this.c3d?.syncCards(specs, opts) ?? { added: 0, total: 0, flips: 0 };
      if (!baccaratReveal) this.#dealTicks(res, 0.15, 0.06);
      return res;
    }

    if (round.game === 'setteemezzo') {
      const dl = round.dealer.cards.length;
      round.dealer.cards.forEach((c, i) => {
        specs.push({
          key: `${g}:sm:d:${i}`, card: c, faceDown: !!c.hidden,
          pos: { x: (i - (dl - 1) / 2) * 0.74, y: 0.036, z: -0.62 }, flat: (i - (dl - 1) / 2) * 0.06,
        });
      });
      const n = round.hands.length;
      const centers = { 1: [0], 2: [-1.05, 1.05], 3: [-1.72, 0, 1.72] }[n] ?? [0];
      round.hands.forEach((h, hi) => {
        const c0 = centers[hi] ?? 0;
        const len = h.cards.length;
        h.cards.forEach((c, ci) => {
          specs.push({
            key: `${g}:sm:h:${hi}:${ci}`, card: c, faceDown: false,
            pos: { x: c0 + (ci - (len - 1) / 2) * 0.72, y: 0.036 + ci * 0.0006, z: 0.94 },
            flat: ((ci * 7 + hi * 3) % 5 - 2) * 0.045,
          });
        });
      });
      const res = this.c3d?.syncCards(specs, { sicilian: true, step: 0.13, startDelay: 0.05 }) ?? { added: 0, total: 0 };
      this.#dealTicks(res, 0.13, 0.05);
      return res;
    }

    this.c3d?.syncCards([], { sicilian: false });
    return { added: 0, total: 0 };
  }

  /** Un leggero tic per ogni carta che parte dallo shoe. */
  #dealTicks(res, step, startDelay) {
    const n = res?.added ?? 0;
    if (!n) return;
    for (let i = 0; i < n; i++) {
      setTimeout(() => { if (!this.dead) audio.play('tick'); }, Math.round((startDelay + i * step) * 1000));
    }
  }

  /* ── adozione dello stato del round ──────────────────────────────────── */

  #adopt(round) {
    this.round = round ?? null;
    this.warnUntil = 0;
    this.banner.visible = false;

    if (!round) {
      this.phase = 'setup';
      this.revealed = true;
      this.revealAt = 0;
      this.c3d?.syncCards([], { sicilian: this.game === 'setteemezzo' });
      this.c3d?.syncChips(this.#setupChipSpecs());
      this.#render();
      return;
    }

    this._baccaratRevealed = false;
    const sync = this.#syncCardsFor(round, { hideBaccarat: round.game === 'baccarat' });
    this.c3d?.syncChips(this.#syncChipSpecsFor(round));

    if (round.game === 'roulette') {
      this.phase = 'settled';
      this.revealed = false;
      this.c3d?.showWinningSpot?.(null);
      this.c3d?.spinWheel(round.pocket, 2.6);
      this.revealAt = this.time + 3.05;
      this.#render();
      return;
    }

    if (round.phase === 'player') {
      this.phase = 'player';
      this.revealed = false;
      this.revealAt = this.time + sync.total + 0.25;
    } else {
      this.phase = 'settled';
      this.revealed = false;
      const flip = round.game === 'blackjack' || round.game === 'setteemezzo' ? 0.5 : 0;
      this.revealAt = this.time + sync.total + flip + (round.game === 'baccarat' ? 0.2 : 0.35);
    }
    this.#render();
  }

  #onReveal() {
    const r = this.round;
    this.revealAt = 0;
    if (r && r.game === 'baccarat' && !this._baccaratRevealed) {
      // Fase 1: le carte coperte si girano una alla volta sul tavolo.
      this._baccaratRevealed = true;
      this.revealed = false;
      const res = this.#syncCardsFor(r, { hideBaccarat: false, baccaratReveal: true });
      const n = res?.flips ?? (r.player.cards.length + r.banker.cards.length);
      for (let i = 0; i < n; i++) {
        setTimeout(() => { if (!this.dead) audio.play('tick'); }, 50 + i * 400);
      }
      this.revealAt = this.time + 0.05 + Math.max(0, n - 1) * 0.4 + 0.5 + 0.12;
      this.#render();
      return;
    }
    this.revealed = true;
    if (r) {
      const stake = r.totalStakeCents ?? r.betCents ?? 0;
      if (r.totalWinCents > 0) audio.play('win');
      else if (r.phase === 'settled') audio.play('stop');
      if (r.game === 'roulette') audio.play(r.totalWinCents > stake ? 'win' : 'stop');
      if (r.game === 'baccarat') {
        this.#pushHistory(this.#historyEntry(r));
      } else if (r.game === 'roulette') {
        this.c3d?.showWinningSpot?.(r.pocket);
        this.history.unshift(r.pocket);
        if (this.history.length > 10) this.history.length = 10;
      } else {
        this.#pushHistory(this.#historyEntry(r));
      }
    }
    this.#render();
  }

  #pushHistory(entry) {
    if (!entry) return;
    this.history.unshift(entry);
    if (this.history.length > 10) this.history.length = 10;
  }

  /** Voce di cronologia: P/B/T per il baccarat, V/P/= per blackjack e sette e mezzo. */
  #historyEntry(r) {
    if (r.game === 'baccarat') {
      return r.outcome === 'player' ? { label: 'P', tone: 'p' }
        : r.outcome === 'banker' ? { label: 'B', tone: 'b' }
          : { label: 'T', tone: 't' };
    }
    const net = (r.totalWinCents ?? 0) - (r.totalStakeCents ?? 0);
    if (net > 0) return { label: 'V', tone: 'win' };
    if (net < 0) return { label: 'P', tone: 'lose' };
    return { label: '=', tone: 'push' };
  }

  /* ── disegno dello stato ─────────────────────────────────────────────── */

  #render() {
    if (this.dead) return;
    if (this.balanceText) this.balanceText.text = money(this.balance);
    this.#paintChips();
    this.#drawPanelDecor();
    this.#renderInfo();
    this.#renderBanner();
    this.#renderHistory();
    this.#renderControls();
    this.#renderHud();
  }

  /** Interfaccia 3D: fiches, pulsanti, esito e riepilogo dentro la scena. */
  #renderHud() {
    if (!layout.wide || !this.c3d) return;
    this.c3d.setHud(this.#slipData());
  }

  #bjHandsSummary(r) {
    return r.hands.map((h, i) => {
      const parts = [`MANO ${i + 1}: ${h.total}`];
      if (h.status === 'bust') parts.push('SBALLATA');
      if (h.doubled) parts.push('×2');
      if (h.result === 'win') parts.push('VINTA');
      else if (h.result === 'push') parts.push('PAREGGIO');
      else if (h.result === 'lose') parts.push('PERSA');
      return parts.join(' ');
    }).join('   ');
  }

  #bjResult(r) {
    const natural = r.hands.some((h) => h.status === 'blackjack' && h.result === 'win');
    const net = r.totalWinCents - r.totalStakeCents;
    if (net > 0) return { text: `${natural ? 'BLACKJACK! ' : ''}HAI VINTO ${signed(net)}`, tone: 'win' };
    if (net === 0) return { text: r.totalWinCents > 0 ? `PAREGGIO · ${money(r.totalWinCents)}` : 'PAREGGIO', tone: 'push' };
    return { text: `HAI PERSO ${signed(net)}`, tone: 'lose' };
  }

  #baccaratResult(r) {
    const label = r.outcome === 'player' ? 'VINCE IL GIOCATORE' : r.outcome === 'banker' ? 'VINCE IL BANCO' : 'PAREGGIO';
    const net = r.totalWinCents - r.totalStakeCents;
    if (net > 0) return { text: `${label} · HAI VINTO ${signed(net)}`, tone: 'win' };
    if (net === 0) return { text: `${label} · IN PARI (${money(r.totalWinCents)})`, tone: 'push' };
    return { text: `${label} · HAI PERSO ${signed(net)}`, tone: 'lose' };
  }

  #smHandsSummary(r) {
    return (r.hands ?? []).map((h, i) => {
      const parts = [`MANO ${i + 1}: ${half(h.total)}${h.reale ? ' REALE' : ''}`];
      if (h.busted) parts.push('SBALLATA');
      if (h.result === 'win') parts.push('VINTA');
      else if (h.result === 'lose') parts.push('PERSA');
      return parts.join(' ');
    }).join('   ');
  }

  #setteResult(r) {
    const totalStake = r.totalStakeCents ?? r.betCents ?? 0;
    const totalWin = r.totalWinCents ?? r.winCents ?? 0;
    const net = totalWin - totalStake;
    const reale = (r.hands ?? []).some((h) => h.reale && h.result === 'win');
    const allBust = (r.hands ?? []).length > 0 && r.hands.every((h) => h.busted);
    if (net > 0) {
      return { text: reale ? `SETTE E MEZZO REALE! HAI VINTO ${signed(net)}` : `HAI VINTO ${signed(net)}`, tone: 'win' };
    }
    if (net === 0 && totalWin > 0) return { text: `PAREGGIO · ${money(totalWin)}`, tone: 'push' };
    if (allBust) return { text: `SBALLATO! HAI PERSO ${signed(net)}`, tone: 'lose' };
    return { text: `VINCE IL BANCO · HAI PERSO ${signed(net)}`, tone: 'lose' };
  }

  #rouletteResult(r) {
    const col = r.color === 'red' ? 'ROSSO' : r.color === 'black' ? 'NERO' : 'VERDE';
    const head = `È USCITO ${r.pocket} · ${col}`;
    const net = r.totalWinCents - r.totalStakeCents;
    if (net > 0) return { text: `${head} · HAI VINTO ${signed(net)}`, tone: 'win' };
    if (net === 0) return { text: r.totalWinCents > 0 ? `${head} · PAREGGIO (${money(r.totalWinCents)})` : head, tone: 'push' };
    const part = Array.isArray(r.bets) && r.bets.some((b) => b.result === 'partage');
    return { text: `${head} · HAI PERSO ${signed(net)}${part ? ' · RIMBORSO 50%' : ''}`, tone: 'lose' };
  }

  #resultFor(r) {
    if (!r) return null;
    if (r.game === 'blackjack') return this.#bjResult(r);
    if (r.game === 'baccarat') return this.#baccaratResult(r);
    if (r.game === 'setteemezzo') return this.#setteResult(r);
    if (r.game === 'roulette') return this.#rouletteResult(r);
    return null;
  }

  /** Totale del banco con la carta coperta (blackjack): es. "BANCO 10 + ?". */
  #bjDealerShown(r) {
    if (!r.dealer.cards.some((c) => c.hidden)) return `BANCO ${r.dealer.total}`;
    let total = 0;
    let aces = 0;
    for (const c of r.dealer.cards) {
      if (c.hidden) continue;
      if (c.r === 'A') { aces += 1; total += 11; } else if (['K', 'Q', 'J', '10'].includes(c.r)) total += 10;
      else total += Number(c.r) || 0;
    }
    while (total > 21 && aces > 0) { total -= 10; aces -= 1; }
    return `BANCO ${total} + ?`;
  }

  /** Totale del banco con la carta coperta (sette e mezzo): es. "3 + ?". */
  #smDealerShown(r) {
    const hidden = r.dealer.cards.some((c) => c.hidden);
    let total = 0;
    for (const c of r.dealer.cards) {
      if (c.hidden) continue;
      const n = Number(c.r);
      total += Number.isFinite(n) ? n : 0.5;
    }
    return hidden ? `${half(total)} + ?` : half(total);
  }

  #infoState() {
    const r = this.round;
    let info = '';
    let detail = '';
    let fill = C.text;

    if (this.warnText && this.time < this.warnUntil) {
      info = this.warnText;
      fill = C.red;
      detail = this.#detailFor(r);
    } else if (this.game === 'blackjack') {
      if (!r) {
        info = 'FAI LA TUA PUNTATA';
        detail = 'Tocca una casella sul panno e aggiungi le fiches (fino a 3)';
      } else if (r.phase === 'insurance') {
        info = 'ASSICURAZIONE?';
        fill = C.gold;
        const cost = r.insurance?.costCents ?? Math.floor(r.betCents / 2);
        detail = `Il banco ha un Asso scoperto · ${money(cost)} per assicurarti, paga 2 a 1`;
      } else if (r.phase === 'player') {
        const h = r.hands[r.activeHand];
        info = r.hands.length > 1 ? `MANO ${r.activeHand + 1} DI ${r.hands.length} · ${h.total}${h.soft ? ' MORBIDO' : ''}` : `IL TUO PUNTEGGIO: ${h.total}${h.soft ? ' MORBIDO' : ''}`;
        fill = h.total === 21 ? C.gold : C.text;
        detail = `${this.#bjDealerShown(r)}   ·   ${this.#bjHandsSummary(r)}`;
      } else if (!this.revealed) {
        info = 'IL BANCO GIOCA…';
        detail = `${this.#bjDealerShown(r)}   ·   ${this.#bjHandsSummary(r)}`;
      } else {
        // il risultato è nel banner: qui resta il dettaglio delle mani
        const ins = r.insurance?.betCents > 0 ? `   ·   ASSICURAZIONE ${r.insurance.winCents > 0 ? 'VINTA' : 'PERSA'}` : '';
        detail = `BANCO ${r.dealer.total}${r.dealer.total > 21 ? ' SBALLATO' : ''}   ·   ${this.#bjHandsSummary(r)}${ins}`;
      }
    } else if (this.game === 'baccarat') {
      if (!r) {
        info = 'PIAZZA LE PUNTATE';
        detail = 'Tocca GIOCATORE, BANCO o PAREGGIO per aggiungere il gettone selezionato';
      } else if (!this.revealed) {
        info = this._baccaratRevealed ? 'SCOPRE LE CARTE…' : 'CARTE SUL TAVOLO…';
        detail = `Puntato ${money(r.totalStakeCents)}`;
      } else {
        const nat = (r.player.natural || r.banker.natural) ? ' · NATURALE' : '';
        detail = `GIOCATORE ${r.player.total} · BANCO ${r.banker.total}${nat}`;
      }
    } else if (this.game === 'setteemezzo') {
      if (!r) {
        info = 'FAI LA TUA PUNTATA';
        detail = 'Tocca una casella sul panno e aggiungi le fiches (fino a 3)';
      } else if (r.phase === 'player') {
        const h = r.hands?.[r.activeHand] ?? r.hands?.[0] ?? { cards: [], total: 0 };
        const multi = r.hands.length > 1 ? `MANO ${r.activeHand + 1} DI ${r.hands.length} · ` : 'IL TUO PUNTEGGIO: ';
        info = `${multi}${half(h.total)}${h.reale ? ' · REALE' : ''}`;
        fill = h.total === 7.5 ? C.gold : C.text;
        const hint = h.cards.length === 1
          ? (h.cards[0].r === 'R' && h.cards[0].s === 'D'
            ? 'Hai la matta: da sola vale mezzo punto, pesca una carta'
            : 'Chiedi CARTA oppure STAI')
          : 'Chiedi CARTA oppure STAI: oltre 7,5 sballi';
        detail = `BANCO ${this.#smDealerShown(r)}   ·   ${hint}`;
      } else if (!this.revealed) {
        info = 'IL BANCO SCOPRE…';
        detail = `BANCO ${this.#smDealerShown(r)}`;
      } else {
        detail = `BANCO ${half(r.dealer.total)}${r.dealer.reale ? ' REALE' : ''}${r.dealer.total > 7.5 ? ' (SBALLATO)' : ''}   ·   ${this.#smHandsSummary(r)}`;
      }
    } else if (this.game === 'roulette') {
      if (!r) {
        info = 'PIAZZA LE PUNTATE';
        detail = `Totale puntato: ${money(this.#rouletteTotal())} · scegli un gettone e tocca il panno`;
      } else if (!this.revealed) {
        info = 'LA PALLINA GIRA…';
        detail = `Totale puntato: ${money(r.totalStakeCents)}`;
      } else {
        const part = Array.isArray(r.bets) && r.bets.some((b) => b.result === 'partage');
        detail = `Vincita ${money(r.totalWinCents)} · puntato ${money(r.totalStakeCents)}${part ? ' · La Partage: rimborsato il 50%' : ''}`;
      }
    }

    return { info, detail, fill };
  }

  #renderInfo() {
    const s = this.#infoState();
    this.infoText.text = s.info;
    this.infoText.style.fill = s.fill;
    this.detailText.text = s.detail;
  }

  /* ── schedina sportsbook (layout largo, sopra il pannello destro) ────── */

  #buildSlip() {
    if (!layout.wide || this.slipEl) return;
    const el = document.createElement('div');
    el.id = 'casino-slip';
    el.className = 'cs-slip';
    document.body.appendChild(el);
    el.dataset.game = this.game;
    this.slipEl = el;
    this._slipClick = (ev) => {
      const b = ev.target.closest('[data-cs]');
      if (!b || b.disabled) return;
      ev.preventDefault();
      this.#onSlipClick(b.dataset);
    };
    el.addEventListener('click', this._slipClick);
    this._slipResize = () => this.#placeSlip();
    window.addEventListener('resize', this._slipResize);
    this.#placeSlip();
    this.#renderSlip();
  }

  #placeSlip() {
    if (!this.slipEl || !this.app.canvas) return;
    const r = this.app.canvas.getBoundingClientRect();
    if (!r.width) return;
    this.slipEl.style.left = `${Math.round(r.left)}px`;
    this.slipEl.style.top = `${Math.round(r.top)}px`;
    this.slipEl.style.width = `${Math.round(r.width)}px`;
    this.slipEl.style.height = `${Math.round(r.height)}px`;
  }

  #tapChip(value) {
    if (this.busy || this.round) return;
    if (this.game === 'blackjack' || this.game === 'setteemezzo') {
      this.#addCardChip(value);
      return;
    }
    this.bet = value;
    audio.play('click');
    this.#render();
  }

  /** Input sulla scena 3D (chiavi, pulsanti, panno) nel layout largo. */
  #bind3dInput() {
    if (!layout.wide || !this.app?.canvas) return;
    this._hudDown = (ev) => {
      if (this.dead || !this.c3d) return;
      const hit = this.c3d.pick(ev.clientX, ev.clientY);
      if (hit) this.#onHudHit(hit);
    };
    this._hudMove = (ev) => {
      if (this.dead || !this.c3d) return;
      const hit = this.c3d.pick(ev.clientX, ev.clientY);
      this.app.canvas.style.cursor = hit ? 'pointer' : 'default';
    };
    this.app.canvas.addEventListener('pointerdown', this._hudDown);
    this.app.canvas.addEventListener('pointermove', this._hudMove);
  }

  #onHudHit(hit) {
    if (hit.cs === 'felt') { this.#onFeltPick(hit.px, hit.py); return; }
    if (hit.cs === 'spot') { this.#setActiveSpot(Number(hit.index)); return; }
    if (hit.cs === 'back') { audio.play('click'); this.onExit?.(); return; }
    this.#onSlipClick(hit);
  }

  /** Puntate piazzate toccando direttamente le zone del panno 3D. */
  #onFeltPick(px, py) {
    if (this.busy || this.round) return;
    if (this.game === 'baccarat') {
      if (py < 468 || py > 618) return;
      if (px >= 76 && px <= 388) this.#addZone('player');
      else if (px >= 400 && px <= 624 && py >= 486 && py <= 604) this.#addZone('tie');
      else if (px >= 636 && px <= 948) this.#addZone('banker');
      return;
    }
    if (this.game === 'roulette') {
      if (px >= 54 && px <= 112 && py >= 250 && py <= 442) {
        this.#addRouletteBet('straight', '0'); return;
      }
      if (px >= 112 && px <= 898 && py >= 250 && py <= 442) {
        const col = Math.min(11, Math.max(0, Math.floor((px - 112) / 65.5)));
        const row = Math.min(2, Math.max(0, Math.floor((py - 250) / 64)));
        const num = 3 * col + (3 - row);
        this.#addRouletteBet('straight', String(num)); return;
      }
      if (px >= 898 && px <= 960 && py >= 250 && py <= 442) {
        const idx = Math.min(2, Math.max(0, Math.floor((py - 250) / 64)));
        this.#addRouletteBet('column', String(idx + 1)); return;
      }
      if (px >= 112 && px <= 898 && py >= 442 && py <= 492) {
        const idx = Math.min(2, Math.max(0, Math.floor((px - 112) / 262)));
        this.#addRouletteBet('dozen', String(idx + 1)); return;
      }
      if (px >= 112 && px <= 898 && py >= 498 && py <= 548) {
        const idx = Math.min(5, Math.max(0, Math.floor((px - 112) / 131)));
        const t = ['low', 'even', 'red', 'black', 'odd', 'high'][idx];
        this.#addRouletteBet(t, '');
      }
    }
  }

  #onSlipClick(ds) {
    const cs = ds.cs;
    if (!cs) return;
    const cardsTable = this.game === 'blackjack' || this.game === 'setteemezzo';

    if (cs === 'back') { audio.play('click'); this.onExit?.(); return; }
    if (cs === 'help') { audio.play('click'); this.#openHelp(); return; }
    if (cs === 'mute') {
      const muted = audio.toggleMute();
      this.muteButton?.setLabel(muted ? '✕' : '♪');
      this.#render();
      return;
    }
    if (cs === 'topup') { audio.play('click'); this.#topUp(); return; }
    if (cs === 'noop') return;
    if (cs === 'undo') { this.#undoLast(); return; }
    if (cs === 'chip') { this.#tapChip(Number(ds.value)); return; }
    if (cs === 'pick') {
      if (this.busy) return;
      audio.play('click');
      if (ds.kind === 'baccarat') this.#addZone(ds.key);
      else this.#addRouletteBet(ds.type, ds.key);
      return;
    }
    if (cs === 'clear-card') {
      if (this.busy) return;
      this.#clearCardSpots();
      audio.play('click');
      this.c3d?.syncChips(this.#setupChipSpecs());
      this.#render();
      return;
    }
    if (cs === 'remove') {
      if (this.busy) return;
      audio.play('click');
      if (ds.kind === 'cards') {
        if (ds.spot !== undefined) {
          const i = Number(ds.spot);
          this.spots[i] = 0;
          this.spotStacks[i] = [];
          this.chipStack = this.spotStacks[this.activeSpot];
          this.placeLog = this.placeLog.filter((e) => !(e.kind === 'cards' && e.spot === i));
        } else {
          this.#clearCardSpots();
        }
        this.c3d?.syncChips(this.#setupChipSpecs());
      } else if (ds.kind === 'baccarat') {
        this.placed[ds.key] = 0;
        this.placeLog = this.placeLog.filter((e) => !(e.kind === 'baccarat' && e.on === ds.key));
        this.c3d?.syncChips(this.#setupChipSpecs());
      } else if (ds.kind === 'roulette') {
        this.bets = this.bets.filter((b) => !(b.type === ds.type && String(b.key) === String(ds.key)));
        this.placeLog = this.placeLog.filter((e) => !(e.kind === 'roulette' && e.type === ds.type && String(e.key) === String(ds.key)));
        this.c3d?.syncChips(this.#setupChipSpecs());
      }
      this.#render();
      return;
    }
    if (cs === 'clear') {
      if (this.busy) return;
      audio.play('click');
      if (cardsTable) {
        this.#clearCardSpots();
        this.c3d?.syncChips(this.#setupChipSpecs());
        this.#render();
      } else if (this.game === 'baccarat') {
        this.placed = { player: 0, banker: 0, tie: 0 };
        this.placeLog = [];
        this.c3d?.clearChips({ toDealer: true });
        this.#render();
      } else {
        this.#clearRoulette();
      }
      return;
    }
    if (cs === 'start') { audio.play('click'); this.#start({}); return; }
    if (cs === 'act') { audio.play('click'); this.#act(ds.action); return; }
    if (cs === 'reset') { audio.play('click'); this.#reset(); return; }
    if (cs === 'repeat') { audio.play('click'); this.#repeatLast(); return; }
  }

  #slipData() {
    const cardsTable = this.game === 'blackjack' || this.game === 'setteemezzo';
    const r = this.round;
    const setup = !r;
    const placed = { ...this.placed };
    const bets = this.bets;
    const selections = [];
    const push = (s) => selections.push(s);

    if (cardsTable) {
      if (r) {
        const list = r.hands ?? [];
        if (list.length <= 1) {
          const stake = r.totalStakeCents ?? r.betCents ?? 0;
          if (stake > 0) {
            push({
              market: `${TITLES[this.game]} · MANO`, title: 'Puntata singola',
              quota: 2, stake, potential: Math.round(stake * 2), removeData: null,
            });
          }
        } else {
          list.forEach((h, i) => {
            if (!(h.betCents > 0)) return;
            push({
              market: `${TITLES[this.game]} · MANO ${i + 1}`, title: `Puntata casella ${i + 1}`,
              quota: 2, stake: h.betCents, potential: Math.round(h.betCents * 2), removeData: null,
            });
          });
        }
      } else {
        this.spots.forEach((stake, i) => {
          if (!(stake > 0)) return;
          push({
            market: `${TITLES[this.game]} · CASELLA ${i + 1}`, title: `Casella ${i + 1}`,
            quota: 2, stake, potential: Math.round(stake * 2),
            removeData: { kind: 'cards', spot: i },
          });
        });
      }
    } else if (this.game === 'baccarat') {
      const list = r
        ? (r.bets ?? []).map((b) => ({ on: b.on, stakeCents: b.stakeCents }))
        : ['player', 'banker', 'tie'].map((k) => ({ on: k, stakeCents: placed[k] }));
      for (const b of list) {
        if (!(b.stakeCents > 0)) continue;
        const q = baccaratOdds(b.on);
        push({
          market: 'BACCARAT · VINCENTE', title: baccaratLabel(b.on), quota: q,
          stake: b.stakeCents, potential: Math.round(b.stakeCents * q),
          removeData: setup ? { kind: 'baccarat', key: b.on } : null,
        });
      }
    } else if (this.game === 'roulette') {
      const list = r ? (r.bets ?? []) : bets;
      for (const b of list) {
        if (!(b.stakeCents > 0)) continue;
        const q = rouletteOdds(b.type);
        push({
          market: `ROULETTE · ${rouletteMarket(b.type).toUpperCase()}`, title: rouletteLabel(b), quota: q,
          stake: b.stakeCents, potential: Math.round(b.stakeCents * q),
          removeData: setup ? { kind: 'roulette', type: b.type, key: b.key } : null,
        });
      }
    }

    const totalStake = selections.reduce((s, x) => s + x.stake, 0);
    const totalPotential = selections.reduce((s, x) => s + x.potential, 0);
    const singleQuota = selections.length === 1 ? selections[0].quota : null;
    const chipTotal = this.#chipTotal();

    const warn = this.warnText && this.time < this.warnUntil ? this.warnText : '';
    const infoS = this.#infoState();
    let status = { title: infoS.info || TITLES[this.game] || 'TAVOLO', sub: infoS.detail || '', tone: infoS.fill === C.red ? 'lose' : '' };
    if (warn) status = { title: warn, sub: infoS.detail || '', tone: 'lose' };
    if (!warn && r && r.phase === 'settled' && this.revealed) {
      const res = this.#resultFor(r);
      if (res) status = { title: res.text, sub: infoS.detail || '', tone: res.tone === 'win' ? 'win' : res.tone === 'lose' ? 'lose' : 'push' };
    }

    const actions = [];
    const cardReady = this.#cardReady();
    const readyCard = cardReady.ok;
    const readyZones = totalStake > 0 && totalStake <= this.balance;
    const cardSub = readyCard
      ? `${money(cardReady.total)}${cardReady.count > 1 ? ` · ${cardReady.count} caselle` : ''} · Vincita potenziale ${money(Math.round(cardReady.total * 2))}`
      : (cardReady.reason === 'funds' ? 'Saldo insufficiente' : cardReady.reason === 'min' ? `Minimo ${money(this.minBet)} per casella` : 'Tocca una casella e aggiungi le fiches');

    if (setup) {
      if (this.balance < this.minBet) {
        actions.push({ cs: 'topup', label: 'RICARICA CREDITI', sub: 'Saldo insufficiente per puntare', style: 'gold', wide: true });
      } else if (cardsTable) {
        actions.push({
          cs: 'start', label: 'SCOMMETTI',
          sub: cardSub,
          style: 'primary', wide: true, disabled: this.busy || !readyCard,
        });
        if (this.#cardTotal() > 0) actions.push({ cs: 'clear-card', label: 'ANNULLA PUNTATA', style: 'ghost', wide: true, disabled: this.busy });
      } else {
        actions.push({
          cs: 'start', label: 'SCOMMETTI',
          sub: readyZones ? `${money(totalStake)} · Vincita potenziale ${money(totalPotential)}` : (totalStake <= 0 ? 'Tocca il panno per puntare' : 'Saldo insufficiente'),
          style: 'primary', wide: true, disabled: this.busy || !readyZones,
        });
        if (totalStake > 0) actions.push({ cs: 'clear', label: 'ANNULLA PUNTATA', style: 'ghost', wide: true, disabled: this.busy });
      }
    } else if (r.phase === 'insurance') {
      const cost = r.insurance?.costCents ?? Math.floor(r.betCents / 2);
      actions.push({ cs: 'act', action: 'insure', label: 'ASSICURAZIONE', sub: `${money(cost)} · paga 2 a 1`, style: 'gold', disabled: this.busy || cost > this.balance });
      actions.push({ cs: 'act', action: 'noinsure', label: 'NO', sub: 'rinuncia', style: 'ghost', disabled: this.busy });
    } else if (r.phase === 'player') {
      if (!this.revealed) {
        actions.push({ cs: 'noop', label: 'CARTE IN ARRIVO…', sub: 'Attendi la distribuzione', style: 'dark', wide: true, disabled: true });
      } else if (cardsTable) {
        const h = r.hands?.[r.activeHand] ?? null;
        const canDouble = Boolean(h) && r.canDouble && h.betCents <= this.balance;
        const canSplit = Boolean(h) && r.canSplit && h.betCents <= this.balance;
        if (this.game === 'blackjack') {
          actions.push({ cs: 'act', action: 'hit', label: 'CARTA', sub: 'pesca una carta', style: 'primary', disabled: this.busy });
          actions.push({ cs: 'act', action: 'stand', label: 'STAI', sub: 'mi fermo qui', style: 'ghost', disabled: this.busy });
          if (r.canDouble || r.canSplit) {
            actions.push({ cs: 'act', action: 'double', label: 'RADDOPPIA', sub: `altri ${money(h.betCents)}`, style: 'gold', disabled: this.busy || !canDouble });
            actions.push({ cs: 'act', action: 'split', label: 'DIVIDI', sub: `altri ${money(h.betCents)}`, style: 'gold', disabled: this.busy || !canSplit });
          }
        } else {
          actions.push({ cs: 'act', action: 'card', label: 'CARTA', sub: 'pesca una carta', style: 'primary', disabled: this.busy });
          actions.push({ cs: 'act', action: 'stand', label: 'STAI', sub: 'mi fermo qui', style: 'ghost', disabled: this.busy });
        }
      }
    } else if (r.phase === 'settled') {
      if (!this.revealed) {
        const label = this.game === 'roulette' ? 'LA PALLINA GIRA…' : 'IL BANCO GIOCA…';
        actions.push({ cs: 'noop', label, sub: 'Attendi l\'esito', style: 'dark', wide: true, disabled: true });
      } else if (this.balance < this.minBet) {
        actions.push({ cs: 'topup', label: 'RICARICA CREDITI', sub: 'Saldo insufficiente per puntare', style: 'gold', wide: true });
      } else if (cardsTable) {
        actions.push({
          cs: 'reset', label: 'NUOVA MANO',
          sub: readyCard ? `Puntata ${money(cardReady.total)}` : 'Aggiungi le fiches per puntare',
          style: 'primary', wide: true, disabled: this.busy || !readyCard,
        });
      } else {
        const prev = this.game === 'baccarat' ? this.#baccaratTotalOf(this.lastPlaced) : this.#rouletteTotalOf(this.lastBets);
        const label = this.game === 'baccarat' ? 'NUOVA MANO' : 'NUOVA PUNTATA';
        if (prev > 0) {
          actions.push({ cs: 'reset', label, style: 'primary', disabled: this.busy });
          actions.push({ cs: 'repeat', label: 'RIPETI', sub: money(prev), style: 'gold', disabled: this.busy || prev > this.balance });
        } else {
          actions.push({ cs: 'reset', label, style: 'primary', wide: true, disabled: this.busy });
        }
      }
    }

    return {
      game: this.game,
      gameTitle: TITLES[this.game] ?? 'Tavolo',
      footer: FOOTERS[this.game] ?? '',
      setup,
      busy: this.busy,
      balance: this.balance,
      minBet: this.minBet,
      muted: audio.muted,
      warn,
      status,
      placed,
      bets,
      hands: cardsTable && r
        ? (r.hands ?? []).map((h, i) => ({
          index: i,
          label: `MANO ${i + 1}`,
          total: this.game === 'setteemezzo' ? half(h.total) : h.total,
          active: r.phase !== 'settled' && i === (r.activeHand ?? 0),
          busted: h.status === 'bust' || !!h.busted,
          doubled: !!h.doubled,
          reale: !!h.reale,
          result: h.result ?? null,
          winCents: h.winCents ?? 0,
        }))
        : [],
      canUndo: setup && !this.busy && this.#hasUndo(),
      canRepeat: setup && !this.busy && this.#savedLastTotal() > 0 && this.#savedLastTotal() <= this.balance,
      canClear: setup && !this.busy && (cardsTable ? this.#cardTotal() > 0 : this.game === 'baccarat' ? this.#baccaratTotal() > 0 : this.bets.length > 0),
      flash: r && r.phase === 'settled' && this.revealed && !warn && this.#resultFor(r)
        ? { text: this.#resultFor(r).text, tone: this.#resultFor(r).tone }
        : null,
      selections,
      totalStake,
      totalPotential,
      singleQuota,
      chips: this.betOptions.map((value) => ({
        value,
        label: chipLabel(value).replace(' €', ''),
        color: `#${(CHIP_COLORS[value] ?? 0xe8b84b).toString(16).padStart(6, '0')}`,
        selected: cardsTable ? this.#activeStack().includes(value) : value === this.bet,
      })),
      bet: this.bet,
      chipTotal: cardsTable && setup ? this.#cardTotal() : chipTotal,
      cardSpots: cardsTable && setup
        ? this.spots.map((stake, i) => ({ index: i, stake, active: i === this.activeSpot, used: stake > 0 }))
        : [],
      activeSpot: this.activeSpot,
      history: this.history.slice(0, 10),
      actions,
      balanceText: money(this.balance),
      totalStakeText: money(totalStake),
      totalPotentialText: money(totalPotential),
    };
  }

  #renderSlip() {
    if (!this.slipEl) return;
    this.slipEl.innerHTML = buildSlipHtml(this.#slipData());
  }

  #detailFor(r) {
    if (!r) return '';
    if (this.game === 'roulette') return '';
    return '';
  }

  #renderBanner() {
    if (layout.wide) { this.banner.visible = false; return; }
    const r = this.round;
    const show = Boolean(r && r.phase === 'settled' && this.revealed);
    this.banner.visible = show;
    if (!show) return;

    const res = this.#resultFor(r);
    if (!res) { this.banner.visible = false; return; }

    // Prima il testo, poi la larghezza del riquadro (prima si misurava il
    // testo vecchio e il banner restava stretto, con la scritta fuori).
    const maxW = (layout.wide ? layout.panelX : STAGE.w) - 48;
    this.bannerText.text = res.text;
    this.bannerText.style.fontSize = 26;
    this.bannerText.style.fill = res.tone === 'win' ? 0xffe9b0 : res.tone === 'push' ? C.text : 0xffd6d6;
    if (this.bannerText.width + 72 > maxW) {
      const k = Math.max(0.55, (maxW - 72) / Math.max(1, this.bannerText.width));
      this.bannerText.style.fontSize = Math.max(15, Math.floor(26 * k));
    }
    const h = 72;
    const w = Math.min(maxW, Math.max(260, this.bannerText.width + 72));
    const edge = res.tone === 'win' ? C.gold : res.tone === 'push' ? C.dim : C.red;
    const fill = res.tone === 'win' ? 0x3a2a0c : res.tone === 'push' ? 0x241e30 : 0x3a1216;
    this.bannerBg.clear()
      .roundRect(-w / 2, 0, w, h, 20)
      .fill({ color: 0x08060d, alpha: 0.92 })
      .stroke({ width: 2, color: edge, alpha: 0.95 });
    this.bannerBg.roundRect(-w / 2 + 5, 5, w - 10, h - 10, 16).fill({ color: fill, alpha: 0.92 });
    this.bannerBg.roundRect(-w / 2 + 5, 5, w - 10, 24, 16).fill({ color: 0xffffff, alpha: 0.06 });
    this.bannerText.position.set(0, h / 2);
  }

  /* ── comandi ─────────────────────────────────────────────────────────── */

  #renderControls() {
    this.controls.removeChildren().forEach((c) => {
      try { c.destroy({ children: true }); } catch { /* già distrutto */ }
    });
    if (this.game === 'roulette') this.#rouletteControls();
    else if (this.game === 'baccarat') this.#baccaratControls();
    else this.#cardControls();
  }

  #reloadRow(y) {
    this.#mkBtn({
      x: 16, y, w: 688, h: 72, label: 'RICARICA CREDITI', tone: 'gold', fontSize: 19,
      onPress: () => this.#topUp(),
    });
  }

  #cardControls() {
    const r = this.round;
    if (!r) {
      if (this.balance < this.minBet) { this.#reloadRow(1004); return; }
      const cr = this.#cardReady();
      const savedTotal = this.#savedLastTotal();
      const hasChips = this.#cardTotal() > 0;
      if (hasChips) {
        this.#mkBtn({
          x: 16, y: 1004, w: 132, h: 90, label: '↶', sub: 'ultima', fontSize: 30,
          tone: 'ghost', onPress: () => this.#undoLast(),
        });
        this.#mkBtn({
          x: 158, y: 1004, w: 546, h: 90, label: 'DISTRIBUISCI',
          sub: cr.ok ? `Puntata ${money(cr.total)}` : (cr.reason === 'funds' ? `Saldo insufficiente · ${money(cr.total)}` : 'Aggiungi le fiches per puntare'),
          fontSize: 24, tone: 'primary', enabled: cr.ok,
          onPress: () => this.#start({}),
        });
      } else if (savedTotal > 0 && savedTotal <= this.balance) {
        this.#mkBtn({
          x: 16, y: 1004, w: 206, h: 90, label: 'RIPETI', sub: money(savedTotal), fontSize: 22,
          tone: 'gold', onPress: () => this.#repeatLast(),
        });
        this.#mkBtn({
          x: 232, y: 1004, w: 472, h: 90, label: 'DISTRIBUISCI',
          sub: `Tocca una casella o usa RIPETI`,
          fontSize: 23, tone: 'primary', enabled: false,
          onPress: () => this.#start({}),
        });
      } else {
        this.#mkBtn({
          x: 16, y: 1004, w: 688, h: 90, label: 'DISTRIBUISCI',
          sub: cr.ok ? `Puntata ${money(cr.total)}` : (cr.reason === 'funds' ? `Saldo insufficiente · ${money(cr.total)}` : 'Aggiungi le fiches per puntare'),
          fontSize: 24, tone: 'primary', enabled: cr.ok,
          onPress: () => this.#start({}),
        });
      }
      return;
    }

    if (r.phase === 'insurance') {
      const cost = r.insurance?.costCents ?? Math.floor(r.betCents / 2);
      const canPay = cost <= this.balance;
      this.#mkBtn({
        x: 16, y: 996, w: 339, h: 82, label: 'ASSICURAZIONE', sub: `${money(cost)} · paga 2 a 1`,
        fontSize: 19, tone: 'gold', enabled: canPay, onPress: () => this.#act('insure'),
      });
      this.#mkBtn({
        x: 365, y: 996, w: 339, h: 82, label: 'NO', sub: 'rinuncia all\'assicurazione',
        fontSize: 20, tone: 'ghost', onPress: () => this.#act('noinsure'),
      });
      return;
    }

    if (r.phase === 'player') {
      if (!this.revealed) {
        this.#mkBtn({ x: 16, y: 1004, w: 688, h: 78, label: 'CARTE IN ARRIVO…', tone: 'dark', enabled: false });
        return;
      }
      const h = r.hands?.[r.activeHand] ?? null;
      const canDouble = Boolean(h) && r.canDouble && h.betCents <= this.balance;
      const canSplit = Boolean(h) && r.canSplit && h.betCents <= this.balance;
      if (this.game === 'blackjack') {
        this.#mkBtn({ x: 16, y: 996, w: 339, h: 82, label: 'CARTA', sub: 'pesca una carta', fontSize: 22, tone: 'primary', onPress: () => this.#act('hit') });
        this.#mkBtn({ x: 365, y: 996, w: 339, h: 82, label: 'STAI', sub: 'mi fermo qui', fontSize: 22, tone: 'ghost', onPress: () => this.#act('stand') });
        if (r.canDouble || r.canSplit) {
          this.#mkBtn({
            x: 16, y: 1088, w: 339, h: 62, label: 'RADDOPPIA', sub: `altri ${money(h.betCents)}`, fontSize: 17,
            tone: 'gold', enabled: canDouble, onPress: () => this.#act('double'),
          });
          this.#mkBtn({
            x: 365, y: 1088, w: 339, h: 62, label: 'DIVIDI', sub: `altri ${money(h.betCents)}`, fontSize: 17,
            tone: 'gold', enabled: canSplit, onPress: () => this.#act('split'),
          });
        }
      } else {
        this.#mkBtn({ x: 16, y: 1004, w: 339, h: 84, label: 'CARTA', sub: 'pesca una carta', fontSize: 22, tone: 'primary', onPress: () => this.#act('card') });
        this.#mkBtn({ x: 365, y: 1004, w: 339, h: 84, label: 'STAI', sub: 'mi fermo qui', fontSize: 22, tone: 'ghost', onPress: () => this.#act('stand') });
      }
      return;
    }

    if (!this.revealed) {
      this.#mkBtn({ x: 16, y: 1004, w: 688, h: 78, label: 'IL BANCO GIOCA…', tone: 'dark', enabled: false });
      return;
    }

    if (this.balance < this.minBet) { this.#reloadRow(1004); return; }
    const nextReady = this.#cardReady();
    this.#mkBtn({
      x: 16, y: 1004, w: 688, h: 84, label: 'NUOVA MANO',
      sub: nextReady.ok ? `Puntata ${money(nextReady.total)}` : 'Aggiungi le fiches per puntare',
      fontSize: 24, tone: 'primary', enabled: nextReady.ok, onPress: () => this.#reset(),
    });
  }

  #baccaratControls() {
    const r = this.round;
    if (!r) {
      const total = this.#baccaratTotal();
      const zones = [
        { on: 'player', label: 'GIOCATORE', pay: 'vince il giocatore · paga 1 a 1' },
        { on: 'banker', label: 'BANCO', pay: 'vince il banco · paga 19 su 20' },
        { on: 'tie', label: 'PAREGGIO', pay: 'pareggio · paga 8 a 1' },
      ];
      const w = 222;
      zones.forEach((z, i) => {
        const staked = this.placed[z.on] > 0;
        this.#mkBtn({
          x: 16 + i * (w + 11), y: 950, w, h: 108, label: z.label, fontSize: z.label.length > 7 ? 19 : 23,
          sub: staked ? `${z.pay} · ${money(this.placed[z.on])}` : z.pay,
          tone: staked ? 'gold' : 'ghost',
          onPress: () => this.#addZone(z.on),
        });
      });

      const saved = this.#baccaratTotalOf(this.lastPlaced);
      this.#mkBtn({
        x: 16, y: 1164, w: 118, h: 80, label: '↶', sub: 'ultima', fontSize: 28, tone: 'ghost',
        enabled: total > 0, onPress: () => this.#undoLast(),
      });
      this.#mkBtn({
        x: 144, y: 1164, w: 378, h: 80, label: 'DISTRIBUISCI', sub: `Puntata ${money(total)}`,
        fontSize: 22, tone: 'primary', enabled: total > 0 && total <= this.balance,
        onPress: () => this.#start({}),
      });
      if (total === 0 && saved > 0 && saved <= this.balance) {
        this.#mkBtn({
          x: 532, y: 1164, w: 172, h: 80, label: 'RIPETI', sub: money(saved), fontSize: 19, tone: 'gold',
          onPress: () => this.#repeatLast(),
        });
      } else {
        this.#mkBtn({
          x: 532, y: 1164, w: 172, h: 80, label: 'ANNULLA', fontSize: 16, tone: 'ghost',
          enabled: total > 0,
          onPress: () => {
            this.placed = { player: 0, banker: 0, tie: 0 };
            this.placeLog = [];
            this.c3d?.clearChips({ toDealer: true });
            this.#render();
          },
        });
      }
      if (this.balance < this.minBet) this.#reloadRow(1262);
      return;
    }

    if (!this.revealed) {
      this.#mkBtn({ x: 16, y: 1150, w: 688, h: 78, label: 'CARTE IN ARRIVO…', tone: 'dark', enabled: false });
      return;
    }

    if (this.balance < this.minBet) { this.#reloadRow(1120); return; }
    const prev = this.#baccaratTotalOf(this.lastPlaced);
    if (prev > 0) {
      this.#mkBtn({
        x: 16, y: 1150, w: 432, h: 84, label: 'NUOVA MANO', fontSize: 22, tone: 'primary',
        onPress: () => this.#reset(),
      });
      this.#mkBtn({
        x: 458, y: 1150, w: 246, h: 84, label: 'RIPETI', sub: `${money(prev)}`, fontSize: 20, tone: 'gold',
        enabled: prev <= this.balance, onPress: () => this.#repeatBaccarat(),
      });
      return;
    }
    this.#mkBtn({
      x: 16, y: 1150, w: 688, h: 84, label: 'NUOVA MANO', fontSize: 24, tone: 'primary',
      onPress: () => this.#reset(),
    });
  }

  #rouletteControls() {
    const r = this.round;
    const Y = 1276;
    const H = 60;

    if (!r) {
      // Panno a pagine: numeri grandi 1-18 / 19-36 + puntate esterne.
      const total = this.#rouletteTotal();
      const tabs = [
        { key: 'p0', label: '0–18' },
        { key: 'p1', label: '19–36' },
        { key: 'outside', label: 'ESTERNI' },
      ];
      const tabW = 224;
      tabs.forEach((t, i) => {
        const on = this.rTab === t.key || (t.key === 'p0' && this.rTab === 'numbers');
        this.#mkBtn({
          x: 16 + i * (tabW + 8), y: 912, w: tabW, h: 40, label: t.label, fontSize: 16,
          tone: on ? 'gold' : 'ghost',
          onPress: () => { this.rTab = t.key; this.#render(); },
        });
      });

      if (this.rTab === 'outside') this.#rouletteOutsideGrid();
      else this.#rouletteNumberGrid();

      this.#mkBtn({
        x: 16, y: Y, w: 112, h: H, label: '↶', sub: 'ultima', fontSize: 28, tone: 'ghost',
        enabled: total > 0, onPress: () => this.#undoLast(),
      });
      this.#mkBtn({
        x: 136, y: Y, w: 372, h: H, label: 'GIRA LA RUOTA', sub: `Puntata ${money(total)}`,
        fontSize: 20, tone: 'primary', enabled: total > 0 && total <= this.balance,
        onPress: () => this.#start({}),
      });
      const saved = this.#rouletteTotalOf(this.lastBets);
      if (total === 0 && saved > 0 && saved <= this.balance) {
        this.#mkBtn({
          x: 516, y: Y, w: 188, h: H, label: 'RIPETI', sub: money(saved), fontSize: 17, tone: 'gold',
          onPress: () => this.#repeatLast(),
        });
      } else {
        this.#mkBtn({
          x: 516, y: Y, w: 188, h: H, label: 'PULISCI', fontSize: 16, tone: 'ghost',
          enabled: total > 0, onPress: () => this.#clearRoulette(),
        });
      }
      if (this.balance < this.minBet) this.#reloadRow(Y);
      return;
    }

    if (!this.revealed) {
      this.#mkBtn({ x: 16, y: Y, w: 688, h: H, label: 'LA PALLINA GIRA…', tone: 'dark', enabled: false });
      return;
    }

    if (this.balance < this.minBet) { this.#reloadRow(Y); return; }
    if (this.lastBets.length) {
      const prev = this.#rouletteTotalOf(this.lastBets);
      this.#mkBtn({
        x: 16, y: Y, w: 420, h: H, label: 'NUOVA PUNTATA', fontSize: 21, tone: 'primary',
        onPress: () => this.#reset(),
      });
      this.#mkBtn({
        x: 446, y: Y, w: 258, h: H, label: 'RIPETI', sub: money(prev), fontSize: 19, tone: 'gold',
        enabled: prev <= this.balance, onPress: () => this.#repeatLast(),
      });
      return;
    }
    this.#mkBtn({
      x: 16, y: Y, w: 688, h: H, label: 'NUOVA PUNTATA', fontSize: 21, tone: 'primary',
      onPress: () => this.#reset(),
    });
    return;
  }

  /* ── roulette: cronologia, panno, puntate ────────────────────────────── */

  #renderHistory() {
    if (!this.historyRow) return;
    this.historyRow.removeChildren().forEach((c) => {
      try { c.destroy({ children: true }); } catch { /* già distrutto */ }
    });
    if (!this.history.length || this.balance < this.minBet) return;

    const roulette = this.game === 'roulette';
    const cells = this.history.map((h) => {
      if (roulette) {
        const col = numColor(h) === 'red' ? 0x8f1f24 : numColor(h) === 'green' ? 0x1a6b3a : 0x1b1a20;
        return { label: String(h), fill: col, stroke: C.line, color: C.text };
      }
      if (h.tone === 'p') return { label: h.label, fill: 0x1c3554, stroke: 0x4f8fd6, color: 0xe6f2ff };
      if (h.tone === 'b') return { label: h.label, fill: 0x5a1b20, stroke: 0xd06060, color: 0xffe1e1 };
      if (h.tone === 't') return { label: h.label, fill: 0x1a5a34, stroke: 0x4fbf7a, color: 0xe2ffec };
      if (h.tone === 'win') return { label: h.label, fill: 0x3a2a10, stroke: C.gold, color: 0xffe9b0 };
      if (h.tone === 'lose') return { label: h.label, fill: 0x3a1418, stroke: 0xc05252, color: 0xffd6d6 };
      return { label: h.label, fill: C.panelAlt, stroke: C.line, color: C.text };
    });

    const n = cells.length;
    const w = 26;
    const gap = 4;
    const totalW = n * w + (n - 1) * gap;
    const startX = -totalW / 2 + w / 2;
    const legend = roulette
      ? 'ULTIMI NUMERI'
      : this.game === 'baccarat'
        ? 'ULTIMI ESITI · P PUNTO · B BANCO · T PAREGGIO'
        : 'ULTIMI ESITI · V VINTA · P PERSA · = PARI';
    const label = makeText(legend, { size: 9, fill: C.dimSoft, weight: '800', letterSpacing: 1, shadow: false });
    label.anchor.set(1, 0.5);
    label.position.set(-totalW / 2 - 8, 0);
    this.historyRow.addChild(label);
    cells.forEach((cell, i) => {
      const holder = new Container();
      const g = new Graphics();
      g.roundRect(-w / 2, -11, w, 22, 6).fill({ color: cell.fill }).stroke({ width: 1, color: cell.stroke });
      const t = makeText(cell.label, { size: 12, fill: cell.color, weight: '800', shadow: false });
      t.anchor.set(0.5);
      holder.addChild(g);
      holder.addChild(t);
      holder.position.set(startX + i * (w + gap), 0);
      this.historyRow.addChild(holder);
    });
  }

  /** Misure del panno della roulette (stesso ordine del tavolo vero). */
  #rg() {
    const x0 = 56, y0 = 966, cw = 50, ch = 58, gap = 4;
    const colX = (c) => x0 + c * (cw + gap) + cw / 2;
    const colB = (c) => x0 + c * (cw + gap) + cw + gap / 2;
    const rowY = (r) => y0 + r * (ch + gap) + ch / 2;
    const rowB = (r) => y0 + r * (ch + gap) + ch + gap / 2;
    const cellX = (c) => x0 + c * (cw + gap);
    const cellY = (r) => y0 + r * (ch + gap);
    return { x0, y0, cw, ch, gap, colX, colB, rowY, rowB, cellX, cellY };
  }

  /** Pallino sul panno: tocca per piazzare cavallo, terzina, carré o sestina. */
  #rouletteSpot(x, y, type, key, active = false) {
    const holder = new Container();
    const dot = new Graphics();
    const rad = active ? 6 : 4.5;
    dot.circle(0, 0, rad)
      .fill({ color: active ? 0xffdf8a : 0xf5e6b8, alpha: active ? 0.95 : 0.6 })
      .stroke({ width: 1, color: 0x2a1a08, alpha: 0.7 });
    holder.addChild(dot);
    holder.position.set(x, y);
    holder.eventMode = 'static';
    holder.cursor = 'pointer';
    holder.hitArea = new Rectangle(-11, -11, 22, 22);
    holder.on('pointertap', () => {
      if (this.busy) return;
      audio.play('click');
      this.#addRouletteBet(type, key);
    });
    this.controls.addChild(holder);
  }

  #rouletteNumberGrid() {
    // Pannello a pagine per il layout verticale: 7 colonne × 3 righe.
    // Pagina 1: 0–18 · Pagina 2: 19–36. Caselle grandi, facili da toccare.
    const page1 = this.rTab !== 'p1';
    const nums = page1
      ? Array.from({ length: 19 }, (_, i) => i)
      : Array.from({ length: 18 }, (_, i) => i + 19);
    const cols = 7;
    const gap = 6;
    const cw = Math.floor((688 - gap * (cols - 1)) / cols);
    const ch = 74;
    const y0 = 956;
    nums.forEach((n, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const staked = this.#rouletteStake('straight', String(n));
      const colr = numColor(n);
      const btn = new Button({
        width: cw, height: ch, radius: 12, label: String(n), fontSize: 20, weight: '800', bevel: true,
        fill: colr === 'green' ? 0x1a6b3a : colr === 'red' ? 0x8f1f24 : 0x1b1a20,
        stroke: colr === 'green' ? 0x2f9e58 : colr === 'red' ? 0xb33a40 : 0x3a3846,
        textColor: C.text,
        onPress: () => { if (this.busy) return; audio.play('click'); this.#addRouletteBet('straight', String(n)); },
      });
      if (staked) { btn._opts.fill = 0x5a3f12; btn._opts.stroke = 0xffd979; }
      btn.redraw();
      btn.setEnabled(!this.busy);
      btn.position.set(16 + col * (cw + gap), y0 + row * (ch + gap));
      this.#addAmt(btn, cw, ch, staked);
      this.controls.addChild(btn);
    });
  }

  #rouletteOutsideGrid() {
    const entries = [
      ['ROSSO', 'red', '', 0x8f1f24], ['NERO', 'black', '', 0x1b1a20], ['PARI', 'even', '', C.panelAlt],
      ['DISPARI', 'odd', '', C.panelAlt], ['MANQUE 1-18', 'low', '', C.panelAlt], ['PASSE 19-36', 'high', '', C.panelAlt],
      ['DOZZINA 1', 'dozen', '1', C.panelAlt], ['DOZZINA 2', 'dozen', '2', C.panelAlt], ['DOZZINA 3', 'dozen', '3', C.panelAlt],
      ['COLONNA 1', 'column', '1', C.panelAlt], ['COLONNA 2', 'column', '2', C.panelAlt], ['COLONNA 3', 'column', '3', C.panelAlt],
    ];
    const gap = 6;
    const bw = Math.floor((688 - gap * 2) / 3);
    const bh = 52;
    entries.forEach(([label, type, key, base], i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const staked = this.#rouletteStake(type, key);
      const btn = new Button({
        width: bw, height: bh, radius: 12, label, fontSize: 15, weight: '800', bevel: true,
        fill: base, stroke: 0x51416a, textColor: C.text,
        onPress: () => { if (this.busy) return; audio.play('click'); this.#addRouletteBet(type, key); },
      });
      btn._opts.fill = staked ? 0x5a3f12 : base;
      btn._opts.stroke = staked ? 0xffd979 : 0x51416a;
      btn.redraw();
      btn.setEnabled(!this.busy);
      btn.position.set(16 + col * (bw + gap), 956 + row * (bh + 6));
      this.#addAmt(btn, bw, bh, staked);
      this.controls.addChild(btn);
    });
  }
}
