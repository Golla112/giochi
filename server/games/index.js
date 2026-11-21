/**
 * Catalogo dei giochi.
 *
 * Ogni slot e' solo una definizione: simboli, paytable, linee, strisce,
 * pesi. Il motore (math.js) e il calcolo dell'RTP (rtp.js) sono gli stessi
 * per tutti, quindi i numeri dichiarati escono dallo stesso codice che gira
 * in produzione.
 *
 * L'RTP si centra con i pesi dei wild (`npm run tune <game> <target>`) e si
 * verifica con la Monte Carlo (`npm run report <game>`).
 */

import { createMath } from './math.js';

const BET_OPTIONS = [20, 40, 100, 200, 500, 1000];

/** Target RTP di tutto il catalogo: si centra col tuner, non a mano. */
export const TARGET_RTP = 0.6;

/** 5 linee classiche del fruttato: orizzontali + due diagonali. */
const LINES_5 = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
];

/** 20 linee del gioco egizio (le stesse di sempre). */
const LINES_20 = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 1, 0, 1],
  [1, 2, 1, 2, 1],
  [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2],
  [0, 1, 0, 1, 0],
  [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1],
  [1, 1, 2, 1, 1],
  [0, 2, 1, 2, 0],
  [2, 0, 1, 0, 2],
  [0, 2, 0, 2, 0],
];

/** 25 linee del tempio di Cleopatra: le 20 classiche piu' cinque varianti. */
const LINES_25 = [
  ...LINES_20,
  [0, 0, 1, 1, 1],
  [2, 2, 1, 1, 1],
  [1, 0, 0, 1, 2],
  [1, 2, 2, 1, 0],
  [2, 0, 0, 2, 0],
];

/** 30 linee: le 25 del tempio piu' cinque varianti "a V". */
const LINES_30 = [
  ...LINES_25,
  [1, 0, 0, 0, 0],
  [1, 2, 2, 2, 2],
  [0, 1, 2, 2, 2],
  [2, 1, 0, 0, 0],
  [1, 2, 1, 0, 1],
];

const NILO = {
  id: 'nilo',
  name: "Nilo d'Oro",
  tagline: 'Egitto, 20 linee, free spins ×5',
  theme: 'nilo',
  symbolOrder: [
    'ten', 'jack', 'queen', 'king', 'ace',
    'gem', 'eye', 'ankh', 'pyramid', 'scarab',
    'wild', 'scatter',
  ],
  labels: {
    ten: '10', jack: 'J', queen: 'Q', king: 'K', ace: 'A',
    gem: 'Serpente', eye: 'Occhio di Horus', ankh: 'Ankh',
    pyramid: 'Piramide', scarab: 'Scarabeo',
    wild: 'Faraone (Wild)', scatter: 'Libro (Scatter)',
  },
  premium: ['gem', 'eye', 'ankh', 'pyramid', 'scarab'],
  wildKey: 'wild',
  scatterKey: 'scatter',
  paytable: {
    ten: [5, 15, 40],
    jack: [5, 20, 50],
    queen: [8, 25, 70],
    king: [10, 35, 100],
    ace: [12, 45, 140],
    gem: [15, 60, 200],
    eye: [20, 90, 300],
    ankh: [30, 130, 450],
    pyramid: [40, 200, 750],
    scarab: [60, 300, 1200],
    wild: [60, 300, 1200],
  },
  scatterPay: { 3: 2, 4: 10, 5: 50 },
  freeSpins: {
    3: { spins: 10, multiplier: 2 },
    4: { spins: 12, multiplier: 3 },
    5: { spins: 15, multiplier: 5 },
  },
  retrigger: 5,
  lines: LINES_20,
  stripCounts: {
    ten: 14, jack: 12, queen: 12, king: 10, ace: 10,
    gem: 8, eye: 6, ankh: 6, pyramid: 4, scarab: 4,
    wild: 6, scatter: 2,
  },
  seeds: [0x5eed01, 0x5eed02, 0x5eed03, 0x5eed04, 0x5eed05],
  weights: { wild: 0.125057 },
  betOptions: BET_OPTIONS,
  defaultBet: 200,
};

