# Slot HTML5 — 100 slot 5×3 e un crash game, pronti da collegare a uno sportsbook

Cento slot complete e un crash game, pensati per il telefono. Le prime otto
sono disegnate a mano; le altre 92 sono generate dal pack (vedi
[Le 100 slot](#le-100-slot)):

| Gioco | Linee | Wild | Scatter | Bonus |
|---|---|---|---|---|
| **Nilo d'Oro** | 20 | Faraone | Libro (3+ = free spins) | 10/12/15 giri ×2/×3/×5 |
| **Frutti Caldi** | 5 | Stella | 7 (paga, nessun giro) | — |
| **L'Aspide di Cleopatra** | 25 | Anubi | Tempio (3+ = free spins) | 10/12/15 giri ×2/×3/×5 |
| **Drago Rosso** | 30 | Perla | Petardo (3+ = free spins) | 10/12/15 giri ×2/×3/×5 |
| **Valhalla** | 15 | Martello | Cerchio runico (3+ = free spins) | 10/12/15 giri ×2/×3/×5 |
| **Abisso** | 10 | Tridente | Vortice (paga, nessun giro) | — |
| **Orbita** | 40 | Nova | Eclissi (3+ = free spins) | 10/12/15 giri ×2/×3/×5 |
| **Zucchero** | 12 | Lecca-lecca | Zucchero filato (3+ = free spins) | 10/12/15 giri ×2/×3/×5 |
| **Aviator** | — | — | — | crash: il moltiplicatore sale, incassa prima che voli via |

Motore matematico con reel strips pesate, RNG provably fair, stato di gioco (free
spins compresi) su Postgres lato server, client PixiJS v8 e audio Howler.

Tutto il caso di gioco è deciso dal backend. Il browser riceve `grid`, `stops`,
vincite e moltiplicatori già calcolati e li mette in scena: non può alterare
nulla, e ricaricando la pagina riprende esattamente da dove era.

Le otto slot sono tarate a **RTP 60,00%**, Aviator a **55,00%**.

**L'RTP non compare da nessuna parte nell'interfaccia**: non nel pannello, non nel
paytable, non nella configurazione che arriva al browser. Il valore resta
interrogabile solo lato operatore (`/api/rtp/:game`).

---

## Le 100 slot

Alle otto slot storiche se ne aggiungono **92 generate** da
`tools/build-pack.js`: stesso motore (5 rulli, 3 righe, RTP analitico esatto),
ma nome, tema, paytable, strisce, numero di linee e asset propri per ogni gioco.

| Mondo | Tema | Giochi |
|---|---|---|
| Corona | corona e gemme | 8 |
| Tuono | fulmini e monete | 8 |
| Olimpo | dei e calici | 8 |
| Egitto | piramidi e faraoni | 8 |
| Frutta | ciliegie e uva | 8 |
| Pirata | teschi e navi | 8 |
| Spazio | pianeti e supernove | 8 |
| Oceano | sirene e abissi | 8 |
| Dolce | caramelle e torte | 8 |
| Giungla | serpenti e tigri | 8 |
| Nordico | runa e martelli | 6 |
| Show | maschere e cabaret | 6 |
| **Totale** | | **92** |

Ogni gioco ha nome commerciale proprio, palette dedicata, scena di fondale
scelta da una rotazione globale (cosi' le copertine vicine non si ripetono),
simboli procedurali (5 icone + 5 carte + wild + scatter), cornice, logo su una
o due righe con kicker e badge promozionale (`PROMO`, `NOVITÀ`, `ESCLUSIVA`,
`TOP`). Fondale, cornice e logo sono generati per ogni singolo gioco.

```bash
npm run assets:pack     # definizioni + taratura RTP + asset dei 92 giochi
node tools/simulate.js --game corona-splendente --spins 200000   # verifica Monte Carlo
node tools/verify.js --game corona-splendente --seed <seed> --client <client> --nonce 0
```

Tutti i 92 giochi sono tarati a **60,0000%** di RTP analitico come le slot
storiche, e come loro sono collegabili al sito con lo stesso embed:
`/?embed=1&game=corona-splendente&launch=<token>`.

---

## Numeri verificati (non stimati a occhio)

L'RTP è calcolato in modo **analitico esatto** (DP sui rulli, nessun
campionamento) dallo stesso codice che gira in produzione:

| Gioco | RTP esatto | RTP Monte Carlo 200k spin | Hit frequency | Bonus |
|---|---|---|---|---|
| Nilo d'Oro | **60,0000%** | 59,44% | 33,95% | 1 su 394 |
| Frutti Caldi | **60,0000%** | 60,13% | 25,00% | — |
| L'Aspide di Cleopatra | **60,0000%** | 60,16% | 36,32% | 1 su 329 |
| Drago Rosso | **60,0000%** | 60,20% | 38,74% | 1 su 450 |
| Valhalla | **60,0000%** | 59,46% | 31,75% | 1 su 489 |
| Abisso | **60,0000%** | 60,04% | 23,16% | — |
| Orbita | **60,0000%** | 60,12% | 43,11% | 1 su 551 |
| Zucchero | **60,0000%** | 59,81% | 27,09% | 1 su 494 |
| Aviator | **55,0000%** (esatto: `1 − edge`) | 54,9–55,1% su 100k round a ogni soglia | 27,5% incassando a 2× | — |

**Su 500 spin l'RTP osservato balla, ed e' normale.** La deviazione standard per
giro va da 1,3 a 2,8 volte la puntata: su 500 spin l'errore attorno al 60% e' di
una decina di punti (una sessione puo' chiudere a 48% o a 72% senza che nulla sia
rotto). Il numero che conta e' quello analitico, ed e' esatto al decimale:

```bash
npm run report                  # 20M spin per ogni gioco, scrive data/rtp-<id>.json
npm run report:cleo             # solo un gioco
npm run report:drago            # idem per Drago Rosso
npm run report:valhalla         # idem per Valhalla
npm run report:abisso           # idem per Abisso
npm run report:orbita           # idem per Orbita
npm run report:zucchero         # idem per Zucchero
npm run simulate -- --game cleo --spins 500     # come si comporta una sessione
npm run simulate -- --game cleo --spins 200000  # qui il 60% si vede
npm run tune -- cleo 0.60       # ricalcola il peso dei Wild per centrare il target
```

---

## Avvio

```bash
npm install
npm run dev          # API su :3001 + Vite su :5173
```

Apri <http://localhost:5173>: c'è la lobby con le tre slot, si tocca la card per
giocare e la freccia `‹` in alto riporta alla lobby. Senza `DATABASE_URL` il
server usa uno store in memoria (comodo per provare, lo stato sparisce al
riavvio).

### Con Postgres (Supabase / Render / Neon)

```bash
cp .env.example .env
# dentro .env: DATABASE_URL=postgresql://...
npm run dev
```

Lo schema (`sql/schema.sql`) viene applicato automaticamente all'avvio: tabelle
`players`, `game_sessions`, `bonus_sessions`, `spins`.

Build di produzione:

```bash
npm run build        # genera dist/
npm start            # Express serve dist/ + API sulla stessa porta
```

---

## Interfaccia

Stage logico **720×1400**, scalato in CSS: sul telefono riempie la larghezza, sul
desktop resta un cabinet verticale centrato. Dall'alto: logo, cornice con i
rulli, chip delle linee, barra messaggi, riga info, credito e puntata con i
tasti `−`/`+`, `PAYTABLE` + `AUTOPLAY`, e il grande `START`.

Durante il giro `START` diventa **`STOP`** e ferma i rulli all'istante (l'esito è
già quello deciso dal server, si accorcia solo l'animazione); `AUTOPLAY` mostra i
giri che restano (`STOP 7`) e si spegne anche mentre sta girando.

Gli asset sono rigenerati da zero con `npm run assets` (SVG → PNG, nessun pack di
terzi, nessun dubbio di licenza):

```
public/assets/games/<id>/symbols.png   atlas 1536×768 (6 colonne), simboli + particelle
public/assets/games/<id>/symbols.json  frame atlas
public/assets/games/<id>/bg.jpg        fondale 720×1400
public/assets/games/<id>/frame.png     cornice dei rulli 696×456
public/assets/games/<id>/title.png     logo
```

---

## Architettura

```
server/
  games/
    math.js         motore parametrico (createMath): strisce, paytable, linee,
                    free spins, teaser — una definizione per gioco
    rtp.js          RTP analitico esatto (DP sui rulli)
    index.js        definizioni NILO, FRUTTI e CLEO, catalogo, config pubblica
  game/
    resolve.js      risoluzione di un giro: unico punto in cui "succede" il gioco
    rng.js          RNG provably fair (HMAC-SHA256)
    service.js      payload HTTP, configurazione pubblica, firma operatore
  store/
    postgres.js     persistenza transazionale (SELECT ... FOR UPDATE), con game_id
    memory.js       stesso contratto, per sviluppo
  engine/lines.js   righe/rulli di base
  index.js          Express: catalogo, sessioni, spin, reveal, operatore
src/
  main.js           lobby ↔ gioco, fit del canvas
  lobby.js          card dei giochi (DOM)
  game.js           layout verticale, presentazione vincite, free spins
  reels.js          rulli mascherati, stop pesati, linee, tick audio
  config.js         stage, riquadri, palette per tema (nilo / frutti)
  ui.js / tween.js / particles.js / audio.js / api.js / paytable.js
tools/
  build-assets.js   atlas, fondali, cornici e loghi dei due giochi
  assets/           disegno dei simboli (egizio, frutta, Cleopatra) e helper SVG
  build-audio.js    effetti sonori sintetizzati in WAV
  simulate.js       Monte Carlo (RTP, hit frequency, volatilità)
  tune.js           calibrazione del peso Wild sul target RTP
  verify.js         ricostruzione di un giro dal seed (provably fair)
sql/schema.sql
```

### Un atlas per gioco

`symbols.png` contiene i simboli del gioco più tre particelle (scintilla,
moneta, glow) in un unico PNG. Una sola texture da caricare, una sola upload su
GPU: i rulli restano fluidi anche su telefono.

---

## La matematica (la parte che di solito viene sbagliata)

**Reel strips pesate, non estrazione di simboli.** Ogni rullo è una striscia
circolare di simboli. Il server estrae una *posizione* con peso e mostra le tre
righe che seguono. È così che funzionano le slot vere, ed è il motivo per cui due
simboli adiacenti sulla striscia compaiono spesso vicini sullo schermo.

**Il peso è sulla posizione di stop, non sul simbolo.** Le due righe sotto
mostrano la striscia così com'è, quindi hanno la distribuzione *non* pesata. Se il
calcolatore RTP ignora questo dettaglio (trattando ogni riga come pesata) l'RTP
risulta gonfiato. `server/games/rtp.js` usa le marginali per (rullo, riga) e
calcola l'aspettativa di ogni linea con un DP esatto sullo stato
`(simbolo in gioco, lunghezza run)`, free spins inclusi.

**Paytable** in multipli della puntata di linea (totalBet / linee); lo Scatter
paga 2× / 10× / 50× la puntata totale con 3 / 4 / 5 simboli ovunque.

**Calibrazione**: `npm run tune -- <gioco> 0.80` fa bisezione sul peso dei Wild
finché l'RTP analitico esatto non arriva a 80,00%. Se cambi paytable o strisce,
rilancia il tuner: il valore non si sceglie a mano.

---

## Aviator (crash game)

Non è un round condiviso con gli altri giocatori: ogni sessione ha il suo volo.
Al decollo il server estrae il punto di crash con
`x100 = max(100, floor(0.55 / u · 100))`, dove `u` è un intero a 52 bit da
`HMAC-SHA256(serverSeed, "clientSeed:nonce")` — quindi **P(crash ≥ m) = 0.55 / m
e l'RTP è esattamente 55% con qualsiasi strategia di incasso** (il banco tiene
45 centesimi per euro giocato, incassi a 1.15× o aspetti i 50×, non cambia).

Con la formula pura il 45% dei voli sarebbe morto esattamente a `1,00×` (il
moltiplicatore non si muoveva nemmeno). I round della fascia bassa sono quindi
**ridistribuiti a caso fra 1,00× e 1,15×**: il volo parte, sale un attimo e cade
(52% dei round), e **l'incasso minimo è 1,15×**, quindi nessuno può incassare
dentro la fascia dei voli morenti. La coda non cambia: P(≥2×) = 27,5%,
P(≥5×) = 11%, P(≥10×) = 5,5%.

- Il punto di crash è deciso prima del decollo e non cambia più.
- Il moltiplicatore è **tempo**: `m(t) = e^(0.13 · t)`, quindi 2× a ~5 s e
  10× a ~18 s. Il client lo disegna, ma l'incasso lo valuta il server sul suo
  orologio: non c'è nessun numero che il browser possa inventare.
- Il contatore **non sale di un centesimo alla volta**: si aggiorna ~5 volte al
  secondo e mostra **il moltiplicatore vero** (per difetto al centesimo), quindi
  legge 1.03 → 1.06 → 1.08 → 1.11 → 1.14, non 1.01 → 1.02 → 1.03. Niente numeri
  inventati: quello che leggi è quello che incassi.
- **L'incasso vale il moltiplicatore che hai a schermo.** Il client manda il
  valore mostrato e il server paga quello, tagliato al valore vero (non si può
  incassare più di quanto valga il volo). Così non capita più di premere su
  1.20× e sentirsi rispondere che era già volato a 1.25×. Non è un buco: chiedere
  di meno fa incassare meno, e `P(crash ≥ x) = 0.55 / x` vale per lo stesso `x`
  che viene pagato, quindi l'RTP resta 55%.
- Il client interroga lo stato ogni 110 ms: se il volo è finito lo scopre subito,
  non si può premere a lungo su un aereo che il server ha già fatto volare via.
- Sotto `1,15×` il tasto INCASSA è spento (`min 1.15x`): in quella fascia il volo
  può ancora cadere, quindi non è un tasto che si può premere.
- **Dopo l'incasso il volo non si ferma**: la curva continua a salire fino al
  punto di crash vero ("INCASSATO · resta a guardare" → "è volato via a 4.80×").
  Il giocatore vede quanto avrebbe preso aspettando. Che è esattamente il punto.
- `POST /api/crash/state` è il poll del client mentre è in volo: risponde con il
  moltiplicatore corrente e **solo quando il round è finito** rivela il crash.
- **La folla è scenografia.** La barra in alto (giocatori collegati, puntate
  in corso) e le etichette "`d***4 2.31x`" che salgono lungo la curva sono
  generate dal client: non esiste un round condiviso, e nessuno di quei numeri
  tocca il saldo di qualcun altro. Servono a far sembrare il tavolo vivo.

```bash
curl 'http://localhost:3001/api/crash/rtp?rounds=200000&cash=200'   # verifica MC
```

---

## Virtual Football (calcio virtuale)

Non è una slot: è un campionato che gira da solo, una partita alla volta, uguale
per tutti i giocatori collegati (come i virtual di GoldenRace).

- **Ciclo di 2 minuti**: 20 s di scommesse, 90 s di partita (1 secondo reale =
  1 minuto virtuale, con gol che arrivano durante il match), 10 s di pausa col
  risultato e il countdown alla partita dopo.
- **Quattro mercati, tutti sullo stesso modello**: `1X2`, **doppia chance**
  (`1X`, `12`, `X2`), **totale gol 2,5** (`OVER`/`UNDER`) e **combo** — doppia
  chance + totale insieme, sei esiti (`1X & OVER 2,5`, `12 & UNDER 2,5`, ...).
- **Le squadre sono le 20 della Serie A 2026/27** (Atalanta, Bologna, Cagliari,
  Como, Fiorentina, Frosinone, Genoa, Inter, Juventus, Lazio, Lecce, Milan,
  Monza, Napoli, Parma, Roma, Sassuolo, Torino, Udinese, Venezia), con sigla e
  colori sociali. Il calendario è un round-robin vero: **19 giornate da 10
  partite**, una partita ogni 2 minuti, quindi una giornata intera dura 20
  minuti. Stemmi e loghi non ci sono: le maglie sono disegnate in codice (nome e
  colori bastano, e l'uso dei marchi resta coperto dalla tua licenza).
- **Le quote vengono dalle probabilità, non dal fiuto.** Ogni squadra ha
  attacco e difesa → gol attesi → matrice di Poisson sui risultati (0..8 gol per
  lato). Le probabilità di tutti i mercati si leggono dalla stessa matrice, e la
  combo legge le celle *congiunte* (doppia chance × over/under), non moltiplica
  due quote. Cambiare i valori di una squadra sposta le quote di tutti i suoi
  incontri, non di uno solo.
- **La quota è `1 / (p · (1 + margine))`** con margine 8,7%: quindi ogni singola
  puntata, su qualunque mercato ed esito, rende esattamente **92,0%**
  (`1 / 1,087`). Non è una media che torna: è esatto per costruzione.
- **L'esito è deciso prima che il mercato apra.** Il seme del round viene
  pubblicato come hash SHA-256 all'apertura delle scommesse e rivelato al
  fischio finale: chiunque può ricalcolare la partita e verificare che non sia
  stata cambiata dopo le puntate. Il seme master resta segreto, quindi i round
  futuri non si possono prevedere.
- **Una puntata = una giocata**: la quota viene congelata alla giocata, lo stake
  è addebitato subito (come su un book) e il pagamento arriva al fischio. Il
  settlement gira anche per i round precedenti, quindi chi chiude l'app a metà
  partita trova comunque la puntata pagata alla riapertura.
- Il punteggio finale **non viene mai mandato al client** prima della fine: il
  browser vede solo i gol già avvenuti (e il server non manda né il seme né la
  timeline futura).

### Come si vede (interfaccia da sportsbook, non da slot)

La schermata è quella di un book: barra alta con saldo, scheda partita con
squadre/risultato/minuto e barra di avanzamento, campo **3D vero**, tab dei
mercati (`1X2`, `DOPPIA CHANCE`, `GOL 2,5`, `COMBO`), righe quota con etichetta
e box quota, blocco "altri mercati" che porta al tab relativo e **boleta** in
basso (selezioni, **importo libero** scritto dal cliente con stepper e MAX,
«SCOMMETTI 7,25 €»). L'importo non è una lista chiusa: il cliente scrive quanto
vuole fra 0,50 € e 500,00 € (o il saldo), il server accetta qualsiasi centesimo
dentro quel range e rifiuta il resto.

In campo non ci sono puntini: c'è un **motore di partita** (`src/match-engine.js`)
con 22 giocatori che giocano davvero (palla con fisica, possesso, dribbling,
passaggi, lanci in profondità, pressing, contrasti, tiri, parate con tuffo,
rimesse e calci d'angolo) e una scena **three.js** (`src/pitch3d.js`) con prato
e linee regolamentari, porte con rete, tribune, cartelloni, 22 giocatori
modellati (numero di maglia, maglia, pantaloncini, calzettoni, scarpini, testa,
capelli, guanti del portiere) con ombre proiettate da una luce bassa.

**L'esito non si decide in campo.** Il punteggio arriva dal server (già deciso
prima delle puntate, commit-reveal): il motore lo insegue costruendo un'azione
che finisce in rete. Tutti i tiri "normali" sono parati o fuori, quindi la
partita può essere giocata in qualsiasi modo senza mai sballare il risultato.
Se un gol arriva all'ultimo secondo, il tabellone si allinea al fischio.

**Una partita ogni 2 minuti, uguale per tutti.** Il ciclo è fisso: 30 s di
**pausa pre-partita** (in campo non si gioca: si vedono le due squadre, il
nome dell'evento e il conto alla rovescia), 90 minuti giocati in 80 s, 10 s di
pausa col risultato — 120 s in tutto. Il passo in campo è rallentato (×0,78)
rispetto al tempo reale: 90 minuti in 80 secondi devono sembrare una partita,
non un time-lapse. Non esiste un round per giocatore: il round si calcola dall'orologio
(`VIRTUAL.epoch`), quindi chi si collega da un altro telefono o da un altro PC
vede **la stessa partita, allo stesso minuto**. Anche l'azione in campo è la
stessa per tutti: il motore parte da un seme ricavato dall'id del round e
avanza a tempo di partita, non di schermo (chi entra a partita iniziata si
allinea al minuto corrente invece di ricominciare). La camera segue la palla
fino alla porta, così negli attacchi si vede anche il portiere avversario.

**Si punta anche sui prossimi eventi.** Sotto il tabellone c'è la striscia
eventi: l'evento in corso più i **due già programmati** (sigle, punteggio se in
campo, conto alla rovescia se ancora da giocare). Toccando una pastiglia il
mercato cambia su quell'evento e la boleta gioca con il suo `roundId`: il
server accetta puntate sul round corrente e sui due successivi
(`roundForBet`), rifiuta quelli passati o più lontani (`NO_ROUND`). Il rischio
del banco si conta per singolo evento, quindi due partite aperte insieme non
si sommano.

**Rischio del banco.** Il margine dell'8,7% rende il banco in utile nel tempo
(RTP 92% su ogni mercato); per non restare esposto su una singola partita ci
sono due tetti in `server/virtual/math.js`: nessuna selezione paga più di
`maxLiabilityShare` volte l'incasso del round (default 3) e nessuna partita paga
più di `maxPayoutPerRoundCents` (default 5.000 €). Avvicinandosi al tetto il
massimo giocabile su quella quota si abbassa da solo; raggiunto il tetto la
quota risulta **sospesa** e la boleta non parte. L'esito non cambia: resta
quello impegnato con l'hash prima delle puntate — si limita l'esposizione, non
si sceglie il risultato.

Il canvas 3D sta sotto il canvas di Pixi, che resta
trasparente sull'area campo: le sovrimpressioni (badge LIVE, score bug, flash del
gol, cartello finale) sono disegnate sopra. Nessun asset di terzi: la scena è
tutta generata a codice, quindi non c'è niente da licenziare.

**Se hai un video con licenza** (il tuo provider di virtual, un tuo campo
girato, un HLS): metti l'URL in `VITE_VIRTUAL_VIDEO_URL` e il video copre l'area
campo (sopra la scena 3D), con le sovrimpressioni che restano visibili. Senza
quell'URL resta la scena 3D generata.

```bash
npm run sim:match            # motore partita: punteggio allineato, nessuna fase bloccata
npm run simulate:virtual     # 200k partite: RTP per OGNI selezione
npm run test:risk            # tetti di esposizione del banco e rifiuto oltre il limite
npm run test:virtual         # end-to-end: scommessa, chiusura mercato, settlement, commit-reveal
curl 'http://localhost:3001/api/rtp/vfootball'   # RTP dichiarato — solo operatore
```

Esempio di verifica (60k partite): tutte le 14 selezioni fra 91,5% e 92,3%, media
92,0% — lo scarto è rumore di campionamento, non margine nascosto.

---

## RNG provably fair

- All'apertura della sessione il server genera un `serverSeed` e ne pubblica
  l'hash SHA-256 insieme al `clientSeed`.
- Ogni giro consuma 5 estrazioni da `HMAC-SHA256(serverSeed, "clientSeed:nonce:contatore")`.
- Il nonce avanza di uno per giro: gli stop sono riproducibili e non modificabili
  dopo la puntata, perché l'hash è già stato consegnato.
- `POST /api/session/:id/reveal` pubblica il seed (e chiude la sessione).

Verifica indipendente:

```bash
node tools/verify.js --game nilo --seed <serverSeed> --client <clientSeed> --nonce 12
# ricostruisce stop e griglia identici a quelli mostrati dal gioco
```

Il pannello PAYTABLE espone gli stessi dati con il pulsante "Rivela server seed".

---

## Stato sul server (non nel localStorage)

Nel browser c'è solo l'id di sessione, ed è **per gioco** (`slot.session.<id>`):
due slot aperte non si mischiano i bonus. Saldo, `free_spins_remaining` e
`win_multiplier` vivono nel database:

- ogni spin gira in una transazione con `SELECT ... FOR UPDATE` su giocatore e
  sessione, quindi due richieste concorrenti non possono spendere due volte lo
  stesso saldo né consumare due volte lo stesso free spin;
- `idempotency_key` è univoca per sessione: un retry di rete restituisce lo
  stesso risultato senza riaddebitare;
- se escono 3 Scatter nasce una riga in `bonus_sessions`; chiudere la pagina e
  rientrare riprende il bonus dal punto esatto.

---

## Collegamento allo sportsbook

Il client si autentica con una sessione creata dal backend dell'operatore,
firmata HMAC (nessun segreto nel browser):

```bash
TS=$(date +%s)
SIG=$(printf "%s:%s" "player-123" "$TS" | openssl dgst -sha256 -hmac "$OPERATOR_SECRET" | awk '{print $2}')

curl -X POST https://tuo-server/api/operator/session \
  -H "content-type: application/json" \
  -H "x-operator-ts: $TS" \
  -H "x-operator-signature: $SIG" \
  -d '{"playerRef":"player-123","balanceCents":5000,"game":"nilo"}'
```

La risposta contiene `sessionId`, saldo, stato bonus, configurazione pubblica
(senza RTP) e `launchToken`: un token firmato e a scadenza che apre *quella*
sessione nel browser senza mettere l'id allo scoperto. In produzione
`ALLOW_DEMO=false` disattiva le sessioni demo: restano solo quelle firmate.

### Dentro il tuo sito Next.js

```
/?embed=1&game=aviator&launch=<launchToken>&origin=https://tuosito.com
```

Con `embed=1` non c'è lobby, la sessione arriva dal token (`POST /api/launch`,
che non ne crea una nuova: ricaricare non azzera il saldo) e il gioco parla con
la pagina che lo ospita via `postMessage` (`ready`, `balance`, `exit`, `error`).
Il saldo resta quello della sessione: nessun movimento sul wallet dello
sportsbook finché non lo si collega. Guida completa, con il codice lato Next:
[`docs/nextjs.md`](docs/nextjs.md). File pronti da copiare nel tuo progetto
(componente, route handler firmato, pagina):
[`examples/nextjs/`](examples/nextjs/README.md). Per servirlo in una cartella del
sito: `GAME_BASE=slot npm run build`.

