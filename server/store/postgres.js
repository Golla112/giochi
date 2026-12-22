/**
 * Store Postgres: stato di gioco persistente e transazionale.
 *
 * Ogni spin gira in una transazione con `SELECT ... FOR UPDATE` su sessione e
 * giocatore: due richieste concorrenti non possono spendere due volte lo
 * stesso saldo ne' consumare due volte lo stesso free spin.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';

import { config } from '../config.js';
import { httpError } from '../errors.js';
import { createRng } from '../game/rng.js';
import { newSessionSecrets, noBonus, playSpin, spinPayload } from '../game/service.js';
import { newServerSeed, seedHash } from '../game/rng.js';

const { Pool } = pg;

const toSession = (row) => ({
  id: row.id,
  playerId: row.player_id,
  game: row.game_id ?? 'nilo',
  serverSeed: row.server_seed,
  serverSeedHash: row.server_seed_hash,
  clientSeed: row.client_seed,
  nonce: Number(row.nonce),
  betCents: row.bet_cents,
  revealed: row.revealed,
  accessToken: row.access_token ?? null,
});

const toBonus = (row) => (row.bonus_id
  ? {
    id: row.bonus_id,
    active: row.bonus_active,
    spinsRemaining: row.spins_remaining,
    spinsTotal: row.spins_total,
    multiplier: row.win_multiplier,
    winTotalCents: Number(row.win_total_cents),
    triggeredBy: row.triggered_by,
  }
  : noBonus());

export class PostgresStore {
  constructor() {
    this.pool = new Pool({
      connectionString: config.databaseUrl,
      ssl: config.databaseSsl ? { rejectUnauthorized: false } : false,
      max: 8,
    });
  }

  async init() {
    const schema = fs.readFileSync(path.join(process.cwd(), 'sql', 'schema.sql'), 'utf8');
    await this.pool.query(schema);
  }

  async #player(playerRef, startingBalanceCents) {
    const { rows } = await this.pool.query(
      `INSERT INTO players (player_ref, balance_cents)
       VALUES ($1, $2)
       ON CONFLICT (player_ref) DO UPDATE SET player_ref = EXCLUDED.player_ref
       RETURNING id, player_ref, balance_cents, currency`,
      [playerRef, startingBalanceCents],
    );
    return rows[0];
  }

  async openSession({ playerRef, clientSeed, startingBalanceCents, game = 'nilo' }) {
    const player = await this.#player(playerRef, startingBalanceCents);

    const existing = await this.pool.query(
      `SELECT id, access_token FROM game_sessions
        WHERE player_id = $1 AND revealed = false AND game_id = $2
        ORDER BY created_at DESC LIMIT 1`,
      [player.id, game],
    );

    if (existing.rowCount > 0) {
      if (!existing.rows[0].access_token) {
        await this.pool.query(
          'UPDATE game_sessions SET access_token = $2 WHERE id = $1',
          [existing.rows[0].id, crypto.randomBytes(24).toString('hex')],
        );
      }
      return this.load(existing.rows[0].id);
    }

    const secrets = newSessionSecrets(clientSeed);
    const { rows } = await this.pool.query(
      `INSERT INTO game_sessions
         (id, player_id, game_id, server_seed, server_seed_hash, client_seed, bet_cents, access_token)
       VALUES ($1, $2, $3, $4, $5, $6, 200, $7)
       RETURNING *`,
      [
        crypto.randomUUID(), player.id, game, secrets.serverSeed, secrets.serverSeedHash,
        secrets.clientSeed, crypto.randomBytes(24).toString('hex'),
      ],
    );
    return this.load(rows[0].id);
  }

  async load(sessionId) {
    const { rows } = await this.pool.query(
      `SELECT s.*, p.player_ref, p.balance_cents, p.currency,
              p.total_bet_cents, p.total_win_cents,
              b.id AS bonus_id, b.active AS bonus_active, b.spins_remaining,
              b.spins_total, b.win_multiplier, b.win_total_cents, b.triggered_by
         FROM game_sessions s
         JOIN players p ON p.id = s.player_id
         LEFT JOIN bonus_sessions b ON b.game_session_id = s.id AND b.active
        WHERE s.id = $1`,
      [sessionId],
    );
    if (rows.rowCount === 0) throw httpError(404, 'Sessione non trovata');
    const row = rows[0];
    return {
      session: toSession(row),
      player: {
        id: row.player_id,
        playerRef: row.player_ref,
        balanceCents: Number(row.balance_cents),
        currency: row.currency,
        totalBetCents: Number(row.total_bet_cents ?? 0),
        totalWinCents: Number(row.total_win_cents ?? 0),
      },
      bonus: toBonus(row),
    };
  }

  async spin(sessionId, { betCents, idempotencyKey }) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const { rows } = await client.query(
        `SELECT s.*, p.player_ref, p.balance_cents, p.currency,
                p.total_bet_cents, p.total_win_cents,
                b.id AS bonus_id, b.active AS bonus_active, b.spins_remaining,
                b.spins_total, b.win_multiplier, b.win_total_cents, b.triggered_by
           FROM game_sessions s
           JOIN players p ON p.id = s.player_id
           LEFT JOIN bonus_sessions b ON b.game_session_id = s.id AND b.active
          WHERE s.id = $1
          FOR UPDATE OF s, p`,
        [sessionId],
      );
      if (rows.rowCount === 0) throw httpError(404, 'Sessione non trovata');
      const row = rows[0];

      const duplicate = await client.query(
        'SELECT result FROM spins WHERE session_id = $1 AND idempotency_key = $2',
        [sessionId, idempotencyKey],
      );
      if (duplicate.rowCount > 0) {
        const cached = duplicate.rows[0].result;
        cached.balanceCents = Number(row.balance_cents);
        await client.query('COMMIT');
        return cached;
      }

      const session = toSession(row);
      const bonus = toBonus(row);
      const balance = Number(row.balance_cents);
      const playerTotalBet = Number(row.total_bet_cents ?? 0);
      const playerTotalWin = Number(row.total_win_cents ?? 0);

      if (!bonus.active && betCents > balance) {
        throw httpError(402, 'Saldo insufficiente', 'INSUFFICIENT_FUNDS');
      }

      const netLoss = playerTotalBet - playerTotalWin;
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
      if (r.isFreeSpin) {
        newBonus.winTotalCents -= (originalWinCents - cappedWinCents);
      }

      const newBalance = balance - chargeCents + cappedWinCents;

      await client.query(
        `UPDATE players
            SET balance_cents = $2,
                total_bet_cents = total_bet_cents + $3,
                total_win_cents = total_win_cents + $4
          WHERE id = $1`,
        [row.player_id, newBalance, chargeCents, cappedWinCents],
      );

      await client.query(
        `UPDATE game_sessions
            SET nonce = nonce + 1,
                bet_cents = $2,
                total_bet_cents = total_bet_cents + $3,
                total_win_cents = total_win_cents + $4,
                spins_count = spins_count + 1,
                last_seen_at = now()
          WHERE id = $1`,
        [sessionId, betCents, chargeCents, cappedWinCents],
      );

      let bonusId = bonus.id;
      if (newBonus.active && bonusId) {
        await client.query(
          `UPDATE bonus_sessions
              SET spins_remaining = $2, spins_total = $3, win_multiplier = $4,
                  win_total_cents = $5
            WHERE id = $1`,
          [bonusId, newBonus.spinsRemaining, newBonus.spinsTotal, newBonus.multiplier, newBonus.winTotalCents],
        );
      } else if (newBonus.active) {
        const inserted = await client.query(
          `INSERT INTO bonus_sessions
             (id, game_session_id, spins_remaining, spins_total, win_multiplier, win_total_cents, triggered_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id`,
          [
            crypto.randomUUID(), sessionId, newBonus.spinsRemaining, newBonus.spinsTotal,
            newBonus.multiplier, newBonus.winTotalCents, newBonus.triggeredBy,
          ],
        );
        bonusId = inserted.rows[0].id;
      } else if (bonusId) {
        await client.query(
          `UPDATE bonus_sessions
              SET active = false, spins_remaining = 0, win_total_cents = $2, closed_at = now()
            WHERE id = $1`,
          [bonusId, newBonus.winTotalCents],
        );
      }

      const payload = spinPayload({
        game,
        r,
        session: { ...session, nonce: session.nonce },
        betCents,
        balanceCents: newBalance,
        bonus: newBonus,
      });

      await client.query(
        `INSERT INTO spins
           (session_id, bonus_id, idempotency_key, nonce, bet_cents, win_cents,
            is_free_spin, multiplier, grid, result)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          sessionId, bonusId, idempotencyKey, session.nonce, betCents, r.winCents,
          r.isFreeSpin, r.multiplier, JSON.stringify(r.grid), JSON.stringify(payload),
        ],
      );

      await client.query('COMMIT');
      return payload;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async setBet(sessionId, betCents) {
    await this.pool.query('UPDATE game_sessions SET bet_cents = $2 WHERE id = $1', [sessionId, betCents]);
  }

  /** Rivela il server seed vecchio e ne installa subito uno nuovo segreto. */
  async reveal(sessionId) {
    const nextSeed = newServerSeed();
    const nextHash = seedHash(nextSeed);
    const { rows } = await this.pool.query(
      `WITH old AS (
         SELECT id, server_seed, server_seed_hash, client_seed, nonce, spins_count
           FROM game_sessions WHERE id = $1 FOR UPDATE
       ), upd AS (
         UPDATE game_sessions
            SET server_seed = $2, server_seed_hash = $3, last_seen_at = now()
          WHERE id = $1
         RETURNING server_seed_hash
       )
       SELECT old.server_seed, old.server_seed_hash, old.client_seed, old.nonce,
              old.spins_count, (SELECT server_seed_hash FROM upd) AS next_hash
         FROM old`,
      [sessionId, nextSeed, nextHash],
    );
    if (rows.rowCount === 0) throw httpError(404, 'Sessione non trovata');
    const r = rows[0];
    return {
      serverSeed: r.server_seed,
      serverSeedHash: r.server_seed_hash,
      clientSeed: r.client_seed,
      nonce: Number(r.nonce),
      spins: r.spins_count,
      nextServerSeedHash: r.next_hash,
    };
  }

  // ── virtual football ────────────────────────────────────────────────
  async placeVirtualBet(sessionId, { id, roundId, market, selection, label, oddsX1000, stakeCents }) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `SELECT s.id, s.player_id, p.balance_cents FROM game_sessions s
           JOIN players p ON p.id = s.player_id
          WHERE s.id = $1 FOR UPDATE`,
        [sessionId],
      );
      if (rows.rowCount === 0) throw httpError(404, 'Sessione non trovata');

      const s = rows[0];
      const balance = Number(s.balance_cents);
      if (stakeCents > balance) throw httpError(402, 'Saldo insufficiente', 'INSUFFICIENT_FUNDS');

      await client.query(
        `INSERT INTO virtual_bets (id, session_id, round_id, market, selection, label, odds_x1000, stake_cents)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [id, sessionId, roundId, market, selection, label, oddsX1000, stakeCents],
      );
      await client.query('UPDATE players SET balance_cents = balance_cents - $2 WHERE id = $1', [s.player_id, stakeCents]);
      await client.query(
        `UPDATE game_sessions
            SET total_bet_cents = total_bet_cents + $2, last_seen_at = now()
          WHERE id = $1`,
        [sessionId, stakeCents],
      );
      await client.query('COMMIT');

      return {
        bet: { id, sessionId, roundId, market, selection, label, oddsX1000, stakeCents, winCents: 0, status: 'open', createdAt: Date.now() },
        balanceCents: balance - stakeCents,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async virtualBets(sessionId, roundId = null) {
    const { rows } = await this.pool.query(
      `SELECT * FROM virtual_bets
        WHERE session_id = $1 AND ($2::text IS NULL OR round_id = $2)
        ORDER BY created_at, id`,
      [sessionId, roundId],
    );
    return rows.map((r) => ({
      id: r.id,
      sessionId: r.session_id,
      roundId: r.round_id,
      market: r.market,
      selection: r.selection,
      label: r.label,
      oddsX1000: Number(r.odds_x1000),
      stakeCents: Number(r.stake_cents),
      winCents: Number(r.win_cents),
      status: r.status,
      createdAt: new Date(r.created_at).getTime(),
    }));
  }

  async virtualOpenBets(roundId) {
    const { rows } = await this.pool.query(
      `SELECT * FROM virtual_bets WHERE round_id = $1 AND status = 'open'`,
      [roundId],
    );
    return rows.map((r) => ({
      id: r.id,
      sessionId: r.session_id,
      roundId: r.round_id,
      market: r.market,
      selection: r.selection,
      label: r.label,
      oddsX1000: Number(r.odds_x1000),
      stakeCents: Number(r.stake_cents),
      winCents: 0,
      status: 'open',
      createdAt: new Date(r.created_at).getTime(),
    }));
  }

  async finishVirtualBet(betId, { winCents, status }) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `SELECT b.*, s.player_id FROM virtual_bets b
           JOIN game_sessions s ON s.id = b.session_id
          WHERE b.id = $1 FOR UPDATE`,
        [betId],
      );
      if (rows.rowCount === 0) throw httpError(404, 'Puntata non trovata');
      const b = rows[0];
      if (b.status !== 'open') {
        await client.query('COMMIT');
        return { bet: { id: betId, status: b.status, winCents: Number(b.win_cents) }, balanceCents: null };
      }

      await client.query(
        `UPDATE virtual_bets SET status = $2, win_cents = $3, settled_at = now() WHERE id = $1`,
        [betId, status, winCents],
      );

      let balanceCents = null;
      if (winCents > 0) {
        const upd = await client.query(
          'UPDATE players SET balance_cents = balance_cents + $2 WHERE id = $1 RETURNING balance_cents',
          [b.player_id, winCents],
        );
        balanceCents = Number(upd.rows[0].balance_cents);
        await client.query(
          'UPDATE game_sessions SET total_win_cents = total_win_cents + $2 WHERE id = $1',
          [b.session_id, winCents],
        );
      } else {
        const bal = await client.query('SELECT balance_cents FROM players WHERE id = $1', [b.player_id]);
        balanceCents = Number(bal.rows[0].balance_cents);
      }

      await client.query('COMMIT');
      return {
        bet: { id: betId, status, winCents },
        balanceCents,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // ── giochi da tavolo (blackjack, baccarat, roulette, sette e mezzo) ────
  async casinoDebit(sessionId, cents) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `SELECT s.id, s.player_id, p.balance_cents
           FROM game_sessions s JOIN players p ON p.id = s.player_id
          WHERE s.id = $1 FOR UPDATE OF s, p`,
        [sessionId],
      );
      if (rows.rowCount === 0) throw httpError(404, 'Sessione non trovata');
      const balance = Number(rows[0].balance_cents);
      if (cents > balance) throw httpError(402, 'Saldo insufficiente', 'INSUFFICIENT_FUNDS');
      await client.query(
        `UPDATE players
            SET balance_cents = balance_cents - $2,
                total_bet_cents = total_bet_cents + $2
          WHERE id = $1`,
        [rows[0].player_id, cents],
      );
      await client.query(
        `UPDATE game_sessions
            SET total_bet_cents = total_bet_cents + $2, last_seen_at = now()
          WHERE id = $1`,
        [sessionId, cents],
      );
      await client.query('COMMIT');
      return balance - cents;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async casinoCredit(sessionId, cents) {
    if (cents <= 0) {
      const { rows } = await this.pool.query(
        `SELECT p.balance_cents FROM game_sessions s
           JOIN players p ON p.id = s.player_id WHERE s.id = $1`,
        [sessionId],
      );
      if (rows.rowCount === 0) throw httpError(404, 'Sessione non trovata');
      return Number(rows[0].balance_cents);
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `SELECT s.id, s.player_id, p.balance_cents
           FROM game_sessions s JOIN players p ON p.id = s.player_id
          WHERE s.id = $1 FOR UPDATE OF s, p`,
        [sessionId],
      );
      if (rows.rowCount === 0) throw httpError(404, 'Sessione non trovata');
      await client.query(
        `UPDATE players
            SET balance_cents = balance_cents + $2,
                total_win_cents = total_win_cents + $2
          WHERE id = $1`,
        [rows[0].player_id, cents],
      );
      await client.query(
        `UPDATE game_sessions
            SET total_win_cents = total_win_cents + $2, last_seen_at = now()
          WHERE id = $1`,
        [sessionId, cents],
      );
      await client.query('COMMIT');
      return Number(rows[0].balance_cents) + cents;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async casinoFirstPlay(sessionId, game) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `SELECT s.player_id, p.casino_played
           FROM game_sessions s JOIN players p ON p.id = s.player_id
          WHERE s.id = $1 FOR UPDATE OF p`,
        [sessionId],
      );
      if (rows.rowCount === 0) throw httpError(404, 'Sessione non trovata');
      const playerId = rows[0].player_id;
      const played = String(rows[0].casino_played ?? '').split(',').map((x) => x.trim()).filter(Boolean);
      const first = !played.includes(game);
      if (first) {
        played.push(game);
        await client.query('UPDATE players SET casino_played = $2 WHERE id = $1', [playerId, played.join(',')]);
      }
      await client.query('COMMIT');
      return first;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async topUp(playerId, balanceCents) {
    const { rows } = await this.pool.query(
      'UPDATE players SET balance_cents = $2 WHERE id = $1 RETURNING balance_cents',
      [playerId, balanceCents],
    );
    return Number(rows[0].balance_cents);
  }
}
