/**
 * Test end-to-end del virtual football contro il server vero.
 *
 *   node tools/test-virtual-api.js
 *
 * Crea una sessione, aspetta l'apertura scommesse, gioca su 1X2 e combo,
 * aspetta il fischio finale e verifica il pagamento. Controlla anche che una
 * puntata a partita iniziata venga rifiutata.
 */

const BASE = process.env.API ?? 'http://127.0.0.1:3001';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const call = async (method, path, body) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
};

const waitFor = async (check, label, timeoutMs) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const state = (await call('GET', `/api/virtual/state?sessionId=${sessionId}`)).json;
    if (check(state)) return state;
    await sleep(700);
  }
  throw new Error(`timeout in attesa di ${label}`);
};

const session = await call('POST', '/api/session', { playerRef: `vtest-${Date.now()}`, game: 'vfootball' });
if (session.status !== 200) throw new Error(`sessione: ${session.status} ${JSON.stringify(session.json)}`);
const sessionId = session.json.sessionId;
const startBalance = session.json.balanceCents;
console.log(`sessione ${sessionId} · saldo ${startBalance} cent`);

// stesse quote pubblicate: le uso per calcolare il pagamento atteso
const betting = await waitFor((s) => s.phase === 'betting', 'apertura scommesse', 200_000);
console.log(`round ${betting.id} · ${betting.teams.home.name} - ${betting.teams.away.name} · apertura OK`);

const oneX2 = betting.markets.oneX2.selections;
const combo = betting.markets.combo.selections;
const pick = oneX2[0];
const comboPick = combo[0];
console.log(`gioco ${pick.label} @${(pick.odds / 1000).toFixed(2)} e ${comboPick.label} @${(comboPick.odds / 1000).toFixed(2)}`);

const bet1 = await call('POST', '/api/virtual/bet', { sessionId, market: 'oneX2', selection: pick.key, stakeCents: 500 });
const bet2 = await call('POST', '/api/virtual/bet', { sessionId, market: 'combo', selection: comboPick.key, stakeCents: 200 });
if (bet1.status !== 200 || bet2.status !== 200) {
  throw new Error(`puntate rifiutate: ${bet1.status}/${bet2.status} ${JSON.stringify(bet1.json)}`);
}
console.log(`saldo dopo le puntate: ${bet2.json.balanceCents} (atteso ${startBalance - 700})`);
if (bet1.json.balanceCents !== startBalance - 500) throw new Error("addebito errato sulla prima puntata");
if (bet2.json.balanceCents !== startBalance - 700) throw new Error('addebito errato sulle due puntate');

// importo libero: 3,33 € è valido (non esiste più una lista chiusa)
const custom = await call('POST', '/api/virtual/bet', { sessionId, market: 'oneX2', selection: 'X', stakeCents: 333 });
console.log(`stake libero 3,33 € → ${custom.status} (atteso 200)`);
if (custom.status !== 200) throw new Error('importo libero rifiutato');

// fuori range o non intero: rifiutati
const bad = await call('POST', '/api/virtual/bet', { sessionId, market: 'oneX2', selection: 'X', stakeCents: 50001 });
console.log(`stake oltre il massimo → ${bad.status} (atteso 400)`);
if (bad.status !== 400) throw new Error('stake non validato');

const badLow = await call('POST', '/api/virtual/bet', { sessionId, market: 'oneX2', selection: 'X', stakeCents: 10 });
if (badLow.status !== 400) throw new Error('stake sotto il minimo accettato');

const badFrac = await call('POST', '/api/virtual/bet', { sessionId, market: 'oneX2', selection: 'X', stakeCents: 1234.5 });
if (badFrac.status !== 400) throw new Error('stake non intero accettato');

// during live: puntate chiuse
const live = await waitFor((s) => s.phase === 'live', 'fischio di inizio', 60_000);
const closed = await call('POST', '/api/virtual/bet', { sessionId, market: 'dc', selection: '1X', stakeCents: 200 });
console.log(`puntata a partita in corso → ${closed.status} ${closed.json?.code ?? ''} (atteso 409)`);
if (closed.status !== 409) throw new Error('mercato non chiuso al fischio');

// il punteggio mostrato non deve essere quello finale prima della fine
if (live.final) throw new Error('esito esposto durante la partita');
console.log(`al ${live.minute}' ${live.score.home}-${live.score.away}, esito non ancora esposto`);

const settled = await waitFor((s) => s.phase === 'settled', 'fischio finale', 120_000);
console.log(`FINALE ${settled.final.score.home}-${settled.final.score.away} (seme ${settled.final.roundSeed.slice(0, 12)}…)`);

const myBets = settled.bets;
for (const b of myBets) {
  console.log(`  ${b.market} ${b.selection} @${(b.oddsX1000 / 1000).toFixed(2)} · ${b.stakeCents} cent → ${b.status}${b.winCents ? ` +${b.winCents}` : ''}`);
}
const STAKED = 500 + 200 + 333;
if (myBets.length !== 3) throw new Error(`puntate ritrovate: ${myBets.length}`);
if (myBets.some((b) => b.status === 'open')) throw new Error('puntate ancora aperte dopo il fischio');

const expectedWin = myBets.reduce((sum, b) => sum + b.winCents, 0);
const balance = settled.balanceCents;
console.log(`saldo finale ${balance} · atteso ${startBalance - STAKED + expectedWin}`);
if (balance !== startBalance - STAKED + expectedWin) throw new Error('pagamento errato');

// il seme rivelato deve corrispondere all'impegno pubblicato in apertura
const crypto = await import('node:crypto');
const check = crypto.createHash('sha256').update(settled.final.roundSeed).digest('hex');
console.log(`commit ${betting.commitment.slice(0, 12)}… vs sha256(seme) ${check.slice(0, 12)}…`);
if (check !== betting.commitment) throw new Error('commit-reveal incoerente');

console.log('\nESITO: virtual football OK (puntate, chiusura mercato, settlement, commit-reveal)');
