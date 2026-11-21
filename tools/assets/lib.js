/**
 * Helper di disegno condivisi dal generatore asset: testo, contorni,
 * texture e ritaglio su tela trasparente.
 */

import sharp from 'sharp';

export const TILE = 256;

export const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

export async function textPng(text, { font = 'Georgia Bold', size = 340, color = '#ffffff' } = {}) {
  return sharp({
    text: { text: `<span foreground="${color}">${text}</span>`, font: `${font} ${size}`, rgba: true, dpi: 72 },
  }).png().toBuffer();
}

/**
 * Glyph bianco su trasparente -> versione "adesivo": contorno scuro spesso e
 * riempimento colorato con riflesso verticale.
 */
export async function sticker(png, colorHex, {
  outline = 7, outlineColor = '#1a0c03', height = 196, gloss = 1,
} = {}) {
  const pad = outline + 8;
  const src = await sharp(png).resize({ height, fit: 'contain' })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha().raw()
    .toBuffer({ resolveWithObject: true });

  const { width: w, height: h } = src.info;
  const data = src.data;
  const out = new Uint8Array(w * h * 4);
  const [cr, cg, cb] = hex(colorHex);
  const [or_, og, ob] = hex(outlineColor);

  for (const r of [outline, Math.max(1, Math.round(outline * 0.5))]) {
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      const dx = Math.round(Math.cos(ang) * r);
      const dy = Math.round(Math.sin(ang) * r);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const al = data[(y * w + x) * 4 + 3];
          if (al < 30) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const i = (ny * w + nx) * 4;
          out[i] = or_;
          out[i + 1] = og;
          out[i + 2] = ob;
          if (out[i + 3] < al) out[i + 3] = al;
        }
      }
    }
  }

  for (let y = 0; y < h; y++) {
    const t = y / h;
    const glossL = Math.max(0, 0.5 - t * 0.75) * gloss;
    const shade = Math.max(0, t - 0.55) * 0.35;
    const rr = Math.round(Math.min(255, (cr + (255 - cr) * glossL) * (1 - shade)));
    const gg = Math.round(Math.min(255, (cg + (255 - cg) * glossL) * (1 - shade)));
    const bb = Math.round(Math.min(255, (cb + (255 - cb) * glossL) * (1 - shade)));
    for (let x = 0; x < w; x++) {
      const al = data[(y * w + x) * 4 + 3];
      if (al < 8) continue;
      const i = (y * w + x) * 4;
      out[i] = rr;
      out[i + 1] = gg;
      out[i + 2] = bb;
      out[i + 3] = al;
    }
  }

  return sharp(Buffer.from(out), { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

/** Ritaglia al contenuto e centra in una tela quadrata. */
export async function center(buf, size = TILE, fill = 0.9) {
  const trimmed = await sharp(buf).trim().png().toBuffer();
  const meta = await sharp(trimmed).metadata();
  const k = Math.min((size * fill) / meta.width, (size * fill) / meta.height);
  const scaled = await sharp(trimmed)
    .resize({ width: Math.max(1, Math.round(meta.width * k)), height: Math.max(1, Math.round(meta.height * k)) })
    .png()
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: scaled, gravity: 'center' }])
    .png()
    .toBuffer();
}

