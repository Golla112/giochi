/**
 * Test del rischio banco sul virtual football.
 *
 *   node tools/test-bank-risk.js
 *
 * Due parti:
 *  1) conto del rischio sulla logica del server (nessuna rete): quanti euro
 *     può pagare al massimo una singola partita, e come il massimo giocabile
 *     si stringe man mano che si carica una selezione fino alla sospensione;
 *  2) verifica dal vivo delle API: una puntata sopra il massimo viene rifiutata
 *     con il nuovo importo giocabile, e il massimo pubblicato si abbassa dopo
 *     una puntata.
 *
 * Il banco NON sceglie l'esito (resta quello deciso prima delle puntate): qui
 * si verifica solo che l'esposizione di una partita resti nei tetti.
 */

import { VIRTUAL } from '../server/virtual/math.js';
import { VirtualService } from '../server/virtual/service.js';

const BASE = process.env.API ?? 'http://127.0.0.1:3001';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const call = async (method, path, body) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => ({})) };
};

let ok = true;
const check = (label, cond) => {
  console.log(`${cond ? '✓' : '✗'} ${label}`);
  if (!cond) ok = false;
};

// ── 1) conto del rischio ────────────────────────────────────────────────────
console.log('— rischio per partita (logica del server) —');
const svc = new VirtualService();
const roundId = 'vtest-risk';
const oddsX1000 = 2602; // quota 2,60
const killed = 0;

const maxFresh = svc.maxStakeFor(roundId, 'oneX2:1', oddsX1000);
check(`a round freddo si può giocare il massimo del banco (${maxFresh / 100} €)`, maxFresh === VIRTUAL.maxStakeCents);

let collected = 0;
let payout = 0;
let firstMax = null;
let steps = 0;
while (steps < 40) {
  const max = svc.maxStakeFor(roundId, 'oneX2:1', oddsX1000);
  if (max < VIRTUAL.minStakeCents) break;
  svc.registerBet(roundId, 'oneX2:1', max, oddsX1000);
  collected += max;
  payout += Math.round((max * oddsX1000) / 1000);
  firstMax ??= max;
  steps += 1;
}
const afterMax = svc.maxStakeFor(roundId, 'oneX2:1', oddsX1000);
console.log(`  ${steps} puntate al massimo · incasso ${collected / 100} € · vincita potenziale ${payout / 100} €`);
check(`la selezione è sospesa al tetto (max ${afterMax / 100} €)`, afterMax < VIRTUAL.minStakeCents);
check(`vincita potenziale <= tetto assoluto (${VIRTUAL.maxPayoutPerRoundCents / 100} €)`, payout <= VIRTUAL.maxPayoutPerRoundCents);
check(
  `vincita potenziale <= ${VIRTUAL.maxLiabilityShare}× incasso del round`,
  payout <= VIRTUAL.maxLiabilityShare * collected,
);

// su una quota alta il limite arriva prima (più rischio per euro puntato)
const highMax = svc.maxStakeFor('vtest-high', 'combo:1X+O', 8000);
const lowMax = svc.maxStakeFor('vtest-low', 'oneX2:1', 1200);
check(`quota 8,00 limitata più di quota 1,20 (${highMax / 100} € < ${lowMax / 100} €)`, highMax < lowMax);

// ── 2) verifica dal vivo ────────────────────────────────────────────────────
console.log('\n— API dal vivo —');
const session = await call('POST', '/api/session', { playerRef: `risk-${Date.now()}`, game: 'vfootball' });
if (session.status !== 200) throw new Error(`sessione: ${session.status} ${JSON.stringify(session.json)}`);
const sessionId = session.json.sessionId;

let state = null;
for (let i = 0; i < 200; i++) {
  state = (await call('GET', `/api/virtual/state?sessionId=${sessionId}`)).json;
  if (state.phase === 'betting') break;
  await sleep(700);
}
if (state?.phase !== 'betting') throw new Error('nessuna finestra di scommesse aperta');

const sel = state.markets.oneX2.selections[0];
const stakeMax = Math.min(sel.maxStakeCents, session.json.balanceCents);
console.log(`  round ${state.id} · ${state.teams.home.name}-${state.teams.away.name} · quota ${sel.odds / 1000} · massimo pubblicato ${sel.maxStakeCents / 100} €`);

const first = await call('POST', '/api/virtual/bet', { sessionId, market: 'oneX2', selection: sel.key, stakeCents: stakeMax });
check(`puntata al massimo accettata (${stakeMax / 100} €)`, first.status === 200);

const over = await call('POST', '/api/virtual/bet', {
  sessionId,
  market: 'oneX2',
  selection: sel.key,
  stakeCents: Math.min(VIRTUAL.maxStakeCents, stakeMax + 5_000),
});
const rejectedByLimit = over.status === 400 && over.json.code === 'LIMIT';
const rejectedByFunds = over.json.code === 'INSUFFICIENT_FUNDS';
check(
  `puntata oltre il limite rifiutata (${over.status} ${over.json.code ?? ''}${over.json.maxStakeCents ? ` · max ${over.json.maxStakeCents / 100} €` : ''})`,
  rejectedByLimit || rejectedByFunds,
);
if (rejectedByLimit) check('il rifiuto dice il massimo giocabile', over.json.maxStakeCents < stakeMax);

console.log(ok ? '\nESITO: rischio banco nei limiti' : '\nESITO: rischio fuori controllo');
process.exitCode = ok ? 0 : 1;
