'use client';

/**
 * Componente che mette il gioco dentro la tua pagina Next.js.
 *
 * - chiede al tuo backend un `launchToken` (sessione firmata, segreto lato server)
 * - monta il gioco in un iframe che occupa lo spazio che gli dai
 * - ascolta il ponte postMessage: saldo aggiornato, uscita, errori
 *
 * Il gioco ha un layout verticale 9:16 (720×1400): lascialo in una colonna,
 * non a tutta larghezza, altrimenti resta piccolo in mezzo al vuoto.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type BridgeMessage =
  | { source: 'slot'; type: 'ready'; game: string; sessionId: string | null; balanceCents: number | null }
  | { source: 'slot'; type: 'balance'; cents: number }
  | { source: 'slot'; type: 'exit' }
  | { source: 'slot'; type: 'error'; message: string };

export type VirtualFootballProps = {
  /** `vfootball`, `aviator` o l'id di una slot del catalogo. */
  game?: string;
  /** Chiamata quando il giocatore tocca la freccia indietro dentro il gioco. */
  onExit?: () => void;
  /** Saldo iniziale della sessione di gioco, in centesimi (opzionale). */
  balanceCents?: number;
  className?: string;
};

export default function VirtualFootball({
  game = 'vfootball',
  onExit,
  balanceCents,
  className,
}: VirtualFootballProps) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [origin, setOrigin] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 1. sessione firmata dal tuo backend
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setError(null);
        const res = await fetch('/api/virtual/launch', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ game, balanceCents }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          launchToken?: string;
          gameOrigin?: string;
          balanceCents?: number;
          error?: string;
        };
        if (!res.ok || !data.launchToken || !data.gameOrigin) {
          throw new Error(data.error ?? `Avvio non riuscito (HTTP ${res.status})`);
        }
        if (cancelled) return;

        const url = new URL(data.gameOrigin);
        url.searchParams.set('embed', '1');
        url.searchParams.set('game', game);
        url.searchParams.set('launch', data.launchToken);
        url.searchParams.set('origin', window.location.origin);

        setOrigin(new URL(data.gameOrigin).origin);
        setBalance(typeof data.balanceCents === 'number' ? data.balanceCents : null);
        setSrc(url.toString());
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Errore di avvio');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [game, balanceCents]);

  // 2. ponte con il gioco: saldo, uscita, errori
  const handleMessage = useCallback(
    (event: MessageEvent) => {
      if (!origin || event.origin !== origin) return;
      const data = event.data as BridgeMessage | null;
      if (!data || data.source !== 'slot') return;

      if (data.type === 'balance') setBalance(data.cents);
      if (data.type === 'ready') setBalance((prev) => data.balanceCents ?? prev);
      if (data.type === 'error') setError(data.message);
      if (data.type === 'exit') {
        onExit?.();
        setSrc(null);
      }
    },
    [origin, onExit],
  );

  useEffect(() => {
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [handleMessage]);

  const balanceLabel = useMemo(
    () => (balance === null ? null : `${(balance / 100).toLocaleString('it-IT', { minimumFractionDigits: 2 })} €`),
    [balance],
  );

  return (
    <div
      className={className}
      style={{
        width: '100%',
        maxWidth: 460,
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      {balanceLabel ? (
        <div
          style={{
            alignSelf: 'flex-end',
            padding: '6px 12px',
            borderRadius: 999,
            background: '#111823',
            border: '1px solid #1f2c3a',
            color: '#18d06a',
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          SALDO {balanceLabel}
        </div>
      ) : null}

      <div style={{ position: 'relative', width: '100%', aspectRatio: '720 / 1400', background: '#080b10', borderRadius: 18, overflow: 'hidden' }}>
        {error ? (
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 24, color: '#ff8b96', textAlign: 'center', fontSize: 15 }}>
            {error}
          </div>
        ) : src ? (
          <iframe
            ref={frameRef}
            src={src}
            title="Virtual football"
            allow="autoplay; fullscreen; clipboard-write"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
          />
        ) : (
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#8b9db0', fontSize: 14 }}>
            Apertura del gioco…
          </div>
        )}
      </div>
    </div>
  );
}
