/**
 * 20 linee di pagamento fisse su griglia 5 rulli x 3 righe.
 * Ogni linea e' un array di 5 indici di riga (0 = alto, 2 = basso).
 */
export const LINES = [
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

export const ROWS = 3;
export const REELS = 5;

/** Linee in forma piatta, per il rendering dei fili di vincita sul client. */
export const LINES_FLAT = LINES.map((l) => l.join(''));
