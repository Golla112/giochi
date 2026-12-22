/**
 * Generatore del pack di slot.
 *
 * Crea 92 definizioni di gioco (che si sommano alle 8 storiche: 100 slot in
 * catalogo), ne tara l'RTP con lo stesso calcolo analitico del server e
 * disegna per ogni gioco un'identita' visiva propria:
 *
 *   simboli (5 icone + 5 carte + wild + scatter, palette dedicata)
 *   fondale con la scena del mondo (trono, tempesta, olimpo, egitto, ...)
 *   cornice, logo su una o due righe con kicker, badge commerciale
 *
 *   public/assets/games/<id>/symbols.png + .json
 *   public/assets/games/<id>/bg.jpg
 *   public/assets/games/<id>/frame.png
 *   public/assets/games/<id>/title.png
 *   server/games/pack.json
 *
 *   node tools/build-pack.js          # tutto
 *   node tools/build-pack.js --defs   # solo definizioni + pack.json
 */

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

import { TILE, center, frameSvg, goldText, particleTile, sticker, textPng } from './assets/lib.js';
import { iconArt, paintedIconSvg, paintedTextSvg, symbolSvg } from './assets/pack-art.js';
import { createMath } from '../server/games/math.js';
import { computeRTP } from '../server/games/rtp.js';
import { LINE_SETS } from '../server/games/linesets.js';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'public', 'assets', 'games');
const CATALOG_FILE = path.join(ROOT, 'server', 'games', 'pack.json');
const STAGE = { w: 720, h: 1400 };
const FRAME = { w: 696, h: 456, border: 18 };
const COLS = 6;

const TARGET_RTP = 0.82;
const BET_OPTIONS = [20, 40, 100, 200, 500, 1000];
const BADGES = ['PROMO', 'NOVITÀ', 'ESCLUSIVA', 'TOP'];

