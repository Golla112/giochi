/** Simboli del gioco egizio (lettere "sticker" + geroglifici in SVG). */

export const DEFS = `
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#ffe9a8"/><stop offset="0.45" stop-color="#e0a92f"/>
      <stop offset="1" stop-color="#7c4a08"/>
    </linearGradient>
    <linearGradient id="gold2" x1="0" y1="0" x2="0.5" y2="1">
      <stop offset="0" stop-color="#fff3c8"/><stop offset="0.5" stop-color="#d99a24"/>
      <stop offset="1" stop-color="#6b3d06"/>
    </linearGradient>
    <linearGradient id="teal" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#9df6ff"/><stop offset="0.5" stop-color="#25b6c9"/>
      <stop offset="1" stop-color="#0d5a70"/>
    </linearGradient>
    <linearGradient id="green" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#b6ff9c"/><stop offset="0.5" stop-color="#3fb63a"/>
      <stop offset="1" stop-color="#11581a"/>
    </linearGradient>
    <linearGradient id="blue" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#a8d8ff"/><stop offset="0.5" stop-color="#2f6fd0"/>
      <stop offset="1" stop-color="#12305e"/>
    </linearGradient>
    <linearGradient id="red" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#ffb3a3"/><stop offset="0.45" stop-color="#c8342a"/>
      <stop offset="1" stop-color="#5c120c"/>
    </linearGradient>
    <linearGradient id="stone" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0" stop-color="#fff0c8"/><stop offset="0.6" stop-color="#d9b98a"/>
      <stop offset="1" stop-color="#8a6a3e"/>
    </linearGradient>
  </defs>`;

export const LETTERS = {
  ten: { text: '10', color: '#e0388f' },
  jack: { text: 'J', color: '#2f86e0' },
  queen: { text: 'Q', color: '#2bb0b8' },
  king: { text: 'K', color: '#e04a2f' },
  ace: { text: 'A', color: '#e8b84b' },
};

