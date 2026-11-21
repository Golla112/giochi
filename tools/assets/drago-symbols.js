/**
 * Simboli del gioco orientale: oro, lacca rossa e giada. Tutto SVG.
 *
 * Premium: lanterna -> ventaglio -> lingotto -> carpa -> drago.
 * Speciali: perla del drago (wild), petardo (scatter).
 */

export const DEFS = `
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#fff6d0"/><stop offset="0.42" stop-color="#eec03c"/>
      <stop offset="1" stop-color="#8a5a08"/>
    </linearGradient>
    <linearGradient id="goldFlat" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff0b8"/><stop offset="0.5" stop-color="#e0aa2a"/>
      <stop offset="1" stop-color="#7a4a06"/>
    </linearGradient>
    <radialGradient id="lacquer" cx="0.36" cy="0.26" r="0.86">
      <stop offset="0" stop-color="#ff6a4a"/><stop offset="0.45" stop-color="#c81e1e"/>
      <stop offset="1" stop-color="#5a0606"/>
    </radialGradient>
    <linearGradient id="jade" x1="0" y1="0" x2="0.5" y2="1">
      <stop offset="0" stop-color="#b6f5d0"/><stop offset="0.45" stop-color="#3fb98a"/>
      <stop offset="1" stop-color="#0d5c46"/>
    </linearGradient>
    <radialGradient id="pearl" cx="0.34" cy="0.28" r="0.8">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#f4e8d0"/>
      <stop offset="1" stop-color="#b99a6a"/>
    </radialGradient>
    <radialGradient id="pearlGlow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0.35" stop-color="#ffd76a" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ember" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fffbe0"/><stop offset="0.5" stop-color="#ffc23a" stop-opacity="0.8"/>
      <stop offset="1" stop-color="#ff5a1a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="koiBody" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="#fff4e0"/><stop offset="0.5" stop-color="#f6c98a"/>
      <stop offset="1" stop-color="#c98a3a"/>
    </linearGradient>
    <clipPath id="koiClip5">
      <ellipse cx="128" cy="140" rx="76" ry="52" transform="rotate(-6 128 140)"/>
    </clipPath>
    <clipPath id="lanternClip">
      <ellipse cx="128" cy="126" rx="62" ry="74"/>
    </clipPath>
  </defs>`;

const GOLD_EDGE = 'stroke="#5a3206" stroke-width="4"';
const DARK_EDGE = 'stroke="#3a0606" stroke-width="4"';

export const LETTERS = {
  ten: { text: '10', color: '#e0388f' },
  jack: { text: 'J', color: '#2f86e0' },
  queen: { text: 'Q', color: '#2bb0b8' },
  king: { text: 'K', color: '#e04a2f' },
  ace: { text: 'A', color: '#e8b84b' },
};

