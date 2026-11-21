/**
 * Virtual football: il modello decide quote e risultato, e i due restano coerenti.
 *
 * Il punteggio di ogni partita esce da una matrice di Poisson costruita sulle
 * due squadre. Le probabilità dei mercati (1X2, doppia chance, over/under,
 * combo) si leggono dalla STESSA matrice: quindi le quote pubblicate sono le
 * probabilità vere di quel modello, maggiorate di un margine fisso.
 *
 * Ne segue che l'RTP di qualunque mercato e' esatto per costruzione:
 *   E[ritorno] = p * (1 / (p * (1 + margin))) = 1 / (1 + margin)
 * Con margin = 0.087 l'RTP e' 91,999%.
 */

import crypto from 'node:crypto';

export const VIRTUAL = {
  /** Ciclo di una partita: scommesse aperte, 90', pausa col risultato. */
  /** Pausa senza partita: si vedono le squadre, il conto alla rovescia e si punta. */
  bettingMs: 30_000,
  /** Partita: 90 minuti compressi, un po' più lenta di prima. */
  liveMs: 80_000,
  pauseMs: 10_000,
  /** Margine del banco: l'RTP di ogni mercato e' 1/(1+margin). */
  margin: 0.087,
  /**
   * Protezione del banco. Il margine rende il banco in utile NEL TEMPO; questi
   * due tetti limitano quanto puo' pagare UNA singola partita:
   *  - nessuna singola selezione paga piu' di maxLiabilityShare volte l'incasso
   *    del round (chi punta tutto su una quota viene limitato, non bloccato);
   *  - tetto assoluto di vincita per round.
   * L'esito resta quello deciso prima delle puntate: qui si limita solo il
   * rischio, non si sceglie il risultato.
   */
  maxLiabilityShare: 3,
  /** Base su cui si calcola il "3 volte l'incasso": a round freddo si parte da qui. */
  liabilityFloorCents: 50_000,
  maxPayoutPerRoundCents: 500_000,
  maxGoals: 8,
  ouLine: 2.5,
  /** Origine dei round: tutti i client calcolano lo stesso indice. */
  epoch: Date.UTC(2026, 0, 1),
  /** Scorciatoie mostrate nella boleta: l'importo vero lo sceglie il cliente. */
  betOptions: [100, 200, 500, 1000, 2000, 5000],
  /** Range dell'importo: solo questo è del banco, il resto lo decide il cliente. */
  minStakeCents: 50,
  maxStakeCents: 50_000,
  stakeStepCents: 50,
  defaultBet: 200,
};

/**
 * L'importo non deve stare in una lista chiusa: basta che sia un numero intero
 * di centesimi dentro il range del banco (0,50 € – 500,00 €).
 */
export function validStake(cents) {
  return Number.isInteger(cents)
    && cents >= VIRTUAL.minStakeCents
    && cents <= VIRTUAL.maxStakeCents;
}

VIRTUAL.cycleMs = VIRTUAL.bettingMs + VIRTUAL.liveMs + VIRTUAL.pauseMs;
export const VIRTUAL_RTP = 1 / (1 + VIRTUAL.margin);

/**
 * Le 20 squadre della Serie A 2026/27 (Venezia, Frosinone e Monza al posto di
 * Cremonese, Hellas Verona e Pisa). Nomi e colori sociale: gli stemmi non ci
 * sono e non servono — le maglie sono disegnate in codice.
 *
 * `color` è la maglia, `shorts` i pantaloncini. Attacco e difesa spostano i gol
 * attesi, quindi le quote: sono i valori del modello, non una griglia di
 * risultati scritta a mano.
 */
