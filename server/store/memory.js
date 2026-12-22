/**
 * Store in memoria: solo per sviluppo locale senza Postgres.
 * Stessa interfaccia dello store Postgres, cosi' il resto del codice non cambia.
 * NON usare in produzione: lo stato sparisce al riavvio del processo.
 */

import crypto from 'node:crypto';

import { httpError } from '../errors.js';
import { config } from '../config.js';
import { createRng } from '../game/rng.js';
import { newSessionSecrets, noBonus, playSpin, spinPayload } from '../game/service.js';
import { newServerSeed, seedHash } from '../game/rng.js';

export class MemoryStore {
  constructor() {
    this.players = new Map(); // playerRef -> player
    this.sessions = new Map(); // id -> session
    this.bonus = new Map(); // sessionId -> bonus
    this.spins = new Map(); // `${sessionId}:${key}` -> payload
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
        totalBetCents: 0,
        totalWinCents: 0,
        casinoPlayed: new Set(),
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
      accessToken: crypto.randomBytes(24).toString('hex'),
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
        totalBetCents: player.totalBetCents ?? 0,
        totalWinCents: player.totalWinCents ?? 0,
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

    // Limite di recupero: il giocatore non puo' vincere piu' del 90% delle
    // perdite accumulate finora (per giocatore, su tutti i giochi). Cosi' il
    // banco resta sempre in utile.
    const netLoss = (player.totalBetCents ?? 0) - (player.totalWinCents ?? 0);
    const maxWinCents = netLoss > 0 ? Math.floor(netLoss * config.slotMaxWinRatio) : 0;

    const rand32 = createRng(session.serverSeed, session.clientSeed, session.nonce);
    const { r, game, chargeCents, newBonus } = playSpin({ session, bonus, betCents, rand32 });

    const originalWinCents = r.winCents;
    const cappedWinCents = Math.min(originalWinCents, maxWinCents);
    const scale = originalWinCents > 0 ? cappedWinCents / originalWinCents : 1;
    r.winCents = cappedWinCents;
    r.lineWinCents = Math.round(r.lineWinCents * scale);
    r.scatterWinCents = Math.round(r.scatterWinCents * scale);
    if (r.evaluation?.wins) {
      for (const w of r.evaluation.wins) w.pay = Math.round(w.pay * scale);
      r.evaluation.wins = r.evaluation.wins.filter((w) => w.pay > 0);
    }
    if (r.isFreeSpin && newBonus.winTotalCents !== undefined) {
      newBonus.winTotalCents -= (originalWinCents - cappedWinCents);
    }

    player.balanceCents = player.balanceCents - chargeCents + cappedWinCents;
    session.nonce += 1;
    session.betCents = betCents;
    session.totalBetCents += chargeCents;
    session.totalWinCents += cappedWinCents;
    session.spinsCount += 1;

    player.totalBetCents = (player.totalBetCents ?? 0) + chargeCents;
    player.totalWinCents = (player.totalWinCents ?? 0) + cappedWinCents;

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
    this.spinLog.push({ sessionId, nonce: session.nonce - 1, winCents: cappedWinCents });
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
    // Il seed vecchio viene rivelato e subito sostituito con uno nuovo segreto:
    // i giri futuri non sono prevedibili nemmeno dopo la rivelazione.
    const old = {
      serverSeed: session.serverSeed,
      serverSeedHash: session.serverSeedHash,
      clientSeed: session.clientSeed,
      nonce: session.nonce,
      spins: session.spinsCount,
    };
    session.serverSeed = newServerSeed();
    session.serverSeedHash = seedHash(session.serverSeed);
    return { ...old, nextServerSeedHash: session.serverSeedHash };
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

  // ── giochi da tavolo (blackjack, baccarat, roulette, sette e mezzo) ────
  async casinoDebit(sessionId, cents) {
    const session = this.sessions.get(sessionId);
    if (!session) throw httpError(404, 'Sessione non trovata');
    const player = [...this.players.values()].find((p) => p.id === session.playerId);
    if (!player) throw httpError(404, 'Giocatore non trovato');
    if (cents > player.balanceCents) throw httpError(402, 'Saldo insufficiente', 'INSUFFICIENT_FUNDS');
    player.balanceCents -= cents;
    session.totalBetCents += cents;
    player.totalBetCents = (player.totalBetCents ?? 0) + cents;
    return player.balanceCents;
  }

  async casinoCredit(sessionId, cents) {
    const session = this.sessions.get(sessionId);
    if (!session) throw httpError(404, 'Sessione non trovata');
    const player = [...this.players.values()].find((p) => p.id === session.playerId);
    if (!player) throw httpError(404, 'Giocatore non trovato');
    if (cents > 0) {
      player.balanceCents += cents;
      session.totalWinCents += cents;
      player.totalWinCents = (player.totalWinCents ?? 0) + cents;
    }
    return player.balanceCents;
  }

  async casinoFirstPlay(sessionId, game) {
    const session = this.sessions.get(sessionId);
    if (!session) throw httpError(404, 'Sessione non trovata');
    const player = [...this.players.values()].find((p) => p.id === session.playerId);
    if (!player) throw httpError(404, 'Giocatore non trovato');
    if (!player.casinoPlayed) player.casinoPlayed = new Set();
    const first = !player.casinoPlayed.has(game);
    if (first) player.casinoPlayed.add(game);
    return first;
  }

  async topUp(playerId, balanceCents) {
    const player = [...this.players.values()].find((p) => p.id === playerId);
    if (!player) throw httpError(404, 'Giocatore non trovato');
    player.balanceCents = balanceCents;
    return player.balanceCents;
  }
}
