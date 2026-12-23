import { defineConfig } from 'vite';

/**
 * GAME_BASE: cartella in cui vive il gioco nel sito dell'operatore.
 * Accetta `slot`, `/slot` o `/slot/` e normalizza a `/slot/`.
 * Senza variabile resta in radice, come in sviluppo.
 */
const rawBase = (process.env.GAME_BASE ?? '/').trim();
const base = rawBase === '/' || rawBase === ''
  ? '/'
  : `/${rawBase.replace(/^\/+|\/+$/g, '')}/`;

// ASSET_BASE_URL: CDN per immagini/audio/font (es. https://cdn.example.com).
// Se vuota gli asset restano serviti da questo server (/assets/...).
const assetBaseUrl = (process.env.ASSET_BASE_URL ?? process.env.VITE_ASSET_BASE_URL ?? '').trim().replace(/\/+$/, '');

export default defineConfig({
  base,
  define: {
    __ASSET_BASE_URL__: JSON.stringify(assetBaseUrl),
  },
  server: {
    port: 5173,
    strictPort: false,
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
  },
});
