/**
 * Mazzi, mescolata e pescata per i giochi da tavolo.
 *
 * La mescolata usa lo stesso stream HMAC-SHA256 del resto del progetto
 * (server/game/rng.js): il risultato e' deciso dal server e verificabile
 * quando la sessione viene rivelata.
 */

/* ── carte francesi (52) ─────────────────────────────────────────────────── */

export const SUITS = ['S', 'H', 'D', 'C']; // Picche, Cuori, Quadri, Fiori
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function standardDeck(copies = 1) {
  const deck = [];
  for (let c = 0; c < copies; c++) {
    for (const s of SUITS) for (const r of RANKS) deck.push({ r, s });
  }
  return deck;
}

/* ── carte siciliane (40) ────────────────────────────────────────────────── */

export const SICILIAN_SUITS = ['D', 'C', 'S', 'B']; // Denari, Coppe, Spade, Bastoni
export const SICILIAN_RANKS = ['1', '2', '3', '4', '5', '6', '7', 'F', 'C', 'R']; // Fante, Cavallo, Re

export function sicilianDeck() {
  const deck = [];
  for (const s of SICILIAN_SUITS) for (const r of SICILIAN_RANKS) deck.push({ r, s });
  return deck;
}

/** Fisher-Yates con uint32 uniforme dallo stream provably fair. */
export function shuffle(deck, rand32) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor((rand32() / 4294967296) * (i + 1));
    const t = deck[i];
    deck[i] = deck[j];
    deck[j] = t;
  }
  return deck;
}

export const draw = (deck) => deck.pop();
