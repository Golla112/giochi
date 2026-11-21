/**
 * Path degli asset indipendenti dalla cartella di pubblicazione.
 *
 * Con `base: '/'` (default) restano `/assets/...` come prima. Se il gioco sta
 * dentro un percorso del sito dell'operatore (`GAME_BASE=/slot/`) diventano
 * `/slot/assets/...`, senza toccare una riga di codice del gioco.
 */

export const BASE = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

export const asset = (path) => `${BASE}/${String(path).replace(/^\/+/, '')}`;
