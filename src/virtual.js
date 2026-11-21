/**
 * Virtual Football — partita 3D in stile sportsbook.
 *
 * Il client non decide niente: punteggio, minuto, quote e stato delle puntate
 * arrivano dal server. L'esito e' gia' scritto (impegnato con un hash) prima
 * che il mercato apra; qui si anima solo quello che il server racconta.
 *
 * La scena e' una vera prospettiva disegnata a mano: il campo e' un trapezio,
 * ogni punto (u, v) viene proiettato con la stessa funzione che usano i
 * giocatori e la palla, e le figure umane (gambe, maglia, braccia, testa) sono
 * ordinate per profondita'. Non ci sono puntini e non c'e' nessun asset di
 * terzi: tutto e' disegnato in codice.
 *
 * Se l'operatore ha un flusso video con licenza, basta impostare
 * `VITE_VIRTUAL_VIDEO_URL` nella build: il video copre l'area campo e la
 * scena 3D resta come fallback finche' il flusso non parte.
 */

import { Pitch3D } from './pitch3d.js';
import { MatchEngine } from './match-engine.js';
import { Container, Graphics, Rectangle } from 'pixi.js';

import { STAGE, money } from './config.js';
import { Button, makeText } from './ui.js';
import { audio } from './audio.js';
import { api } from './api.js';
import { bridge } from './bridge.js';

const C = {
  bg: 0x080b10,
  card: 0x111823,
  cardAlt: 0x16202c,
  line: 0x1f2c3a,
  text: 0xf2f7fb,
  dim: 0x8b9db0,
  dimSoft: 0x5f7183,
  accent: 0x18d06a,
  accentDark: 0x0d3d24,
  gold: 0xffcf5c,
  red: 0xff4d5e,
  live: 0xff2d55,
  skin: 0xe6b08a,
};

const BOX = {
  back: { x: 16, y: 16, s: 52 },
  mute: { x: 652, y: 16, s: 52 },
  balance: { x: 432, y: 16, w: 208, h: 52 },
  match: { x: 16, y: 88, w: 688, h: 152 },
  // striscia eventi (in corso + prossimi) fra tabellone e campo
  events: { y: 248, h: 36, gap: 6 },
  view: { x: 16, y: 292, w: 688, h: 334 },
  tabs: { y: 634, h: 44, gap: 6 },
  mhead: { y: 692 },
  rows: { y: 712, x: 16, w: 688, gap: 6 },
  slip: { x: 16, y: 1124, w: 688, h: 214 },
  footer: { y: 1352 },
};

/** Prospettiva: bordo lontano (v=0) stretto, bordo vicino (v=1) largo. */
const PROJ = {
  farY: 318,
  nearY: 604,
  farX0: 188,
  farX1: 532,
  nearX0: 30,
  nearX1: 690,
};

const TABS = [
  { key: 'oneX2', label: '1X2' },
  { key: 'dc', label: 'DOPPIA CHANCE' },
  { key: 'ou', label: 'GOL 2,5' },
  { key: 'combo', label: 'COMBO' },
];

const SUBS = {
  '1': 'Vittoria casa',
  X: 'Pareggio',
  '2': 'Vittoria ospite',
  '1X': 'Casa o pareggio',
  '12': 'Casa o ospite',
  X2: 'Pareggio o ospite',
  O: 'Almeno 3 gol',
  U: 'Massimo 2 gol',
};

const fmtOdds = (x1000) => (x1000 / 1000).toFixed(2).replace('.', ',');
const pad2 = (n) => String(n).padStart(2, '0');
const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
};
const lerp = (a, b, t) => a + (b - a) * t;

/** RNG deterministico: la folla dello stadio uguale a ogni caricamento. */
const seeded = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const comboLabel = (key) => {
  const [dc, line] = key.split('+');
  return `${dc} & ${line === 'O' ? 'OVER' : 'UNDER'} 2,5`;
};

/** Hash stabile del round: tutti i client generano la stessa partita. */
const hashSeed = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const mulberry32 = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** 1250 → "12,50" (testo del campo importo). */
const amountText = (cents) => (cents / 100).toFixed(2).replace('.', ',');

/**
 * Legge quello che scrive il cliente: "12,5" → 1250, "1.250" → 125000,
 * "12.50" → 1250. Restituisce null se non c'è un numero.
 */
