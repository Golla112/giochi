/**
 * Giochi da tavolo del casinò: catalogo, configurazione pubblica e servizio.
 *
 * Il servizio tiene il round in corso per sessione (in memoria, come il resto
 * del gioco lato server), addebita la puntata sullo store e accredita la
 * vincita alla chiusura. Le carte sono decise dallo RNG provably fair della
 * sessione (HMAC-SHA256 con serverSeed + clientSeed).
 */

import { httpError } from '../errors.js';
import { config } from '../config.js';
import { createRng } from '../game/rng.js';
import { shuffle, sicilianDeck, standardDeck } from './cards.js';
import {
  applyBlackjackAction, blackjackExtraCost, blackjackView, createBlackjack,
} from './blackjack.js';
import { playBaccarat } from './baccarat.js';
import { resolveBet, spinRoulette } from './roulette.js';
import { createSetteMezzo, setteMezzoAction, setteMezzoView } from './setteemezzo.js';

const CHIPS = [50, 100, 200, 500, 1000, 2000, 5000];
const CHIP_STEP = 50;

/** Una puntata valida è una somma di fiches (multipli di 50 cent) nei limiti del tavolo. */
const validStake = (cents, min, max) => Number.isInteger(cents)
  && cents >= min && cents <= max && cents % CHIP_STEP === 0;

