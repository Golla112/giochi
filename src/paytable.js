/**
 * Paytable e regole: contenuto HTML del modale (testo reale, non canvas).
 * Nessun dato di RTP: il giocatore non deve vederlo.
 */

const euro = (cents) => `${(cents / 100).toFixed(2).replace('.', ',')} €`;
const mult = (n) => `${n}×`;
const short = (label) => label.replace(/\s*\([^)]*\)\s*$/, '');

export function paytableHtml({ cfg, state, atlas, theme }) {
  const cols = atlas?.cols ?? 6;
  const rows = atlas?.rows ?? 3;
  const tile = (id) => {
    const col = id % cols;
    const row = Math.floor(id / cols);
    return `background-image:url(/assets/games/${cfg.id}/symbols.png);`
      + `background-size:${cols * 56}px ${rows * 56}px;`
      + `background-position:-${col * 56}px -${row * 56}px;`;
  };

  const payRows = cfg.symbols
    .filter((s) => s.kind !== 'scatter')
    .sort((a, b) => b.id - a.id)
    .map((s) => {
      const pays = cfg.paytable?.[s.key];
      if (!pays) return '';
      return `<tr>
        <td class="sym"><span class="tile" style="${tile(s.id)}"></span>${short(s.label)}</td>
        <td>${pays[0]}</td><td>${pays[1]}</td><td>${pays[2]}</td>
      </tr>`;
    }).join('');

  const scatter = cfg.scatterPay ?? {};
  const wild = cfg.symbols.find((s) => s.kind === 'wild');
  const scatterSym = cfg.symbols.find((s) => s.kind === 'scatter');

  const fsBlock = cfg.freeSpins
    ? `<h3>Free spins</h3>
       <table class="pay">
         <thead><tr><th>Scatter</th><th>Giri</th><th>Moltiplicatore</th></tr></thead>
         <tbody>${Object.entries(cfg.freeSpins)
           .map(([count, v]) => `<tr><td>${count} scatter</td><td>${v.spins} giri</td><td>${mult(v.multiplier)}</td></tr>`)
           .join('')}</tbody>
       </table>
       <p class="note">Ogni ${cfg.freeSpinsRetrigger} scatter durante i free spins aggiunge ${cfg.freeSpinsRetrigger} giri, e la vincita dei giri gratuiti è moltiplicata per il moltiplicatore del bonus. I giri restano salvati sul server: puoi chiudere la pagina e riprendere da dove eri.</p>`
    : `<h3>Bonus</h3>
       <p class="note">I ${short(scatterSym?.label ?? 'scatter')} non attivano giri gratuiti: pagano subito in base al numero di simboli che compaiono sui rulli.</p>`;

  return `
  <div class="pt theme-${theme?.name ?? cfg.theme}">
  <h2>${cfg.name}</h2>
  <p class="lead">5 rulli · 3 righe · ${cfg.lineCount} linee · puntate da ${euro(cfg.betOptions[0])} a ${euro(cfg.betOptions.at(-1))}</p>

  <h3>Pagamenti (moltiplicatori della puntata di linea)</h3>
  <table class="pay">
    <thead><tr><th>Simbolo</th><th>3</th><th>4</th><th>5</th></tr></thead>
    <tbody>${payRows}</tbody>
  </table>

  <h3>Wild e Scatter</h3>
  <ul class="rules">
    <li><b>${short(wild?.label ?? 'Wild')}</b> sostituisce tutti i simboli tranne lo Scatter e paga come il simbolo più alto.</li>
    <li><b>${short(scatterSym?.label ?? 'Scatter')}</b>: paga ${scatter[3] ?? 0}×, ${scatter[4] ?? 0}× e ${scatter[5] ?? 0}× la puntata totale con 3, 4 e 5 simboli ovunque sui rulli.</li>
    <li>Le vincite si contano da sinistra verso destra a partire dal primo rullo; paga solo la combinazione più alta per linea.</li>
    <li>Le ${cfg.lineCount} linee sono sempre attive: la puntata viene divisa in parti uguali fra le linee.</li>
  </ul>

  ${fsBlock}

  <h3>Equità verificabile</h3>
  <p class="note">Server seed (hash): <code>${state.provablyFair.serverSeedHash.slice(0, 32)}…</code><br>
  Client seed: <code>${state.provablyFair.clientSeed}</code></p>
  <p class="note">Ogni esito è generato con HMAC-SHA256(server seed, client seed:nonce) prima che tu prema il pulsante. Rivelando il seed puoi ricostruire ogni giro con <code>node tools/verify.js --game ${cfg.id}</code>.</p>
  <div class="actions">
    <button class="ghost" id="reveal-seed">Rivela server seed</button>
    <button class="ghost" id="topup">Ricarica (+${euro(10000)})</button>
  </div>
  <div id="reveal-out" class="reveal"></div>
  <p class="note tiny">Gioco dimostrativo: nessun denaro reale.<br>Icone dei simboli: game-icons.net (CC BY 3.0).</p>
  </div>
  `;
}

export function openModal(html) {
  const modal = document.getElementById('modal');
  document.getElementById('modal-body').innerHTML = html;
  modal.classList.remove('hidden');
  return modal;
}

export function closeModal() {
  document.getElementById('modal')?.classList.add('hidden');
}