const FRUTTI = {
  id: 'frutti',
  name: 'Frutti Caldi',
  tagline: '5 linee, frutta classica, stella jolly',
  theme: 'frutti',
  symbolOrder: [
    'cherry', 'lemon', 'orange', 'plum', 'watermelon', 'grapes',
    'star', 'seven',
  ],
  labels: {
    cherry: 'Ciliegie', lemon: 'Limone', orange: 'Arancia', plum: 'Prugna',
    watermelon: 'Anguria', grapes: 'Uva', star: 'Stella (Wild)', seven: '7 (Scatter)',
  },
  premium: ['plum', 'watermelon', 'grapes'],
  wildKey: 'star',
  scatterKey: 'seven',
  paytable: {
    cherry: [3, 10, 44],
    lemon: [3, 13, 52],
    orange: [4, 16, 66],
    plum: [5, 22, 88],
    watermelon: [7, 30, 130],
    grapes: [9, 40, 168],
    star: [10, 78, 330],
  },
  scatterPay: { 3: 2, 4: 9, 5: 44 },
  freeSpins: null,
  lines: LINES_5,
  stripCounts: {
    cherry: 14, lemon: 13, orange: 12, plum: 11,
    watermelon: 9, grapes: 9, star: 6, seven: 2,
  },
  seeds: [0x1f00d1, 0x1f00d2, 0x1f00d3, 0x1f00d4, 0x1f00d5],
  weights: { star: 0.16715 },
  betOptions: BET_OPTIONS,
  defaultBet: 200,
};

const CLEO = {
  id: 'cleo',
  name: "L'Aspide di Cleopatra",
  tagline: '25 linee, tempio dorato, free spins ×5',
  theme: 'cleo',
  symbolOrder: [
    'cup', 'ankh', 'cobra', 'scroll', 'cat',
    'eye', 'scarab', 'sphinx', 'anubis', 'temple',
  ],
  labels: {
    cup: 'Coppa', ankh: 'Ankh', cobra: 'Ureo', scroll: 'Papiro', cat: 'Bastet',
    eye: 'Occhio di Horus', scarab: 'Scarabeo alato', sphinx: 'Sfinge',
    anubis: 'Anubi (Wild)', temple: 'Tempio (Scatter)',
  },
  premium: ['cat', 'eye', 'scarab', 'sphinx'],
  wildKey: 'anubis',
  scatterKey: 'temple',
  paytable: {
    cup: [5, 14, 48],
    ankh: [7, 19, 62],
    cobra: [10, 24, 82],
    scroll: [10, 29, 96],
    cat: [14, 43, 144],
    eye: [19, 62, 216],
    scarab: [29, 120, 432],
    sphinx: [48, 240, 960],
    anubis: [48, 240, 960],
  },
  scatterPay: { 3: 2, 4: 10, 5: 50 },
  freeSpins: {
    3: { spins: 10, multiplier: 2 },
    4: { spins: 12, multiplier: 3 },
    5: { spins: 15, multiplier: 5 },
  },
  retrigger: 5,
  lines: LINES_25,
  stripCounts: {
    cup: 14, ankh: 13, cobra: 12, scroll: 12, cat: 10,
    eye: 9, scarab: 8, sphinx: 5, anubis: 4, temple: 2,
  },
  seeds: [0xc1e001, 0xc1e002, 0xc1e003, 0xc1e004, 0xc1e005],
  weights: { anubis: 0.259388 },
  betOptions: BET_OPTIONS,
  defaultBet: 200,
};

const DRAGO = {
  id: 'drago',
  name: 'Drago Rosso',
  tagline: '30 linee, oro e lacca, free spins ×5',
  theme: 'drago',
  symbolOrder: [
    'ten', 'jack', 'queen', 'king', 'ace',
    'lantern', 'fan', 'ingot', 'koi', 'dragon',
    'pearl', 'firecracker',
  ],
  labels: {
    ten: '10', jack: 'J', queen: 'Q', king: 'K', ace: 'A',
    lantern: 'Lanterna', fan: 'Ventaglio', ingot: 'Lingotto', koi: 'Carpa koi',
    dragon: 'Drago', pearl: 'Perla (Wild)', firecracker: 'Petardo (Scatter)',
  },
  premium: ['lantern', 'fan', 'ingot', 'koi', 'dragon'],
  wildKey: 'pearl',
  scatterKey: 'firecracker',
  paytable: {
    ten: [4, 12, 32],
    jack: [4, 14, 38],
    queen: [5, 18, 50],
    king: [6, 24, 70],
    ace: [8, 30, 95],
    lantern: [10, 42, 140],
    fan: [14, 60, 200],
    ingot: [20, 85, 300],
    koi: [28, 120, 420],
    dragon: [45, 200, 750],
    pearl: [45, 200, 750],
  },
  scatterPay: { 3: 2, 4: 10, 5: 50 },
  freeSpins: {
    3: { spins: 10, multiplier: 2 },
    4: { spins: 12, multiplier: 3 },
    5: { spins: 15, multiplier: 5 },
  },
  retrigger: 5,
  lines: LINES_30,
  stripCounts: {
    ten: 14, jack: 12, queen: 12, king: 10, ace: 10,
    lantern: 9, fan: 8, ingot: 6, koi: 5, dragon: 4,
    pearl: 6, firecracker: 2,
  },
  seeds: [0xd7a901, 0xd7a902, 0xd7a903, 0xd7a904, 0xd7a905],
  weights: { pearl: 1.186659 },
  betOptions: BET_OPTIONS,
  defaultBet: 200,
};

