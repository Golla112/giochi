/**
 * Carte siciliane ufficiali: scansioni del mazzo tradizionale siciliano
 * (fogli "Carte da gioco siciliane" di Matsoftware, Wikimedia Commons,
 * licenza CC BY-SA 3.0), ritagliate in 40 carte da tools/make-sicilian-cards.js
 * e salvate in public/assets/siciliane/.
 *
 * Le immagini vengono caricate prima di aprire il tavolo del sette e mezzo;
 * se una carta manca si usa il disegno vettoriale di riserva in casino-art.js.
 *
 * Dorso: foto del retro di un mazzo siciliano Modiano (triskelion a doppia testa)
 * dal blog "Wonderful Things" di Thomas L. McDonald (thomaslmcdonald.wordpress.com,
 * 29/11/2010), salvata in public/assets/siciliane/back.webp.
 */
import { asset } from './assets.js';

export const SICILIAN_RANKS = ['1', '2', '3', '4', '5', '6', '7', 'F', 'C', 'R'];
export const SICILIAN_SUITS = ['D', 'C', 'S', 'B'];

const SUIT_FILE = { D: 'denari', C: 'coppe', S: 'spade', B: 'bastoni' };
const ready = new Map();
let backImg = null;
let loading = null;

/** Immagine già caricata della carta, oppure null. */
export function sicilianCardImage(card) {
  if (!card) return null;
  return ready.get(`${card.s}:${card.r}`) ?? null;
}

/** Immagine del dorso siciliano ufficiale, oppure null. */
export function sicilianBackImage() {
  return backImg;
}

/** Carica tutte le 40 carte siciliane e il dorso (una sola volta). */
export function loadSicilianCards() {
  if (loading) return loading;
  const jobs = [];
  jobs.push(new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      backImg = img;
      resolve(true);
    };
    img.onerror = () => {
      console.warn('[casino] dorso siciliano mancante');
      resolve(false);
    };
    img.src = asset('assets/siciliane/back.webp');
  }));
  for (const s of SICILIAN_SUITS) {
    for (const r of SICILIAN_RANKS) {
      const key = `${s}:${r}`;
      if (ready.has(key)) continue;
      jobs.push(new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          ready.set(key, img);
          resolve(true);
        };
        img.onerror = () => {
          console.warn(`[casino] carta siciliana mancante: ${suitFile(s)}-${r}`);
          resolve(false);
        };
        img.src = asset(`assets/siciliane/${SUIT_FILE[s]}-${r}.webp`);
      }));
    }
  }
  loading = Promise.all(jobs).then(() => ready.size);
  return loading;
}

function suitFile(s) {
  return SUIT_FILE[s] ?? s;
}
