/**
 * Simboli del gioco nordico: pietra, ghiaccio e argento. Tutto SVG.
 *
 * Premium: runa -> corno -> ascia -> lupo -> corvo.
 * Speciali: martello di Thor (wild), cerchio runico (scatter).
 */

export const DEFS = `
  <defs>
    <linearGradient id="iceSilver" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#f4fdff"/><stop offset="0.42" stop-color="#a8dcef"/>
      <stop offset="1" stop-color="#3f7d9a"/>
    </linearGradient>
    <linearGradient id="steel" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#e6f4fb"/><stop offset="0.45" stop-color="#93b0c2"/>
      <stop offset="1" stop-color="#33505f"/>
    </linearGradient>
    <linearGradient id="steelDark" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8fa8b8"/><stop offset="0.5" stop-color="#4a6577"/>
      <stop offset="1" stop-color="#1b2d38"/>
    </linearGradient>
    <radialGradient id="stoneBlue" cx="0.34" cy="0.24" r="0.86">
      <stop offset="0" stop-color="#8fb6cc"/><stop offset="0.5" stop-color="#3f6a84"/>
      <stop offset="1" stop-color="#152c3a"/>
    </radialGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#4a2c12"/><stop offset="0.45" stop-color="#a8763f"/>
      <stop offset="1" stop-color="#3f240c"/>
    </linearGradient>
    <radialGradient id="frost" cx="0.35" cy="0.3" r="0.85">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#c4e8f8"/>
      <stop offset="1" stop-color="#679ab8"/>
    </radialGradient>
    <radialGradient id="glowIce" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0.2" stop-color="#bfeeff" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#5fc4ee" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fur" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="#9fb4c4"/><stop offset="0.5" stop-color="#5a7284"/>
      <stop offset="1" stop-color="#22343f"/>
    </linearGradient>
    <linearGradient id="feather" x1="0" y1="0" x2="0.7" y2="1">
      <stop offset="0" stop-color="#4a6376"/><stop offset="0.5" stop-color="#1d2b36"/>
      <stop offset="1" stop-color="#080f15"/>
    </linearGradient>
  </defs>`;

const ICE_EDGE = 'stroke="#0c2534" stroke-width="5"';
const GLOW = 'filter="none"';

export const LETTERS = {
  ten: { text: '10', color: '#4fb8d8' },
  jack: { text: 'J', color: '#7f9ce8' },
  queen: { text: 'Q', color: '#4fd0bc' },
  king: { text: 'K', color: '#8fc8e8' },
  ace: { text: 'A', color: '#cfe8f8' },
};