const parseStake = (raw) => {
  let s = String(raw ?? '').replace(/[^\d.,]/g, '');
  if (!s) return null;
  const comma = s.lastIndexOf(',');
  if (comma >= 0) {
    s = `${s.slice(0, comma).replace(/[.,]/g, '')}.${s.slice(comma + 1).replace(/[.,]/g, '')}`;
  } else if (!(/\.\d{1,2}$/.test(s) && (s.match(/\./g) ?? []).length === 1)) {
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
};

export class VirtualGame {
  constructor(app, session, { onExit } = {}) {
    this.app = app;
    this.onExit = onExit;
    this.sessionId = session.sessionId;
    this.cfg = session.game ?? {};
    this.balance = session.balanceCents ?? 0;
    this.stake = this.cfg.defaultBet ?? 200;
    this.betOptions = this.cfg.betOptions ?? [100, 200, 500, 1000, 2000, 5000];
    this.minStake = this.cfg.minStakeCents ?? 50;
    this.maxStake = this.cfg.maxStakeCents ?? 50000;
    this.stakeStep = this.cfg.stakeStepCents ?? 50;

    this.state = null;
    this.engine = new MatchEngine();
    /** Eventi prenotabili: partita in corso + prossime programmate. */
    this.events = [];
    this.viewId = null;
    this.roundKey = null;
    this.teamsKey = null;
    this.fetchedAt = performance.now();
    this.dead = false;
    this.busy = false;
    this.time = 0;
    this.goals = 0;
    this.picks = [];
    this.tab = 'oneX2';
    this.rows = {};
    this.kit = {
      home: { shirt: 0xffffff, shorts: 0x1b2733, socks: 0xffffff },
      away: { shirt: 0xffffff, shorts: 0x1b2733, socks: 0xffffff },
    };

    bridge.balance(this.balance);
  }

  async init() {
    this.#buildShell();
    this.#buildMatch();
    this.#buildView();
    this.#mountPitch3D();
    this.#buildEvents();
    this.#buildTabs();
    this.#buildSlip();
    this.#mountVideo();

    this._tick = (ticker) => {
      const dt = Math.min(80, ticker.deltaMS) / 1000;
      this.time += dt;
      this.#animate(dt);
      this.#tickClock();
    };
    this.app.ticker.add(this._tick);

    await this.#poll(true);
    this.pollTimer = setInterval(() => this.#poll(), 800);
  }

  destroy() {
    this.dead = true;
    clearInterval(this.pollTimer);
    if (this._tick) this.app.ticker.remove(this._tick);
    window.removeEventListener('resize', this._placeVideo);
    window.removeEventListener('resize', this._placePitch);
    window.removeEventListener('resize', this._placeInput);
    clearInterval(this._placeTimer);
    clearInterval(this._placeInputTimer);
    this.stakeInput?.remove();
    this.stakeInput = null;
    this.videoEl?.remove();
    this.videoEl = null;
    this.pitch3d?.destroy();
    this.pitch3d = null;
    this.app.stage.removeChildren().forEach((c) => {
      try { c.destroy({ children: true }); } catch { /* gia' distrutto */ }
    });
  }

  // ── rete ────────────────────────────────────────────────────────────────
  async #poll(first = false) {
    if (this.dead) return;
    try {
      const s = await api.virtualState(this.sessionId);
      if (this.dead) return;
      this.fetchedAt = performance.now();
      this.#apply(s);
      if (first) this.#toast('Tocca una quota per aggiungerla alla boleta', 'dim');
    } catch (err) {
      if (!this.dead) this.#toast(err?.message ?? 'Connessione persa', 'warn');
    }
  }

  async #confirm() {
    if (this.busy) return;
    if (!this.picks.length) return;
    if (!this.#isOpen()) {
      this.#toast('Mercato chiuso: la partita e\' iniziata', 'warn');
      audio.play('stop');
      return;
    }

    const total = this.stake * this.picks.length;
    if (total > this.balance) {
      this.#toast('Saldo insufficiente per questa boleta', 'warn');
      audio.play('stop');
      return;
    }

    this.busy = true;
    const picks = [...this.picks];
    let placed = 0;
    try {
      for (const p of picks) {
        const r = await api.virtualBet(this.sessionId, p.market, p.key, this.stake, p.roundId);
        this.balance = r.balanceCents;
        bridge.balance(this.balance);
        placed += 1;
      }
      this.picks = [];
      audio.play('coin');
      this.#toast(`${placed} ${placed === 1 ? 'giocata piazzata' : 'giocate piazzate'} · ${money(total)}`, 'ok');
      await this.#poll();
    } catch (err) {
      this.picks = picks.slice(placed);
      const closed = err?.code === 'BETS_CLOSED' || (err?.status === 409 && err?.code !== 'SUSPENDED');
      if (Number.isFinite(err?.maxStakeCents)) this.#setStake(err.maxStakeCents);
      this.#toast(closed ? 'Mercato chiuso: partita in corso' : (err?.message ?? 'Puntata rifiutata'), 'warn');
      audio.play('stop');
      await this.#poll();
    } finally {
      this.busy = false;
      this.#refreshBalance();
      this.#paintRows();
      this.#renderSlip(this.state);
    }
  }

  // ── shell: barra alta + sfondo ──────────────────────────────────────────
  #buildShell() {
    const bg = new Graphics();
    // lo sfondo lascia un buco sull'area campo: lì sotto c'è il canvas 3D
    const v = BOX.view;
    bg.rect(0, 0, STAGE.w, v.y).fill({ color: C.bg });
    bg.rect(0, v.y + v.h, STAGE.w, STAGE.h - v.y - v.h).fill({ color: C.bg });
    bg.rect(0, v.y, v.x, v.h).fill({ color: C.bg });
    bg.rect(v.x + v.w, v.y, STAGE.w - v.x - v.w, v.h).fill({ color: C.bg });
    bg.rect(0, 0, STAGE.w, 84).fill({ color: 0x0c131b });
    bg.rect(0, 83, STAGE.w, 1).fill({ color: C.line });
    this.app.stage.addChild(bg);

    this.backButton = new Button({
      width: BOX.back.s, height: BOX.back.s, radius: 14, label: '‹', fontSize: 30, circular: false,
      fill: 0x18232f, stroke: 0x263646, textColor: C.text,
      onPress: () => { audio.play('click'); this.onExit?.(); },
    });
    this.backButton.position.set(BOX.back.x, BOX.back.y);
    this.app.stage.addChild(this.backButton);

    const brand = makeText('VIRTUAL', { size: 27, fill: C.text, weight: '800', letterSpacing: 1.5, shadow: false });
    brand.anchor.set(0, 0.5);
    brand.position.set(82, 34);
    this.app.stage.addChild(brand);

    const sub = makeText('SPORTSBOOK · CALCIO', { size: 10, fill: C.dim, weight: '700', letterSpacing: 2.4, shadow: false });
    sub.anchor.set(0, 0.5);
    sub.position.set(84, 56);
    this.app.stage.addChild(sub);

    const pill = new Graphics();
    pill.roundRect(BOX.balance.x, BOX.balance.y, BOX.balance.w, BOX.balance.h, 14)
      .fill({ color: 0x18232f }).stroke({ width: 1, color: 0x2a3a4c });
    this.app.stage.addChild(pill);

    const lbl = makeText('SALDO', { size: 10, fill: C.dim, weight: '800', letterSpacing: 1.6, shadow: false });
    lbl.anchor.set(1, 0.5);
    lbl.position.set(BOX.balance.x + BOX.balance.w - 16, 33);
    this.app.stage.addChild(lbl);

    this.balanceText = makeText(money(this.balance), { size: 22, fill: C.accent, weight: '800', shadow: false });
    this.balanceText.anchor.set(1, 0.5);
    this.balanceText.position.set(BOX.balance.x + BOX.balance.w - 16, 55);
    this.app.stage.addChild(this.balanceText);

    this.muteButton = new Button({
      width: BOX.mute.s, height: BOX.mute.s, radius: 14, label: '♪', fontSize: 22,
      fill: 0x18232f, stroke: 0x263646, textColor: C.text,
      onPress: () => {
        const muted = audio.toggleMute();
        this.muteButton.setLabel(muted ? '✕' : '♪');
      },
    });
    this.muteButton.position.set(BOX.mute.x, BOX.mute.y);
    this.app.stage.addChild(this.muteButton);

    // toast sopra il campo: non copre mai quote o boleta
    this.toastText = makeText('', { size: 15, fill: C.text, weight: '700', shadow: false });
    this.toastText.anchor.set(0.5);
    this.toastText.position.set(STAGE.w / 2, 268);
    this.app.stage.addChild(this.toastText);

    this.footerText = makeText('QUOTE DAL MODELLO · ESITO DECISO PRIMA DELLE PUNTATE', {
      size: 10, fill: C.dimSoft, weight: '700', letterSpacing: 1.6, shadow: false,
    });
    this.footerText.anchor.set(0.5);
    this.footerText.position.set(STAGE.w / 2, BOX.footer.y);
    this.app.stage.addChild(this.footerText);
  }

  #refreshBalance() {
    this.balanceText.text = money(this.balance);
  }

  // ── scheda partita ─────────────────────────────────────────────────────
  #buildMatch() {
    const m = BOX.match;
    const card = new Graphics();
    card.roundRect(m.x, m.y, m.w, m.h, 16).fill({ color: C.card }).stroke({ width: 1, color: C.line });
    this.app.stage.addChild(card);

    this.leagueText = makeText('', { size: 11, fill: C.dim, weight: '800', letterSpacing: 1.8, shadow: false });
    this.leagueText.anchor.set(0, 0.5);
    this.leagueText.position.set(m.x + 18, m.y + 22);
    this.app.stage.addChild(this.leagueText);

    this.statePill = new Graphics();
    this.app.stage.addChild(this.statePill);
    this.stateText = makeText('', { size: 12, fill: C.text, weight: '800', letterSpacing: 1, shadow: false });
    this.stateText.anchor.set(0.5, 0.5);
    this.stateText.position.set(m.x + m.w - 60, m.y + 22);
    this.app.stage.addChild(this.stateText);

    this.homeBadge = new Graphics();
    this.app.stage.addChild(this.homeBadge);
    this.homeInit = makeText('', { size: 12, fill: 0xffffff, weight: '800', shadow: false });
    this.homeInit.anchor.set(0.5);
    this.homeInit.position.set(m.x + 40, m.y + 74);
    this.app.stage.addChild(this.homeInit);

    this.awayBadge = new Graphics();
    this.app.stage.addChild(this.awayBadge);
    this.awayInit = makeText('', { size: 12, fill: 0xffffff, weight: '800', shadow: false });
    this.awayInit.anchor.set(0.5);
    this.awayInit.position.set(m.x + m.w - 40, m.y + 74);
    this.app.stage.addChild(this.awayInit);

    this.homeName = makeText('', { size: 21, fill: C.text, weight: '800', shadow: false });
    this.homeName.anchor.set(0, 0.5);
    this.homeName.position.set(m.x + 64, m.y + 74);
    this.app.stage.addChild(this.homeName);

    this.awayName = makeText('', { size: 21, fill: C.text, weight: '800', shadow: false });
    this.awayName.anchor.set(1, 0.5);
    this.awayName.position.set(m.x + m.w - 64, m.y + 74);
    this.app.stage.addChild(this.awayName);

    this.scoreText = makeText('0 - 0', { size: 42, fill: C.text, weight: '800', shadow: false });
    this.scoreText.anchor.set(0.5);
    this.scoreText.position.set(STAGE.w / 2, m.y + 72);
    this.app.stage.addChild(this.scoreText);

    this.clockText = makeText('', { size: 12, fill: C.gold, weight: '800', letterSpacing: 1.4, shadow: false });
    this.clockText.anchor.set(0.5);
    this.clockText.position.set(STAGE.w / 2, m.y + 104);
    this.app.stage.addChild(this.clockText);

    this.barBg = new Graphics();
    this.barBg.roundRect(m.x + 18, m.y + 126, m.w - 36, 6, 3).fill({ color: 0x1c2836 });
    this.app.stage.addChild(this.barBg);
    this.barFill = new Graphics();
    this.app.stage.addChild(this.barFill);
    this.barFull = m.w - 36;
  }

  // ── campo 3D ────────────────────────────────────────────────────────────
  #buildView() {
    const v = BOX.view;

    // Qui non si disegna il campo: sotto il canvas di Pixi c'è la scena 3D
    // (three.js). Restano solo cornice e sovrimpressioni: badge LIVE, score
    // bug, flash del gol, cartello finale.
    const frame = new Graphics();
    frame.roundRect(v.x - 1, v.y - 1, v.w + 2, v.h + 2, 17).stroke({ width: 2, color: 0x1d2c38 });
    this.app.stage.addChild(frame);

    // vignettatura + badge LIVE sopra il campo
    const veil = new Graphics();
    veil.rect(v.x, v.y, v.w, 46).fill({ color: 0x05080c, alpha: 0.55 });
    veil.rect(v.x, v.y + v.h - 34, v.w, 34).fill({ color: 0x05080c, alpha: 0.45 });
    this.app.stage.addChild(veil);

    this.livePill = new Graphics();
    this.app.stage.addChild(this.livePill);
    this.liveText = makeText('', { size: 11, fill: C.text, weight: '800', letterSpacing: 1.4, shadow: false });
    this.liveText.anchor.set(0, 0.5);
    this.liveText.position.set(v.x + 32, v.y + 22);
    this.app.stage.addChild(this.liveText);

    // score bug in basso, come nelle dirette: crest colorati, sigle, punteggio
    const bw = 240;
    const bx = STAGE.w / 2 - bw / 2;
    const by = v.y + v.h - 68;
    this.bug = { x: bx, y: by, w: bw };

    this.bugCard = new Graphics();
    this.bugCard.roundRect(bx, by, bw, 58, 14)
      .fill({ color: 0x05090d, alpha: 0.9 })
      .stroke({ width: 1, color: 0x22303c, alpha: 0.9 });
    this.app.stage.addChild(this.bugCard);

    this.bugHome = new Graphics();
    this.app.stage.addChild(this.bugHome);
    this.bugAway = new Graphics();
    this.app.stage.addChild(this.bugAway);

    this.bugText = makeText('', { size: 19, fill: C.text, weight: '800', letterSpacing: 0.6, shadow: false });
    this.bugText.anchor.set(0.5);
    this.bugText.position.set(STAGE.w / 2, by + 21);
    this.app.stage.addChild(this.bugText);

    this.bugDots = new Graphics();
    this.app.stage.addChild(this.bugDots);

    // flash gol
    this.flashRect = new Graphics();
    this.flashRect.rect(v.x, v.y + 46, v.w, v.h - 80).fill({ color: 0xffffff, alpha: 0.12 });
    this.flashRect.alpha = 0;
    this.app.stage.addChild(this.flashRect);

    this.goalText = makeText('GOL!', { size: 52, fill: C.gold, weight: '800' });
    this.goalText.anchor.set(0.5);
    this.goalText.position.set(STAGE.w / 2, v.y + v.h / 2 - 10);
    this.goalText.alpha = 0;
    this.app.stage.addChild(this.goalText);

    // sovrapposizione risultato finale
    this.resultCard = new Container();
    const rc = new Graphics();
    rc.roundRect(v.x + 60, v.y + v.h / 2 - 66, v.w - 120, 132, 16)
      .fill({ color: 0x050a0e, alpha: 0.93 })
      .stroke({ width: 1.5, color: C.accent, alpha: 0.55 });
    this.resultCard.addChild(rc);

    this.resultTitle = makeText('', { size: 40, fill: C.text, weight: '800', shadow: false });
    this.resultTitle.anchor.set(0.5);
    this.resultTitle.position.set(STAGE.w / 2, v.y + v.h / 2 - 30);
    this.resultCard.addChild(this.resultTitle);

    this.resultSub = makeText('', { size: 14, fill: C.gold, weight: '700', shadow: false });
    this.resultSub.anchor.set(0.5);
    this.resultSub.position.set(STAGE.w / 2, v.y + v.h / 2 + 6);
    this.resultCard.addChild(this.resultSub);

    this.resultNext = makeText('', { size: 13, fill: C.dim, weight: '700', letterSpacing: 1, shadow: false });
    this.resultNext.anchor.set(0.5);
    this.resultNext.position.set(STAGE.w / 2, v.y + v.h / 2 + 32);
    this.resultCard.addChild(this.resultNext);

    this.resultCard.visible = false;
    this.app.stage.addChild(this.resultCard);
  }

  

  #setTeams(t) {
    const changed = this.homeId !== t.home.id || this.awayId !== t.away.id;
    this.homeId = t.home.id;
    this.awayId = t.away.id;

    const m = BOX.match;
    this.homeName.text = t.home.name.toUpperCase();
    this.awayName.text = t.away.name.toUpperCase();
    this.homeInit.text = t.home.short;
    this.awayInit.text = t.away.short;

    this.homeBadge.clear().circle(m.x + 40, m.y + 74, 19).fill({ color: t.home.color });
    this.homeBadge.circle(m.x + 40, m.y + 74, 19).stroke({ width: 1.5, color: 0x0b1119, alpha: 0.6 });
    this.awayBadge.clear().circle(m.x + m.w - 40, m.y + 74, 19).fill({ color: t.away.color });
    this.awayBadge.circle(m.x + m.w - 40, m.y + 74, 19).stroke({ width: 1.5, color: 0x0b1119, alpha: 0.6 });

    this.kit.home = { shirt: t.home.color, shorts: t.home.shorts ?? 0x111a24, socks: t.home.color };
    this.kit.away = { shirt: t.away.color, shorts: t.away.shorts ?? 0x111a24, socks: t.away.color };

    const key = `${t.home.id}|${t.away.id}`;
    if (key !== this.teamsKey) {
      this.teamsKey = key;
      this.engine.reset();
    }
    this.pitch3d?.setTeams(t, this.kit);

    // al primo stato il canvas 3D può non essere ancora montato
    if (this.pitch3d && !this._teamsPushed) {
      this._teamsPushed = true;
      this.pitch3d.setTeams(t, this.kit);
    }
  }

  /** Monta il canvas three.js nell'area campo, sotto il canvas di Pixi. */
  #mountPitch3D() {
    const host = document.getElementById('stage') ?? document.body;
    try {
      this.pitch3d = new Pitch3D({ width: BOX.view.w, height: BOX.view.h, view: BOX.view });
    } catch (err) {
      console.warn('[virtual] campo 3D non disponibile', err);
      this.pitch3d = null;
      return;
    }

    host.appendChild(this.pitch3d.canvas);
    this.app.canvas.style.position = 'relative';
    this.app.canvas.style.zIndex = '3';

    this._placePitch = () => {
      const r = this.app.canvas.getBoundingClientRect();
      if (!r.width) return;
      const key = `${Math.round(r.left)}|${Math.round(r.top)}|${Math.round(r.width)}|${Math.round(r.height)}`;
      if (key === this._pitchKey) return;
      this._pitchKey = key;
      this.pitch3d?.place(r);
    };

    // lo stage viene mostrato e scalato dopo il mount: riallineiamo il canvas
    // quando il rettangolo cambia davvero (costo zero se è stabile)
    this._placePitch();
    requestAnimationFrame(() => this._placePitch());
    setTimeout(() => this._placePitch(), 120);
    setTimeout(() => this._placePitch(), 500);
    window.addEventListener('resize', this._placePitch);
    this._placeTimer = setInterval(() => this._placePitch(), 400);

    if (this.state?.teams) this.pitch3d.setTeams(this.state.teams, this.kit);
  }

  // ── eventi: uno in corso, due gia' programmati ──────────────────────────
  #event(id = this.viewId) {
    return this.events.find((e) => e.id === id) ?? this.events[0] ?? null;
  }

  /** Mercati dell'evento selezionato (non necessariamente quello in campo). */
  #marketsOf(id = this.viewId) {
    return this.#event(id)?.markets ?? this.state?.markets ?? {};
  }

  /** Le scommesse su questo evento sono ancora aperte? */
  #isOpen(id = this.viewId) {
    return this.#event(id)?.phase === 'betting';
  }

  #buildEvents() {
    this.eventChips = [];
    const w = (688 - BOX.events.gap * 2) / 3 - 2;
    for (let i = 0; i < 3; i++) {
      const node = new Container();
      node.eventMode = 'static';
      node.cursor = 'pointer';
      node.hitArea = new Rectangle(0, 0, w, BOX.events.h);
      node.position.set(16 + i * (w + BOX.events.gap), BOX.events.y);

      const bg = new Graphics();
      node.addChild(bg);

      const name = makeText('', { size: 13, fill: C.text, weight: '800', shadow: false });
      name.anchor.set(0, 0.5);
      name.position.set(12, BOX.events.h / 2 - 6);
      node.addChild(name);

      const sub = makeText('', { size: 10, fill: C.dim, weight: '700', letterSpacing: 0.6, shadow: false });
      sub.anchor.set(0, 0.5);
      sub.position.set(12, BOX.events.h / 2 + 9);
      node.addChild(sub);

      node.on('pointertap', () => {
        const ev = this.events[i];
        if (!ev) return;
        this.viewId = ev.id;
        audio.play('click');
        this.#renderEvents();
        this.#syncTabs();
        this.#paintRows();
        this.#renderSlip(this.state);
      });

      this.app.stage.addChild(node);
      this.eventChips.push({ node, bg, name, sub, w });
    }
  }

  /** Nome squadre + stato/contdown su ogni pastiglia. */
  #renderEvents() {
    const now = Date.now();
    this.events.forEach((ev, i) => {
      const chip = this.eventChips[i];
      if (!chip) return;
      const on = ev.id === this.viewId;
      const open = ev.phase === 'betting';

      chip.bg.clear()
        .roundRect(0, 0, chip.w, BOX.events.h, 10)
        .fill({ color: on ? C.accentDark : C.card })
        .stroke({ width: on ? 1.6 : 1, color: on ? C.accent : C.line });

      chip.name.text = `${ev.teams.home.short} - ${ev.teams.away.short}`;
      chip.name.style.fill = on ? C.text : C.dim;

      if (ev.phase === 'live') {
        const m = Math.min(90, Math.floor(((Date.now() - ev.kickoffAt) / Math.max(1, ev.endsAt - ev.kickoffAt)) * 90));
        chip.sub.text = `LIVE ${m}'  ·  ${ev.score.home}-${ev.score.away}`;
        chip.sub.style.fill = C.live;
      } else if (open) {
        chip.sub.text = `TRA ${clock(ev.kickoffAt - now)}`;
        chip.sub.style.fill = C.accent;
      } else {
        chip.sub.text = `FINIT ${ev.score.home}-${ev.score.away}`;
        chip.sub.style.fill = C.dimSoft;
      }
      chip.node.cursor = open ? 'pointer' : 'default';
    });
  }

  // ── tab mercati ─────────────────────────────────────────────────────────
  #buildTabs() {
    const n = TABS.length;
    const gap = BOX.tabs.gap;
    const w = (688 - gap * (n - 1)) / n;
    this.tabButtons = TABS.map((t, i) => {
      const btn = new Button({
        width: w, height: BOX.tabs.h, radius: 10, label: t.label, fontSize: 15,
        fill: C.card, stroke: C.line, textColor: C.dim,
        onPress: () => {
          this.tab = t.key;
          audio.play('click');
          this.#syncTabs();
        },
      });
      btn.position.set(16 + i * (w + gap), BOX.tabs.y);
      this.app.stage.addChild(btn);
      return { btn, key: t.key };
    });

    this.marketTitle = makeText('', { size: 11, fill: C.dim, weight: '800', letterSpacing: 2, shadow: false });
    this.marketTitle.anchor.set(0, 0.5);
    this.marketTitle.position.set(18, BOX.mhead.y);
    this.app.stage.addChild(this.marketTitle);

    this.marketStatus = makeText('', { size: 11, fill: C.accent, weight: '800', letterSpacing: 1.6, shadow: false });
    this.marketStatus.anchor.set(1, 0.5);
    this.marketStatus.position.set(702, BOX.mhead.y);
    this.app.stage.addChild(this.marketStatus);

    // mercati in evidenza: riempiono lo spazio sotto le righe e portano al tab
    this.othersTitle = makeText('ALTRI MERCATI', { size: 11, fill: C.dim, weight: '800', letterSpacing: 2, shadow: false });
    this.othersTitle.anchor.set(0, 0.5);
    this.othersTitle.visible = false;
    this.app.stage.addChild(this.othersTitle);

    this.othersTiles = {};
    for (const t of TABS) {
      const node = new Container();
      node.eventMode = 'static';
      node.cursor = 'pointer';
      node.hitArea = new Rectangle(0, 0, BOX.rows.w, 46);
      const bg = new Graphics();
      bg.roundRect(0, 0, BOX.rows.w, 46, 11).fill({ color: C.card }).stroke({ width: 1, color: C.line });
      node.addChild(bg);

      const name = makeText(t.label, { size: 14, fill: C.text, weight: '800', letterSpacing: 0.6, shadow: false });
      name.anchor.set(0, 0.5);
      name.position.set(16, 23);
      node.addChild(name);

      const odds = makeText('', { size: 13, fill: C.gold, weight: '700', shadow: false });
      odds.anchor.set(1, 0.5);
      odds.position.set(BOX.rows.w - 34, 23);
      node.addChild(odds);

      const chev = makeText('›', { size: 22, fill: C.dim, weight: '700', shadow: false });
      chev.anchor.set(1, 0.5);
      chev.position.set(BOX.rows.w - 12, 21);
      node.addChild(chev);

      node.on('pointertap', () => {
        this.tab = t.key;
        audio.play('click');
        this.#syncTabs();
      });
      node.visible = false;
      this.app.stage.addChild(node);
      this.othersTiles[t.key] = { node, name, odds };
    }
    this.rowsHeight = {};

    this.panels = {};
    for (const t of TABS) {
      const panel = new Container();
      panel.position.set(BOX.rows.x, BOX.rows.y);
      this.app.stage.addChild(panel);
      this.panels[t.key] = panel;
    }
  }

  #syncTabs() {
    for (const { btn, key } of this.tabButtons) {
      const on = key === this.tab;
      btn._opts.fill = on ? 0x1a4230 : C.card;
      btn._opts.stroke = on ? C.accent : C.line;
      btn._opts.textColor = on ? C.text : C.dim;
      btn.label.style.fill = on ? C.text : C.dim;
      btn.redraw();
    }
    for (const [key, panel] of Object.entries(this.panels)) panel.visible = key === this.tab;

    const names = {
      oneX2: 'ESITO FINALE · 1X2',
      dc: 'DOPPIA CHANCE',
      ou: 'TOTALE GOL 2,5',
      combo: 'COMBO · DOPPIA CHANCE + TOTALE',
    };
    const ev = this.#event();
    const tag = ev ? ` · ${ev.teams.home.short}-${ev.teams.away.short}` : '';
    this.marketTitle.text = `${names[this.tab] ?? ''}${tag}`;
    this.#renderOthers();
  }

  /** Righe quota: etichetta a sinistra, box quota a destra (stile book). */
  #buildRows() {
    const s = this.state;
    if (!s || this.rowsBuilt) return;
    this.rowsBuilt = true;

    const markets = this.#marketsOf();
    for (const t of TABS) {
      const group = markets[t.key];
      if (!group) continue;
      const panel = this.panels[t.key];
      const h = t.key === 'combo' ? 62 : 66;
      const list = [];

      group.selections.forEach((sel, i) => {
        const y = i * (h + BOX.rows.gap);
        const node = new Container();
        node.eventMode = 'static';
        node.cursor = 'pointer';
        node.hitArea = new Rectangle(0, 0, BOX.rows.w, h);
        node.position.set(0, y);
        panel.addChild(node);

        const bg = new Graphics();
        node.addChild(bg);

        const label = sel.label;
        const name = t.key === 'combo' ? comboLabel(sel.key) : label;
        const sub = t.key === 'combo' ? 'Doppia chance + totale' : (SUBS[sel.key] ?? '');

        const nameText = makeText(name, { size: 19, fill: C.text, weight: '700', shadow: false });
        nameText.anchor.set(0, 0.5);
        nameText.position.set(18, h / 2 - 9);
        node.addChild(nameText);

        const subText = makeText(sub, { size: 12, fill: C.dim, weight: '600', shadow: false });
        subText.anchor.set(0, 0.5);
        subText.position.set(18, h / 2 + 12);
        node.addChild(subText);

        const chip = new Graphics();
        node.addChild(chip);

        const oddsText = makeText(fmtOdds(sel.odds), { size: 22, fill: C.gold, weight: '800', shadow: false });
        oddsText.anchor.set(0.5);
        oddsText.position.set(BOX.rows.w - 84, h / 2);
        node.addChild(oddsText);

        const row = { market: t.key, key: sel.key, h, node, bg, chip, nameText, subText, oddsText, baseSub: sub };
        node.on('pointertap', () => this.#togglePick(row));
        list.push(row);
        this.#paintRow(row);
      });

      this.rows[t.key] = list;
      this.rowsHeight[t.key] = group.selections.length * (h + BOX.rows.gap) - BOX.rows.gap;
    }
  }

  /**
   * Sotto le righe del tab attivo restano dei pixel: ci mettiamo gli altri
   * mercati in forma compatta (nome + quote), che portano al tab relativo.
   */
  #renderOthers() {
    const s = this.state;
    if (!s) return;

    const startY = BOX.rows.y + (this.rowsHeight[this.tab] ?? 0) + 22;
    const limit = BOX.slip.y - 8;
    const list = TABS.filter((t) => t.key !== this.tab);
    const short = (market, sel) => {
      if (market !== 'ou') return sel.key;
      return sel.key === 'O' ? 'OVER' : 'UNDER';
    };

    let y = startY + 20;
    let shown = 0;
    for (const t of list) {
      const tile = this.othersTiles[t.key];
      if (!tile) continue;
      const fits = y + 46 <= limit;
      tile.node.visible = fits;
      if (!fits) continue;

      const sels = this.#marketsOf()[t.key]?.selections ?? [];
      tile.name.text = t.label;
      tile.odds.text = sels.length > 3
        ? `${sels.length} esiti`
        : sels.map((x) => `${short(t.key, x)} ${fmtOdds(x.odds)}`).join('   ·   ');
      tile.node.position.set(BOX.rows.x, y);
      y += 52;
      shown += 1;
    }

    this.othersTitle.visible = shown > 0;
    this.othersTitle.position.set(BOX.rows.x + 2, startY);
  }

  #paintRow(row) {
    const ev = this.#event();
    const sel = this.#marketsOf()[row.market]?.selections?.find((x) => x.key === row.key) ?? null;
    const selected = this.picks.some(
      (p) => p.roundId === this.viewId && p.market === row.market && p.key === row.key,
    );
    const suspended = Boolean(sel?.suspended);
    const open = this.#isOpen();

    if (sel) row.oddsText.text = fmtOdds(sel.odds);
    row.oddsText.style.fill = suspended ? C.dimSoft : open ? (selected ? C.text : C.gold) : C.dimSoft;
    row.subText.text = suspended ? 'SOSPESA · LIMITE DEL BANCO' : row.baseSub;
    row.evTag = ev ? `${ev.teams.home.short}-${ev.teams.away.short}` : '';
    const w = BOX.rows.w;
    const h = row.h;
    const chipW = 108;

    row.bg.clear();
    row.bg.roundRect(0, 0, w, h, 12)
      .fill({ color: selected ? C.accentDark : C.card })
      .stroke({ width: selected ? 1.6 : 1, color: selected ? C.accent : C.line });
    if (selected) row.bg.roundRect(0, 0, 4, h, 2).fill({ color: C.accent });

    row.chip.clear();
    row.chip.roundRect(w - chipW - 14, (h - 42) / 2, chipW, 42, 10)
      .fill({ color: selected ? 0x134a2c : C.cardAlt })
      .stroke({ width: 1, color: selected ? C.accent : 0x26384a });

    row.nameText.style.fill = open ? C.text : C.dim;
    row.subText.style.fill = open && !suspended ? C.dim : C.dimSoft;
    row.node.cursor = open && !suspended ? 'pointer' : 'default';
  }

  #paintRows() {
    for (const list of Object.values(this.rows)) for (const row of list) this.#paintRow(row);
  }

  #togglePick(row) {
    const ev = this.#event();
    if (!ev || !this.#isOpen()) {
      this.#toast(ev && ev.phase === 'live'
        ? 'Mercato chiuso: la partita e\' iniziata'
        : 'Mercato chiuso per questo evento', 'warn');
      audio.play('stop');
      return;
    }

    const i = this.picks.findIndex(
      (p) => p.roundId === this.viewId && p.market === row.market && p.key === row.key,
    );
    if (i >= 0) {
      this.picks.splice(i, 1);
      audio.play('click');
    } else {
      if (this.picks.length >= 4) {
        this.#toast('Massimo 4 selezioni per boleta', 'warn');
        return;
      }
      const sel = this.#marketsOf()[row.market]?.selections.find((x) => x.key === row.key);
      if (!sel || sel.suspended) return;
      this.picks.push({
        roundId: ev.id,
        evTag: `${ev.teams.home.short}-${ev.teams.away.short}`,
        market: row.market,
        key: row.key,
        label: row.market === 'combo' ? comboLabel(row.key) : this.#rowLabel(row),
        odds: sel.odds,
      });
      audio.play('click');
    }

    this.#paintRows();
    this.#renderSlip(this.state);
  }

  #rowLabel(row) {
    const sel = this.#marketsOf()[row.market]?.selections?.find((x) => x.key === row.key);
    return sel?.label ?? row.key;
  }

  // ── boleta ──────────────────────────────────────────────────────────────
  #buildSlip() {
    const s = BOX.slip;
    const panel = new Graphics();
    panel.roundRect(s.x, s.y, s.w, s.h, 16).fill({ color: C.card }).stroke({ width: 1, color: C.line });
    this.app.stage.addChild(panel);

    this.slipTitle = makeText('BOLETTA', { size: 11, fill: C.dim, weight: '800', letterSpacing: 2, shadow: false });
    this.slipTitle.anchor.set(0, 0.5);
    this.slipTitle.position.set(s.x + 18, s.y + 20);
    this.app.stage.addChild(this.slipTitle);

    this.slipCount = makeText('', { size: 11, fill: C.accent, weight: '800', letterSpacing: 1.4, shadow: false });
    this.slipCount.anchor.set(0, 0.5);
    this.slipCount.position.set(s.x + 92, s.y + 20);
    this.app.stage.addChild(this.slipCount);

    this.clearBtn = makeText('SVUOTA', { size: 11, fill: C.dim, weight: '800', letterSpacing: 1.4, shadow: false });
    this.clearBtn.anchor.set(1, 0.5);
    this.clearBtn.position.set(s.x + s.w - 18, s.y + 20);
    this.clearBtn.eventMode = 'static';
    this.clearBtn.cursor = 'pointer';
    this.clearBtn.on('pointertap', () => {
      this.picks = [];
      audio.play('click');
      this.#paintRows();
      this.#renderSlip(this.state);
    });
    this.clearBtn.visible = false;
    this.app.stage.addChild(this.clearBtn);

    this.slipText = makeText('', { size: 15, fill: C.text, align: 'left', weight: '700', shadow: false });
    this.slipText.anchor.set(0, 0);
    this.slipText.position.set(s.x + 18, s.y + 36);
    this.slipText.style.lineHeight = 20;
    this.app.stage.addChild(this.slipText);

    // ── importo: lo scrive il cliente, con stepper e massimo ──────────────
    const rowY = s.y + 100;
    const rowH = 44;
    const minusX = s.x + 18;
    const maxW = 62;
    const maxX = s.x + s.w - 18 - maxW;
    const plusX = maxX - 12 - 46;
    const boxX = minusX + 46 + 8;
    const boxW = plusX - 8 - boxX;

    this.minusBtn = new Button({
      width: 46, height: rowH, radius: 10, label: '−', fontSize: 26,
      fill: C.cardAlt, stroke: 0x26384a, textColor: C.text,
      onPress: () => this.#nudgeStake(-this.stakeStep),
    });
    this.minusBtn.position.set(minusX, rowY);
    this.app.stage.addChild(this.minusBtn);

    this.plusBtn = new Button({
      width: 46, height: rowH, radius: 10, label: '+', fontSize: 24,
      fill: C.cardAlt, stroke: 0x26384a, textColor: C.text,
      onPress: () => this.#nudgeStake(this.stakeStep),
    });
    this.plusBtn.position.set(plusX, rowY);
    this.app.stage.addChild(this.plusBtn);

    this.maxBtn = new Button({
      width: maxW, height: rowH, radius: 10, label: 'MAX', fontSize: 13,
      fill: C.cardAlt, stroke: 0x26384a, textColor: C.dim,
      onPress: () => {
        audio.play('click');
        this.#setStake(this.#maxAllowed());
      },
    });
    this.maxBtn.position.set(maxX, rowY);
    this.app.stage.addChild(this.maxBtn);

    const field = new Graphics();
    field.roundRect(boxX, rowY, boxW, rowH, 10)
      .fill({ color: 0x0b1520 })
      .stroke({ width: 1.5, color: 0x2a3d50 });
    this.app.stage.addChild(field);
    this.stakeFieldG = field;

    const euro = makeText('€', { size: 19, fill: C.dim, weight: '800', shadow: false });
    euro.anchor.set(1, 0.5);
    euro.position.set(boxX + boxW - 14, rowY + rowH / 2);
    this.app.stage.addChild(euro);

    // campo di testo vero: qui il cliente scrive quanto vuole
    const input = document.createElement('input');
    input.className = 'stake-input';
    input.type = 'text';
    input.inputMode = 'decimal';
    input.autocomplete = 'off';
    input.enterKeyHint = 'done';
    input.placeholder = 'Importo';
    input.value = amountText(this.stake);
    input.setAttribute('aria-label', 'Importo della puntata in euro');
    input.addEventListener('input', () => {
      const cents = parseStake(input.value);
      if (cents !== null) this.#setStake(cents, false);
    });
    input.addEventListener('focus', () => { this.stakeFieldG?.clear(); this.#paintStakeField(true); });
    input.addEventListener('blur', () => {
      this.stakeInput.value = amountText(this.stake);
      this.#paintStakeField(false);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
    });
    document.body.appendChild(input);
    this.stakeInput = input;
    this.stakeBox = { x: boxX + 8, y: rowY + 7, w: boxW - 46, h: rowH - 14 };

    this.#placeStakeInput();
    this._placeInput = () => this.#placeStakeInput();
    window.addEventListener('resize', this._placeInput);
    this._placeInputTimer = setInterval(() => this.#placeStakeInput(), 400);

    this.confirmBtn = new Button({
      width: s.w - 36, height: 48, radius: 12,
      label: 'SELEZIONA UNA QUOTA', fontSize: 19,
      fill: C.accentDark, stroke: C.accent, textColor: C.text,
      onPress: () => this.#confirm(),
    });
    this.confirmBtn.position.set(s.x + 18, s.y + 152);
    this.app.stage.addChild(this.confirmBtn);
  }

  /** Bordo del campo importo: verde quando è attivo. */
  #paintStakeField(active) {
    const g = this.stakeFieldG;
    if (!g || !this.stakeBox) return;
    const b = { x: this.stakeBox.x - 8, y: this.stakeBox.y - 7, w: this.stakeBox.w + 46, h: this.stakeBox.h + 14 };
    g.clear();
    g.roundRect(b.x, b.y, b.w, b.h, 10)
      .fill({ color: 0x0b1520 })
      .stroke({ width: active ? 2 : 1.5, color: active ? C.accent : 0x2a3d50 });
  }

  /** La selezione scelta, con i limiti del banco che il server manda. */
  #selOf(p) {
    const markets = this.#marketsOf(p.roundId ?? this.viewId);
    return markets?.[p.market]?.selections?.find((x) => x.key === p.key) ?? null;
  }

  /**
   * Tetto dell'importo: il massimo del banco, il saldo, e il limite che il
   * server calcola sull'esposizione (più si carica una quota, più si stringe).
   */
  #maxAllowed() {
    let max = Math.min(this.maxStake, this.balance);
    for (const p of this.picks ?? []) {
      const sel = this.#selOf(p);
      if (sel && Number.isFinite(sel.maxStakeCents)) max = Math.min(max, sel.maxStakeCents);
    }
    return Math.max(this.minStake, max);
  }

  /** Vero se una delle selezioni è sospesa dal banco (limite raggiunto). */
  #anySuspended() {
    return (this.picks ?? []).some((p) => this.#selOf(p)?.suspended);
  }

  #setStake(cents, format = true) {
    const max = this.#maxAllowed();
    let v = Math.round(Number(cents));
    if (!Number.isFinite(v)) v = this.stake;
    v = Math.min(max, Math.max(this.minStake, v));
    this.stake = v;
    this.#syncStake(format);
    this.#renderSlip(this.state);
  }

  #nudgeStake(delta) {
    audio.play('click');
    this.#setStake(this.stake + delta);
  }

  #syncStake(format = true) {
    const input = this.stakeInput;
    if (input && document.activeElement !== input) {
      const text = amountText(this.stake);
      if (format || input.value !== text) input.value = text;
    }
    const min = this.minStake;
    const max = this.#maxAllowed();
    this.minusBtn?.setEnabled(this.stake > min);
    this.plusBtn?.setEnabled(this.stake < max);
    this.maxBtn?.setEnabled(this.stake < max);
    this.#paintStakeField(document.activeElement === input);
  }

  /** Il campo HTML sta sopra il canvas, quindi segue la scala dello stage. */
  #placeStakeInput() {
    const el = this.stakeInput;
    const canvas = this.app?.canvas;
    if (!el || !canvas || !this.stakeBox) return;
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    const k = r.width / STAGE.w;
    const b = this.stakeBox;
    Object.assign(el.style, {
      left: `${r.left + b.x * k}px`,
      top: `${r.top + b.y * k}px`,
      width: `${b.w * k}px`,
      height: `${b.h * k}px`,
      fontSize: `${Math.round(22 * k)}px`,
    });
  }

  #renderSlip(s) {
    if (!s) return;
    const picks = this.picks;
    const bets = s.bets ?? [];
    const last = s.lastBets ?? [];

    this.slipCount.text = picks.length ? `${picks.length} ${picks.length === 1 ? 'SELEZIONE' : 'SELEZIONI'}` : '';
    this.clearBtn.visible = picks.length > 0;

    if (picks.length) {
      this.slipTitle.text = 'BOLETTA';
      this.slipText.text = picks
        .map((p) => `${p.evTag ? `${p.evTag} ` : ''}${p.label}  ·  @${fmtOdds(p.odds)}`)
        .join('\n');
      this.slipText.style.fill = C.text;
    } else if (bets.length) {
      this.slipTitle.text = 'LE TUE GIOCATE';
      this.slipText.text = bets.slice(0, 3).map((b) => {
        const head = `${b.label} @${fmtOdds(b.oddsX1000)} · ${money(b.stakeCents)}`;
        if (b.status === 'won') return `${head}  →  VINTA +${money(b.winCents)}`;
        if (b.status === 'lost') return `${head}  →  persa`;
        return `${head}  →  in gioco`;
      }).join('\n');
      this.slipText.style.fill = bets.some((b) => b.status === 'won') ? C.gold : C.text;
    } else if (last.length) {
      this.slipTitle.text = 'ULTIMA PARTITA';
      this.slipText.text = last.slice(0, 3).map((b) => (
        b.status === 'won'
          ? `${b.label} @${fmtOdds(b.oddsX1000)}  →  VINTA +${money(b.winCents)}`
          : `${b.label} @${fmtOdds(b.oddsX1000)}  →  persa`
      )).join('\n');
      this.slipText.style.fill = last.some((b) => b.status === 'won') ? C.gold : C.dim;
    } else {
      this.slipTitle.text = 'BOLETTA';
      this.slipText.text = 'Tocca una quota per aggiungerla\nalla boleta, poi conferma.';
      this.slipText.style.fill = C.dim;
    }

    const maxAllowed = this.#maxAllowed();
    if (this.stake > maxAllowed) this.stake = maxAllowed;

    const open = this.#isOpen();
    const total = this.stake * picks.length;
    const overBalance = total > this.balance;
    const suspended = this.#anySuspended();
    const label = !picks.length
      ? 'SELEZIONA UNA QUOTA'
      : suspended
        ? 'QUOTA SOSPESA'
        : overBalance
          ? 'SALDO INSUFFICIENTE'
          : open
            ? `SCOMMETTI ${money(total)}`
            : 'MERCATO CHIUSO';

    this.#syncStake();
    this.confirmBtn.setLabel(this.busy ? 'INVIO…' : label);
    const active = picks.length > 0 && open && !this.busy && !overBalance && !suspended;
    this.confirmBtn._opts.fill = active ? C.accent : C.accentDark;
    this.confirmBtn._opts.textColor = active ? 0x04130b : C.dim;
    this.confirmBtn.label.style.fill = active ? 0x04130b : C.dim;
    this.confirmBtn.setEnabled(active);
    this.confirmBtn.redraw();

    const staked = picks.length ? ` · ${money(total)}` : '';
    this.footerText.text = `QUOTE DAL MODELLO${staked} · ESITO DECISO PRIMA DELLE PUNTATE`;
  }

  // ── stato dal server ────────────────────────────────────────────────────
  #apply(s) {
    const first = !this.state;
    this.state = s;

    // eventi prenotabili: se la selezione sparita o chiusa, passa al primo aperto
    if (Array.isArray(s.events) && s.events.length) {
      this.events = s.events;
      const cur = this.events.find((e) => e.id === this.viewId);
      const open = this.events.find((e) => e.phase === 'betting');
      if (!cur) this.viewId = (open ?? this.events[0]).id;
      else if (cur.phase !== 'betting' && !this.picks.length && open) this.viewId = open.id;
    }
    this.balance = s.balanceCents ?? this.balance;
    this.#refreshBalance();

    this.#setTeams(s.teams);
    this.#buildRows();
    this.#syncTabs();
    this.#renderEvents();
    this.#paintRows();
    this.#renderMatch(s);

    // una partita sola per tutti: stesso round = stesso seme = stessa partita
    if (s.id !== this.roundKey) {
      this.roundKey = s.id;
      this.engine = new MatchEngine({ rng: mulberry32(hashSeed(s.id)) });
      this.teamsKey = `${s.teams.home.id}|${s.teams.away.id}`;
    }

    // il punteggio lo conosce il server: il motore lo insegue con un'azione
    // vera e, a partita chiusa, si allinea al finale
    this.engine.setRemaining(Math.max(0, (s.endsAt - Date.now()) / 1000));
    this.engine.setTargetScore(s.score);
    if (s.phase === 'settled') this.engine.snapToTarget();

    this.resultCard.visible = s.phase === 'settled';
    if (s.final) {
      this.resultTitle.text = `${s.final.score.home} - ${s.final.score.away}`;
      const w = s.final.winners;
      this.resultSub.text = w
        ? `1X2 ${w.oneX2} · DC ${w.dc.join(' ')} · ${w.ou === 'O' ? 'OVER' : 'UNDER'} 2,5`
        : 'FINALE';
    }

    this.#renderSlip(s);
    this.lastPhase = s.phase;
  }

  #renderMatch(s) {
    this.leagueText.text = `SERIE A · GIORNATA ${s.matchday}`;
    // durante la partita il tabellone segue il campo (che insegue il server)
    const score = s.phase === 'settled' ? s.score : this.engine.score;
    this.scoreText.text = `${score.home} - ${score.away}`;

    // score bug: sigle, punteggio, crest e tre spicchi (0-30', 30-60', 60-90')
    const bg = this.bug;
    this.bugText.text = `${s.teams.home.short}  ${score.home} - ${score.away}  ${s.teams.away.short}`;
    this.bugHome.clear().circle(bg.x + 26, bg.y + 25, 11).fill({ color: s.teams.home.color });
    this.bugHome.circle(bg.x + 26, bg.y + 25, 11).stroke({ width: 1.5, color: 0x05090d, alpha: 0.7 });
    this.bugAway.clear().circle(bg.x + bg.w - 26, bg.y + 25, 11).fill({ color: s.teams.away.color });
    this.bugAway.circle(bg.x + bg.w - 26, bg.y + 25, 11).stroke({ width: 1.5, color: 0x05090d, alpha: 0.7 });

    const filled = s.phase === 'settled'
      ? 3
      : s.phase === 'live'
        ? Math.min(3, Math.floor(s.minute / 30) + 1)
        : 0;
    this.bugDots.clear();
    for (let i = 0; i < 3; i++) {
      this.bugDots.roundRect(bg.x + bg.w / 2 - 39 + i * 28, bg.y + 42, 22, 5, 2.5)
        .fill({ color: i < filled ? C.gold : 0x26343f });
    }

    const m = BOX.match;
    const betting = s.phase === 'betting';
    const live = s.phase === 'live';

    // pill di stato
    const color = betting ? 0x1a4230 : live ? 0x3a0f1a : 0x1a2430;
    const edge = betting ? C.accent : live ? C.live : C.dimSoft;
    this.statePill.clear()
      .roundRect(m.x + m.w - 124, m.y + 10, 106, 24, 12)
      .fill({ color })
      .stroke({ width: 1, color: edge, alpha: 0.8 });
    this.stateText.text = betting ? 'SCOMMESSE' : live ? 'LIVE' : 'FINALE';
    this.stateText.position.set(m.x + m.w - 71, m.y + 22);
    this.stateText.style.fill = edge;

    this.livePill.clear()
      .roundRect(BOX.view.x + 16, BOX.view.y + 10, 76, 24, 12)
      .fill({ color: live ? 0x3a0f1a : 0x111c26, alpha: 0.9 });
    this.liveText.text = live ? `LIVE ${s.minute}'` : betting ? 'PRE-MATCH' : 'FULL TIME';
    this.liveText.position.set(BOX.view.x + 32, BOX.view.y + 22);
    this.liveText.style.fill = live ? C.live : C.dim;

    if (betting) {
      this.clockText.text = `SCOMMESSE CHIUSE TRA ${clock(this.#serverLeft(s.kickoffAt))}`;
      this.clockText.style.fill = C.gold;
    } else if (live) {
      this.clockText.text = `${s.minute}' · PARTITA IN CORSO`;
      this.clockText.style.fill = C.dim;
    } else {
      this.clockText.text = 'PARTITA FINITA';
      this.clockText.style.fill = C.dim;
    }

    // barra di avanzamento
    let p = 0;
    if (betting) p = Math.min(1, Math.max(0, 1 - this.#serverLeft(s.kickoffAt) / (this.cfg.bettingMs ?? 20000)));
    else if (live) p = Math.min(1, s.minute / 90);
    else p = 1;

    this.barFill.clear();
    if (p > 0.005) {
      this.barFill.roundRect(m.x + 18, m.y + 126, Math.max(6, this.barFull * p), 6, 3)
        .fill({ color: betting ? C.gold : live ? C.accent : C.dimSoft });
    }

    // lo stato si riferisce all'evento SELEZIONATO (anche uno dei prossimi)
    const openSel = this.#isOpen();
    this.marketStatus.text = openSel ? 'MERCATO APERTO' : 'MERCATO CHIUSO';
    this.marketStatus.style.fill = openSel ? C.accent : C.dimSoft;
  }

  #tickClock() {
    const s = this.state;
    if (!s) return;

    // conto alla rovescia delle pastiglie eventi (ogni 400 ms, non ogni frame)
    if (!this._evNext || this.time > this._evNext) {
      this._evNext = this.time + 0.4;
      this.#renderEvents();
    }

    if (s.phase === 'betting') {
      this.clockText.text = `${s.teams.home.short} - ${s.teams.away.short} · INIZIO TRA ${clock(this.#serverLeft(s.kickoffAt))}`;
    } else if (s.phase === 'live') {
      const now = s.serverNow + (performance.now() - this.fetchedAt);
      const span = Math.max(1, s.endsAt - s.kickoffAt);
      const minute = Math.min(90, Math.floor(((now - s.kickoffAt) / span) * 90));
      this.clockText.text = `${minute}' · PARTITA IN CORSO`;
      this.liveText.text = `LIVE ${minute}'`;
    } else {
      this.resultNext.text = `PROSSIMA PARTITA TRA ${clock(this.#serverLeft(s.cycleEndsAt))}`;
    }
  }

  #serverLeft(ts) {
    return ts - (this.state.serverNow + (performance.now() - this.fetchedAt));
  }

  #toast(text, tone = 'dim') {
    this.toastText.text = text;
    this.toastText.style.fill = tone === 'warn' ? C.red : tone === 'ok' ? C.text : C.dim;
    this.toastText.alpha = 1;
    this.toastText.visible = true;
    this._toastUntil = this.time + 3.4;
  }

  // ── animazione ──────────────────────────────────────────────────────────
  #goalFx(score, scoring = 'home') {
    this.goalText.text = `GOL  ${score.home} - ${score.away}`;
    this.goalText.alpha = 1;
    this.flashRect.alpha = 1;
    this._goalUntil = this.time + 1.6;
    this._goalU = scoring === 'home' ? 0.97 : 0.03;
    if (this.ball) this.ball.to = null;
  }

  #animate(dt) {
    if (this.toastText && this._toastUntil && this.time > this._toastUntil) {
      this.toastText.alpha = 0;
      this.toastText.visible = false;
    }

    if (this._goalUntil) {
      const left = this._goalUntil - this.time;
      const k = Math.max(0, Math.min(1, left / 1.6));
      this.goalText.alpha = k;
      this.goalText.scale.set(1 + (1 - k) * 0.12);
      this.flashRect.alpha = k * 0.55;
      if (left <= 0) {
        this.goalText.alpha = 0;
        this.flashRect.alpha = 0;
        this._goalUntil = null;
      }
    }

    // Il motore va a tempo di PARTITA, non di schermo: così due giocatori
    // davanti allo stesso round vedono la stessa azione allo stesso minuto.
    const s = this.state;
    if (!s) return;
    const clock = Math.min(90, Math.max(0, (Date.now() - s.kickoffAt) / 1000));
    const events = [];
    let steps = 0;
    while (this.engine.t < clock && steps < 90) {
      this.engine.setRemaining(90 - this.engine.t);
      events.push(...this.engine.update(1 / 30));
      steps += 1;
    }

    this.pitch3d?.update(dt, this.engine.renderState());
    this.pitch3d?.render();

    for (const ev of events) {
      if (ev.type === 'goal') {
        this.#goalFx(ev.score, ev.team);
        audio.play('win');
        this.#renderMatch(this.state);
      } else if (ev.type === 'kick' && ev.shot) {
        audio.play('click');
      }
    }
  }

  // ── video con licenza (opzionale) ───────────────────────────────────────
  #mountVideo() {
    const url = import.meta.env?.VITE_VIRTUAL_VIDEO_URL;
    if (!url) return;

    const el = document.createElement('video');
    el.className = 'virtual-video';
    el.src = url;
    el.muted = true;
    el.loop = true;
    el.autoplay = true;
    el.playsInline = true;
    el.setAttribute('muted', '');
    document.body.appendChild(el);
    el.play?.().catch(() => {});
    this.videoEl = el;

    this._placeVideo = () => {
      const canvas = this.app.canvas;
      if (!canvas || !this.videoEl) return;
      const r = canvas.getBoundingClientRect();
      const v = BOX.view;
      const k = r.width / STAGE.w;
      Object.assign(this.videoEl.style, {
        left: `${r.left + v.x * k}px`,
        top: `${r.top + (v.y + 4) * k}px`,
        width: `${v.w * k}px`,
        height: `${(v.h - 8) * k}px`,
      });
    };
    this._placeVideo();
    window.addEventListener('resize', this._placeVideo);
  }
}
