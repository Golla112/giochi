/**
 * Launch token: come si passa una sessione dal backend dello sportsbook al
 * browser senza mettere in URL un id che vale come una password.
 *
 * 1. Il backend dell'operatore chiama POST /api/operator/session (firmata con
 *    OPERATOR_SECRET) e riceve `launchToken`.
 * 2. La pagina mette il token nell'URL del gioco: `?embed=1&launch=<token>`.
 * 3. Il gioco lo scambia con `POST /api/launch` e riceve i dati di *quella*
 *    sessione. Il token e' firmato HMAC e scade, non contiene denaro ne' seed.
 */

import crypto from 'node:crypto';

const enc = (obj) => Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');

export function signLaunch(payload, secret, ttlSec = 15 * 60) {
  if (!secret) return null;
  const body = enc({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec });
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyLaunch(token, secret) {
  if (!secret || typeof token !== 'string') return null;
  const [body, sig] = token.split('.');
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
  return data;
}
