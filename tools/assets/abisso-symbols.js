/**
 * Simboli del gioco abissale: corallo, acqua profonda e viola. Tutto SVG.
 *
 * Premium: stella marina -> medusa -> cavalluccio -> tartaruga -> kraken.
 * Speciali: tridente (wild), vortice (scatter).
 */

export const DEFS = `
  <defs>
    <linearGradient id="aqua" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#d8fff8"/><stop offset="0.45" stop-color="#4fd8c8"/>
      <stop offset="1" stop-color="#12606a"/>
    </linearGradient>
    <linearGradient id="deep" x1="0" y1="0" x2="0.5" y2="1">
      <stop offset="0" stop-color="#3f9ae0"/><stop offset="0.5" stop-color="#1c4f8a"/>
      <stop offset="1" stop-color="#08203a"/>
    </linearGradient>
    <radialGradient id="coral" cx="0.36" cy="0.28" r="0.86">
      <stop offset="0" stop-color="#ffb0a0"/><stop offset="0.5" stop-color="#e0563a"/>
      <stop offset="1" stop-color="#6e1408"/>
    </radialGradient>
    <radialGradient id="coralBright" cx="0.38" cy="0.3" r="0.92">
      <stop offset="0" stop-color="#ffd8c0"/><stop offset="0.4" stop-color="#ff8a5a"/>
      <stop offset="0.75" stop-color="#e0563a"/><stop offset="1" stop-color="#a02408"/>
    </radialGradient>
    <linearGradient id="shellCream" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#fff8e4"/><stop offset="0.45" stop-color="#f0c880"/>
      <stop offset="1" stop-color="#9a6a18"/>
    </linearGradient>
    <radialGradient id="shellPink" cx="0.5" cy="0.7" r="0.7">
      <stop offset="0" stop-color="#ffd8e0"/><stop offset="0.6" stop-color="#e08a9a"/>
      <stop offset="1" stop-color="#8a2a44"/>
    </radialGradient>
    <radialGradient id="jellyBody" cx="0.4" cy="0.25" r="0.85">
      <stop offset="0" stop-color="#f0d8ff"/><stop offset="0.5" stop-color="#b06ae0"/>
      <stop offset="1" stop-color="#4a1470"/>
    </radialGradient>
    <linearGradient id="shellGreen" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#d8f0b0"/><stop offset="0.45" stop-color="#6aa83a"/>
      <stop offset="1" stop-color="#2a5210"/>
    </linearGradient>
    <radialGradient id="glowAqua" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0.2" stop-color="#8ff8e8" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#20a0b8" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="turtleShell" x1="0" y1="0" x2="0.5" y2="1">
      <stop offset="0" stop-color="#8fe0c0"/><stop offset="0.45" stop-color="#2f8a6a"/>
      <stop offset="1" stop-color="#12402f"/>
    </linearGradient>
    <linearGradient id="goldTrident" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#fff8d0"/><stop offset="0.45" stop-color="#e8c04a"/>
      <stop offset="1" stop-color="#7a5a08"/>
    </linearGradient>
  </defs>`;

const EDGE = 'stroke="#04161d" stroke-width="5"';

export const LETTERS = {
  ten: { text: '10', color: '#3fc8d8' },
  jack: { text: 'J', color: '#5f8ae8' },
  queen: { text: 'Q', color: '#5fd0a8' },
  king: { text: 'K', color: '#c86ae0' },
  ace: { text: 'A', color: '#8fe8e0' },
};

