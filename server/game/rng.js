/**
 * RNG provably fair.
 *
 * Ogni sessione ha un serverSeed segreto e un clientSeed scelto dal giocatore.
 * L'hash del serverSeed viene consegnato all'apertura: quando la sessione
 * viene rivelata, chiunque puo' ricostruire ogni singolo giro con
 * HMAC-SHA256(serverSeed, `${clientSeed}:${nonce}:${counter}`).
 *
 * Il server non puo' cambiare il risultato dopo aver visto la puntata, perche'
 * l'hash e' gia' stato pubblicato prima del primo spin.
 */

import crypto from 'node:crypto';

export function newServerSeed() {
  return crypto.randomBytes(32).toString('hex');
}

export function seedHash(serverSeed) {
  return crypto.createHash('sha256').update(serverSeed).digest('hex');
}

export function newClientSeed() {
  return crypto.randomBytes(8).toString('hex');
}

/**
 * Stream uniforme di uint32 derivato da HMAC-SHA256.
 * 32 byte di HMAC = 8 uint32, poi si passa al blocco successivo.
 */
export function createRng(serverSeed, clientSeed, nonce) {
  let counter = 0;
  let buffer = null;
  let offset = 8;

  return function rand32() {
    if (offset >= 8) {
      buffer = crypto
        .createHmac('sha256', serverSeed)
        .update(`${clientSeed}:${nonce}:${counter++}`)
        .digest();
      offset = 0;
    }
    const v = buffer.readUInt32BE(offset * 4);
    offset++;
    return v;
  };
}
