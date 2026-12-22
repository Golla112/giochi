/**
 * Scena del Bonus, diversa per mondo.
 *
 *  - Olimpo / Tuono : ruota dei moltiplicatori che gira e si ferma sul valore
 *                     del bonus.
 *  - Egitto         : libro che si apre e sfoglia le pagine.
 *  - Altri mondi    : medaglione del mondo che gira e esplode di luce.
 *
 * Restituisce una Promise risolta quando la scena ha finito (o se il gioco
 * viene chiuso). Usa i tween del gioco, quindi basta il ticker normale.
 */
import { Container, Graphics } from 'pixi.js';

import { FONT, STAGE } from './config.js';
import { makeText } from './ui.js';
import { ease } from './tween.js';

/** Glifo del mondo disegnato con Graphics (usato da cabinet e scena Bonus). */
export function drawWorldGlyph(g, world, cx, cy, s, color, ink) {
  const lw = Math.max(2, s * 0.05);
  const paint = (trace, fill = color) => {
    trace();
    g.fill({ color: fill });
    trace();
    g.stroke({ width: lw, color: ink, alpha: 0.85, join: 'round', cap: 'round' });
  };
  const poly = (pts) => () => {
    g.moveTo(cx + pts[0][0] * s, cy + pts[0][1] * s);
    for (let i = 1; i < pts.length; i++) g.lineTo(cx + pts[i][0] * s, cy + pts[i][1] * s);
    g.closePath();
  };
  switch (world) {
    case 'corona':
      paint(poly([[-1, 0.5], [-1.05, -0.3], [-0.45, 0.15], [0, -0.72], [0.45, 0.15], [1.05, -0.3], [1, 0.5]]));
      g.roundRect(cx - 1.05 * s, cy + 0.5 * s, 2.1 * s, 0.3 * s, 0.1 * s).fill({ color });
      break;
    case 'tuono':
    case 'olimpo':
      paint(poly([[0.35, -1], [-0.62, 0.1], [-0.08, 0.1], [-0.34, 1], [0.62, -0.16], [0.06, -0.16]]));
      break;
    case 'egitto': {
      // ankh: anello + croce
      g.circle(cx, cy - 0.42 * s, 0.34 * s).stroke({ width: 0.2 * s, color });
      g.roundRect(cx - 0.1 * s, cy - 0.05 * s, 0.2 * s, 1.05 * s, 0.08 * s).fill({ color });
      g.roundRect(cx - 0.55 * s, cy + 0.05 * s, 1.1 * s, 0.2 * s, 0.08 * s).fill({ color });
      break;
    }
    case 'frutta':
      g.circle(cx - 0.3 * s, cy + 0.28 * s, 0.42 * s).fill({ color });
      g.circle(cx + 0.34 * s, cy + 0.34 * s, 0.38 * s).fill({ color });
      g.moveTo(cx - 0.22 * s, cy - 0.08 * s).quadraticCurveTo(cx, cy - 0.7 * s, cx + 0.32 * s, cy - 0.88 * s)
        .stroke({ width: 0.12 * s, color, cap: 'round' });
      break;
    case 'pirata':
      g.circle(cx, cy - 0.15 * s, 0.72 * s).fill({ color });
      g.roundRect(cx - 0.32 * s, cy + 0.3 * s, 0.64 * s, 0.42 * s, 0.1 * s).fill({ color });
      g.circle(cx - 0.28 * s, cy - 0.15 * s, 0.18 * s).fill({ color: ink });
      g.circle(cx + 0.28 * s, cy - 0.15 * s, 0.18 * s).fill({ color: ink });
      break;
    case 'spazio':
      g.circle(cx, cy, 0.56 * s).fill({ color });
      g.ellipse(cx, cy, 1.05 * s, 0.28 * s).stroke({ width: 0.13 * s, color, alpha: 0.9 });
      break;
    case 'oceano':
      g.moveTo(cx - 1.05 * s, cy + 0.1 * s)
        .quadraticCurveTo(cx - 0.55 * s, cy - 0.62 * s, cx, cy - 0.02 * s)
        .quadraticCurveTo(cx + 0.55 * s, cy + 0.58 * s, cx + 1.05 * s, cy - 0.1 * s)
        .stroke({ width: 0.24 * s, color, cap: 'round' });
      g.moveTo(cx - 0.8 * s, cy + 0.55 * s)
        .quadraticCurveTo(cx - 0.4 * s, cy - 0.05 * s, cx, cy + 0.5 * s)
        .quadraticCurveTo(cx + 0.45 * s, cy + 0.95 * s, cx + 0.85 * s, cy + 0.45 * s)
        .stroke({ width: 0.16 * s, color, alpha: 0.75, cap: 'round' });
      break;
    case 'dolce':
      g.circle(cx, cy - 0.28 * s, 0.62 * s).fill({ color });
      g.roundRect(cx - 0.1 * s, cy + 0.22 * s, 0.2 * s, 0.85 * s, 0.08 * s).fill({ color });
      g.circle(cx, cy - 0.28 * s, 0.3 * s).stroke({ width: 0.1 * s, color: ink, alpha: 0.35 });
      break;
    case 'giungla':
      paint(() => {
        g.moveTo(cx - 0.85 * s, cy + 0.75 * s)
          .quadraticCurveTo(cx - 0.95 * s, cy - 0.55 * s, cx + 0.85 * s, cy - 0.85 * s)
          .quadraticCurveTo(cx + 0.75 * s, cy + 0.65 * s, cx - 0.85 * s, cy + 0.75 * s)
          .closePath();
      });
      g.moveTo(cx - 0.7 * s, cy + 0.62 * s).lineTo(cx + 0.62 * s, cy - 0.62 * s)
        .stroke({ width: 0.1 * s, color: ink, alpha: 0.5, cap: 'round' });
      break;
    case 'nordico':
      paint(poly([[0, -0.95], [0.62, 0], [0, 0.95], [-0.62, 0]]));
      g.moveTo(cx, cy - 0.55 * s).lineTo(cx, cy + 0.55 * s).stroke({ width: 0.14 * s, color: ink, alpha: 0.55 });
      break;
    case 'show':
    default: {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? 0.45 : 1;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      paint(poly(pts));
      break;
    }
  }
}

