/**
 * Simboli del gioco caramelle: pastello, cioccolato e zucchero. Tutto SVG.
 *
 * Premium: caramella gommosa -> ciambella -> bastoncino -> cupcake -> torta.
 * Speciali: lecca-lecca (wild), zucchero filato (scatter).
 */

/** Spirale parametrica: serve per il lecca-lecca. */
function spiral(cx, cy, r0, r1, turns, steps = 240) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2 - Math.PI / 2;
    const r = r0 + (r1 - r0) * t;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M${pts[0]} L${pts.slice(1).join(' ')}`;
}

/**
 * Stripe del bastoncino: segmenti perpendicolari al percorso del cane, cosi'
 * le righe restano diagonali e nitide (con `stroke-dasharray` venivano
 * delle macchie).
 */
function caneStripes() {
  const parts = [];
  const push = (x, y, tx, ty, len = 50) => {
    const m = Math.hypot(tx, ty) || 1;
    const px = -ty / m;
    const py = tx / m;
    parts.push(`M${(x + (px * len) / 2).toFixed(1)} ${(y + (py * len) / 2).toFixed(1)} L${(x - (px * len) / 2).toFixed(1)} ${(y - (py * len) / 2).toFixed(1)}`);
  };

  for (let y = 192; y >= 118; y -= 34) push(100, y, 0, -1);
  for (let i = 1; i <= 3; i++) {
    const a = Math.PI - (i / 3.4) * (Math.PI / 2);
    push(144 + Math.cos(a) * 44, 116 + Math.sin(a) * 44, -Math.sin(a), Math.cos(a));
  }
  push(154, 72, 1, 0);
  push(172, 72, 1, 0);
  return parts.join(' ');
}

export const DEFS = `
  <defs>
    <radialGradient id="gumPink" cx="0.36" cy="0.26" r="0.86">
      <stop offset="0" stop-color="#ffd0e4"/><stop offset="0.45" stop-color="#ff5fa2"/>
      <stop offset="1" stop-color="#a8124f"/>
    </radialGradient>
    <linearGradient id="dough" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#ffe0a8"/><stop offset="0.5" stop-color="#e8a85a"/>
      <stop offset="1" stop-color="#9a5a1c"/>
    </linearGradient>
    <radialGradient id="glazePink" cx="0.36" cy="0.28" r="0.9">
      <stop offset="0" stop-color="#fff0f8"/><stop offset="0.45" stop-color="#ff9ecb"/>
      <stop offset="1" stop-color="#d84a92"/>
    </radialGradient>
    <linearGradient id="cream" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#ffe8f2"/>
      <stop offset="1" stop-color="#e0a8c8"/>
    </linearGradient>
    <linearGradient id="mint" x1="0" y1="0" x2="0.5" y2="1">
      <stop offset="0" stop-color="#d8fff0"/><stop offset="0.45" stop-color="#5fe0b0"/>
      <stop offset="1" stop-color="#129a6a"/>
    </linearGradient>
    <linearGradient id="wrapper" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#8a3aa8"/><stop offset="0.35" stop-color="#c86ae0"/>
      <stop offset="0.7" stop-color="#a844c8"/><stop offset="1" stop-color="#6a1e88"/>
    </linearGradient>
    <radialGradient id="cottonFluff" cx="0.4" cy="0.3" r="0.85">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="#a8e8ff"/>
      <stop offset="0.75" stop-color="#ffa8dc"/><stop offset="1" stop-color="#d85aa8"/>
    </radialGradient>
    <radialGradient id="lolliGlow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0.3" stop-color="#ffb0d8" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#ff5fa2" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="candle" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff4fb"/><stop offset="1" stop-color="#ff8ac0"/>
    </linearGradient>
  </defs>`;

const EDGE = 'stroke="#3a1420" stroke-width="5"';

export const LETTERS = {
  ten: { text: '10', color: '#ff7ab8' },
  jack: { text: 'J', color: '#5fd8c0' },
  queen: { text: 'Q', color: '#b48aff' },
  king: { text: 'K', color: '#ffa03a' },
  ace: { text: 'A', color: '#ffe060' },
};

export const SYMBOLS = {
  gumdrop: `
    <g>
      <path d="M46 200 q0 -108 82 -108 q82 0 82 108 Z" fill="url(#gumPink)" ${EDGE} stroke-linejoin="round"/>
      <path d="M64 196 q6 -44 34 -66" fill="none" stroke="#fff" stroke-width="9" opacity="0.5" stroke-linecap="round"/>
      <g fill="#fff" opacity="0.85">
        <circle cx="84" cy="140" r="4"/><circle cx="104" cy="114" r="3.4"/><circle cx="128" cy="104" r="4.4"/>
        <circle cx="152" cy="116" r="3.4"/><circle cx="172" cy="142" r="4"/><circle cx="96" cy="170" r="3.6"/>
        <circle cx="128" cy="150" r="4.2"/><circle cx="160" cy="172" r="3.6"/><circle cx="128" cy="188" r="3.4"/>
        <circle cx="120" cy="132" r="3"/><circle cx="142" cy="134" r="3"/>
      </g>
      <path d="M46 200 q82 22 164 0" fill="none" stroke="#3a1420" stroke-width="5" opacity="0.5"/>
    </g>`,

  donut: `
    <g>
      <circle cx="128" cy="134" r="88" fill="url(#dough)" ${EDGE}/>
      <circle cx="128" cy="130" r="78" fill="url(#glazePink)"/>
      <g fill="url(#glazePink)">
        <circle cx="62" cy="164" r="16"/><circle cx="94" cy="192" r="18"/>
        <circle cx="136" cy="200" r="16"/><circle cx="180" cy="180" r="15"/><circle cx="196" cy="146" r="12"/>
      </g>
      <circle cx="128" cy="132" r="30" fill="#3a1420"/>
      <circle cx="128" cy="132" r="24" fill="#2b0f22"/>
      <g stroke-linecap="round" stroke-width="8">
        <path d="M96 90 l14 -10" stroke="#ffe060"/><path d="M140 78 l16 6" stroke="#5fe0b0"/>
        <path d="M76 124 l-12 10" stroke="#8ad0ff"/><path d="M164 104 l14 -8" stroke="#ff7ab8"/>
        <path d="M110 168 l14 8" stroke="#b48aff"/><path d="M160 158 l-14 10" stroke="#ffffff"/>
      </g>
      <ellipse cx="96" cy="88" rx="20" ry="12" fill="#fff" opacity="0.45" transform="rotate(-28 96 88)"/>
    </g>`,

  candycane: `
    <g>
      <path d="M100 208 V116 A 44 44 0 0 1 144 72 H180"
            fill="none" stroke="#3a1420" stroke-width="50" stroke-linecap="round"/>
      <path d="M100 208 V116 A 44 44 0 0 1 144 72 H180"
            fill="none" stroke="#fff8fc" stroke-width="44" stroke-linecap="round"/>
      <path d="${caneStripes()}" fill="none" stroke="#e0284a" stroke-width="20" stroke-linecap="butt"/>
      <path d="M92 200 V120" fill="none" stroke="#fff" stroke-width="8" opacity="0.55" stroke-linecap="round"/>
      <g fill="#fff" opacity="0.7">
        <circle cx="118" cy="90" r="4"/><circle cx="140" cy="60" r="3.6"/><circle cx="76" cy="150" r="3.6"/>
      </g>
    </g>`,

  cupcake: `
    <g>
      <path d="M62 150 h132 l-16 78 q-2 10 -12 10 H90 q-10 0 -12 -10 Z" fill="url(#wrapper)" ${EDGE} stroke-linejoin="round"/>
      <g stroke="#3a1420" stroke-width="4" opacity="0.35">
        <path d="M96 154 l-8 74"/><path d="M128 154 v76"/><path d="M160 154 l8 74"/>
      </g>
      <path d="M58 150 q0 -34 34 -44 q6 -40 40 -40 q34 0 40 40 q34 10 34 44 Z" fill="url(#cream)" ${EDGE} stroke-linejoin="round"/>
      <path d="M96 106 q14 -18 32 -18 q18 0 32 18" fill="none" stroke="#fff" stroke-width="7" opacity="0.7" stroke-linecap="round"/>
      <circle cx="128" cy="56" r="16" fill="#e0284a" ${EDGE}/>
      <path d="M128 40 q6 -16 20 -18" fill="none" stroke="#3f8a2a" stroke-width="5" stroke-linecap="round"/>
      <g fill="#ff7ab8" opacity="0.9">
        <circle cx="92" cy="132" r="4"/><circle cx="112" cy="140" r="3.4"/><circle cx="150" cy="136" r="4"/>
        <circle cx="128" cy="128" r="3.4"/><circle cx="166" cy="140" r="3.4"/>
      </g>
    </g>`,

  cake: `
    <g>
      <path d="M40 196 h176 v-6 q0 -12 -12 -12 H52 q-12 0 -12 12 Z" fill="url(#cream)" ${EDGE}/>
      <rect x="54" y="132" width="148" height="60" rx="8" fill="#ffc0dd" ${EDGE}/>
      <path d="M54 150 q10 22 24 0 q14 22 28 0 q14 22 28 0 q14 22 28 0 q14 22 26 0 v-18 H54 Z" fill="#fff" opacity="0.8"/>
      <rect x="80" y="76" width="96" height="58" rx="8" fill="#ffe8a8" ${EDGE}/>
      <path d="M80 94 q8 18 20 0 q12 18 24 0 q12 18 24 0 q12 18 24 0 v-18 H80 Z" fill="#ff7ab8" opacity="0.9"/>
      <rect x="122" y="34" width="12" height="42" rx="5" fill="url(#candle)" ${EDGE}/>
      <path d="M128 34 q-10 -14 0 -24 q10 10 0 24 Z" fill="#ffe060" stroke="#ffa03a" stroke-width="3"/>
      <circle cx="128" cy="118" r="7" fill="#e0284a"/>
      <g fill="#fff" opacity="0.7">
        <circle cx="96" cy="170" r="4"/><circle cx="128" cy="176" r="4"/><circle cx="160" cy="170" r="4"/>
      </g>
    </g>`,

  lollipop: `
    <g>
      <rect x="120" y="150" width="16" height="88" rx="7" fill="#fff" ${EDGE}/>
      <circle cx="128" cy="108" r="116" fill="url(#lolliGlow)"/>
      <circle cx="128" cy="108" r="88" fill="#fff8fc" ${EDGE}/>
      <path d="${spiral(128, 108, 78, 10, 2.8)}" fill="none" stroke="#ff5fa2" stroke-width="17" stroke-linecap="round"/>
      <path d="${spiral(128, 108, 78, 10, 2.8)}" fill="none" stroke="#ffd0e4" stroke-width="5" stroke-linecap="round" opacity="0.75"/>
      <ellipse cx="92" cy="72" rx="22" ry="13" fill="#fff" opacity="0.55" transform="rotate(-30 92 72)"/>
      <g fill="#fff" opacity="0.9">
        <circle cx="212" cy="60" r="5"/><circle cx="40" cy="150" r="4"/><circle cx="196" cy="182" r="4"/>
      </g>
    </g>`,

  cotton: `
    <g>
      <rect x="120" y="150" width="16" height="88" rx="8" fill="#fff" ${EDGE}/>
      <g fill="url(#cottonFluff)" ${EDGE} stroke-linejoin="round">
        <circle cx="88" cy="108" r="44"/>
        <circle cx="128" cy="80" r="52"/>
        <circle cx="170" cy="110" r="44"/>
        <circle cx="112" cy="146" r="40"/>
        <circle cx="152" cy="148" r="38"/>
      </g>
      <g fill="#fff" opacity="0.55">
        <circle cx="106" cy="62" r="14"/><circle cx="78" cy="96" r="9"/><circle cx="152" cy="70" r="10"/>
      </g>
      <g fill="#fff" opacity="0.85">
        <circle cx="64" cy="58" r="4"/><circle cx="196" cy="76" r="4.5"/><circle cx="58" cy="168" r="3.5"/>
        <circle cx="200" cy="160" r="4"/><circle cx="128" cy="24" r="4"/>
      </g>
      <path d="M118 152 q10 26 20 0" fill="none" stroke="#3a1420" stroke-width="4" opacity="0.3"/>
    </g>`,
};
