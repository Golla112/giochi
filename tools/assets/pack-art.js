/**
 * Simboli procedurali per le slot del pack.
 *
 * Ogni gioco riceve una placca con il gradiente della propria palette e
 * un'icona: le icone vengono da game-icons.net (licenza CC BY 3.0, file in
 * tools/assets/thirdparty/game-icons) e, se manca un file, dalla mappa
 * interna ICONS. Le icone sono disegnate su un viewBox 256x256 e usano i
 * gradienti `#ic` (simbolo) e la palette del gioco per il contorno.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Icone interne di riserva (usate se manca l'icona di terze parti). */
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

  /* ── simboli a basso pagamento tematici ── */
  scepter: `<rect x="112" y="92" width="32" height="136" rx="14" fill="url(#ic)"/>
            <circle cx="128" cy="64" r="32" fill="url(#ic)"/>
            <rect x="88" y="138" width="80" height="20" rx="10" fill="url(#ic)"/>`,
  ring: `<circle cx="128" cy="154" r="56" fill="none" stroke="url(#ic)" stroke-width="32"/>
         <path d="M102 80 L128 42 L154 80 L128 108 Z" fill="url(#ic)"/>`,
  clover: `<circle cx="128" cy="88" r="38" fill="url(#ic)"/><circle cx="88" cy="126" r="38" fill="url(#ic)"/>
           <circle cx="168" cy="126" r="38" fill="url(#ic)"/><circle cx="128" cy="162" r="38" fill="url(#ic)"/>
           <path d="M128 188 Q132 216 162 228" fill="none" stroke="url(#ic)" stroke-width="16" stroke-linecap="round"/>`,
  horseshoe: `<path d="M72 194 C44 120 68 50 128 50 C188 50 212 120 184 194" fill="none" stroke="url(#ic)" stroke-width="34" stroke-linecap="round"/>
              <rect x="52" y="186" width="40" height="34" rx="9" fill="url(#ic)"/>
              <rect x="164" y="186" width="40" height="34" rx="9" fill="url(#ic)"/>`,
  shield: `<path d="M128 28 L212 62 V130 C212 182 176 214 128 232 C80 214 44 182 44 130 V62 Z" fill="url(#ic)"/>
           <path d="M128 62 V196 M78 116 H178" fill="none" stroke="#101014" stroke-width="8" opacity="0.35"/>`,
  stormcloud: `<path d="M64 148 q-28 -44 22 -54 q6 -44 62 -40 q40 4 46 42 q48 6 30 52 z" fill="url(#ic)"/>
               <path d="M138 144 L96 194 H126 L110 236 L164 176 H132 Z" fill="url(#ic)"/>`,
  helmet: `<path d="M56 134 C56 72 88 40 128 40 C168 40 200 72 200 134 V184 H56 Z" fill="url(#ic)"/>
           <rect x="88" y="124" width="80" height="26" rx="13" fill="#101014" opacity="0.6"/>
           <path d="M128 42 C148 16 188 18 204 52 L170 68 Z" fill="url(#ic)"/>`,
  trident: `<rect x="117" y="30" width="22" height="196" rx="11" fill="url(#ic)"/>
            <path d="M128 134 Q56 134 56 84 V46" fill="none" stroke="url(#ic)" stroke-width="20" stroke-linecap="round"/>
            <path d="M128 134 Q200 134 200 84 V46" fill="none" stroke="url(#ic)" stroke-width="20" stroke-linecap="round"/>`,
  lyre: `<path d="M82 222 V112 C82 62 110 40 110 40" fill="none" stroke="url(#ic)" stroke-width="20" stroke-linecap="round"/>
         <path d="M174 222 V112 C174 62 146 40 146 40" fill="none" stroke="url(#ic)" stroke-width="20" stroke-linecap="round"/>
         <rect x="72" y="206" width="112" height="26" rx="13" fill="url(#ic)"/>
         <path d="M106 68 V210 M128 58 V210 M150 68 V210" fill="none" stroke="url(#ic)" stroke-width="6"/>`,
  scarab: `<ellipse cx="128" cy="150" rx="52" ry="64" fill="url(#ic)"/>
           <circle cx="128" cy="80" r="30" fill="url(#ic)"/>
           <path d="M128 90 V210" fill="none" stroke="#101014" stroke-width="6" opacity="0.35"/>
           <path d="M84 130 L44 104 M84 156 L40 150 M172 130 L212 104 M172 156 L216 150" fill="none" stroke="url(#ic)" stroke-width="14" stroke-linecap="round"/>
           <path d="M106 58 q-16 -22 -34 -26 M150 58 q16 -22 34 -26" fill="none" stroke="url(#ic)" stroke-width="10" stroke-linecap="round"/>`,
  ankh: `<ellipse cx="128" cy="74" rx="32" ry="40" fill="none" stroke="url(#ic)" stroke-width="22"/>
         <rect x="114" y="112" width="28" height="112" rx="11" fill="url(#ic)"/>
         <rect x="64" y="128" width="128" height="26" rx="13" fill="url(#ic)"/>`,
  cobra: `<path d="M96 222 C64 206 62 166 92 156 C132 142 136 100 104 84 C80 72 84 44 112 36 C150 26 178 50 172 84" fill="none" stroke="url(#ic)" stroke-width="26" stroke-linecap="round"/>
          <circle cx="168" cy="84" r="24" fill="url(#ic)"/>
          <circle cx="176" cy="80" r="6" fill="#101014"/>`,
  feather: `<path d="M78 218 C76 130 116 66 198 48 C190 138 152 198 78 218 Z" fill="url(#ic)"/>
            <path d="M86 206 C120 164 154 122 190 76" fill="none" stroke="#101014" stroke-width="5" opacity="0.35"/>`,
  urn: `<path d="M94 54 H162 V84 C196 106 198 164 168 196 H88 C58 164 60 106 94 84 Z" fill="url(#ic)"/>
        <rect x="100" y="194" width="56" height="26" rx="11" fill="url(#ic)"/>
        <path d="M98 96 C62 90 58 122 86 132" fill="none" stroke="url(#ic)" stroke-width="14"/>
        <path d="M158 96 C194 90 198 122 170 132" fill="none" stroke="url(#ic)" stroke-width="14"/>`,
  apple: `<path d="M128 78 C98 56 54 74 54 128 C54 190 92 228 128 218 C164 228 202 190 202 128 C202 74 158 56 128 78 Z" fill="url(#ic)"/>
          <path d="M128 80 Q132 46 166 36" fill="none" stroke="url(#ic)" stroke-width="12" stroke-linecap="round"/>
          <path d="M156 56 q34 -26 54 8 q-32 24 -54 -8 z" fill="url(#ic)"/>`,
  plum: `<ellipse cx="128" cy="142" rx="72" ry="80" fill="url(#ic)"/>
         <path d="M128 64 Q136 42 164 34" fill="none" stroke="url(#ic)" stroke-width="12" stroke-linecap="round"/>
         <path d="M128 70 C118 112 122 176 134 216" fill="none" stroke="#101014" stroke-width="7" opacity="0.3"/>`,
  orange: `<circle cx="128" cy="140" r="82" fill="url(#ic)"/>
           <path d="M128 60 Q134 36 164 28" fill="none" stroke="url(#ic)" stroke-width="12" stroke-linecap="round"/>
           <path d="M154 48 q36 -24 54 10 q-34 22 -54 -10 z" fill="url(#ic)"/>
           <path d="M70 140 h116 M128 60 v160 M86 82 q42 58 0 116 M170 82 q-42 58 0 116" fill="none" stroke="#101014" stroke-width="4" opacity="0.25"/>`,
  strawberry: `<path d="M128 226 C84 188 52 144 56 100 C60 62 96 44 128 66 C160 44 196 62 200 100 C204 144 172 188 128 226 Z" fill="url(#ic)"/>
               <path d="M104 68 q10 -30 24 -34 q14 4 24 34 z" fill="url(#ic)"/>
               <g fill="#101014" opacity="0.5"><circle cx="104" cy="120" r="6"/><circle cx="140" cy="106" r="6"/><circle cx="156" cy="140" r="6"/><circle cx="116" cy="158" r="6"/><circle cx="132" cy="188" r="6"/><circle cx="88" cy="152" r="6"/></g>`,
  banana: `<path d="M48 92 C80 170 144 214 220 198 C176 232 96 226 54 156 C44 132 42 108 48 92 Z" fill="url(#ic)"/>
           <path d="M48 92 Q40 72 56 58" fill="none" stroke="url(#ic)" stroke-width="14" stroke-linecap="round"/>`,
  seven: `<path d="M52 52 H204 L116 224 H70 L150 92 H52 Z" fill="url(#ic)"/>`,
  compass: `<circle cx="128" cy="128" r="96" fill="url(#ic)"/>
            <circle cx="128" cy="128" r="66" fill="#101014" opacity="0.55"/>
            <path d="M128 70 L150 128 L128 186 L106 128 Z" fill="url(#ic)"/>
            <circle cx="128" cy="128" r="10" fill="#101014"/>`,
  cannon: `<rect x="66" y="72" width="140" height="52" rx="22" fill="url(#ic)" transform="rotate(-22 136 98)"/>
           <circle cx="92" cy="168" r="44" fill="url(#ic)"/>
           <circle cx="92" cy="168" r="16" fill="#101014" opacity="0.6"/>
           <path d="M160 118 L204 138" fill="none" stroke="url(#ic)" stroke-width="18" stroke-linecap="round"/>`,
  parrot: `<path d="M92 214 C62 178 66 118 104 88 C138 60 190 68 206 110 C176 106 150 120 140 150 C132 174 134 196 128 218 C114 210 102 212 92 214 Z" fill="url(#ic)"/>
           <circle cx="156" cy="102" r="10" fill="#101014"/>
           <path d="M192 104 L224 122 L192 134 Z" fill="url(#ic)"/>
           <path d="M120 192 C100 192 84 204 78 226" fill="none" stroke="url(#ic)" stroke-width="12" stroke-linecap="round"/>`,
  lantern: `<path d="M84 80 H172 L156 54 H100 Z" fill="url(#ic)"/>
            <rect x="76" y="84" width="104" height="116" rx="18" fill="url(#ic)"/>
            <rect x="96" y="102" width="64" height="80" rx="12" fill="#101014" opacity="0.45"/>
            <rect x="98" y="200" width="60" height="22" rx="8" fill="url(#ic)"/>
            <path d="M128 46 Q128 26 146 18" fill="none" stroke="url(#ic)" stroke-width="10" stroke-linecap="round"/>`,
  rocket: `<path d="M128 24 C176 68 184 132 168 196 H88 C72 132 80 68 128 24 Z" fill="url(#ic)"/>
           <circle cx="128" cy="104" r="22" fill="#101014" opacity="0.6"/>
           <path d="M88 152 L54 196 L88 186 Z M168 152 L202 196 L168 186 Z" fill="url(#ic)"/>
           <path d="M104 198 Q128 240 152 198 Z" fill="url(#ic)"/>`,
  ufo: `<ellipse cx="128" cy="126" rx="104" ry="38" fill="url(#ic)"/>
        <path d="M74 114 C74 74 100 56 128 56 C156 56 182 74 182 114 Z" fill="url(#ic)"/>
        <ellipse cx="128" cy="148" rx="68" ry="11" fill="#101014" opacity="0.4"/>
        <circle cx="78" cy="128" r="9" fill="#101014" opacity="0.6"/><circle cx="128" cy="136" r="9" fill="#101014" opacity="0.6"/><circle cx="178" cy="128" r="9" fill="#101014" opacity="0.6"/>`,
  satellite: `<rect x="108" y="104" width="40" height="48" rx="10" fill="url(#ic)"/>
              <rect x="34" y="114" width="66" height="28" rx="8" fill="url(#ic)"/>
              <rect x="156" y="114" width="66" height="28" rx="8" fill="url(#ic)"/>
              <path d="M128 104 L152 62" fill="none" stroke="url(#ic)" stroke-width="12" stroke-linecap="round"/>
              <circle cx="156" cy="56" r="14" fill="url(#ic)"/>`,
  comet: `<circle cx="160" cy="96" r="46" fill="url(#ic)"/>
          <path d="M132 130 L28 222 L118 168 Z" fill="url(#ic)"/>
          <path d="M150 142 L70 226 L166 164 Z" fill="url(#ic)" opacity="0.7"/>`,
  fish: `<path d="M36 128 C68 76 138 70 180 116 L228 76 L214 128 L228 180 L180 140 C138 186 68 180 36 128 Z" fill="url(#ic)"/>
         <circle cx="90" cy="116" r="11" fill="#101014"/>
         <path d="M120 100 Q140 128 120 156" fill="none" stroke="#101014" stroke-width="8" opacity="0.35"/>`,
  shell: `<path d="M128 220 C70 220 40 160 56 104 C68 64 96 44 128 44 C160 44 188 64 200 104 C216 160 186 220 128 220 Z" fill="url(#ic)"/>
          <path d="M128 220 V60 M128 220 L78 84 M128 220 L178 84 M128 220 L56 130 M128 220 L200 130" fill="none" stroke="#101014" stroke-width="6" opacity="0.32"/>`,
  starfish: `<g fill="url(#ic)"><circle cx="128" cy="54" r="28"/><circle cx="204" cy="110" r="28"/><circle cx="176" cy="196" r="28"/><circle cx="80" cy="196" r="28"/><circle cx="52" cy="110" r="28"/><circle cx="128" cy="128" r="54"/></g>`,
  octopus: `<path d="M70 128 C70 74 96 42 128 42 C160 42 186 74 186 128 C186 162 172 184 156 190 H100 C84 184 70 162 70 128 Z" fill="url(#ic)"/>
            <circle cx="106" cy="116" r="10" fill="#101014"/><circle cx="150" cy="116" r="10" fill="#101014"/>
            <path d="M100 190 q-24 16 -44 8 M112 196 q-12 28 -36 34 M144 196 q12 28 36 34 M156 190 q24 16 44 8 M128 196 v34" fill="none" stroke="url(#ic)" stroke-width="16" stroke-linecap="round"/>`,
  candy: `<circle cx="128" cy="128" r="46" fill="url(#ic)"/>
          <path d="M86 104 L36 74 L48 128 L36 182 L86 152 Z" fill="url(#ic)"/>
          <path d="M170 104 L220 74 L208 128 L220 182 L170 152 Z" fill="url(#ic)"/>
          <path d="M100 90 Q128 128 156 90 M100 166 Q128 128 156 166" fill="none" stroke="#101014" stroke-width="7" opacity="0.35"/>`,
  lollipop: `<circle cx="128" cy="104" r="72" fill="url(#ic)"/>
             <path d="M88 104 a40 40 0 1 1 40 40 a26 26 0 1 1 -26 -26" fill="none" stroke="#101014" stroke-width="9" opacity="0.35"/>
             <rect x="116" y="172" width="24" height="68" rx="10" fill="url(#ic)"/>`,
  cupcake: `<path d="M70 138 H186 L170 216 H86 Z" fill="url(#ic)"/>
            <path d="M66 138 C58 100 90 82 106 100 C108 62 148 62 150 100 C166 82 198 100 190 138 Z" fill="url(#ic)"/>
            <circle cx="128" cy="56" r="14" fill="url(#ic)"/>
            <path d="M100 158 V206 M128 154 V214 M156 158 V206" fill="none" stroke="#101014" stroke-width="6" opacity="0.3"/>`,
  donut: `<circle cx="128" cy="128" r="94" fill="url(#ic)"/>
          <circle cx="128" cy="128" r="34" fill="#101014"/>
          <path d="M52 108 q22 26 44 4 q22 26 44 2 q22 26 44 2 q22 24 42 -2" fill="none" stroke="#101014" stroke-width="8" opacity="0.3"/>`,
  icecream: `<path d="M128 226 L64 136 H192 Z" fill="url(#ic)"/>
             <circle cx="98" cy="112" r="44" fill="url(#ic)"/>
             <circle cx="158" cy="112" r="44" fill="url(#ic)"/>
             <circle cx="128" cy="68" r="42" fill="url(#ic)"/>
             <path d="M100 170 L128 214 M128 170 V214 M156 170 L128 214" fill="none" stroke="#101014" stroke-width="5" opacity="0.3"/>`,
  tiger: `<circle cx="128" cy="136" r="82" fill="url(#ic)"/>
          <path d="M54 96 L46 42 L96 64 Z M202 96 L210 42 L160 64 Z" fill="url(#ic)"/>
          <circle cx="98" cy="126" r="11" fill="#101014"/><circle cx="158" cy="126" r="11" fill="#101014"/>
          <path d="M114 158 q14 16 28 0 l-14 -12 z" fill="#101014"/>
          <path d="M128 96 v22 M104 88 l8 18 M152 88 l-8 18 M64 136 h24 M72 158 h22 M192 136 h-24 M184 158 h-22" fill="none" stroke="#101014" stroke-width="8" opacity="0.55" stroke-linecap="round"/>`,
  monkey: `<circle cx="128" cy="138" r="78" fill="url(#ic)"/>
           <circle cx="50" cy="118" r="30" fill="url(#ic)"/><circle cx="206" cy="118" r="30" fill="url(#ic)"/>
           <ellipse cx="128" cy="158" rx="48" ry="40" fill="#101014" opacity="0.35"/>
           <circle cx="106" cy="122" r="10" fill="#101014"/><circle cx="150" cy="122" r="10" fill="#101014"/>
           <path d="M112 168 q16 14 32 0" fill="none" stroke="#101014" stroke-width="7" opacity="0.6"/>`,
  frog: `<circle cx="86" cy="84" r="34" fill="url(#ic)"/><circle cx="170" cy="84" r="34" fill="url(#ic)"/>
         <ellipse cx="128" cy="150" rx="92" ry="72" fill="url(#ic)"/>
         <circle cx="86" cy="84" r="14" fill="#101014"/><circle cx="170" cy="84" r="14" fill="#101014"/>
         <path d="M76 164 q52 40 104 0" fill="none" stroke="#101014" stroke-width="9" stroke-linecap="round" opacity="0.6"/>`,
  flower: `<g fill="url(#ic)"><circle cx="128" cy="58" r="36"/><circle cx="188" cy="102" r="36"/><circle cx="164" cy="172" r="36"/><circle cx="92" cy="172" r="36"/><circle cx="68" cy="102" r="36"/></g>
           <circle cx="128" cy="118" r="32" fill="url(#ic)"/><circle cx="128" cy="118" r="16" fill="#101014" opacity="0.45"/>`,
  paw: `<g fill="url(#ic)"><ellipse cx="66" cy="112" rx="24" ry="32" transform="rotate(-24 66 112)"/><ellipse cx="106" cy="70" rx="24" ry="34"/><ellipse cx="150" cy="70" rx="24" ry="34"/><ellipse cx="190" cy="112" rx="24" ry="32" transform="rotate(24 190 112)"/><path d="M128 118 C88 118 60 152 68 190 C76 220 104 216 128 198 C152 216 180 220 188 190 C196 152 168 118 128 118 Z"/></g>`,
  rune: `<path d="M96 30 H160 L176 226 H80 Z" fill="url(#ic)"/>
         <path d="M128 70 V186 M128 70 L152 100 M128 118 L102 148 M128 118 L154 148" fill="none" stroke="#101014" stroke-width="12" stroke-linecap="round" opacity="0.65"/>`,
  axe: `<rect x="116" y="70" width="24" height="158" rx="11" fill="url(#ic)"/>
        <path d="M140 76 C186 70 216 102 214 142 C188 126 162 122 140 126 Z" fill="url(#ic)"/>
        <path d="M116 76 C92 66 68 72 50 94 C82 98 106 108 116 126 Z" fill="url(#ic)"/>`,
  raven: `<path d="M44 152 C66 132 96 126 118 92 C136 64 168 42 206 46 C192 62 184 76 186 96 C188 116 170 142 140 152 L162 214 L124 168 C104 178 86 180 62 172 L84 152 Z" fill="url(#ic)"/>
          <circle cx="168" cy="76" r="8" fill="#101014"/>`,
  snowflake: `<g stroke="url(#ic)" stroke-width="16" stroke-linecap="round" fill="none"><path d="M128 34 V222 M42 81 L214 175 M214 81 L42 175"/><path d="M128 34 L104 58 M128 34 L152 58 M128 222 L104 198 M128 222 L152 198 M42 81 L72 86 M42 81 L52 110 M214 175 L184 170 M214 175 L204 146 M214 81 L184 86 M214 81 L204 110 M42 175 L72 170 M42 175 L52 146"/></g>`,
  tophat: `<rect x="64" y="26" width="128" height="140" rx="10" fill="url(#ic)"/>
           <rect x="64" y="122" width="128" height="34" fill="#101014" opacity="0.45"/>
           <rect x="26" y="160" width="204" height="36" rx="18" fill="url(#ic)"/>`,
  cane: `<path d="M104 226 V92 C104 52 148 40 168 66 C180 82 170 104 146 104" fill="none" stroke="url(#ic)" stroke-width="26" stroke-linecap="round"/>`,
  rose: `<circle cx="128" cy="96" r="54" fill="url(#ic)"/>
         <path d="M128 150 V226 M128 184 Q92 168 76 186 Q104 206 128 190 M128 204 Q164 188 180 206 Q152 226 128 210" fill="none" stroke="url(#ic)" stroke-width="14" stroke-linecap="round"/>
         <path d="M106 96 a22 22 0 1 1 22 22 a12 12 0 1 1 -12 -12" fill="none" stroke="#101014" stroke-width="8" opacity="0.35"/>`,
  guitar: `<rect x="118" y="28" width="24" height="120" rx="9" fill="url(#ic)"/>
           <rect x="110" y="20" width="40" height="24" rx="8" fill="url(#ic)"/>
           <ellipse cx="128" cy="176" rx="62" ry="52" fill="url(#ic)"/>
           <circle cx="128" cy="172" r="20" fill="#101014" opacity="0.55"/>
           <path d="M128 74 V212 M116 110 H140 M116 132 H140 M116 154 H140" fill="none" stroke="#101014" stroke-width="4" opacity="0.45"/>`,
  bowtie: `<path d="M30 70 L100 110 V146 L30 186 Z" fill="url(#ic)"/>
           <path d="M226 70 L156 110 V146 L226 186 Z" fill="url(#ic)"/>
           <rect x="104" y="98" width="48" height="60" rx="16" fill="url(#ic)"/>`,
  ticket: `<rect x="34" y="68" width="188" height="120" rx="16" fill="url(#ic)"/>
           <circle cx="34" cy="128" r="20" fill="#101014" opacity="0.45"/><circle cx="222" cy="128" r="20" fill="#101014" opacity="0.45"/>
           <path d="M100 74 V182" fill="none" stroke="#101014" stroke-width="6" stroke-dasharray="12 12" opacity="0.5"/>`,
};

