/**
 * Matematica del crash game (Aviator).
 *
 * Il punto di crash e' deciso PRIMA del decollo da un hash HMAC: il server
 * pubblica l'hash del seed all'apertura della sessione, quindi il risultato
 * non e' modificabile dopo la puntata.
 *
 *   u  = intero a 52 bit da HMAC(serverSeed, clientSeed:nonce), uniforme in (0,1]
 *   x  = floor( (1 - edge) / u * 100 )        (in centesimi di moltiplicatore)
 *
 * Da cui P(crash >= m) = (1 - edge) / m  per ogni m >= 1, quindi qualunque
 * strategia di incasso ha valore atteso esattamente (1 - edge).
 *
 * Perche' il volo non muore piu' subito a 1.00x: con la formula pura il 45% dei
 * round cadeva esattamente a 1.00, e il giocatore vedeva un moltiplicatore che
 * non si muoveva mai. I round che sarebbero morti a 1.00 vengono invece
 * distribuiti a caso fra 1.00 e 1.15 (il volo parte, sale un attimo e cade), e
 * l'incasso minimo e' 1.15: cosi' **nessuno puo' incassare dentro la fascia
 * dei voli morenti**, quindi P(crash >= m) = (1 - edge)/m vale ancora identica
 * per ogni m incassabile e l'RTP resta 55,00% qualunque cosa faccia il cliente.
 */

export const CRASH = {
  edge: 0.45,
  growth: 0.13, // e^(0.13 * secondi): 2x a ~5s, 10x a ~18s, 100x a ~35s
  minCashoutX100: 115, // 1.15x: sotto questa soglia non si incassa
  deathBandX100: 115, // i voli morenti atterrano fra 1.00x e 1.15x
  maxX100: 1000000,
  targetRtp: 0.55,
};

/** Moltiplicatore in centesimi dal buffer HMAC (52 bit, come i crash classici). */
export function crashX100FromBuffer(buf) {
  let h = 0;
  for (let i = 0; i < 6; i++) h = h * 256 + buf[i];
  h = h * 16 + (buf[6] >> 4);
  const u = (h + 1) / 2 ** 52;

  const keep = 1 - CRASH.edge; // 0.55
  const band = CRASH.deathBandX100 / 100; // 1.15
  const survivor = keep / band; // frazione di round che supera la fascia

  let crash;
  if (u <= survivor) {
    crash = keep / u; // coda: P(crash >= m) = keep / m
  } else {
    // fascia dei voli morenti: da 1.15 (u = survivor) giu' fino a 1.00 (u = 1)
    crash = 1 + ((band - 1) * (1 - u)) / (1 - survivor);
  }

  return Math.max(100, Math.min(CRASH.maxX100, Math.floor(crash * 100)));
}

/** Moltiplicatore mostrato al tempo t (ms dal decollo). */
export function multiplierAt(ms, growth = CRASH.growth) {
  return Math.exp((growth * Math.max(0, ms)) / 1000);
}

/** Millisecondi necessari per arrivare a un moltiplicatore (per i test). */
export function msForMultiplier(x, growth = CRASH.growth) {
  return (Math.log(Math.max(1, x)) / growth) * 1000;
}

/** Configurazione pubblica: nessun dato di RTP, come nelle slot. */
export function crashPublicConfig() {
  return {
    id: 'aviator',
    kind: 'crash',
    name: 'Aviator',
    tagline: 'Il moltiplicatore sale, incassa prima che voli via',
    theme: 'aviator',
    betOptions: [20, 40, 100, 200, 500, 1000],
    defaultBet: 200,
    growth: CRASH.growth,
    minCashoutX100: CRASH.minCashoutX100,
  };
}
