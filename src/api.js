/**
 * Client HTTP. La sessione e' l'unica cosa che vive nel browser: id + token.
 * Saldo, free spins e moltiplicatore arrivano sempre dal server.
 *
 * La sessione e' per gioco: si possono avere due slot aperte senza mischiare
 * stato (un bonus di Nilo non deve comparire nei fruttati).
 * Il token di sessione viaggia nell'header `x-session-token`: il solo id non
 * basta piu' per usare le API di gioco.
 */

const KEY_PLAYER = 'slot.player';
const sessionKey = (gameId) => `slot.session.${gameId}`;
const tokenKey = (gameId) => `slot.token.${gameId}`;

let sessionToken = null;

const request = async (path, options = {}) => {
  const res = await fetch(path, {
    ...options,
    headers: {
      'content-type': 'application/json',
      ...(sessionToken ? { 'x-session-token': sessionToken } : {}),
      ...(options.headers ?? {}),
    },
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
  token: (gameId) => readLocal(tokenKey(gameId)),
  setToken: (gameId, token) => writeLocal(tokenKey(gameId), token),
  clearSession: (gameId) => {
    writeLocal(sessionKey(gameId), null);
    writeLocal(tokenKey(gameId), null);
  },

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

  /** Riprende la sessione salvata; se non esiste (o non e' piu' valida) ne crea una. */
  async restoreOrCreate(gameId) {
    const id = storage.sessionId(gameId);
    const token = storage.token(gameId);
    if (id && token) {
      sessionToken = token;
      try {
        const session = await request(`/api/session/${id}`);
        if (session.gameId === gameId) return session;
      } catch (err) {
        if (err.status !== 404 && err.status !== 401) throw err;
      }
    }
    storage.clearSession(gameId);
    sessionToken = null;
    return api.createSession(gameId);
  },

  createSession: async (gameId, clientSeed) => {
    sessionToken = null;
    const data = await request('/api/session', {
      method: 'POST',
      body: JSON.stringify({ playerRef: storage.playerRef, game: gameId, clientSeed }),
    });
    storage.setSessionId(gameId, data.sessionId);
    if (data.sessionToken) {
      sessionToken = data.sessionToken;
      storage.setToken(gameId, data.sessionToken);
    }
    return data;
  },

  spin: (sessionId, betCents, idempotencyKey) => request('/api/spin', {
    method: 'POST',
    body: JSON.stringify({ sessionId, betCents, idempotencyKey }),
  }),

  /** Scambia il launch token dell'operatore con i dati della sessione. */
  launch: async (token) => {
    sessionToken = null;
    const data = await request('/api/launch', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
    // In embed il token di sessione resta solo in memoria (niente localStorage).
    sessionToken = data.sessionToken ?? null;
    return data;
  },

  // ── virtual football ─────────────────────────────────────────────────
  virtualState: (sessionId) => request(`/api/virtual/state?sessionId=${encodeURIComponent(sessionId)}`),

  virtualBet: (sessionId, market, selection, stakeCents, roundId) => request('/api/virtual/bet', {
    method: 'POST',
    body: JSON.stringify({ sessionId, market, selection, stakeCents, roundId }),
  }),

  // ── giochi da tavolo del casinò ──────────────────────────────────────
  casinoState: (game, sessionId) => request(`/api/casino/${game}/state?sessionId=${encodeURIComponent(sessionId)}`),

  casinoStart: (game, sessionId, payload) => request(`/api/casino/${game}/start`, {
    method: 'POST',
    body: JSON.stringify({ sessionId, ...payload }),
  }),

  casinoAction: (game, sessionId, action) => request(`/api/casino/${game}/action`, {
    method: 'POST',
    body: JSON.stringify({ sessionId, action }),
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
