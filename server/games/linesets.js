/**
 * Set di linee condivisi da tutte le slot 5x3.
 *
 * Erano definiti dentro server/games/index.js; vivono qui perche' li usano sia
 * il catalogo sia tools/build-pack.js (che deve calcolare l'RTP dei giochi
 * generati prima di scriverne la definizione).
 */

/** 5 linee classiche del fruttato: orizzontali + due diagonali. */
export const LINES_5 = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
];

/** 20 linee del gioco egizio (le stesse di sempre). */
export const LINES_20 = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 1, 0, 1],
  [1, 2, 1, 2, 1],
  [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2],
  [0, 1, 0, 1, 0],
  [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1],
  [1, 1, 2, 1, 1],
  [0, 2, 1, 2, 0],
  [2, 0, 1, 0, 2],
  [0, 2, 0, 2, 0],
];

/** 25 linee del tempio di Cleopatra: le 20 classiche piu' cinque varianti. */
export const LINES_25 = [
  ...LINES_20,
  [0, 0, 1, 1, 1],
  [2, 2, 1, 1, 1],
  [1, 0, 0, 1, 2],
  [1, 2, 2, 1, 0],
  [2, 0, 0, 2, 0],
];

/** 30 linee: le 25 del tempio piu' cinque varianti "a V". */
export const LINES_30 = [
  ...LINES_25,
  [1, 0, 0, 0, 0],
  [1, 2, 2, 2, 2],
  [0, 1, 2, 2, 2],
  [2, 1, 0, 0, 0],
  [1, 2, 1, 0, 1],
];

/** 40 linee: le 30 del drago piu' dieci varianti. */
export const LINES_40 = [
  ...LINES_30,
  [0, 0, 0, 1, 0],
  [2, 2, 2, 1, 2],
  [0, 1, 1, 2, 1],
  [2, 1, 1, 0, 1],
  [1, 0, 1, 2, 1],
  [0, 2, 1, 0, 0],
  [2, 0, 1, 2, 2],
  [0, 1, 2, 1, 1],
  [2, 1, 0, 1, 1],
  [1, 1, 2, 2, 1],
];

/** 15 linee: le prime quindici del set classico (orizzontali, diagonali, zigzag). */
export const LINES_15 = LINES_20.slice(0, 15);
/** 10 linee: le prime dieci del set classico. */
export const LINES_10 = LINES_20.slice(0, 10);
/** 12 linee: le prime dodici del set classico. */
export const LINES_12 = LINES_20.slice(0, 12);

export const LINE_SETS = {
  5: LINES_5,
  10: LINES_10,
  12: LINES_12,
  15: LINES_15,
  20: LINES_20,
  25: LINES_25,
  30: LINES_30,
  40: LINES_40,
};