// ── utilità ────────────────────────────────────────────────────────────────
function mulberry32(seed) {
  let a = seed >>> 0;
  return function rnd() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function adjustHsl(hex, deg, satMul = 1, lightAdd = 0) {
  const [r, g, b] = hexRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l0 = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l0 > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  h = ((((h * 360 + deg) % 360) + 360) % 360) / 360;
  s = Math.max(0, Math.min(1, s * satMul));
  const l = Math.max(0.04, Math.min(0.96, l0 + lightAdd));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const to = (t) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  const c = (v) => Math.round(Math.max(0, Math.min(255, v * 255))).toString(16).padStart(2, '0');
  return `#${c(to(h + 1 / 3))}${c(to(h))}${c(to(h - 1 / 3))}`;
}

const slug = (s) => s
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

const ICON_LABELS = {
  gem: 'Gemma', crown: 'Corona', flame: 'Fiamma', leaf: 'Foglia', bolt: 'Fulmine',
  wave: 'Onda', moon: 'Luna', sword: 'Spada', bell: 'Campana', anchor: 'Ancora',
  star: 'Stella', eye: 'Occhio', pyramid: 'Piramide', chalice: 'Calice', skull: 'Teschio',
  cherry: 'Ciliegia', grapes: 'Uva', coin: 'Moneta', planet: 'Pianeta', hammer: 'Martello',
  snake: 'Serpente', mask: 'Maschera', dice: 'Dado', sun: 'Sole', lemon: 'Limone',
  watermelon: 'Anguria', ship: 'Nave',
  scepter: 'Scettro', ring: 'Anello', clover: 'Trifoglio', horseshoe: 'Ferro di cavallo',
  shield: 'Scudo', stormcloud: 'Temporale', helmet: 'Elmo', trident: 'Tridente', lyre: 'Lira',
  scarab: 'Scarabeo', ankh: 'Ankh', cobra: 'Cobra', feather: 'Piuma', urn: 'Urna',
  apple: 'Mela', plum: 'Prugna', orange: 'Arancia', strawberry: 'Fragola', banana: 'Banana', seven: 'Sette',
  compass: 'Bussola', cannon: 'Cannone', parrot: 'Pappagallo', lantern: 'Lanterna',
  rocket: 'Razzo', ufo: 'Disco volante', satellite: 'Satellite', comet: 'Cometa',
  fish: 'Pesce', shell: 'Conchiglia', starfish: 'Stella marina', octopus: 'Polpo',
  candy: 'Caramella', lollipop: 'Lecca lecca', cupcake: 'Cupcake', donut: 'Ciambella', icecream: 'Gelato',
  tiger: 'Tigre', monkey: 'Scimmia', frog: 'Rana', flower: 'Fiore', paw: 'Zampa',
  rune: 'Runa', axe: 'Ascia', raven: 'Corvo', snowflake: 'Fiocco di neve',
  tophat: 'Cilindro', cane: 'Bastone', rose: 'Rosa', guitar: 'Chitarra', bowtie: 'Papillon', ticket: 'Biglietto',
};

// ── mondi ──────────────────────────────────────────────────────────────────
const WORLDS = [
  {
    key: 'corona',
    scenes: ['royal', 'show', 'olympus', 'fruit'],
    theme: 'corona',
    font: 'Georgia Bold',
    kicker: ['GOLDEN EDITION', 'SUPER WIN', 'BUY BONUS'],
    wildText: 'WILD',
    bonusText: 'BONUS',
    palette: { ink: '#240208', deep: '#3a0a10', mid: '#7a1220', light: '#e8b23a', rim: '#fff0c0', aura: '#c02a3a' },
    icons: ['crown', 'gem', 'chalice', 'star', 'bell', 'coin', 'mask', 'sun'],
    lows: ['scepter', 'ring', 'clover', 'horseshoe', 'shield', 'crown', 'gem', 'chalice', 'star', 'bell', 'coin', 'mask', 'sun'],
    names: ['Royal Crown', 'Crown Royale', 'Golden Crown 1000', 'Crown Bonus Buy', 'Supreme Scepter', 'Crown Gems', 'Golden Queen', 'Golden Throne'],
  },
  {
    key: 'tuono',
    scenes: ['storm', 'space', 'ocean', 'show'],
    theme: 'tuono',
    font: 'Arial Black',
    kicker: ['XXL MULTICOIN', 'INFINITE', 'ULTIMATE'],
    wildText: 'WILD',
    bonusText: 'BONUS',
    palette: { ink: '#040a1e', deep: '#0a1a3e', mid: '#123a8a', light: '#3ad0ff', rim: '#d8f8ff', aura: '#2a6ae0' },
    icons: ['coin', 'bolt', 'crown', 'star', 'gem', 'sun', 'bell', 'dice'],
    lows: ['stormcloud', 'shield', 'helmet', 'horseshoe', 'clover', 'coin', 'bolt', 'crown', 'star', 'gem', 'sun', 'bell', 'dice'],
    names: ['Thunder Coins', 'Golden Thunder XXL', 'Blitz Gold Infinite', 'Blitz Gold Ultimate', 'Multi Coin', 'Golden Lightning', 'Coin Storm', 'Golden Shock'],
  },
  {
    key: 'olimpo',
    scenes: ['olympus', 'storm', 'show', 'royal'],
    theme: 'olimpo',
    font: 'Georgia Bold',
    kicker: ['X-MAS 1000', 'DIVINE FURY', '2500'],
    wildText: 'WILD',
    bonusText: 'FREE',
    palette: { ink: '#0a0a1e', deep: '#141a3e', mid: '#2a3a7a', light: '#7ac8ff', rim: '#fff6d0', aura: '#c8a02a' },
    icons: ['bolt', 'chalice', 'crown', 'sun', 'star', 'gem', 'eye', 'mask'],
    lows: ['trident', 'lyre', 'helmet', 'shield', 'bolt', 'chalice', 'crown', 'sun', 'star', 'gem', 'eye', 'mask'],
    names: ['Gates of Olympus', 'Gates of Olympus 2500', 'Zeus Fury', 'Olympus Gods 2', 'Divine Fortune Gold', 'Winter Olympus 1000', 'Poseidon Wrath', 'Supreme Athena'],
  },
  {
    key: 'egitto',
    scenes: ['egypt', 'storm', 'jungle', 'royal'],
    theme: 'sole',
    font: 'Georgia Bold',
    kicker: ['DELUXE', 'BOOK OF', 'GOLD'],
    wildText: 'WILD',
    bonusText: 'BOOK',
    palette: { ink: '#1a0c04', deep: '#2e1806', mid: '#7a4a12', light: '#f0c060', rim: '#fff2c0', aura: '#c8801e' },
    icons: ['pyramid', 'eye', 'sun', 'coin', 'star', 'gem', 'mask', 'bell'],
    lows: ['scarab', 'ankh', 'cobra', 'feather', 'urn', 'pyramid', 'eye', 'sun', 'coin', 'star', 'gem', 'mask', 'bell', 'snake'],
    names: ['Pharaoh Deluxe', 'Pharaoh Gold', 'Book of Ra', 'Supreme Ankh', 'Pyramid of Fire', 'Golden Cleo', 'Eye of Horus', 'Treasure of the Nile'],
  },
  {
    key: 'frutta',
    scenes: ['fruit', 'candy', 'show', 'royal'],
    theme: 'frutti',
    font: 'Arial Black',
    kicker: ['CRAZY WILD', 'CLASSIC 7', 'HOT'],
    wildText: 'JOLLY',
    bonusText: 'BONUS',
    palette: { ink: '#2a0408', deep: '#4a0810', mid: '#a01a12', light: '#ffd24a', rim: '#fff6c0', aura: '#e0381a' },
    icons: ['cherry', 'grapes', 'lemon', 'watermelon', 'star', 'bell', 'coin', 'crown'],
    lows: ['apple', 'plum', 'orange', 'strawberry', 'banana', 'seven', 'clover', 'horseshoe', 'cherry', 'grapes', 'lemon', 'watermelon', 'star', 'bell'],
    names: ['Hot Fruits', 'Crazy Wild Fruits', 'Burning Seven', 'Golden Apple', 'Hot Fruits Deluxe', 'Lucky Cherry', 'Watermelon Boom', 'Golden Grapes'],
  },
  {
    key: 'pirata',
    scenes: ['pirate', 'ocean', 'jungle', 'storm'],
    theme: 'pirata',
    font: 'Arial Black',
    kicker: ['CASH LINK', '5 RULLI', 'TESORO'],
    wildText: 'WILD',
    bonusText: 'BONUS',
    palette: { ink: '#04100e', deep: '#0a2420', mid: '#1a4a3a', light: '#e8b23a', rim: '#ffe9a8', aura: '#2f8a6a' },
    icons: ['skull', 'anchor', 'sword', 'ship', 'coin', 'star', 'mask', 'gem'],
    lows: ['compass', 'cannon', 'parrot', 'lantern', 'shield', 'skull', 'anchor', 'sword', 'ship', 'coin', 'star', 'mask', 'gem'],
    names: ['Pirates 5', 'Golden Skull', 'Corsair Treasure', 'Captain Boom', 'Ghost Ship', 'Pirate Blade', 'Treasure Island', 'Golden Loot'],
  },
  {
    key: 'spazio',
    scenes: ['space', 'storm', 'ocean', 'candy'],
    theme: 'cosmo',
    font: 'Arial Black',
    kicker: ['MULTIPLIER', 'GALAXY', 'NEON'],
    wildText: 'WILD',
    bonusText: 'FREE',
    palette: { ink: '#03020a', deep: '#0a0618', mid: '#1a0e3a', light: '#22e0ff', rim: '#ff8ad8', aura: '#8a4ad8' },
    icons: ['planet', 'star', 'moon', 'bolt', 'eye', 'gem', 'coin', 'sun'],
    lows: ['rocket', 'ufo', 'satellite', 'comet', 'shield', 'planet', 'star', 'moon', 'bolt', 'eye', 'gem', 'coin', 'sun'],
    names: ['Star Spark', 'Supernova 7', 'Golden Galaxy', 'Station Zero', 'Flying Saucer', 'Golden Comet', 'Fortune Planet', 'Black Hole Cash'],
  },
  {
    key: 'oceano',
    scenes: ['ocean', 'pirate', 'jungle', 'candy'],
    theme: 'mare',
    font: 'Georgia Bold',
    kicker: ['CASH', 'DEEP WIN', 'BONUS'],
    wildText: 'WILD',
    bonusText: 'BONUS',
    palette: { ink: '#01100f', deep: '#05222c', mid: '#0c4555', light: '#4fd8c8', rim: '#d8fff8', aura: '#2f8a72' },
    icons: ['wave', 'anchor', 'gem', 'star', 'moon', 'coin', 'eye', 'bell'],
    lows: ['fish', 'shell', 'starfish', 'octopus', 'anchor', 'wave', 'gem', 'star', 'moon', 'coin', 'eye', 'bell', 'ship'],
    names: ['Lucky Fisherman', 'Kraken Cash', 'Black Pearl', 'Giant Wave', 'Golden Mermaid', 'Abyss Pit', 'Coral Reef', 'Golden Trident'],
  },
  {
    key: 'dolce',
    scenes: ['candy', 'fruit', 'show', 'space'],
    theme: 'dolce',
    font: 'Arial Black',
    kicker: ['SWEET WIN', 'CANDY', 'BONUS'],
    wildText: 'WILD',
    bonusText: 'BONUS',
    palette: { ink: '#150618', deep: '#2c0e2c', mid: '#5a1a52', light: '#ff8ac0', rim: '#fff0f8', aura: '#5fe0b0' },
    icons: ['cherry', 'bell', 'star', 'crown', 'coin', 'dice', 'mask', 'gem'],
    lows: ['candy', 'lollipop', 'cupcake', 'donut', 'icecream', 'strawberry', 'cherry', 'clover', 'bell', 'star', 'crown', 'coin', 'dice', 'mask', 'gem'],
    names: ['Crazy Candy', 'Sweet Life', 'Lollipop', 'Fortune Cupcake', 'Birthday Cake', 'Magic Ice Cream', 'Slurp!', 'Cotton Candy'],
  },
  {
    key: 'giungla',
    scenes: ['jungle', 'egypt', 'ocean', 'fruit'],
    theme: 'bosco',
    font: 'Georgia Bold',
    kicker: ['WILD', 'SAFARI', 'BIG WIN'],
    wildText: 'WILD',
    bonusText: 'BONUS',
    palette: { ink: '#02100a', deep: '#06251a', mid: '#14562c', light: '#8fe07a', rim: '#d8ffb0', aura: '#2f9e5a' },
    icons: ['leaf', 'snake', 'eye', 'moon', 'star', 'gem', 'sun', 'bell'],
    lows: ['tiger', 'monkey', 'frog', 'flower', 'paw', 'parrot', 'banana', 'leaf', 'snake', 'eye', 'moon', 'star', 'gem', 'sun', 'bell'],
    names: ['Golden Tiger', 'Wild Snake', 'Fortune Parrot', 'Cash Monkey', 'Enchanted Forest', 'Golden Frog', 'Crocodile Boom', 'Golden Banana'],
  },
  {
    key: 'nordico',
    scenes: ['norse', 'storm', 'space', 'ocean'],
    theme: 'gelo',
    font: 'Georgia Bold',
    kicker: ['VALHALLA', 'RUNES', 'ODIN'],
    wildText: 'WILD',
    bonusText: 'RUNES',
    palette: { ink: '#02080d', deep: '#061420', mid: '#0a2a46', light: '#4fc0ff', rim: '#eafcff', aura: '#6fffd0' },
    icons: ['hammer', 'sword', 'moon', 'star', 'crown', 'gem', 'eye', 'bolt'],
    lows: ['rune', 'axe', 'raven', 'snowflake', 'shield', 'helmet', 'sword', 'moon', 'star', 'crown', 'gem', 'eye', 'bolt'],
    names: ['Golden Valhalla', 'Mjolnir', 'Loki Cash', 'Fire Wolf', 'Rune of the North', 'Eternal Ice'],
  },
  {
    key: 'show',
    scenes: ['show', 'candy', 'royal', 'space'],
    theme: 'show',
    font: 'Arial Black',
    kicker: ['CASH LINK', 'LIVE', 'CABARET'],
    wildText: 'WILD',
    bonusText: 'BONUS',
    palette: { ink: '#14020a', deep: '#2a0618', mid: '#6a123a', light: '#ffb03a', rim: '#fff0c0', aura: '#e02a8a' },
    icons: ['mask', 'dice', 'star', 'crown', 'bell', 'coin', 'gem', 'sun'],
    lows: ['tophat', 'cane', 'rose', 'guitar', 'bowtie', 'ticket', 'mask', 'dice', 'star', 'crown', 'bell', 'coin', 'gem', 'sun'],
    names: ['Golden Chicago 2', 'Jolly Express', 'Jazz Club', 'Disco Fever', 'Golden Mask', 'Grand Variety'],
  },
];

// ── definizioni ────────────────────────────────────────────────────────────
const LOW_PAYS = [[5, 15, 40], [5, 20, 50], [8, 25, 70], [10, 35, 100], [12, 45, 140]];
const PREM_PAYS = [[15, 60, 200], [20, 90, 300], [30, 130, 450], [40, 200, 750], [60, 300, 1200]];
const SCATTER_PAYS = [{ 3: 2, 4: 10, 5: 50 }, { 3: 2, 4: 9, 5: 40 }, { 3: 3, 4: 12, 5: 60 }];
const FREE_SPINS = [
  { 3: { spins: 10, multiplier: 2 }, 4: { spins: 12, multiplier: 3 }, 5: { spins: 15, multiplier: 5 } },
  { 3: { spins: 8, multiplier: 2 }, 4: { spins: 10, multiplier: 3 }, 5: { spins: 12, multiplier: 5 } },
  { 3: { spins: 12, multiplier: 2 }, 4: { spins: 15, multiplier: 3 }, 5: { spins: 20, multiplier: 5 } },
];
const LINE_PLAN = [20, 10, 30, 5, 25, 15, 40, 12];
const SCALE_PLAN = [1, 0.86, 1.14, 0.94, 1.24, 0.8, 1.06, 0.9];
const FS_PLAN = [true, true, false, true, true, true, false, true];
const COUNT_PLAN = [14, 12, 12, 10, 10, 9, 8, 6, 5, 4];

/** Slot specifiche richieste (casino reali). Sostituiscono il pack generico. */
const CUSTOM_SLOTS = [
  { name: 'Shining Crown', world: 'corona' },
  { name: 'Warlords Crystals Of Power', world: 'nordico' },
  { name: 'Extra Crown', world: 'corona' },
  { name: 'Book Of Ra Deluxe', world: 'egitto' },
  { name: 'Christmas Buffalo Blitz III', world: 'olimpo' },
  { name: 'Gold Blitz Infinite', world: 'tuono' },
  { name: 'Starburst', world: 'spazio' },
  { name: 'Pirots 5', world: 'pirata' },
  { name: 'Phoenix Frenzy Triple Win', world: 'show' },
  { name: 'Voltage Blitz Christmas', world: 'tuono' },
  { name: 'Pierino Tenta La Fortuna', world: 'show' },
  { name: 'Cygnus 7', world: 'spazio' },
  { name: "Double Mummy's Jewels 1000", world: 'egitto' },
  { name: '4 Express Trains Hold and Win', world: 'show' },
  { name: 'Shining Crown Buy Bonus', world: 'corona' },
  { name: 'Jelly Express', world: 'dolce' },
  { name: 'Royal Secrets', world: 'corona' },
  { name: 'Golden Winner Bonus Cherries', world: 'frutta' },
  { name: 'Tasty Bonanza Max Scatter', world: 'dolce' },
  { name: 'Le Vampire', world: 'show' },
  { name: 'Sweet Bonanza Xmas 2500', world: 'dolce' },
  { name: 'Pharaoh Gold', world: 'egitto' },
  { name: 'Pharaoh Deluxe', world: 'egitto' },
  { name: 'Pierino Crazy Wild', world: 'frutta' },
  { name: 'Zeus Divine Fur', world: 'olimpo' },
  { name: 'Thunder Coins XXL Multicoin', world: 'tuono' },
  { name: 'D10S Maradona', world: 'show' },
  { name: '4 Supershiny Diamonds Hold and Win', world: 'corona' },
  { name: 'Gates of Olympus', world: 'olimpo' },
  { name: 'Book of Dead', world: 'egitto' },
  { name: 'Sweet Bonanza', world: 'dolce' },
  { name: 'Big Bass Bonanza', world: 'oceano' },
  { name: 'Reactoonz', world: 'spazio' },
  { name: 'Moon Princess', world: 'olimpo' },
];

const entries = [];
const worldByKey = Object.fromEntries(WORLDS.map((w) => [w.key, w]));
const usedLowsByWorld = new Map();
CUSTOM_SLOTS.forEach(({ name, world }, j) => {
  const w = worldByKey[world];
  if (!w) throw new Error(`world sconosciuto: ${world}`);
  if (!usedLowsByWorld.has(w.key)) usedLowsByWorld.set(w.key, new Set());
  const icons = iconsOf(w, j % w.names.length);
  const lows = lowsFor(w, name, icons, usedLowsByWorld.get(w.key));
  entries.push({ world: w, name, index: entries.length, styleIndex: j % w.names.length, lows });
});

if (entries.length === 0) {
  throw new Error('Nessuna slot custom');
}

const SYMBOLS = ['ten', 'jack', 'queen', 'king', 'ace', 'p1', 'p2', 'p3', 'p4', 'p5', 'wild', 'scatter'];

function iconsOf(world, styleIndex) {
  return Array.from({ length: 5 }, (_, k) => world.icons[(styleIndex + k) % world.icons.length]);
}

/** Hash FNV-1a di una stringa (seed del sorteggio dei simboli bassi). */
function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** 5 simboli a basso pagamento del gioco: pescati dal pozzo del mondo,
 *  diversi dai 5 simboli premium e con un set diverso per ogni slot. */
function lowsFor(world, name, premiumIcons, used) {
  const pool = world.lows.filter((ic) => !premiumIcons.includes(ic));
  const baseSeed = hashStr(name);
  let pick = null;
  for (let attempt = 0; attempt < 80; attempt++) {
    const arr = [...pool];
    const rnd = mulberry32((baseSeed + attempt * 7919) >>> 0);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    pick = arr.slice(0, 5);
    const key = [...pick].sort().join(',');
    if (!used.has(key)) {
      used.add(key);
      return pick;
    }
  }
  return pick;
}

function paletteOf(world, styleIndex, globalIndex) {
  const base = world.palette;
  const dh = (((globalIndex ?? styleIndex) % 7) - 3) * 26 + ((styleIndex % 5) - 2) * 12 + (world.key.length * 7);
  const ds = 0.95 + (globalIndex % 3) * 0.22;
  const dl = (((globalIndex ?? styleIndex) % 5) - 2) * 0.08;
  return {
    ...base,
    ink: adjustHsl(base.ink, dh * 0.35, 1, dl * 0.4),
    deep: adjustHsl(base.deep, dh * 0.5, ds * 0.9, dl * 0.6),
    light: adjustHsl(base.light, dh, ds, dl),
    mid: adjustHsl(base.mid, dh * 0.6, ds, dl * 0.6),
    aura: adjustHsl(base.aura, dh, ds, dl),
    rim: adjustHsl(base.rim, dh * 0.4, 1, dl * 0.2),
  };
}

function paytableFor(scale) {
  const pays = {};
  SYMBOLS.slice(0, 5).forEach((key, i) => {
    pays[key] = LOW_PAYS[i].map((v) => Math.max(1, Math.round(v * scale)));
  });
  SYMBOLS.slice(5, 10).forEach((key, i) => {
    pays[key] = PREM_PAYS[i].map((v) => Math.max(1, Math.round(v * scale)));
  });
  pays.wild = PREM_PAYS[4].map((v) => Math.max(1, Math.round(v * scale)));
  return pays;
}

function stripCountsFor(index) {
  const counts = {};
  SYMBOLS.slice(0, 10).forEach((key, i) => {
    let n = COUNT_PLAN[i];
    if (i === 1 && index % 2 === 1) n += 1;
    if (i === 2 && index % 3 === 0) n -= 1;
    if (i === 5 && index % 4 === 2) n += 1;
    counts[key] = Math.max(3, n);
  });
  counts.wild = 6;
  counts.scatter = 2;
  return counts;
}

function labelsFor(world, icons, lows) {
  return {
    ten: ICON_LABELS[lows[0]], jack: ICON_LABELS[lows[1]], queen: ICON_LABELS[lows[2]],
    king: ICON_LABELS[lows[3]], ace: ICON_LABELS[lows[4]],
    p1: ICON_LABELS[icons[0]], p2: ICON_LABELS[icons[1]], p3: ICON_LABELS[icons[2]],
    p4: ICON_LABELS[icons[3]], p5: ICON_LABELS[icons[4]],
    wild: `${world.wildText} (Wild)`,
    scatter: `${world.bonusText} (Scatter)`,
  };
}

function makeDef(entry, scale) {
  const { world, name, index, styleIndex } = entry;
  const lines = LINE_PLAN[index % LINE_PLAN.length];
  const freeSpins = FS_PLAN[index % FS_PLAN.length] ? FREE_SPINS[index % FREE_SPINS.length] : null;
  const id = slug(name);
  const base = 0x900000 + index * 37;
  const icons = iconsOf(world, styleIndex);
  const lows = entry.lows;

  return {
    id,
    name,
    badge: BADGES[index % BADGES.length],
    tagline: `${lines} linee${freeSpins ? ' · Free Spins' : ' · Classic'} · RTP certificato`,
    theme: world.theme,
    world: world.key,
    symbolOrder: SYMBOLS,
    labels: labelsFor(world, icons, lows),
    premium: SYMBOLS.slice(5, 10),
    wildKey: 'wild',
    scatterKey: 'scatter',
    paytable: paytableFor(scale),
    scatterPay: SCATTER_PAYS[index % SCATTER_PAYS.length],
    freeSpins,
    retrigger: freeSpins ? 5 : 0,
    lines: LINE_SETS[lines],
    stripCounts: stripCountsFor(index),
    seeds: [base, base + 1, base + 2, base + 3, base + 4],
    weights: { wild: 1 },
    betOptions: BET_OPTIONS,
    defaultBet: 200,
  };
}

const rtpAt = (def, weight) => computeRTP(createMath({ ...def, weights: { wild: weight } })).rtp;

/** Bisezione sul peso del wild; se il target non e' raggiungibile, muove la paytable. */
function tune(entry) {
  let scale = SCALE_PLAN[entry.index % SCALE_PLAN.length];
  for (let attempt = 0; attempt < 16; attempt++) {
    const def = makeDef(entry, scale);
    const lo = rtpAt(def, 0.01);
    const hi = rtpAt(def, 6);
    if (lo > TARGET_RTP) { scale *= 0.85; continue; }
    if (hi < TARGET_RTP) { scale *= 1.18; continue; }

    let a = 0.01;
    let b = 6;
    for (let i = 0; i < 44; i++) {
      const mid = (a + b) / 2;
      if (rtpAt(def, mid) < TARGET_RTP) a = mid;
      else b = mid;
    }
    const weight = Number(((a + b) / 2).toFixed(6));
    const tuned = { ...def, weights: { wild: weight } };
    return { def: tuned, rtp: computeRTP(createMath(tuned)).rtp };
  }
  throw new Error(`[${entry.name}] impossibile tarare l'RTP a ${TARGET_RTP}`);
}

// ── disegno: simboli ───────────────────────────────────────────────────────
async function buildAtlas(game) {
  const order = [...game.symbols, 'spark', 'coin', 'glow'];
  const lowIcons = Object.fromEntries(SYMBOLS.slice(0, 5).map((k, i) => [k, game.lows[i]]));
  const textSymbols = {
    wild: { text: game.wildText, mode: 'badge' },
    scatter: { text: game.bonusText, mode: 'badge' },
  };
  const painted = async (svg, fill = 0.96) => {
    const big = await sharp(Buffer.from(svg)).png().toBuffer();
    return center(big, TILE, fill);
  };

  const composites = [];
  const frames = {};

  for (let i = 0; i < order.length; i++) {
    const key = order[i];
    let tile;

    if (key === 'spark' || key === 'coin' || key === 'glow') {
      tile = await particleTile(key);
    } else if (textSymbols[key]) {
      tile = await painted(paintedTextSvg(game.palette, textSymbols[key]), 0.98);
    } else if (lowIcons[key]) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256">${paintedIconSvg(game.palette, lowIcons[key])}</svg>`;
      tile = await painted(svg, 0.92);
    } else {
      const icons = game.icons;
      const icon = key === 'p1' ? icons[0] : key === 'p2' ? icons[1] : key === 'p3' ? icons[2]
        : key === 'p4' ? icons[3] : icons[4];
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256">${symbolSvg(game.palette, icon)}</svg>`;
      const big = await sharp(Buffer.from(svg)).png().toBuffer();
      tile = await center(big, TILE, 0.94);
    }

    const x = (i % COLS) * TILE;
    const y = Math.floor(i / COLS) * TILE;
    composites.push({ input: tile, left: x, top: y });
    frames[key] = {
      frame: { x, y, w: TILE, h: TILE },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: TILE, h: TILE },
      sourceSize: { w: TILE, h: TILE },
    };
  }

  const w = COLS * TILE;
  const h = Math.ceil(order.length / COLS) * TILE;
  const png = await sharp({ create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(composites)
    .png({ compressionLevel: 9 })
    .toBuffer();

  const json = JSON.stringify({
    frames,
    meta: { app: 'slots', version: '3.0', image: 'symbols.png', format: 'RGBA8888', size: { w, h }, scale: '1' },
  }, null, 2);

  return { png, json };
}

// ── disegno: fondali ───────────────────────────────────────────────────────
const bgDefs = (p) => `<defs>
  <radialGradient id="wall" cx="0.5" cy="0.2" r="0.92">
    <stop offset="0" stop-color="${p.light}"/><stop offset="0.28" stop-color="${p.mid}"/>
    <stop offset="0.64" stop-color="${p.deep}"/><stop offset="1" stop-color="${p.ink}"/>
  </radialGradient>
  <linearGradient id="ic" x1="0" y1="0" x2="0.2" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="${p.light}"/>
    <stop offset="1" stop-color="${p.aura}"/>
  </linearGradient>
  <linearGradient id="topBand" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${p.rim}"/><stop offset="0.5" stop-color="${p.aura}"/><stop offset="1" stop-color="${p.deep}"/>
  </linearGradient>
  <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.45" stop-color="#000" stop-opacity="0.5"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.9"/>
  </linearGradient>
  <linearGradient id="shadeTop" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#000" stop-opacity="0.3"/><stop offset="0.55" stop-color="#000" stop-opacity="0.08"/>
    <stop offset="1" stop-color="#000" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="vig" cx="0.5" cy="0.38" r="0.85">
    <stop offset="0.45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.85"/>
  </radialGradient>
  <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="${p.rim}" stop-opacity="0.55"/><stop offset="1" stop-color="${p.rim}" stop-opacity="0"/>
  </radialGradient>
</defs>`;

const SCENES = {
  royal(p, rnd, W, H) {
    const curtains = [];
    for (let x = -30; x < W + 60; x += 74) {
      curtains.push(`<rect x="${x}" y="0" width="48" height="${H}" fill="${p.deep}" opacity="0.55"/>`);
      curtains.push(`<rect x="${x + 42}" y="0" width="10" height="${H}" fill="${p.ink}" opacity="0.45"/>`);
    }
    const rays = [];
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 + rnd() * 0.06;
      rays.push(`<path d="M360 220 L${(360 + Math.cos(a) * 950).toFixed(0)} ${(220 + Math.sin(a) * 950).toFixed(0)}" stroke="${p.rim}" stroke-width="${(14 + rnd() * 24).toFixed(0)}" opacity="0.05"/>`);
    }
    const gems = [];
    for (let i = 0; i < 12; i++) {
      const x = 60 + rnd() * 600;
      const y = 300 + rnd() * 700;
      const s = 26 + rnd() * 26;
      gems.push(`<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${(s / 256).toFixed(3)}) rotate(${(rnd() * 40 - 20).toFixed(0)} 128 128)" opacity="0.14">${iconArt('gem', p.ink)}</g>`);
    }
    return `${curtains.join('')}${rays.join('')}<circle cx="360" cy="220" r="150" fill="url(#glow)"/>${gems.join('')}
      <g transform="translate(${(360 - 300).toFixed(0)} ${(120).toFixed(0)}) scale(${(600 / 256).toFixed(3)})" opacity="${p.heroOp}">${iconArt(p.hero, p.ink)}</g>`;
  },

  storm(p, rnd, W, H) {
    const rain = [];
    for (let i = 0; i < 60; i++) {
      const x = rnd() * W;
      const y = rnd() * 900;
      rain.push(`<path d="M${x.toFixed(0)} ${y.toFixed(0)} l-26 76" stroke="${p.rim}" stroke-width="2" opacity="${(0.05 + rnd() * 0.12).toFixed(2)}"/>`);
    }
    const coins = [];
    for (let i = 0; i < 10; i++) {
      coins.push(`<circle cx="${(rnd() * W).toFixed(0)}" cy="${(300 + rnd() * 620).toFixed(0)}" r="${(16 + rnd() * 22).toFixed(0)}" fill="${p.rim}" opacity="${(0.08 + rnd() * 0.1).toFixed(2)}"/>`);
    }
    const bolts = [[150, 0, 250, 300], [520, 80, 420, 420], [330, 120, 300, 260]].map(([x1, y1, x2, y2]) => (
      `<path d="M${x1} ${y1} L${(x1 + 60)} ${(y1 + 120)} L${(x2 - 20)} ${(y1 + 140)} L${x2} ${y2}" fill="none" stroke="${p.rim}" stroke-width="9" opacity="0.22" stroke-linejoin="round"/>`
    ));
    return `${rain.join('')}${coins.join('')}${bolts.join('')}
      <g transform="translate(${(360 - 240).toFixed(0)} 210) scale(${(480 / 256).toFixed(3)})" opacity="${p.heroOp}">${iconArt(p.hero, p.ink)}</g>`;
  },

  olympus(p, rnd, W, H) {
    const column = (x) => `<g>
      <rect x="${x}" y="0" width="86" height="${H}" fill="${p.deep}" opacity="0.9"/>
      <rect x="${x - 10}" y="0" width="106" height="26" fill="${p.rim}" opacity="0.5"/>
      <rect x="${x - 10}" y="${H - 30}" width="106" height="30" fill="${p.rim}" opacity="0.35"/>
      ${[80, 200, 320, 440, 560, 680, 800, 920, 1040, 1160].map((y) => `<rect x="${x + 10}" y="${y}" width="10" height="${H}" fill="${p.ink}" opacity="0.25"/>`).join('')}
    </g>`;
    const clouds = [];
    for (let i = 0; i < 9; i++) {
      const x = rnd() * W;
      const y = 240 + rnd() * 700;
      clouds.push(`<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(80 + rnd() * 110).toFixed(0)}" ry="${(24 + rnd() * 26).toFixed(0)}" fill="${p.rim}" opacity="0.07"/>`);
    }
    const rays = [];
    for (let i = 0; i < 18; i++) {
      const a = -Math.PI / 2 + (i / 18 - 0.5) * 2;
      rays.push(`<path d="M360 120 L${(360 + Math.cos(a) * 900).toFixed(0)} ${(120 + Math.sin(a) * 900).toFixed(0)}" stroke="${p.rim}" stroke-width="18" opacity="0.05"/>`);
    }
    return `${rays.join('')}${clouds.join('')}${column(0)}${column(W - 86)}
      <circle cx="360" cy="150" r="120" fill="url(#glow)"/>
      <g transform="translate(${(360 - 220).toFixed(0)} 250) scale(${(440 / 256).toFixed(3)})" opacity="${p.heroOp}">${iconArt(p.hero, p.ink)}</g>`;
  },

  egypt(p, rnd, W, H) {
    const stars = [];
    for (let i = 0; i < 40; i++) stars.push(`<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * 420).toFixed(0)}" r="${(1 + rnd() * 2).toFixed(1)}" fill="${p.rim}" opacity="${(0.1 + rnd() * 0.3).toFixed(2)}"/>`);
    const pyramids = [
      `<polygon points="150,700 400,300 660,700" fill="${p.deep}" opacity="0.85"/>`,
      `<polygon points="-40,700 170,430 390,700" fill="${p.ink}" opacity="0.8"/>`,
    ];
    const dunes = [
      `<path d="M0 760 Q 180 660 400 740 T 720 700 L720 1000 L0 1000 Z" fill="${p.deep}" opacity="0.85"/>`,
      `<path d="M0 860 Q 240 780 480 850 T 720 830 L720 1100 L0 1100 Z" fill="${p.ink}" opacity="0.9"/>`,
    ];
    return `${stars.join('')}
      <circle cx="360" cy="200" r="110" fill="${p.rim}" opacity="0.22"/>
      <circle cx="360" cy="200" r="76" fill="${p.light}" opacity="0.4"/>
      ${pyramids.join('')}${dunes.join('')}
      <g transform="translate(${(360 - 210).toFixed(0)} 260) scale(${(420 / 256).toFixed(3)})" opacity="${p.heroOp}">${iconArt(p.hero, p.ink)}</g>`;
  },

  fruit(p, rnd, W, H) {
    const rays = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      rays.push(`<path d="M360 300 L${(360 + Math.cos(a) * 900).toFixed(0)} ${(300 + Math.sin(a) * 900).toFixed(0)}" stroke="${p.rim}" stroke-width="${(18 + rnd() * 26).toFixed(0)}" opacity="0.06"/>`);
    }
    const fruits = ['cherry', 'grapes', 'lemon', 'watermelon'];
    const float = [];
    for (let i = 0; i < 9; i++) {
      const x = 40 + rnd() * 640;
      const y = 340 + rnd() * 660;
      const s = 70 + rnd() * 80;
      float.push(`<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${(s / 256).toFixed(3)}) rotate(${(rnd() * 50 - 25).toFixed(0)} 128 128)" opacity="0.22">${iconArt(fruits[i % fruits.length], p.ink)}</g>`);
    }
    return `${rays.join('')}${float.join('')}
      <rect y="0" width="${W}" height="12" fill="${p.rim}" opacity="0.5"/>
      <g transform="translate(${(360 - 170).toFixed(0)} 210) scale(${(340 / 256).toFixed(3)})" opacity="${p.heroOp}">${iconArt(p.hero, p.ink)}</g>`;
  },

  pirate(p, rnd, W, H) {
    const waves = [];
    for (let i = 0; i < 14; i++) {
      const y = 760 + i * 34;
      waves.push(`<path d="M-40 ${y} q90 -34 180 0 t180 0 t180 0 t180 0" fill="none" stroke="${i % 2 ? p.rim : p.light}" stroke-width="${3 + (i % 4)}" opacity="${(0.11 - i * 0.006).toFixed(3)}"/>`);
    }
    const stars = [];
    for (let i = 0; i < 50; i++) stars.push(`<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * 520).toFixed(0)}" r="${(1 + rnd() * 2).toFixed(1)}" fill="${p.rim}" opacity="${(0.15 + rnd() * 0.35).toFixed(2)}"/>`);
    return `${stars.join('')}
      <circle cx="540" cy="170" r="86" fill="${p.rim}" opacity="0.18"/>
      <path d="M80 780 Q 360 720 640 780 L680 860 L40 860 Z" fill="${p.deep}" opacity="0.95"/>
      <path d="M300 780 L300 560 L340 520 L340 780 Z" fill="${p.ink}" opacity="0.9"/>
      <path d="M120 780 L120 640 L150 610 L150 780 Z" fill="${p.ink}" opacity="0.75"/>
      <path d="M340 560 L470 620 L340 660 Z" fill="${p.rim}" opacity="0.32"/>
      ${waves.join('')}
      <g transform="translate(${(360 - 180).toFixed(0)} 230) scale(${(360 / 256).toFixed(3)})" opacity="${p.heroOp}">${iconArt(p.hero, p.ink)}</g>`;
  },

  space(p, rnd, W, H) {
    const stars = [];
    for (let i = 0; i < 110; i++) {
      const x = (i * 191 + 37) % W;
      const y = (i * 233 + 53) % (H - 160);
      stars.push(`<circle cx="${x}" cy="${y}" r="${(0.8 + (i % 4) * 0.7).toFixed(1)}" fill="${i % 9 === 0 ? p.rim : '#ffffff'}" opacity="${(0.2 + (i % 6) * 0.11).toFixed(2)}"/>`);
    }
    const grid = [];
    for (let i = 1; i <= 8; i++) grid.push(`<path d="M0 ${1140 + i * i * 3.4} H${W}" stroke="${p.light}" stroke-width="1.6" opacity="${(0.03 + i * 0.012).toFixed(2)}"/>`);
    return `${stars.join('')}
      <ellipse cx="500" cy="250" rx="260" ry="200" fill="${p.aura}" opacity="0.18"/>
      <circle cx="150" cy="420" r="150" fill="${p.aura}" opacity="0.12"/>
      ${grid.join('')}
      <g transform="translate(${(360 - 230).toFixed(0)} 190) scale(${(460 / 256).toFixed(3)})" opacity="${p.heroOp}">${iconArt(p.hero, p.ink)}</g>`;
  },

  ocean(p, rnd, W, H) {
    const rays = [];
    for (let i = 0; i < 9; i++) {
      const x = -60 + i * 96;
      rays.push(`<path d="M${x} 0 L${x + 50} 0 L${x + 190} ${H} L${x + 80} ${H} Z" fill="${p.rim}" opacity="${(0.03 + (i % 3) * 0.02).toFixed(2)}"/>`);
    }
    const bubbles = [];
    for (let i = 0; i < 46; i++) {
      bubbles.push(`<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * H).toFixed(0)}" r="${(2 + rnd() * 9).toFixed(1)}" fill="none" stroke="${p.light}" stroke-width="1.7" opacity="${(0.07 + rnd() * 0.16).toFixed(2)}"/>`);
    }
    const kelp = (x, flip) => `<g transform="translate(${x} 0) scale(${flip} 1)">
      <path d="M46 ${H} C8 900 78 760 36 636 C4 536 66 452 34 366" fill="none" stroke="${p.aura}" stroke-width="20" opacity="0.35" stroke-linecap="round"/>
      <path d="M46 ${H} C22 880 92 716 50 596" fill="none" stroke="${p.light}" stroke-width="9" opacity="0.3" stroke-linecap="round"/>
    </g>`;
    return `${rays.join('')}${bubbles.join('')}${kelp(-10, 1)}${kelp(650, -1)}
      <path d="M-20 740 q120 -50 240 0 t240 0 t240 0" fill="none" stroke="${p.rim}" stroke-width="8" opacity="0.16"/>
      <g transform="translate(${(360 - 200).toFixed(0)} 250) scale(${(400 / 256).toFixed(3)})" opacity="${p.heroOp}">${iconArt(p.hero, p.ink)}</g>`;
  },

  candy(p, rnd, W, H) {
    const dots = [];
    for (let i = 0; i < 44; i++) {
      dots.push(`<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * (H - 90)).toFixed(0)}" r="${(16 + rnd() * 40).toFixed(0)}" fill="${i % 3 === 0 ? p.rim : p.light}" opacity="${(0.05 + rnd() * 0.06).toFixed(2)}"/>`);
    }
    const stripes = [];
    for (let i = -8; i < 16; i++) {
      const x = i * 96;
      stripes.push(`<path d="M${x} 0 L${x + 96} 0 L${x + 96 - 240} ${H} L${x - 240} ${H} Z" fill="${p.rim}" opacity="0.04"/>`);
    }
    const bunting = Array.from({ length: 8 }, (_, i) => {
      const x = 30 + i * 88;
      return `<path d="M${x} 90 L${x + 70} 90 L${x + 35} 148 Z" fill="${i % 2 ? p.rim : p.light}" opacity="0.3"/>`;
    }).join('');
    return `${stripes.join('')}${dots.join('')}${bunting}
      <g transform="translate(${(360 - 165).toFixed(0)} 250) scale(${(330 / 256).toFixed(3)})" opacity="${p.heroOp}">${iconArt(p.hero, p.ink)}</g>`;
  },

  jungle(p, rnd, W, H) {
    const fronds = [];
    for (let i = 0; i < 7; i++) {
      const flip = i % 2 ? -1 : 1;
      const x = i % 2 ? W + 20 : -20;
      const y = 220 + i * 130;
      fronds.push(`<g transform="translate(${x} ${y}) scale(${flip} 1)">
        <path d="M0 0 q120 -60 240 10 q-120 70 -240 20 z" fill="${p.aura}" opacity="0.22"/>
        <path d="M0 30 q130 -30 230 40 q-130 50 -230 10 z" fill="${p.light}" opacity="0.12"/>
      </g>`);
    }
    const vines = [];
    for (let i = 0; i < 4; i++) {
      const x = 60 + i * 180 + rnd() * 40;
      vines.push(`<path d="M${x.toFixed(0)} 0 q26 200 -14 380 q-30 160 16 320" fill="none" stroke="${p.aura}" stroke-width="7" opacity="0.16"/>`);
    }
    const spots = [];
    for (let i = 0; i < 18; i++) spots.push(`<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * 900).toFixed(0)}" r="${(2 + rnd() * 5).toFixed(1)}" fill="${p.rim}" opacity="${(0.1 + rnd() * 0.22).toFixed(2)}"/>`);
    return `${fronds.join('')}${vines.join('')}${spots.join('')}
      <circle cx="360" cy="220" r="200" fill="url(#glow)"/>
      <g transform="translate(${(360 - 190).toFixed(0)} 230) scale(${(380 / 256).toFixed(3)})" opacity="${p.heroOp}">${iconArt(p.hero, p.ink)}</g>`;
  },

  norse(p, rnd, W, H) {
    const stars = [];
    for (let i = 0; i < 70; i++) stars.push(`<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * 700).toFixed(0)}" r="${(1 + rnd() * 2).toFixed(1)}" fill="${p.rim}" opacity="${(0.2 + rnd() * 0.4).toFixed(2)}"/>`);
    const mountains = `<path d="M-20 760 L120 520 L210 640 L300 460 L400 620 L500 500 L600 640 L720 520 L760 760 Z" fill="${p.deep}" opacity="0.95"/>`;
    return `${stars.join('')}
      <path d="M-40 300 q200 -110 380 -40 q180 70 400 -50" fill="none" stroke="${p.aura}" stroke-width="52" opacity="0.2"/>
      <path d="M-40 220 q200 -80 400 -20 q170 52 380 -40" fill="none" stroke="${p.light}" stroke-width="26" opacity="0.16"/>
      <circle cx="360" cy="240" r="140" fill="url(#glow)"/>
      ${mountains}
      <g transform="translate(${(360 - 200).toFixed(0)} 230) scale(${(400 / 256).toFixed(3)})" opacity="${p.heroOp}">${iconArt(p.hero, p.ink)}</g>`;
  },

  show(p, rnd, W, H) {
    const curtains = [];
    for (let x = -40; x < 160; x += 46) {
      curtains.push(`<rect x="${x}" y="0" width="30" height="${H}" fill="${p.deep}" opacity="0.9"/>`);
    }
    for (let x = W - 120; x < W + 40; x += 46) {
      curtains.push(`<rect x="${x}" y="0" width="30" height="${H}" fill="${p.deep}" opacity="0.9"/>`);
    }
    const spots = [
      `<path d="M240 0 L420 0 L300 900 L120 900 Z" fill="${p.rim}" opacity="0.08"/>`,
      `<path d="M480 0 L660 0 L600 900 L420 900 Z" fill="${p.light}" opacity="0.08"/>`,
    ];
    const bulbs = [];
    for (let i = 0; i < 22; i++) {
      const a = Math.PI + (i / 21) * Math.PI;
      bulbs.push(`<circle cx="${(360 + Math.cos(a) * 330).toFixed(0)}" cy="${(300 + Math.sin(a) * 190).toFixed(0)}" r="7" fill="${p.rim}" opacity="0.5"/>`);
    }
    return `${curtains.join('')}${spots.join('')}${bulbs.join('')}
      <circle cx="360" cy="300" r="200" fill="url(#glow)"/>
      <g transform="translate(${(360 - 185).toFixed(0)} 230) scale(${(370 / 256).toFixed(3)})" opacity="${p.heroOp}">${iconArt(p.hero, p.ink)}</g>`;
  },
};

