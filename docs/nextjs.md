# Mettere i giochi nel tuo sito Next.js

Sono due pezzi separati, e resta così anche dentro il tuo sito:

| Pezzo | Dove gira | Cosa fa |
|---|---|---|
| **Gioco** (cartella `dist/`) | statico, su un tuo dominio o dentro una cartella del sito | disegna i rulli / l'aereo, manda le richieste |
| **API** (`server/`) | processo Node (Render/Fly/Railway/VPS) | decide giri, vincite, crash, saldo della sessione |
| **Wallet** | **il tuo**, nel tuo sito | il gioco non lo tocca mai: riceve solo il saldo della sessione |

Il gioco non crea conti né movimenti sul tuo sportsbook: apre una sessione con
il saldo che gli passa il tuo backend e gioca quello. Se vuoi che ogni puntata
sposti soldi veri, si collega il tuo wallet con due chiamate (vedi in fondo).

---

## 1. Il tuo backend apre la sessione

Server-to-server, firmato con `OPERATOR_SECRET` (HMAC di `playerRef:timestamp`).

```js
// app/api/play/route.js — Next App Router
import crypto from 'node:crypto';

const GAME_API = process.env.GAME_API_URL;          // es. https://api-giochi.tuosito.com
const SECRET = process.env.GAME_OPERATOR_SECRET;

export async function POST(req) {
  const { playerRef, game } = await req.json();

  const ts = Math.floor(Date.now() / 1000);
  const signature = crypto.createHmac('sha256', SECRET).update(`${playerRef}:${ts}`).digest('hex');

  const res = await fetch(`${GAME_API}/api/operator/session`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-operator-ts': String(ts),
      'x-operator-signature': signature,
    },
    // balanceCents = quanto di quel giocatore va nella sessione del gioco
    body: JSON.stringify({ playerRef, game, balanceCents: 50000 }),
  });

  if (!res.ok) return Response.json({ error: 'game session failed' }, { status: 502 });
  const session = await res.json();      // { sessionId, launchToken, ... }
  return Response.json({ launchToken: session.launchToken, sessionId: session.sessionId });
}
```

`launchToken` è firmato e scade in 15 minuti. Il reload della pagina **non**
crea una sessione nuova (quindi non azzera il saldo): se il token è scaduto,
richiama questo endpoint.

**File pronti**: [`examples/nextjs/`](../examples/nextjs/README.md) ha già il
componente TypeScript (`components/VirtualFootball.tsx`), la route handler
firmata (`app/api/virtual/launch/route.ts`) e l'helper server
(`lib/game-client.ts`). Copiali e cambia solo `playerRef`.

> Il virtual football ha layout **verticale 9:16 (720×1400)**: mettilo in una
> colonna `max-width: 460px` con `aspect-ratio: 720 / 1400`, non a tutta
> larghezza. Le slot e Aviator funzionano nella stessa iframe.

## 2. La pagina Next monta il gioco

```jsx
// app/gioco/[game]/page.jsx
'use client';
import { useEffect, useRef, useState } from 'react';

export default function GamePage({ params }) {
  const [launch, setLaunch] = useState(null);
  const [balance, setBalance] = useState(null);
  const frame = useRef(null);

  useEffect(() => {
    fetch('/api/play', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ playerRef: 'player-123', game: params.game }),
    }).then((r) => r.json()).then((d) => setLaunch(d.launchToken));
  }, [params.game]);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== location.origin && e.origin !== process.env.NEXT_PUBLIC_GAME_ORIGIN) return;
      const msg = e.data;
      if (msg?.source !== 'slot') return;
      if (msg.type === 'balance') setBalance(msg.cents);     // aggiorna il tuo header
      if (msg.type === 'exit') history.back();               // il gioco chiede di uscire
      if (msg.type === 'error') console.warn(msg.message);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (!launch) return <p>Caricamento…</p>;

  // il gioco può stare sullo stesso dominio (cartella /slot/) o su un sottodominio
  const src = `${process.env.NEXT_PUBLIC_GAME_URL}/?embed=1&game=${params.game}`
    + `&launch=${encodeURIComponent(launch)}&origin=${encodeURIComponent(location.origin)}`;

  return <iframe ref={frame} src={src} className="h-[100dvh] w-full border-0" allow="autoplay" />;
}
```

Messaggi che ricevi (tutti con `source: 'slot'`):

| `type` | payload | quando |
|---|---|---|
| `ready` | `{ game, sessionId, balanceCents }` | gioco montato |
| `balance` | `{ cents }` | dopo ogni giro / decollo / incasso |
| `exit` | — | il giocatore ha toccato la freccia indietro |
| `error` | `{ message }` | avvio fallito |

## 3. Gli asset e il percorso

- **Sottodominio** (`https://giochi.tuosito.com`): build normale, `npm run build`, pubblichi `dist/`.
- **Cartella del sito** (`https://tuosito.com/slot/`): `GAME_BASE=slot npm run build`, poi copi `dist/` in `public/slot/` del progetto Next. Gli asset diventano `/slot/assets/...` da soli.

Se invece delle iframe vuoi montarlo come componente React, si può: copi `dist/assets/` in `public/`, importi `src/main.js` dentro un componente client con `dynamic(..., { ssr: false })`, e sistemi le stesse chiamate `/api/*` con un `rewrite` di Next verso l'API. Costa di più in manutenzione (ciclo di vita del canvas, CSS, bundle) e non dà nulla in più.

## 4. Variabili d'ambiente

Sul server del gioco:

```
OPERATOR_SECRET=<segreto condiviso col tuo backend>
ALLOW_DEMO=false            # niente sessioni demo in produzione
DATABASE_URL=<postgres>     # persistenza di sessioni e giocate
PORT=3001
```

Nel sito Next: `GAME_API_URL`, `GAME_OPERATOR_SECRET` (server), `NEXT_PUBLIC_GAME_URL` (browser).

## 5. Se vuoi che il wallet sia quello vero, puntata per puntata

Oggi il gioco tiene il saldo **dentro la sessione**: il tuo wallet resta fuori e
non si muove. Per far muovere i soldi veri servono due endpoint sul tuo lato:

```
POST /wallet/debit   { playerRef, amountCents, ref }   -> { ok, balanceCents }
POST /wallet/credit  { playerRef, amountCents, ref }   -> { ok, balanceCents }
```

con `ref` = id idempotente del giro/round (già generato dal gioco), e il saldo
letto dal tuo wallet invece che dalla sessione. Quando mi dai URL e forma
dell'autenticazione, collego i tre punti (spin, decollo, incasso) e il saldo
mostrato diventa il tuo.

## 6. Dove si cambiano i dettagli

| Cosa | File |
|---|---|
| testi, colori, tema per gioco | `src/config.js` (`THEMES`), `src/game.js`, `src/crash.js` |
| puntate disponibili / limite massimo (slot, crash) | `src/config.js` + `server/index.js` (`BET_OPTIONS`, `MAX_SPIN_CENTS`) |
| importo libero del virtual (min/max/step) | `server/virtual/math.js` (`minStakeCents`, `maxStakeCents`, `stakeStepCents`) |
| matematica slot (RTP, paytable, strisce) | `server/games/*.js` + `node tools/tune.js <gioco> <rtp>` |
| crash game (margine, crescita, incasso minimo) | `server/crash/math.js` |
| layout della lobby | `src/lobby.js`, `src/style.css` |
