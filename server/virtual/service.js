/**
 * Ciclo delle partite virtuali.
 *
 * Una partita alla volta, uguale per tutti: chi entra a meta' ciclo vede la
 * stessa partita degli altri. L'esito e' deciso PRIMA che si apra il mercato,
 * con un seme per round che viene pubblicato come hash all'apertura e
 * rivelato alla fine (stesso commit-reveal di crash e slot).
 */

import crypto from 'node:crypto';

import {
  VIRTUAL,
  expectedGoals,
  goalTimeline,
  marketsFromMatrix,
  matchdayFor,
  pairingFor,
  roundRng,
  sampleScore,
  scoreMatrix,
  sha256,
  winnersFor,
} from './math.js';

export class VirtualService {
  constructor({ seed } = {}) {
    this.seed = seed ?? crypto.randomBytes(18).toString('hex');
    this.rounds = new Map();
    this.paid = new Set();
    /** Esposizione per round: incasso e vincita potenziale per selezione. */
    this.exposure = new Map();
  }

  indexAt(now = Date.now()) {
    return Math.floor((now - VIRTUAL.epoch) / VIRTUAL.cycleMs);
  }

  roundAt(now = Date.now()) {
    return this.#round(this.indexAt(now));
  }

  /** Seme del round: dal seme master, cosi' i round futuri restano nascosti. */
  #roundSeed(index) {
    return crypto.createHmac('sha256', this.seed).update(`round:${index}`).digest('hex');
  }

  #round(index) {
    const cached = this.rounds.get(index);
    if (cached) return cached;

    const roundSeed = this.#roundSeed(index);
    const rng = roundRng(roundSeed, index);
    const [home, away] = pairingFor(index);
    const { home: lh, away: la } = expectedGoals(home, away);
    const matrix = scoreMatrix(lh, la);
    const score = sampleScore(rng, matrix);

    const startAt = VIRTUAL.epoch + index * VIRTUAL.cycleMs;
    const round = {
      id: `v${index}`,
      index,
      matchday: matchdayFor(index),
      home,
      away,
      score,
      matrix,
      timeline: goalTimeline(rng, score),
      markets: marketsFromMatrix(matrix),
      startAt,
      kickoffAt: startAt + VIRTUAL.bettingMs,
      endAt: startAt + VIRTUAL.bettingMs + VIRTUAL.liveMs,
      cycleEndsAt: startAt + VIRTUAL.cycleMs,
      /** Pubblicato all'apertura: impegna l'esito prima delle puntate. */
      commitment: sha256(roundSeed),
      roundSeed,
    };

    this.rounds.set(index, round);
    if (this.rounds.size > 80) {
      const oldest = Math.min(...[...this.rounds.keys()]);
      this.rounds.delete(oldest);
    }
    return round;
  }

  phaseOf(round, now = Date.now()) {
    if (now < round.kickoffAt) return 'betting';
    if (now < round.endAt) return 'live';
    return 'settled';
  }

  minuteOf(round, now = Date.now()) {
    if (now < round.kickoffAt) return 0;
    if (now >= round.endAt) return 90;
    return Math.min(90, Math.floor(((now - round.kickoffAt) / VIRTUAL.liveMs) * 90));
  }

  scoreAt(round, minute) {
    let home = 0;
    let away = 0;
    for (const g of round.timeline) {
      if (g.minute > minute) break;
      if (g.team === 'home') home += 1;
      else away += 1;
    }
    return { home, away };
  }

  /** Squadre nella forma che il client usa (nomi, sigle, colori maglia). */
  #teamsOf(round) {
    return {
      home: {
        id: round.home.id,
        name: round.home.name,
        short: round.home.short,
        color: round.home.color,
        shorts: round.home.shorts,
      },
      away: {
        id: round.away.id,
        name: round.away.name,
        short: round.away.short,
        color: round.away.color,
        shorts: round.away.shorts,
      },
    };
  }

  /** Un evento prenotabile: la partita in corso e quelle gia' programmate. */
  #eventView(round, now) {
    const phase = this.phaseOf(round, now);
    return {
      id: round.id,
      phase,
      matchday: round.matchday,
      minute: this.minuteOf(round, now),
      score: phase === 'settled'
        ? round.score
        : this.scoreAt(round, this.minuteOf(round, now)),
      teams: this.#teamsOf(round),
      markets: this.#publicMarkets(round),
      startsAt: round.startAt,
      kickoffAt: round.kickoffAt,
      endsAt: round.endAt,
      cycleEndsAt: round.cycleEndsAt,
    };
  }

  /**
   * Round su cui si puo' puntare: quello corrente e i due gia' programmati
   * dopo (le scommesse sui prossimi eventi si aprono in anticipo).
   */
  roundForBet(id, now = Date.now()) {
    const m = /^v(\d+)$/.exec(String(id ?? ''));
    if (!m) return null;
    const index = Number(m[1]);
    const current = this.indexAt(now);
    if (!Number.isFinite(index) || index < current || index > current + 2) return null;
    return this.#round(index);
  }

  /**
   * Vista pubblica della partita. Il punteggio finale compare solo a fine
   * partita: durante il gioco il client vede solo i gol gia' avvenuti.
   */
  publicState(round, now = Date.now()) {
    const phase = this.phaseOf(round, now);
    const minute = this.minuteOf(round, now);
    const score = phase === 'settled' ? round.score : this.scoreAt(round, minute);
    const next = this.#round(round.index + 1);

    return {
      id: round.id,
      index: round.index,
      matchday: round.matchday,
      phase,
      minute,
      score,
      teams: this.#teamsOf(round),
      markets: this.#publicMarkets(round),
      // evento in corso + i due programmati: si puo' puntare anche su quelli
      events: [0, 1, 2].map((i) => this.#eventView(this.#round(round.index + i), now)),
      startsAt: round.startAt,
      kickoffAt: round.kickoffAt,
      endsAt: round.endAt,
      cycleEndsAt: round.cycleEndsAt,
      commitment: round.commitment,
      nextStartsAt: next.startAt,
      serverNow: now,
      // solo a partita chiusa: esito, seme rivelato, prossima partita
      final: phase === 'settled'
        ? {
          score: round.score,
          roundSeed: round.roundSeed,
          winners: winnersFor(round.score),
          nextInMs: Math.max(0, round.cycleEndsAt - now),
        }
        : null,
    };
  }

  /**
   * Le probabilita' del modello restano sul server: al client servono solo
   * etichetta e quota (dalle due si ricava il margine, quindi l'RTP).
   */
  #publicMarkets(round) {
    const out = {};
    for (const [key, group] of Object.entries(round.markets)) {
      out[key] = {
        name: group.name,
        selections: group.selections.map(({ key: k, label, odds }) => {
          const maxStakeCents = this.maxStakeFor(round.id, `${key}:${k}`, odds);
          return {
            key: k,
            label,
            odds,
            maxStakeCents,
            suspended: maxStakeCents < VIRTUAL.minStakeCents,
          };
        }),
      };
    }
    return out;
  }

  /** La selezione esiste in quel mercato? Restituisce la quota ufficiale. */
  selectionOf(round, market, selection) {
    const group = round.markets[market];
    if (!group) return null;
    const found = group.selections.find((s) => s.key === selection);
    if (!found) return null;
    return { market, selection: found.key, label: found.label, oddsX1000: found.odds };
  }

  /** ── rischio del banco ────────────────────────────────────────────────────
   * Ogni puntata aggiunge incasso e una vincita potenziale su quella selezione.
   * Da qui escono i limiti d'importo per selezione (e la sospensione quando il
   * tetto e' raggiunto): il banco non resta mai esposto oltre il configurato.
   */
  #exposureOf(roundId) {
    let exp = this.exposure.get(roundId);
    if (!exp) {
      exp = { collectedCents: 0, payout: new Map() };
      this.exposure.set(roundId, exp);
      if (this.exposure.size > 60) this.exposure.delete([...this.exposure.keys()][0]);
    }
    return exp;
  }

  registerBet(roundId, key, stakeCents, oddsX1000) {
    const exp = this.#exposureOf(roundId);
    exp.collectedCents += stakeCents;
    const payout = Math.round((stakeCents * oddsX1000) / 1000);
    exp.payout.set(key, (exp.payout.get(key) ?? 0) + payout);
  }

  /** Quanto si puo' ancora puntare su questa selezione senza sfondare i tetti. */
  maxStakeFor(roundId, key, oddsX1000) {
    const exp = this.exposure.get(roundId);
    const collected = exp?.collectedCents ?? 0;
    const already = exp?.payout.get(key) ?? 0;
    const perEuro = Math.max(0.101, oddsX1000 / 1000);
    const share = VIRTUAL.maxLiabilityShare;

    // vincita potenziale totale di questa selezione dopo la nuova puntata
    const roomAbs = VIRTUAL.maxPayoutPerRoundCents - already;
    const base = Math.max(collected, VIRTUAL.liabilityFloorCents);
    const roomRel = base * share - already;

    const caps = [roomAbs / perEuro];
    if (roomRel < 0) caps.push(0);
    else if (perEuro > share) caps.push(roomRel / (perEuro - share));

    const max = Math.min(VIRTUAL.maxStakeCents, ...caps);
    return Math.max(0, Math.floor(max));
  }

  releaseExposure(roundId) {
    this.exposure.delete(roundId);
  }

  /** Segna il round come pagato: il settlement gira una volta sola. */
  claimSettlement(roundId) {
    if (this.paid.has(roundId)) return false;
    this.paid.add(roundId);
    if (this.paid.size > 200) this.paid.delete([...this.paid][0]);
    return true;
  }

  releaseSettlement(roundId) {
    this.paid.delete(roundId);
  }
}
