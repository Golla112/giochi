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

export default defineConfig({
  base,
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