export const SYMBOLS = {
  lantern: `
    <g>
      <path d="M128 20 v16" stroke="#eec03c" stroke-width="6" stroke-linecap="round"/>
      <rect x="106" y="34" width="44" height="12" rx="5" fill="url(#goldFlat)" ${GOLD_EDGE}/>
      <ellipse cx="128" cy="126" rx="62" ry="74" fill="url(#lacquer)" ${DARK_EDGE}/>
      <g clip-path="url(#lanternClip)" stroke="#7a0a0a" stroke-width="3" opacity="0.45" fill="none">
        <path d="M100 54 q-14 72 0 144"/>
        <path d="M128 52 v148"/>
        <path d="M156 54 q14 72 0 144"/>
      </g>
      <g clip-path="url(#lanternClip)">
        <ellipse cx="98" cy="92" rx="15" ry="30" fill="#fff" opacity="0.32" transform="rotate(-12 98 92)"/>
        <path d="M66 168 q62 34 124 0 v32 h-124 z" fill="#7a0a0a" opacity="0.25"/>
      </g>
      <rect x="104" y="192" width="48" height="14" rx="5" fill="url(#goldFlat)" ${GOLD_EDGE}/>
      <path d="M128 206 v22" stroke="#eec03c" stroke-width="5" stroke-linecap="round"/>
      <g stroke="#eec03c" stroke-width="4" stroke-linecap="round">
        <path d="M118 228 l-5 18"/><path d="M128 229 v20"/><path d="M138 228 l5 18"/>
      </g>
    </g>`,

  fan: `
    <g>
      <path d="M128 212 L28 92 Q128 -8 228 92 Z" fill="url(#lacquer)" stroke="#5a0606" stroke-width="5" stroke-linejoin="round"/>
      <g stroke="url(#goldFlat)" stroke-width="6" stroke-linecap="round" opacity="0.95">
        <path d="M128 208 L68 60"/>
        <path d="M128 208 L98 47"/>
        <path d="M128 208 L128 42"/>
        <path d="M128 208 L158 47"/>
        <path d="M128 208 L188 60"/>
      </g>
      <path d="M28 92 Q128 -8 228 92" fill="none" stroke="url(#goldFlat)" stroke-width="9" stroke-linecap="round"/>
      <path d="M128 212 L28 92" fill="none" stroke="url(#goldFlat)" stroke-width="6"/>
      <path d="M128 212 L228 92" fill="none" stroke="url(#goldFlat)" stroke-width="6"/>
      <g fill="#ffe9a8" opacity="0.5">
        <circle cx="128" cy="70" r="8"/><circle cx="92" cy="80" r="6"/><circle cx="164" cy="80" r="6"/>
      </g>
      <circle cx="128" cy="210" r="14" fill="url(#goldFlat)" ${GOLD_EDGE}/>
    </g>`,

  ingot: `
    <g>
      <path d="M24 178 Q128 222 232 178 L212 134 Q128 172 44 134 Z" fill="url(#gold)" ${GOLD_EDGE}/>
      <path d="M44 134 Q128 172 212 134 Q192 88 128 88 Q64 88 44 134 Z" fill="url(#goldFlat)" ${GOLD_EDGE}/>
      <path d="M62 128 Q128 158 194 128 Q176 104 128 104 Q80 104 62 128 Z" fill="#fff6d0" opacity="0.55"/>
      <ellipse cx="96" cy="112" rx="20" ry="9" fill="#fff" opacity="0.6" transform="rotate(-8 96 112)"/>
      <path d="M56 182 q72 30 144 0" fill="none" stroke="#fff0b8" stroke-width="5" opacity="0.5" stroke-linecap="round"/>
      <circle cx="44" cy="150" r="7" fill="#5a3206" opacity="0.5"/>
      <circle cx="212" cy="150" r="7" fill="#5a3206" opacity="0.5"/>
    </g>`,

  koi: `
    <g>
      <path d="M50 138 L14 96 Q36 138 14 184 L50 148 Z" fill="#f0b060" stroke="#8a3a10" stroke-width="5" stroke-linejoin="round"/>
      <path d="M118 92 q26 -30 50 -12 q-16 12 -22 24 Z" fill="#f6c98a" stroke="#8a3a10" stroke-width="5" stroke-linejoin="round"/>
      <ellipse cx="128" cy="140" rx="76" ry="52" fill="url(#koiBody)" stroke="#8a3a10" stroke-width="5" transform="rotate(-6 128 140)"/>
      <g clip-path="url(#koiClip5)" fill="url(#lacquer)">
        <ellipse cx="112" cy="116" rx="34" ry="22" transform="rotate(-16 112 116)"/>
        <ellipse cx="166" cy="156" rx="30" ry="20" transform="rotate(14 166 156)"/>
        <ellipse cx="86" cy="168" rx="26" ry="16" transform="rotate(-10 86 168)"/>
      </g>
      <path d="M150 176 q22 24 2 34 q-18 -8 -24 -28 Z" fill="#f6c98a" stroke="#8a3a10" stroke-width="5" stroke-linejoin="round"/>
      <circle cx="184" cy="130" r="9" fill="#2a1208"/>
      <circle cx="182" cy="127" r="3.4" fill="#fff"/>
      <path d="M198 148 q8 4 12 2" fill="none" stroke="#8a3a10" stroke-width="4" stroke-linecap="round"/>
      <g stroke="#5a1a04" stroke-width="3" opacity="0.5" stroke-linecap="round">
        <path d="M104 120 l14 12"/><path d="M160 150 l12 10"/><path d="M84 160 l12 10"/>
      </g>
      <path d="M96 118 q30 -16 58 -6" fill="none" stroke="#fff" stroke-width="5" opacity="0.5" stroke-linecap="round"/>
    </g>`,

  dragon: `
    <g>
      <path d="M62 92 q-24 -40 -14 -66 q22 14 30 44" fill="url(#goldFlat)" stroke="#5a3206" stroke-width="4" stroke-linejoin="round"/>
      <path d="M194 92 q24 -40 14 -66 q-22 14 -30 44" fill="url(#goldFlat)" stroke="#5a3206" stroke-width="4" stroke-linejoin="round"/>
      <path d="M128 34 q-62 0 -72 62 q-8 44 12 78 q20 34 60 36 q40 -2 60 -36 q20 -34 12 -78 q-10 -62 -72 -62 Z"
            fill="url(#lacquer)" stroke="#3a0606" stroke-width="5"/>
      <path d="M56 96 q-18 6 -26 22 q18 4 32 -6" fill="#eec03c" stroke="#5a3206" stroke-width="3"/>
      <path d="M200 96 q18 6 26 22 q-18 4 -32 -6" fill="#eec03c" stroke="#5a3206" stroke-width="3"/>
      <g fill="url(#goldFlat)" stroke="#5a3206" stroke-width="3">
        <path d="M92 74 l14 20 l-22 4 z"/>
        <path d="M164 74 l-14 20 l22 4 z"/>
        <path d="M128 66 l10 18 h-20 z"/>
      </g>
      <g>
        <ellipse cx="100" cy="122" rx="20" ry="14" fill="#ffe9a8"/>
        <ellipse cx="156" cy="122" rx="20" ry="14" fill="#ffe9a8"/>
        <ellipse cx="102" cy="123" rx="8" ry="11" fill="#2a0a04"/>
        <ellipse cx="154" cy="123" rx="8" ry="11" fill="#2a0a04"/>
        <circle cx="99" cy="118" r="3" fill="#fff"/>
        <circle cx="151" cy="118" r="3" fill="#fff"/>
      </g>
      <path d="M84 100 q16 -10 32 -2" fill="none" stroke="#ffd76a" stroke-width="6" stroke-linecap="round"/>
      <path d="M140 98 q16 -8 32 2" fill="none" stroke="#ffd76a" stroke-width="6" stroke-linecap="round"/>
      <path d="M112 156 q16 -12 32 0 q-5 30 -16 36 q-11 -6 -16 -36 Z" fill="#f6c1a0" stroke="#5a0606" stroke-width="4"/>
      <g fill="#2a0a04">
        <ellipse cx="121" cy="167" rx="4" ry="6"/>
        <ellipse cx="135" cy="167" rx="4" ry="6"/>
      </g>
      <g fill="#fff" stroke="#5a0606" stroke-width="3">
        <path d="M116 152 l5 11 l-10 -2 z"/>
        <path d="M140 152 l-5 11 l10 -2 z"/>
      </g>
      <path d="M110 196 q18 14 36 0" fill="none" stroke="#ff9a6a" stroke-width="5" stroke-linecap="round"/>
      <path d="M104 182 q24 14 48 0" fill="none" stroke="#5a0606" stroke-width="4" stroke-linecap="round" opacity="0.6"/>
      <path d="M74 148 q-22 10 -40 2" fill="none" stroke="#eec03c" stroke-width="5" stroke-linecap="round"/>
      <path d="M182 148 q22 10 40 2" fill="none" stroke="#eec03c" stroke-width="5" stroke-linecap="round"/>
    </g>`,

  pearl: `
    <g>
      <circle cx="128" cy="128" r="120" fill="url(#pearlGlow)"/>
      <g stroke="url(#goldFlat)" stroke-width="8" fill="none" stroke-linecap="round">
        <path d="M128 12 q30 20 22 46"/>
        <path d="M244 128 q-20 30 -46 22"/>
        <path d="M128 244 q-30 -20 -22 -46"/>
        <path d="M12 128 q20 -30 46 -22"/>
      </g>
      <circle cx="128" cy="130" r="76" fill="url(#goldFlat)" stroke="#5a3206" stroke-width="5"/>
      <circle cx="128" cy="130" r="70" fill="#3a2008"/>
      <circle cx="128" cy="130" r="66" fill="url(#pearl)"/>
      <ellipse cx="102" cy="104" rx="20" ry="14" fill="#fff" opacity="0.9" transform="rotate(-25 102 104)"/>
      <ellipse cx="156" cy="164" rx="26" ry="15" fill="#d8b98a" opacity="0.45" transform="rotate(-25 156 164)"/>
      <path d="M78 172 q22 34 62 38" fill="none" stroke="#fff" stroke-width="6" opacity="0.35" stroke-linecap="round"/>
      <g fill="#fff" opacity="0.95">
        <path d="M128 40 l7 18 l-7 7 l-7 -7 z"/>
      </g>
    </g>`,

  firecracker: `
    <g transform="rotate(-18 128 128)">
      <rect x="100" y="58" width="56" height="132" rx="14" fill="url(#lacquer)" stroke="#3a0606" stroke-width="5"/>
      <rect x="100" y="92" width="56" height="16" fill="url(#goldFlat)" ${GOLD_EDGE}/>
      <rect x="100" y="150" width="56" height="16" fill="url(#goldFlat)" ${GOLD_EDGE}/>
      <rect x="100" y="58" width="20" height="132" fill="#fff" opacity="0.18"/>
      <path d="M100 62 q28 -26 56 0 z" fill="url(#goldFlat)" stroke="#5a3206" stroke-width="4"/>
      <path d="M128 58 q4 -34 34 -40" fill="none" stroke="#8a6a3a" stroke-width="5" stroke-linecap="round"/>
      <circle cx="170" cy="14" r="26" fill="url(#ember)"/>
      <g stroke="#ffc23a" stroke-width="5" stroke-linecap="round">
        <path d="M170 2 v-6"/><path d="M186 22 l6 4"/><path d="M154 24 l-6 4"/>
      </g>
      <circle cx="170" cy="16" r="7" fill="#fffbe0"/>
      <g fill="#ffe9a8" opacity="0.8">
        <circle cx="74" cy="44" r="4"/><circle cx="60" cy="210" r="5"/><circle cx="196" cy="196" r="4"/>
      </g>
    </g>`,
};
