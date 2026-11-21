/**
 * Risoluzione di un giro: l'unico punto in cui "succede" la partita.
 *
 * Usato sia dal server HTTP sia dal simulatore da milioni di spin, cosi' i
 * numeri che dichiariamo sono letteralmente prodotti dallo stesso codice che
 * gira in produzione.
 */

export const BET_OPTIONS = [20, 40, 100, 200, 500, 1000];
export const MIN_BET = BET_OPTIONS[0];
export const MAX_BET = BET_OPTIONS[BET_OPTIONS.length - 1];
export const DEFAULT_BET = 200;

export function isValidBet(betCents) {
  return BET_OPTIONS.includes(betCents);
}

/**
 * @param {object} p
 * @param {object} p.game     gioco (server/games) con le sue funzioni
 * @param {object} p.bonus    stato bonus corrente (dal DB)
 * @param {number} p.betCents puntata totale in centesimi
 * @param {() => number} p.rand32 sorgente uniforme uint32 (provably fair o simulatore)
 */
export function resolveSpin({ game, bonus, betCents, rand32, collect = true }) {
  const state = bonus ?? game.emptyBonus();
  const isFreeSpin = state.active && state.spinsRemaining > 0;
  const multiplier = isFreeSpin ? state.multiplier : 1;

  const { stops, grid, evaluation } = game.spinReels(rand32, collect);

  const lineBet = betCents / game.LINE_COUNT;
  const lineWinCents = Math.round(evaluation.lineWin * lineBet * multiplier);
  const scatterWinCents = Math.round(evaluation.scatterPay * betCents);
  const winCents = lineWinCents + scatterWinCents;

  const award = game.freeSpinsAward(evaluation.scatterCount);

  let nextBonus = state;
  if (isFreeSpin) nextBonus = game.consumeFreeSpin(nextBonus);
  if (award) {
    nextBonus = isFreeSpin ? game.applyRetrigger(nextBonus) : game.applyAward(nextBonus, award);
  }
  if (isFreeSpin) nextBonus = { ...nextBonus, winTotal: nextBonus.winTotal + winCents };

  return {
    betCents,
    isFreeSpin,
    multiplier,
    stops,
    grid,
    evaluation,
    lineWinCents,
    scatterWinCents,
    winCents,
    scatterCount: evaluation.scatterCount,
    awarded: award,
    bonusBefore: state,
    bonus: nextBonus,
    teaser: collect ? game.computeTeaser(grid, evaluation.scatterCount) : null,
  };
}
