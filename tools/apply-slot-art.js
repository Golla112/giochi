/**
 * Copia l'illustrazione dedicata di ogni slot dal catalogo del sito a
 * public/assets/games/<id>/art.jpg e ne prepara la versione da tavolo
 * (art-bg.jpg: 720x1400, sfocata e scurita) usata dal gioco.
 *
 *   node tools/apply-slot-art.js
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'public', 'assets', 'games');
const SRC = path.resolve(ROOT, '..', '..', 'frontend', 'public');

const ART = {
  'shining-crown': '/slots/corona-splendente.jpg',
  'warlords-crystals-of-power': '/slots/gemme-della-corona.jpg',
  'extra-crown': '/slots/corona-extra.jpg',
  'book-of-ra-deluxe': '/slots/libro-di-ra.jpg',
  'christmas-buffalo-blitz-iii': '/slots/olimpo-d-inverno-1000.jpg',
  'gold-blitz-infinite': '/slots/fulmine-d-oro.jpg',
  starburst: '/slots/scintilla-stellare.jpg',
  'pirots-5': '/slots/pappagallo-fortuna.jpg',
  'phoenix-frenzy-triple-win': '/slots/piramide-di-fuoco.jpg',
  'voltage-blitz-christmas': '/slots/tuono-d-oro-xxl.jpg',
  'pierino-tenta-la-fortuna': '/slots/gran-varieta.jpg',
  'cygnus-7': '/slots/supernova-7.jpg',
  "double-mummy-s-jewels-1000": '/slots/ankh-supremo.jpg',
  '4-express-trains-hold-and-win': '/slots/jolly-express.jpg',
  'shining-crown-buy-bonus': '/slots/corona-reale-buy-bonus.jpg',
  'jelly-express': '/slots/lecca-lecca.jpg',
  'royal-secrets': '/slots/regina-d-oro.jpg',
  'golden-winner-bonus-cherries': '/slots/ciliegia-fortunata.jpg',
  'tasty-bonanza-max-scatter': '/slots/torta-di-compleanno.jpg',
  'le-vampire': '/slots/maschera-d-oro.jpg',
  'sweet-bonanza-xmas-2500': '/slots/zucchero-filato.jpg',
  'pharaoh-gold': '/slots/oro-del-faraone.jpg',
  'pharaoh-deluxe': '/slots/faraone-deluxe.jpg',
  'pierino-crazy-wild': '/slots/frutti-caldi-deluxe.jpg',
  'zeus-divine-fur': '/slots/furia-di-zeus.jpg',
  'thunder-coins-xxl-multicoin': '/slots/monete-del-tuono.jpg',
  'd10s-maradona': '/slots/fortuna-divina-d-oro.jpg',
  '4-supershiny-diamonds-hold-and-win': '/slots/corona-d-oro-1000.jpg',
  'gates-of-olympus': '/slots/porte-dell-olimpo.jpg',
  'book-of-dead': '/slots/tesoro-del-nilo.jpg',
  'sweet-bonanza': '/slots/dolce-vita.jpg',
  'big-bass-bonanza': '/slots/il-pescatore-fortunato.jpg',
  reactoonz: '/slots/stazione-zero.jpg',
  'moon-princess': '/slots/tempesta-di-monete.jpg',
};

let count = 0;
for (const [id, rel] of Object.entries(ART)) {
  const src = path.join(SRC, rel);
  const dir = path.join(OUT, id);
  if (!fs.existsSync(src) || !fs.existsSync(dir)) continue;
  fs.copyFileSync(src, path.join(dir, 'art.jpg'));
  await sharp(src)
    .resize(720, 1400, { fit: 'cover', position: 'centre' })
    .blur(9)
    .modulate({ brightness: 0.62, saturation: 1.08 })
    .jpeg({ quality: 86 })
    .toFile(path.join(dir, 'art-bg.jpg'));
  count++;
}
console.log(`Arte applicata a ${count} slot.`);