const iconWrap = (art, ink, width = 8) => `<g stroke="${ink}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round">${art}</g>`;

/**
 * Carica le icone di terze parti (game-icons.net) e le converte in disegni
 * pronti per il viewBox 256x256 del generatore: sfondo rimosso, riempimenti
 * e tratti colorati col gradiente `#ic`, scala riportata a 256.
 */
let tpIcons = null;
function thirdPartyIcons() {
  if (tpIcons) return tpIcons;
  tpIcons = {};
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'thirdparty', 'game-icons');
  if (!fs.existsSync(dir)) return tpIcons;
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.svg')) continue;
    const key = file.slice(0, -4);
    try {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      const vb = /viewBox="0 0 ([0-9.]+) ([0-9.]+)"/.exec(raw);
      const base = vb ? Math.max(Number(vb[1]), Number(vb[2])) : 512;
      const scale = 256 / base;
      const inner = raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>[\s\S]*$/, '');
      const els = inner.match(/<(path|circle|ellipse|rect|polygon|polyline|line)\b[^>]*?(?:\/>|>[\s\S]*?<\/\1>)/g) ?? [];
      const parts = [];
      els.forEach((el, idx) => {
        const hasFill = /\bfill=/.test(el);
        const hasStroke = /\bstroke=/.test(el);
        // il primo elemento senza colori e' lo sfondo pieno dell'icona
        if (!hasFill && !hasStroke && idx === 0) return;
        let out = el;
        if (/stroke="#fff"/i.test(out) && !/\bfill=/.test(out)) {
          out = out.replace(/stroke="#fff"/i, 'fill="none" stroke="url(#ic)"');
        } else {
          out = out.replace(/fill="#fff"/gi, 'fill="url(#ic)"').replace(/stroke="#fff"/gi, 'stroke="url(#ic)"');
          if (!/\bfill=/.test(out)) out = out.replace(/^<(\w+)/, '<$1 fill="url(#ic)"');
        }
        parts.push(out);
      });
      if (parts.length) tpIcons[key] = `<g transform="scale(${scale.toFixed(4)})">${parts.join('')}</g>`;
    } catch { /* icona illeggibile: resta quella interna */ }
  }
  return tpIcons;
}

