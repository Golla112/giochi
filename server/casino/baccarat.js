/**
 * Baccarat — Punto Banco, regole complete.
 *
 * - 8 mazzi (416 carte).
 * - Punto e Banco ricevono due carte; i 10, le figure e i Re valgono 0,
 *   l'asso vale 1; si tiene solo l'ultima cifra del totale.
 * - Con 8 o 9 ("naturale") nessuno pesca.
 * - Punto pesca con 0-5, sta con 6-7.
 * - Banco pesca con 0-2; con 3-6 dipende dalla terza carta del Punto,
 *   secondo la tabella classica; con 7 sta.
 * - Puntate: PUNTO 1 a 1, BANCO 1 a 1 meno il 5% di commissione, PAREGGIO 8 a 1.
 *   In caso di pareggio le puntate su Punto e Banco vengono restituite.
 */

import { standardDeck, shuffle, draw } from './cards.js';

const DECKS = 8;

const value = (c) => (c.r === 'A' ? 1 : ['10', 'J', 'Q', 'K'].includes(c.r) ? 0 : Number(c.r));
export const baccaratTotal = (cards) => cards.reduce((s, c) => s + value(c), 0) % 10;

export function playBaccarat({ rand32, deck: shoeDeck = null, bets }) {
  const deck = shoeDeck ?? shuffle(standardDeck(DECKS), rand32);
  const player = [draw(deck), draw(deck)];
  const banker = [draw(deck), draw(deck)];

  let pt = baccaratTotal(player);
  let bt = baccaratTotal(banker);
  const natural = pt >= 8 || bt >= 8;
  let third = null;

  if (!natural) {
    if (pt <= 5) {
      third = draw(deck);
      player.push(third);
      pt = baccaratTotal(player);
    }

    let bankerDraws = false;
    if (!third) {
      bankerDraws = bt <= 5;
    } else {
      const t = value(third);
      if (bt <= 2) bankerDraws = true;
      else if (bt === 3) bankerDraws = t !== 8;
      else if (bt === 4) bankerDraws = t >= 2 && t <= 7;
      else if (bt === 5) bankerDraws = t >= 4 && t <= 7;
      else if (bt === 6) bankerDraws = t === 6 || t === 7;
    }
    if (bankerDraws) {
      banker.push(draw(deck));
      bt = baccaratTotal(banker);
    }
  }

  const outcome = pt > bt ? 'player' : bt > pt ? 'banker' : 'tie';

  const payouts = bets.map((b) => {
    let winCents = 0;
    let result = 'lose';
    if (b.on === outcome) {
      result = 'win';
      if (b.on === 'tie') winCents = b.stakeCents * 9; // 8 a 1 + puntata
      else if (b.on === 'player') winCents = b.stakeCents * 2;
      else winCents = b.stakeCents + Math.floor(b.stakeCents * 0.95); // 5% di commissione
    } else if (outcome === 'tie' && (b.on === 'player' || b.on === 'banker')) {
      result = 'push';
      winCents = b.stakeCents;
    }
    return { on: b.on, stakeCents: b.stakeCents, winCents, result };
  });

  return {
    game: 'baccarat',
    phase: 'settled',
    player: { cards: player, total: baccaratTotal(player), natural: natural && baccaratTotal(player) >= 8 && player.length === 2 },
    banker: { cards: banker, total: baccaratTotal(banker), natural: natural && baccaratTotal(banker) >= 8 && banker.length === 2 },
    outcome,
    bets: payouts,
    totalStakeCents: bets.reduce((s, b) => s + b.stakeCents, 0),
    totalWinCents: payouts.reduce((s, p) => s + p.winCents, 0),
  };
}
