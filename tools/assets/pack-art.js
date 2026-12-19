/**
 * Simboli procedurali per le slot del pack.
 *
 * Ogni gioco riceve una placca con il gradiente della propria palette e
 * un'icona vettoriale: nessun asset di terzi entra nel progetto.
 * Le icone sono disegnate per riempire un viewBox 256x256 e usano i gradienti
 * `#ic` (simbolo) e la palette del gioco per il contorno.
 */

/** Icone disponibili. */
export const ICONS = {
  gem: `<path d="M128 32 L206 92 L172 212 L84 212 L50 92 Z" fill="url(#ic)"/>
        <path d="M50 92 H206 M128 32 L96 92 L128 212 L160 92 Z" fill="none" stroke-width="4" opacity="0.5"/>`,
  crown: `<path d="M50 156 L60 80 L100 118 L128 58 L156 118 L196 80 L206 156 Z" fill="url(#ic)"/>
          <rect x="50" y="162" width="156" height="30" rx="12" fill="url(#ic)"/>`,
  flame: `<path d="M128 34 C166 92 198 118 198 158 A70 70 0 0 1 58 158 C58 124 88 106 128 34 Z" fill="url(#ic)"/>
          <path d="M128 112 C146 142 158 154 158 172 A30 30 0 0 1 98 172 C98 156 112 142 128 112 Z" fill="#fff" opacity="0.35"/>`,
  leaf: `<path d="M62 198 C58 122 110 54 202 50 C198 142 140 198 62 198 Z" fill="url(#ic)"/>
         <path d="M70 190 C104 150 142 108 190 70" fill="none" stroke-width="5" opacity="0.55"/>`,
  bolt: `<path d="M150 28 L66 144 L118 144 L98 228 L192 106 L134 106 Z" fill="url(#ic)"/>`,
  wave: `<path d="M28 112 q42 -56 84 0 t84 0" fill="none" stroke="url(#ic)" stroke-width="24"/>
         <path d="M28 176 q42 -56 84 0 t84 0" fill="none" stroke="url(#ic)" stroke-width="24" opacity="0.75"/>`,
  moon: `<path d="M166 34 a94 94 0 1 0 48 136 A78 78 0 0 1 166 34 Z" fill="url(#ic)"/>`,
  sword: `<path d="M128 24 L150 62 L150 150 L106 150 L106 62 Z" fill="url(#ic)"/>
          <rect x="74" y="150" width="108" height="22" rx="10" fill="url(#ic)"/>
          <rect x="118" y="172" width="20" height="58" rx="9" fill="url(#ic)"/>`,
  bell: `<path d="M62 176 q0 -92 66 -92 t66 92 Z" fill="url(#ic)"/>
         <rect x="52" y="176" width="152" height="22" rx="11" fill="url(#ic)"/>
         <circle cx="128" cy="214" r="16" fill="url(#ic)"/>`,
  anchor: `<circle cx="128" cy="52" r="24" fill="none" stroke="url(#ic)" stroke-width="18"/>
           <rect x="118" y="76" width="20" height="120" rx="9" fill="url(#ic)"/>
           <rect x="62" y="132" width="132" height="18" rx="9" fill="url(#ic)"/>
           <path d="M52 152 q0 70 76 70 t76 -70" fill="none" stroke="url(#ic)" stroke-width="18"/>`,
  star: `<polygon points="128,36 156,104 230,112 174,162 190,234 128,196 66,234 82,162 26,112 100,104" fill="url(#ic)"/>`,
  eye: `<path d="M26 128 q102 -84 204 0 q-102 84 -204 0 Z" fill="url(#ic)"/>
        <circle cx="128" cy="128" r="36" fill="#101014"/>`,
  pyramid: `<polygon points="128,40 224,208 32,208" fill="url(#ic)"/>
            <path d="M128 40 L128 208 M84 132 H172" fill="none" stroke-width="4" opacity="0.45"/>`,
  chalice: `<path d="M74 54 H182 V96 A54 54 0 0 1 74 96 Z" fill="url(#ic)"/>
            <rect x="116" y="140" width="24" height="52" rx="8" fill="url(#ic)"/>
            <rect x="80" y="192" width="96" height="24" rx="11" fill="url(#ic)"/>`,
  skull: `<path d="M128 36 a78 78 0 0 0 -78 78 v24 q0 20 20 24 l8 2 v28 q0 14 14 14 h72 q14 0 14 -14 v-28 l8 -2 q20 -4 20 -24 v-24 a78 78 0 0 0 -78 -78 z" fill="url(#ic)"/>
          <circle cx="100" cy="118" r="19" fill="#101014"/><circle cx="156" cy="118" r="19" fill="#101014"/>
          <path d="M128 144 l-9 20 h18 z" fill="#101014"/>`,
  cherry: `<circle cx="90" cy="172" r="44" fill="url(#ic)"/><circle cx="170" cy="184" r="38" fill="url(#ic)"/>
           <path d="M96 128 q18 -58 54 -72 M168 148 q6 -52 26 -80" fill="none" stroke="url(#ic)" stroke-width="12"/>
           <path d="M148 62 q34 -28 58 4 q-36 26 -58 -4 z" fill="url(#ic)"/>`,
  grapes: `<circle cx="128" cy="70" r="20" fill="url(#ic)"/><circle cx="98" cy="104" r="20" fill="url(#ic)"/>
           <circle cx="158" cy="104" r="20" fill="url(#ic)"/><circle cx="72" cy="140" r="20" fill="url(#ic)"/>
           <circle cx="128" cy="140" r="20" fill="url(#ic)"/><circle cx="184" cy="140" r="20" fill="url(#ic)"/>
           <circle cx="100" cy="176" r="20" fill="url(#ic)"/><circle cx="158" cy="176" r="20" fill="url(#ic)"/>
           <path d="M132 52 q18 -30 46 -30 q-4 32 -46 30 z" fill="url(#ic)"/>`,
  coin: `<circle cx="128" cy="128" r="86" fill="url(#ic)"/>
         <circle cx="128" cy="128" r="62" fill="none" stroke-width="6" opacity="0.45"/>
         <polygon points="128,94 137,117 161,117 141,131 149,155 128,140 107,155 115,131 95,117 119,117" fill="#101014" opacity="0.55"/>`,
  planet: `<circle cx="128" cy="118" r="62" fill="url(#ic)"/>
           <ellipse cx="128" cy="136" rx="106" ry="26" fill="none" stroke="url(#ic)" stroke-width="11" transform="rotate(-18 128 136)"/>`,
  hammer: `<rect x="60" y="52" width="136" height="70" rx="18" fill="url(#ic)"/>
           <rect x="112" y="116" width="32" height="112" rx="13" fill="url(#ic)"/>
           <path d="M84 74 h88 M84 98 h88" fill="none" stroke-width="4" opacity="0.4"/>`,
  snake: `<path d="M62 202 q66 0 66 -50 q0 -44 -50 -44 q-38 0 -38 -34 q0 -32 50 -32 q44 0 74 24" fill="none" stroke="url(#ic)" stroke-width="26" stroke-linecap="round"/>
          <circle cx="196" cy="72" r="11" fill="#101014"/>`,
  mask: `<path d="M62 50 h132 v98 q0 68 -66 98 q-66 -30 -66 -98 z" fill="url(#ic)"/>
         <circle cx="104" cy="112" r="15" fill="#101014"/><circle cx="152" cy="112" r="15" fill="#101014"/>
         <path d="M104 162 q24 20 48 0" fill="none" stroke="#101014" stroke-width="9"/>`,
  dice: `<rect x="42" y="42" width="172" height="172" rx="36" fill="url(#ic)"/>
         <g fill="#101014"><circle cx="90" cy="90" r="13"/><circle cx="128" cy="128" r="13"/><circle cx="166" cy="166" r="13"/><circle cx="166" cy="90" r="13"/><circle cx="90" cy="166" r="13"/></g>`,
  sun: `<circle cx="128" cy="128" r="52" fill="url(#ic)"/>
        <g stroke="url(#ic)" stroke-width="12" stroke-linecap="round">
          <path d="M128 30 v22 M128 204 v22 M30 128 h22 M204 128 h22"/>
          <path d="M60 60 l16 16 M180 180 l16 16 M196 60 l-16 16 M76 180 l-16 16"/>
        </g>`,
  lemon: `<ellipse cx="128" cy="128" rx="88" ry="62" transform="rotate(-20 128 128)" fill="url(#ic)"/>
          <path d="M64 96 q40 -34 92 -20" fill="none" stroke-width="5" opacity="0.4"/>`,
  watermelon: `<path d="M24 184 a104 104 0 0 1 208 0 z" fill="url(#ic)"/>
               <path d="M46 184 a82 82 0 0 1 164 0" fill="none" stroke="#101014" stroke-width="6" opacity="0.35"/>
               <g fill="#101014" opacity="0.55"><ellipse cx="100" cy="150" rx="9" ry="13"/><ellipse cx="150" cy="164" rx="9" ry="13"/><ellipse cx="128" cy="132" rx="9" ry="13"/></g>`,
  ship: `<path d="M44 152 h168 l-30 62 h-108 z" fill="url(#ic)"/>
          <rect x="124" y="56" width="12" height="96" rx="5" fill="url(#ic)"/>
          <path d="M136 64 l62 30 -62 30 z" fill="url(#ic)"/>
          <path d="M114 70 l-46 26 46 24 z" fill="url(#ic)" opacity="0.7"/>`,
};