export const CASINO_GAMES = [
  {
    id: 'blackjack',
    kind: 'casino',
    name: 'Blackjack',
    tagline: 'Ventuno in 3D: il banco sta su tutte le 17, il blackjack paga 3 a 2.',
    theme: 'blackjack',
    badge: '3D',
    betOptions: CHIPS,
    defaultBet: 200,
    minBetCents: 50,
    maxBetCents: 5000,
    maxTotalCents: 15000,
    rules: [
      'Scarpa da 6 mazzi da 52 carte: le carte escono in sequenza e si rimescola solo quando mancano poche carte.',
      'Puoi piazzare fiches su 1, 2 o 3 caselle: ognuna è una mano separata contro lo stesso banco.',
      'Il banco sta su tutte le 17, anche morbide.',
      'Con un Asso o un 10 scoperto il banco controlla subito il blackjack: se ce l\'ha, la mano finisce.',
      'Assicurazione: con l\'Asso scoperto puoi puntare metà della puntata; se il banco ha blackjack paga 2 a 1.',
      'Blackjack (21 con due carte) paga 3 a 2.',
      'Puoi chiedere carta, stare, raddoppiare sempre con due carte o dividere due carte dello stesso punteggio (fino a 6 mani).',
      'Dopo la divisione un 21 con due carte paga 1 a 1 e si ferma da solo. Gli assi divisi ricevono una carta sola.',
      'Pareggio: la puntata torna indietro.',
    ],
  },
  {
    id: 'baccarat',
    kind: 'casino',
    name: 'Baccarat',
    tagline: 'Punto Banco in 3D: regole vere, il banco paga 19 su 20.',
    theme: 'baccarat',
    badge: '3D',
    betOptions: CHIPS,
    defaultBet: 200,
    minBetCents: 50,
    maxBetCents: 5000,
    maxTotalCents: 15000,
    rules: [
      'Scarpa da 8 mazzi: le carte escono in sequenza e si rimescola solo vicino al taglio. Giocatore e Banco ricevono due carte; 10 e figure valgono 0, l\'asso 1.',
      'Conta solo l\'ultima cifra del totale. Con 8 o 9 (naturale) nessuno pesca.',
      'Giocatore pesca con 0-5 e sta con 6-7. Banco pesca con 0-2; con 3-6 dipende dalla terza carta del Giocatore; con 7 sta.',
      'Vince il giocatore paga 1 a 1. Vince il banco paga 1 a 1 meno il 5% di commissione (19 su 20).',
      'Pareggio paga 8 a 1. In caso di pareggio le puntate su Giocatore e Banco sono restituite.',
    ],
  },
  {
    id: 'roulette',
    kind: 'casino',
    name: 'Roulette',
    tagline: 'Roulette europea a un solo zero: ruota, pallina e tavolo in 3D.',
    theme: 'roulette',
    badge: '3D',
    betOptions: CHIPS,
    defaultBet: 200,
    minBetCents: 50,
    maxBetCents: 5000,
    maxTotalCents: 50000,
    maxBets: 24,
    rules: [
      'Ruota europea con un solo zero (37 caselle), panno con i numeri nel layout del casinò.',
      'Pieno 35 a 1 · cavallo 17 a 1 · terzina 11 a 1 · carré 8 a 1 · sestina 5 a 1.',
      'Colonna e dozzina 2 a 1. Rosso/nero, pari/dispari, manque (1-18) / passe (19-36) pagano 1 a 1.',
      'Cavallo, terzina, carré e sestina valgono solo su numeri vicini del panno.',
      'La Partage: se esce lo 0, le puntate semplici (rosso/nero, pari/dispari, 1-18 / 19-36) rimborsano metà della puntata.',
    ],
  },
  {
    id: 'setteemezzo',
    kind: 'casino',
    name: 'Sette e Mezzo',
    tagline: 'Carte siciliane in 3D: avvicinati a 7 e mezzo senza sballare.',
    theme: 'setteemezzo',
    badge: '3D',
    betOptions: CHIPS,
    defaultBet: 200,
    minBetCents: 50,
    maxBetCents: 5000,
    maxTotalCents: 15000,
    rules: [
      'Scarpa con mazzo siciliano da 40 carte (Denari, Coppe, Spade e Bastoni): le carte escono in sequenza e si rimescola vicino al taglio.',
      'Puoi piazzare fiches su 1, 2 o 3 caselle: ognuna è una mano separata contro lo stesso banco.',
      'I numeri da 1 a 7 valgono il loro numero; Fante, Cavallo e Re valgono mezzo punto.',
      'Il Re di Denari è la matta: da sola vale mezzo punto; con altre carte prende il valore più alto senza superare 7,5.',
      'Chiedi carta o stai. Oltre 7,5 sballi e perdi. Il banco pesca sotto 6 e sta da 6 in su (6, 6,5, 7, 7,5).',
      'Vince chi si avvicina di più a 7,5; a parità vince il banco.',
      'Il 7 e mezzo reale (con due carte) batte qualsiasi 7 e mezzo con più carte e paga 2 a 1. Il 7 e mezzo con più carte e la vincita normale pagano 1 a 1.',
    ],
  },
];

export const CASINO_RTP = {
  blackjack: 'circa 99,5% con strategia di base (6 mazzi, banco su tutte le 17, 3 a 2)',
  baccarat: 'circa 98,9% sul Banco, 98,8% su Punto, 85,6% su Pareggio',
  roulette: '97,30% sulle puntate interne; 98,65% sulle puntate semplici (La Partage con lo zero)',
  setteemezzo: 'circa 92% con strategia ottimale (reale a 2 a 1, parità al banco, banco sta da 6 in su)',
};

export const casinoDef = (id) => CASINO_GAMES.find((g) => g.id === id) ?? null;
export const isCasino = (id) => CASINO_GAMES.some((g) => g.id === id);

/** Configurazione pubblica: nessun dato di RTP. */
export function casinoPublicConfig(id) {
  const def = casinoDef(id);
  if (!def) return null;
  const { maxTotalCents, maxBets, ...rest } = def;
  return { ...rest, maxTotalCents: maxTotalCents ?? def.maxBetCents, maxBets: maxBets ?? 0 };
}

