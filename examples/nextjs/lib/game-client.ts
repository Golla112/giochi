/**
 * Lato server del tuo Next.js: apre la sessione di gioco firmata.
 *
 * Il segreto (OPERATOR_SECRET) resta qui, nel server: il browser riceve solo
 * il `launchToken`, che scade in 15 minuti e vale per una sola sessione.
 *
 * Firma richiesta dal server di gioco: HMAC-SHA256 hex di `playerRef:timestamp`.
 */

import crypto from 'node:crypto';

const GAME_ORIGIN = (process.env.GAME_ORIGIN ?? 'http://localhost:3001').replace(/\/+$/, '');
const OPERATOR_SECRET = process.env.OPERATOR_SECRET ?? '';

export type OperatorSession = {
  sessionId: string;
  launchToken: string;
  balanceCents: number;
  gameId: string;
};

export const gameOrigin = GAME_ORIGIN;

export function signOperatorHeaders(playerRef: string) {
  if (!OPERATOR_SECRET) throw new Error('OPERATOR_SECRET non impostato');
  const ts = Math.floor(Date.now() / 1000);
  const signature = crypto
    .createHmac('sha256', OPERATOR_SECRET)
    .update(`${playerRef}:${ts}`)
    .digest('hex');
  return { 'x-operator-ts': String(ts), 'x-operator-signature': signature };
}

/**
 * POST /api/operator/session sul server di gioco.
 *
 * `balanceCents` è il saldo con cui parte la sessione di gioco: il gioco lavora
 * su quel saldo e non tocca il wallet del tuo sito. Se vuoi che i due restino
 * allineati, passa qui il saldo che il tuo backend considera disponibile per
 * il gioco.
 */
export async function createOperatorSession({
  playerRef,
  game = 'vfootball',
  balanceCents,
}: {
  playerRef: string;
  game?: string;
  balanceCents?: number;
}): Promise<OperatorSession> {
  const res = await fetch(`${GAME_ORIGIN}/api/operator/session`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...signOperatorHeaders(playerRef),
    },
    body: JSON.stringify({ playerRef, game, balanceCents }),
    cache: 'no-store',
  });

  const data = (await res.json().catch(() => ({}))) as Partial<OperatorSession> & { error?: string };
  if (!res.ok || !data.launchToken) {
    throw new Error(data.error ?? `Sessione di gioco non disponibile (HTTP ${res.status})`);
  }
  return data as OperatorSession;
}