const mkText = (theme, text, { size = 40, fill, font = FONT.display, weight = '900', stroke = 8, ls = 1 } = {}) => {
  const t = makeText(text, { size, fill: fill ?? theme.goldLight, font, weight, shadow: false, letterSpacing: ls });
  try { t.style.stroke = { color: theme.ink, width: stroke }; } catch { /* niente contorno */ }
  t.anchor.set(0.5);
  return t;
};

/**
 * Riproduce la scena del Bonus.
 * @param {object} opts { app, tweens, theme, world, awarded: {multiplier, spins, scatterCount}, retrigger, isDead }
 * @returns {Promise<void>}
 */
export function playBonusScene({ app, tweens, theme, world, awarded, retrigger = false, isDead }) {
  return new Promise((resolve) => {
    const multiplier = awarded?.multiplier ?? 2;
    const spins = awarded?.spins ?? 0;
    const layer = new Container();
    layer.eventMode = 'none';
    app.stage.addChild(layer);

    // Velo scuro dietro la scena
    const dim = new Graphics();
    dim.rect(0, 0, STAGE.w, STAGE.h).fill({ color: 0x05020a, alpha: 0.8 });
    layer.addChild(dim);

    const cx = STAGE.w / 2;
    const cy = 500;
    const root = new Container();
    root.position.set(cx, cy);
    layer.addChild(root);

    // Titolo in alto
    const title = mkText(theme, retrigger ? 'ALTRI GIRI!' : 'BONUS ATTIVATO', {
      size: 46, fill: theme.goldLight, font: FONT.display, stroke: 10, ls: 2,
    });
    title.position.set(cx, 235);
    title.alpha = 0;
    title.scale.set(0.6);
    layer.addChild(title);
    tweens.to(title, { alpha: 1 }, { duration: 200 });
    tweens.to(title.scale, { x: 1, y: 1 }, { duration: 420, easing: ease.outBack });

    // Testo del risultato, sotto la scenografia
    const subLabel = retrigger
      ? `+${spins} GIRI GRATIS  ·  ×${multiplier}`
      : `${spins} GIRI GRATIS  ·  MOLTIPLICATORE ×${multiplier}`;
    const reveal = mkText(theme, subLabel, { size: 30, fill: 0xffffff, font: FONT.ui, weight: '900', stroke: 8 });
    reveal.position.set(cx, 760);
    reveal.alpha = 0;
    reveal.scale.set(0.4);
    layer.addChild(reveal);

    const timers = [];
    let finished = false;
    const wait = (ms) => new Promise((r) => {
      const id = setTimeout(r, ms);
      timers.push(id);
    });

    const finish = () => {
      if (finished) return;
      finished = true;
      timers.forEach((id) => clearTimeout(id));
      tweens.to(layer, { alpha: 0 }, {
        duration: 260,
        easing: ease.outCubic,
        onComplete: () => {
          try { layer.destroy({ children: true }); } catch { /* distrutto */ }
          resolve();
        },
      });
    };

    const showReveal = () => {
      tweens.to(reveal, { alpha: 1 }, { duration: 160 });
      tweens.to(reveal.scale, { x: 1.08, y: 1.08 }, { duration: 420, easing: ease.outBack });
    };

    const kind = (world === 'olimpo' || world === 'tuono') ? 'wheel' : world === 'egitto' ? 'book' : 'medal';

    // ── scenografia ───────────────────────────────────────────────────────
    let wheel = null;
    let bookParts = null;
    let medal = null;

    if (kind === 'wheel') {
      const R = 168;
      const vals = [2, 5, 2, 3, 5, 2, 3, 5];
      const n = vals.length;
      const seg = (Math.PI * 2) / n;
      wheel = new Container();
      root.addChild(wheel);
      const g = new Graphics();
      // disco di base
      g.circle(0, 0, R + 14).fill({ color: theme.ink, alpha: 0.9 });
      for (let i = 0; i < n; i++) {
        const a0 = i * seg;
        const a1 = a0 + seg;
        g.moveTo(0, 0);
        g.arc(0, 0, R, a0, a1);
        g.closePath();
        g.fill({ color: i % 2 ? theme.panel : theme.start, alpha: 0.96 });
        g.moveTo(0, 0);
        g.arc(0, 0, R, a0, a1);
        g.closePath();
        g.stroke({ width: 3, color: theme.gold, alpha: 0.85 });
      }
      g.circle(0, 0, R + 14).stroke({ width: 10, color: theme.gold, alpha: 1 });
      g.circle(0, 0, R + 22).stroke({ width: 3, color: theme.goldLight, alpha: 0.8 });
      g.circle(0, 0, 34).fill({ color: theme.gold, alpha: 1 });
      g.circle(0, 0, 24).fill({ color: theme.panel, alpha: 1 });
      g.circle(0, 0, 10).fill({ color: theme.goldLight, alpha: 1 });
      // lampadine sul bordo
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        g.circle(Math.cos(a) * (R + 14), Math.sin(a) * (R + 14), 5).fill({ color: theme.goldLight, alpha: 0.95 });
      }
      wheel.addChild(g);
      // Il settore che deve uscire sotto la lancetta in alto
      const target = Math.max(0, vals.indexOf(multiplier));
      const targetMid = target * seg + seg / 2;
      const rest = (((-Math.PI / 2 - targetMid) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const finalRot = Math.PI * 2 * 4 + rest;
      for (let i = 0; i < n; i++) {
        const mid = i * seg + seg / 2;
        const t = mkText(theme, `×${vals[i]}`, { size: 38, fill: 0xffffff, font: FONT.display, stroke: 7 });
        t.position.set(Math.cos(mid) * R * 0.66, Math.sin(mid) * R * 0.66);
        // contro-rotazione: a ruota ferma le scritte restano dritte
        t.rotation = -(finalRot % (Math.PI * 2));
        wheel.addChild(t);
      }
      // lancetta fissa in alto
      const pointer = new Graphics();
      pointer.moveTo(-24, -R - 44).lineTo(24, -R - 44).lineTo(0, -R + 12).closePath()
        .fill({ color: theme.goldLight, alpha: 1 });
      pointer.moveTo(-24, -R - 44).lineTo(24, -R - 44).lineTo(0, -R + 12).closePath()
        .stroke({ width: 6, color: theme.ink, alpha: 0.9 });
      root.addChild(pointer);

      wheel.scale.set(0.82);
      tweens.to(wheel.scale, { x: 1, y: 1 }, { duration: 360, easing: ease.outBack });
      tweens.to(wheel, { rotation: finalRot }, {
        duration: 1950,
        easing: ease.outQuart,
        onComplete: () => {
          if (finished) return;
          wheel.scale.set(1.1);
          tweens.to(wheel.scale, { x: 1, y: 1 }, { duration: 360, easing: ease.outElastic });
        },
      });
    } else if (kind === 'book') {
      const book = new Container();
      root.addChild(book);
      // alone luminoso dietro il libro
      const glow = new Graphics();
      glow.circle(0, 0, 250).fill({ color: theme.gold, alpha: 0.16 });
      book.addChild(glow);

      // pagine aperte (sotto la copertina)
      const pages = new Container();
      pages.alpha = 0;
      pages.scale.set(0.82);
      book.addChild(pages);
      const pg = new Graphics();
      pg.roundRect(-196, -152, 390, 304, 10).fill({ color: theme.ink, alpha: 0.9 });
      pg.roundRect(-188, -144, 184, 288, 8).fill({ color: 0xf4e6c8, alpha: 1 });
      pg.roundRect(4, -144, 184, 288, 8).fill({ color: 0xf4e6c8, alpha: 1 });
      pg.rect(-6, -144, 12, 288).fill({ color: 0xb08a48, alpha: 0.9 });
      // righe di testo sulle pagine
      for (let i = 0; i < 9; i++) {
        const y = -112 + i * 26;
        pg.roundRect(-170, y, 138 - (i % 3) * 22, 7, 3).fill({ color: 0x8a6a3a, alpha: 0.4 });
        pg.roundRect(28, y, 140 - (i % 4) * 20, 7, 3).fill({ color: 0x8a6a3a, alpha: 0.4 });
      }
      drawWorldGlyph(pg, 'egitto', 112, -92, 26, 0xb8862a, 0x5a3a12);
      pages.addChild(pg);
      // pagina che si sfoglia
      const flip = new Graphics();
      flip.roundRect(-92, -140, 184, 280, 6).fill({ color: 0xfff8e6, alpha: 1 });
      flip.roundRect(-92, -140, 184, 280, 6).stroke({ width: 2, color: 0xb08a48, alpha: 0.6 });
      pages.addChild(flip);

      // copertina chiusa
      const cover = new Container();
      book.addChild(cover);
      const cg = new Graphics();
      cg.roundRect(-128, -168, 256, 336, 18).fill({ color: theme.panel, alpha: 1 });
      cg.roundRect(-128, -168, 256, 336, 18).stroke({ width: 8, color: theme.gold, alpha: 1 });
      cg.roundRect(-110, -150, 220, 300, 12).stroke({ width: 2, color: theme.goldLight, alpha: 0.6 });
      cg.roundRect(-128, -168, 30, 336, 12).fill({ color: theme.ink, alpha: 0.55 });
      for (const [ox, oy] of [[-104, -144], [104, -144], [-104, 144], [104, 144]]) {
        cg.circle(ox, oy, 7).fill({ color: theme.goldLight, alpha: 0.9 });
      }
      drawWorldGlyph(cg, 'egitto', 6, -24, 74, theme.goldLight, theme.ink);
      cover.addChild(cg);
      bookParts = { cover, pages, flip };
    } else {
      medal = new Container();
      root.addChild(medal);
      const halo = new Graphics();
      halo.circle(0, 0, 236).fill({ color: theme.gold, alpha: 0.16 });
      medal.addChild(halo);
      const g = new Graphics();
      // raggi esterni
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const long = i % 2 === 0 ? 216 : 196;
        g.moveTo(Math.cos(a - 0.1) * 150, Math.sin(a - 0.1) * 150)
          .lineTo(Math.cos(a) * long, Math.sin(a) * long)
          .lineTo(Math.cos(a + 0.1) * 150, Math.sin(a + 0.1) * 150)
          .closePath().fill({ color: theme.gold, alpha: i % 2 === 0 ? 0.55 : 0.32 });
      }
      g.circle(0, 0, 150).fill({ color: theme.ink, alpha: 0.9 });
      g.circle(0, 0, 140).fill({ color: theme.panel, alpha: 1 });
      g.circle(0, 0, 140).stroke({ width: 8, color: theme.gold, alpha: 1 });
      g.circle(0, 0, 120).fill({ color: theme.start, alpha: 0.22 });
      g.circle(0, 0, 120).stroke({ width: 2, color: theme.goldLight, alpha: 0.55 });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        g.circle(Math.cos(a) * 130, Math.sin(a) * 130, 3.4).fill({ color: theme.goldLight, alpha: 0.85 });
      }
      drawWorldGlyph(g, world, 0, 0, 74, theme.goldLight, theme.ink);
      medal.addChild(g);
      medal.scale.set(0.55);
      tweens.to(medal.scale, { x: 1, y: 1 }, { duration: 380, easing: ease.outBack });
      tweens.to(medal, { rotation: Math.PI * 4 }, { duration: 950, easing: ease.outCubic });
    }

    // ── regia ─────────────────────────────────────────────────────────────
    (async () => {
      if (kind === 'wheel') {
        await wait(2020);
        if (finished || isDead?.()) return finish();
        showReveal();
        await wait(950);
      } else if (kind === 'book') {
        await wait(240);
        if (finished || isDead?.()) return finish();
        const { cover, pages, flip } = bookParts;
        tweens.to(pages, { alpha: 1 }, { duration: 220 });
        tweens.to(pages.scale, { x: 1.06, y: 1.06 }, { duration: 540, easing: ease.outCubic });
        tweens.to(cover.scale, { x: 0.04, y: 1 }, { duration: 500, easing: ease.inOutCubic });
        tweens.to(cover, { alpha: 0 }, { duration: 160, delay: 380 });
        await wait(560);
        if (finished || isDead?.()) return finish();
        tweens.to(flip.scale, { x: -1 }, { duration: 520, easing: ease.inOutCubic });
        tweens.to(flip, { alpha: 0.25 }, { duration: 520 });
        await wait(500);
        if (finished || isDead?.()) return finish();
        showReveal();
        tweens.to(pages.scale, { x: 1.1, y: 1.1 }, { duration: 420, easing: ease.outBack });
        await wait(1000);
      } else {
        await wait(960);
        if (finished || isDead?.()) return finish();
        tweens.to(medal.scale, { x: 1.16, y: 1.16 }, { duration: 520, easing: ease.outElastic });
        showReveal();
        await wait(1050);
      }
      if (finished || isDead?.()) return finish();
      finish();
    })();
  });
}
