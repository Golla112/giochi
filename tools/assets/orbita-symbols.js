/**
 * Simboli del gioco spaziale: neon su fondo scuro. Tutto SVG.
 *
 * Premium: satellite -> cometa -> disco -> alieno -> pianeta.
 * Speciali: nova (wild), eclissi (scatter).
 */

export const DEFS = `
  <defs>
    <linearGradient id="panel" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="#2a4a8a"/><stop offset="0.5" stop-color="#12244a"/>
      <stop offset="1" stop-color="#060e20"/>
    </linearGradient>
    <linearGradient id="metal" x1="0" y1="0" x2="0.5" y2="1">
      <stop offset="0" stop-color="#f0f6ff"/><stop offset="0.45" stop-color="#a8b8d8"/>
      <stop offset="1" stop-color="#3a4460"/>
    </linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="0.5" y2="1">
      <stop offset="0" stop-color="#d8ffff"/><stop offset="0.5" stop-color="#5fc8f0"/>
      <stop offset="1" stop-color="#1a4a8a"/>
    </linearGradient>
    <radialGradient id="plasma" cx="0.35" cy="0.3" r="0.85">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="#ffd76a"/>
      <stop offset="0.72" stop-color="#ff8a3a"/><stop offset="1" stop-color="#a02a08"/>
    </radialGradient>
    <linearGradient id="tail" x1="1" y1="0" x2="0" y2="0.4">
      <stop offset="0" stop-color="#ffd76a" stop-opacity="0.95"/>
      <stop offset="0.5" stop-color="#ff8a3a" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#ff3fa4" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="alienSkin" cx="0.4" cy="0.28" r="0.85">
      <stop offset="0" stop-color="#d8ffb0"/><stop offset="0.45" stop-color="#6ad83a"/>
      <stop offset="1" stop-color="#1a5a10"/>
    </radialGradient>
    <radialGradient id="planetSkin" cx="0.34" cy="0.26" r="0.9">
      <stop offset="0" stop-color="#a8e8ff"/><stop offset="0.4" stop-color="#5a6ae0"/>
      <stop offset="0.75" stop-color="#6a2aa8"/><stop offset="1" stop-color="#1a0630"/>
    </radialGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ff3fa4" stop-opacity="0.2"/>
      <stop offset="0.5" stop-color="#ffd76a"/><stop offset="1" stop-color="#22e0ff" stop-opacity="0.3"/>
    </linearGradient>
    <radialGradient id="starGlow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.28" stop-color="#d8f8ff"/>
      <stop offset="0.6" stop-color="#22e0ff" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#22e0ff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="corona" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0.35" stop-color="#ffd76a" stop-opacity="0.05"/>
      <stop offset="0.62" stop-color="#ff8a3a" stop-opacity="0.55"/>
      <stop offset="0.85" stop-color="#ff3fa4" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#ff3fa4" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="neonGlow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0.2" stop-color="#22e0ff" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#22e0ff" stop-opacity="0"/>
    </radialGradient>
  </defs>`;

const EDGE = 'stroke="#06040f" stroke-width="5"';

export const LETTERS = {
  ten: { text: '10', color: '#22d8e8' },
  jack: { text: 'J', color: '#5f8aff' },
  queen: { text: 'Q', color: '#c86ae0' },
  king: { text: 'K', color: '#ff5f9e' },
  ace: { text: 'A', color: '#8ff0d8' },
};

