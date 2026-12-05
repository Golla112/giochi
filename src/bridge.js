/**
 * Ponte con la pagina che ospita il gioco.
 *
 * Embed nel sito dell'operatore:
 *   /?embed=1&game=aviator&launch=<token>&origin=https://tuosito.com
 *
 * - `launch` e' il token firmato dal backend dello sportsbook (POST
 *   /api/operator/session lo restituisce): apre *quella* sessione, non ne crea
 *   una nuova, quindi ricaricare la pagina non azzera il saldo.
 * - Il gioco non tocca mai il wallet dell'operatore: mostra il saldo della
 *   sessione e avvisa il parent a ogni cambio, che decide cosa farne.
 */

const params = new URLSearchParams(location.search);
const parent = window.parent !== window ? window.parent : null;
const targetOrigin = params.get('origin') || window.location.origin;

export const embed = {
  active: params.get('embed') === '1',
  game: params.get('game'),
  launch: params.get('launch'),
  hosted: Boolean(parent),
};

export const bridge = {
  post(type, data = {}) {
    if (!parent) return;
    parent.postMessage({ source: 'slot', type, ...data }, targetOrigin);
  },

  /** Il gioco e' montato e la sessione e' aperta. */
  ready(info = {}) {
    this.post('ready', info);
  },

  /** Saldo della sessione, in centesimi: il parent lo mostra dove vuole. */
  balance(cents) {
    this.post('balance', { cents });
  },

  /** Il giocatore ha toccato la freccia indietro: il parent chiude il gioco. */
  exit() {
    this.post('exit');
  },

  error(message) {
    this.post('error', { message });
  },
};
