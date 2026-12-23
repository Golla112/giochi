/**
 * Schedina in stile sportsbook per i tavoli del casinò (layout largo).
 * Genera l'HTML del pannello destro: selezioni con quota, fiches, riepilogo
 * puntata/vincita potenziale, pulsanti e cronologia esiti.
 */

import { money } from './config.js';

export const ROULETTE_ODDS = {
  straight: 36, split: 18, street: 12, corner: 9, line: 6,
  column: 3, dozen: 3,
  red: 2, black: 2, even: 2, odd: 2, low: 2, high: 2,
};

export const BACCARAT_ODDS = { player: 2, banker: 1.95, tie: 9 };

const BACCARAT_LABELS = { player: 'Giocatore', banker: 'Banco', tie: 'Pareggio' };

export const baccaratLabel = (k) => BACCARAT_LABELS[k] ?? k;
export const baccaratOdds = (k) => BACCARAT_ODDS[k] ?? 1;
export const rouletteOdds = (type) => ROULETTE_ODDS[type] ?? 2;

export function rouletteLabel(b) {
  const key = String(b.key ?? '');
  const nums = key ? key.split('-').join('–') : '';
  switch (b.type) {
    case 'straight': return `Pieno ${key}`;
    case 'split': return `Cavallo ${nums}`;
    case 'street': return `Terzina ${nums}`;
    case 'corner': return `Carré ${nums}`;
    case 'line': return `Sestina ${nums}`;
    case 'column': return `Colonna ${key}`;
    case 'dozen': return `Dozzina ${key}`;
    case 'red': return 'Rosso';
    case 'black': return 'Nero';
    case 'even': return 'Pari';
    case 'odd': return 'Dispari';
    case 'low': return 'Manque 1–18';
    case 'high': return 'Passe 19–36';
    default: return key || b.type;
  }
}

const ROULETTE_MARKETS = {
  straight: 'Pieno', split: 'Cavallo', street: 'Terzina', corner: 'Carré', line: 'Sestina',
  column: 'Colonna', dozen: 'Dozzina',
  red: 'Colore', black: 'Colore', even: 'Parità', odd: 'Parità', low: 'Metà', high: 'Metà',
};
export const rouletteMarket = (type) => ROULETTE_MARKETS[type] ?? 'Puntata';

export const numColor = (n) => (n === 0 ? 'green'
  : [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].includes(n) ? 'red' : 'black');

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const odds = (n) => Number(n).toFixed(2);
const compact = (cents) => `${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2).replace('.', ',')} €`;

function btn(a) {
  const reserved = new Set(['cs', 'label', 'sub', 'style', 'wide', 'disabled', 'data']);
  const fields = { ...a, ...(a.data ?? {}) };
  const extra = Object.entries(fields)
    .filter(([k]) => !reserved.has(k))
    .map(([k, v]) => ` data-${esc(k)}="${esc(v)}"`)
    .join('');
  const cls = `cs-btn cs-btn-${a.style ?? 'ghost'}${a.wide ? ' cs-btn-wide' : ''}`;
  return `<button class="${cls}" data-cs="${esc(a.cs)}"${extra}${a.disabled ? ' disabled' : ''}>`
    + `<span>${esc(a.label)}</span>${a.sub ? `<small>${esc(a.sub)}</small>` : ''}</button>`;
}

function handsHtml(d) {
  if (!d.hands?.length) return '';
  return `<div class="cs-hands">${d.hands.map((h) => {
    const cls = [
      'cs-hand',
      h.active ? 'is-active' : '',
      h.busted ? 'is-bust' : '',
      h.result === 'win' ? 'is-win' : h.result === 'lose' ? 'is-lose' : h.result === 'push' ? 'is-push' : '',
    ].filter(Boolean).join(' ');
    const res = h.busted ? 'SBALLATA'
      : h.result === 'win' ? (h.winCents > 0 ? `VINTA +${compact(h.winCents)}` : 'VINTA')
        : h.result === 'lose' ? 'PERSA'
          : h.result === 'push' ? 'PARI' : (h.active ? 'IN GIOCO' : '');
    const tags = [h.doubled ? '×2' : '', h.reale ? 'REALE' : ''].filter(Boolean).join(' ');
    return `<div class="${cls}">
      <span class="cs-hand-name">${esc(h.label)}${h.active ? ' <i>●</i>' : ''}${tags ? ` <em>${esc(tags)}</em>` : ''}</span>
      <b class="cs-hand-total">${esc(h.total)}</b>
      <small class="cs-hand-res">${esc(res)}</small>
    </div>`;
  }).join('')}</div>`;
}

