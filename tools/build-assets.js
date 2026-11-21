/**
 * Genera gli asset di tutte le slot, in formato verticale da telefono.
 *
 *   public/assets/games/<id>/symbols.png + .json   atlas simboli + particelle
 *   public/assets/games/<id>/bg.jpg                fondo
 *   public/assets/games/<id>/frame.png             cornice dei rulli
 *   public/assets/games/<id>/title.png             logo
 *
 * Tutto disegnato in SVG e rasterizzato con sharp: nessun asset di terzi.
 *
 *   npm run assets
 */

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

import { TILE, center, frameSvg, goldText, hiero, particleTile, sticker, textPng, textured } from './assets/lib.js';
import * as NILO from './assets/nilo-symbols.js';
import * as FRUTTI from './assets/frutti-symbols.js';
import * as CLEO from './assets/cleo-symbols.js';
import * as DRAGO from './assets/drago-symbols.js';
import * as VALHALLA from './assets/valhalla-symbols.js';
import * as ABISSO from './assets/abisso-symbols.js';
import * as ORBITA from './assets/orbita-symbols.js';
import * as ZUCCHERO from './assets/zucchero-symbols.js';
import { PLANE, aviatorBackground } from './assets/aviator.js';

const STAGE = { w: 720, h: 1400 };
const FRAME = { w: 696, h: 456, border: 18 };
const OUT = path.join(process.cwd(), 'public', 'assets', 'games');
const COLS = 6;

const svgDoc = (body, defs, w = TILE, h = TILE) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 256 256">${defs}${body}</svg>`;

