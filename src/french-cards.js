/**
 * Carte francesi ufficiali: mazzo "Public domain playing cards" di Wikimedia
 * Commons (CC0 1.0), convertito in 52 WebP + dorso da tools/make-french-cards.js
 * e salvato in public/assets/francesi/.
 *
 * Le immagini vengono caricate prima di aprire il tavolo (blackjack, baccarat);
 * se una carta manca si usa il disegno vettoriale di riserva in casino-art.js.
 */
import { asset } from './assets.js';

export const FRENCH_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const FRENCH_SUITS = ['S', 'H', 'D', 'C'];

const SUIT_FILE = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };
const ready = new Map();
let backImg = null;
let loading = null;

/** Immagine già caricata della carta, oppure null. */
export function frenchCardImage(card) {
  if (!card) return null;
  return ready.get(`${card.s}:${card.r}`) ?? null;
}

/** Immagine del dorso francese ufficiale, oppure null. */
export function frenchBackImage() {
  return backImg;
}

/** Carica tutte le 52 carte francesi e il dorso (una sola volta). */
export function loadFrenchCards() {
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
      console.warn('[casino] dorso francese mancante');
      resolve(false);
    };
    img.src = asset('assets/francesi/back.webp');
  }));
  for (const s of FRENCH_SUITS) {
    for (const r of FRENCH_RANKS) {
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
          console.warn(`[casino] carta francese mancante: ${suitFile(s)}-${r}`);
          resolve(false);
        };
        img.src = asset(`assets/francesi/${suitFile(s)}-${r}.webp`);
      }));
    }
  }
  loading = Promise.all(jobs).then(() => ready.size);
  return loading;
}

function suitFile(s) {
  return SUIT_FILE[s] ?? s;
}
