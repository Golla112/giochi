-- Nilo d'Oro — schema Postgres.
-- Lo stato di gioco vive QUI, non nel browser: chi ricarica la pagina riprende
-- esattamente dal punto in cui era (free spins e moltiplicatore inclusi).

CREATE TABLE IF NOT EXISTS players (
  id            BIGSERIAL PRIMARY KEY,
  player_ref    TEXT        NOT NULL UNIQUE,
  balance_cents BIGINT      NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
  currency      TEXT        NOT NULL DEFAULT 'EUR',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_sessions (
  id               UUID PRIMARY KEY,
  player_id        BIGINT      NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  game_id          TEXT        NOT NULL DEFAULT 'nilo',
  server_seed      TEXT        NOT NULL,
  server_seed_hash TEXT        NOT NULL,
  client_seed      TEXT        NOT NULL,
  nonce            BIGINT      NOT NULL DEFAULT 0,
  revealed         BOOLEAN     NOT NULL DEFAULT false,
  bet_cents        INTEGER     NOT NULL DEFAULT 200,
  total_bet_cents  BIGINT      NOT NULL DEFAULT 0,
  total_win_cents  BIGINT      NOT NULL DEFAULT 0,
  spins_count      INTEGER     NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS game_sessions_player ON game_sessions (player_id, created_at DESC);

-- Cataloghi aggiunti dopo la prima installazione dello schema.
ALTER TABLE game_sessions ADD COLUMN IF NOT EXISTS game_id TEXT NOT NULL DEFAULT 'nilo';

-- Una sessione bonus attiva per partita. spins_remaining e win_multiplier sono
-- la fonte di verita': il client non li calcola, li riceve.
CREATE TABLE IF NOT EXISTS bonus_sessions (
  id               UUID PRIMARY KEY,
  game_session_id  UUID        NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
  active           BOOLEAN     NOT NULL DEFAULT true,
  spins_remaining  INTEGER     NOT NULL,
  spins_total      INTEGER     NOT NULL,
  win_multiplier   INTEGER     NOT NULL,
  win_total_cents  BIGINT      NOT NULL DEFAULT 0,
  triggered_by     INTEGER     NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at        TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS bonus_sessions_one_active
  ON bonus_sessions (game_session_id) WHERE active;

CREATE TABLE IF NOT EXISTS spins (
  id               BIGSERIAL PRIMARY KEY,
  session_id       UUID        NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
  bonus_id         UUID        REFERENCES bonus_sessions(id) ON DELETE SET NULL,
  idempotency_key  TEXT        NOT NULL,
  nonce            BIGINT      NOT NULL,
  bet_cents        INTEGER     NOT NULL,
  win_cents        BIGINT      NOT NULL,
  is_free_spin     BOOLEAN     NOT NULL DEFAULT false,
  multiplier       INTEGER     NOT NULL DEFAULT 1,
  grid             JSONB       NOT NULL,
  result           JSONB       NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (session_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS spins_session ON spins (session_id, id DESC);

-- Crash game (Aviator): il punto di crash e' deciso al decollo e non cambia piu'.
-- cashed_x100 NULL = nessun incasso; busted = il round e' volato via.
CREATE TABLE IF NOT EXISTS crash_rounds (
  id               UUID PRIMARY KEY,
  session_id       UUID        NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
  nonce            BIGINT      NOT NULL,
  bet_cents        INTEGER     NOT NULL,
  crash_x100       INTEGER     NOT NULL,
  cashed_x100      INTEGER,
  win_cents        BIGINT      NOT NULL DEFAULT 0,
  settled          BOOLEAN     NOT NULL DEFAULT false,
  busted           BOOLEAN     NOT NULL DEFAULT false,
  crash_revealed   BOOLEAN     NOT NULL DEFAULT false,
  started_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS crash_rounds_session ON crash_rounds (session_id, started_at DESC);

-- Virtual football: le puntate sono legate al round della partita (id tipo `v123`).
-- La quota e' congelata alla giocata: se il modello cambia, la puntata resta.
CREATE TABLE IF NOT EXISTS virtual_bets (
  id           UUID PRIMARY KEY,
  session_id   UUID        NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
  round_id     TEXT        NOT NULL,
  market       TEXT        NOT NULL,
  selection    TEXT        NOT NULL,
  label        TEXT        NOT NULL,
  odds_x1000   INTEGER     NOT NULL,
  stake_cents  INTEGER     NOT NULL,
  win_cents    BIGINT      NOT NULL DEFAULT 0,
  status       TEXT        NOT NULL DEFAULT 'open',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  settled_at   TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS virtual_bets_session ON virtual_bets (session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS virtual_bets_round ON virtual_bets (round_id, status);
