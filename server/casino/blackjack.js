/**
 * Blackjack — regole da casinò.
 *
 * - 6 mazzi (312 carte), mescolati a ogni mano.
 * - Il banco sta su tutte le 17 (anche morbide).
 * - Peek: con un Asso o un 10 scoperto il banco controlla subito il blackjack.
 *   Se ce l'ha la mano si chiude prima che il giocatore agisca.
 * - Assicurazione: con l'Asso scoperto del banco il giocatore può puntare metà
 *   della puntata; se il banco ha blackjack paga 2 a 1, altrimenti si perde.
 * - Blackjack (21 con due carte) paga 3 a 2.
 * - Il giocatore può: chiedere carta, stare, raddoppiare (sempre con due
 *   carte, anche su 21), dividere (due carte dello stesso valore/punteggio,
 *   fino a 4 mani; dopo la divisione un 21 con due carte paga 1 a 1). Gli assi
 *   divisi ricevono una sola carta ciascuno.
 * - Pareggio: la puntata torna al giocatore.
 * - La carta coperta del banco non viene mai mandata al client prima della
 *   rivelazione: arriva come `{ hidden: true }`.
 */

import { standardDeck, shuffle, draw } from './cards.js';

const DECKS = 6;
const isTen = (c) => ['10', 'J', 'Q', 'K'].includes(c.r);
const cardPoints = (c) => (c.r === 'A' ? 11 : isTen(c) ? 10 : Number(c.r));
const err = (status, message, code) => Object.assign(new Error(message), { status, code });

/** Valore migliore della mano (l'asso vale 11 se non sballa). */
export function handValue(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.r === 'A') aces += 1;
    else total += cardPoints(c);
  }
  total += aces;
  let soft = false;
  if (aces > 0 && total + 10 <= 21) {
    total += 10;
    soft = true;
  }
  return { total, soft };
}

const isNatural = (cards) => cards.length === 2 && handValue(cards).total === 21;
const sameValue = (a, b) => cardPoints(a) === cardPoints(b);
/** Assicurazione: metà della puntata originale. */
export const insuranceAmount = (betCents) => Math.max(1, Math.floor(betCents / 2));

export function createBlackjack({ rand32, deck: shoeDeck = null, betCents, spots = null, firstPlay = false }) {
  const stakes = (Array.isArray(spots) && spots.length ? spots : [betCents]).slice(0, 3);
  const totalBet = stakes.reduce((s, v) => s + v, 0);
  const deck = shoeDeck ?? shuffle(standardDeck(DECKS), rand32);
  const state = {
    game: 'blackjack',
    phase: 'player',
    firstPlay,

    betCents: totalBet,
    totalStakeCents: totalBet,
    totalWinCents: 0,
    insurance: 0,
    insuranceWinCents: 0,
    deck,
    dealer: [],
    hands: stakes.map((stake, slot) => ({
      id: slot, cards: [], betCents: stake, slot, status: 'playing', doubled: false, natural: false,
    })),
    nextHandId: stakes.length,
    active: 0,
  };

  // distribuzione: una carta a ogni casella, carta scoperta del banco, poi
  // la seconda carta a ogni casella e la carta coperta del banco.
  for (const h of state.hands) h.cards.push(draw(deck));
  state.dealer.push(draw(deck));
  for (const h of state.hands) h.cards.push(draw(deck));
  state.dealer.push(draw(deck));

  for (const h of state.hands) {
    const nat = isNatural(h.cards);
    h.natural = nat;
    if (nat) h.status = 'blackjack';
  }
  const dBJ = isNatural(state.dealer);
  if (dBJ) { settle(state); return state; }

  const next = state.hands.findIndex((h) => h.status === 'playing');
  if (next === -1) { settle(state); return state; }
  state.active = next;

  // peek: con l'Asso scoperto si offre prima l'assicurazione, poi si controlla
  if (cardPoints(state.dealer[0]) === 11) state.phase = 'insurance';
  return state;
}

