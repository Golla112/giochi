// La CSP del server vieta 'unsafe-eval': questo modulo di Pixi sostituisce le
// funzioni generate con eval con alternative sicure (polyfill senza eval).
import 'pixi.js/unsafe-eval';
import { Application } from 'pixi.js';

import './style.css';
import './betslip.css';
import { STAGE } from './config.js';
import { applyLayout, layout } from './layout.js';
import { api } from './api.js';
import { audio } from './audio.js';
import { SlotGame } from './game.js';
import { VirtualGame } from './virtual.js';
import { CasinoGame } from './casino.js';
import { loadSicilianCards } from './sicilian-cards.js';
import { loadFrenchCards } from './french-cards.js';
import { renderLobby } from './lobby.js';
import { closeModal } from './paytable.js';
import { embed, bridge } from './bridge.js';

const stageEl = document.getElementById('stage');
const lobbyEl = document.getElementById('lobby');
const bootEl = document.getElementById('boot');

const app = new Application();
let game = null;

function fit() {
  const canvas = app.canvas;
  if (!canvas) return;
  const rect = stageEl.getBoundingClientRect();
  const pad = layout.wide ? 0 : window.innerWidth < 720 ? 0 : 24;
  const scale = Math.min((rect.width - pad) / STAGE.w, (rect.height - pad) / STAGE.h);
  canvas.style.width = `${Math.floor(STAGE.w * scale)}px`;
  canvas.style.height = `${Math.floor(STAGE.h * scale)}px`;
}

function showBoot(logo, sub) {
  bootEl.classList.remove('hidden');
  bootEl.innerHTML = `
    <div class="boot-card">
      <div class="boot-logo">${logo}</div>
      <div class="boot-sub">${sub}</div>
      <div class="bar"><span></span></div>
    </div>`;
}

function bootError(message) {
  bootEl.classList.remove('hidden');
  bootEl.innerHTML = `
    <div class="boot-card">
      <div class="boot-logo">GOLDSPIN</div>
      <div class="boot-sub">Impossibile avviare il gioco</div>
      <p class="boot-error">${message}</p>
      <p class="boot-hint">Avvia il server con <code>npm run dev</code> e ricarica.</p>
    </div>`;
}

let catalog = [];

/** Precarica carte e risorse del tavolo scelto, così l'ingresso è più rapido. */
function preloadTableAssets(id, entry) {
  if (!entry || entry.kind !== 'casino') return Promise.resolve(0);
  if (id === 'setteemezzo' || entry.theme === 'setteemezzo') return loadSicilianCards();
  if (id === 'blackjack' || id === 'baccarat') return loadFrenchCards();
  return Promise.resolve(0);
}

function backToLobby() {
  if (game) {
    game.destroy();
    game = null;
  }
  window.__slot = null;
  document.documentElement.removeAttribute('data-theme');
  stageEl.classList.add('hidden');

  // Dentro il sito dell'operatore la freccia indietro chiude il gioco:
  // decide la pagina che lo ospita (mostra la lobby del sito, non la nostra).
  if (embed.active) {
    bridge.exit();
    if (!embed.hosted) lobbyEl.classList.remove('hidden');
    return;
  }
  lobbyEl.classList.remove('hidden');
}

async function openGame(id, launchSession = null) {
  if (game) {
    game.destroy();
    game = null;
  }
  lobbyEl.classList.add('hidden');
  stageEl.classList.remove('hidden');
  document.documentElement.dataset.theme = id;

  const entry = catalog.find((g) => g.id === id);
  showBoot(entry?.name?.toUpperCase() ?? id.toUpperCase(), 'caricamento…');

  try {
    const session = launchSession ?? (await api.restoreOrCreate(id));
    const kind = session.game?.kind;
    // Layout: su schermi larghi il gioco riempie tutto lo spazio in orizzontale.
    applyLayout(kind === 'virtual' ? 'virtual' : kind === 'casino' ? 'casino' : 'slot', stageEl.getBoundingClientRect());
    app.renderer.resize(STAGE.w, STAGE.h);
    fit();
    // sette e mezzo: carica prima le scansioni delle carte siciliane ufficiali
    if (kind === 'casino' && (id === 'setteemezzo' || entry?.theme === 'setteemezzo')) {
      await loadSicilianCards();
    }
    // blackjack e baccarat: carte francesi ufficiali
    if (kind === 'casino' && id !== 'roulette' && id !== 'setteemezzo' && entry?.theme !== 'setteemezzo') {
      await loadFrenchCards();
    }
    game = kind === 'virtual'
      ? new VirtualGame(app, session, { onExit: backToLobby })
      : kind === 'casino'
        ? new CasinoGame(app, session, { onExit: backToLobby })
        : new SlotGame(app, session, { onExit: backToLobby });
    await game.init();
    window.__slot = game;
    bootEl.classList.add('hidden');
    fit();
  } catch (err) {
    console.error(err);
    bootError(err?.message ?? String(err));
  }
}

