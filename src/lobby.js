/** Lobby: le card dei giochi disponibili. DOM, non canvas. */

import { asset } from './assets.js';

const badge = (g) => {
  if (g.kind === 'virtual') return 'VIRTUAL';
  return g.badge || `${g.lines} LINEE`;
};

const card = (g) => `
  <button class="slot-card" data-id="${g.id}" data-theme="${g.theme}" type="button">
    <span class="slot-cover">
      <img class="slot-cover-img" src="${asset(`assets/games/${g.id}/bg.jpg`)}" alt="" loading="lazy" decoding="async">
      <img class="slot-art" src="${asset(`assets/games/${g.id}/title.png`)}" alt="${g.name}" loading="lazy" decoding="async">
      <span class="slot-badge slot-badge--${badge(g).toLowerCase().replace(/\s+/g, '-')}" data-badge="${badge(g)}">${badge(g)}</span>
    </span>
    <span class="slot-body">
      <span class="slot-name">${g.name}</span>
      <span class="slot-tag">${g.tagline}</span>
      <span class="slot-play">GIOCA</span>
    </span>
  </button>`;

export function renderLobby(el, games, onPick) {
  const slots = games.filter((g) => g.kind === 'slot').length;
  const others = games.length - slots;

  el.innerHTML = `
    <div class="lobby-inner">
      <header class="lobby-head">
        <div class="lobby-kicker">SLOT</div>
        <h1>Scegli il gioco</h1>
        <p>${slots} slot · ${others} ${others === 1 ? 'gioco' : 'giochi'} · demo</p>
      </header>
      <div class="lobby-grid">${games.map(card).join('')}</div>
      <p class="lobby-foot">Gioco dimostrativo, nessun denaro reale.</p>
    </div>`;

  el.querySelectorAll('.slot-card').forEach((btn) => {
    btn.addEventListener('click', () => onPick(btn.dataset.id));
  });
}
