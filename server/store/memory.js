/**
 * Store in memoria: solo per sviluppo locale senza Postgres.
 * Stessa interfaccia dello store Postgres, cosi' il resto del codice non cambia.
 * NON usare in produzione: lo stato sparisce al riavvio del processo.
 */

import crypto from 'node:crypto';

import { httpError } from '../errors.js';
import { createRng } from '../game/rng.js';
import { newSessionSecrets, noBonus, playSpin, spinPayload } from '../game/service.js';

export class MemoryStore {
  constructor() {
    this.players = new Map(); // playerRef -> player
    this.sessions = new Map(); // id -> session
    this.bonus = new Map(); // sessionId -> bonus
    this.spins = new Map(); // `${sessionId}:${key}` -> payload
    this.crashRounds = new Map(); // roundId -> round
    this.virtualBetLog = new Map(); // betId -> puntata virtual football
    this.spinLog = [];
    this.ready = true;
  }

  async init() {}

  #player(playerRef, startingBalanceCents) {
    let p = this.players.get(playerRef);
    if (!p) {
      p = {
        id: crypto.randomUUID(),
        playerRef,
        balanceCents: startingBalanceCents,
        currency: 'EUR',
      };
      this.players.set(playerRef, p);
    }
    return p;
  }

  async openSession({ playerRef, clientSeed, startingBalanceCents, game = 'nilo' }) {
    const player = this.#player(playerRef, startingBalanceCents);
    for (const s of this.sessions.values()) {
      if (s.playerId === player.id && !s.revealed && s.game === game) return this.load(s.id);
    }
    const secrets = newSessionSecrets(clientSeed);
    const session = {
      id: crypto.randomUUID(),
      playerId: player.id,
      game,
      ...secrets,
      nonce: 0,
      betCents: 200,
      revealed: false,
      totalBetCents: 0,
      totalWinCents: 0,
      spinsCount: 0,
    };
    this.sessions.set(session.id, session);
    return this.load(session.id);
  }

  async load(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) throw httpError(404, 'Sessione non trovata');
    const player = [...this.players.values()].find((p) => p.id === session.playerId);
    return {
      session,
      player: {
        id: player.id,
        playerRef: player.playerRef,
        balanceCents: player.balanceCents,
        currency: player.currency,
      },
      bonus: this.bonus.get(sessionId) ?? noBonus(),
    };
  }

  async spin(sessionId, { betCents, idempotencyKey }) {
    const session = this.sessions.get(sessionId);
    if (!session) throw httpError(404, 'Sessione non trovata');
    const player = [...this.players.values()].find((p) => p.id === session.playerId);

    const cached = this.spins.get(`${sessionId}:${idempotencyKey}`);
    if (cached) return { ...cached, balanceCents: player.balanceCents };

    const bonus = this.bonus.get(sessionId) ?? noBonus();
    if (!bonus.active && betCents > player.balanceCents) {
      throw httpError(402, 'Saldo insufficiente', 'INSUFFICIENT_FUNDS');
    }

    const rand32 = createRng(session.serverSeed, session.clientSeed, session.nonce);
    const { r, game, chargeCents, newBonus } = playSpin({ session, bonus, betCents, rand32 });

    player.balanceCents = player.balanceCents - chargeCents + r.winCents;
    session.nonce += 1;
    session.betCents = betCents;
    session.totalBetCents += chargeCents;
    session.totalWinCents += r.winCents;
    session.spinsCount += 1;

    if (newBonus.active) {
      this.bonus.set(sessionId, {
        id: bonus.id ?? crypto.randomUUID(),
        ...newBonus,
      });
    } else if (bonus.id) {
      this.bonus.set(sessionId, { ...newBonus, id: bonus.id, active: false });
    }

    const payload = spinPayload({
      game, r, session, betCents, balanceCents: player.balanceCents, bonus: newBonus,
    });
    this.spins.set(`${sessionId}:${idempotencyKey}`, payload);
    this.spinLog.push({ sessionId, nonce: session.nonce - 1, winCents: r.winCents });
    return payload;
  }

  async setBet(sessionId, betCents) {
    const session = this.sessions.get(sessionId);
    if (!session) throw httpError(404, 'Sessione non trovata');
    session.betCents = betCents;
  }

  async reveal(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) throw httpError(404, 'Sessione non trovata');
    session.revealed = true;
    return {
      serverSeed: session.serverSeed,
      serverSeedHash: session.serverSeedHash,
      clientSeed: session.clientSeed,
      nonce: session.nonce,
      spins: session.spinsCount,
    };
  }

  // ── crash game (Aviator) ─────────────────────────────────────────────
  async startCrash(sessionId, { betCents, crashFor }) {
    const { session, player } = await this.load(sessionId);
    if (betCents > player.balanceCents) {
      throw httpError(402, 'Saldo insufficiente', 'INSUFFICIENT_FUNDS');
    }

    const nonce = Number(session.nonce);
    const crashX100 = crashFor(session.serverSeed, session.clientSeed, nonce);
    const round = {
      id: crypto.randomUUID(),
      sessionId,
      nonce,
      betCents,
      crashX100,
      startedAt: Date.now(),
      cashedX100: null,
      winCents: 0,
      settled: false,
      busted: false,
    };

    player.balanceCents -= betCents;
    session.nonce += 1;
    session.betCents = betCents;
    session.spinsCount += 1;
    session.totalBetCents += betCents;
    this.crashRounds.set(round.id, round);

    return { round, balanceCents: player.balanceCents };
  }

  async crashRound(sessionId, roundId) {
    const round = this.crashRounds.get(roundId);
    if (!round || round.sessionId !== sessionId) throw httpError(404, 'Round non trovato');
    return round;
  }

  async crashCashout(sessionId, roundId, { multX100, minCashoutX100 }) {
    const { session, player } = await this.load(sessionId);
    const round = this.crashRounds.get(roundId);
    if (!round || round.sessionId !== sessionId) throw httpError(404, 'Round non trovato');

    if (round.cashedX100 !== null) {
      return { round, balanceCents: player.balanceCents, already: true, busted: false, winCents: round.winCents };
    }
    if (multX100 < minCashoutX100) throw httpError(400, 'Incasso non valido');

    if (multX100 >= round.crashX100) {
      round.settled = true;
      round.busted = true;
      return { round, balanceCents: player.balanceCents, busted: true };
    }

    const winCents = Math.round((round.betCents * multX100) / 100);
    round.cashedX100 = multX100;
    round.winCents = winCents;
    round.settled = true;
    player.balanceCents += winCents;
    session.totalWinCents += winCents;

    return { round, balanceCents: player.balanceCents, busted: false, winCents };
  }

  async settleCrash(sessionId, roundId) {
    const { player } = await this.load(sessionId);
    const round = this.crashRounds.get(roundId);
    if (!round || round.sessionId !== sessionId) throw httpError(404, 'Round non trovato');
    round.settled = true;
    return { round, balanceCents: player.balanceCents };
  }

  // ── virtual football ────────────────────────────────────────────────
  async placeVirtualBet(sessionId, { id, roundId, market, selection, label, oddsX1000, stakeCents }) {
    const session = this.sessions.get(sessionId);
    if (!session) throw httpError(404, 'Sessione non trovata');
    // il player vero, non la copia restituita da load(): qui si scala il saldo
    const player = [...this.players.values()].find((p) => p.id === session.playerId);
    if (!player) throw httpError(404, 'Giocatore non trovato');
    if (stakeCents > player.balanceCents) {
      throw httpError(402, 'Saldo insufficiente', 'INSUFFICIENT_FUNDS');
    }

    const bet = {
      id,
      sessionId,
      playerId: player.id,
      roundId,
      market,
      selection,
      label,
      oddsX1000,
      stakeCents,
      winCents: 0,
      status: 'open',
      createdAt: Date.now(),
    };

    player.balanceCents -= stakeCents;
    session.totalBetCents += stakeCents;
    this.virtualBetLog.set(bet.id, bet);
    return { bet, balanceCents: player.balanceCents };
  }

  async virtualBets(sessionId, roundId = null) {
    return [...this.virtualBetLog.values()]
      .filter((b) => b.sessionId === sessionId && (!roundId || b.roundId === roundId))
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  async virtualOpenBets(roundId) {
    return [...this.virtualBetLog.values()].filter((b) => b.roundId === roundId && b.status === 'open');
  }

  async finishVirtualBet(betId, { winCents, status }) {
    const bet = this.virtualBetLog.get(betId);
    if (!bet) throw httpError(404, 'Puntata non trovata');
    if (bet.status !== 'open') return { bet, balanceCents: null };

    const player = [...this.players.values()].find((p) => p.id === bet.playerId);
    bet.status = status;
    bet.winCents = winCents;
    if (winCents > 0 && player) player.balanceCents += winCents;
    return { bet, balanceCents: player?.balanceCents ?? 0 };
  }

  async topUp(playerId, balanceCents) {
    const player = [...this.players.values()].find((p) => p.id === playerId);
    if (!player) throw httpError(404, 'Giocatore non trovato');
    player.balanceCents = balanceCents;
    return player.balanceCents;
  }
}
