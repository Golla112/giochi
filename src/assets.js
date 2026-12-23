/**
 * Path degli asset indipendenti dalla cartella di pubblicazione.
 *
 * Con `base: '/'` (default) restano `/assets/...` come prima. Se il gioco sta
 * dentro un percorso del sito dell'operatore (`GAME_BASE=/slot/`) diventano
 * `/slot/assets/...`, senza toccare una riga di codice del gioco.
 *
 * Se in build e' impostata `ASSET_BASE_URL` (es. https://cdn.bigbet365...),
 * immagini/audio/font vengono caricati dalla CDN e non dal processo Node.
 * I bundle JS/CSS restano su questo server.
 */

export const BASE = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

const CDN = (typeof __ASSET_BASE_URL__ === 'string' ? __ASSET_BASE_URL__ : '').replace(/\/+$/, '');

export const asset = (path) => {
  const clean = String(path).replace(/^\/+/, '');
  return CDN ? `${CDN}/${clean}` : `${BASE}/${clean}`;
};