function quickHtml(d) {
  if (!d.setup) return '';
  return `<div class="cs-quick">
    <button class="cs-qbtn" data-cs="undo"${d.canUndo ? '' : ' disabled'} title="Togli l'ultima fiche">↶ Annulla ultima</button>
    <button class="cs-qbtn" data-cs="repeat"${d.canRepeat ? '' : ' disabled'} title="Rimetti l'ultima puntata">↻ Ripeti</button>
    <button class="cs-qbtn cs-qbtn-x" data-cs="clear"${d.canClear ? '' : ' disabled'} title="Azzera tutte le fiches">✕ Pulisci</button>
  </div>`;
}

function selectionsHtml(d) {
  if (!d.selections.length) {
    return `<div class="cs-empty">
      <strong>Nessuna selezione</strong>
      <span>${d.game === 'roulette'
        ? 'Tocca un numero o una quota esterna per aggiungerla alla schedina.'
        : 'Tocca una quota per aggiungerla alla schedina.'}</span>
    </div>`;
  }
  return d.selections.map((s) => {
    const rm = s.removeData
      ? `<button class="cs-x" title="Rimuovi" data-cs="remove"${Object.entries(s.removeData).map(([k, v]) => ` data-${esc(k)}="${esc(v)}"`).join('')}${d.busy ? ' disabled' : ''}>×</button>`
      : '';
    return `<div class="cs-bet">
      <div class="cs-bet-head">
        <div class="cs-bet-info">
          <div class="cs-bet-market">${esc(s.market)}</div>
          <div class="cs-bet-title">${esc(s.title)}</div>
        </div>
        <span class="cs-quote">${odds(s.quota)}</span>
        ${rm}
      </div>
      <div class="cs-bet-foot">
        <div><span class="cs-mini">PUNTATA</span><b>${money(s.stake)}</b></div>
        <div class="cs-bet-win"><span class="cs-mini">VINCITA POTENZIALE</span><b class="cs-green">${money(s.potential)}</b></div>
      </div>
    </div>`;
  }).join('');
}

function baccaratMarketsHtml(d) {
  const keys = ['player', 'banker', 'tie'];
  return `<div class="cs-market">
    <div class="cs-sec-label">MERCATO <span>Vincente</span></div>
    <div class="cs-odds-grid">
      ${keys.map((k) => {
        const stake = d.placed?.[k] ?? 0;
        return `<button class="cs-odd${stake > 0 ? ' on' : ''}" data-cs="pick" data-kind="baccarat" data-key="${k}"${d.busy ? ' disabled' : ''}>
          <span class="cs-odd-name">${baccaratLabel(k)}</span>
          <span class="cs-odd-quote">${odds(baccaratOdds(k))}</span>
          ${stake > 0 ? `<span class="cs-odd-stake">${money(stake)}</span>` : '<span class="cs-odd-hint">tocca per puntare</span>'}
        </button>`;
      }).join('')}
    </div>
  </div>`;
}

