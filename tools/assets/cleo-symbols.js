/**
 * Simboli della slot egizia "L'Aspide di Cleopatra": oro, lapislazzuli e
 * pietra verde, con il bordo luminoso dei classici a 25 linee.
 *
 * Disegnati per essere leggibili a 116px su un telefono: silhouette nette,
 * pochi dettagli, sempre con il contorno scuro.
 */

export const DEFS = `
  <defs>
    <linearGradient id="cGold" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="#fff4cc"/><stop offset="0.4" stop-color="#f0c25a"/>
      <stop offset="0.75" stop-color="#c8862a"/><stop offset="1" stop-color="#7a4a08"/>
    </linearGradient>
    <linearGradient id="cCopper" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="#ffe0b0"/><stop offset="0.42" stop-color="#f09040"/>
      <stop offset="1" stop-color="#8a3808"/>
    </linearGradient>
    <linearGradient id="cTeal" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="#c8fff4"/><stop offset="0.45" stop-color="#35c0b4"/>
      <stop offset="1" stop-color="#0a4a52"/>
    </linearGradient>
    <linearGradient id="cLapis" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="#b8dcff"/><stop offset="0.45" stop-color="#2f74d8"/>
      <stop offset="1" stop-color="#0e2258"/>
    </linearGradient>
    <linearGradient id="cGreen" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="#d4f6c4"/><stop offset="0.45" stop-color="#5aa85c"/>
      <stop offset="1" stop-color="#123c1c"/>
    </linearGradient>
    <linearGradient id="cOnyx" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="#9090a8"/><stop offset="0.45" stop-color="#33333f"/>
      <stop offset="1" stop-color="#08080e"/>
    </linearGradient>
    <linearGradient id="cRed" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="#ffb8a8"/><stop offset="0.45" stop-color="#d03a2a"/>
      <stop offset="1" stop-color="#5c1008"/>
    </linearGradient>
    <linearGradient id="cStone" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0" stop-color="#fff0c8"/><stop offset="0.6" stop-color="#d0a878"/>
      <stop offset="1" stop-color="#7a5232"/>
    </linearGradient>
  </defs>`;

const INK = '#2a0e12';