export const TEAMS = [
  { id: 'atalanta', name: 'Atalanta', short: 'ATA', color: 0x1f4e9c, shorts: 0x14161c, attack: 1.12, defense: 0.98 },
  { id: 'bologna', name: 'Bologna', short: 'BOL', color: 0xa8202e, shorts: 0x1b2430, attack: 1.05, defense: 1.02 },
  { id: 'cagliari', name: 'Cagliari', short: 'CAG', color: 0x9e1b2e, shorts: 0x1b2430, attack: 0.94, defense: 1.08 },
  { id: 'como', name: 'Como', short: 'COM', color: 0x1c3f8f, shorts: 0xf0f4f8, attack: 1.08, defense: 1.0 },
  { id: 'fiorentina', name: 'Fiorentina', short: 'FIO', color: 0x6a3fb0, shorts: 0x5a35a0, attack: 0.96, defense: 1.05 },
  { id: 'frosinone', name: 'Frosinone', short: 'FRO', color: 0xe8c81e, shorts: 0x1b2430, attack: 0.86, defense: 1.15 },
  { id: 'genoa', name: 'Genoa', short: 'GEN', color: 0xa02030, shorts: 0x1b2430, attack: 0.96, defense: 1.06 },
  { id: 'inter', name: 'Inter', short: 'INT', color: 0x1b2d6b, shorts: 0x0d1020, attack: 1.3, defense: 0.88 },
  { id: 'juventus', name: 'Juventus', short: 'JUV', color: 0xe6e9ee, shorts: 0x101216, attack: 1.1, defense: 0.92 },
  { id: 'lazio', name: 'Lazio', short: 'LAZ', color: 0x8fc8e8, shorts: 0xf0f4f8, attack: 1.02, defense: 1.04 },
  { id: 'lecce', name: 'Lecce', short: 'LEC', color: 0xd8b01a, shorts: 0x1b2430, attack: 0.9, defense: 1.12 },
  { id: 'milan', name: 'Milan', short: 'MIL', color: 0xa11a2a, shorts: 0xf0f4f8, attack: 1.18, defense: 0.94 },
  { id: 'monza', name: 'Monza', short: 'MON', color: 0xb01e2a, shorts: 0xf0f4f8, attack: 0.9, defense: 1.12 },
  { id: 'napoli', name: 'Napoli', short: 'NAP', color: 0x1f8fd8, shorts: 0xf0f4f8, attack: 1.22, defense: 0.92 },
  { id: 'parma', name: 'Parma', short: 'PAR', color: 0xf0d23a, shorts: 0x1b2430, attack: 0.92, defense: 1.1 },
  { id: 'roma', name: 'Roma', short: 'ROM', color: 0x9c1f2a, shorts: 0xf0f4f8, attack: 1.12, defense: 0.95 },
  { id: 'sassuolo', name: 'Sassuolo', short: 'SAS', color: 0x1f7a3f, shorts: 0x14161c, attack: 0.98, defense: 1.08 },
  { id: 'torino', name: 'Torino', short: 'TOR', color: 0x7a1b24, shorts: 0x6a1620, attack: 0.95, defense: 1.05 },
  { id: 'udinese', name: 'Udinese', short: 'UDI', color: 0xdfe3e8, shorts: 0x101216, attack: 0.98, defense: 1.06 },
  { id: 'venezia', name: 'Venezia', short: 'VEN', color: 0x1f6b4a, shorts: 0x14161c, attack: 0.88, defense: 1.14 },
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const poisson = (k, lambda) => (Math.exp(-lambda) * lambda ** k) / factorial(k);
const factorial = (n) => {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
};

/** Gol attesi della partita, dal rapporto attacco/difesa delle due squadre. */
export function expectedGoals(home, away) {
  const base = 1.32;
  return {
    home: clamp((base * home.attack) / away.defense, 0.35, 3.6),
    away: clamp((base * away.attack) / home.defense, 0.35, 3.6),
  };
}

/** Matrice P(gol casa = h, gol ospite = a), normalizzata sul troncamento. */
export function scoreMatrix(lh, la) {
  const n = VIRTUAL.maxGoals + 1;
  const m = Array.from({ length: n }, () => new Array(n).fill(0));
  let total = 0;
  for (let h = 0; h < n; h++) {
    for (let a = 0; a < n; a++) {
      const p = poisson(h, lh) * poisson(a, la);
      m[h][a] = p;
      total += p;
    }
  }
  for (let h = 0; h < n; h++) for (let a = 0; a < n; a++) m[h][a] /= total;
  return m;
}

/** Quota (×1000) da probabilità, con il margine del banco. */
export const oddsX1000 = (p) => Math.max(101, Math.round(1000 / (p * (1 + VIRTUAL.margin))));

/**
 * Probabilità e quote di tutti i mercati dalla stessa matrice.
 * La combo non moltiplica le probabilità: legge la celle (dc, over) congiunte.
 */
export function marketsFromMatrix(m) {
  const n = m.length;
  const p = { home: 0, draw: 0, away: 0, over: 0, under: 0 };
  const joint = { '1X': { O: 0, U: 0 }, 12: { O: 0, U: 0 }, X2: { O: 0, U: 0 } };

  for (let h = 0; h < n; h++) {
    for (let a = 0; a < n; a++) {
      const px = m[h][a];
      if (px === 0) continue;
      if (h > a) p.home += px;
      else if (h === a) p.draw += px;
      else p.away += px;

      const over = h + a > VIRTUAL.ouLine;
      if (over) p.over += px;
      else p.under += px;

      const dc = h > a ? ['1X', '12'] : h === a ? ['1X', 'X2'] : ['12', 'X2'];
      for (const k of dc) joint[k][over ? 'O' : 'U'] += px;
    }
  }

  const oneX2 = [
    { key: '1', label: '1', p: p.home },
    { key: 'X', label: 'X', p: p.draw },
    { key: '2', label: '2', p: p.away },
  ].map((o) => ({ ...o, odds: oddsX1000(o.p) }));

  const dc = [
    { key: '1X', label: '1X', p: p.home + p.draw },
    { key: '12', label: '12', p: p.home + p.away },
    { key: 'X2', label: 'X2', p: p.draw + p.away },
  ].map((o) => ({ ...o, odds: oddsX1000(o.p) }));

  const ou = [
    { key: 'O', label: `OVER ${String(VIRTUAL.ouLine).replace('.', ',')}`, p: p.over },
    { key: 'U', label: `UNDER ${String(VIRTUAL.ouLine).replace('.', ',')}`, p: p.under },
  ].map((o) => ({ ...o, odds: oddsX1000(o.p) }));

  const combo = [];
  for (const k of ['1X', '12', 'X2']) {
    for (const line of ['O', 'U']) {
      const px = joint[k][line];
      combo.push({
        key: `${k}+${line}`,
        label: `${k} & ${line === 'O' ? 'OVER' : 'UNDER'} ${String(VIRTUAL.ouLine).replace('.', ',')}`,
        p: px,
        odds: oddsX1000(px),
      });
    }
  }

  return {
    oneX2: { name: 'ESITO FINALE', selections: oneX2 },
    dc: { name: 'DOPPIA CHANCE', selections: dc },
    ou: { name: `TOTALE GOL ${String(VIRTUAL.ouLine).replace('.', ',')}`, selections: ou },
    combo: { name: 'COMBO (DC + TOTALE)', selections: combo },
  };
}

/** Risultato della partita estratto dalla matrice. */
export function sampleScore(rng, m) {
  const n = m.length;
  let r = rng();
  for (let h = 0; h < n; h++) {
    for (let a = 0; a < n; a++) {
      r -= m[h][a];
      if (r <= 0) return { home: h, away: a };
    }
  }
  return { home: 0, away: 0 };
}

/** Minuti dei gol: e' quello che il client vede accadere durante i 90'. */
export function goalTimeline(rng, score) {
  const goals = [];
  for (let i = 0; i < score.home; i++) goals.push({ team: 'home', minute: 4 + Math.floor(rng() * 84) });
  for (let i = 0; i < score.away; i++) goals.push({ team: 'away', minute: 4 + Math.floor(rng() * 84) });
  return goals.sort((a, b) => a.minute - b.minute);
}

/** Le chiavi vincenti di ogni mercato per un dato punteggio finale. */
export function winnersFor(score) {
  const total = score.home + score.away;
  const over = total > VIRTUAL.ouLine;
  const dcKeys = score.home > score.away ? ['1X', '12'] : score.home === score.away ? ['1X', 'X2'] : ['12', 'X2'];
  return {
    oneX2: score.home > score.away ? '1' : score.home === score.away ? 'X' : '2',
    dc: dcKeys,
    ou: over ? 'O' : 'U',
    combo: dcKeys.map((k) => `${k}+${over ? 'O' : 'U'}`),
  };
}

export function isWinner({ market, selection }, score) {
  const w = winnersFor(score);
  if (market === 'oneX2') return w.oneX2 === selection;
  if (market === 'dc') return w.dc.includes(selection);
  if (market === 'ou') return w.ou === selection;
  if (market === 'combo') return w.combo.includes(selection);
  return false;
}

/** RNG deterministico per round: stesso seed e stesso indice = stessa partita. */
export function roundRng(seed, index) {
  let counter = 0;
  let buf = Buffer.alloc(0);
  return () => {
    if (buf.length < 4) {
      buf = crypto.createHmac('sha256', String(seed)).update(`virtual:${index}:${counter++}`).digest();
    }
    const v = buf.readUInt32BE(0) / 4294967296;
    buf = buf.subarray(4);
    return v;
  };
}

export const sha256 = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');

/**
 * Calendario round-robin (metodo del cerchio): 19 giornate da 10 partite, con
 * casa e trasferta alternate. Ogni round da 2 minuti gioca UN incontro, quindi
 * una giornata intera dura 20 minuti e poi si riparte dalla prima.
 */
function buildSchedule(teams) {
  const n = teams.length;
  const deck = teams.slice();
  const rounds = [];

  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    for (let i = 0; i < n / 2; i++) {
      const a = deck[i];
      const b = deck[n - 1 - i];
      pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    deck.splice(1, 0, deck.pop());
  }
  return rounds;
}

export const SCHEDULE = buildSchedule(TEAMS);
export const SCHEDULE_FLAT = SCHEDULE.flat();
const MATCHDAY_SIZE = TEAMS.length / 2;

/** La partita del round `index` e la giornata a cui appartiene. */
export function pairingFor(index) {
  const i = ((index % SCHEDULE_FLAT.length) + SCHEDULE_FLAT.length) % SCHEDULE_FLAT.length;
  return SCHEDULE_FLAT[i];
}

export function matchdayFor(index) {
  const i = ((index % SCHEDULE_FLAT.length) + SCHEDULE_FLAT.length) % SCHEDULE_FLAT.length;
  return Math.floor(i / MATCHDAY_SIZE) + 1;
}

/** Configurazione pubblica: niente RTP, come per le slot e per Aviator. */
export function virtualPublicConfig() {
  return {
    kind: 'virtual',
    bettingMs: VIRTUAL.bettingMs,
    liveMs: VIRTUAL.liveMs,
    pauseMs: VIRTUAL.pauseMs,
    cycleMs: VIRTUAL.cycleMs,
    ouLine: VIRTUAL.ouLine,
    betOptions: VIRTUAL.betOptions,
    minStakeCents: VIRTUAL.minStakeCents,
    maxStakeCents: VIRTUAL.maxStakeCents,
    maxLiabilityShare: VIRTUAL.maxLiabilityShare,
    maxPayoutPerRoundCents: VIRTUAL.maxPayoutPerRoundCents,
    stakeStepCents: VIRTUAL.stakeStepCents,
    defaultBet: VIRTUAL.defaultBet,
    teams: TEAMS.map((t) => ({ id: t.id, name: t.name, short: t.short, color: t.color, shorts: t.shorts })),
  };
}
