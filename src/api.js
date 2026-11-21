/**
 * Client HTTP. La sessione e' l'unica cosa che vive nel browser: l'id.
 * Saldo, free spins e moltiplicatore arrivano sempre dal server.
 *
 * La sessione e' per gioco: si possono avere due slot aperte senza mischiare
 * stato (un bonus di Nilo non deve comparire nei fruttati).
 */

const KEY_PLAYER = 'slot.player';
const sessionKey = (gameId) => `slot.session.${gameId}`;

const request = async (path, options = {}) => {
  const res = await fetch(path, {
    headers: { 'content-type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error ?? `Errore ${res.status}`);
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
};

const readLocal = (key) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const writeLocal = (key, value) => {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch { /* private mode */ }
};

export const storage = {
  sessionId: (gameId) => readLocal(sessionKey(gameId)),
  setSessionId: (gameId, id) => writeLocal(sessionKey(gameId), id),
  clearSession: (gameId) => writeLocal(sessionKey(gameId), null),

  get playerRef() {
    let v = readLocal(KEY_PLAYER) ?? readLocal('nilo.player');
    if (!v) {
      v = `demo-${Math.random().toString(36).slice(2, 10)}`;
      writeLocal(KEY_PLAYER, v);
    }
    return v;
  },
};

export const api = {
  catalog: () => request('/api/games'),
  config: (gameId) => request(`/api/config/${gameId}`),

  /** Riprende la sessione salvata; se non esiste (o e' stata chiusa) ne crea una. */
  async restoreOrCreate(gameId) {
    const id = storage.sessionId(gameId);
    if (id) {
      try {
        const session = await request(`/api/session/${id}`);
        if (session.gameId === gameId) return session;
      } catch (err) {
        if (err.status !== 404) throw err;
      }
      storage.clearSession(gameId);
    }
    return api.createSession(gameId);
  },

  createSession: async (gameId, clientSeed) => {
    const data = await request('/api/session', {
      method: 'POST',
      body: JSON.stringify({ playerRef: storage.playerRef, game: gameId, clientSeed }),
    });
    storage.setSessionId(gameId, data.sessionId);
    return data;
  },

  spin: (sessionId, betCents, idempotencyKey) => request('/api/spin', {
    method: 'POST',
    body: JSON.stringify({ sessionId, betCents, idempotencyKey }),
  }),

  /** Scambia il launch token dell'operatore con i dati della sessione. */
  launch: (token) => request('/api/launch', {
    method: 'POST',
    body: JSON.stringify({ token }),
  }),

  // ── crash game (Aviator) ─────────────────────────────────────────────
  crashStart: (sessionId, betCents) => request('/api/crash/start', {
    method: 'POST',
    body: JSON.stringify({ sessionId, betCents }),
  }),

  crashState: (sessionId, roundId) => request('/api/crash/state', {
    method: 'POST',
    body: JSON.stringify({ sessionId, roundId }),
  }),

  /** `multiplierX100` = quello che il giocatore aveva a schermo. */
  crashCashout: (sessionId, roundId, multiplierX100) => request('/api/crash/cashout', {
    method: 'POST',
    body: JSON.stringify({ sessionId, roundId, multiplierX100 }),
  }),

  crashSettle: (sessionId, roundId) => request('/api/crash/settle', {
    method: 'POST',
    body: JSON.stringify({ sessionId, roundId }),
  }),

  // ── virtual football ─────────────────────────────────────────────────
  virtualState: (sessionId) => request(`/api/virtual/state?sessionId=${encodeURIComponent(sessionId)}`),

  virtualBet: (sessionId, market, selection, stakeCents, roundId) => request('/api/virtual/bet', {
    method: 'POST',
    body: JSON.stringify({ sessionId, market, selection, stakeCents, roundId }),
  }),

  topUp: (sessionId) => request('/api/demo/topup', {
    method: 'POST',
    body: JSON.stringify({ sessionId }),
  }),

  reveal: (sessionId) => request(`/api/session/${sessionId}/reveal`, {
    method: 'POST',
    body: '{}',
  }),
};

export const newKey = () => (
  globalThis.crypto?.randomUUID?.() ?? `k-${Date.now()}-${Math.random().toString(36).slice(2)}`
);
