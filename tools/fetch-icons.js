/**
 * Scarica le icone dei simboli da game-icons.net (repository GitHub
 * `game-icons/icons`, licenza CC BY 3.0) e le salva in
 * tools/assets/thirdparty/game-icons/ come <chiave>.svg + manifest.json.
 *
 *   node tools/fetch-icons.js
 *
 * Se un file esiste gia' non viene riscaricato (togliere --force per forzare).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'assets', 'thirdparty', 'game-icons');
const BASE = 'https://raw.githubusercontent.com/game-icons/icons/master';
const LICENSE = 'CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/)';

/** chiave simbolo -> file nel repository game-icons/icons */
export const ICON_MAP = {
  gem: 'lorc/emerald',
  crown: 'lorc/crown',
  flame: 'carl-olsen/flame',
  leaf: 'delapouite/monstera-leaf',
  bolt: 'lorc/lightning-arc',
  wave: 'lorc/wave-crest',
  moon: 'lorc/moon',
  sword: 'lorc/broadsword',
  bell: 'lorc/ringing-bell',
  anchor: 'lorc/anchor',
  star: 'delapouite/round-star',
  eye: 'delapouite/eye-of-horus',
  pyramid: 'delapouite/great-pyramid',
  chalice: 'lorc/jeweled-chalice',
  skull: 'lorc/skull-crossed-bones',
  cherry: 'delapouite/cherry',
  grapes: 'lorc/grapes',
  coin: 'lorc/crown-coin',
  planet: 'lorc/ringed-planet',
  hammer: 'delapouite/thor-hammer',
  snake: 'lorc/snake',
  mask: 'delapouite/ceremonial-mask',
  dice: 'delapouite/dice-six-faces-five',
  sun: 'lorc/sun',
  lemon: 'delapouite/lemon',
  watermelon: 'delapouite/watermelon',
  ship: 'delapouite/sailboat',
  scepter: 'delapouite/winged-scepter',
  ring: 'delapouite/diamond-ring',
  clover: 'lorc/clover',
  horseshoe: 'delapouite/horseshoe',
  shield: 'lorc/bordered-shield',
  stormcloud: 'lorc/lightning-storm',
  helmet: 'delapouite/centurion-helmet',
  trident: null, // resta l'icona interna: piu' leggibile del tridente di terze parti
  lyre: 'lorc/lyre',
  scarab: 'lorc/gold-scarab',
  ankh: 'lorc/ankh',
  cobra: 'delapouite/cobra',
  feather: 'lorc/feather',
  urn: 'delapouite/amphora',
  apple: 'lorc/shiny-apple',
  plum: 'delapouite/plum',
  orange: 'delapouite/orange',
  strawberry: 'delapouite/strawberry',
  banana: 'delapouite/banana',
  seven: 'badges/number-7',
  compass: 'lorc/compass',
  cannon: 'delapouite/pirate-cannon',
  parrot: 'lorc/parrot-head',
  lantern: 'lorc/lantern',
  rocket: 'lorc/rocket',
  ufo: 'delapouite/ufo',
  satellite: 'lorc/satellite',
  comet: 'lorc/evil-comet',
  fish: 'delapouite/tropical-fish',
  shell: 'lorc/spiral-shell',
  starfish: 'delapouite/sea-star',
  octopus: 'lorc/octopus',
  candy: 'lorc/wrapped-sweet',
  lollipop: 'delapouite/spiral-lollipop',
  cupcake: 'delapouite/cupcake',
  donut: 'delapouite/donut',
  icecream: 'delapouite/ice-cream-cone',
  tiger: 'delapouite/tiger-head',
  monkey: 'lorc/monkey',
  frog: 'lorc/frog',
  flower: 'delapouite/flower-emblem',
  paw: 'lorc/paw-print',
  rune: 'lorc/rune-stone',
  axe: 'lorc/battle-axe',
  raven: 'lorc/raven',
  snowflake: 'lorc/snowflake-1',
  tophat: 'lorc/top-hat',
  cane: 'delapouite/candy-canes',
  rose: 'lorc/rose',
  guitar: 'lorc/guitar',
  bowtie: 'delapouite/bow-tie',
  ticket: 'delapouite/ticket',
};

const force = process.argv.includes('--force');
fs.mkdirSync(DIR, { recursive: true });

const manifest = {};
const failed = [];
for (const [key, ref] of Object.entries(ICON_MAP)) {
  if (!ref) continue;
  const file = path.join(DIR, `${key}.svg`);
  const [author, name] = ref.split('/');
  manifest[key] = {
    author,
    icon: name,
    source: `https://game-icons.net/1x1/${author}/${name}.html`,
    license: LICENSE,
  };
  if (!force && fs.existsSync(file) && fs.statSync(file).size > 100) continue;
  try {
    const res = await fetch(`${BASE}/${ref}.svg`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const svg = await res.text();
    if (!svg.includes('<svg')) throw new Error('risposta non SVG');
    fs.writeFileSync(file, svg);
  } catch (err) {
    failed.push(`${key} (${ref}): ${err.message}`);
  }
}
fs.writeFileSync(path.join(DIR, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

const authors = [...new Set(Object.values(manifest).map((m) => m.author))].sort();
fs.writeFileSync(path.join(DIR, 'CREDITS.md'), [
  '# Icone dei simboli',
  '',
  'Le icone in questa cartella vengono da game-icons.net e sono distribuite con',
  `licenza ${LICENSE}.`,
  `Autori: ${authors.join(', ')}.`,
  '',
  'Ogni file `<chiave>.svg` corrisponde al simbolo del gioco indicato dalla chiave;',
  'la provenienza esatta e\' in manifest.json.',
  '',
].join('\n'));

console.log(`icone: ${Object.keys(manifest).length} in mappa, ${failed.length} errori`);
if (failed.length) {
  console.error(failed.join('\n'));
  process.exitCode = 1;
}
