/**
 * Sette e Mezzo con carte siciliane (40 carte: 4 semi × 10 valori).
 *
 * Valori: 1-7 valgono il loro numero; Fante, Cavallo e Re valgono mezzo punto.
 * Il Re di Denari è la "matta": da solo vale mezzo punto (quindi si deve
 * pescare almeno un'altra carta), insieme ad altre carte vale il valore
 * più alto possibile senza superare 7 e mezzo.
 *
 * Si può giocare su 1, 2 o 3 caselle: ognuna è una mano separata contro lo
 * stesso banco, con la propria puntata.
 *
 * Regole:
 * - Ogni casella riceve una carta scoperta, il banco una coperta.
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

export function createSetteMezzo({ rand32, deck: shoeDeck = null, betCents, spots = null, firstPlay = false }) {
  const stakes = (Array.isArray(spots) && spots.length ? spots : [betCents]).slice(0, 3);
  const totalBet = stakes.reduce((s, v) => s + v, 0);
  const deck = shoeDeck ?? shuffle(sicilianDeck(), rand32);
  const state = {
    game: 'setteemezzo',
    phase: 'player',
    firstPlay,

    betCents: totalBet,
    totalStakeCents: totalBet,
    totalWinCents: 0,
    winCents: 0,
    deck,
    dealer: [draw(deck)],
    hands: stakes.map((stake) => ({
      cards: [draw(deck)],
      betCents: stake,
      status: 'playing',
      busted: false,
      result: null,
      winCents: 0,
    })),
    active: 0,
  };
  for (const h of state.hands) {
    if (smTotal(h.cards) === 7.5) h.status = 'stand';
  }
  const next = state.hands.findIndex((h) => h.status === 'playing');
  if (next === -1) finish(state);
  else state.active = next;
  return state;
}

export function setteMezzoAction(state, action) {
  if (state.phase !== 'player') {
    throw Object.assign(new Error('La mano è chiusa'), { status: 409, code: 'NO_ROUND' });
  }
  const hand = state.hands[state.active];
  if (action === 'card') {
    hand.cards.push(draw(state.deck));
    const total = smTotal(hand.cards);
    if (total > 7.5) {
      hand.busted = true;
      hand.status = 'bust';
    } else if (total === 7.5) {
      hand.status = 'stand';
    }
    advance(state);
    return;
  }
  if (action === 'stand') {
    hand.status = 'stand';
    advance(state);
    return;
  }
  throw Object.assign(new Error('Azione non valida'), { status: 400, code: 'ILLEGAL' });
}

function advance(state) {
  for (let i = state.active + 1; i < state.hands.length; i++) {
    if (state.hands[i].status === 'playing') {
      state.active = i;
      return;
    }
  }
  finish(state);
}

function finish(state) {
  const anyLive = state.hands.some((h) => !h.busted && smTotal(h.cards) <= 7.5);
  if (anyLive) {
    while (smTotal(state.dealer) < 6) state.dealer.push(draw(state.deck));
  }

  const d = smTotal(state.dealer);
  const dReale = isReale(state.dealer);
  const dealerBust = d > 7.5;

  let totalWin = 0;
  for (const h of state.hands) {
    const p = smTotal(h.cards);
    const pReale = isReale(h.cards);
    const playerBust = h.busted || p > 7.5;

    let playerWins = false;
    if (!playerBust) {
      if (dealerBust) playerWins = true;
      else if (pReale && !dReale) playerWins = true;
      else if (dReale) playerWins = false;
      else playerWins = p > d;
    }
    if (state.firstPlay) playerWins = false;

    h.result = playerWins ? 'win' : 'lose';
    h.winCents = playerWins ? h.betCents * (pReale ? 3 : 2) : 0;
    totalWin += h.winCents;
  }

  state.winCents = totalWin;
  state.totalWinCents = totalWin;
  state.phase = 'settled';
}

export function setteMezzoView(state) {
  const hide = state.phase === 'player';
  const dTotal = smTotal(state.dealer);
  return {
    game: 'setteemezzo',
    phase: state.phase,
    betCents: state.betCents,
    totalStakeCents: state.totalStakeCents,
    totalWinCents: state.totalWinCents,
    winCents: state.winCents,
    dealer: {
      cards: state.dealer.map((c, i) => (hide && i === 0 ? { hidden: true } : c)),
      total: hide ? null : dTotal,
      reale: hide ? false : isReale(state.dealer),
    },
    hands: state.hands.map((h, i) => {
      const total = smTotal(h.cards);
      return {
        index: i,
        cards: h.cards,
        betCents: h.betCents,
        total,
        reale: isReale(h.cards),
        busted: h.busted || total > 7.5,
        status: h.status,
        result: h.result,
        winCents: h.winCents ?? 0,
      };
    }),
    activeHand: state.active,
    canCard: state.phase === 'player',
    canStand: state.phase === 'player',
  };
}