export const SYMBOLS = {
  // coppa
  cup: `
    <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
      <path d="M74 44 h108 l-11 62 q-7 30 -43 30 q-36 0 -43 -30 z" fill="url(#cTeal)"/>
      <ellipse cx="128" cy="44" rx="54" ry="13" fill="url(#cGold)"/>
      <path d="M128 136 v42" stroke="url(#cGold)" stroke-width="15" stroke-linecap="round"/>
      <path d="M92 196 h72 q8 0 8 9 v13 h-88 v-13 q0 -9 8 -9 z" fill="url(#cGold)"/>
    </g>
    <g stroke="#0a4a52" stroke-width="7" opacity="0.7" stroke-linecap="round">
      <path d="M100 60 q-3 34 8 58"/><path d="M128 56 v68"/><path d="M156 60 q3 34 -8 58"/>
    </g>
    <path d="M86 50 q14 -6 28 -2" stroke="#eafff8" stroke-width="6" opacity="0.6" fill="none" stroke-linecap="round"/>`,

  // ankh
  ankh: `
    <g stroke="${INK}" stroke-width="8" stroke-linejoin="round">
      <ellipse cx="128" cy="84" rx="40" ry="52" fill="none" stroke="url(#cGold)" stroke-width="24"/>
      <rect x="111" y="124" width="34" height="108" rx="14" fill="url(#cGold)"/>
      <rect x="64" y="146" width="128" height="28" rx="14" fill="url(#cGold)"/>
    </g>
    <path d="M110 66 q0 -18 12 -24" stroke="#fff6d8" stroke-width="7" opacity="0.5" fill="none" stroke-linecap="round"/>
    <path d="M111 140 v72" stroke="#fff0c0" stroke-width="7" opacity="0.35" stroke-linecap="round"/>`,

  // ureo (cobra)
  cobra: `
    <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
      <path d="M58 206 q6 -34 44 -34 h56 q38 0 44 34 z" fill="url(#cCopper)"/>
      <path d="M112 172 h32 v-42 h-32 z" fill="url(#cCopper)"/>
      <path d="M84 132 q-6 -74 44 -74 q50 0 44 74 q-2 16 -20 16 h-48 q-18 0 -20 -16 z" fill="url(#cCopper)"/>
      <ellipse cx="128" cy="60" rx="30" ry="24" fill="url(#cCopper)"/>
    </g>
    <g stroke="none">
      <ellipse cx="116" cy="54" rx="7" ry="8" fill="#ffe066"/>
      <ellipse cx="140" cy="54" rx="7" ry="8" fill="#ffe066"/>
      <circle cx="116" cy="54" r="3" fill="#2a0e12"/>
      <circle cx="140" cy="54" r="3" fill="#2a0e12"/>
      <path d="M128 82 v10" stroke="#2a0e12" stroke-width="5"/>
      <path d="M128 92 q-10 8 -16 18 M128 92 q10 8 16 18" stroke="#d03a2a" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M96 118 q32 12 64 0" stroke="#8a3808" stroke-width="6" fill="none" stroke-linecap="round"/>
    </g>
    <path d="M96 118 q-4 -50 22 -56" stroke="#ffe0b0" stroke-width="6" opacity="0.45" fill="none" stroke-linecap="round"/>`,

  // papiro
  scroll: `
    <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
      <rect x="46" y="70" width="164" height="118" rx="8" fill="url(#cStone)"/>
      <ellipse cx="46" cy="129" rx="16" ry="62" fill="url(#cGold)"/>
      <ellipse cx="210" cy="129" rx="16" ry="62" fill="url(#cGold)"/>
    </g>
    <g stroke="#8a5a2a" stroke-width="6" stroke-linecap="round" opacity="0.75">
      <path d="M74 100 h108"/><path d="M74 124 h108"/><path d="M74 148 h84"/>
    </g>
    <g stroke="#2a0e12" stroke-width="4" fill="#2a0e12" opacity="0.75">
      <circle cx="86" cy="176" r="4"/><circle cx="112" cy="176" r="4"/><circle cx="138" cy="176" r="4"/>
    </g>`,

  // gatta (Bastet)
  cat: `
    <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
      <path d="M98 92 l-10 -40 l38 22 z" fill="url(#cOnyx)"/>
      <path d="M158 92 l10 -40 l-38 22 z" fill="url(#cOnyx)"/>
      <path d="M96 110 q0 -36 32 -36 q32 0 32 36 q0 24 -18 32 l6 68 h-40 l6 -68 q-18 -8 -18 -32 z" fill="url(#cOnyx)"/>
      <path d="M124 208 q-34 0 -36 -24 q-2 -18 14 -24" fill="none" stroke="url(#cOnyx)" stroke-width="15" stroke-linecap="round"/>
    </g>
    <g stroke="none">
      <ellipse cx="112" cy="106" rx="7" ry="6" fill="#ffd24a"/>
      <ellipse cx="144" cy="106" rx="7" ry="6" fill="#ffd24a"/>
      <path d="M100 132 h56 v12 h-56 z" fill="#1e4f96"/>
      <circle cx="128" cy="156" r="8" fill="url(#cGold)"/>
    </g>`,

  // occhio di Horus
  eye: `
    <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
      <path d="M30 116 Q 128 40 226 116 Q 128 192 30 116 Z" fill="url(#cLapis)"/>
      <circle cx="128" cy="110" r="30" fill="#0a1830"/>
      <path d="M22 78 Q 128 12 234 78" fill="none" stroke="url(#cGold)" stroke-width="15" stroke-linecap="round"/>
      <path d="M96 150 q-6 30 8 46 q10 12 26 8" fill="none" stroke="url(#cGold)" stroke-width="13" stroke-linecap="round"/>
      <path d="M168 158 q30 16 26 44" fill="none" stroke="url(#cGold)" stroke-width="11" stroke-linecap="round"/>
    </g>
    <circle cx="118" cy="100" r="9" fill="#b8dcff" stroke="none"/>
    <ellipse cx="150" cy="126" rx="10" ry="6" fill="#2f74d8" opacity="0.7" stroke="none"/>`,

  // scarabeo alato
  scarab: `
    <g stroke="${INK}" stroke-width="6" stroke-linejoin="round">
      <path d="M94 104 q-52 -34 -76 -6 q34 16 44 48 q20 -22 32 -42 z" fill="url(#cTeal)"/>
      <path d="M162 104 q52 -34 76 -6 q-34 16 -44 48 q-20 -22 -32 -42 z" fill="url(#cTeal)"/>
      <path d="M96 138 q-40 -4 -56 20 q32 2 46 26 q14 -18 10 -46 z" fill="url(#cRed)"/>
      <path d="M160 138 q40 -4 56 20 q-32 2 -46 26 q-14 -18 -10 -46 z" fill="url(#cRed)"/>
      <ellipse cx="128" cy="150" rx="30" ry="52" fill="url(#cLapis)"/>
      <ellipse cx="128" cy="88" rx="26" ry="20" fill="url(#cGold)"/>
      <path d="M128 98 v84" stroke="url(#cGold)" stroke-width="6"/>
    </g>
    <ellipse cx="116" cy="134" rx="7" ry="18" fill="#b8dcff" opacity="0.4" stroke="none"/>
    <g stroke="#2a0e12" stroke-width="4" fill="#ffd24a" stroke-linejoin="round">
      <path d="M118 66 l-14 -18 l16 6 z"/><path d="M138 66 l14 -18 l-16 6 z"/>
    </g>`,

  // sfinge
  sphinx: `
    <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
      <rect x="34" y="196" width="188" height="34" rx="8" fill="url(#cStone)"/>
      <path d="M50 196 q-4 -40 36 -48 l60 -8 q40 -4 40 26 v30 z" fill="url(#cGreen)"/>
      <path d="M84 196 v-24 q0 -14 16 -16" fill="none" stroke="url(#cGreen)" stroke-width="20" stroke-linecap="round"/>
      <path d="M150 152 q-6 -34 30 -34 q36 0 30 34 v20 h-60 z" fill="url(#cGreen)"/>
      <path d="M158 116 q-6 -46 32 -46 q38 0 32 46 q-2 28 -32 28 q-30 0 -32 -28 z" fill="url(#cGreen)"/>
      <path d="M158 100 q-22 10 -18 44 l20 8 q-8 -28 0 -52 z" fill="url(#cGold)"/>
      <path d="M216 92 q18 12 14 44 l-18 4 z" fill="url(#cGold)"/>
    </g>
    <g stroke="none">
      <ellipse cx="176" cy="94" rx="8" ry="7" fill="#fff6cc"/>
      <ellipse cx="208" cy="94" rx="8" ry="7" fill="#fff6cc"/>
      <circle cx="176" cy="94" r="3.5" fill="#0a2a10"/>
      <circle cx="208" cy="94" r="3.5" fill="#0a2a10"/>
      <path d="M186 124 q14 6 26 -4" stroke="#123c1c" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M60 180 h72" stroke="#123c1c" stroke-width="5" opacity="0.45"/>
    </g>`,

  // Anubi (wild) — profilo di sciacallo
  anubis: `
    <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
      <path d="M92 96 l-18 -62 l40 26 z" fill="url(#cOnyx)"/>
      <path d="M142 78 l22 -58 l4 52 z" fill="url(#cOnyx)"/>
      <path d="M78 150 q-6 -64 42 -70 q14 -2 22 4 q22 12 24 46 q2 28 -22 34 l-44 8 q-20 4 -22 -22 z" fill="url(#cOnyx)"/>
      <path d="M160 118 q34 6 44 28 q4 10 -8 14 l-32 6 z" fill="url(#cOnyx)"/>
      <path d="M76 176 h84 l-6 40 h-72 z" fill="url(#cGold)"/>
    </g>
    <g stroke="none">
      <ellipse cx="118" cy="104" rx="9" ry="7" fill="#ffd24a"/>
      <circle cx="118" cy="104" r="4" fill="#2a0e12"/>
      <path d="M96 138 q26 10 50 2" stroke="#1e4f96" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M170 140 q14 6 22 16" stroke="#d03a2a" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M92 186 h60 v8 h-60 z" fill="#1e4f96"/>
    </g>
    <path d="M100 92 q16 -10 32 -2" stroke="#c0c0d0" stroke-width="6" opacity="0.45" fill="none" stroke-linecap="round"/>`,

  // tempio (scatter)
  temple: `
    <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
      <path d="M46 200 l14 -116 h44 l-6 116 z" fill="url(#cGold)"/>
      <path d="M210 200 l-14 -116 h-44 l6 116 z" fill="url(#cGold)"/>
      <path d="M104 200 v-84 q0 -18 24 -18 q24 0 24 18 v84 z" fill="url(#cLapis)"/>
      <path d="M40 200 h176 v18 h-176 z" fill="url(#cStone)"/>
      <path d="M60 74 q68 -34 136 0 q-68 -12 -136 0 z" fill="url(#cTeal)"/>
      <circle cx="128" cy="62" r="18" fill="url(#cRed)"/>
    </g>
    <g stroke="#2a0e12" stroke-width="4" opacity="0.6">
      <path d="M58 100 h34 M56 124 h34 M54 148 h34 M188 100 h-34 M190 124 h-34 M192 148 h-34"/>
    </g>
    <circle cx="128" cy="62" r="8" fill="#ffe0a0" stroke="none"/>`,
};