const SCENE_KEYS = Object.keys(SCENES);
function sceneOf(world, styleIndex, index) {
  // ogni gioco prende una scena diversa dalla rotazione globale, cosi' le
  // copertine vicine non si ripetono mai identiche
  return SCENE_KEYS[(index * 7 + styleIndex * 3 + world.key.length) % SCENE_KEYS.length];
}

function sceneSvg(scene, palette, seed, hero) {
  const W = STAGE.w;
  const H = STAGE.h;
  const rnd = mulberry32(seed);
  const pal = { ...palette, hero, heroOp: 0.55 };
  const body = SCENES[scene](pal, rnd, W, H);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${bgDefs(pal)}
  <rect width="${W}" height="${H}" fill="url(#wall)"/>
  ${body}
  <path d="M24 92 Q 360 34 696 92 L696 110 Q 360 52 24 110 Z" fill="${palette.ink}" opacity="0.55"/>
  <rect y="0" width="${W}" height="10" fill="url(#topBand)" opacity="0.7"/>
  <rect width="${W}" height="300" fill="url(#shadeTop)"/>
  <rect y="640" width="${W}" height="${H - 640}" fill="url(#fade)"/>
  <rect width="${W}" height="${H}" fill="url(#vig)" opacity="0.75"/>
  </svg>`;
}

// ── cornice e logo ─────────────────────────────────────────────────────────
const bandGlyph = (x, y, s, type, color, op) => {
  const shapes = {
    ankh: `<path d="M0 -7 L7 0 L0 7 L-7 0 Z" fill="${color}"/>`,
    eye: `<circle cx="0" cy="0" r="5.5" fill="none" stroke="${color}" stroke-width="2.2"/>`,
    sun: `<circle cx="0" cy="0" r="3.4" fill="${color}"/>`,
    water: `<path d="M-7 -4 L0 3 L7 -4" fill="none" stroke="${color}" stroke-width="2.6"/>`,
  };
  return `<g transform="translate(${x} ${y}) scale(${s})" opacity="${op}">${shapes[type] ?? shapes.sun}</g>`;
};

function frameColors(palette) {
  return {
    hi: palette.rim,
    main: palette.light,
    low: palette.deep,
    mid: palette.aura,
    deep: palette.ink,
    edge: palette.ink,
    mark: palette.rim,
  };
}

function titleStops(palette) {
  return [
    [0, 255, 255, 255],
    [0.18, ...hexRgb(palette.rim)],
    [0.42, ...hexRgb(palette.light)],
    [0.58, ...hexRgb(palette.aura)],
    [0.76, ...hexRgb(palette.light)],
    [1, ...hexRgb(palette.mid)],
  ];
}

function splitName(name) {
  const words = name.split(' ');
  if (name.length <= 13 || words.length === 1) return [name];
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const score = Math.max(a.length, b.length) - Math.min(a.length, b.length) * 0.25;
    if (!best || score < best.score) best = { a, b, score };
  }
  return [best.a, best.b];
}

async function titleImage(name, world, palette, styleIndex) {
  const lines = splitName(name);
  const font = world.font;
  const height = lines.length > 1 ? 78 : 100;
  const raw = [];
  for (const line of lines) {
    raw.push(await goldText(line.toUpperCase(), {
      height,
      size: 150,
      font,
      outline: 12,
      outlineRgb: hexRgb(palette.ink),
      stops: titleStops(palette),
    }));
  }

  const targetW = 640;
  const metas = [];
  for (const r of raw) metas.push(await sharp(r).metadata());
  const maxW = Math.max(...metas.map((m) => m.width));
  const k = Math.min(1, targetW / maxW);
  const linePngs = [];
  for (let i = 0; i < raw.length; i++) {
    linePngs.push(k < 1
      ? await sharp(raw[i]).resize({ width: Math.max(1, Math.round(metas[i].width * k)) }).png().toBuffer()
      : raw[i]);
  }

  const kicker = world.kicker[(styleIndex + world.key.length) % world.kicker.length];
  const kickerPng = await sharp(await textPng(kicker.split('').join('\u2009'), {
    font: 'Arial Black',
    size: 26,
    color: palette.rim,
  })).resize({ height: 16 }).png().toBuffer();

  const sizes = [];
  for (const p of linePngs) sizes.push(await sharp(p).metadata());
  const gap = 2;
  const padX = 14;
  const padY = 10;
  const contentW = Math.max(...sizes.map((m) => m.width), 200);
  const W = contentW + padX * 2;
  const H = padY * 2 + 16 + 6 + sizes.reduce((a, m) => a + m.height, 0) + gap * (linePngs.length - 1);

  const kickerW = (await sharp(kickerPng).metadata()).width;
  const layers = [{ input: kickerPng, left: Math.round((W - kickerW) / 2), top: padY }];
  let y = padY + 16 + 6;
  for (let i = 0; i < linePngs.length; i++) {
    const glow = await sharp(linePngs[i]).blur(22).modulate({ brightness: 1.6, saturation: 1.4 }).png().toBuffer();
    const shadow = await sharp(linePngs[i]).blur(12).modulate({ brightness: 0.02, saturation: 0 }).png().toBuffer();
    const left = Math.round((W - sizes[i].width) / 2);
    layers.push({ input: glow, left, top: y - 2 });
    layers.push({ input: shadow, left, top: y + 8 });
    layers.push({ input: linePngs[i], left, top: y });
    y += sizes[i].height + gap;
  }

  return sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(layers)
    .png()
    .toBuffer();
}

// ── main ───────────────────────────────────────────────────────────────────
if (process.argv.includes('--symbols')) {
  const existing = JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8'));
  const byId = new Map(existing.map((d) => [d.id, d]));
  console.log('rigenero i simboli dipinti...');
  let made = 0;
  for (const entry of entries) {
    const def = byId.get(slug(entry.name));
    if (!def) continue;
    const palette = paletteOf(entry.world, entry.styleIndex, entry.index);
    const icons = iconsOf(entry.world, entry.styleIndex);
    const lows = entry.lows;
    const atlas = await buildAtlas({
      symbols: SYMBOLS,
      palette,
      icons,
      lows,
      wildText: entry.world.wildText,
      bonusText: entry.world.bonusText,
    });
    const dir = path.join(OUT, def.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'symbols.png'), atlas.png);
    fs.writeFileSync(path.join(dir, 'symbols.json'), atlas.json);
    def.labels = labelsFor(entry.world, icons, lows);
    made++;
  }
  fs.writeFileSync(CATALOG_FILE, `${JSON.stringify(existing, null, 2)}\n`);
  console.log(`simboli rigenerati per ${made} slot`);
  process.exit(0);
}

const defs = [];

console.log(`taro ${entries.length} giochi a RTP ${(TARGET_RTP * 100).toFixed(2)}%...`);
const started = Date.now();
for (const entry of entries) {
  defs.push(tune(entry).def);
  if (defs.length % 20 === 0) console.log(`  ${defs.length}/${entries.length}`);
}
console.log(`taratura completata in ${((Date.now() - started) / 1000).toFixed(1)}s`);

const rtps = defs.map((d) => computeRTP(createMath(d)).rtp);
console.log(`RTP analitico del pack: ${(Math.min(...rtps) * 100).toFixed(4)}% — ${(Math.max(...rtps) * 100).toFixed(4)}%`);

if (process.argv.includes('--defs')) {
  fs.writeFileSync(CATALOG_FILE, `${JSON.stringify(defs, null, 2)}\n`);
  console.log(`scritte ${defs.length} definizioni in ${path.relative(ROOT, CATALOG_FILE)}`);
  process.exit(0);
}

// via le cartelle del pack precedente, per non lasciare giochi orfani
const KEEP = new Set(['nilo', 'frutti', 'cleo', 'drago', 'valhalla', 'abisso', 'orbita', 'zucchero', 'aviator', 'vfootball']);
const fresh = new Set(defs.map((d) => d.id));
for (const dir of fs.readdirSync(OUT)) {
  if (KEEP.has(dir) || fresh.has(dir)) continue;
  fs.rmSync(path.join(OUT, dir), { recursive: true, force: true });
}

console.log('genero gli asset dei giochi...');
let done = 0;
for (const entry of entries) {
  const def = defs[entry.index];
  const world = entry.world;
  const palette = paletteOf(world, entry.styleIndex, entry.index);
  const icons = iconsOf(world, entry.styleIndex);
  const lows = entry.lows;
  const dir = path.join(OUT, def.id);
  fs.mkdirSync(dir, { recursive: true });

  const atlas = await buildAtlas({
    symbols: SYMBOLS,
    palette,
    icons,
    lows,
    wildText: world.wildText,
    bonusText: world.bonusText,
  });
  fs.writeFileSync(path.join(dir, 'symbols.png'), atlas.png);
  fs.writeFileSync(path.join(dir, 'symbols.json'), atlas.json);

  const bg = await sharp(Buffer.from(sceneSvg(sceneOf(world, entry.styleIndex, entry.index), palette, 0x51de + entry.index * 977, icons[4]))).png().toBuffer();
  await sharp(bg).jpeg({ quality: 84, chromaSubsampling: '4:4:4' }).toFile(path.join(dir, 'bg.jpg'));

  const frame = await sharp(Buffer.from(frameSvg({
    w: FRAME.w,
    h: FRAME.h,
    border: FRAME.border,
    hiero: bandGlyph,
    colors: frameColors(palette),
  }))).png().toBuffer();
  await sharp(frame).png({ compressionLevel: 9 }).toFile(path.join(dir, 'frame.png'));

  const title = await titleImage(def.name, world, palette, entry.styleIndex);
  await sharp(title).png({ compressionLevel: 9 }).toFile(path.join(dir, 'title.png'));

  done++;
  if (done % 10 === 0) console.log(`  ${done}/${entries.length}`);
}

fs.writeFileSync(CATALOG_FILE, `${JSON.stringify(defs, null, 2)}\n`);
console.log(`\n${defs.length} giochi generati (${done} cartelle asset) + ${path.relative(ROOT, CATALOG_FILE)}`);
console.log(`catalogo totale: ${8 + defs.length} slot`);
