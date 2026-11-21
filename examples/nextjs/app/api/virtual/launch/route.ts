/**
 * Il browser chiama questa route, la route chiama il server di gioco: così
 * OPERATOR_SECRET non esce mai dal server.
 *
 * Sostituisci `playerRef` con l'id del tuo utente (cookie di sessione,
 * NextAuth, Supabase, quello che usi). Deve essere stabile: è la chiave con
 * cui il gioco tiene saldo e storico.
 */

import { NextResponse } from 'next/server';

import { createOperatorSession, gameOrigin } from '@/lib/game-client';

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { game?: string };

  // TODO: prendi l'utente vero dalla tua sessione.
  const playerRef = 'demo-player-1';
  if (!playerRef) return NextResponse.json({ error: 'Utente non autenticato' }, { status: 401 });

  try {
    const session = await createOperatorSession({
      playerRef,
      game: typeof body.game === 'string' ? body.game : 'vfootball',
      // Il saldo con cui parte la sessione di gioco (in centesimi).
      // Se lo lasci vuoto il server usa il saldo demo configurato lì.
      // balanceCents: 10000,
    });

    return NextResponse.json({
      launchToken: session.launchToken,
      sessionId: session.sessionId,
      balanceCents: session.balanceCents,
      gameOrigin,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Errore di avvio' },
      { status: 502 },
    );
  }
}
