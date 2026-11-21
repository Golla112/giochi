/**
 * Punto di crash + verifica Monte Carlo dei numeri (lato operatore).
 */

import crypto from 'node:crypto';

import { CRASH, crashX100FromBuffer } from './math.js';

/** Punto di crash di un round, in centesimi di moltiplicatore. */
export function crashPointFor(serverSeed, clientSeed, nonce) {
  const buf = crypto.createHmac('sha256', serverSeed).update(`${clientSeed}:${nonce}`).digest();
  return crashX100FromBuffer(buf);
}

/**
 * Monte Carlo: N round con incasso a un moltiplicatore fisso.
 * Con edge 45% il ritorno deve uscire ~0.55 a qualunque target.
 */
export function simulateCrash({ rounds = 200000, cashX100 = 200 } = {}) {
  let staked = 0;
  let won = 0;
  let busts = 0;
  for (let i = 0; i < rounds; i++) {
    const seed = crypto.randomBytes(32).toString('hex');
    const crash = crashPointFor(seed, 'demo', i);
    staked += 100;
    if (crash < cashX100) { busts += 1; continue; }
    won += cashX100; // puntata 1.00 → incasso cashX100/100
  }
  return {
    rounds,
    cashX100,
    rtp: won / staked,
    bustRate: busts / rounds,
    edge: 1 - won / staked,
    target: CRASH.targetRtp,
  };
}