/** Disegno dell'icona: prima l'icona di terze parti, poi quella interna. */
export function iconShape(icon) {
  const tp = thirdPartyIcons();
  if (tp[icon]) return { art: tp[icon], external: true };
  return { art: ICONS[icon] ?? '', external: false };
}

/** Solo il disegno dell'icona (per fondali e copertine). Il contorno resta
 * sottile: su scala grande un bordo spesso la fa sembrare una sagoma scura. */
export function iconArt(icon, ink = '#101014', width = 2.5) {
  const { art, external } = iconShape(icon);
  if (!art) throw new Error(`icona sconosciuta: ${icon}`);
  return iconWrap(art, ink, external ? Math.min(width, 3.5) : width);
}

/**
 * Placca del simbolo + icona. `palette` viene dal gioco.
 * Restituisce defs + corpo per un SVG 256x256.
 */
export function symbolSvg(palette, icon) {
  const p = palette;
  return `
    <defs>
      <radialGradient id="plq" cx="0.34" cy="0.2" r="1">
        <stop offset="0" stop-color="${p.mid}"/><stop offset="0.55" stop-color="${p.deep}"/>
        <stop offset="1" stop-color="${p.ink}"/>
      </radialGradient>
      <linearGradient id="rimG" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${p.rim}"/><stop offset="0.5" stop-color="${p.aura}"/>
        <stop offset="1" stop-color="${p.light}"/>
      </linearGradient>
      <linearGradient id="ic" x1="0" y1="0" x2="0.25" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="0.28" stop-color="${p.rim}"/>
        <stop offset="0.62" stop-color="${p.light}"/><stop offset="1" stop-color="${p.aura}"/>
      </linearGradient>
      <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="${p.light}" stop-opacity="0.4"/>
        <stop offset="1" stop-color="${p.light}" stop-opacity="0"/>
      </radialGradient>
      <filter id="ds" x="-30%" y="-30%" width="170%" height="180%">
        <feDropShadow dx="0" dy="7" stdDeviation="4" flood-color="#000000" flood-opacity="0.6"/>
      </filter>
    </defs>
    <ellipse cx="128" cy="232" rx="92" ry="14" fill="#000000" opacity="0.4"/>
    <rect x="8" y="8" width="240" height="240" rx="48" fill="url(#plq)"/>
    <rect x="8" y="8" width="240" height="240" rx="48" fill="none" stroke="${p.ink}" stroke-width="10" opacity="0.7"/>
    <rect x="8" y="8" width="240" height="240" rx="48" fill="none" stroke="url(#rimG)" stroke-width="6"/>
    <rect x="15" y="15" width="226" height="226" rx="42" fill="none" stroke="${p.ink}" stroke-width="5" opacity="0.55"/>
    <rect x="19" y="19" width="218" height="218" rx="38" fill="none" stroke="url(#rimG)" stroke-width="1.8" opacity="0.55"/>
    <rect x="4" y="4" width="248" height="116" rx="50" fill="#ffffff" opacity="0.13"/>
    <rect x="8" y="140" width="240" height="108" rx="48" fill="#000000" opacity="0.24"/>
    <rect x="26" y="26" width="204" height="204" rx="34" fill="none" stroke="#ffffff" stroke-width="1.4" opacity="0.18"/>
    <circle cx="128" cy="128" r="96" fill="none" stroke="${p.ink}" stroke-width="2.4" opacity="0.35"/>
    <circle cx="128" cy="128" r="90" fill="none" stroke="url(#rimG)" stroke-width="1.6" opacity="0.5"/>
    <g fill="url(#rimG)" stroke="${p.ink}" stroke-width="2.5">
      <circle cx="34" cy="34" r="6"/><circle cx="222" cy="34" r="6"/>
      <circle cx="34" cy="222" r="6"/><circle cx="222" cy="222" r="6"/>
    </g>
    <circle cx="128" cy="128" r="92" fill="url(#halo)"/>
    <ellipse cx="96" cy="74" rx="56" ry="26" fill="#ffffff" opacity="0.13" transform="rotate(-14 96 74)"/>
    <g filter="url(#ds)">${iconWrap(iconShape(icon).art, p.ink, iconShape(icon).external ? 6 : 8)}</g>
    <path d="M40 196 L104 196 L64 228 L28 228 Z" fill="#ffffff" opacity="0.07"/>
    <ellipse cx="96" cy="88" rx="30" ry="12" fill="#ffffff" opacity="0.25" transform="rotate(-22 96 88)"/>`;
}

