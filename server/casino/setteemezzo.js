/**
 * Sette e Mezzo con carte siciliane (40 carte: 4 semi × 10 valori).
 *
 * Valori: 1-7 valgono il loro numero; Fante, Cavallo e Re valgono mezzo punto.
 * Il Re di Denari è la "matta": da solo vale mezzo punto (quindi si deve
 * pescare almeno un'altra carta), insieme ad altre carte vale il valore
 * più alto possibile senza superare 7 e mezzo.
 *
 * Regole:
 * - Il giocatore riceve una carta scoperta, il banco una coperta.
 * - Il giocatore può chiedere carta oppure stare; oltre 7,5 sballa e perde.
 * - Il banco scopre e pesca finché non arriva almeno a 6 (sta da 6 in su:
 *   6, 6,5, 7, 7,5). È la regola del tavolo che tiene il banco in utile:
 *   con "sta su 7" il giocatore avrebbe un vantaggio.
 * - Vince chi si avvicina di più a 7,5; a parità di punteggio vince il banco.
 * - Il 7 e mezzo "reale" (con due carte) batte qualsiasi 7 e mezzo fatto con
 *   più carte e paga 2 a 1. Il 7 e mezzo con più carte paga 1 a 1.
 *   La vincita normale paga 1 a 1.
 */

import { sicilianDeck, shuffle, draw } from './cards.js';

const isWild = (c) => c.r === 'R' && c.s === 'D';
const baseValue = (c) => (['1', '2', '3', '4', '5', '6', '7'].includes(c.r) ? Number(c.r) : 0.5);

export function smTotal(cards) {
  if (!cards.length) return 0;
  const wild = cards.find(isWild);
  if (wild) {
    if (cards.length === 1) return 0.5;
    const rest = cards.filter((c) => c !== wild).reduce((s, c) => s + baseValue(c), 0);
    const need = 7.5 - rest;
    if (need >= 0.5 && need <= 7) return 7.5;
    return rest + 0.5;
  }
  return cards.reduce((s, c) => s + baseValue(c), 0);
}

/** 7 e mezzo "reale": esattamente due carte. */
export const isReale = (cards) => cards.length === 2 && smTotal(cards) === 7.5;

export function createSetteMezzo({ rand32, betCents, firstPlay = false }) {
  const deck = shuffle(sicilianDeck(), rand32);
  const state = {
    game: 'setteemezzo',
    phase: 'player',
    firstPlay,

    betCents,
    totalStakeCents: betCents,
    totalWinCents: 0,
    winCents: 0,
    result: null,
    busted: false,
    deck,
    player: [draw(deck)],
    dealer: [draw(deck)],
  };
  if (smTotal(state.player) === 7.5) finish(state);
  return state;
}

export function setteMezzoAction(state, action) {
  if (state.phase !== 'player') {
    throw Object.assign(new Error('La mano è chiusa'), { status: 409, code: 'NO_ROUND' });
  }
  if (action === 'card') {
    state.player.push(draw(state.deck));
    const total = smTotal(state.player);
    if (total > 7.5) {
      state.busted = true;
      finish(state);
    } else if (total === 7.5) {
      finish(state);
    }
    return;
  }
  if (action === 'stand') {
    finish(state);
    return;
  }
  throw Object.assign(new Error('Azione non valida'), { status: 400, code: 'ILLEGAL' });
}

function finish(state) {
  if (!state.busted) {
    while (smTotal(state.dealer) < 6) state.dealer.push(draw(state.deck));
  }

  const p = smTotal(state.player);
  const d = smTotal(state.dealer);
  const pReale = isReale(state.player);
  const dReale = isReale(state.dealer);
  const playerBust = state.busted || p > 7.5;
  const dealerBust = d > 7.5;

  let playerWins = false;
  if (!playerBust) {
    if (dealerBust) playerWins = true;
    else if (pReale && !dReale) playerWins = true;
    else if (dReale) playerWins = false;
    else playerWins = p > d;
  }

  if (state.firstPlay) playerWins = false;

  state.result = playerWins ? 'win' : 'lose';
  state.winCents = playerWins ? state.betCents * (pReale ? 3 : 2) : 0; // reale 2:1, altrimenti 1:1
  state.totalWinCents = state.winCents;
  state.phase = 'settled';
}

export function setteMezzoView(state) {
  const hide = state.phase === 'player';
  const pTotal = smTotal(state.player);
  const dTotal = smTotal(state.dealer);
  return {
    game: 'setteemezzo',
    phase: state.phase,
    betCents: state.betCents,
    totalStakeCents: state.totalStakeCents,
    totalWinCents: state.totalWinCents,
    winCents: state.winCents,
    busted: state.busted,
    result: state.result,
    player: { cards: state.player, total: pTotal, reale: isReale(state.player) },
    dealer: {
      cards: state.dealer.map((c, i) => (hide && i === 0 ? { hidden: true } : c)),
      total: hide ? null : dTotal,
      reale: hide ? false : isReale(state.dealer),
    },
    canCard: state.phase === 'player',
    canStand: state.phase === 'player',
  };
}
