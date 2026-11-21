import process from 'node:process';

const num = (v, def) => (v === undefined || v === '' ? def : Number(v));

export const config = {
  // PORT=0 (o vuoto) capita spesso negli ambienti locali: significa "non impostata".
  port: num(process.env.PORT, 0) || 3001,

  /** Postgres (Supabase/Render/Neon). Se assente si usa lo store in memoria. */
  databaseUrl: process.env.DATABASE_URL ?? '',
  databaseSsl: (process.env.DATABASE_SSL ?? 'true') !== 'false',

  /** Segreto condiviso col backend dello sportsbook (integrazione operatore). */
  operatorSecret: process.env.OPERATOR_SECRET ?? '',
  operatorTimestampToleranceSec: 300,

  /** In produzione va messo a false: le sessioni si creano solo firmate. */
  allowDemo: (process.env.ALLOW_DEMO ?? 'true') === 'true',

  demoBalanceCents: num(process.env.DEMO_BALANCE_CENTS, 10000),
  maxSpinCents: num(process.env.MAX_SPIN_CENTS, 100000),

  rtpTarget: 0.958,
};
