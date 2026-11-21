# Virtual football dentro il tuo Next.js

Tre file e due variabili d'ambiente: il gioco gira sul server di gioco, la tua
pagina Next.js lo apre in una sessione firmata. **Il segreto non arriva mai al
browser** e il wallet del tuo sito non viene toccato: la sessione di gioco ha il
saldo che decidi tu al lancio.

## 1. Copia i file nel tuo progetto Next (App Router)

```
lib/game-client.ts                  → nel tuo lib/   (server: firma HMAC + sessione)
app/api/virtual/launch/route.ts     → route handler  (il browser chiama questa)
components/VirtualFootball.tsx      → componente client con l'iframe
app/virtual/page.tsx                → pagina di esempio
```

## 2. Variabili d'ambiente (solo server)

```bash
GAME_ORIGIN=http://localhost:3001        # dove gira il server di gioco
OPERATOR_SECRET=cambia-questo-segreto    # lo stesso OPERATOR_SECRET del server di gioco
```

`OPERATOR_SECRET` deve stare solo in `.env.local` (o nel pannello del tuo
hosting): non metterlo in `NEXT_PUBLIC_*`.

## 3. Sostituisci l'utente

In `app/api/virtual/launch/route.ts` c'è `playerRef = 'demo-player-1'`: metti
l'id del tuo utente (NextAuth, cookie, Supabase…). Deve essere **stabile**,
perché è la chiave di saldo e storico delle sue giocate.

Se vuoi che la sessione di gioco parta con un saldo preciso:

```ts
const session = await createOperatorSession({
  playerRef,
  game: 'vfootball',
  balanceCents: 10000, // 100,00 €
});
```

## 4. Usa il componente

```tsx
import VirtualFootball from '@/components/VirtualFootball';

<VirtualFootball
  game="vfootball"
  onExit={() => router.push('/')}
/>
```

Il componente ascolta il ponte `postMessage` del gioco:

| messaggio | quando | cosa contiene |
|---|---|---|
| `ready` | gioco montato, sessione aperta | `game`, `sessionId`, `balanceCents` |
| `balance` | dopo ogni puntata o vincita | `cents` |
| `exit` | il giocatore tocca "‹" | — |
| `error` | errore di rete o sessione scaduta | `message` |

Puoi mostrarci il saldo, aggiornare la tua UI, chiudere la pagina.

## Come funziona il giro

```
Browser ──POST /api/virtual/launch──▶ il tuo Next (route handler)
                                        │ firma HMAC(playerRef:ts)
                                        ▼
                          POST ${GAME_ORIGIN}/api/operator/session
                                        │
                                        ▼
                              { sessionId, launchToken, saldo }
Browser ◀── launchToken ────────────────┘
   │
   └─ iframe: ${GAME_ORIGIN}/?embed=1&game=vfootball&launch=…&origin=https://tuosito.it
              └─ il gioco scambia il token con la sessione, niente lobby
```

Il `launchToken` scade in 15 minuti e non contiene denaro né seed: ricaricare la
pagina riapre la stessa sessione (non azzera il saldo).

## Wallet: due modi

1. **Saldo di gioco (quello che c'è adesso)** — al lancio passi `balanceCents`,
   il gioco scala e accredita su quel saldo. Il tuo wallet resta com'è: al
   massimo, quando l'utente esce, riallinei il saldo dal tuo backend.
2. **Wallet unico** — se vuoi che ogni puntata muova il tuo wallet, serve un
   endpoint di addebito/accredito chiamato dal server di gioco: dimmelo e lo
   aggiungo (firma HMAC come sopra, idempotenza per `betId`).

## Note tecniche

- L'iframe ha `sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"`:
  serve per il canvas, il campo 3D e l'input dell'importo.
- Layout del gioco: **verticale 720×1400**. Il componente lo tiene in una colonna
  `max-width: 460px` con `aspect-ratio: 720 / 1400`; se lo metti a tutta pagina
  resta piccolo in mezzo al vuoto.
- Il gioco parla solo con il suo server (`/api/...`): nessuna chiamata al tuo.
- In produzione serve HTTPS su entrambi i domini, altrimenti i cookie e il
  `postMessage` restano bloccati.