const iconWrap = (art, ink, width = 8) => `<g stroke="${ink}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round">${art}</g>`;

/** Solo il disegno dell'icona (per fondali e copertine). Il contorno resta
 * sottile: su scala grande un bordo spesso la fa sembrare una sagoma scura. */
export function iconArt(icon, ink = '#101014', width = 2.5) {
  const art = ICONS[icon];
  if (!art) throw new Error(`icona sconosciuta: ${icon}`);
  return iconWrap(art, ink, width);
}

/**
 * Placca del simbolo + icona. `palette` viene dal gioco.
 * Restituisce defs + corpo per un SVG 256x256.
 */
export function symbolSvg(palette, icon) {
  const p = palette;
  return `
    <defs>
      <linearGradient id="plq" x1="0" y1="0" x2="0.3" y2="1">
        <stop offset="0" stop-color="${p.mid}"/><stop offset="0.55" stop-color="${p.deep}"/>
        <stop offset="1" stop-color="${p.ink}"/>
      </linearGradient>
      <linearGradient id="rimG" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${p.rim}"/><stop offset="0.5" stop-color="${p.aura}"/>
        <stop offset="1" stop-color="${p.light}"/>
      </linearGradient>
      <linearGradient id="ic" x1="0" y1="0" x2="0.2" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="${p.light}"/>
        <stop offset="1" stop-color="${p.aura}"/>
      </linearGradient>
    </defs>
    <rect x="8" y="8" width="240" height="240" rx="48" fill="url(#plq)"/>
    <rect x="8" y="8" width="240" height="240" rx="48" fill="none" stroke="url(#rimG)" stroke-width="6"/>
    <rect x="8" y="8" width="240" height="112" rx="48" fill="#ffffff" opacity="0.12"/>
    <rect x="8" y="136" width="240" height="112" rx="48" fill="#000000" opacity="0.22"/>
    <rect x="24" y="24" width="208" height="208" rx="36" fill="none" stroke="${p.ink}" stroke-width="3" opacity="0.55"/>
    <circle cx="128" cy="128" r="62" fill="url(#ic)" opacity="0.08"/>
    <ellipse cx="96" cy="80" rx="46" ry="26" fill="#ffffff" opacity="0.16"/>
    <ellipse cx="128" cy="200" rx="70" ry="14" fill="#000000" opacity="0.35"/>
    ${iconWrap(ICONS[icon] ?? '', p.ink)}`;
}
