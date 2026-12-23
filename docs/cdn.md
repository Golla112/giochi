# Asset dei giochi su CDN (Cloudflare R2)

Obiettivo: il processo Node su Render non manda più al browser le immagini, gli
audio e i font dei giochi (~58 MB in `public/assets`). Li serve una CDN.

## Perché Cloudflare R2

- Piano gratuito: 10 GB di spazio (gli asset sono ~58 MB) e traffico in uscita
  senza costi.
- Si usa come S3: lo script `tools/upload-assets-cdn.js` carica tutto in un
  comando.
- Cloudflare mette la CDN davanti automaticamente con un dominio tuo.

## Passi una volta sola

1. Crea un account Cloudflare e, nella sezione **R2**, un bucket
   `bigbet365-assets`.
2. Nel bucket apri **Settings → Public access** e collega un dominio
   personalizzato (es. `cdn.bigbet365.example`). Senza dominio puoi usare
   l'indirizzo `https://pub-xxxx.r2.dev`, ma è più lento e sconsigliato in
   produzione.
3. In **R2 → Manage R2 API Tokens** crea un token con permesso
   **Object Read & Write** limitato al bucket.
4. Imposta le variabili su Render per il servizio `bigbet365-games` (sono
   usate sia in build sia a runtime):

   | Variabile | Valore |
   |---|---|
   | `ASSET_BASE_URL` | `https://cdn.bigbet365.example` (senza `/` finale) |

   Non committare questi valori: sono segreti del pannello Render.

5. Dal tuo computer, nella cartella `tmp/giochi`:

   ```bash
   npm install
   R2_ACCOUNT_ID=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... R2_BUCKET=bigbet365-assets \
     node tools/upload-assets-cdn.js
   ```

   Per una prova senza upload: aggiungi `--dry-run`.

6. Rifai il deploy su Render (`Manual Deploy`). Il deploy rifà anche la build
   Vite, che legge `ASSET_BASE_URL` e scrive nel bundle gli indirizzi della
   CDN.

## Cosa cambia a runtime

- Il client del gioco chiede immagini, audio e font a
  `https://cdn.bigbet365.example/assets/...`. I bundle JS/CSS restano su
  Render.
- La Content-Security-Policy del server aggiunge da sola l'origine della CDN
  a `img-src`, `media-src`, `font-src`, `connect-src`.
- Se arriva una richiesta di un vecchio client a `/assets/games/...` (o
  `audio`, `casino`, `francesi`, `siciliane`), il server risponde con un
  redirect `301` alla CDN: non trasmette i byte.
- `GET /api/games` restituisce `assetBaseUrl`; il sito dello sportsbook lo usa
  per le immagini del catalogo.
- Senza `ASSET_BASE_URL` tutto resta come prima (asset serviti da Render, utili
  in sviluppo).

## Aggiornare gli asset in futuro

Dopo aver cambiato file in `public/assets`, rilancia lo script di upload. La
cache degli asset pubblici è di 7 giorni; per forzare l'aggiornamento subito,
cambia il nome del file o imposta `ASSET_PREFIX` diverso e aggiorna
`ASSET_BASE_URL` (es. `https://cdn.bigbet365.example/v2`).
