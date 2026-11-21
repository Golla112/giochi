/**
 * Simboli del gioco frutta: frutta glossata con contorno bianco, come i
 * classici "hot". Tutto SVG, nessun asset di terzi.
 */

export const DEFS = `
  <defs>
    <radialGradient id="ballRed" cx="0.35" cy="0.28" r="0.85">
      <stop offset="0" stop-color="#ff8a72"/><stop offset="0.5" stop-color="#d81f2a"/><stop offset="1" stop-color="#6e0810"/>
    </radialGradient>
    <radialGradient id="ballYellow" cx="0.34" cy="0.28" r="0.85">
      <stop offset="0" stop-color="#fffbd0"/><stop offset="0.45" stop-color="#f7c81a"/><stop offset="1" stop-color="#9a6400"/>
    </radialGradient>
    <radialGradient id="ballOrange" cx="0.34" cy="0.28" r="0.85">
      <stop offset="0" stop-color="#ffd79a"/><stop offset="0.5" stop-color="#f08a1c"/><stop offset="1" stop-color="#8f4400"/>
    </radialGradient>
    <radialGradient id="ballPurple" cx="0.34" cy="0.28" r="0.85">
      <stop offset="0" stop-color="#d2a5ff"/><stop offset="0.5" stop-color="#7a2ec8"/><stop offset="1" stop-color="#360a5e"/>
    </radialGradient>
    <radialGradient id="ballBlue" cx="0.34" cy="0.28" r="0.85">
      <stop offset="0" stop-color="#a9e0ff"/><stop offset="0.5" stop-color="#2f6fd0"/><stop offset="1" stop-color="#0d2450"/>
    </radialGradient>
    <linearGradient id="rind" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9ae86a"/><stop offset="0.5" stop-color="#4faa2a"/><stop offset="1" stop-color="#1f5c12"/>
    </linearGradient>
    <linearGradient id="flesh" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ff8080"/><stop offset="0.55" stop-color="#e02a3a"/><stop offset="1" stop-color="#a01020"/>
    </linearGradient>
    <linearGradient id="starGold" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0" stop-color="#fffde0"/><stop offset="0.4" stop-color="#ffd21e"/><stop offset="1" stop-color="#b07000"/>
    </linearGradient>
  </defs>`;

const W = 'stroke="#ffffff" stroke-width="11" stroke-linejoin="round"';

export const SYMBOLS = {
  cherry: `
    <g ${W} stroke-linecap="round">
      <path d="M128 62 C118 104 100 130 84 158" fill="none" stroke="#3f8a2a" stroke-width="9"/>
      <path d="M128 62 C140 104 156 132 172 152" fill="none" stroke="#3f8a2a" stroke-width="9"/>
      <path d="M128 64 q-28 -20 -50 -4 q24 24 50 4" fill="#54b236" stroke="#ffffff" stroke-width="8"/>
      <circle cx="84" cy="184" r="46" fill="url(#ballRed)"/>
      <circle cx="174" cy="176" r="50" fill="url(#ballRed)"/>
    </g>
    <ellipse cx="68" cy="166" rx="15" ry="9" fill="#fff" opacity="0.6" transform="rotate(-25 68 166)"/>
    <ellipse cx="156" cy="156" rx="16" ry="10" fill="#fff" opacity="0.55" transform="rotate(-25 156 156)"/>`,

  lemon: `
    <g ${W}>
      <ellipse cx="128" cy="136" rx="88" ry="68" fill="url(#ballYellow)" transform="rotate(-12 128 136)"/>
    </g>
    <ellipse cx="92" cy="108" rx="27" ry="13" fill="#fff" opacity="0.6" transform="rotate(-22 92 108)"/>
    <path d="M44 148 q12 -34 44 -50" fill="none" stroke="#fffde0" stroke-width="7" opacity="0.45" stroke-linecap="round"/>`,

  orange: `
    <g ${W}>
      <circle cx="128" cy="142" r="84" fill="url(#ballOrange)"/>
      <path d="M128 60 q-20 -16 -36 -4 q18 22 36 4" fill="#54b236" stroke="#ffffff" stroke-width="7"/>
    </g>
    <circle cx="98" cy="110" r="21" fill="#fff" opacity="0.45"/>
    <path d="M62 168 q14 30 44 42" fill="none" stroke="#ffd79a" stroke-width="7" opacity="0.4" stroke-linecap="round"/>`,

  plum: `
    <g ${W}>
      <ellipse cx="128" cy="142" rx="74" ry="84" fill="url(#ballPurple)"/>
    </g>
    <path d="M128 66 q-14 76 0 152" fill="none" stroke="#2e0852" stroke-width="5" opacity="0.35" stroke-linecap="round"/>
    <ellipse cx="100" cy="104" rx="19" ry="11" fill="#fff" opacity="0.5" transform="rotate(-20 100 104)"/>`,

  watermelon: `
    <g ${W}>
      <path d="M20 168 a108 108 0 0 1 216 0 z" fill="url(#rind)"/>
      <path d="M56 168 a72 72 0 0 1 144 0 z" fill="url(#flesh)"/>
    </g>
    <g fill="#2a1008">
      <ellipse cx="98" cy="136" rx="7" ry="11" transform="rotate(-18 98 136)"/>
      <ellipse cx="128" cy="126" rx="7" ry="11"/>
      <ellipse cx="158" cy="136" rx="7" ry="11" transform="rotate(18 158 136)"/>
      <ellipse cx="113" cy="154" rx="7" ry="11" transform="rotate(-8 113 154)"/>
      <ellipse cx="145" cy="154" rx="7" ry="11" transform="rotate(8 145 154)"/>
    </g>
    <path d="M60 96 a80 80 0 0 1 40 -28" fill="none" stroke="#fff" stroke-width="7" opacity="0.4" stroke-linecap="round"/>`,

  grapes: `
    <g stroke="#ffffff" stroke-width="8" stroke-linejoin="round">
      <path d="M132 52 q-32 -20 -54 -4 q26 24 54 4" fill="#54b236"/>
      <g fill="url(#ballBlue)">
        <circle cx="92" cy="112" r="28"/><circle cx="130" cy="104" r="28"/><circle cx="168" cy="112" r="28"/>
        <circle cx="74" cy="152" r="28"/><circle cx="112" cy="146" r="28"/><circle cx="150" cy="146" r="28"/><circle cx="186" cy="152" r="28"/>
        <circle cx="94" cy="190" r="28"/><circle cx="132" cy="186" r="28"/><circle cx="168" cy="190" r="28"/>
        <circle cx="113" cy="226" r="27"/><circle cx="150" cy="226" r="27"/>
      </g>
    </g>
    <g fill="#fff" opacity="0.45">
      <ellipse cx="80" cy="100" rx="9" ry="6" transform="rotate(-25 80 100)"/>
      <ellipse cx="118" cy="92" rx="9" ry="6" transform="rotate(-25 118 92)"/>
      <ellipse cx="156" cy="100" rx="9" ry="6" transform="rotate(-25 156 100)"/>
    </g>`,

  star: `
    <g ${W}>
      <path d="M128 22 L158 102 L244 106 L176 160 L200 242 L128 194 L56 242 L80 160 L12 106 L98 102 Z"
            fill="url(#starGold)"/>
    </g>
    <path d="M128 58 L147 106 L128 128 L109 106 Z" fill="#fff" opacity="0.45"/>`,
};