export const SYMBOLS = {
  rune: `
    <g>
      <path d="M62 44 q66 -20 132 0 q16 62 4 146 q-70 26 -138 0 q-8 -74 2 -146 Z"
            fill="url(#stoneBlue)" ${ICE_EDGE}/>
      <path d="M80 58 q48 -12 96 0" fill="none" stroke="#e8f8ff" stroke-width="5" opacity="0.45" stroke-linecap="round"/>
      <path d="M74 178 q54 16 110 0" fill="none" stroke="#0c2534" stroke-width="4" opacity="0.35" stroke-linecap="round"/>
      <g stroke="#bff0ff" stroke-width="14" opacity="0.25" stroke-linecap="round" fill="none">
        <path d="M124 82 v94"/><path d="M124 94 l32 28 l-32 28"/>
      </g>
      <g stroke="#eafcff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M124 82 v94"/><path d="M124 94 l32 28 l-32 28"/>
      </g>
      <circle cx="96" cy="120" r="5" fill="#eafcff" opacity="0.35"/>
      <circle cx="156" cy="160" r="4" fill="#eafcff" opacity="0.3"/>
    </g>`,

  horn: `
    <g>
      <path d="M100 214 C56 138 96 66 176 34 L196 42 C178 66 170 90 158 104 C118 152 124 186 146 218 Z"
            fill="url(#iceSilver)" ${ICE_EDGE} stroke-linejoin="round"/>
      <ellipse cx="123" cy="216" rx="25" ry="11" fill="url(#steel)" ${ICE_EDGE}/>
      <ellipse cx="123" cy="214" rx="16" ry="6" fill="#4a2a0c"/>
      <path d="M110 190 q22 -12 40 -24 l9 15 q-22 14 -41 24 Z" fill="url(#steel)" ${ICE_EDGE} stroke-linejoin="round"/>
      <path d="M176 34 L196 42 L180 64 Z" fill="url(#steel)" ${ICE_EDGE} stroke-linejoin="round"/>
      <path d="M112 194 C84 140 116 84 174 50" fill="none" stroke="#f4fdff" stroke-width="6" opacity="0.55" stroke-linecap="round"/>
      <path d="M132 206 C118 158 142 112 172 84" fill="none" stroke="#0c2534" stroke-width="4" opacity="0.2" stroke-linecap="round"/>
      <circle cx="152" cy="120" r="5" fill="#f4fdff" opacity="0.5"/>
    </g>`,

  axe: `
    <g>
      <rect x="116" y="32" width="24" height="204" rx="9" fill="url(#wood)" ${ICE_EDGE}/>
      <path d="M116 54 q-80 -8 -102 66 q48 44 102 34 Z" fill="url(#steel)" ${ICE_EDGE} stroke-linejoin="round"/>
      <path d="M140 54 q80 -8 102 66 q-48 44 -102 34 Z" fill="url(#steel)" ${ICE_EDGE} stroke-linejoin="round"/>
      <path d="M16 120 q50 36 100 30" fill="none" stroke="#f4fdff" stroke-width="8" opacity="0.8" stroke-linecap="round"/>
      <path d="M240 120 q-50 36 -100 30" fill="none" stroke="#f4fdff" stroke-width="8" opacity="0.8" stroke-linecap="round"/>
      <path d="M116 62 q-46 10 -72 44" fill="none" stroke="#0c2534" stroke-width="4" opacity="0.28"/>
      <path d="M140 62 q46 10 72 44" fill="none" stroke="#0c2534" stroke-width="4" opacity="0.28"/>
      <rect x="104" y="44" width="48" height="26" rx="8" fill="url(#steelDark)" ${ICE_EDGE}/>
      <rect x="108" y="150" width="40" height="18" rx="6" fill="url(#steelDark)" ${ICE_EDGE}/>
      <rect x="108" y="192" width="40" height="18" rx="6" fill="url(#steelDark)" ${ICE_EDGE}/>
      <path d="M128 34 q-8 -18 10 -26" fill="none" stroke="#9fd6f0" stroke-width="5" stroke-linecap="round"/>
    </g>`,

  wolf: `
    <g>
      <path d="M74 84 L58 30 L104 62 Z" fill="url(#fur)" ${ICE_EDGE} stroke-linejoin="round"/>
      <path d="M182 84 L198 30 L152 62 Z" fill="url(#fur)" ${ICE_EDGE} stroke-linejoin="round"/>
      <path d="M74 74 L68 44 L96 62 Z" fill="#1b2b34" opacity="0.6"/>
      <path d="M182 74 L188 44 L160 62 Z" fill="#1b2b34" opacity="0.6"/>
      <path d="M128 40 q-58 0 -72 56 q-10 42 8 72 q16 28 64 30 q48 -2 64 -30 q18 -30 8 -72 q-14 -56 -72 -56 Z"
            fill="url(#fur)" ${ICE_EDGE}/>
      <path d="M128 132 q-26 0 -32 24 q0 30 32 36 q32 -6 32 -36 q-6 -24 -32 -24 Z" fill="#c4dbe8" ${ICE_EDGE}/>
      <path d="M104 138 q24 -14 48 0 q4 6 -2 12 l-22 -8 l-22 8 q-6 -6 -2 -12 Z" fill="#1b2b34" opacity="0.55"/>
      <path d="M114 152 h28 q5 0 5 6 l-19 13 l-19 -13 q0 -6 5 -6 Z" fill="#12242e"/>
      <g fill="#f4fdff">
        <path d="M118 172 l5 12 l-11 -4 Z"/><path d="M138 172 l-5 12 l11 -4 Z"/>
      </g>
      <ellipse cx="96" cy="104" rx="17" ry="12" fill="#dff4ff" transform="rotate(-12 96 104)"/>
      <ellipse cx="160" cy="104" rx="17" ry="12" fill="#dff4ff" transform="rotate(12 160 104)"/>
      <ellipse cx="98" cy="105" rx="7" ry="9" fill="#0d3a4a"/>
      <ellipse cx="158" cy="105" rx="7" ry="9" fill="#0d3a4a"/>
      <circle cx="95" cy="100" r="3" fill="#fff"/>
      <circle cx="155" cy="100" r="3" fill="#fff"/>
      <g stroke="#22343f" stroke-width="5" opacity="0.4" stroke-linecap="round" fill="none">
        <path d="M62 150 q14 -12 30 -14"/><path d="M194 150 q-14 -12 -30 -14"/><path d="M70 180 q12 10 26 12"/><path d="M186 180 q-12 10 -26 12"/>
      </g>
      <path d="M88 74 q14 -14 30 -12" fill="none" stroke="#dff4ff" stroke-width="5" opacity="0.35" stroke-linecap="round"/>
    </g>`,

  raven: `
    <g>
      <path d="M52 222 q-8 -68 34 -108 q34 -32 82 -30 l-4 44 q-38 2 -60 28 q-20 24 -18 66 Z"
            fill="url(#feather)" ${ICE_EDGE} stroke-linejoin="round"/>
      <circle cx="144" cy="98" r="48" fill="url(#feather)" ${ICE_EDGE}/>
      <path d="M186 82 q42 8 58 26 q-18 24 -56 26 q-8 -24 -2 -52 Z" fill="#5a7484" ${ICE_EDGE} stroke-linejoin="round"/>
      <path d="M188 108 q30 4 50 0" fill="none" stroke="#0b1a22" stroke-width="5" stroke-linecap="round"/>
      <circle cx="152" cy="86" r="11" fill="#dff4ff"/>
      <circle cx="154" cy="87" r="5.5" fill="#08181f"/>
      <circle cx="150" cy="82" r="2.5" fill="#fff"/>
      <path d="M104 60 q-6 -28 14 -42 q2 20 14 32 Z" fill="url(#feather)" ${ICE_EDGE} stroke-linejoin="round"/>
      <path d="M126 50 q0 -26 20 -34 q0 20 8 32 Z" fill="url(#feather)" ${ICE_EDGE} stroke-linejoin="round"/>
      <g stroke="#9fd6f0" stroke-width="4" opacity="0.4" stroke-linecap="round" fill="none">
        <path d="M76 150 q26 -12 52 -6"/><path d="M70 180 q26 -8 50 -2"/><path d="M64 208 q24 -6 46 0"/>
      </g>
      <path d="M112 128 q22 -14 40 -6" fill="none" stroke="#9fd6f0" stroke-width="4" opacity="0.3" stroke-linecap="round"/>
    </g>`,

  hammer: `
    <g>
      <circle cx="128" cy="128" r="118" fill="url(#glowIce)"/>
      <path d="M46 62 h164 l-14 62 H60 Z" fill="url(#steel)" ${ICE_EDGE} stroke-linejoin="round"/>
      <path d="M60 124 h136 l-10 20 H70 Z" fill="url(#steelDark)" ${ICE_EDGE} stroke-linejoin="round"/>
      <path d="M62 74 h132" fill="none" stroke="#f4fdff" stroke-width="6" opacity="0.7" stroke-linecap="round"/>
      <g stroke="#bfeeff" stroke-width="7" stroke-linecap="round" fill="none">
        <path d="M120 84 v34"/><path d="M120 92 l22 18 l-22 18"/>
      </g>
      <rect x="112" y="144" width="32" height="68" rx="8" fill="url(#wood)" ${ICE_EDGE}/>
      <rect x="112" y="144" width="32" height="14" rx="6" fill="url(#steel)" ${ICE_EDGE}/>
      <circle cx="128" cy="226" r="16" fill="none" stroke="url(#steel)" stroke-width="9"/>
      <path d="M120 60 q8 -22 30 -26" fill="none" stroke="#9fd6f0" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
    </g>`,

  portal: `
    <g>
      <circle cx="128" cy="128" r="120" fill="url(#glowIce)"/>
      <circle cx="128" cy="128" r="92" fill="none" stroke="url(#iceSilver)" stroke-width="14"/>
      <circle cx="128" cy="128" r="74" fill="none" stroke="#bfeeff" stroke-width="4" opacity="0.7"/>
      <circle cx="128" cy="128" r="56" fill="url(#glowIce)"/>
      <g stroke="#eafcff" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.95">
        <path d="M128 74 v34"/><path d="M128 82 l20 16 l-20 16"/>
        <path d="M182 128 h-34"/><path d="M174 112 l-18 16 l18 16"/>
        <path d="M128 182 v-34"/><path d="M128 174 l-20 -16 l20 -16"/>
        <path d="M74 128 h34"/><path d="M82 112 l18 16 l-18 16"/>
      </g>
      <g stroke="#bfeeff" stroke-width="5" stroke-linecap="round" opacity="0.8">
        <path d="M104 104 l12 0"/><path d="M104 152 l12 0"/>
        <path d="M152 104 l-12 0"/><path d="M152 152 l-12 0"/>
      </g>
      <g fill="#eafcff" opacity="0.85">
        <circle cx="128" cy="128" r="8"/>
        <circle cx="128" cy="30" r="5"/><circle cx="128" cy="226" r="5"/>
        <circle cx="30" cy="128" r="5"/><circle cx="226" cy="128" r="5"/>
      </g>
    </g>`,
};
