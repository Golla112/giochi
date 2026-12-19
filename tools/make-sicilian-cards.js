/**
 * Ricava le 40 texture delle carte siciliane dai fogli scansionati su Wikimedia
 * Commons ("Carte da gioco siciliane" di Matsoftware, CC BY-SA 3.0).
 *
 * Ogni foglio contiene 10 carte disposte su una griglia regolare:
 *   riga 1: 1 2 3 4   riga 2: 5 6 7 F   riga 3: C R
 * Il copione ritaglia ogni cella della griglia, la ridimensiona e aggiunge gli
 * angoli arrotondati trasparenti; salva 40 file WebP in public/assets/siciliane/.
 *
 * Dorso: foto del retro di un mazzo siciliano Modiano (triskelion a doppia testa,
 * "Wonderful Things" di Thomas L. McDonald, thomaslmcdonald.wordpress.com,
 * 29/11/2010), salvata come public/assets/siciliane/back.webp.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const SHEETS = [
  { suit: 'D', name: 'denari', url: 'https://upload.wikimedia.org/wikipedia/commons/b/ba/Carte_da_gioco_siciliane_-_denari.jpg' },
  { suit: 'C', name: 'coppe', url: 'https://upload.wikimedia.org/wikipedia/commons/8/8d/Carte_da_gioco_siciliane_-_coppe.jpg' },
  { suit: 'S', name: 'spade', url: 'https://upload.wikimedia.org/wikipedia/commons/a/ad/Carte_da_gioco_siciliane_-_spade.jpg' },
  { suit: 'B', name: 'bastoni', url: 'https://upload.wikimedia.org/wikipedia/commons/e/e6/Carte_da_gioco_siciliane_-_bastoni.jpg' },
];
// disposizione sui fogli: prima riga 1-4, seconda 5-6-7-F, terza C e R nelle colonne 2 e 3
const CARDS = [
  { rank: '1', col: 0, row: 0 }, { rank: '2', col: 1, row: 0 }, { rank: '3', col: 2, row: 0 }, { rank: '4', col: 3, row: 0 },
  { rank: '5', col: 0, row: 1 }, { rank: '6', col: 1, row: 1 }, { rank: '7', col: 2, row: 1 }, { rank: 'F', col: 3, row: 1 },
  { rank: 'C', col: 1, row: 2 }, { rank: 'R', col: 2, row: 2 },
];

const OUT = path.join('public', 'assets', 'siciliane');
const SRC = path.join(os.tmpdir(), 'slot-siciliane-src');
const COLS = 4;
const NROWS = 3;
const CARD_W = 352; // area utile della carta (rapporto 50:83,5 come le siciliane vere)
const CARD_H = 588;
const OUT_W = 360;
const OUT_H = 600;

const BACK_W = 600;
const BACK_H = 980;
const BACK_URL = 'https://thomaslmcdonald.wordpress.com/wp-content/uploads/2010/11/d667e-modianoback.jpg';

async function ensureFile(url, name) {
  const file = path.join(SRC, name);
  if (fs.existsSync(file) && fs.statSync(file).size > 50000) return file;
  fs.mkdirSync(SRC, { recursive: true });
  const res = await fetch(url, { headers: { 'User-Agent': 'slot-casino-cards/1.0' } });
  if (!res.ok) throw new Error(`download ${name}: HTTP ${res.status}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

async function ensureSheet(sheet) {
  return ensureFile(sheet.url, `${sheet.name}.jpg`);
}

async function makeBack() {
  const file = await ensureFile(BACK_URL, 'back.jpg');
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${BACK_W}" height="${BACK_H}"><rect width="${BACK_W}" height="${BACK_H}" rx="36" ry="36" fill="#fff"/></svg>`,
  );
  const out = path.join(OUT, 'back.webp');
  await sharp(file)
    .resize(BACK_W, BACK_H, { fit: 'cover' })
    .composite([{ input: mask, blend: 'dest-in' }])
    .webp({ quality: 90, alphaQuality: 95, effort: 5 })
    .toFile(out);
  console.log(`dorso: ${BACK_W}x${BACK_H} -> ${out}`);
}

async function run() {
  fs.mkdirSync(OUT, { recursive: true });
  let done = 0;
  for (const sheet of SHEETS) {
    const file = await ensureSheet(sheet);
    const meta = await sharp(file).metadata();
    const W = meta.width;
    const H = meta.height;
    console.log(`${sheet.name}: ${W}x${H}`);
    for (const card of CARDS) {
      // cella della griglia, con un piccolo margine per non tagliare il bordo
      const x0 = Math.round((card.col * W) / COLS) + 2;
      const x1 = Math.round(((card.col + 1) * W) / COLS) - 2;
      const y0 = Math.round((card.row * H) / NROWS) + 2;
      const y1 = Math.round(((card.row + 1) * H) / NROWS) - 2;
      const left = Math.max(0, x0);
      const top = Math.max(0, y0);
      const width = Math.min(W, x1) - left;
      const height = Math.min(H, y1) - top;
      const mask = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${OUT_W}" height="${OUT_H}"><rect width="${OUT_W}" height="${OUT_H}" rx="30" ry="30" fill="#fff"/></svg>`,
      );
      const out = path.join(OUT, `${sheet.name}-${card.rank}.webp`);
      await sharp(file)
        .extract({ left, top, width, height })
        .resize(CARD_W, CARD_H, { fit: 'fill' })
        .extend({ top: 6, bottom: 6, left: 4, right: 4, background: { r: 252, g: 250, b: 244, alpha: 1 } })
        .composite([{ input: mask, blend: 'dest-in' }])
        .webp({ quality: 88, alphaQuality: 90, effort: 5 })
        .toFile(out);
      done++;
    }
    console.log(`  ${sheet.name}: 10 carte`);
  }
  await makeBack();
  console.log(`Fatto: ${done} carte in ${OUT}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