function rouletteMarketsHtml(d) {
  const stakeOf = (type, key) => d.bets.find((b) => b.type === type && String(b.key) === String(key))?.stakeCents ?? 0;
  let nums = '';
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 12; c++) {
      const n = 3 * c + (3 - r);
      const col = numColor(n);
      const staked = stakeOf('straight', String(n)) > 0;
      nums += `<button class="cs-rn cs-rn-${col}${staked ? ' on' : ''}" title="Pieno ${n} · quota ${odds(rouletteOdds('straight'))}" data-cs="pick" data-kind="roulette" data-type="straight" data-key="${n}" style="grid-column:${c + 1};grid-row:${r + 1};"${d.busy ? ' disabled' : ''}>${n}</button>`;
    }
  }
  const zeroStake = stakeOf('straight', '0') > 0;
  const outside = [
    ['ROSSO', 'red', ''], ['NERO', 'black', ''], ['PARI', 'even', ''],
    ['DISPARI', 'odd', ''], ['1–18', 'low', ''], ['19–36', 'high', ''],
    ['DOZZINA 1', 'dozen', '1'], ['DOZZINA 2', 'dozen', '2'], ['DOZZINA 3', 'dozen', '3'],
    ['COLONNA 1', 'column', '1'], ['COLONNA 2', 'column', '2'], ['COLONNA 3', 'column', '3'],
  ];
  return `<div class="cs-market">
    <div class="cs-sec-label">PANNO <span>Tocca un numero per il pieno</span></div>
    <div class="cs-rgrid">
      <button class="cs-rn cs-rn-zero${zeroStake ? ' on' : ''}" title="Pieno 0 · quota 36.00" data-cs="pick" data-kind="roulette" data-type="straight" data-key="0"${d.busy ? ' disabled' : ''}>0</button>
      <div class="cs-rnums">${nums}</div>
    </div>
    <div class="cs-sec-label" style="margin-top:10px;">PUNTATE ESTERNE <span>Quote fisse</span></div>
    <div class="cs-out-grid">
      ${outside.map(([label, type, key]) => {
        const stake = stakeOf(type, key);
        const q = rouletteOdds(type);
        return `<button class="cs-out${stake > 0 ? ' on' : ''}${type === 'red' ? ' cs-out-red' : type === 'black' ? ' cs-out-black' : ''}" data-cs="pick" data-kind="roulette" data-type="${type}" data-key="${key}"${d.busy ? ' disabled' : ''}>
          <span class="cs-out-name">${label}</span>
          <span class="cs-out-q">${odds(q)}</span>
          ${stake > 0 ? `<span class="cs-out-stake">${money(stake)}</span>` : ''}
        </button>`;
      }).join('')}
    </div>
  </div>`;
}

function chipsHtml(d) {
  const cards = d.game !== 'baccarat' && d.game !== 'roulette';
  const chips = d.chips.map((c) => `<button class="cs-chip${c.selected ? ' on' : ''}" data-cs="chip" data-value="${c.value}" title="Fiche ${c.label} €"${d.busy ? ' disabled' : ''}>
      <span class="cs-chip-eur">€</span>
      <span class="cs-chip-disc" style="--chip:${c.color}">${c.label}</span>
    </button>`).join('');
  return `<div class="cs-chips">
    <div class="cs-sec-label">${cards ? 'FICHES <span>Si sommano alla puntata</span>' : 'FICHES <span>Scegli l\'importo da piazzare</span>'}</div>
    <div class="cs-chips-row">
      <div class="cs-chips-list">${chips}</div>
      <div class="cs-chip-total">
        <span>${cards ? 'PUNTATA' : 'FICHE'}</span>
        <b>${money(cards ? d.chipTotal : d.bet)}</b>
        ${cards ? `<button class="cs-clear-chips" data-cs="clear-card"${(!d.chipTotal || d.busy) ? ' disabled' : ''}>AZZERA</button>` : ''}
      </div>
    </div>
  </div>`;
}