/** Testo con contorno e gradiente metallico. */
export async function goldText(text, {
  height = 92, size = 150, outline = 7, font = 'Georgia Bold', stops, outlineRgb = [34, 16, 5],
} = {}) {
  const pad = outline + 8;
  const raw = await textPng(text, { font, size });
  const src = await sharp(raw).resize({ height, fit: 'contain' })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });

  const { width: w, height: h } = src.info;
  const data = src.data;
  const out = new Uint8Array(w * h * 4);

  for (let a = 0; a < 24; a++) {
    const ang = (a / 24) * Math.PI * 2;
    const dx = Math.round(Math.cos(ang) * outline);
    const dy = Math.round(Math.sin(ang) * outline);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const al = data[(y * w + x) * 4 + 3];
        if (al < 30) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const i = (ny * w + nx) * 4;
        out[i] = outlineRgb[0]; out[i + 1] = outlineRgb[1]; out[i + 2] = outlineRgb[2];
        if (out[i + 3] < al) out[i + 3] = al;
      }
    }
  }

  const ramp = stops ?? [
    [0, 255, 246, 205], [0.22, 255, 226, 140], [0.42, 214, 160, 46],
    [0.55, 140, 92, 16], [0.72, 236, 186, 92], [1, 120, 74, 10],
  ];
  const lerp = (t) => {
    for (let i = 1; i < ramp.length; i++) {
      if (t <= ramp[i][0]) {
        const [t0, r0, g0, b0] = ramp[i - 1];
        const [t1, r1, g1, b1] = ramp[i];
        const k = (t - t0) / (t1 - t0 || 1);
        return [r0 + (r1 - r0) * k, g0 + (g1 - g0) * k, b0 + (b1 - b0) * k];
      }
    }
    const last = ramp[ramp.length - 1];
    return [last[1], last[2], last[3]];
  };

  for (let y = 0; y < h; y++) {
    const [r, g, b] = lerp(y / h);
    for (let x = 0; x < w; x++) {
      const al = data[(y * w + x) * 4 + 3];
      if (al < 8) continue;
      const i = (y * w + x) * 4;
      out[i] = Math.round(r); out[i + 1] = Math.round(g); out[i + 2] = Math.round(b);
      out[i + 3] = al;
    }
  }

  return sharp(Buffer.from(out), { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

function noiseBuffer(w, h, strength, sigma) {
  const buf = Buffer.alloc(w * h * 3);
  for (let i = 0; i < buf.length; i++) buf[i] = 128 + Math.round((Math.random() - 0.5) * strength);
  return sharp(buf, { raw: { width: w, height: h, channels: 3 } }).blur(sigma).png().toBuffer();
}

/** Aggiunge grana mantenendo l'alpha originale (il centro della cornice resta trasparente). */
export async function textured(png, w, h) {
  const tex = await noiseBuffer(w, h, 44, 0.8);
  const blotch = await noiseBuffer(w, h, 60, 4);
  const out = await sharp(png)
    .composite([{ input: tex, blend: 'overlay' }, { input: blotch, blend: 'soft-light' }])
    .png()
    .toBuffer();
  return sharp(out).composite([{ input: png, blend: 'dest-in' }]).png().toBuffer();
}

/** Cornice con fascia di geroglifici, dimensioni parametriche. */
export function frameSvg({ w, h, border, hiero, colors }) {
  const b = border;
  const glyphs = [];
  const types = ['ankh', 'eye', 'sun', 'water'];
  let i = 0;
  for (let x = b + 8; x < w - b - 12; x += 26) {
    glyphs.push(hiero(x, b / 2, 0.8, types[i++ % 4], colors.mark, 0.55));
  }
  i = 0;
  for (let x = b + 8; x < w - b - 12; x += 26) {
    glyphs.push(hiero(x, h - b / 2, 0.8, types[i++ % 4], colors.mark, 0.55));
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="frameMain" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${colors.hi}"/><stop offset="0.28" stop-color="${colors.main}"/>
      <stop offset="0.52" stop-color="${colors.low}"/><stop offset="0.75" stop-color="${colors.mid}"/>
      <stop offset="1" stop-color="${colors.deep}"/>
    </linearGradient>
  </defs>
  <path fill-rule="evenodd" fill="url(#frameMain)"
    d="M0 0 H${w} V${h} H0 Z M${b} ${b} H${w - b} V${h - b} H${b} Z"/>
  <rect x="2" y="2" width="${w - 4}" height="${h - 4}" fill="none" stroke="${colors.edge}" stroke-width="4"/>
  <rect x="${b - 5}" y="${b - 5}" width="${w - 2 * b + 10}" height="${h - 2 * b + 10}" fill="none" stroke="${colors.edge}" stroke-width="4"/>
  <rect x="${b - 1}" y="${b - 1}" width="${w - 2 * b + 2}" height="${h - 2 * b + 2}" fill="none" stroke="${colors.hi}" stroke-width="2" opacity="0.55"/>
  ${glyphs.join('')}
  ${[[0, 0], [w - 44, 0], [0, h - 44], [w - 44, h - 44]].map(([x, y]) => `
    <g transform="translate(${x} ${y})">
      <rect width="44" height="44" fill="url(#frameMain)" stroke="${colors.edge}" stroke-width="3"/>
      <circle cx="22" cy="22" r="9" fill="${colors.edge}" opacity="0.6"/>
      <circle cx="22" cy="22" r="4.5" fill="${colors.hi}" opacity="0.5"/>
    </g>`).join('')}
  </svg>`;
}

/** Fila di geroglifici stilizzati. */
export function hiero(x, y, s, type, color = '#d9a04a', op = 0.16) {
  const shapes = {
    ankh: `<path d="M0 -10 a6 8 0 1 1 0.1 0 M0 -2 v16 M-7 4 h14" fill="none" stroke="${color}" stroke-width="2.6"/>`,
    eye: `<path d="M-9 0 q9 -7 18 0 q-9 7 -18 0" fill="none" stroke="${color}" stroke-width="2.4"/><circle cx="0" cy="0" r="2.2" fill="${color}"/>`,
    sun: `<circle cx="0" cy="0" r="5" fill="none" stroke="${color}" stroke-width="2.2"/><circle cx="0" cy="0" r="1.4" fill="${color}"/>`,
    water: `<path d="M-9 0 q4 -4 8 0 t8 0" fill="none" stroke="${color}" stroke-width="2.2"/><path d="M-9 6 q4 -4 8 0 t8 0" fill="none" stroke="${color}" stroke-width="2.2"/>`,
    dot: `<circle cx="0" cy="0" r="3.4" fill="${color}"/>`,
  };
  return `<g transform="translate(${x} ${y}) scale(${s})" opacity="${op}">${shapes[type] ?? shapes.ankh}</g>`;
}

/** Particolari condivisi (scintille e monete per le vincite). */
export const PARTICLES_SVG = {
  spark: `<defs><radialGradient id="sp"><stop offset="0" stop-color="#fff8e0"/><stop offset="0.35" stop-color="#ffd873" stop-opacity="0.9"/><stop offset="1" stop-color="#ff9b2f" stop-opacity="0"/></radialGradient></defs><circle cx="128" cy="128" r="126" fill="url(#sp)"/>`,
  coin: `<defs><radialGradient id="co" cx="0.35" cy="0.3"><stop offset="0" stop-color="#fff6cf"/><stop offset="0.55" stop-color="#e8b84b"/><stop offset="1" stop-color="#7c4a08"/></radialGradient></defs><circle cx="128" cy="128" r="112" fill="url(#co)"/><circle cx="128" cy="128" r="88" fill="none" stroke="#fff3c4" stroke-width="7" opacity="0.5"/>`,
  glow: `<defs><radialGradient id="gl"><stop offset="0" stop-color="#ffffff" stop-opacity="0.85"/><stop offset="0.45" stop-color="#ffd88a" stop-opacity="0.3"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs><rect width="256" height="256" fill="url(#gl)"/>`,
};

export async function particleTile(key) {
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">${PARTICLES_SVG[key]}</svg>`)).png().toBuffer();
}
