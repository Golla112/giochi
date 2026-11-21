/**
 * Verifica indipendente di un giro (provably fair).
 *
 *   node tools/verify.js --game frutti --seed <serverSeed> --client <clientSeed> --nonce 12
 *   node tools/verify.js --seed <...> --client <...> --from 0 --count 5
 *
 * Ricostruisce gli stop dei rulli e la griglia esattamente come il server:
 * HMAC-SHA256(seed, `client:nonce:counter`) -> 5 estrazioni pesate.
 */

import { getGame } from '../server/games/index.js';
import { createRng } from '../server/game/rng.js';

const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return def;
  return args[i + 1] ?? def;
};

const seed = arg('seed');
const client = arg('client');
if (!seed || !client) {
  console.error('Uso: node tools/verify.js [--game nilo] --seed <serverSeed> --client <clientSeed> [--nonce N | --from N --count N]');
  process.exit(1);
}

const game = getGame(String(arg('game', 'nilo')));
const from = Number(arg('nonce', arg('from', 0)));
const count = Number(arg('count', 1));

const pad = (s, n) => String(s).padEnd(n);

console.log(`${game.name} (${game.id})`);

for (let nonce = from; nonce < from + count; nonce++) {
  const rand32 = createRng(seed, client, nonce);
  const { stops, grid } = game.spinReels(rand32, false);

  console.log(`\nnonce ${nonce}  stop [${stops.join(', ')}]`);
  for (let row = 0; row < 3; row++) {
    console.log('  ' + grid.map((col) => pad(game.SYMBOL_ORDER[col[row]], 10)).join(''));
  }
}