function historyHtml(d) {
  if (!d.history.length) return '';
  const cells = d.history.map((h) => {
    if (d.game === 'roulette') {
      const col = numColor(h);
      return `<span class="cs-hcell cs-hcell-${col}">${h}</span>`;
    }
    const cls = h.tone === 'p' ? 'cs-hcell-p' : h.tone === 'b' ? 'cs-hcell-b' : h.tone === 't' ? 'cs-hcell-t'
      : h.tone === 'win' ? 'cs-hcell-win' : h.tone === 'lose' ? 'cs-hcell-lose' : 'cs-hcell-push';
    return `<span class="cs-hcell ${cls}">${esc(h.label)}</span>`;
  }).join('');
  const legend = d.game === 'roulette' ? 'ULTIMI NUMERI'
    : d.game === 'baccarat' ? 'ULTIMI ESITI · P PUNTO · B BANCO · T PAREGGIO'
      : 'ULTIMI ESITI · V VINTA · P PERSA · = PARI';
  return `<div class="cs-history">
    <div class="cs-sec-label">${legend}</div>
    <div class="cs-hist-row">${cells}</div>
  </div>`;
}

export function buildSlipHtml(d) {
  const count = d.selections.length;
  const typeLabel = d.gameTitle ?? 'Tavolo';
  const toneClass = d.status.tone ? ` cs-status-${d.status.tone}` : '';
  const markets = d.setup
    ? (d.game === 'baccarat' ? baccaratMarketsHtml(d) : d.game === 'roulette' ? rouletteMarketsHtml(d) : '')
    : '';
  const quotaRow = d.singleQuota ? `<div class="cs-sum-row"><span>Quota</span><b>${odds(d.singleQuota)}</b></div>` : '';
  const warning = d.warn ? `<div class="cs-warn">${esc(d.warn)}</div>` : '';

  const flashTone = d.flash?.tone === 'win' ? 'win' : d.flash?.tone === 'lose' ? 'lose' : 'push';
  const flash = d.flash ? `<div class="cs-flash cs-flash-${flashTone}">${esc(d.flash.text)}</div>` : '';

  return `
    ${flash}
    <div class="cs-top">
      <div class="cs-bal"><span>SALDO</span><strong>${money(d.balance)}</strong></div>
      <div class="cs-top-btns">
        <button class="cs-ico" title="Ricarica crediti" data-cs="topup">＋</button>
        <button class="cs-ico" title="Audio" data-cs="mute">${d.muted ? '✕' : '♪'}</button>
        <button class="cs-ico" title="Regole e limiti" data-cs="help">?</button>
      </div>
    </div>
    <div class="cs-left">
      <div class="cs-card">
        <div class="cs-head">
          <div class="cs-title-row">
            <div class="cs-title"><span class="cs-logo">▦</span> SCHEDINA <span class="cs-badge">${count}</span></div>
            <span class="cs-type">${esc(typeLabel)}</span>
          </div>
          <div class="cs-status${toneClass}">
            <div class="cs-status-title">${esc(d.status.title)}</div>
            <div class="cs-status-sub">${esc(d.status.sub)}</div>
          </div>
          ${handsHtml(d)}
        </div>
        <div class="cs-body">
          ${warning}
          ${markets}
          ${quickHtml(d)}
          <div class="cs-bets">
            <div class="cs-sec-label">${d.setup ? 'SELEZIONI' : 'PUNTATA IN CORSO'} <span>${count} ${count === 1 ? 'selezione' : 'selezioni'}</span></div>
            ${selectionsHtml(d)}
          </div>
          ${d.setup ? chipsHtml(d) : ''}
          ${historyHtml(d)}
          <div class="cs-rules">${esc(d.footer ?? '')}</div>
        </div>
        <div class="cs-foot">
          <div class="cs-sum">
            <div class="cs-sum-row"><span>Selezioni</span><b>${count}</b></div>
            ${quotaRow}
            <div class="cs-sum-row"><span>Puntata totale</span><b>${money(d.totalStake)}</b></div>
            <div class="cs-sum-row cs-sum-win"><span>Vincita potenziale</span><b>${money(d.totalPotential)}</b></div>
          </div>
          ${d.actions.length ? `<div class="cs-actions${d.actions.length > 1 ? ' cs-actions-grid' : ''}">${d.actions.map(btn).join('')}</div>` : ''}
        </div>
      </div>
    </div>`;
}