export const SYMBOLS = {
  satellite: `
    <g>
      <g>
        <rect x="14" y="102" width="64" height="48" rx="6" fill="url(#panel)" ${EDGE}/>
        <g stroke="#7fe8ff" stroke-width="2" opacity="0.55">
          <path d="M14 118 h64 M14 134 h64 M34 102 v48 M58 102 v48"/>
        </g>
      </g>
      <g>
        <rect x="178" y="102" width="64" height="48" rx="6" fill="url(#panel)" ${EDGE}/>
        <g stroke="#7fe8ff" stroke-width="2" opacity="0.55">
          <path d="M178 118 h64 M178 134 h64 M198 102 v48 M222 102 v48"/>
        </g>
      </g>
      <path d="M78 126 h24 M154 126 h24" stroke="#c8d8ff" stroke-width="7" stroke-linecap="round"/>
      <rect x="100" y="98" width="56" height="62" rx="12" fill="url(#metal)" ${EDGE}/>
      <ellipse cx="128" cy="120" rx="17" ry="10" fill="#22e0ff" opacity="0.85"/>
      <ellipse cx="122" cy="117" rx="6" ry="3" fill="#e8ffff" opacity="0.9"/>
      <path d="M128 98 v-32" stroke="#c8d8ff" stroke-width="5" stroke-linecap="round"/>
      <circle cx="128" cy="58" r="10" fill="#ff3fa4"/>
      <circle cx="125" cy="55" r="3.4" fill="#fff" opacity="0.85"/>
      <path d="M104 152 q24 12 48 0" fill="none" stroke="#06040f" stroke-width="4" opacity="0.35"/>
    </g>`,

  comet: `
    <g>
      <path d="M168 84 q-52 6 -148 48 q92 -6 142 -20 Z" fill="url(#tail)"/>
      <path d="M168 96 q-40 16 -108 58 q70 -12 112 -34 Z" fill="url(#tail)" opacity="0.75"/>
      <circle cx="170" cy="104" r="52" fill="url(#plasma)" ${EDGE}/>
      <circle cx="154" cy="88" r="15" fill="#fff" opacity="0.55"/>
      <circle cx="192" cy="124" r="9" fill="#ff8a3a" opacity="0.6"/>
      <g fill="#ffe9b0" opacity="0.9">
        <circle cx="204" cy="60" r="4"/><circle cx="226" cy="96" r="3"/><circle cx="96" cy="70" r="3"/>
      </g>
    </g>`,

  ufo: `
    <g>
      <ellipse cx="128" cy="196" rx="70" ry="16" fill="url(#neonGlow)"/>
      <path d="M64 148 a64 50 0 0 1 128 0 z" fill="url(#glass)" ${EDGE}/>
      <ellipse cx="108" cy="118" rx="14" ry="9" fill="#fff" opacity="0.5" transform="rotate(-20 108 118)"/>
      <ellipse cx="128" cy="154" rx="100" ry="36" fill="url(#metal)" ${EDGE}/>
      <path d="M28 154 q100 26 200 0 q-100 44 -200 0 Z" fill="#8a5cff" opacity="0.35"/>
      <g fill="#22e0ff">
        <circle cx="62" cy="152" r="8"/><circle cx="96" cy="166" r="8"/>
        <circle cx="128" cy="172" r="8"/><circle cx="160" cy="166" r="8"/><circle cx="194" cy="152" r="8"/>
      </g>
      <g fill="#e8ffff" opacity="0.8">
        <circle cx="62" cy="150" r="3"/><circle cx="128" cy="170" r="3"/><circle cx="194" cy="150" r="3"/>
      </g>
    </g>`,

  alien: `
    <g>
      <path d="M96 62 q-14 -34 -40 -38 q6 28 24 44" fill="none" stroke="#6ad83a" stroke-width="8" stroke-linecap="round"/>
      <path d="M160 62 q14 -34 40 -38 q-6 28 -24 44" fill="none" stroke="#6ad83a" stroke-width="8" stroke-linecap="round"/>
      <circle cx="52" cy="22" r="10" fill="#ff3fa4"/>
      <circle cx="204" cy="22" r="10" fill="#ff3fa4"/>
      <path d="M128 56 q58 0 58 62 q0 78 -58 104 q-58 -26 -58 -104 q0 -62 58 -62 Z" fill="url(#alienSkin)" ${EDGE}/>
      <ellipse cx="100" cy="120" rx="24" ry="18" fill="#0a1a10" transform="rotate(-18 100 120)"/>
      <ellipse cx="156" cy="120" rx="24" ry="18" fill="#0a1a10" transform="rotate(18 156 120)"/>
      <ellipse cx="94" cy="114" rx="7" ry="5" fill="#e8ffff" opacity="0.8"/>
      <ellipse cx="162" cy="114" rx="7" ry="5" fill="#e8ffff" opacity="0.8"/>
      <path d="M112 178 q16 10 32 0" fill="none" stroke="#0a2a10" stroke-width="6" stroke-linecap="round"/>
      <path d="M110 66 q18 -10 36 0" fill="none" stroke="#d8ffb0" stroke-width="5" opacity="0.5" stroke-linecap="round"/>
    </g>`,

  planet: `
    <g>
      <g transform="rotate(-14 128 132)">
        <ellipse cx="128" cy="132" rx="112" ry="30" fill="none" stroke="url(#ring)" stroke-width="16" opacity="0.9"/>
      </g>
      <circle cx="128" cy="124" r="68" fill="url(#planetSkin)" ${EDGE}/>
      <path d="M76 96 q30 -14 54 4 q-18 26 -50 22 q-14 -12 -4 -26 Z" fill="#7fe8ff" opacity="0.35"/>
      <path d="M112 162 q30 -10 52 6 q-24 18 -48 10 q-10 -8 -4 -16 Z" fill="#ff3fa4" opacity="0.3"/>
      <ellipse cx="102" cy="92" rx="20" ry="12" fill="#fff" opacity="0.45" transform="rotate(-25 102 92)"/>
      <g transform="rotate(-14 128 132)">
        <path d="M16 132 q112 44 224 0" fill="none" stroke="url(#ring)" stroke-width="16"/>
      </g>
      <g fill="#fff" opacity="0.85">
        <circle cx="212" cy="54" r="4"/><circle cx="40" cy="86" r="3"/><circle cx="196" cy="206" r="3.5"/>
      </g>
    </g>`,

  nova: `
    <g>
      <circle cx="128" cy="128" r="126" fill="url(#starGlow)"/>
      <path d="M128 6 L150 100 L246 128 L150 156 L128 250 L106 156 L10 128 L106 100 Z" fill="#22e0ff" opacity="0.55"/>
      <path d="M128 42 L144 112 L214 128 L144 144 L128 214 L112 144 L42 128 L112 112 Z" fill="#e8ffff"/>
      <path d="M128 66 L138 118 L190 128 L138 138 L128 190 L118 138 L66 128 L118 118 Z" fill="#fff"/>
      <g transform="rotate(45 128 128)">
        <path d="M128 52 L140 116 L204 128 L140 140 L128 204 L116 140 L52 128 L116 116 Z" fill="#ff3fa4" opacity="0.75"/>
      </g>
      <circle cx="128" cy="128" r="26" fill="#fff"/>
      <circle cx="120" cy="120" r="10" fill="#e8ffff" opacity="0.9"/>
    </g>`,

  eclipse: `
    <g>
      <circle cx="128" cy="128" r="124" fill="url(#corona)"/>
      <circle cx="128" cy="128" r="84" fill="#ffd76a" opacity="0.25"/>
      <circle cx="128" cy="128" r="72" fill="none" stroke="#ffd76a" stroke-width="10"/>
      <circle cx="128" cy="128" r="66" fill="#ff8a3a" opacity="0.5"/>
      <circle cx="128" cy="128" r="60" fill="#08040f"/>
      <circle cx="128" cy="128" r="60" fill="none" stroke="#fff2c0" stroke-width="3" opacity="0.8"/>
      <g stroke="#ffe9b0" stroke-width="5" stroke-linecap="round" opacity="0.9">
        <path d="M128 24 v20"/><path d="M128 212 v20"/>
        <path d="M24 128 h20"/><path d="M212 128 h20"/>
      </g>
      <g stroke="#ffd76a" stroke-width="4" stroke-linecap="round" opacity="0.6">
        <path d="M54 54 l14 14"/><path d="M202 54 l-14 14"/><path d="M54 202 l14 -14"/><path d="M202 202 l-14 -14"/>
      </g>
      <circle cx="176" cy="80" r="9" fill="#fff"/>
      <circle cx="176" cy="80" r="16" fill="#fff" opacity="0.25"/>
    </g>`,
};