/** 15 linee: le prime quindici del set classico (orizzontali, diagonali, zigzag). */
const LINES_15 = LINES_20.slice(0, 15);

const VALHALLA = {
  id: 'valhalla',
  name: 'Valhalla',
  tagline: '15 linee, ghiaccio e rune, free spins ×5',
  theme: 'valhalla',
  symbolOrder: [
    'ten', 'jack', 'queen', 'king', 'ace',
    'rune', 'horn', 'axe', 'wolf', 'raven',
    'hammer', 'portal',
  ],
  labels: {
    ten: '10', jack: 'J', queen: 'Q', king: 'K', ace: 'A',
    rune: 'Runa', horn: 'Corno', axe: 'Ascia', wolf: 'Lupo', raven: 'Corvo',
    hammer: 'Martello (Wild)', portal: 'Cerchio runico (Scatter)',
  },
  premium: ['rune', 'horn', 'axe', 'wolf', 'raven'],
  wildKey: 'hammer',
  scatterKey: 'portal',
  paytable: {
    ten: [4, 13, 39],
    jack: [5, 16, 47],
    queen: [6, 20, 59],
    king: [8, 26, 78],
    ace: [10, 34, 104],
    rune: [13, 46, 143],
    horn: [18, 65, 208],
    axe: [26, 98, 312],
    wolf: [39, 143, 455],
    raven: [59, 215, 650],
    hammer: [59, 215, 650],
  },
  scatterPay: { 3: 2, 4: 8, 5: 40 },
  freeSpins: {
    3: { spins: 10, multiplier: 2 },
    4: { spins: 12, multiplier: 3 },
    5: { spins: 15, multiplier: 5 },
  },
  retrigger: 5,
  lines: LINES_15,
  stripCounts: {
    ten: 14, jack: 12, queen: 12, king: 10, ace: 10,
    rune: 9, horn: 8, axe: 6, wolf: 5, raven: 4,
    hammer: 6, portal: 2,
  },
  seeds: [0x7a11a1, 0x7a11a2, 0x7a11a3, 0x7a11a4, 0x7a11a5],
  weights: { hammer: 0.639743 },
  betOptions: BET_OPTIONS,
  defaultBet: 200,
};

/** 10 linee: le prime dieci del set classico. */
const LINES_10 = LINES_20.slice(0, 10);

const ABISSO = {
  id: 'abisso',
  name: 'Abisso',
  tagline: '10 linee, coralli e vortici, niente bonus',
  theme: 'abisso',
  symbolOrder: [
    'ten', 'jack', 'queen', 'king', 'ace',
    'starfish', 'jelly', 'shell', 'turtle', 'kraken',
    'trident', 'whirlpool',
  ],
  labels: {
    ten: '10', jack: 'J', queen: 'Q', king: 'K', ace: 'A',
    starfish: 'Stella marina', jelly: 'Medusa', shell: 'Conchiglia',
    turtle: 'Tartaruga', kraken: 'Kraken',
    trident: 'Tridente (Wild)', whirlpool: 'Vortice (Scatter)',
  },
  premium: ['starfish', 'jelly', 'shell', 'turtle', 'kraken'],
  wildKey: 'trident',
  scatterKey: 'whirlpool',
  paytable: {
    ten: [5, 18, 55],
    jack: [6, 22, 66],
    queen: [8, 28, 84],
    king: [10, 36, 108],
    ace: [13, 46, 138],
    starfish: [18, 62, 190],
    jelly: [24, 86, 260],
    shell: [33, 118, 360],
    turtle: [46, 165, 500],
    kraken: [70, 240, 720],
    trident: [70, 240, 720],
  },
  scatterPay: { 3: 2, 4: 10, 5: 50 },
  freeSpins: null,
  lines: LINES_10,
  stripCounts: {
    ten: 14, jack: 12, queen: 12, king: 10, ace: 10,
    starfish: 9, jelly: 8, shell: 6, turtle: 5, kraken: 4,
    trident: 6, whirlpool: 2,
  },
  seeds: [0xab5501, 0xab5502, 0xab5503, 0xab5504, 0xab5505],
  weights: { trident: 0.283638 },
  betOptions: BET_OPTIONS,
  defaultBet: 200,
};

