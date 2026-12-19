/**
 * Roulette europea (un solo zero, 37 caselle) — regole da tavolo.
 *
 * Puntate e vincite (comprensive della puntata restituita):
 *   pieno 35:1 · cavallo 17:1 · terzina 11:1 · carré 8:1 · sestina 5:1
 *   colonna 2:1 · dozzina 2:1 · rosso/nero, pari/dispari, manque/passe 1:1
 *
 * Il client manda tipo e chiave; il server ricalcola i numeri coperti e
 * controlla che cavallo, terzina, carré e sestina siano numeri vicini sul
 * panno, quindi non può essere ingannato su quali numeri paga una puntata.
 *
 * La Partage: se esce lo 0, le puntate semplici (rosso/nero, pari/dispari,
 * 1-18 / 19-36) rimborsano metà della puntata.
 */

export const WHEEL = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33,
  1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colorOf = (n) => (n === 0 ? 'green' : REDS.has(n) ? 'red' : 'black');

const asNumber = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 36 ? n : null;
};

const parseList = (key) => {
  const parts = String(key ?? '').split('-');
  if (parts.length < 2 || parts.length > 6) return null;
  const nums = [];
  for (const p of parts) {
    const n = asNumber(p);
    if (n === null || nums.includes(n)) return null;
    nums.push(n);
  }
  return nums.sort((a, b) => a - b);
};

const RANGE = Array.from({ length: 36 }, (_, i) => i + 1);

/* ── geometria del panno (righe 1-2-3, 4-5-6, … 34-35-36) ───────────────── */

const rowOf = (n) => Math.floor((n - 1) / 3); // 0..11
const colOf = (n) => (n - 1) % 3; // 0..2

/** Cavallo: due numeri adiacenti in orizzontale o in verticale (0 vale con 1, 2, 3). */
const validSplit = ([a, b]) => {
  if (a === 0) return b >= 1 && b <= 3;
  const sameRow = rowOf(a) === rowOf(b) && Math.abs(colOf(a) - colOf(b)) === 1;
  const sameCol = colOf(a) === colOf(b) && Math.abs(rowOf(a) - rowOf(b)) === 1;
  return sameRow || sameCol;
};

/** Terzina: una riga intera (1-2-3, 4-5-6, …) oppure le due terzine dello zero. */
const validStreet = (nums) => {
  if (nums[0] === 0) {
    return (nums[1] === 1 && nums[2] === 2) || (nums[1] === 2 && nums[2] === 3);
  }
  const k = Math.floor((nums[0] - 1) / 3);
  return nums[0] === k * 3 + 1 && nums[1] === k * 3 + 2 && nums[2] === k * 3 + 3;
};

/** Carré: quattro numeri in un blocco 2×2 (angolo tra due righe e due colonne). */
const validCorner = (nums) => {
  const a = nums[0];
  if (a === 0) return false;
  if (colOf(a) > 1 || rowOf(a) > 10) return false;
  const want = [a, a + 1, a + 3, a + 4];
  return nums.every((n, i) => n === want[i]);
};

/** Sestina: due terzine adiacenti (1-6, 4-9, 7-12, … 31-36). */
const validLine = (nums) => {
  const r = rowOf(nums[0]);
  if (colOf(nums[0]) !== 0 || r > 10) return false;
  const want = Array.from({ length: 6 }, (_, i) => r * 3 + 1 + i);
  return nums.every((n, i) => n === want[i]);
};

const GEOMETRY = { split: validSplit, street: validStreet, corner: validCorner, line: validLine };

/** Puntate semplici che rimborsano metà con lo zero (La Partage). */
const EVEN_TYPES = new Set(['red', 'black', 'odd', 'even', 'low', 'high']);

/**
 * Traduce una puntata nel suo insieme di numeri e nel moltiplicatore di vincita.
 * Restituisce null se tipo o chiave non sono validi.
 */
export function resolveBet(type, key) {
  const t = String(type ?? '');
  const k = String(key ?? '');

  if (t === 'straight') {
    const n = asNumber(k);
    return n === null ? null : { type: t, key: String(n), numbers: [n], odds: 35 };
  }

  const size = { split: 2, street: 3, corner: 4, line: 6 }[t];
  if (size) {
    const nums = parseList(k);
    if (!nums || nums.length !== size || !GEOMETRY[t](nums)) return null;
    const odds = { split: 17, street: 11, corner: 8, line: 5 }[t];
    return { type: t, key: nums.join('-'), numbers: nums, odds };
  }

  if (t === 'column') {
    const c = asNumber(k);
    if (![1, 2, 3].includes(c)) return null;
    return { type: t, key: String(c), numbers: RANGE.filter((n) => (n - 1) % 3 === c - 1), odds: 2 };
  }

  if (t === 'dozen') {
    const d = asNumber(k);
    if (![1, 2, 3].includes(d)) return null;
    const from = (d - 1) * 12 + 1;
    return { type: t, key: String(d), numbers: RANGE.slice(from - 1, from + 11), odds: 2 };
  }

  const even = {
    red: RANGE.filter((n) => REDS.has(n)),
    black: RANGE.filter((n) => !REDS.has(n)),
    odd: RANGE.filter((n) => n % 2 === 1),
    even: RANGE.filter((n) => n % 2 === 0),
    low: RANGE.slice(0, 18),
    high: RANGE.slice(18, 36),
  };
  if (even[t]) return { type: t, key: '', numbers: even[t], odds: 1 };

  return null;
}

export function spinRoulette({ rand32, bets }) {
  const pocket = WHEEL[Math.floor((rand32() / 4294967296) * WHEEL.length)];
  const color = colorOf(pocket);

  const settled = bets.map((b) => {
    const res = resolveBet(b.type, b.key);
    const win = res.numbers.includes(pocket);
    let winCents = 0;
    let result = 'lose';
    if (win) {
      winCents = b.stakeCents * (res.odds + 1);
      result = 'win';
    } else if (pocket === 0 && EVEN_TYPES.has(res.type)) {
      // La Partage: con lo zero metà della puntata semplice torna indietro
      winCents = Math.floor(b.stakeCents / 2);
      result = 'partage';
    }
    return {
      type: res.type,
      key: res.key,
      numbers: res.numbers,
      odds: res.odds,
      stakeCents: b.stakeCents,
      win: result === 'win' ? res.odds + 1 : result === 'partage' ? 0.5 : 0,
      winCents,
      result,
    };
  });

  return {
    game: 'roulette',
    phase: 'settled',
    pocket,
    color,
    bets: settled,
    totalStakeCents: settled.reduce((s, b) => s + b.stakeCents, 0),
    totalWinCents: settled.reduce((s, b) => s + b.winCents, 0),
  };
}
