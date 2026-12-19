/**
 * Scarica il mazzo francese "Public domain playing cards" (Wikimedia Commons,
 * CC0 1.0: https://commons.wikimedia.org/wiki/Category:Public_domain_playing_cards)
 * e lo converte in 52 carte WebP + dorso in public/assets/francesi/.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const OUT = path.join('public', 'assets', 'francesi');
const SRC = path.join(os.tmpdir(), 'slot-francesi-src');

const W = 512;
const H = 717;

const SUITS = [
  { code: 'C', name: 'Clubs' },
  { code: 'D', name: 'Diamonds' },
  { code: 'H', name: 'Hearts' },
  { code: 'S', name: 'Spades' },
];

const RANKS = [
  ['A', 'Ace'],
  ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['7', '7'],
  ['8', '8'], ['9', '9'], ['10', '10'],
  ['J', 'Jack'], ['Q', 'Queen'], ['K', 'King'],
];

const fileUrl = (name) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=1024`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ensureFile(name) {
  const file = path.join(SRC, name.replace(/\s+/g, '_'));
  if (fs.existsSync(file) && fs.statSync(file).size > 500) return file;
  fs.mkdirSync(SRC, { recursive: true });
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(fileUrl(name), { headers: { 'User-Agent': 'slot-casino-cards/1.0 (local demo)' } });
    if (res.ok) {
      fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      await sleep(350);
      return file;
    }
    if (res.status !== 429 && res.status < 500) throw new Error(`download ${name}: HTTP ${res.status}`);
    await sleep(1500 * (attempt + 1));
  }
  throw new Error(`download ${name}: troppi tentativi`);
}

async function run() {
  fs.mkdirSync(OUT, { recursive: true });
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" rx="34" ry="34" fill="#fff"/></svg>`,
  );
  let done = 0;
  for (const s of SUITS) {
    for (const [rank, rankName] of RANKS) {
      const name = `${rankName}_of_${s.name}.svg`;
      const file = await ensureFile(name);
      const out = path.join(OUT, `${s.name.toLowerCase()}-${rank}.webp`);
      await sharp(file, { density: 144 })
        .resize(W, H, { fit: 'fill' })
        .composite([{ input: mask, blend: 'dest-in' }])
        .webp({ quality: 90, alphaQuality: 95, effort: 5 })
        .toFile(out);
      done++;
    }
    console.log(`${s.name}: 13 carte`);
  }
  const back = await ensureFile('Card_back_red.svg');
  const backOut = path.join(OUT, 'back.webp');
  await sharp(back, { density: 144 })
    .resize(W, H, { fit: 'fill' })
    .composite([{ input: mask, blend: 'dest-in' }])
    .webp({ quality: 90, alphaQuality: 95, effort: 5 })
    .toFile(backOut);
  console.log(`Fatto: ${done} carte + dorso in ${OUT}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