/** Dopo l'assicurazione (o senza) il banco controlla il blackjack. */
function resolvePeek(state) {
  if (isNatural(state.dealer)) { settle(state); return; }
  const next = state.hands.findIndex((h) => h.status === 'playing');
  if (next === -1) { settle(state); return; }
  state.active = next;
  state.phase = 'player';
}

/** Costo extra (in centesimi) di double/split/assicurazione. Lancia se la mossa non è legale. */
export function blackjackExtraCost(state, action) {
  if (action === 'insure') {
    if (state.phase !== 'insurance') throw err(400, 'Assicurazione non disponibile', 'ILLEGAL');
    return insuranceAmount(state.betCents);
  }
  if (action === 'noinsure') {
    if (state.phase !== 'insurance') throw err(400, 'Assicurazione non disponibile', 'ILLEGAL');
    return 0;
  }
  if (state.phase !== 'player') throw err(409, 'La mano è chiusa', 'NO_ROUND');
  const hand = state.hands[state.active];
  if (action === 'double') {
    if (hand.cards.length !== 2 || hand.doubled || hand.status !== 'playing') {
      throw err(400, 'Raddoppio non disponibile: servono due carte', 'ILLEGAL');
    }
    return hand.betCents;
  }
  if (action === 'split') {
    if (hand.cards.length !== 2 || !sameValue(hand.cards[0], hand.cards[1]) || hand.status !== 'playing') {
      throw err(400, 'Divisione non disponibile: servono due carte dello stesso valore', 'ILLEGAL');
    }
    if (state.hands.length >= 6) {
      throw err(400, 'Massimo 6 mani dopo la divisione', 'ILLEGAL');
    }
    return hand.betCents;
  }
  if (action !== 'hit' && action !== 'stand') {
    throw err(400, 'Azione non valida', 'ILLEGAL');
  }
  return 0;
}

export function applyBlackjackAction(state, action) {
  if (action === 'insure') {
    if (state.phase !== 'insurance') throw err(400, 'Assicurazione non disponibile', 'ILLEGAL');
    state.insurance = insuranceAmount(state.betCents);
    resolvePeek(state);
    return;
  }
  if (action === 'noinsure') {
    if (state.phase !== 'insurance') throw err(400, 'Assicurazione non disponibile', 'ILLEGAL');
    resolvePeek(state);
    return;
  }

  if (state.phase !== 'player') {
    throw err(409, 'La mano è chiusa', 'NO_ROUND');
  }
  const hand = state.hands[state.active];

  if (action === 'hit') {
    hand.cards.push(draw(state.deck));
    const v = handValue(hand.cards);
    if (v.total > 21) hand.status = 'bust';
    else if (v.total === 21) hand.status = 'stand';
    if (hand.status !== 'playing') advance(state);
    return;
  }

  if (action === 'stand') {
    hand.status = 'stand';
    advance(state);
    return;
  }

  if (action === 'double') {
    hand.betCents *= 2;
    hand.doubled = true;
    hand.cards.push(draw(state.deck));
    hand.status = handValue(hand.cards).total > 21 ? 'bust' : 'stand';
    advance(state);
    return;
  }

  if (action === 'split') {
    const moved = hand.cards.pop();
    const extra = { id: state.nextHandId++, cards: [moved, draw(state.deck)], betCents: hand.betCents, slot: hand.slot, status: 'playing', doubled: false, natural: false };
    hand.cards.push(draw(state.deck));
    hand.natural = false;

    if (moved.r === 'A') {
      // assi divisi: una carta sola per mano, si sta subito
      hand.status = 'stand';
      extra.status = 'stand';
    } else {
      // un 21 con due carte dopo la divisione si ferma da solo (paga 1 a 1)
      if (handValue(hand.cards).total === 21) hand.status = 'stand';
      if (handValue(extra.cards).total === 21) extra.status = 'stand';
    }
    state.hands.splice(state.active + 1, 0, extra);
    if (hand.status === 'stand') advance(state);
    return;
  }

  throw err(400, 'Azione non valida', 'ILLEGAL');
}

