/** Arte di Aviator: fondo con i raggi, aereo, logo. Tutto SVG. */

export const PLANE = `
  <defs>
    <linearGradient id="plRed" x1="0" y1="0.1" x2="0.2" y2="1">
      <stop offset="0" stop-color="#ff7a96"/><stop offset="0.4" stop-color="#e51242"/>
      <stop offset="1" stop-color="#6f0016"/>
    </linearGradient>
    <linearGradient id="plDark" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0" stop-color="#c81f42"/><stop offset="1" stop-color="#520010"/>
    </linearGradient>
    <radialGradient id="glass" cx="0.35" cy="0.3" r="0.8">
      <stop offset="0" stop-color="#bfe6ff"/><stop offset="0.55" stop-color="#2a86c8"/>
      <stop offset="1" stop-color="#0d2b48"/>
    </radialGradient>
  </defs>
  <!-- vista dall'alto, muso a destra -->
  <g stroke="#46030f" stroke-width="5" stroke-linejoin="round">
    <path d="M74 92 L 46 44 L 84 46 L 116 90 Z" fill="url(#plDark)"/>
    <path d="M74 164 L 46 212 L 84 210 L 116 166 Z" fill="url(#plDark)"/>
    <path d="M56 118 L 24 84 L 34 74 L 74 108 Z" fill="url(#plRed)"/>
    <path d="M56 138 L 24 172 L 34 182 L 74 148 Z" fill="url(#plDark)"/>
    <path d="M40 118 C 56 106, 108 96, 158 96 C 196 96, 222 110, 236 128 C 222 146, 196 160, 158 160 C 108 160, 56 150, 40 138 C 34 132, 34 124, 40 118 Z" fill="url(#plRed)"/>
  </g>
  <path d="M150 100 C 176 100, 200 112, 212 126" stroke="#ffb8c8" stroke-width="5" opacity="0.45" fill="none" stroke-linecap="round"/>
  <ellipse cx="186" cy="127" rx="17" ry="11" fill="url(#glass)" stroke="#46030f" stroke-width="3.5"/>
  <ellipse cx="182" cy="123" rx="6" ry="3.4" fill="#eaf7ff" opacity="0.75"/>
  <g stroke="#ffd7e2" stroke-width="5" opacity="0.8" stroke-linecap="round">
    <path d="M236 116 A 14 14 0 0 1 236 140"/>
  </g>
  <circle cx="234" cy="128" r="5" fill="#4a0410"/>`;

/** Fondo: nero con raggi che partono dal basso a sinistra, come il tavolo reale. */
export function aviatorBackground() {
  const w = 720;
  const h = 1400;
  const ox = 80;
  const oy = 760;
  const rays = [];
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI + (i / 25) * Math.PI * 0.92;
    const x1 = ox;
    const y1 = oy;
    const x2 = ox + Math.cos(a) * 1800;
    const y2 = oy + Math.sin(a) * 1800;
    rays.push(`<path d="M${x1.toFixed(0)} ${y1.toFixed(0)} L${x2.toFixed(0)} ${y2.toFixed(0)}" stroke="#2a2a32" stroke-width="34" opacity="${i % 2 ? 0.5 : 0.28}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="bgGlow" cx="0.5" cy="0.35" r="0.75">
      <stop offset="0" stop-color="#3a0a2a"/><stop offset="0.45" stop-color="#1a0616"/>
      <stop offset="1" stop-color="#050308"/>
    </radialGradient>
    <linearGradient id="fadeBottom" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.9"/>
    </linearGradient>
    <filter id="soft" x="-40%" y="-60%" width="180%" height="220%">
      <feGaussianBlur stdDeviation="70"/>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bgGlow)"/>
  ${rays.join('')}
  <g filter="url(#soft)">
    <ellipse cx="380" cy="560" rx="430" ry="150" fill="#ff1a6a" opacity="0.16" transform="rotate(-26 380 560)"/>
    <ellipse cx="300" cy="430" rx="300" ry="110" fill="#a01aff" opacity="0.10" transform="rotate(-26 300 430)"/>
  </g>
  <rect y="760" width="${w}" height="640" fill="url(#fadeBottom)"/>
  </svg>`;
}
