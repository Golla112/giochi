/**
 * Carica gli asset dei giochi (public/assets) su Cloudflare R2, o su qualsiasi
 * storage compatibile S3 (Backblaze B2, MinIO, ecc.).
 *
 * Dopo il caricamento imposta ASSET_BASE_URL sul servizio Render
 * (es. https://cdn.bigbet365.example) e rifai il deploy: il gioco e il sito
 * leggeranno immagini/audio/font dalla CDN, non dal processo Node.
 *
 * Uso:
 *   R2_ACCOUNT_ID=xxx \
 *   R2_ACCESS_KEY_ID=xxx \
 *   R2_SECRET_ACCESS_KEY=xxx \
 *   R2_BUCKET=bigbet365-assets \
 *   node tools/upload-assets-cdn.js [--dry-run]
 *
 * Variabili opzionali:
 *   R2_ENDPOINT   endpoint S3 (default https://<account>.r2.cloudflarestorage.com)
 *   ASSET_PREFIX  prefisso chiavi nello storage (default "assets")
 */

import fs from 'node:fs';
import path from 'node:path';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const DRY_RUN = process.argv.includes('--dry-run');
const ROOT = path.join(process.cwd(), 'public', 'assets');

const accountId = process.env.R2_ACCOUNT_ID ?? '';
const bucket = process.env.R2_BUCKET ?? '';
const prefix = (process.env.ASSET_PREFIX ?? 'assets').replace(/^\/+|\/+$/g, '');
const endpoint = process.env.R2_ENDPOINT ?? (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');

if (!DRY_RUN) {
  if (!endpoint || !bucket || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY) {
    console.error('Mancano R2_ACCOUNT_ID (o R2_ENDPOINT), R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.');
    process.exit(1);
  }
}

if (!fs.existsSync(ROOT)) {
  console.error(`Cartella non trovata: ${ROOT}`);
  process.exit(1);
}

const MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

const files = walk(ROOT);
const client = DRY_RUN
  ? null
  : new S3Client({
      region: 'auto',
      endpoint,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
      },
    });

let done = 0;
let failed = 0;
const CONCURRENCY = 8;
let index = 0;

async function uploadOne(file) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const key = `${prefix}/${rel}`;
  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] ?? 'application/octet-stream';
  const body = fs.readFileSync(file);

  if (DRY_RUN) {
    if (done < 5) console.log(`[dry-run] ${key} (${type}, ${body.length} byte)`);
    done += 1;
    return;
  }

  try {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: type,
        CacheControl: 'public, max-age=604800, stale-while-revalidate=86400',
      })
    );
    done += 1;
    if (done % 25 === 0 || done === files.length) console.log(`${done}/${files.length} caricati`);
  } catch (err) {
    failed += 1;
    console.error(`ERRORE ${key}: ${err?.message ?? err}`);
  }
}

async function worker() {
  while (index < files.length) {
    const file = files[index++];
    await uploadOne(file);
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));

if (failed) {
  console.error(`${failed} file non caricati su ${files.length}.`);
  process.exit(1);
}
console.log(`Fatto: ${done} file${DRY_RUN ? ' (dry-run)' : ' caricati'}. Chiavi: ${prefix}/...`);