export const SYMBOLS = {
  starfish: `
    <g>
      <path d="M128 24 L150 96 L222 96 L166 140 L188 214 L128 170 L68 214 L90 140 L34 96 L106 96 Z"
            fill="#e0563a" stroke-linejoin="round"
            stroke="#e0563a" stroke-width="34"/>
      <path d="M128 24 L150 96 L222 96 L166 140 L188 214 L128 170 L68 214 L90 140 L34 96 L106 96 Z"
            fill="url(#coralBright)" stroke="#7a1608" stroke-width="4" stroke-linejoin="round"/>
      <g fill="#ffd0c0" opacity="0.75">
        <circle cx="128" cy="62" r="6"/><circle cx="196" cy="108" r="6"/><circle cx="170" cy="182" r="6"/>
        <circle cx="86" cy="182" r="6"/><circle cx="60" cy="108" r="6"/>
        <circle cx="128" cy="118" r="5"/><circle cx="104" cy="146" r="4"/><circle cx="152" cy="146" r="4"/>
      </g>
      <path d="M128 34 v28" stroke="#ffd0c0" stroke-width="6" opacity="0.6" stroke-linecap="round"/>
    </g>`,

  jelly: `
    <g>
      <circle cx="128" cy="112" r="110" fill="url(#glowAqua)"/>
      <path d="M44 128 q0 -84 84 -84 q84 0 84 84 q-84 30 -168 0 Z" fill="url(#jellyBody)" ${EDGE}/>
      <path d="M66 118 q62 22 124 0" fill="none" stroke="#ffe8ff" stroke-width="6" opacity="0.5"/>
      <ellipse cx="102" cy="86" rx="16" ry="11" fill="#fff" opacity="0.6" transform="rotate(-20 102 86)"/>
      <g stroke="#c88af0" stroke-width="10" stroke-linecap="round" fill="none">
        <path d="M74 140 q-4 34 -18 54 q-6 16 4 26"/>
        <path d="M100 148 q-10 36 4 62"/>
        <path d="M128 150 q10 40 -4 70"/>
        <path d="M156 148 q10 36 -4 62"/>
        <path d="M182 140 q4 34 18 54 q6 16 -4 26"/>
      </g>
      <g stroke="#f0d8ff" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.7">
        <path d="M74 140 q-4 34 -18 54"/><path d="M182 140 q4 34 18 54"/>
      </g>
    </g>`,

  shell: `
    <g>
      <path d="M128 206 L32 118 A 96 96 0 0 1 224 118 Z" fill="url(#shellPink)" ${EDGE} stroke-linejoin="round"/>
      <path d="M128 198 L44 122 A 84 84 0 0 1 212 122 Z" fill="url(#shellCream)" stroke="#7a4a10" stroke-width="3" stroke-linejoin="round"/>
      <g stroke="#b07a2a" stroke-width="5" stroke-linecap="round" opacity="0.65">
        <path d="M128 194 V62"/><path d="M128 194 L76 76"/><path d="M128 194 L180 76"/>
        <path d="M128 194 L50 108"/><path d="M128 194 L206 108"/>
      </g>
      <path d="M128 192 L128 66" stroke="#fff8e4" stroke-width="4" opacity="0.7" stroke-linecap="round"/>
      <g fill="#fff8e4" opacity="0.55">
        <circle cx="104" cy="120" r="7"/><circle cx="152" cy="118" r="7"/><circle cx="128" cy="96" r="6"/>
      </g>
      <path d="M108 200 q20 -12 40 0 q-20 14 -40 0 Z" fill="url(#shellCream)" ${EDGE} stroke-linejoin="round"/>
    </g>`,

  turtle: `
    <g>
      <g fill="#3f8a6a" ${EDGE} stroke-linejoin="round">
        <path d="M52 96 q-30 -22 -34 -50 q30 6 48 30 Z"/>
        <path d="M204 96 q30 -22 34 -50 q-30 6 -48 30 Z"/>
        <path d="M46 156 q-30 22 -34 50 q30 -6 48 -30 Z"/>
        <path d="M210 156 q30 22 34 50 q-30 -6 -48 -30 Z"/>
      </g>
      <circle cx="214" cy="104" r="26" fill="#4fa87a" ${EDGE}/>
      <circle cx="222" cy="98" r="5" fill="#08181f"/>
      <path d="M128 44 q68 0 68 62 q0 62 -68 62 q-68 0 -68 -62 q0 -62 68 -62 Z"
            fill="url(#turtleShell)" ${EDGE}/>
      <g fill="none" stroke="#12402f" stroke-width="5" opacity="0.6">
        <path d="M128 48 v116"/><path d="M62 106 h132"/>
        <path d="M92 62 q16 22 4 46"/><path d="M164 62 q-16 22 -4 46"/>
        <path d="M92 156 q16 -22 4 -42"/><path d="M164 156 q-16 -22 -4 -42"/>
      </g>
      <ellipse cx="100" cy="72" rx="20" ry="12" fill="#bff8e0" opacity="0.45" transform="rotate(-24 100 72)"/>
      <path d="M62 124 q66 26 132 0" fill="none" stroke="#bff8e0" stroke-width="4" opacity="0.3"/>
    </g>`,

  kraken: `
    <g>
      <path d="M128 22 q76 0 82 78 q4 46 -20 62 q-30 20 -62 20 q-32 0 -62 -20 q-24 -16 -20 -62 q6 -78 82 -78 Z"
            fill="url(#deep)" ${EDGE}/>
      <path d="M62 84 q66 26 132 0" fill="none" stroke="#8fd8ff" stroke-width="5" opacity="0.35"/>
      <ellipse cx="98" cy="106" rx="24" ry="20" fill="#e8fbff"/>
      <ellipse cx="158" cy="106" rx="24" ry="20" fill="#e8fbff"/>
      <ellipse cx="100" cy="108" rx="11" ry="14" fill="#06161f"/>
      <ellipse cx="156" cy="108" rx="11" ry="14" fill="#06161f"/>
      <circle cx="96" cy="102" r="4" fill="#fff"/>
      <circle cx="152" cy="102" r="4" fill="#fff"/>
      <g stroke="#2a7ab0" stroke-width="14" stroke-linecap="round" fill="none">
        <path d="M74 158 q-26 26 -18 62 q6 26 34 30"/>
        <path d="M104 168 q-16 34 0 60"/>
        <path d="M128 172 v56"/>
        <path d="M152 168 q16 34 0 60"/>
        <path d="M182 158 q26 26 18 62 q-6 26 -34 30"/>
      </g>
      <g fill="#8fd8ff" opacity="0.7">
        <circle cx="66" cy="196" r="6"/><circle cx="92" cy="214" r="5"/>
        <circle cx="128" cy="216" r="6"/><circle cx="164" cy="214" r="5"/>
        <circle cx="190" cy="196" r="6"/>
      </g>
      <path d="M62 72 q30 -34 66 -34" fill="none" stroke="#8fd8ff" stroke-width="6" opacity="0.35" stroke-linecap="round"/>
    </g>`,

  trident: `
    <g>
      <circle cx="128" cy="128" r="116" fill="url(#glowAqua)"/>
      <rect x="118" y="86" width="20" height="150" rx="8" fill="url(#goldTrident)" ${EDGE}/>
      <path d="M128 40 v56" stroke="url(#goldTrident)" stroke-width="20" stroke-linecap="round"/>
      <path d="M62 62 v46 q0 22 22 22 q22 0 22 -22 V62" fill="none" stroke="url(#goldTrident)" stroke-width="18" stroke-linecap="round"/>
      <path d="M172 62 v46 q0 22 22 22 q22 0 22 -22 V62" fill="none" stroke="url(#goldTrident)" stroke-width="18" stroke-linecap="round"/>
      <path d="M84 62 v34 M172 62 v34 M196 62 v34" stroke="#fff8d0" stroke-width="5" opacity="0.6"/>
      <path d="M58 74 q70 34 140 0" fill="none" stroke="url(#goldTrident)" stroke-width="16" stroke-linecap="round"/>
      <ellipse cx="128" cy="238" rx="22" ry="10" fill="url(#goldTrident)" ${EDGE}/>
      <path d="M104 132 q24 12 48 0" fill="none" stroke="#bff8e0" stroke-width="6" opacity="0.5" stroke-linecap="round"/>
    </g>`,

  whirlpool: `
    <g>
      <circle cx="128" cy="128" r="120" fill="url(#glowAqua)"/>
      <circle cx="128" cy="128" r="94" fill="none" stroke="url(#aqua)" stroke-width="12"/>
      <g fill="none" stroke="#0d5a68" stroke-width="16" stroke-linecap="round">
        <path d="M128 58 q52 0 52 46 q0 40 -40 40 q-32 0 -32 -28 q0 -22 24 -22 q16 0 16 14"/>
      </g>
      <g fill="none" stroke="#4fd8c8" stroke-width="9" stroke-linecap="round">
        <path d="M128 58 q52 0 52 46 q0 40 -40 40 q-32 0 -32 -28 q0 -22 24 -22 q16 0 16 14"/>
      </g>
      <g fill="none" stroke="#e8ffff" stroke-width="3" stroke-linecap="round" opacity="0.85">
        <path d="M128 74 q38 0 38 32 q0 28 -28 28"/>
      </g>
      <circle cx="128" cy="126" r="12" fill="#0d5a68"/>
      <circle cx="128" cy="126" r="6" fill="#e8ffff"/>
      <g fill="#c8fff8" opacity="0.8">
        <circle cx="66" cy="86" r="5"/><circle cx="196" cy="98" r="5"/>
        <circle cx="76" cy="186" r="4"/><circle cx="184" cy="180" r="5"/>
      </g>
    </g>`,
};
