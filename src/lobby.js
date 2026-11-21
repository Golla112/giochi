/** Lobby: le card dei giochi disponibili. DOM, non canvas. */

import { asset } from './assets.js';

const badge = (g) => {
  if (g.kind === 'crash') return 'CRASH';
  if (g.kind === 'virtual') return 'VIRTUAL';
  return `${g.lines} LINEE`;
};

const card = (g) => `
  <button class="slot-card" data-id="${g.id}" data-theme="${g.theme}" type="button">
    <span class="slot-cover" style="background-image:url(${asset(`assets/games/${g.id}/bg.jpg`)})">
      <img class="slot-art" src="${asset(`assets/games/${g.id}/title.png`)}" alt="${g.name}">
      <span class="slot-badge">${badge(g)}</span>
    </span>
    <span class="slot-body">
      <span class="slot-name">${g.name}</span>
      <span class="slot-tag">${g.tagline}</span>
      <span class="slot-play">GIOCA</span>
    </span>
  </button>`;

export function renderLobby(el, games, onPick) {
  el.innerHTML = `
    <div class="lobby-inner">
      <header class="lobby-head">
        <div class="lobby-kicker">SLOT</div>
        <h1>Scegli il gioco</h1>
        <p>${games.length} slot · demo</p>
      </header>
      <div class="lobby-grid">${games.map(card).join('')}</div>
      <p class="lobby-foot">Gioco dimostrativo, nessun denaro reale.</p>
    </div>`;

  el.querySelectorAll('.slot-card').forEach((btn) => {
    btn.addEventListener('click', () => onPick(btn.dataset.id));
  });
}