/** 40 linee: le 30 del drago piu' dieci varianti. */
const LINES_40 = [
  ...LINES_30,
  [0, 0, 0, 1, 0],
  [2, 2, 2, 1, 2],
  [0, 1, 1, 2, 1],
  [2, 1, 1, 0, 1],
  [1, 0, 1, 2, 1],
  [0, 2, 1, 0, 0],
  [2, 0, 1, 2, 2],
  [0, 1, 2, 1, 1],
  [2, 1, 0, 1, 1],
  [1, 1, 2, 2, 1],
];

const ORBITA = {
  id: 'orbita',
  name: 'Orbita',
  tagline: '40 linee, neon e stelle, free spins ×5',
  theme: 'orbita',
  symbolOrder: [
    'ten', 'jack', 'queen', 'king', 'ace',
    'satellite', 'comet', 'ufo', 'alien', 'planet',
    'nova', 'eclipse',
  ],
  labels: {
    ten: '10', jack: 'J', queen: 'Q', king: 'K', ace: 'A',
    satellite: 'Satellite', comet: 'Cometa', ufo: 'Disco volante',
    alien: 'Alieno', planet: 'Pianeta',
    nova: 'Nova (Wild)', eclipse: 'Eclissi (Scatter)',
  },
  premium: ['satellite', 'comet', 'ufo', 'alien', 'planet'],
  wildKey: 'nova',
  scatterKey: 'eclipse',
  paytable: {
    ten: [3, 10, 26],
    jack: [4, 12, 32],
    queen: [5, 16, 42],
    king: [6, 20, 54],
    ace: [8, 26, 70],
    satellite: [10, 34, 96],
    comet: [14, 48, 132],
    ufo: [20, 68, 190],
    alien: [28, 96, 270],
    planet: [40, 140, 420],
    nova: [40, 140, 420],
  },
  scatterPay: { 3: 2, 4: 10, 5: 50 },
  freeSpins: {
    3: { spins: 10, multiplier: 2 },
    4: { spins: 12, multiplier: 3 },
    5: { spins: 15, multiplier: 5 },
  },
  retrigger: 5,
  lines: LINES_40,
  stripCounts: {
    ten: 14, jack: 12, queen: 12, king: 10, ace: 10,
    satellite: 9, comet: 8, ufo: 6, alien: 5, planet: 4,
    nova: 6, eclipse: 2,
  },
  seeds: [0x0b17a1, 0x0b17a2, 0x0b17a3, 0x0b17a4, 0x0b17a5],
  weights: { nova: 1.664596 },
  betOptions: BET_OPTIONS,
  defaultBet: 200,
};

/** 12 linee: le prime dodici del set classico. */
const LINES_12 = LINES_20.slice(0, 12);

