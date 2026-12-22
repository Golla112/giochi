/**
 * Launch token: come si passa una sessione dal backend dello sportsbook al
 * browser senza mettere in URL un id che vale come una password.
 *
 * 1. Il backend dell'operatore chiama POST /api/operator/session (firmata con
 *    OPERATOR_SECRET) e riceve `launchToken`.
 * 2. La pagina mette il token nel fragment dell'URL del gioco
 *    (`?embed=1&game=...&origin=...#launch=<token>`): il fragment non viene
 *    mandato al server né nel Referer.
 * 3. Il gioco lo scambia una sola volta con `POST /api/launch` e riceve i dati
 *    di *quella* sessione più il token di sessione per le chiamate API.
 *    Il token e' firmato HMAC, dura pochi minuti, non contiene denaro ne' seed
 *    e ha un `jti` monouso.
 */

import crypto from 'node:crypto';

const enc = (obj) => Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
const DEFAULT_TTL_SEC = 180;

export function signLaunch(payload, secret, ttlSec = DEFAULT_TTL_SEC) {
  if (!secret) return null;
  const body = enc({
    ...payload,
    jti: crypto.randomUUID(),
    exp: Math.floor(Date.now() / 1000) + ttlSec,
  });
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyLaunch(token, secret) {
  if (!secret || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const want = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(want, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  let data;
  try {
    data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!data?.exp || data.exp * 1000 < Date.now()) return null;
  if (typeof data.jti !== 'string' || data.jti.length < 8) return null;
  if (typeof data.sessionId !== 'string' || !data.sessionId) return null;
  return data;
}