### API

| Metodo | Endpoint | Note |
|---|---|---|
| GET | `/api/games` | catalogo per la lobby |
| GET | `/api/config/:game` | configurazione pubblica (senza RTP) |
| POST | `/api/session` | sessione demo (solo con `ALLOW_DEMO=true`) |
| GET | `/api/session/:id` | ripresa stato (saldo, bonus, seed hash) |
| POST | `/api/spin` | `{ sessionId, betCents, idempotencyKey }` |
| POST | `/api/crash/start` | `{ sessionId, betCents }` — decollo |
| POST | `/api/crash/state` | stato del volo (poll del client) |
| POST | `/api/crash/cashout` | `{ sessionId, roundId, multiplierX100 }` — paga il moltiplicatore mostrato (mai più del vero, minimo 1.15×) |
| POST | `/api/crash/settle` | come è finito il round (crash point compreso) |
| GET | `/api/virtual/state?sessionId=` | partita virtuale corrente: fase, minuto, punteggio parziale, quote, mie puntate |
| POST | `/api/virtual/bet` | `{ sessionId, market, selection, stakeCents }` — accettata solo a mercato aperto (409 dopo il fischio) |
| GET | `/api/crash/rtp?rounds=&cash=` | verifica Monte Carlo del 60% — **solo operatore** |
| POST | `/api/session/:id/reveal` | pubblica il server seed |
| POST | `/api/demo/topup` | ricarica crediti finti (solo demo) |
| POST | `/api/operator/session` | sessione firmata per l'operatore (+ `launchToken`) |
| POST | `/api/launch` | `{ token }` — scambia il launch token con la sessione (nessuna nuova sessione) |
| GET | `/api/rtp/:game` | RTP dichiarato, analitico e verificato — **solo operatore** |
| GET | `/api/health` | stato e tipo di store |

