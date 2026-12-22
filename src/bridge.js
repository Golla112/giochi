/**
 * Ponte con la pagina che ospita il gioco.
 *
 * Embed nel sito dell'operatore:
 *   /?embed=1&game=aviator&origin=https://tuosito.com#launch=<token>
 *
 * - `launch` e' nel fragment (#...) e non nella query string: non viene
 *   mandato al server ne' nel Referer, e il gioco lo cancella dall'URL appena
 *   lo scambia. Il token e' monouso e scade in pochi minuti.
 * - Il gioco non tocca mai il wallet dell'operatore: mostra il saldo della
 *   sessione e avvisa il parent a ogni cambio, che decide cosa farne.
 * - Il sessionId non viene piu' mandato al parent: resta solo nella pagina
 *   padre, che lo ha ricevuto dal proprio server.
 */

const search = new URLSearchParams(location.search);
const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
const parent = window.parent !== window ? window.parent : null;
const targetOrigin = search.get('origin') || window.location.origin;

export const embed = {
  active: search.get('embed') === '1',
  game: search.get('game'),
  launch: hash.get('launch') || search.get('launch'),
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