// ── fondali ────────────────────────────────────────────────────────────────
function niloBackground() {
  const { w, h } = STAGE;
  const column = (x, cw) => {
    const bands = [];
    for (let i = 0; i < 5; i++) {
      const bx = x + (i * cw) / 5;
      bands.push(`<rect x="${bx.toFixed(1)}" y="60" width="${(cw / 5 - 1.5).toFixed(1)}" height="${h}" fill="url(#colBand)" opacity="${0.45 + (i % 2) * 0.3}"/>`);
    }
    return `<g>
      <rect x="${x}" y="30" width="${cw}" height="${h}" fill="#160b05"/>
      <rect x="${x + 4}" y="60" width="${cw - 8}" height="${h}" fill="url(#colBase)"/>
      ${bands.join('')}
      <rect x="${x - 4}" y="24" width="${cw + 8}" height="34" rx="5" fill="url(#goldCol)"/>
      <rect x="${x}" y="60" width="4" height="${h}" fill="#000" opacity="0.45"/>
      <rect x="${x + cw - 4}" y="60" width="4" height="${h}" fill="#000" opacity="0.45"/>
    </g>`;
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="wall" cx="0.5" cy="0.12" r="0.9">
      <stop offset="0" stop-color="#9a5f26"/><stop offset="0.35" stop-color="#5c3216"/>
      <stop offset="0.68" stop-color="#2a1408"/><stop offset="1" stop-color="#0c0603"/>
    </radialGradient>
    <linearGradient id="colBase" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#1c0e05"/><stop offset="0.35" stop-color="#5b3417"/>
      <stop offset="0.62" stop-color="#7a4a20"/><stop offset="1" stop-color="#180c05"/>
    </linearGradient>
    <linearGradient id="colBand" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity="0.55"/>
      <stop offset="0.5" stop-color="#fff" stop-opacity="0.10"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.55"/>
    </linearGradient>
    <linearGradient id="goldCol" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffe9a8"/><stop offset="0.5" stop-color="#c58a22"/><stop offset="1" stop-color="#6b3d06"/>
    </linearGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.42" stop-color="#000" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.85"/>
    </linearGradient>
    <radialGradient id="vig" cx="0.5" cy="0.4" r="0.78">
      <stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.7"/>
    </radialGradient>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#wall)"/>
  ${[0, 1].map((i) => `<rect x="${86 + i * 278}" y="150" width="266" height="380" rx="6" fill="none" stroke="#e2a94e" stroke-width="2" opacity="0.1"/>`).join('')}
  ${[150, 980, 1160, 1310].map((y) => Array.from({ length: 16 }, (_, k) => hiero(70 + k * 40, y, 1.05, ['ankh', 'eye', 'sun', 'water', 'dot'][k % 5], '#e2a94e', 0.16)).join('')).join('')}

  <path d="M30 92 Q 360 30 690 92 L690 118 Q 360 56 30 118 Z" fill="#2a1608" opacity="0.85"/>
  <path d="M30 92 Q 360 30 690 92" fill="none" stroke="url(#goldCol)" stroke-width="4" opacity="0.45"/>

  ${column(0, 74)}
  ${column(646, 74)}

  <rect y="640" width="${w}" height="${h - 640}" fill="url(#fade)"/>
  <rect width="${w}" height="${h}" fill="url(#vig)"/>
  </svg>`;
}

function fruttiBackground() {
  const { w, h } = STAGE;
  const rays = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const x1 = 360 + Math.cos(a) * 60;
    const y1 = 330 + Math.sin(a) * 60;
    const x2 = 360 + Math.cos(a) * 900;
    const y2 = 330 + Math.sin(a) * 900;
    rays.push(`<path d="M${x1.toFixed(0)} ${y1.toFixed(0)} L${x2.toFixed(0)} ${y2.toFixed(0)}" stroke="#ff7add" stroke-width="26" opacity="0.05"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="wall" cx="0.5" cy="0.32" r="0.85">
      <stop offset="0" stop-color="#7a1f9e"/><stop offset="0.4" stop-color="#4a0e66"/>
      <stop offset="0.72" stop-color="#25052f"/><stop offset="1" stop-color="#0e0114"/>
    </radialGradient>
    <linearGradient id="red" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ff5a5a"/><stop offset="0.45" stop-color="#d81616"/>
      <stop offset="1" stop-color="#6a0404"/>
    </linearGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.5" stop-color="#000" stop-opacity="0.45"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.8"/>
    </linearGradient>
    <radialGradient id="vig" cx="0.5" cy="0.4" r="0.8">
      <stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.72"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#wall)"/>
  ${rays.join('')}
  <rect width="${w}" height="86" fill="url(#red)"/>
  <rect y="86" width="${w}" height="4" fill="#ffd24a" opacity="0.85"/>
  <rect y="90" width="${w}" height="10" fill="#000" opacity="0.25"/>
  <rect y="${h - 64}" width="${w}" height="64" fill="url(#red)" opacity="0.9"/>
  <rect y="${h - 68}" width="${w}" height="4" fill="#ffd24a" opacity="0.8"/>
  <rect y="680" width="${w}" height="${h - 680}" fill="url(#fade)"/>
  <rect width="${w}" height="${h}" fill="url(#vig)"/>
  </svg>`;
}

function cleoBackground() {
  const { w, h } = STAGE;
  const column = (x, cw) => {
    const glyphs = ['ankh', 'eye', 'sun', 'water', 'dot'];
    const bands = [200, 300, 400, 500, 600, 700].map((y) =>
      Array.from({ length: 2 }, (_, k) => hiero(x + 16 + k * 26, y, 0.95, glyphs[(y / 100 + k) % 5], '#5a3a12', 0.55)).join('')).join('');
    return `<g>
      <rect x="${x}" y="0" width="${cw}" height="${h}" fill="url(#sandCol)"/>
      <rect x="${x}" y="0" width="8" height="${h}" fill="#2a1408" opacity="0.45"/>
      <rect x="${x + cw - 8}" y="0" width="8" height="${h}" fill="#2a1408" opacity="0.45"/>
      ${bands}
      <rect x="${x - 6}" y="0" width="${cw + 12}" height="34" fill="url(#goldBand)"/>
    </g>`;
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f2cf92"/><stop offset="0.18" stop-color="#c89058"/>
      <stop offset="0.55" stop-color="#6a3a1e"/><stop offset="1" stop-color="#180a05"/>
    </linearGradient>
    <linearGradient id="sandCol" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#3a2410"/><stop offset="0.35" stop-color="#c89a62"/>
      <stop offset="0.7" stop-color="#e0b878"/><stop offset="1" stop-color="#3a2410"/>
    </linearGradient>
    <linearGradient id="goldBand" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffe9a8"/><stop offset="0.5" stop-color="#c88a2a"/><stop offset="1" stop-color="#5a3408"/>
    </linearGradient>
    <radialGradient id="wall" cx="0.5" cy="0.35" r="0.75">
      <stop offset="0" stop-color="#6a1a2e"/><stop offset="0.55" stop-color="#3e0c1c"/><stop offset="1" stop-color="#1a040a"/>
    </radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.45" stop-color="#000" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.85"/>
    </linearGradient>
    <radialGradient id="vig" cx="0.5" cy="0.38" r="0.8">
      <stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.72"/>
    </radialGradient>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#sky)"/>

  <ellipse cx="360" cy="300" rx="330" ry="300" fill="#f2c47a" opacity="0.1"/>
  <path d="M20 128 Q 360 60 700 128 L700 600 Q 360 660 20 600 Z" fill="url(#wall)" opacity="0.96"/>
  <path d="M20 128 Q 360 60 700 128" fill="none" stroke="url(#goldBand)" stroke-width="5" opacity="0.5"/>

  ${column(0, 78)}
  ${column(642, 78)}

  <path d="M200 84 q160 -46 320 0 q-160 -16 -320 0 z" fill="url(#goldBand)" opacity="0.55"/>
  <circle cx="360" cy="54" r="15" fill="#c8302a" opacity="0.8"/>

  <rect y="640" width="${w}" height="${h - 640}" fill="url(#fade)"/>
  <rect width="${w}" height="${h}" fill="url(#vig)"/>
  </svg>`;
}

function dragoBackground() {
  const { w, h } = STAGE;

  const lattice = () => {
    const out = [];
    for (let x = -56; x < w + 56; x += 56) {
      out.push(`<path d="M${x} 60 L${x + 56} 116 L${x} 172 L${x + 56} 228" fill="none" stroke="#e8b23a" stroke-width="3" opacity="0.1"/>`);
      out.push(`<path d="M${x + 56} 60 L${x} 116 L${x + 56} 172 L${x} 228" fill="none" stroke="#e8b23a" stroke-width="3" opacity="0.1"/>`);
    }
    return out.join('');
  };

  const lantern = (cx, cy, s) => `
    <g transform="translate(${cx} ${cy}) scale(${s})">
      <path d="M0 -150 v-70" stroke="#e8b23a" stroke-width="5" opacity="0.5"/>
      <ellipse cx="0" cy="0" rx="104" ry="112" fill="url(#glow)"/>
      <ellipse cx="0" cy="0" rx="48" ry="56" fill="#c01a1a" opacity="0.55" stroke="#e8b23a" stroke-width="3" stroke-opacity="0.5"/>
      <rect x="-27" y="-64" width="54" height="12" rx="5" fill="url(#goldBand)"/>
      <rect x="-27" y="52" width="54" height="12" rx="5" fill="url(#goldBand)"/>
      <path d="M0 64 v26" stroke="#e8b23a" stroke-width="4" opacity="0.75"/>
    </g>`;

  const column = (x) => `<g>
      <rect x="${x}" y="0" width="74" height="${h}" fill="url(#jadeCol)"/>
      <rect x="${x}" y="0" width="14" height="${h}" fill="#000" opacity="0.4"/>
      <rect x="${x + 60}" y="0" width="14" height="${h}" fill="#000" opacity="0.4"/>
      <rect x="${x - 8}" y="0" width="90" height="26" fill="url(#goldBand)"/>
      <rect x="${x - 8}" y="${h - 26}" width="90" height="26" fill="url(#goldBand)" opacity="0.8"/>
    </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="wall" cx="0.5" cy="0.22" r="0.88">
      <stop offset="0" stop-color="#8a1a18"/><stop offset="0.38" stop-color="#52100f"/>
      <stop offset="0.7" stop-color="#260608"/><stop offset="1" stop-color="#0a0203"/>
    </radialGradient>
    <linearGradient id="jadeCol" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#08221a"/><stop offset="0.35" stop-color="#1f6a52"/>
      <stop offset="0.62" stop-color="#2f8a68"/><stop offset="1" stop-color="#07201a"/>
    </linearGradient>
    <linearGradient id="goldBand" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff0b8"/><stop offset="0.5" stop-color="#d9a01e"/><stop offset="1" stop-color="#6a4004"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffb84a" stop-opacity="0.5"/><stop offset="1" stop-color="#ff5a1a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.45" stop-color="#000" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.86"/>
    </linearGradient>
    <radialGradient id="vig" cx="0.5" cy="0.4" r="0.78">
      <stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.72"/>
    </radialGradient>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#wall)"/>
  ${lattice()}
  <circle cx="360" cy="330" r="286" fill="none" stroke="#e8b23a" stroke-width="6" opacity="0.14"/>
  <circle cx="360" cy="330" r="262" fill="none" stroke="#e8b23a" stroke-width="2" opacity="0.12"/>

  ${lantern(182, 150, 0.72)}
  ${lantern(538, 150, 0.72)}

  ${column(60)}
  ${column(586)}

  <rect y="630" width="${w}" height="${h - 630}" fill="url(#fade)"/>
  <rect width="${w}" height="${h}" fill="url(#vig)"/>
  </svg>`;
}

function valhallaBackground() {
  const { w, h } = STAGE;

  const stars = Array.from({ length: 54 }, (_, i) => {
    const x = (i * 137 + 40) % w;
    const y = 34 + ((i * 91) % 420);
    const r = 1 + (i % 3) * 0.8;
    const o = 0.2 + (i % 5) * 0.13;
    return `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="#eafcff" opacity="${o.toFixed(2)}"/>`;
  }).join('');

  const column = (x) => `<g>
      <rect x="${x}" y="0" width="76" height="${h}" fill="url(#iceCol)"/>
      <rect x="${x}" y="0" width="12" height="${h}" fill="#04121a" opacity="0.45"/>
      <rect x="${x + 64}" y="0" width="12" height="${h}" fill="#04121a" opacity="0.45"/>
      <rect x="${x - 8}" y="0" width="92" height="24" fill="url(#silverBand)"/>
      <rect x="${x - 8}" y="${h - 24}" width="92" height="24" fill="url(#silverBand)" opacity="0.75"/>
      <path d="M${x + 22} 60 l-10 120 M${x + 40} 40 l-14 160 M${x + 56} 80 l-8 90" stroke="#eafcff" stroke-width="2" opacity="0.18"/>
    </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="night" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0" stop-color="#0b2a44"/><stop offset="0.35" stop-color="#0a2036"/>
      <stop offset="0.7" stop-color="#061420"/><stop offset="1" stop-color="#02080d"/>
    </linearGradient>
    <linearGradient id="auroraA" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#6fffd0" stop-opacity="0"/><stop offset="0.35" stop-color="#6fffd0" stop-opacity="0.5"/>
      <stop offset="0.7" stop-color="#4fc0ff" stop-opacity="0.45"/><stop offset="1" stop-color="#4fc0ff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="auroraB" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#8f9cff" stop-opacity="0"/><stop offset="0.5" stop-color="#8f9cff" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#a8ffe0" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="iceCol" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#061a26"/><stop offset="0.35" stop-color="#2a6a8a"/>
      <stop offset="0.62" stop-color="#3f8aa8"/><stop offset="1" stop-color="#05141d"/>
    </linearGradient>
    <linearGradient id="silverBand" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f4fdff"/><stop offset="0.5" stop-color="#9fc4d8"/><stop offset="1" stop-color="#2a4a5c"/>
    </linearGradient>
    <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#7fb6d0" stop-opacity="0.5"/><stop offset="0.5" stop-color="#1d4762" stop-opacity="0.6"/>
      <stop offset="1" stop-color="#061420" stop-opacity="0.9"/>
    </linearGradient>
    <radialGradient id="moon" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#eafcff" stop-opacity="0.16"/><stop offset="1" stop-color="#eafcff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.45" stop-color="#000" stop-opacity="0.45"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.85"/>
    </linearGradient>
    <radialGradient id="vig" cx="0.5" cy="0.4" r="0.8">
      <stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.72"/>
    </radialGradient>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#night)"/>
  ${stars}

  <g transform="rotate(-6 360 300)">
    <path d="M-40 300 q180 -120 360 -70 q190 52 400 -30" fill="none" stroke="url(#auroraA)" stroke-width="58" opacity="0.55"/>
    <path d="M-40 200 q200 -90 380 -40 q170 46 400 -60" fill="none" stroke="url(#auroraB)" stroke-width="34" opacity="0.5"/>
  </g>

  <circle cx="360" cy="330" r="300" fill="url(#moon)"/>
  <circle cx="360" cy="300" r="230" fill="none" stroke="#dff4ff" stroke-width="6" opacity="0.1"/>

  <path d="M-20 620 L120 470 L210 560 L300 440 L400 570 L500 470 L600 580 L700 480 L760 560 L760 700 L-20 700 Z" fill="#0a2233" opacity="0.85"/>
  <path d="M120 470 L160 520 L90 520 Z" fill="#c4e8f8" opacity="0.25"/>
  <path d="M300 440 L330 490 L270 490 Z" fill="#c4e8f8" opacity="0.22"/>
  <path d="M700 480 L728 524 L672 524 Z" fill="#c4e8f8" opacity="0.2"/>

  <rect y="640" width="${w}" height="${h - 640}" fill="url(#snow)"/>

  ${column(56)}
  ${column(588)}

  <rect y="620" width="${w}" height="${h - 620}" fill="url(#fade)"/>
  <rect width="${w}" height="${h}" fill="url(#vig)"/>
  </svg>`;
}

function abissoBackground() {
  const { w, h } = STAGE;

  const rays = Array.from({ length: 10 }, (_, i) => {
    const x = -40 + i * 84;
    return `<path d="M${x} 0 L${x + 44} 0 L${x + 170} ${h} L${x + 74} ${h} Z" fill="url(#ray)" opacity="${(0.05 + (i % 3) * 0.03).toFixed(2)}"/>`;
  }).join('');

  const bubbles = Array.from({ length: 46 }, (_, i) => {
    const x = (i * 173 + 30) % w;
    const y = (i * 271 + 70) % h;
    const r = 2 + (i % 5) * 2.2;
    return `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="none" stroke="#8ff8e8" stroke-width="1.6" opacity="${(0.08 + (i % 4) * 0.07).toFixed(2)}"/>`;
  }).join('');

  const kelp = (x, flip) => `<g transform="translate(${x} 0) scale(${flip} 1)">
      <path d="M46 ${h} C8 900 78 760 36 636 C4 536 66 452 34 366" fill="none" stroke="#14564a" stroke-width="18" opacity="0.55" stroke-linecap="round"/>
      <path d="M46 ${h} C22 880 92 716 50 596 C20 500 82 424 52 336" fill="none" stroke="#2f8a72" stroke-width="9" opacity="0.45" stroke-linecap="round"/>
      <path d="M46 ${h} C60 060 20 060 20 060" fill="none" stroke="none"/>
    </g>`;

  const coral = (x, y, s, color) => `<g transform="translate(${x} ${y}) scale(${s})">
      <path d="M0 0 q-6 -46 14 -62 q10 22 6 62 Z" fill="${color}" opacity="0.5"/>
      <path d="M22 0 q-4 -70 20 -92 q10 30 4 92 Z" fill="${color}" opacity="0.45"/>
      <path d="M46 0 q-2 -44 18 -58 q8 24 2 58 Z" fill="${color}" opacity="0.4"/>
    </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="sea" x1="0" y1="0" x2="0.15" y2="1">
      <stop offset="0" stop-color="#146a7a"/><stop offset="0.22" stop-color="#0c4555"/>
      <stop offset="0.55" stop-color="#05222c"/><stop offset="1" stop-color="#01100f"/>
    </linearGradient>
    <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#bff8ee" stop-opacity="0.9"/>
      <stop offset="0.55" stop-color="#7fe8dc" stop-opacity="0.18"/>
      <stop offset="1" stop-color="#7fe8dc" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="bandTop" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8ff8e8"/><stop offset="0.5" stop-color="#2a8a8a"/><stop offset="1" stop-color="#062a30"/>
    </linearGradient>
    <radialGradient id="deepGlow" cx="0.5" cy="0.28" r="0.6">
      <stop offset="0" stop-color="#4fd8c8" stop-opacity="0.22"/><stop offset="1" stop-color="#4fd8c8" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.5" stop-color="#000" stop-opacity="0.45"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.88"/>
    </linearGradient>
    <radialGradient id="vig" cx="0.5" cy="0.4" r="0.78">
      <stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.75"/>
    </radialGradient>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#sea)"/>
  <rect width="${w}" height="${h}" fill="url(#deepGlow)"/>
  ${rays}
  ${bubbles}

  <rect y="0" width="${w}" height="18" fill="url(#bandTop)" opacity="0.8"/>

  ${kelp(-4, 1)}
  ${kelp(640, -1)}

  ${coral(40, 1300, 1.1, '#e0563a')}
  ${coral(120, 1320, 0.8, '#b06ae0')}
  ${coral(560, 1310, 0.95, '#e0563a')}
  ${coral(630, 1330, 0.8, '#8ff8e8')}

  <rect y="620" width="${w}" height="${h - 620}" fill="url(#fade)"/>
  <rect width="${w}" height="${h}" fill="url(#vig)"/>
  </svg>`;
}

function orbitaBackground() {
  const { w, h } = STAGE;

  const stars = Array.from({ length: 90 }, (_, i) => {
    const x = (i * 191 + 37) % w;
    const y = (i * 233 + 53) % (h - 120);
    const r = 0.9 + (i % 4) * 0.75;
    const o = 0.25 + (i % 6) * 0.11;
    const tint = i % 9 === 0 ? '#ff8ad8' : i % 7 === 0 ? '#8ff0ff' : '#ffffff';
    return `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="${tint}" opacity="${o.toFixed(2)}"/>`;
  }).join('');

  const grid = [];
  for (let i = 1; i <= 9; i++) {
    const y = h - 260 + i * i * 3.6;
    grid.push(`<path d="M0 ${y.toFixed(0)} H${w}" stroke="#22e0ff" stroke-width="1.6" opacity="${(0.03 + i * 0.012).toFixed(2)}"/>`);
  }
  for (let i = -7; i <= 7; i++) {
    grid.push(`<path d="M${(360 + i * 34).toFixed(0)} ${h - 260} L${(360 + i * 300).toFixed(0)} ${h} " stroke="#ff3fa4" stroke-width="1.6" opacity="0.06"/>`);
  }

  const column = (x, flip) => `<g transform="translate(${x} 0) scale(${flip} 1)">
      <rect x="0" y="0" width="72" height="${h}" fill="url(#hull)"/>
      <rect x="0" y="0" width="72" height="${h}" fill="url(#hullGlow)" opacity="0.5"/>
      <rect x="64" y="0" width="8" height="${h}" fill="#ff3fa4" opacity="0.35"/>
      <g fill="#22e0ff" opacity="0.55">
        <rect x="10" y="120" width="14" height="4" rx="2"/><rect x="10" y="300" width="14" height="4" rx="2"/>
        <rect x="10" y="480" width="14" height="4" rx="2"/><rect x="10" y="660" width="14" height="4" rx="2"/>
        <rect x="10" y="840" width="14" height="4" rx="2"/><rect x="10" y="1020" width="14" height="4" rx="2"/>
        <rect x="10" y="1200" width="14" height="4" rx="2"/>
      </g>
      <rect x="-6" y="0" width="84" height="22" fill="url(#silverBar)"/>
      <rect x="-6" y="${h - 22}" width="84" height="22" fill="url(#silverBar)" opacity="0.7"/>
    </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="space" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0" stop-color="#241048"/><stop offset="0.35" stop-color="#130a2c"/>
      <stop offset="0.7" stop-color="#0a0618"/><stop offset="1" stop-color="#03020a"/>
    </linearGradient>
    <radialGradient id="nebula" cx="0.5" cy="0.25" r="0.62">
      <stop offset="0" stop-color="#ff3fa4" stop-opacity="0.22"/>
      <stop offset="0.5" stop-color="#6a2ad8" stop-opacity="0.14"/>
      <stop offset="1" stop-color="#22e0ff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="nebula2" cx="0.15" cy="0.55" r="0.5">
      <stop offset="0" stop-color="#22e0ff" stop-opacity="0.14"/><stop offset="1" stop-color="#22e0ff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="hull" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#05030c"/><stop offset="0.4" stop-color="#1c1436"/>
      <stop offset="0.7" stop-color="#2a1f4a"/><stop offset="1" stop-color="#04020a"/>
    </linearGradient>
    <linearGradient id="hullGlow" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#22e0ff" stop-opacity="0.1"/><stop offset="0.5" stop-color="#22e0ff" stop-opacity="0"/>
      <stop offset="1" stop-color="#ff3fa4" stop-opacity="0.14"/>
    </linearGradient>
    <linearGradient id="silverBar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e8f8ff"/><stop offset="0.5" stop-color="#7a8ab8"/><stop offset="1" stop-color="#1a1a34"/>
    </linearGradient>
    <radialGradient id="planetArc" cx="0.5" cy="0.1" r="0.7">
      <stop offset="0" stop-color="#8a4ad8" stop-opacity="0.45"/><stop offset="0.7" stop-color="#4a1a7a" stop-opacity="0.2"/>
      <stop offset="1" stop-color="#4a1a7a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.5" stop-color="#000" stop-opacity="0.45"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.86"/>
    </linearGradient>
    <radialGradient id="vig" cx="0.5" cy="0.4" r="0.8">
      <stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.74"/>
    </radialGradient>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#space)"/>
  <rect width="${w}" height="${h}" fill="url(#nebula)"/>
  <rect width="${w}" height="${h}" fill="url(#nebula2)"/>
  <circle cx="560" cy="120" r="210" fill="url(#planetArc)"/>
  <circle cx="560" cy="120" r="210" fill="none" stroke="#8a4ad8" stroke-width="3" opacity="0.25"/>
  ${stars}
  ${grid.join('')}

  ${column(46, 1)}
  ${column(w - 46, -1)}

  <rect y="600" width="${w}" height="${h - 600}" fill="url(#fade)"/>
  <rect width="${w}" height="${h}" fill="url(#vig)"/>
  </svg>`;
}

function zuccheroBackground() {
  const { w, h } = STAGE;

  const stripes = [];
  for (let i = -8; i < 16; i++) {
    const x = i * 96;
    stripes.push(`<path d="M${x} 0 L${x + 96} 0 L${x + 96 - 240} ${h} L${x - 240} ${h} Z" fill="#ff8ac0" opacity="0.05"/>`);
  }

  const sprinkles = Array.from({ length: 40 }, (_, i) => {
    const x = (i * 167 + 44) % w;
    const y = (i * 241 + 90) % (h - 80);
    const colors = ['#ffe060', '#5fe0b0', '#8ad0ff', '#ff7ab8', '#b48aff', '#ffffff'];
    const a = (i * 47) % 180;
    return `<rect x="${x}" y="${y}" width="16" height="7" rx="3.5" fill="${colors[i % colors.length]}" opacity="${(0.25 + (i % 4) * 0.13).toFixed(2)}" transform="rotate(${a} ${x + 8} ${y + 3.5})"/>`;
  }).join('');

  const bunting = (y) => Array.from({ length: 9 }, (_, i) => {
    const x = 20 + i * 84;
    const colors = ['#ff7ab8', '#ffe060', '#5fe0b0', '#8ad0ff'];
    return `<path d="M${x} ${y} L${x + 72} ${y} L${x + 36} ${y + 54} Z" fill="${colors[i % colors.length]}" opacity="0.35"/>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="candySky" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0" stop-color="#6a2a52"/><stop offset="0.3" stop-color="#4a1a44"/>
      <stop offset="0.65" stop-color="#2c0e2c"/><stop offset="1" stop-color="#150618"/>
    </linearGradient>
    <radialGradient id="candyGlow" cx="0.5" cy="0.22" r="0.6">
      <stop offset="0" stop-color="#ffb0d8" stop-opacity="0.3"/><stop offset="1" stop-color="#ff8ac0" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sideStripe" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ff7ab8"/><stop offset="0.5" stop-color="#fff0f8"/>
      <stop offset="1" stop-color="#5fe0b0"/>
    </linearGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.5" stop-color="#000" stop-opacity="0.4"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.84"/>
    </linearGradient>
    <radialGradient id="vig" cx="0.5" cy="0.4" r="0.8">
      <stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.7"/>
    </radialGradient>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#candySky)"/>
  ${stripes.join('')}
  <rect width="${w}" height="${h}" fill="url(#candyGlow)"/>
  ${sprinkles}
  ${bunting(96)}

  <g>
    <rect x="0" y="0" width="26" height="${h}" fill="url(#sideStripe)" opacity="0.35"/>
    <rect x="${w - 26}" y="0" width="26" height="${h}" fill="url(#sideStripe)" opacity="0.35"/>
    <rect x="0" y="0" width="26" height="${h}" fill="#000" opacity="0.25"/>
    <rect x="${w - 26}" y="0" width="26" height="${h}" fill="#000" opacity="0.25"/>
  </g>

  <rect y="620" width="${w}" height="${h - 620}" fill="url(#fade)"/>
  <rect width="${w}" height="${h}" fill="url(#vig)"/>
  </svg>`;
}

// ── titoli ─────────────────────────────────────────────────────────────────
async function composeTitle(main, { script, scriptFont = 'Georgia Italic', scriptSize = 120, w: forced }) {
  const mm = await sharp(main).metadata();
  const padX = 22;
  const padY = 16;
  const W = forced ?? mm.width + padX * 2;
  const H = mm.height + padY * 2;
  const layers = [{ input: main, left: Math.round((W - mm.width) / 2), top: padY }];

  if (script) {
    const raw = await textPng(script, { font: scriptFont, size: scriptSize, color: '#fff3d6' });
    const png = await sharp(raw).resize({ height: 32 })
      .rotate(-7, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png().toBuffer();
    const dm = await sharp(png).metadata();
    layers.push({ input: png, left: Math.max(0, W - dm.width - 18), top: Math.max(0, H - dm.height - 2) });
  }

  return sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(layers)
    .png()
    .toBuffer();
}

// ── build ──────────────────────────────────────────────────────────────────
const GAMES = [
  {
    id: 'nilo',
    defs: NILO.DEFS,
    art: NILO.SYMBOLS,
    letters: NILO.LETTERS,
    order: ['ten', 'jack', 'queen', 'king', 'ace', 'gem', 'eye', 'ankh', 'pyramid', 'scarab', 'wild', 'scatter'],
    background: niloBackground,
    frame: {
      colors: { hi: '#ffe9a8', main: '#d69f2c', low: '#8a5a12', mid: '#e0b455', deep: '#6b3d06', edge: '#3a1f0a', mark: '#3a1f0a' },
    },
    title: async () => composeTitle(
      await goldText("NILO D'ORO", { height: 88, size: 150 }),
      { script: 'deluxe' },
    ),
  },
  {
    id: 'frutti',
    defs: FRUTTI.DEFS,
    art: FRUTTI.SYMBOLS,
    textSymbols: { seven: { text: '7', font: 'Arial Black', size: 340, color: '#d81414', gloss: 0.45 } },
    order: ['cherry', 'lemon', 'orange', 'plum', 'watermelon', 'grapes', 'star', 'seven'],
    background: fruttiBackground,
    frame: {
      colors: { hi: '#ffd7c0', main: '#e0483a', low: '#8a1408', mid: '#f06a4a', deep: '#4a0a04', edge: '#2a0503', mark: '#2a0503' },
    },
    title: async () => composeTitle(
      await goldText('FRUTTI CALDI', {
        height: 82,
        size: 140,
        outline: 8,
        outlineRgb: [255, 255, 255],
        stops: [
          [0, 255, 250, 205], [0.18, 255, 190, 90], [0.42, 240, 70, 30],
          [0.56, 170, 20, 10], [0.74, 255, 130, 60], [1, 130, 10, 5],
        ],
      }),
      { script: 'hot', scriptSize: 110 },
    ),
  },
  {
    id: 'cleo',
    defs: CLEO.DEFS,
    art: CLEO.SYMBOLS,
    order: ['cup', 'ankh', 'cobra', 'scroll', 'cat', 'eye', 'scarab', 'sphinx', 'anubis', 'temple'],
    background: cleoBackground,
    frame: {
      colors: { hi: '#fff4cc', main: '#e0aa3a', low: '#7a4a08', mid: '#f0c25a', deep: '#3a2004', edge: '#241002', mark: '#1e4f96' },
    },
    title: async () => composeTitle(
      await goldText('CLEOPATRA', {
        height: 86,
        size: 150,
        outline: 8,
        outlineRgb: [122, 26, 40],
        stops: [
          [0, 255, 252, 224], [0.16, 255, 226, 140], [0.44, 234, 168, 62],
          [0.58, 150, 86, 18], [0.76, 250, 200, 110], [1, 120, 62, 10],
        ],
      }),
      { script: "l'aspide di", scriptSize: 78 },
    ),
  },
  {
    id: 'drago',
    defs: DRAGO.DEFS,
    art: DRAGO.SYMBOLS,
    letters: DRAGO.LETTERS,
    order: ['ten', 'jack', 'queen', 'king', 'ace', 'lantern', 'fan', 'ingot', 'koi', 'dragon', 'pearl', 'firecracker'],
    background: dragoBackground,
    frame: {
      colors: { hi: '#fff0c0', main: '#e8b23a', low: '#7a3a06', mid: '#f6d06a', deep: '#3a1604', edge: '#2a0a04', mark: '#7a1010' },
    },
    title: async () => composeTitle(
      await goldText('DRAGO ROSSO', {
        height: 86,
        size: 148,
        outline: 8,
        outlineRgb: [74, 10, 10],
        stops: [
          [0, 255, 246, 208], [0.18, 255, 202, 104], [0.44, 232, 58, 38],
          [0.58, 138, 12, 8], [0.76, 255, 140, 92], [1, 108, 8, 4],
        ],
      }),
      { script: 'fortuna', scriptSize: 84 },
    ),
  },
  {
    id: 'valhalla',
    defs: VALHALLA.DEFS,
    art: VALHALLA.SYMBOLS,
    letters: VALHALLA.LETTERS,
    order: ['ten', 'jack', 'queen', 'king', 'ace', 'rune', 'horn', 'axe', 'wolf', 'raven', 'hammer', 'portal'],
    background: valhallaBackground,
    frame: {
      colors: { hi: '#f4fdff', main: '#7fb6cf', low: '#22475c', mid: '#b8e2f2', deep: '#0c2534', edge: '#061420', mark: '#061420' },
    },
    title: async () => composeTitle(
      await goldText('VALHALLA', {
        height: 90,
        size: 164,
        outline: 8,
        outlineRgb: [8, 30, 42],
        stops: [
          [0, 255, 255, 255], [0.2, 214, 245, 255], [0.46, 110, 200, 236],
          [0.6, 34, 100, 140], [0.78, 220, 250, 255], [1, 26, 82, 112],
        ],
      }),
      { script: 'ghiaccio di', scriptSize: 72 },
    ),
  },
  {
    id: 'abisso',
    defs: ABISSO.DEFS,
    art: ABISSO.SYMBOLS,
    letters: ABISSO.LETTERS,
    order: ['ten', 'jack', 'queen', 'king', 'ace', 'starfish', 'jelly', 'shell', 'turtle', 'kraken', 'trident', 'whirlpool'],
    background: abissoBackground,
    frame: {
      colors: { hi: '#d8fff8', main: '#4fd8c8', low: '#12606a', mid: '#8ff8e8', deep: '#062a30', edge: '#03131a', mark: '#03131a' },
    },
    title: async () => composeTitle(
      await goldText('ABISSO', {
        height: 92,
        size: 168,
        outline: 8,
        outlineRgb: [4, 26, 32],
        stops: [
          [0, 216, 255, 248], [0.2, 110, 240, 224], [0.46, 32, 150, 170],
          [0.6, 10, 70, 86], [0.78, 160, 255, 240], [1, 8, 60, 74],
        ],
      }),
      { script: 'luci di', scriptSize: 78 },
    ),
  },
  {
    id: 'orbita',
    defs: ORBITA.DEFS,
    art: ORBITA.SYMBOLS,
    letters: ORBITA.LETTERS,
    order: ['ten', 'jack', 'queen', 'king', 'ace', 'satellite', 'comet', 'ufo', 'alien', 'planet', 'nova', 'eclipse'],
    background: orbitaBackground,
    frame: {
      colors: { hi: '#e8f8ff', main: '#7a8ab8', low: '#241a44', mid: '#c8d8ff', deep: '#0c0820', edge: '#04020a', mark: '#22e0ff' },
    },
    title: async () => composeTitle(
      await goldText('ORBITA', {
        height: 92,
        size: 170,
        outline: 8,
        outlineRgb: [8, 4, 20],
        stops: [
          [0, 236, 255, 255], [0.24, 34, 224, 255], [0.5, 120, 90, 255],
          [0.66, 255, 63, 164], [0.84, 255, 180, 230], [1, 120, 20, 90],
        ],
      }),
      { script: 'neon', scriptSize: 90 },
    ),
  },
  {
    id: 'zucchero',
    defs: ZUCCHERO.DEFS,
    art: ZUCCHERO.SYMBOLS,
    letters: ZUCCHERO.LETTERS,
    order: ['ten', 'jack', 'queen', 'king', 'ace', 'gumdrop', 'donut', 'candycane', 'cupcake', 'cake', 'lollipop', 'cotton'],
    background: zuccheroBackground,
    frame: {
      colors: { hi: '#fff4fb', main: '#ff8ac0', low: '#a8306a', mid: '#ffc0dd', deep: '#5a0e38', edge: '#2b0f22', mark: '#2b0f22' },
    },
    title: async () => composeTitle(
      await goldText('ZUCCHERO', {
        height: 88,
        size: 148,
        outline: 8,
        outlineRgb: [43, 15, 34],
        stops: [
          [0, 255, 255, 255], [0.2, 255, 214, 240], [0.44, 255, 122, 184],
          [0.58, 184, 60, 130], [0.78, 255, 240, 250], [1, 150, 40, 110],
        ],
      }),
      { script: 'dolce', scriptSize: 92 },
    ),
  },
];

async function buildAtlas(game, dir) {
  const order = [...game.order, 'spark', 'coin', 'glow'];
  const rows = Math.ceil(order.length / COLS);
  const composites = [];
  const frames = {};

  for (let i = 0; i < order.length; i++) {
    const key = order[i];
    let tile;

    if (key === 'spark' || key === 'coin' || key === 'glow') {
      tile = await particleTile(key);
    } else if (game.letters?.[key]) {
      const { text, color } = game.letters[key];
      const raw = await textPng(text, { size: 340 });
      tile = await center(await sticker(raw, color, { height: key === 'ten' ? 138 : 200 }), TILE, 0.95);
    } else if (game.textSymbols?.[key]) {
      const spec = game.textSymbols[key];
      const raw = await textPng(spec.text, { font: spec.font, size: spec.size });
      tile = await center(await sticker(raw, spec.color, {
        height: 220, outline: 11, outlineColor: '#ffffff', gloss: spec.gloss ?? 1,
      }), TILE, 0.98);
    } else {
      const art = game.art[key];
      if (!art) throw new Error(`[${game.id}] manca il disegno del simbolo "${key}"`);
      const big = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256">${game.defs}${art}</svg>`)).png().toBuffer();
      tile = await center(big, TILE, 0.9);
    }

    const x = (i % COLS) * TILE;
    const y = Math.floor(i / COLS) * TILE;
    composites.push({ input: tile, left: x, top: y });
    frames[key] = {
      frame: { x, y, w: TILE, h: TILE },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: TILE, h: TILE },
      sourceSize: { w: TILE, h: TILE },
    };
  }

  const w = COLS * TILE;
  const h = rows * TILE;
  await sharp({ create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(composites)
    .png({ compressionLevel: 9 })
    .toFile(path.join(dir, 'symbols.png'));

  fs.writeFileSync(path.join(dir, 'symbols.json'), JSON.stringify({
    frames,
    meta: { app: 'slots', version: '3.0', image: 'symbols.png', format: 'RGBA8888', size: { w, h }, scale: '1' },
  }, null, 2));
}

async function buildGame(game) {
  const dir = path.join(OUT, game.id);
  fs.mkdirSync(dir, { recursive: true });

  await buildAtlas(game, dir);

  const bgRaw = await sharp(Buffer.from(game.background())).png().toBuffer();
  await sharp(await textured(bgRaw, STAGE.w, STAGE.h))
    .jpeg({ quality: 84, chromaSubsampling: '4:4:4' })
    .toFile(path.join(dir, 'bg.jpg'));

  const frameRaw = await sharp(Buffer.from(frameSvg({
    w: FRAME.w, h: FRAME.h, border: FRAME.border, hiero, colors: game.frame.colors,
  }))).png().toBuffer();
  await sharp(await textured(frameRaw, FRAME.w, FRAME.h))
    .png({ compressionLevel: 9 })
    .toFile(path.join(dir, 'frame.png'));

  await sharp(await game.title()).png({ compressionLevel: 9 }).toFile(path.join(dir, 'title.png'));

  const sizes = ['symbols.png', 'bg.jpg', 'frame.png', 'title.png']
    .map((f) => `${f} ${(fs.statSync(path.join(dir, f)).size / 1024).toFixed(0)}KB`);
  console.log(`${game.id.padEnd(7)} ${sizes.join('  ')}`);
}

for (const game of GAMES) await buildGame(game);

// ── Aviator (crash game): fondo, logo, aereo ────────────────────────────────
async function buildAviator() {
  const dir = path.join(OUT, 'aviator');
  fs.mkdirSync(dir, { recursive: true });

  const bgRaw = await sharp(Buffer.from(aviatorBackground())).png().toBuffer();
  await sharp(await textured(bgRaw, STAGE.w, STAGE.h))
    .jpeg({ quality: 86, chromaSubsampling: '4:4:4' })
    .toFile(path.join(dir, 'bg.jpg'));

  const plane = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256">${PLANE}</svg>`)).png().toBuffer();
  await sharp(plane).trim().resize({ height: 200 }).png({ compressionLevel: 9 }).toFile(path.join(dir, 'plane.png'));

  const title = await composeTitle(
    await goldText('AVIATOR', {
      height: 82,
      size: 150,
      outline: 8,
      outlineRgb: [58, 4, 16],
      stops: [
        [0, 255, 236, 240], [0.2, 255, 90, 130], [0.46, 214, 12, 60],
        [0.6, 120, 0, 26], [0.78, 255, 120, 150], [1, 110, 0, 22],
      ],
    }),
    { script: 'crash', scriptSize: 96 },
  );
  await sharp(title).png({ compressionLevel: 9 }).toFile(path.join(dir, 'title.png'));

  const sizes = ['bg.jpg', 'plane.png', 'title.png']
    .map((f) => `${f} ${(fs.statSync(path.join(dir, f)).size / 1024).toFixed(0)}KB`);
  console.log(`aviator ${sizes.join('  ')}`);
}

await buildAviator();

// ── Virtual Football: fondo campo + logo per la card della lobby ───────────
async function buildVirtual() {
  const dir = path.join(OUT, 'vfootball');
  fs.mkdirSync(dir, { recursive: true });

  const stripes = Array.from({ length: 10 }, (_, i) => (
    i % 2 ? `<rect x="${i * 72}" y="0" width="72" height="800" fill="#ffffff" fill-opacity="0.03"/>` : ''
  )).join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1400" viewBox="0 0 720 1400">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0f4429"/><stop offset="0.5" stop-color="#135330"/><stop offset="1" stop-color="#06130c"/>
    </linearGradient>
    <radialGradient id="v" cx="0.5" cy="0.14" r="0.85">
      <stop offset="0" stop-color="#2ee06a" stop-opacity="0.26"/><stop offset="1" stop-color="#2ee06a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="d" cx="0.5" cy="0.5" r="0.78">
      <stop offset="0.5" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.7"/>
    </radialGradient>
  </defs>
  <rect width="720" height="1400" fill="#06110b"/>
  <rect width="720" height="812" fill="url(#g)"/>
  ${stripes}
  <g stroke="#ffffff" stroke-opacity="0.15" fill="none" stroke-width="2">
    <rect x="46" y="196" width="628" height="356"/>
    <line x1="360" y1="196" x2="360" y2="552"/>
    <circle cx="360" cy="374" r="54"/>
    <rect x="46" y="286" width="86" height="176"/>
    <rect x="588" y="286" width="86" height="176"/>
  </g>
  <rect width="720" height="812" fill="url(#v)"/>
  <rect width="720" height="1400" fill="url(#d)"/>
</svg>`;

  const bgRaw = await sharp(Buffer.from(svg)).png().toBuffer();
  await sharp(await textured(bgRaw, STAGE.w, STAGE.h))
    .jpeg({ quality: 86, chromaSubsampling: '4:4:4' })
    .toFile(path.join(dir, 'bg.jpg'));

  const title = await composeTitle(
    await goldText('VIRTUAL', {
      height: 80,
      size: 150,
      outline: 8,
      outlineRgb: [4, 40, 20],
      stops: [
        [0, 236, 255, 242], [0.2, 90, 255, 160], [0.46, 24, 160, 90],
        [0.6, 8, 90, 50], [0.78, 170, 255, 200], [1, 8, 70, 40],
      ],
    }),
    { script: 'football', scriptSize: 100 },
  );
  await sharp(title).png({ compressionLevel: 9 }).toFile(path.join(dir, 'title.png'));

  const sizes = ['bg.jpg', 'title.png']
    .map((f) => `${f} ${(fs.statSync(path.join(dir, f)).size / 1024).toFixed(0)}KB`);
  console.log(`virtual ${sizes.join('  ')}`);
}

await buildVirtual();
console.log('asset generati in public/assets/games/');