### Dove innestare il wallet vero

`server/store/postgres.js` aggiorna `players.balance_cents` come ledger locale.
Per soldi reali va sostituito con due chiamate al wallet dell'operatore
(`debit` prima dello spin, `credit` dopo la vincita) usando l'idempotency key
dello spin come chiave: il resto del codice non cambia.

Nel virtual football i movimenti sono due per giocata ma separati nel tempo:
`debit` dello stake quando parte la puntata (`placeVirtualBet`) e `credit` della
vincita al settlement (`finishVirtualBet`, id = id della puntata). Il settlement
gira quando qualcuno chiede lo stato, quindi anche per i round precedenti: se
il giocatore chiude l'app a metà partita, al rientro trova la puntata pagata.

---

## Deploy

**Backend** (Render / Fly / Railway): `npm start`, variabili `DATABASE_URL`,
`OPERATOR_SECRET`, `ALLOW_DEMO=false`, `PORT`. Il server serve anche `dist/`.

**Frontend su Vercel**: build `npm run build`, output `dist`, e un rewrite
`/api/*` verso il backend Node. In alternativa pubblica tutto dal backend.

> Su Vercel da solo il backend Node non gira: le API devono stare su un host che
> esegue processi.

---

## Cosa non c'è (e va detto)

- **Certificazione**: RTP e RNG sono calcolati e verificabili qui, ma una slot
  per il mercato reale va certificata da un laboratorio (GLI/eCOGRA) e
  integrata con KYC, limiti di gioco e autoesclusione.
- **Wallet esterno**: vedi sopra, il seam è pronto ma la chiamata reale dipende
  dall'API del tuo operatore.
- **Autenticazione utente**: la identifica l'operatore con la firma; non c'è
  login nel client.
- **Cascading / Tumble**: non implementato; il motore paga solo linee.

Gioco dimostrativo: nessun denaro reale, nessuna vincita reale.