/**
 * Simbolo "dipinto": lettera o badge Wild/Bonus in stile smalto 3D,
 * con gradiente metallico, contorno spesso, riflesso e ombra.
 */
export function paintedTextSvg(palette, { text, mode = 'letter' } = {}) {
  const p = palette;
  const ink = p.ink;
  const font = 'Arial Black, Impact, sans-serif';

  if (mode === 'letter') {
    const two = text.length > 1;
    const size = two ? 150 : 198;
    const y = two ? 184 : 188;
    const common = `x="128" y="${y}" text-anchor="middle" font-family="${font}" font-weight="900" font-size="${size}"`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="0.12" y2="1">
          <stop offset="0" stop-color="#ffffff"/>
          <stop offset="0.22" stop-color="${p.rim}"/>
          <stop offset="0.52" stop-color="${p.light}"/>
          <stop offset="0.8" stop-color="${p.aura}"/>
          <stop offset="1" stop-color="${p.deep}"/>
        </linearGradient>
      </defs>
      <ellipse cx="128" cy="224" rx="86" ry="12" fill="#000000" opacity="0.42"/>
      <g transform="translate(0,8)" opacity="0.5">
        <text ${common} fill="${ink}" stroke="${ink}" stroke-width="30" stroke-linejoin="round">${text}</text>
      </g>
      <text ${common} fill="${p.deep}" stroke="${ink}" stroke-width="24" stroke-linejoin="round">${text}</text>
      <text ${common} fill="url(#lg)" stroke="${p.rim}" stroke-width="3" stroke-linejoin="round">${text}</text>
      <ellipse cx="92" cy="114" rx="38" ry="11" fill="#ffffff" opacity="0.24" transform="rotate(-16 92 114)"/>
    </svg>`;
  }

  const pts = [];
  const spikes = 16;
  for (let i = 0; i < spikes * 2; i++) {
    const ang = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 120 : 100;
    pts.push(`${Math.round(128 + Math.cos(ang) * r)},${Math.round(128 + Math.sin(ang) * r)}`);
  }
  const label = String(text).toUpperCase();
  const fs = label.length > 6 ? 38 : label.length > 4 ? 44 : 50;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <defs>
      <linearGradient id="lg" x1="0" y1="0" x2="0.2" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="0.25" stop-color="${p.rim}"/>
        <stop offset="0.55" stop-color="${p.light}"/><stop offset="0.82" stop-color="${p.aura}"/>
        <stop offset="1" stop-color="${p.deep}"/>
      </linearGradient>
      <radialGradient id="inner" cx="0.4" cy="0.28" r="1">
        <stop offset="0" stop-color="${p.mid}"/><stop offset="0.6" stop-color="${p.deep}"/>
        <stop offset="1" stop-color="${p.ink}"/>
      </radialGradient>
    </defs>
    <ellipse cx="128" cy="232" rx="92" ry="13" fill="#000000" opacity="0.45"/>
    <polygon points="${pts.join(' ')}" fill="${ink}" opacity="0.75" transform="translate(0,7) scale(0.98) translate(2 2)"/>
    <polygon points="${pts.join(' ')}" fill="url(#lg)" stroke="${ink}" stroke-width="9" stroke-linejoin="round"/>
    <circle cx="128" cy="128" r="78" fill="${ink}" opacity="0.55"/>
    <circle cx="128" cy="128" r="74" fill="url(#inner)" stroke="${p.rim}" stroke-width="4"/>
    <circle cx="128" cy="128" r="64" fill="none" stroke="${p.light}" stroke-width="2.5" opacity="0.8"/>
    <ellipse cx="110" cy="88" rx="42" ry="18" fill="#ffffff" opacity="0.15" transform="rotate(-18 110 88)"/>
    <text x="128" y="${Math.round(128 + fs * 0.34)}" text-anchor="middle" font-family="${font}" font-weight="900" font-size="${fs}"
      textLength="132" lengthAdjust="spacingAndGlyphs" fill="${ink}" stroke="${ink}" stroke-width="13" stroke-linejoin="round">${label}</text>
    <text x="128" y="${Math.round(128 + fs * 0.34)}" text-anchor="middle" font-family="${font}" font-weight="900" font-size="${fs}"
      textLength="132" lengthAdjust="spacingAndGlyphs" fill="url(#lg)" stroke="${p.rim}" stroke-width="2">${label}</text>
  </svg>`;
}

/**
 * Simbolo a basso pagamento: medaglione tondo col simbolo del mondo della
 * slot. Restituisce defs + corpo per un SVG 256x256 (senza tag <svg>).
 */
export function paintedIconSvg(palette, icon) {
  const p = palette;
  const { art, external } = iconShape(icon);
  return `
    <defs>
      <linearGradient id="ic" x1="0" y1="0" x2="0.25" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="0.28" stop-color="${p.rim}"/>
        <stop offset="0.62" stop-color="${p.light}"/><stop offset="1" stop-color="${p.aura}"/>
      </linearGradient>
      <radialGradient id="med" cx="0.36" cy="0.24" r="1">
        <stop offset="0" stop-color="${p.mid}"/><stop offset="0.55" stop-color="${p.deep}"/>
        <stop offset="1" stop-color="${p.ink}"/>
      </radialGradient>
      <linearGradient id="rimG" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${p.rim}"/><stop offset="0.5" stop-color="${p.aura}"/>
        <stop offset="1" stop-color="${p.light}"/>
      </linearGradient>
      <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="${p.light}" stop-opacity="0.35"/>
        <stop offset="1" stop-color="${p.light}" stop-opacity="0"/>
      </radialGradient>
      <filter id="ds" x="-30%" y="-30%" width="170%" height="180%">
        <feDropShadow dx="0" dy="7" stdDeviation="4" flood-color="#000000" flood-opacity="0.6"/>
      </filter>
    </defs>
    <ellipse cx="128" cy="232" rx="84" ry="12" fill="#000000" opacity="0.4"/>
    <circle cx="128" cy="128" r="110" fill="url(#halo)"/>
    <circle cx="128" cy="128" r="96" fill="url(#med)"/>
    <circle cx="128" cy="128" r="96" fill="none" stroke="${p.ink}" stroke-width="10" opacity="0.7"/>
    <circle cx="128" cy="128" r="96" fill="none" stroke="url(#rimG)" stroke-width="7"/>
    <circle cx="128" cy="128" r="84" fill="none" stroke="${p.ink}" stroke-width="3" opacity="0.55"/>
    <circle cx="128" cy="128" r="81" fill="none" stroke="#ffffff" stroke-width="1.4" opacity="0.16"/>
    <circle cx="128" cy="128" r="72" fill="none" stroke="url(#rimG)" stroke-width="1.6" opacity="0.35"/>
    <g fill="url(#rimG)" opacity="0.8">${Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2;
      return `<circle cx="${(128 + Math.cos(a) * 101).toFixed(1)}" cy="${(128 + Math.sin(a) * 101).toFixed(1)}" r="2.1"/>`;
    }).join('')}</g>
    <g filter="url(#ds)" transform="translate(128 128) scale(${external ? 0.68 : 0.62}) translate(-128 -128)">${iconWrap(art, p.ink, external ? 8 : 11)}</g>
    <ellipse cx="96" cy="74" rx="44" ry="18" fill="#ffffff" opacity="0.12" transform="rotate(-22 96 74)"/>`;
}
