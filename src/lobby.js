/** Lobby: le card dei giochi disponibili. DOM, non canvas. */

import { asset } from './assets.js';

const badge = (g) => {
  if (g.kind === 'virtual') return 'VIRTUAL';
  return g.badge || `${g.lines} LINEE`;
};

const card = (g) => {
  if (g.kind === 'casino') {
    const b = badge(g);
    return `
  <button class="slot-card slot-card--casino" data-id="${g.id}" data-theme="${g.theme}" type="button">
    <span class="slot-cover casino-cover casino-cover--${g.theme}">
      <img class="slot-cover-img casino-cover-img" src="${asset(`assets/casino/${g.id}.jpg`)}" alt="" loading="lazy" decoding="async">
      <span class="casino-cover-mark" aria-hidden="true">${g.theme === 'setteemezzo' ? '♦ ♥ ♠ ♣' : '♠ ♥ ♦ ♣'}</span>
      <span class="casino-cover-title">${g.name}</span>
      <span class="casino-cover-sub">${g.theme === 'setteemezzo' ? 'CARTE SICILIANE · 3D' : 'TAVOLO · DEALER · 3D'}</span>
      <span class="slot-provider">BIGBET365 LIVE</span>
      <span class="slot-badge slot-badge--${b.toLowerCase().replace(/\s+/g, '-')}" data-badge="${b}">${b}</span>
    </span>
    <span class="slot-body">
      <span class="slot-name">${g.name}</span>
      <span class="slot-tag">${g.tagline}</span>
      <span class="slot-play">GIOCA</span>
    </span>
  </button>`;
  }
  return `
  <button class="slot-card" data-id="${g.id}" data-theme="${g.theme}" type="button">
    <span class="slot-cover">
      <img class="slot-cover-img" src="${asset(`assets/games/${g.id}/art.jpg`)}?v=4" onerror="this.onerror=null;this.src='${asset(`assets/games/${g.id}/bg.jpg`)}?v=3'" alt="" loading="lazy" decoding="async">
      <img class="slot-art" src="${asset(`assets/games/${g.id}/title.png`)}?v=3" alt="${g.name}" loading="lazy" decoding="async">
      <span class="slot-provider">BIGBET365 · SLOT</span>
      <span class="slot-badge slot-badge--${badge(g).toLowerCase().replace(/\s+/g, '-')}" data-badge="${badge(g)}">${badge(g)}</span>
    </span>
    <span class="slot-body">
      <span class="slot-name">${g.name}</span>
      <span class="slot-tag">${g.tagline}</span>
      <span class="slot-play">GIOCA ORA <b>›</b></span>
    </span>
  </button>`;
};

export function renderLobby(el, games, onPick) {
  const casino = games.filter((g) => g.kind === 'casino');
  const rest = games.filter((g) => g.kind !== 'casino');
  const slots = rest.filter((g) => g.kind === 'slot').length;
  const others = games.length - slots;

  el.innerHTML = `
    <div class="lobby-inner">
      <header class="lobby-head">
        <div class="lobby-kicker">GOLDSPIN CASINO</div>
        <h1>Scegli il tuo gioco</h1>
        <p>${games.length} giochi</p>
      </header>
      ${casino.length ? `
      <section class="lobby-section">
        <h2 class="lobby-section-title">Casinò dal vivo <span>tavoli 3D con mazziere</span></h2>
        <div class="lobby-grid lobby-grid--casino">${casino.map(card).join('')}</div>
      </section>` : ''}
      ${rest.length ? `
      <section class="lobby-section">
        <h2 class="lobby-section-title">Slot <span>${slots} giochi</span></h2>
        <div class="lobby-grid">${rest.map(card).join('')}</div>
      </section>` : ''}
      <p class="lobby-foot">Gioco dimostrativo, nessun denaro reale.</p>
    </div>`;

  el.querySelectorAll('.slot-card').forEach((btn) => {
    btn.addEventListener('click', () => onPick(btn.dataset.id));
  });
}