export class CasinoService {
  constructor(store) {
    this.store = store;
    /** Round in corso, per sessione. Un solo round aperto per volta. */
    this.rounds = new Map();
    /** Contatore per derivare uno stream RNG nuovo a ogni mescolata. */
    this.counter = new Map();
    /** Scarpe (mazzi già mescolati) per sessione e gioco: le carte si pescano
     *  in sequenza e si rimette solo quando restano poche carte (cut card). */
    this.shoes = new Map();
  }

  /** Vero se per la sessione c'e' una mano ancora in corso. */
  hasActiveRound(sessionId) {
    return this.rounds.has(sessionId);
  }

  /** Millisecondi di inattività prima della chiusura automatica della mano. */
  get idleMs() {
    return (config.casinoIdleSeconds ?? 60) * 1000;
  }

  /** Gioca da solo le mani rimaste in sospeso: il giocatore si è allontanato. */
  #autoPlay(state) {
    if (state.game === 'blackjack') {
      let guard = 0;
      while (state.phase !== 'settled' && guard++ < 24) {
        if (state.phase === 'insurance') applyBlackjackAction(state, 'noinsure');
        else applyBlackjackAction(state, 'stand');
      }
    } else if (state.game === 'setteemezzo') {
      let guard = 0;
      while (state.phase !== 'settled' && guard++ < 24) setteMezzoAction(state, 'stand');
    }
  }

  /** Chiude e paga una mano già conclusa, togliendola dai round aperti. */
  async #settleIfNeeded(sessionId, state) {
    if (state.phase !== 'settled') return null;
    state.totalWinCents = await this.#capWin(sessionId, state);
    const balanceCents = await this.store.casinoCredit(sessionId, state.totalWinCents);
    this.rounds.delete(sessionId);
    return { round: this.#view(state), balanceCents };
  }

  /** Se la mano è ferma da troppo tempo, il banco la chiude (stai automatico). */
  async #expireRound(sessionId, now = Date.now()) {
    const state = this.rounds.get(sessionId);
    if (!state || state._settling) return;
    if (state.phase !== 'settled' && now - (state._lastActivity ?? now) < this.idleMs) return;
    state._settling = true;
    try {
      if (state.phase !== 'settled') this.#autoPlay(state);
      await this.#settleIfNeeded(sessionId, state);
    } catch (err) {
      console.error('[casino] chiusura mano inattiva fallita', sessionId, err?.message ?? err);
    } finally {
      state._settling = false;
    }
  }

  /** Giro periodico di pulizia delle mani inattive (chiamato dal server). */
  async sweepIdle(now = Date.now()) {
    for (const sessionId of [...this.rounds.keys()]) {
      await this.#expireRound(sessionId, now);
    }
  }

  /** Dopo una rivelazione del seed: butta scarpe e contatore RNG della sessione,
   *  cosi' la prossima mano usa subito il nuovo serverSeed segreto. */
  resetRng(sessionId) {
    this.counter.delete(sessionId);
    for (const key of [...this.shoes.keys()]) {
      if (key.startsWith(`${sessionId}:`)) this.shoes.delete(key);
    }
  }

  /** Restituisce la scarpa della sessione, rimescolando solo al taglio. */
  #shoe(sessionId, session, game) {
    const conf = {
      blackjack: { make: () => standardDeck(6), cut: 78 },
      baccarat: { make: () => standardDeck(8), cut: 26 },
      setteemezzo: { make: () => sicilianDeck(), cut: 24 },
    }[game];
    if (!conf) return null;
    const key = `${sessionId}:${game}`;
    let shoe = this.shoes.get(key);
    if (!shoe || shoe.length < conf.cut) {
      shoe = shuffle(conf.make(), this.#rng(sessionId, session));
      this.shoes.set(key, shoe);
    }
    return shoe;
  }

  #rng(sessionId, session) {
    const n = this.counter.get(sessionId) ?? 0;
    this.counter.set(sessionId, n + 1);
    return createRng(session.serverSeed, session.clientSeed, `casino:${session.nonce}:${n}`);
  }

  #view(state) {
    if (state.game === 'blackjack') return blackjackView(state);
    if (state.game === 'setteemezzo') return setteMezzoView(state);
    return state;
  }

  async state(sessionId, game) {
    // Se il giocatore è tornato dopo tanto tempo, la mano inattiva è già chiusa.
    await this.#expireRound(sessionId);
    const { session, player } = await this.store.load(sessionId);
    if (game && session.game !== game) throw httpError(400, 'Questa sessione appartiene a un altro gioco');
    const round = this.rounds.get(sessionId);
    return {
      game: session.game,
      balanceCents: player.balanceCents,
      round: round && round.game === session.game ? this.#view(round) : null,
    };
  }

  #cleanBets(raw, def, allowedOn = null) {
    const maxBets = def.maxBets || 6;
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > maxBets) {
      throw httpError(400, 'Puntate non valide');
    }
    const out = [];
    const seen = new Map();
    for (const b of raw) {
      const stakeCents = Number(b?.stakeCents);
      if (!validStake(stakeCents, def.minBetCents, def.maxTotalCents ?? def.maxBetCents)) {
        throw httpError(400, 'Importo non valido');
      }
      if (allowedOn) {
        const on = String(b?.on ?? '');
        if (!allowedOn.includes(on)) throw httpError(400, 'Puntata non valida');
        out.push({ on, stakeCents });
        continue;
      }
      const res = resolveBet(b?.type, b?.key);
      if (!res) throw httpError(400, 'Puntata non valida');
      const id = `${res.type}:${res.key}`;
      const prev = seen.get(id);
      if (prev) {
        prev.stakeCents += stakeCents;
        if (prev.stakeCents > def.maxBetCents * 10) throw httpError(400, 'Puntata troppo alta su una casella');
      } else {
        const item = { type: res.type, key: res.key, stakeCents };
        seen.set(id, item);
        out.push(item);
      }
    }
    return out;
  }

  async #debit(sessionId, cents) {
    if (cents <= 0) return;
    await this.store.casinoDebit(sessionId, cents);
  }

  async start(sessionId, game, body = {}) {
    const def = casinoDef(game);
    if (!def) throw httpError(404, 'Gioco non trovato');

    const { session, player } = await this.store.load(sessionId);
    if (session.game !== game) throw httpError(400, 'Questa sessione appartiene a un altro gioco');

    await this.#expireRound(sessionId);
    const active = this.rounds.get(sessionId);
    if (active && active.phase !== 'settled') {
      throw httpError(409, 'C\'è già una mano in corso: finiscila prima', 'ROUND_ACTIVE');
    }
    if (active) this.rounds.delete(sessionId);

    const rand32 = this.#rng(sessionId, session);
    let state;
    let debit;

    if (game === 'blackjack' || game === 'setteemezzo') {
      const rawSpots = Array.isArray(body?.spots) ? body.spots : (Array.isArray(body?.bets) ? body.bets : [body?.betCents]);
      if (!Array.isArray(rawSpots) || rawSpots.length < 1 || rawSpots.length > 3) {
        throw httpError(400, 'Puoi puntare su 1, 2 o 3 caselle');
      }
      const spots = rawSpots.map((v) => Number(v));
      for (const stake of spots) {
        if (!validStake(stake, def.minBetCents, def.maxBetCents)) throw httpError(400, 'Puntata non valida');
      }
      debit = spots.reduce((s, v) => s + v, 0);
      if (debit > def.maxTotalCents) throw httpError(400, `Puntata totale massima ${def.maxTotalCents / 100} €`);
      if (debit > player.balanceCents) throw httpError(402, 'Saldo insufficiente', 'INSUFFICIENT_FUNDS');
      const firstPlay = await this.store.casinoFirstPlay(sessionId, game);
      await this.#debit(sessionId, debit);
      const shoe = this.#shoe(sessionId, session, game);
      state = game === 'blackjack'
        ? createBlackjack({ rand32, deck: shoe, betCents: debit, spots, firstPlay })
        : createSetteMezzo({ rand32, deck: shoe, betCents: debit, spots, firstPlay });
    } else if (game === 'baccarat') {
      const bets = this.#cleanBets(body?.bets, def, ['player', 'banker', 'tie']);
      debit = bets.reduce((s, b) => s + b.stakeCents, 0);
      if (debit > def.maxTotalCents) throw httpError(400, `Puntata totale massima ${def.maxTotalCents / 100} €`);
      if (debit > player.balanceCents) throw httpError(402, 'Saldo insufficiente', 'INSUFFICIENT_FUNDS');
      const firstPlay = await this.store.casinoFirstPlay(sessionId, game);
      await this.#debit(sessionId, debit);
      state = playBaccarat({ rand32, bets, deck: this.#shoe(sessionId, session, game) });
      state.firstPlay = firstPlay;
      if (firstPlay) {
        for (const b of state.bets) { b.result = 'lose'; b.winCents = 0; }
        state.totalWinCents = 0;
      }
      state.totalWinCents = await this.#capWin(sessionId, state);
      const balanceCents = await this.store.casinoCredit(sessionId, state.totalWinCents);
      this.rounds.delete(sessionId);
      return { round: state, balanceCents };
    } else {
      // roulette
      const bets = this.#cleanBets(body?.bets, def);
      debit = bets.reduce((s, b) => s + b.stakeCents, 0);
      if (debit > def.maxTotalCents) throw httpError(400, `Puntata totale massima ${def.maxTotalCents / 100} €`);
      if (debit > player.balanceCents) throw httpError(402, 'Saldo insufficiente', 'INSUFFICIENT_FUNDS');
      const firstPlay = await this.store.casinoFirstPlay(sessionId, game);
      await this.#debit(sessionId, debit);
      state = spinRoulette({ rand32, bets });
      state.firstPlay = firstPlay;
      if (firstPlay) {
        for (const b of state.bets) { b.result = 'lose'; b.winCents = 0; }
        state.totalWinCents = 0;
      }
      state.totalWinCents = await this.#capWin(sessionId, state);
      const balanceCents = await this.store.casinoCredit(sessionId, state.totalWinCents);
      this.rounds.delete(sessionId);
      return { round: state, balanceCents };
    }

    if (state.phase === 'settled') {
      state.totalWinCents = await this.#capWin(sessionId, state);
      const balanceCents = await this.store.casinoCredit(sessionId, state.totalWinCents);
      this.rounds.delete(sessionId);
      return { round: this.#view(state), balanceCents };
    }

    state._lastActivity = Date.now();
    this.rounds.set(sessionId, state);
    const fresh = await this.store.load(sessionId);
    return { round: this.#view(state), balanceCents: fresh.player.balanceCents };
  }

  /** Tetto alle vincite dei giochi da tavolo.
   *  Nei tavoli `winCents` comprende la puntata restituita: il tetto deve
   *  limitare solo il profitto netto della mano, non la restituzione della
   *  puntata (una vincita 1:1 da 1 € paga 2 €). Il profitto recuperabile e'
   *  al massimo quello delle perdite gia' accumulate dal giocatore prima di
   *  questa mano: il banco non va mai in perdita (al massimo torna in pari). */
  async #capWin(sessionId, state) {
    const winCents = state.totalWinCents ?? 0;
    if (winCents <= 0) return 0;
    const stakeCents = state.totalStakeCents ?? 0;
    const { player } = await this.store.load(sessionId);
    // totalBetCents include gia' le puntate di questa mano (addebitate a inizio round).
    const priorBet = (player.totalBetCents ?? 0) - stakeCents;
    const priorLoss = Math.max(0, priorBet - (player.totalWinCents ?? 0));
    const profit = Math.max(0, winCents - stakeCents);
    if (profit <= priorLoss) return winCents;
    const capped = stakeCents + priorLoss;
    this.#trimWinFields(state, winCents - capped);
    if (state.game === 'setteemezzo') state.winCents = capped;
    return capped;
  }

  /** Riduce le vincite mostrate (mani, puntate, assicurazione) dell'eccedenza
   *  tagliata dal tetto, togliendo prima il profitto oltre la puntata. */
  #trimWinFields(state, excess) {
    const items = [];
    if (Array.isArray(state.hands)) {
      for (const h of state.hands) {
        if ((h.winCents ?? 0) > 0) {
          items.push({ get: () => h.winCents, set: (v) => { h.winCents = v; }, stake: h.betCents ?? 0 });
        }
      }
      if (state.insurance && state.insuranceWinCents > 0) {
        items.push({ get: () => state.insuranceWinCents, set: (v) => { state.insuranceWinCents = v; }, stake: state.insurance ?? 0 });
      }
    }
    if (Array.isArray(state.bets)) {
      for (const b of state.bets) {
        if ((b.winCents ?? 0) > 0) {
          items.push({ get: () => b.winCents, set: (v) => { b.winCents = v; }, stake: b.stakeCents ?? 0 });
        }
      }
    }
    let left = excess;
    // Prima taglia il profitto oltre la puntata; se non basta, anche il resto.
    for (const overStake of [true, false]) {
      for (const it of items) {
        if (left <= 0) break;
        const room = overStake ? Math.max(0, it.get() - it.stake) : it.get();
        const cut = Math.min(room, left);
        if (cut > 0) {
          it.set(it.get() - cut);
          left -= cut;
        }
      }
    }
  }

  async action(sessionId, game, body = {}) {
    // Una mano rimasta ferma troppo a tempo viene chiusa da sola: l'azione
    // tardiva non è più valida e il client ricarica lo stato aggiornato.
    await this.#expireRound(sessionId);
    const state = this.rounds.get(sessionId);
    if (!state || state.game !== game) throw httpError(409, 'Nessuna mano in corso', 'NO_ROUND');
    if (state._settling) throw httpError(409, 'Mano in chiusura, attendi un istante', 'NO_ROUND');

    const action = String(body?.action ?? '');
    let extra = 0;

    if (game === 'blackjack') {
      if (!['hit', 'stand', 'double', 'split', 'insure', 'noinsure'].includes(action)) throw httpError(400, 'Azione non valida');
      try {
        extra = blackjackExtraCost(state, action);
      } catch (err) {
        throw httpError(err.status ?? 400, err.message, err.code ?? 'ILLEGAL');
      }
      if (extra > 0) {
        const { player } = await this.store.load(sessionId);
        if (extra > player.balanceCents) throw httpError(402, 'Saldo insufficiente per raddoppiare o dividere', 'INSUFFICIENT_FUNDS');
        await this.#debit(sessionId, extra);
      }
      try {
        applyBlackjackAction(state, action);
      } catch (err) {
        if (extra > 0) await this.store.casinoCredit(sessionId, extra);
        throw httpError(err.status ?? 400, err.message, err.code ?? 'ILLEGAL');
      }
      state.totalStakeCents += extra;
    } else if (game === 'setteemezzo') {
      if (!['card', 'stand'].includes(action)) throw httpError(400, 'Azione non valida');
      try {
        setteMezzoAction(state, action);
      } catch (err) {
        throw httpError(err.status ?? 400, err.message, err.code ?? 'ILLEGAL');
      }
    } else {
      throw httpError(400, 'Questo gioco non ha azioni');
    }

    if (state.phase === 'settled') {
      return await this.#settleIfNeeded(sessionId, state);
    }

    state._lastActivity = Date.now();
    const fresh = await this.store.load(sessionId);
    return { round: this.#view(state), balanceCents: fresh.player.balanceCents };
  }
}