const ZUCCHERO = {
  id: 'zucchero',
  name: 'Zucchero',
  tagline: '12 linee, caramelle e zucchero filato, free spins ×5',
  theme: 'zucchero',
  symbolOrder: [
    'ten', 'jack', 'queen', 'king', 'ace',
    'gumdrop', 'donut', 'candycane', 'cupcake', 'cake',
    'lollipop', 'cotton',
  ],
  labels: {
    ten: '10', jack: 'J', queen: 'Q', king: 'K', ace: 'A',
    gumdrop: 'Gomma colorata', donut: 'Ciambella', candycane: 'Bastoncino',
    cupcake: 'Cupcake', cake: 'Torta',
    lollipop: 'Caramella (Wild)', cotton: 'Zucchero filato (Scatter)',
  },
  premium: ['gumdrop', 'donut', 'candycane', 'cupcake', 'cake'],
  wildKey: 'lollipop',
  scatterKey: 'cotton',
  paytable: {
    ten: [5, 15, 45],
    jack: [6, 18, 54],
    queen: [7, 22, 66],
    king: [9, 28, 84],
    ace: [11, 36, 108],
    gumdrop: [15, 50, 150],
    donut: [20, 70, 210],
    candycane: [27, 95, 285],
    cupcake: [36, 130, 390],
    cake: [50, 180, 560],
    lollipop: [50, 180, 560],
  },
  scatterPay: { 3: 2, 4: 10, 5: 50 },
  freeSpins: {
    3: { spins: 10, multiplier: 2 },
    4: { spins: 12, multiplier: 3 },
    5: { spins: 15, multiplier: 5 },
  },
  retrigger: 5,
  lines: LINES_12,
  stripCounts: {
    ten: 14, jack: 12, queen: 12, king: 10, ace: 10,
    gumdrop: 9, donut: 8, candycane: 6, cupcake: 5, cake: 4,
    lollipop: 6, cotton: 2,
  },
  seeds: [0x2c0c01, 0x2c0c02, 0x2c0c03, 0x2c0c04, 0x2c0c05],
  weights: { lollipop: 0.53306 },
  betOptions: BET_OPTIONS,
  defaultBet: 200,
};

/** Cache: la definizione viene costruita una volta sola all'avvio. */
const REGISTRY = new Map();

function load(def) {
  if (!REGISTRY.has(def.id)) REGISTRY.set(def.id, createMath(def));
  return REGISTRY.get(def.id);
}

export const GAME_DEFS = [NILO, FRUTTI, CLEO, DRAGO, VALHALLA, ABISSO, ORBITA, ZUCCHERO];

/** Giochi che non sono slot (crash game): stessa lobby, motore diverso. */
export const CRASH_GAMES = [
  {
    id: 'aviator',
    kind: 'crash',
    name: 'Aviator',
    tagline: 'Il moltiplicatore sale: incassa prima che voli via',
    theme: 'aviator',
  },
];

export const isCrash = (id) => CRASH_GAMES.some((g) => g.id === id);

/**
 * Virtual sports: non sono slot ne' crash, ma un campionato che gira da solo.
 * Le quote le calcola il server (server/virtual/math.js).
 */
export const VIRTUAL_GAMES = [
  {
    id: 'vfootball',
    kind: 'virtual',
    name: 'Virtual Football',
    tagline: 'Una partita ogni 2 minuti: 1X2, doppia chance, over/under e combo',
    theme: 'vfootball',
  },
];

export const isVirtual = (id) => VIRTUAL_GAMES.some((g) => g.id === id);

export function getGame(id) {
  const def = GAME_DEFS.find((g) => g.id === id) ?? NILO;
  return load(def);
}

export function hasGame(id) {
  return GAME_DEFS.some((g) => g.id === id) || isCrash(id) || isVirtual(id);
}

/** Elenco per la lobby: solo quello che serve a disegnare una card. */
export function catalog() {
  const crashes = [...CRASH_GAMES, ...VIRTUAL_GAMES].map((g) => ({
    id: g.id,
    kind: g.kind,
    name: g.name,
    tagline: g.tagline,
    theme: g.theme,
    lines: 0,
    symbols: [],
  }));
  return [...GAME_DEFS.map((def) => {
    const g = load(def);
    return {
      id: g.id,
      name: g.name,
      tagline: g.tagline,
      theme: g.theme,
      kind: 'slot',
      lines: g.LINE_COUNT,
      symbols: g.SYMBOL_INFO.slice(0, 6).map((s) => s.key),
    };
  }), ...crashes];
}

/**
 * Configurazione pubblica di un gioco.
 * Nessun dato di RTP: il client non deve mostrare nulla sull'RTP.
 */
export function publicConfig(g) {
  return {
    id: g.id,
    name: g.name,
    tagline: g.tagline,
    theme: g.theme,
    lineCount: g.LINE_COUNT,
    rows: 3,
    reels: 5,
    betOptions: g.betOptions,
    defaultBet: g.defaultBet,
    symbols: g.SYMBOL_INFO,
    paytable: g.paytable,
    scatterPay: g.SCATTER_PAY,
    freeSpins: g.FREE_SPINS,
    freeSpinsRetrigger: g.RETRIGGER,
    lines: g.LINES,
    strips: g.reels.strips,
  };
}
