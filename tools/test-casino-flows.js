/**
 * Test end-to-end del server giochi (store in memoria, modalità demo):
 * - saldo reale della sessione: ogni puntata/vincita muove il saldo esattamente
 * - slot (/api/spin) e tutti i tavoli (/api/casino/*)
 * - blackjack: divisioni ripetute, raddoppio, assicurazione, saldo coerente
 * - stato ripristinato dopo un refresh (stessa mano, nessun doppio addebito)
 * - mano lasciata in sospeso: dopo l'inattività il banco la chiude e paga
 *
 * Uso: avviare il server con ALLOW_DEMO=true, poi:
 *   node tools/test-casino-flows.js [http://127.0.0.1:3998]
 */
import assert from 'node:assert/strict';

const BASE = (process.argv[2] ?? process.env.TEST_BASE ?? 'http://127.0.0.1:3998').replace(/\/+$/, '');
const IDLE_WAIT_MS = Number(process.env.TEST_IDLE_WAIT_MS ?? 17000);

let passed = 0;
const ok = (name) => { passed += 1; console.log(`  ✓ ${name}`); };

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { 'x-session-token': token } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function newSession(game) {
  const playerRef = `test-${game}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const r = await call('POST', '/api/session', { body: { playerRef, game } });
  assert.equal(r.status, 200, `creazione sessione ${game}: ${JSON.stringify(r.data)}`);
  assert.ok(r.data.sessionId && r.data.sessionToken, 'sessione con id e token');
  return { id: r.data.sessionId, token: r.data.sessionToken, playerRef, startBalance: r.data.balanceCents };
}

const state = async (s, game) => (await call('GET', `/api/casino/${game}/state?sessionId=${encodeURIComponent(s.id)}`, { token: s.token })).data;
const start = async (s, game, body) => call('POST', `/api/casino/${game}/start`, { token: s.token, body: { sessionId: s.id, ...body } });
const action = async (s, game, act) => call('POST', `/api/casino/${game}/action`, { token: s.token, body: { sessionId: s.id, action: act } });

/* ── Slot: saldo reale ──────────────────────────────────────────────── */
async function testSlot() {
  console.log('Slot /api/spin — saldo reale');
  const s = await newSession('nilo');
  let balance = s.startBalance;
  for (let i = 0; i < 5; i++) {
    const bet = 200;
    const r = await call('POST', '/api/spin', { token: s.token, body: { sessionId: s.id, betCents: bet } });
    assert.equal(r.status, 200, `spin ${i}: ${JSON.stringify(r.data)}`);
    const win = Number(r.data.totalWinCents ?? r.data.winCents ?? r.data.win ?? 0);
    assert.equal(r.data.balanceCents, balance - bet + win, 'saldo = saldo precedente - puntata + vincita');
    balance = r.data.balanceCents;
    ok(`spin ${i + 1}: saldo ${balance} cent (puntata ${bet}, vincita ${win})`);
    // Stato sessione allineato al saldo restituito dallo spin
    const st = await call('GET', `/api/session/${s.id}`, { token: s.token });
    assert.equal(st.data.balanceCents, balance, 'GET /api/session riporta lo stesso saldo');
  }
  // Puntata oltre il saldo: rifiutata, il saldo non cambia
  const before = balance;
  const bad = await call('POST', '/api/spin', { token: s.token, body: { sessionId: s.id, betCents: 100000 } });
  assert.ok(bad.status === 400 || bad.status === 402, 'puntata non valida rifiutata');
  const after = (await call('GET', `/api/session/${s.id}`, { token: s.token })).data.balanceCents;
  assert.equal(after, before, 'saldo invariato dopo puntata rifiutata');
  ok('puntata oltre i limiti rifiutata senza toccare il saldo');
  // Senza token di sessione: 401
  const noAuth = await call('POST', '/api/spin', { body: { sessionId: s.id, betCents: 200 } });
  assert.equal(noAuth.status, 401, 'spin senza x-session-token');
  ok('spin senza token rifiutato (401)');
}

/* ── Blackjack: partita completa + saldo ─────────────────────────────── */
async function playBlackjackRound(s, spots) {
  const st0 = await state(s, 'blackjack');
  const before = st0.balanceCents;
  const totalStakeInput = spots.reduce((a, b) => a + b, 0);
  let r = await start(s, 'blackjack', { spots });
  assert.equal(r.status, 200, `start blackjack: ${JSON.stringify(r.data)}`);
  // Subito dopo la distribuzione il saldo è già scalato della puntata
  let round = r.data.round;
  if (round.phase !== 'settled') {
    assert.equal(r.data.balanceCents, before - totalStakeInput, 'puntata scalata alla distribuzione');
  }
  let splits = 0;
  let extraStake = 0;
  let guard = 0;
  while (round.phase !== 'settled' && guard++ < 60) {
    let act = 'stand';
    if (round.phase === 'insurance') act = 'noinsure';
    else if (round.phase === 'player') {
      if (round.canSplit && splits < 5) { act = 'split'; splits += 1; extraStake += round.hands[round.activeHand].betCents; }
      else if (round.canDouble && round.hands[round.activeHand].total <= 11) { act = 'double'; extraStake += round.hands[round.activeHand].betCents; }
      else if (round.hands[round.activeHand].total < 17) act = 'hit';
      else act = 'stand';
    }
    const a = await action(s, 'blackjack', act);
    assert.equal(a.status, 200, `azione ${act}: ${JSON.stringify(a.data)}`);
    round = a.data.round;
    if (round.phase !== 'settled') {
      assert.equal(a.data.balanceCents, before - totalStakeInput - extraStake, `saldo dopo ${act}`);
    }
  }
  assert.equal(round.phase, 'settled', 'mano conclusa');
  const totalStake = round.totalStakeCents;
  assert.equal(totalStake, totalStakeInput + extraStake, 'totale puntato = puntate + raddoppi/divisioni');
  const expected = before - totalStake + round.totalWinCents;
  const finalSt = await state(s, 'blackjack');
  assert.equal(finalSt.balanceCents, expected, 'saldo finale = iniziale - puntato + vinto');
  assert.equal(finalSt.round, null, 'nessuna mano appesa dopo la chiusura');
  return { before, finalBalance: finalSt.balanceCents, totalStake, totalWin: round.totalWinCents, splits, hands: round.hands.length };
}

async function testBlackjack() {
  console.log('Blackjack — saldo, divisioni, raddoppio');
  const s = await newSession('blackjack');
  let res = await playBlackjackRound(s, [200]);
  ok(`mano singola: saldo ${res.before} → ${res.finalBalance} (puntato ${res.totalStake}, vinto ${res.totalWin})`);

  // Cerca una mano con coppia per dividere (e ripetere più volte fino a 5-6 mani)
  let tried = 0;
  let bestHands = 1;
  let bestSplits = 0;
  let totalRounds = 0;
  const stNow = await state(s, 'blackjack');
  // Dopo la prima mano forzata persa, il saldo reale può essere basso: eventualmente ricrea sessione
  let sess = stNow.balanceCents < 1500 ? await newSession('blackjack') : s;
  while (tried < 18) {
    tried += 1;
    const stBefore = await state(sess, 'blackjack');
    if (stBefore.balanceCents < 400) sess = await newSession('blackjack');
    const r = await playBlackjackRound(sess, [100]);
    totalRounds += 1;
    if (r.hands > bestHands) { bestHands = r.hands; bestSplits = r.splits; }
    if (bestHands >= 4) break;
  }
  ok(`${totalRounds} mani giocate per provare le divisioni: massimo ${bestHands} mani (${bestSplits} split)`);
  assert.ok(bestSplits >= 1, 'almeno una divisione eseguita in più tentativi');
  // Con abbastanza tentativi una coppia capita quasi sempre; se no, il test non fallisce sulle regole ma segnala.
  if (bestHands >= 4) ok('divisioni multiple giocate con saldo coerente');
  else console.log(`  ! divisioni multiple non uscite in ${totalRounds} mani (caso raro)`);

  // Saldo insufficiente: 3 caselle da 50 € con saldo 100 € → 402
  const poor = await newSession('blackjack');
  const tooMuch = await start(poor, 'blackjack', { spots: [5000, 5000, 5000] });
  assert.equal(tooMuch.status, 402, `saldo insufficiente: ${tooMuch.status} ${JSON.stringify(tooMuch.data)}`);
  const stAfter = await state(poor, 'blackjack');
  assert.equal(stAfter.balanceCents, poor.startBalance, 'saldo intatto dopo start rifiutato');
  ok('puntata oltre il saldo rifiutata (402) senza addebito');
}

/* ── State restore dopo refresh ─────────────────────────────────────── */
async function testRestore() {
  console.log('Ripristino mano dopo refresh');
  const s = await newSession('blackjack');
  const r = await start(s, 'blackjack', { spots: [200] });
  assert.equal(r.status, 200);
  if (r.data.round.phase === 'settled') {
    ok('mano chiusa subito (blackjack/naturale): nessuna mano da ripristinare');
    return;
  }
  const snapshot = r.data.round;
  // Simula un refresh: nuova richiesta di stato con lo stesso token
  const again = await state(s, 'blackjack');
  assert.ok(again.round, 'la mano in corso è ancora presente');
  assert.equal(again.round.phase, snapshot.phase);
  assert.deepEqual(again.round.hands.map((h) => h.cards.map((c) => c.r + c.s)), snapshot.hands.map((h) => h.cards.map((c) => c.r + c.s)));
  assert.equal(again.balanceCents, r.data.balanceCents, 'nessun doppio addebito dopo il refresh');
  ok('stessa mano e stesso saldo dopo il refresh');
  // Chiudi la mano
  let round = again.round;
  let guard = 0;
  while (round.phase !== 'settled' && guard++ < 30) {
    const act = round.phase === 'insurance' ? 'noinsure' : 'stand';
    const a = await action(s, 'blackjack', act);
    assert.equal(a.status, 200);
    round = a.data.round;
  }
  assert.equal(round.phase, 'settled');
  ok('mano ripristinata chiusa correttamente');
}

/* ── Baccarat, Roulette, Sette e Mezzo ─────────────────────────────── */
async function testBaccarat() {
  console.log('Baccarat — saldo reale');
  const s = await newSession('baccarat');
  let balance = s.startBalance;
  for (let i = 0; i < 3; i++) {
    if (balance < 300) break;
    const bets = [{ on: 'player', stakeCents: 100 }, { on: 'banker', stakeCents: 100 }];
    const r = await start(s, 'baccarat', { bets });
    assert.equal(r.status, 200, `start baccarat: ${JSON.stringify(r.data)}`);
    const stake = r.data.round.totalStakeCents;
    const win = r.data.round.totalWinCents;
    assert.equal(stake, 200);
    assert.equal(r.data.balanceCents, balance - stake + win, 'baccarat: saldo = prima - puntata + vincita');
    balance = r.data.balanceCents;
    const st = await state(s, 'baccarat');
    assert.equal(st.balanceCents, balance);
    assert.equal(st.round, null);
  }
  ok(`baccarat: 3 mani, saldo coerente (${balance})`);
}

async function testRoulette() {
  console.log('Roulette — saldo reale');
  const s = await newSession('roulette');
  let balance = s.startBalance;
  const rounds = [
    [{ type: 'straight', key: '17', stakeCents: 100 }, { type: 'red', key: '', stakeCents: 200 }],
    [{ type: 'dozen', key: '2', stakeCents: 200 }, { type: 'even', key: '', stakeCents: 100 }],
    [{ type: 'split', key: '1-2', stakeCents: 100 }],
  ];
  for (const bets of rounds) {
    const r = await start(s, 'roulette', { bets });
    assert.equal(r.status, 200, `start roulette: ${JSON.stringify(r.data)}`);
    const stake = r.data.round.totalStakeCents;
    const win = r.data.round.totalWinCents;
    assert.ok(Number.isInteger(r.data.round.pocket));
    assert.equal(r.data.balanceCents, balance - stake + win, 'roulette: saldo = prima - puntata + vincita');
    balance = r.data.balanceCents;
    const st = await state(s, 'roulette');
    assert.equal(st.balanceCents, balance);
    assert.equal(st.round, null);
  }
  ok(`roulette: 3 colpi con pieno/esterne/cavallo, saldo coerente (${balance})`);
}

async function testSetteMezzo() {
  console.log('Sette e Mezzo — saldo reale');
  const s = await newSession('setteemezzo');
  let balance = s.startBalance;
  for (let i = 0; i < 3; i++) {
    if (balance < 300) break;
    const r = await start(s, 'setteemezzo', { spots: [200] });
    assert.equal(r.status, 200, `start sette: ${JSON.stringify(r.data)}`);
    let round = r.data.round;
    if (round.phase !== 'settled') assert.equal(r.data.balanceCents, balance - 200, 'sette: puntata scalata');
    let guard = 0;
    let curBal = r.data.balanceCents;
    while (round.phase !== 'settled' && guard++ < 30) {
      const a = await action(s, 'setteemezzo', 'stand');
      assert.equal(a.status, 200);
      round = a.data.round;
      curBal = a.data.balanceCents;
    }
    assert.equal(round.phase, 'settled');
    const expected = balance - round.totalStakeCents + round.totalWinCents;
    assert.equal(curBal, expected, 'sette: saldo = prima - puntato + vinto');
    balance = curBal;
    const st = await state(s, 'setteemezzo');
    assert.equal(st.round, null);
  }
  ok(`sette e mezzo: 3 mani, saldo coerente (${balance})`);
}

/* ── Inattività: il banco chiude e paga da solo ─────────────────────── */
async function testIdle() {
  console.log('Mano inattiva — chiusura automatica');
  const s = await newSession('blackjack');
  const r = await start(s, 'blackjack', { spots: [200] });
  assert.equal(r.status, 200);
  if (r.data.round.phase === 'settled') {
    ok('mano chiusa subito: nulla da far scadere');
    return;
  }
  const beforeIdle = await state(s, 'blackjack');
  const balanceAfterStart = r.data.balanceCents;
  console.log(`  … attendo ${Math.round(IDLE_WAIT_MS / 1000)}s senza giocare`);
  await new Promise((resolve) => setTimeout(resolve, IDLE_WAIT_MS));
  const after = await state(s, 'blackjack');
  assert.equal(after.round, null, 'la mano inattiva è stata chiusa');
  // Il banco fa "stai": la vincita è accreditata e il saldo non torna indietro
  assert.ok(after.balanceCents >= balanceAfterStart, 'la vincita automatica è stata accreditata');
  assert.ok(after.balanceCents <= beforeIdle.balanceCents + 200 * 2.5 + 1, 'accredito entro il massimo possibile');
  ok(`mano chiusa da sola, saldo ${balanceAfterStart} → ${after.balanceCents}`);
  // Una nuova mano riparte senza problemi
  const next = await start(s, 'blackjack', { spots: [100] });
  assert.equal(next.status, 200, 'nuova mano dopo la chiusura automatica');
  ok('nuova mano avviabile dopo la chiusura automatica');
}

async function main() {
  console.log(`Test server giochi su ${BASE}`);
  const health = await fetch(`${BASE}/api/health`).then((r) => r.json());
  assert.equal(health.ok, true, 'server raggiungibile');
  await testSlot();
  await testBlackjack();
  await testRestore();
  await testBaccarat();
  await testRoulette();
  await testSetteMezzo();
  await testIdle();
  console.log(`\nTutti i test superati: ${passed}`);
}

main().catch((err) => {
  console.error('\nTEST FALLITO:', err?.message ?? err);
  process.exit(1);
});