export const SYMBOLS = {
  gem: `
    <g stroke="#1a0c03" stroke-width="7" stroke-linejoin="round">
      <path d="M170 44 C110 56 96 96 130 118 C168 142 172 178 128 196 C86 214 84 244 126 250"
            fill="none" stroke="#1a0c03" stroke-width="34" stroke-linecap="round"/>
      <path d="M170 44 C110 56 96 96 130 118 C168 142 172 178 128 196 C86 214 84 244 126 250"
            fill="none" stroke="url(#green)" stroke-width="24" stroke-linecap="round"/>
      <ellipse cx="176" cy="42" rx="30" ry="24" fill="url(#green)"/>
      <circle cx="186" cy="36" r="5.5" fill="#ffe9a8"/>
      <circle cx="186" cy="36" r="2.4" fill="#1a0c03" stroke="none"/>
      <path d="M196 54 q14 10 20 24" fill="none" stroke="#e0284a" stroke-width="5" stroke-linecap="round"/>
    </g>
    <path d="M120 70 q-10 22 6 40" fill="none" stroke="#eafff0" stroke-width="6" opacity="0.45" stroke-linecap="round"/>`,

  eye: `
    <g stroke="#1a0c03" stroke-width="7" stroke-linejoin="round">
      <path d="M38 118 Q 128 46 218 118 Q 128 190 38 118 Z" fill="url(#stone)"/>
      <circle cx="128" cy="112" r="30" fill="#1a0c03"/>
      <circle cx="120" cy="104" r="10" fill="#9df6ff" stroke="none"/>
      <path d="M28 86 Q 128 26 228 86" fill="none" stroke="url(#teal)" stroke-width="16" stroke-linecap="round"/>
      <path d="M74 158 Q 92 200 128 212" fill="none" stroke="url(#teal)" stroke-width="12" stroke-linecap="round"/>
      <path d="M164 162 Q 198 190 192 226" fill="none" stroke="url(#teal)" stroke-width="12" stroke-linecap="round"/>
    </g>`,

  ankh: `
    <g stroke="#1a0c03" stroke-width="8" stroke-linejoin="round">
      <ellipse cx="128" cy="86" rx="40" ry="52" fill="none" stroke="url(#green)" stroke-width="22"/>
      <rect x="112" y="126" width="32" height="104" rx="14" fill="url(#green)"/>
      <rect x="66" y="146" width="124" height="26" rx="13" fill="url(#green)"/>
    </g>
    <path d="M112 140 v72" stroke="#ddffe0" stroke-width="7" opacity="0.4" stroke-linecap="round"/>`,

  pyramid: `
    <g stroke="#1a0c03" stroke-width="7" stroke-linejoin="round">
      <path d="M128 34 L214 208 L42 208 Z" fill="url(#gold)"/>
      <path d="M128 34 L128 208 L42 208 Z" fill="#8a5a12" opacity="0.55"/>
      <path d="M128 34 L128 208 L214 208 Z" fill="#ffe9a8" opacity="0.25"/>
      <ellipse cx="128" cy="222" rx="96" ry="12" fill="#1a0c03" opacity="0.35"/>
    </g>`,

  scarab: `
    <g stroke="#1a0c03" stroke-width="7" stroke-linejoin="round">
      <g stroke="url(#gold2)" stroke-width="11" stroke-linecap="round" fill="none">
        <path d="M78 96 Q 34 74 24 108"/><path d="M78 132 Q 30 132 26 172"/>
        <path d="M84 168 Q 44 188 52 216"/>
        <path d="M178 96 Q 222 74 232 108"/><path d="M178 132 Q 226 132 230 172"/>
        <path d="M172 168 Q 212 188 204 216"/>
      </g>
      <ellipse cx="128" cy="150" rx="52" ry="66" fill="url(#blue)"/>
      <path d="M128 88 v124" stroke="url(#gold2)" stroke-width="7"/>
      <ellipse cx="128" cy="84" rx="32" ry="24" fill="url(#gold2)"/>
      <ellipse cx="108" cy="132" rx="14" ry="26" fill="#bfe6ff" opacity="0.35" stroke="none"/>
    </g>`,

  wild: `
    <clipPath id="nm"><path d="M42 226 Q 48 116 110 90 L146 90 Q 208 116 214 226 Z"/></clipPath>
    <g stroke="#1a0c03" stroke-width="6" stroke-linejoin="round">
      <path d="M42 226 Q 48 116 110 90 L146 90 Q 208 116 214 226 Z" fill="url(#gold)"/>
      <g clip-path="url(#nm)" stroke="none">
        <path d="M54 226 L68 82" stroke="#1e4f96" stroke-width="14"/>
        <path d="M78 226 L86 82" stroke="#1e4f96" stroke-width="14"/>
        <path d="M102 226 L102 82" stroke="#1e4f96" stroke-width="14"/>
        <path d="M154 226 L154 82" stroke="#1e4f96" stroke-width="14"/>
        <path d="M178 226 L170 82" stroke="#1e4f96" stroke-width="14"/>
        <path d="M202 226 L188 82" stroke="#1e4f96" stroke-width="14"/>
      </g>
      <path d="M99 106 Q 128 92 157 106 L161 168 Q 128 198 95 168 Z" fill="url(#stone)"/>
      <path d="M101 120 q11 -7 21 -1" fill="none" stroke="#1a0c03" stroke-width="5" stroke-linecap="round"/>
      <path d="M134 119 q11 -6 21 1" fill="none" stroke="#1a0c03" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="112" cy="132" rx="9" ry="5.5" fill="#1a0c03"/>
      <ellipse cx="144" cy="132" rx="9" ry="5.5" fill="#1a0c03"/>
      <circle cx="114" cy="130" r="2" fill="#fff8e0" stroke="none"/>
      <circle cx="146" cy="130" r="2" fill="#fff8e0" stroke="none"/>
      <path d="M128 140 l-5 14 h10 z" fill="#a9793a" stroke-width="3"/>
      <path d="M116 162 q12 7 24 0" fill="none" stroke="#8a5a12" stroke-width="4" stroke-linecap="round"/>
      <rect x="117" y="176" width="22" height="40" rx="9" fill="url(#gold2)"/>
      <path d="M117 188 h22 M117 200 h22" stroke="#1e4f96" stroke-width="5"/>
      <path d="M128 92 q-9 -16 3 -21 q13 -5 9 11" fill="url(#gold2)" stroke-width="4"/>
      <path d="M52 218 q76 34 152 0" fill="none" stroke="url(#blue)" stroke-width="13"/>
    </g>`,

  scatter: `
    <g stroke="#1a0c03" stroke-width="7" stroke-linejoin="round">
      <path d="M46 60 L196 42 L206 206 L56 224 Z" fill="url(#red)"/>
      <path d="M46 60 L196 42 L206 206 L56 224 Z" fill="none" stroke="url(#gold)" stroke-width="9"/>
      <path d="M66 74 L186 60 L194 192 L74 206 Z" fill="none" stroke="#ffe9a8" stroke-width="4" opacity="0.8"/>
      <g stroke="none">
        <ellipse cx="130" cy="118" rx="20" ry="26" fill="none" stroke="#ffe9a8" stroke-width="9"/>
        <rect x="121" y="140" width="18" height="56" rx="8" fill="#ffe9a8"/>
        <rect x="98" y="152" width="64" height="15" rx="7" fill="#ffe9a8"/>
      </g>
      <path d="M196 42 L226 62 L236 208 L206 206 Z" fill="#f2e3bd"/>
      <path d="M196 42 L226 62 L236 208" fill="none" stroke="#8a6a3e" stroke-width="3"/>
    </g>
    <ellipse cx="130" cy="132" rx="112" ry="112" fill="none" stroke="#ffe9a8" stroke-width="3" opacity="0.25"/>`,
};
