import process from 'node:process';

const num = (v, def) => (v === undefined || v === '' ? def : Number(v));

export const config = {
  // PORT=0 (o vuoto) capita spesso negli ambienti locali: significa "non impostata".
  port: num(process.env.PORT, 0) || 3001,

  /** Postgres (Supabase/Render/Neon). Se assente si usa lo store in memoria. */
  databaseUrl: process.env.DATABASE_URL ?? '',
  databaseSsl: (process.env.DATABASE_SSL ?? 'true') !== 'false',

  /** CDN degli asset statici (immagini, audio, font). Vuoto = serviti da questo server. */
  assetBaseUrl: (process.env.ASSET_BASE_URL ?? '').trim().replace(/\/+$/, ''),

  /** Segreto condiviso col backend dello sportsbook (integrazione operatore). */
  operatorSecret: process.env.OPERATOR_SECRET ?? '',
  operatorTimestampToleranceSec: num(process.env.OPERATOR_TS_TOLERANCE_SEC, 60),

  /** In produzione va messo a false: le sessioni si creano solo firmate. */
  allowDemo: (process.env.ALLOW_DEMO ?? 'false') === 'true',

  demoBalanceCents: num(process.env.DEMO_BALANCE_CENTS, 10000),
  maxSpinCents: num(process.env.MAX_SPIN_CENTS, 100000),

  /** Secondi di inattività dopo i quali una mano aperta viene chiusa da sola
   *  (stai automatico) e la vincita accreditata, così nessun round resta appeso. */
  casinoIdleSeconds: Math.max(15, num(process.env.CASINO_IDLE_SECONDS, 60)),

  rtpTarget: 0.958,

  /** Rapporto massimo di recupero: il giocatore non puo' vincere piu' di
   *  questo rapporto delle perdite accumulate (per giocatore, su tutti i
   *  giochi). Default 0.95 (95%) per il sito scolastico; sovrascrivibile via
   *  SLOT_MAX_WIN_RATIO. */
  slotMaxWinRatio: (() => {
    const raw = process.env.SLOT_MAX_WIN_RATIO;
    if (raw === undefined || raw === '') return 0.95;
    const v = Number(raw);
    if (!Number.isFinite(v) || v < 0 || v > 1) {
      throw new Error(`SLOT_MAX_WIN_RATIO non valido: "${raw}" (atteso numero tra 0 e 1)`);
    }
    return v;
  })(),
};