function showBlocked() {
  lobbyEl.classList.add('hidden');
  stageEl.classList.add('hidden');
  bootEl.classList.remove('hidden');
  bootEl.innerHTML = `
    <div class="boot-card">
      <div class="boot-logo">ACCESSO RISERVATO</div>
      <div class="boot-sub">Apri il gioco dal sito.</div>
    </div>`;
}

async function main() {
  // In produzione (build Vite) la pagina si usa solo dentro il sito, con il
  // launch token nel link (#launch=...). Un accesso diretto non carica il gioco.
  if (import.meta.env.PROD && !(embed.active && embed.launch)) {
    showBlocked();
    return;
  }

  await app.init({
    width: STAGE.w,
    height: STAGE.h,
    background: 0x0e0704,
    // trasparente dove il gioco non disegna: il virtual ci mette sotto il
    // canvas 3D (three.js), gli slot coprono tutto con il loro sfondo
    backgroundAlpha: 0,
    antialias: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
    autoDensity: true,
    preference: 'webgl',
    powerPreference: 'high-performance',
  });

  stageEl.appendChild(app.canvas);
  stageEl.classList.add('hidden');
  fit();
  window.addEventListener('resize', fit);

  // Se la tab e' in background il ticker di Pixi si ferma: lo svegliamo noi,
  // cosi' i rulli non restano congelati a meta' giro.
  let lastTick = performance.now();
  app.ticker.add(() => { lastTick = performance.now(); });
  setInterval(() => {
    if (!game || document.hidden) return;
    if (performance.now() - lastTick > 220) app.ticker.update(performance.now());
  }, 250);

  audio.init();

  catalog = (await api.catalog()).games ?? [];
  if (!catalog.length) throw new Error('Nessun gioco disponibile');

  // Embed nel sito dello sportsbook: nessuna lobby, sessione presa dal token
  // firmato emesso da POST /api/operator/session (non ne viene creata una nuova).
  if (embed.active) {
    const id = catalog.some((g) => g.id === embed.game) ? embed.game : catalog[0].id;
    // Dentro il sito dell'operatore il gioco gira SOLO sulla sessione firmata:
    // senza token non si usa la sessione salvata nel browser (o una demo), che
    // avrebbe un credito suo e non toccherebbe mai il conto del giocatore.
    if (!embed.launch) {
      throw new Error('Apri il gioco dal sito: manca la sessione firmata.');
    }
    // Precarica le carte in parallelo allo scambio del launch token.
    void preloadTableAssets(id, catalog.find((g) => g.id === id));
    const session = await api.launch(embed.launch);
    // Il launch token e' monouso: lo togliamo subito dall'URL.
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* ignora */ }
    lobbyEl.classList.add('hidden');
    await openGame(id, session);
    bridge.ready({ game: id, balanceCents: session?.balanceCents ?? null });
    return;
  }

  renderLobby(lobbyEl, catalog, (id) => openGame(id));
  bootEl.classList.add('hidden');

  // Precarica le carte del tavolo quando il giocatore lo indica (hover/touch).
  const warmTable = (ev) => {
    const card = ev.target?.closest?.('.slot-card--casino');
    if (!card) return;
    const id = card.dataset.id;
    void preloadTableAssets(id, catalog.find((g) => g.id === id));
  };
  lobbyEl.addEventListener('pointerover', warmTable);
  lobbyEl.addEventListener('touchstart', warmTable, { passive: true });
  lobbyEl.addEventListener('focusin', warmTable);

  document.getElementById('modal-close')?.addEventListener('click', closeModal);
  document.getElementById('modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal') closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') closeModal();
  });
}

main().catch((err) => {
  console.error(err);
  bridge.error(err?.message ?? String(err));
  bootError(err?.message ?? String(err));
});