/** Passa alla mano successiva ancora da giocare, o fa giocare il banco. */
function advance(state) {
  for (let i = state.active + 1; i < state.hands.length; i++) {
    if (state.hands[i].status === 'playing') {
      state.active = i;
      return;
    }
  }
  dealerPlay(state);
}

function dealerPlay(state) {
  state.phase = 'dealer';
  while (handValue(state.dealer).total < 17) state.dealer.push(draw(state.deck));
  settle(state);
}

function settle(state) {
  // il banco chiama sempre fino a 17 (e si ferma a 17), tranne col blackjack naturale
  const dealerBJ = isNatural(state.dealer);
  if (!dealerBJ) {
    while (handValue(state.dealer).total < 17) state.dealer.push(draw(state.deck));
  }
  const dealer = handValue(state.dealer);
  let total = 0;

  for (const h of state.hands) {
    const v = handValue(h.cards);
    if (h.status === 'bust') {
      h.result = 'lose';
      h.winCents = 0;
    } else if (h.status === 'blackjack') {
      if (dealerBJ) {
        h.result = 'push';
        h.winCents = h.betCents;
      } else {
        h.result = 'win';
        h.winCents = Math.round(h.betCents * 2.5); // 3 a 2
      }
    } else if (dealerBJ) {
      h.result = 'lose';
      h.winCents = 0;
    } else if (dealer.total > 21 || v.total > dealer.total) {
      h.result = 'win';
      h.winCents = h.betCents * 2;
    } else if (v.total === dealer.total) {
      h.result = 'push';
      h.winCents = h.betCents;
    } else {
      h.result = 'lose';
      h.winCents = 0;
    }
    total += h.winCents;
  }

  // assicurazione: paga 2 a 1 solo se il banco ha blackjack
  state.insuranceWinCents = state.insurance > 0 && dealerBJ ? state.insurance * 3 : 0;
  total += state.insuranceWinCents;

  // Prima mano a questo tavolo: il banco fa perdere il giocatore.
  if (state.firstPlay) {
    for (const h of state.hands) {
      h.result = 'lose';
      h.winCents = 0;
    }
    state.insuranceWinCents = 0;
    total = 0;
  }

  state.totalWinCents = total;
  state.phase = 'settled';
}

/** Vista pubblica: la carta coperta del banco resta segreta fino alla fine. */
export function blackjackView(state) {
  const hideDealer = state.phase === 'player' || state.phase === 'insurance';
  const hand = state.hands[state.active];
  const dv = handValue(state.dealer);

  return {
    game: 'blackjack',
    phase: state.phase,
    betCents: state.betCents,
    totalStakeCents: state.totalStakeCents,
    totalWinCents: state.totalWinCents,
    dealer: {
      cards: state.dealer.map((c, i) => (hideDealer && i === 1 ? { hidden: true } : c)),
      total: hideDealer ? null : dv.total,
      soft: hideDealer ? false : dv.soft,
    },
    hands: state.hands.map((h, i) => {
      const v = handValue(h.cards);
      return {
        index: i,
        id: h.id ?? i,
        slot: h.slot ?? i,
        cards: h.cards,
        betCents: h.betCents,
        total: v.total,
        soft: v.soft,
        status: h.status,
        doubled: h.doubled,
        result: h.result ?? null,
        winCents: h.winCents ?? 0,
      };
    }),
    activeHand: state.active,
    insurance: {
      offered: state.phase === 'insurance',
      costCents: insuranceAmount(state.betCents),
      betCents: state.insurance,
      winCents: state.insuranceWinCents ?? 0,
    },
    canInsure: state.phase === 'insurance',
    canHit: state.phase === 'player',
    canStand: state.phase === 'player',
    canDouble: state.phase === 'player'
      && hand.cards.length === 2
      && !hand.doubled
      && hand.status === 'playing',
    canSplit: state.phase === 'player'
      && hand.cards.length === 2
      && sameValue(hand.cards[0], hand.cards[1])
      && hand.status === 'playing'
      && state.hands.length < 6,
  };
}
