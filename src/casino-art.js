/**
 * Disegno delle texture dei tavoli da casinò (canvas 2D → three.js).
 * Tutto generato in codice: carte francesi e siciliane, dorso, fiches,
 * panno di ogni gioco, ruota della roulette, sala (carta da parati, tende,
 * moquette) e scocche.
 */

/* ── helper ──────────────────────────────────────────────────────────────── */

export function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h - rr);
  g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  g.lineTo(x + rr, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rr);
  g.lineTo(x, y + rr);
  g.quadraticCurveTo(x, y, x + rr, y);
  g.closePath();
}

export function roundRectShape(shape, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  shape.moveTo(x + rr, y);
  shape.lineTo(x + w - rr, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + rr);
  shape.lineTo(x + w, y + h - rr);
  shape.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  shape.lineTo(x + rr, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - rr);
  shape.lineTo(x, y + rr);
  shape.quadraticCurveTo(x, y, x + rr, y);
  return shape;
}

const makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

const SUIT_GLYPH = { S: '♠', H: '♥', D: '♦', C: '♣' };
const SUIT_COLOR = { S: '#141317', C: '#141317', H: '#c4122f', D: '#c4122f' };
const SUIT_FONT = '"Segoe UI Symbol", "Arial Unicode MS", "DejaVu Sans", serif';


const paperGrain = (g, W, H, alpha = 0.035) => {
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `rgba(60,40,20,${Math.random() * alpha})`;
    g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
};

/* ── carte francesi da Scala 40 (512×720) ────────────────────────────────── */

const PIP_LAYOUT = {
  2: [[0, -1.55], [0, 1.55]],
  3: [[0, -1.75], [0, 0], [0, 1.75]],
  4: [[-1, -1.35], [1, -1.35], [-1, 1.35], [1, 1.35]],
  5: [[-1, -1.35], [1, -1.35], [0, 0], [-1, 1.35], [1, 1.35]],
  6: [[-1, -1.65], [1, -1.65], [-1, 0], [1, 0], [-1, 1.65], [1, 1.65]],
  7: [[-1, -1.65], [1, -1.65], [0, -0.82], [-1, 0], [1, 0], [-1, 1.65], [1, 1.65]],
  8: [[-1, -1.65], [1, -1.65], [0, -0.82], [-1, 0], [1, 0], [0, 0.82], [-1, 1.65], [1, 1.65]],
  9: [[-1, -1.75], [1, -1.75], [-1, -0.9], [1, -0.9], [0, 0], [-1, 0.9], [1, 0.9], [-1, 1.75], [1, 1.75]],
  10: [[-1, -1.75], [1, -1.75], [-1, -0.9], [1, -0.9], [-1, 0], [1, 0], [-1, 0.9], [1, 0.9], [-1, 1.75], [1, 1.75]],
};

/** Figura di corte a due teste (stile mazzo francese italiano da Scala 40). */
function drawCourtCard(g, W, H, card, isRed, color) {
  const rank = card.r;
  const royal = isRed ? '#a8172d' : '#1c2c63';
  const royalDark = isRed ? '#7a0f20' : '#131f47';
  const gold = '#d9a632';
  const goldDark = '#9c721a';
  const ink = '#191512';
  const skin = '#f1cdaa';
  const x0 = 124, y0 = 106, pw = 264, ph = 508;

  // pannello di fondo con trama a rombi
  roundRect(g, x0, y0, pw, ph, 16);
  g.fillStyle = '#fcf8ee';
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = isRed ? 'rgba(168,23,45,0.15)' : 'rgba(28,44,99,0.15)';
  g.lineWidth = 2;
  for (let i = -ph; i < pw + ph; i += 34) {
    g.beginPath();
    g.moveTo(x0 + i, y0);
    g.lineTo(x0 + i + ph, y0 + ph);
    g.stroke();
    g.beginPath();
    g.moveTo(x0 + i + ph, y0);
    g.lineTo(x0 + i, y0 + ph);
    g.stroke();
  }
  g.restore();

  // metà figura, disegnata con origine al centro della carta (y negativo = alto)
  const half = () => {
    const hairCol = rank === 'K' ? '#6b3f1c' : rank === 'Q' ? '#8a4a22' : '#c79a34';

    // arma dietro la spalla
    if (rank === 'J') {
      g.strokeStyle = ink;
      g.lineWidth = 12;
      g.beginPath(); g.moveTo(-88, -16); g.lineTo(-66, -196); g.stroke();
      g.strokeStyle = '#8a5a2b';
      g.lineWidth = 7;
      g.beginPath(); g.moveTo(-88, -16); g.lineTo(-66, -196); g.stroke();
      g.beginPath();
      g.moveTo(-76, -190);
      g.quadraticCurveTo(-34, -218, -28, -168);
      g.quadraticCurveTo(-46, -180, -62, -170);
      g.closePath();
      g.fillStyle = '#d7dbe2';
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 4;
      g.stroke();
    }
    if (rank === 'K') {
      g.beginPath();
      g.moveTo(-88, -24);
      g.lineTo(-58, -208);
      g.lineTo(-44, -202);
      g.lineTo(-74, -20);
      g.closePath();
      g.fillStyle = '#dfe3ea';
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 4;
      g.stroke();
      g.beginPath();
      g.moveTo(-82, -44);
      g.lineTo(-56, -34);
      g.strokeStyle = gold;
      g.lineWidth = 9;
      g.stroke();
    }

    // mantello e veste
    g.beginPath();
    g.moveTo(-106, 0);
    g.quadraticCurveTo(-104, -62, -74, -96);
    g.quadraticCurveTo(-48, -124, -30, -134);
    g.lineTo(30, -134);
    g.quadraticCurveTo(48, -124, 74, -96);
    g.quadraticCurveTo(104, -62, 106, 0);
    g.closePath();
    g.fillStyle = royal;
    g.fill();
    g.save();
    g.clip();
    for (let x = -110; x < 112; x += 36) {
      g.fillStyle = royalDark;
      g.fillRect(x, -140, 16, 150);
      g.fillStyle = 'rgba(217,166,50,0.75)';
      g.beginPath(); g.arc(x + 27, -92, 4, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x + 27, -46, 4, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.stroke();
    g.beginPath();
    g.moveTo(-96, -4);
    g.quadraticCurveTo(-94, -62, -70, -92);
    g.strokeStyle = 'rgba(217,166,50,0.85)';
    g.lineWidth = 4;
    g.stroke();

    // collare d'ermellino
    g.beginPath();
    g.moveTo(-52, -132);
    g.lineTo(52, -132);
    g.lineTo(40, -106);
    g.lineTo(-40, -106);
    g.closePath();
    g.fillStyle = '#f6f2e8';
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = ink;
    for (const [dx, dy] of [[-26, -121], [0, -121], [26, -121], [-13, -113], [13, -113]]) {
      g.beginPath(); g.ellipse(dx, dy, 2.6, 4.2, 0.5, 0, Math.PI * 2); g.fill();
    }

    // capelli lunghi dietro il viso
    g.fillStyle = hairCol;
    g.beginPath(); g.ellipse(0, -164, 47, 52, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.stroke();
    if (rank === 'K') {
      g.beginPath(); g.ellipse(0, -144, 26, 21, 0, 0, Math.PI * 2); g.fillStyle = hairCol; g.fill(); g.stroke();
    }

    // viso
    g.beginPath(); g.ellipse(0, -174, 29, 36, 0, 0, Math.PI * 2);
    g.fillStyle = skin;
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.stroke();

    // ciocche laterali
    g.fillStyle = hairCol;
    g.beginPath(); g.ellipse(-30, -166, 11, 26, 0.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(30, -166, 11, 26, -0.2, 0, Math.PI * 2); g.fill();

    // tratti del volto
    g.fillStyle = ink;
    g.strokeStyle = ink;
    for (const sx of [-1, 1]) {
      g.beginPath(); g.ellipse(sx * 11, -180, 3, 4.4, 0, 0, Math.PI * 2); g.fill();
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(sx * 5, -191);
      g.quadraticCurveTo(sx * 12, -195, sx * 19, -191);
      g.stroke();
    }
    g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(0, -179); g.lineTo(-2, -168); g.quadraticCurveTo(0, -165, 3, -167); g.stroke();
    g.beginPath(); g.moveTo(-9, -157); g.quadraticCurveTo(0, -153, 9, -157); g.stroke();
    if (rank === 'K') {
      g.lineWidth = 5;
      g.strokeStyle = hairCol;
      g.beginPath();
      g.moveTo(-17, -163);
      g.quadraticCurveTo(-8, -154, 0, -161);
      g.quadraticCurveTo(8, -154, 17, -163);
      g.stroke();
    }
    if (rank === 'Q') {
      g.fillStyle = '#c0392b';
      g.beginPath(); g.ellipse(0, -157, 7, 3, 0, 0, Math.PI * 2); g.fill();
    }

    // copricapo
    if (rank === 'K' || rank === 'Q') {
      g.save();
      g.translate(0, -204);
      g.fillStyle = gold;
      g.strokeStyle = ink;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-34, 0);
      g.lineTo(-40, -30);
      g.lineTo(-20, -14);
      g.lineTo(0, -40);
      g.lineTo(20, -14);
      g.lineTo(40, -30);
      g.lineTo(34, 0);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#b0182f';
      g.beginPath(); g.moveTo(-28, -4); g.lineTo(-31, -20); g.lineTo(-17, -10); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(28, -4); g.lineTo(31, -20); g.lineTo(17, -10); g.closePath(); g.fill();
      g.fillStyle = goldDark;
      for (const px of [-16, 0, 16]) { g.beginPath(); g.arc(px, -5, 3.4, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#f3e2a0';
      g.strokeStyle = ink;
      g.lineWidth = 2.5;
      for (const [px, py] of [[-40, -33], [0, -43], [40, -33]]) {
        g.beginPath(); g.arc(px, py, 4, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      g.restore();
    } else {
      g.fillStyle = royal;
      g.strokeStyle = ink;
      g.lineWidth = 4;
      g.beginPath(); g.ellipse(0, -200, 34, 13, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath();
      g.moveTo(-30, -202);
      g.quadraticCurveTo(-8, -238, 30, -204);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = gold;
      g.beginPath();
      g.moveTo(26, -208);
      g.quadraticCurveTo(52, -242, 78, -234);
      g.quadraticCurveTo(50, -224, 38, -202);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#b0182f';
      g.beginPath(); g.arc(8, -214, 5, 0, Math.PI * 2); g.fill();
    }

    // stemma del seme sul petto
    g.save();
    g.translate(0, -74);
    roundRect(g, -20, -23, 40, 46, 10);
    g.fillStyle = '#fcf8ee';
    g.fill();
    g.strokeStyle = gold;
    g.lineWidth = 3.5;
    g.stroke();
    g.fillStyle = color;
    g.font = `36px ${SUIT_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(SUIT_GLYPH[card.s], 0, 2);
    g.restore();

    // oggetti in mano
    if (rank === 'Q') {
      g.strokeStyle = '#2e6b2e';
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(44, -24); g.quadraticCurveTo(62, -74, 72, -120); g.stroke();
      g.fillStyle = '#3d8a3d';
      g.beginPath(); g.ellipse(52, -64, 11, 5, -0.6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(64, -92, 11, 5, 0.55, 0, Math.PI * 2); g.fill();
      g.save();
      g.translate(76, -136);
      g.fillStyle = '#c0392b';
      g.strokeStyle = ink;
      g.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.beginPath(); g.ellipse(Math.cos(a) * 14, Math.sin(a) * 14, 10, 7, a, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      g.fillStyle = gold;
      g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
      g.beginPath(); g.arc(42, -24, 10, 0, Math.PI * 2);
      g.fillStyle = skin; g.fill(); g.strokeStyle = ink; g.lineWidth = 4; g.stroke();
    }
    if (rank === 'K') {
      g.beginPath(); g.arc(62, -56, 17, 0, Math.PI * 2);
      g.fillStyle = gold; g.fill(); g.strokeStyle = ink; g.lineWidth = 4; g.stroke();
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(62, -73); g.lineTo(62, -36); g.moveTo(45, -56); g.lineTo(79, -56); g.stroke();
      g.fillStyle = '#b0182f';
      g.beginPath(); g.arc(62, -88, 5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.arc(54, -30, 10, 0, Math.PI * 2);
      g.fillStyle = skin; g.fill(); g.strokeStyle = ink; g.lineWidth = 4; g.stroke();
    }
    if (rank === 'J') {
      g.beginPath(); g.arc(-78, -34, 10, 0, Math.PI * 2);
      g.fillStyle = skin; g.fill(); g.strokeStyle = ink; g.lineWidth = 4; g.stroke();
    }
  };

  // metà alta e metà bassa capovolta attorno al centro della carta
  g.save();
  g.translate(W / 2, H / 2);
  half();
  g.restore();
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(Math.PI);
  half();
  g.restore();

  // linea di mezzeria e cornice del riquadro
  g.beginPath();
  g.moveTo(x0 + 6, H / 2);
  g.lineTo(x0 + pw - 6, H / 2);
  g.strokeStyle = gold;
  g.lineWidth = 3;
  g.stroke();
  roundRect(g, x0, y0, pw, ph, 16);
  g.lineWidth = 7;
  g.strokeStyle = gold;
  g.stroke();
  roundRect(g, x0 + 10, y0 + 10, pw - 20, ph - 20, 11);
  g.lineWidth = 2.5;
  g.strokeStyle = royal;
  g.stroke();
}

/** Jolly da Scala 40: giullare con cappello a tre punte e sonagli. */
function jokerFaceCanvas() {
  const W = 512;
  const H = 720;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const ink = '#191512';
  const gold = '#d9a632';
  const red = '#b0182f';
  const blue = '#1c2c63';
  const skin = '#f1cdaa';

  roundRect(g, 4, 4, W - 8, H - 8, 42);
  const paper = g.createLinearGradient(0, 0, W, H);
  paper.addColorStop(0, '#ffffff');
  paper.addColorStop(0.6, '#fbf9f3');
  paper.addColorStop(1, '#f1ece0');
  g.fillStyle = paper;
  g.fill();
  g.save();
  g.clip();
  paperGrain(g, W, H, 0.025);
  g.restore();
  g.lineWidth = 4;
  g.strokeStyle = '#d8d2c4';
  g.stroke();

  const x0 = 124, y0 = 106, pw = 264, ph = 508;
  roundRect(g, x0, y0, pw, ph, 16);
  g.fillStyle = '#fcf8ee';
  g.fill();
  g.save();
  g.clip();
  // losanghe rosse e blu
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 5; x++) {
      const cx = x0 + 30 + x * 56 + (y % 2) * 28;
      const cy = y0 + 34 + y * 70;
      g.save();
      g.translate(cx, cy);
      g.rotate(Math.PI / 4);
      g.fillStyle = (x + y) % 2 ? 'rgba(176,24,47,0.16)' : 'rgba(28,44,99,0.16)';
      g.fillRect(-22, -22, 44, 44);
      g.restore();
    }
  }
  g.restore();

  // giullare
  const cx = W / 2;
  // colletto a punte
  g.fillStyle = gold;
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI * 2;
    const rr = i % 2 ? 58 : 86;
    const x = cx + Math.cos(a) * rr * 1.55;
    const y = 452 + Math.sin(a) * rr * 0.62;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
  g.stroke();
  // busto a scacchi
  g.save();
  roundRect(g, cx - 78, 452, 156, 132, 26);
  g.fillStyle = red;
  g.fill();
  g.clip();
  for (let i = -4; i < 6; i++) {
    for (let j = 0; j < 4; j++) {
      g.fillStyle = (i + j) % 2 ? blue : gold;
      g.save();
      g.translate(cx - 110 + i * 46 + j * 23 + (j % 2) * 0, 452 + j * 34);
      g.rotate(Math.PI / 4);
      g.fillRect(-20, -20, 40, 40);
      g.restore();
    }
  }
  g.restore();
  roundRect(g, cx - 78, 452, 156, 132, 26);
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.stroke();

  // cappello a tre punte
  const horn = (tipX, tipY, col) => {
    g.fillStyle = col;
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(cx - 44, 316);
    g.quadraticCurveTo(cx - 66, 280, tipX, tipY);
    g.quadraticCurveTo(cx - 8, 250, cx + 2, 292);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = gold;
    g.beginPath();
    g.arc(tipX, tipY, 11, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  };
  horn(cx - 118, 236, blue);
  horn(cx + 118, 236, blue);
  // punta centrale
  g.fillStyle = red;
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - 40, 306);
  g.quadraticCurveTo(cx - 14, 268, cx, 216);
  g.quadraticCurveTo(cx + 14, 268, cx + 40, 306);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = gold;
  g.beginPath();
  g.arc(cx, 208, 13, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // fascia del cappello
  g.fillStyle = gold;
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - 50, 318);
  g.quadraticCurveTo(cx, 296, cx + 50, 318);
  g.lineTo(cx + 46, 336);
  g.quadraticCurveTo(cx, 316, cx - 46, 336);
  g.closePath();
  g.fill();
  g.stroke();

  // viso
  g.fillStyle = skin;
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.beginPath();
  g.ellipse(cx, 366, 48, 52, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = ink;
  for (const sx of [-1, 1]) {
    g.beginPath(); g.ellipse(cx + sx * 18, 356, 5, 7, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = ink; g.lineWidth = 3.5;
    g.beginPath(); g.moveTo(cx + sx * 8, 342); g.quadraticCurveTo(cx + sx * 18, 336, cx + sx * 28, 342); g.stroke();
  }
  g.lineWidth = 3.5;
  g.beginPath(); g.moveTo(cx, 360); g.lineTo(cx - 3, 374); g.quadraticCurveTo(cx + 1, 378, cx + 5, 375); g.stroke();
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(cx - 20, 390); g.quadraticCurveTo(cx, 408, cx + 20, 390); g.stroke();
  g.fillStyle = red;
  g.beginPath(); g.arc(cx - 26, 378, 6, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(cx + 26, 378, 6, 0, Math.PI * 2); g.fill();

  // scritta JOLLY in alto e in basso
  const word = (y, flip) => {
    g.save();
    g.translate(cx, y);
    if (flip) g.rotate(Math.PI);
    g.font = 'bold 56px Georgia, "Times New Roman", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = gold;
    g.strokeStyle = ink;
    g.lineWidth = 6;
    g.lineJoin = 'round';
    g.strokeText('JOLLY', 0, 0);
    g.fillText('JOLLY', 0, 0);
    g.restore();
  };
  word(162, false);
  word(H - 162, true);
  // stelle negli angoli
  g.fillStyle = gold;
  g.strokeStyle = ink;
  g.lineWidth = 4;
  for (const [fx, fy] of [[64, 74], [W - 64, H - 74]]) {
    g.save();
    g.translate(fx, fy);
    if (fy > H / 2) g.rotate(Math.PI);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? 12 : 28;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  roundRect(g, x0, y0, pw, ph, 16);
  g.lineWidth = 7;
  g.strokeStyle = gold;
  g.stroke();
  roundRect(g, x0 + 10, y0 + 10, pw - 20, ph - 20, 11);
  g.lineWidth = 2.5;
  g.strokeStyle = red;
  g.stroke();

  const sheen = g.createLinearGradient(0, 0, W, H);
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.65, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.06)');
  roundRect(g, 4, 4, W - 8, H - 8, 42);
  g.fillStyle = sheen;
  g.fill();
  return c;
}

function standardFaceCanvas(card) {
  if (card.r === 'JK' || card.r === 'JOLLY' || card.r === 'JOKER') return jokerFaceCanvas();
  const W = 512;
  const H = 720;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const isRed = card.s === 'H' || card.s === 'D';
  const color = SUIT_COLOR[card.s] ?? '#141317';
  const glyph = SUIT_GLYPH[card.s] ?? '?';

  // carta bianca con bordo tenue
  roundRect(g, 4, 4, W - 8, H - 8, 42);
  const paper = g.createLinearGradient(0, 0, W, H);
  paper.addColorStop(0, '#ffffff');
  paper.addColorStop(0.6, '#fbf9f3');
  paper.addColorStop(1, '#f1ece0');
  g.fillStyle = paper;
  g.fill();
  g.save();
  g.clip();
  paperGrain(g, W, H, 0.025);
  g.restore();
  g.lineWidth = 4;
  g.strokeStyle = '#d8d2c4';
  g.stroke();

  // indici negli angoli (J = fante, Q = donna, K = re)
  const idx = (flip) => {
    g.save();
    if (flip) { g.translate(W, H); g.rotate(Math.PI); }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.font = card.r === '10'
      ? 'bold 68px "Arial Narrow", Arial, sans-serif'
      : `bold 84px Georgia, "Times New Roman", serif`;
    g.fillText(card.r, 64, 74);
    g.font = `60px ${SUIT_FONT}`;
    g.fillText(glyph, 64, 146);
    g.restore();
  };
  idx(false);
  idx(true);

  if (['J', 'Q', 'K'].includes(card.r)) {
    drawCourtCard(g, W, H, card, isRed, color);
  } else if (card.r === 'A') {
    // asso: grande seme con ghirlanda d'alloro
    const cx = W / 2;
    const cy = H / 2;
    const halo = g.createRadialGradient(cx, cy, 30, cx, cy, 210);
    halo.addColorStop(0, isRed ? 'rgba(196,18,47,0.10)' : 'rgba(20,19,23,0.08)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(cx, cy, 210, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = isRed ? 'rgba(196,18,47,0.35)' : 'rgba(30,30,40,0.3)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, 168, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, 156, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = isRed ? 'rgba(196,18,47,0.3)' : 'rgba(25,25,35,0.26)';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath();
      g.ellipse(cx + Math.cos(a) * 177, cy + Math.sin(a) * 177, 11, 4.5, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `270px ${SUIT_FONT}`;
    g.fillText(glyph, cx, cy + 10);
  } else {
    const n = Number(card.r);
    const pips = PIP_LAYOUT[n] ?? [[0, 0]];
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const size = n >= 9 ? 112 : 124;
    for (const [px, py] of pips) {
      const x = W / 2 + px * 88;
      const y = H / 2 + py * 80;
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.13)';
      g.shadowBlur = 6;
      g.shadowOffsetY = 3;
      g.fillStyle = color;
      g.font = `${size}px ${SUIT_FONT}`;
      g.fillText(glyph, x, y);
      g.restore();
      g.save();
      g.globalAlpha = 0.2;
      g.fillStyle = '#ffffff';
      g.font = `${size - 14}px ${SUIT_FONT}`;
      g.fillText(glyph, x - 3, y - 4);
      g.restore();
    }
  }

  // lucido: fascia diagonale leggerissima
  const sheen = g.createLinearGradient(0, 0, W, H);
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.65, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.06)');
  roundRect(g, 4, 4, W - 8, H - 8, 42);
  g.fillStyle = sheen;
  g.fill();
  return c;
}

/* ── carte siciliane (512×720) ───────────────────────────────────────────── */

const SIC_NAME = { D: 'DENARI', C: 'COPPE', S: 'SPADE', B: 'BASTONI' };
const SIC_COLOR = { D: '#a9780a', C: '#8a3b1c', S: '#33415c', B: '#3f6b2a' };
const SIC_RANK = { F: 'FANTE', C: 'CAVALLO', R: 'RE' };

/** Icone dei semi siciliani, disegnate con forme piene e riflessi. */
export function drawSicilianSuit(g, suit, cx, cy, s) {
  const color = SIC_COLOR[suit] ?? '#8a3b1c';
  g.save();
  g.translate(cx, cy);
  g.lineJoin = 'round';
  g.lineCap = 'round';

  if (suit === 'D') {
    // denaro: moneta d'oro
    const grad = g.createRadialGradient(-s * 0.28, -s * 0.3, s * 0.08, 0, 0, s);
    grad.addColorStop(0, '#fff0a8');
    grad.addColorStop(0.45, '#e8b72c');
    grad.addColorStop(1, '#9a6c08');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, s * 0.86, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = s * 0.085;
    g.strokeStyle = '#7a5406';
    g.stroke();
    g.beginPath();
    g.arc(0, 0, s * 0.66, 0, Math.PI * 2);
    g.lineWidth = s * 0.045;
    g.strokeStyle = 'rgba(255,240,190,0.75)';
    g.stroke();
    g.fillStyle = '#7a5406';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? s * 0.17 : s * 0.42;
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.fillStyle = '#8a5a08';
    g.beginPath();
    g.arc(0, 0, s * 0.09, 0, Math.PI * 2);
    g.fill();
  } else if (suit === 'C') {
    // coppa
    const grad = g.createLinearGradient(-s * 0.6, -s * 0.5, s * 0.6, s * 0.5);
    grad.addColorStop(0, '#c76a3a');
    grad.addColorStop(0.5, color);
    grad.addColorStop(1, '#5c2410');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-s * 0.64, -s * 0.56);
    g.quadraticCurveTo(-s * 0.6, -s * 0.62, -s * 0.52, -s * 0.56);
    g.lineTo(s * 0.52, -s * 0.56);
    g.quadraticCurveTo(s * 0.6, -s * 0.62, s * 0.64, -s * 0.56);
    g.quadraticCurveTo(s * 0.58, s * 0.16, 0, s * 0.32);
    g.quadraticCurveTo(-s * 0.58, s * 0.16, -s * 0.64, -s * 0.56);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255,225,190,0.45)';
    g.beginPath();
    g.ellipse(-s * 0.12, -s * 0.18, s * 0.16, s * 0.3, 0.25, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = s * 0.12;
    g.beginPath();
    g.moveTo(0, s * 0.32);
    g.lineTo(0, s * 0.68);
    g.stroke();
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(0, s * 0.74, s * 0.42, s * 0.13, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,225,190,0.25)';
    g.beginPath();
    g.ellipse(-s * 0.1, s * 0.72, s * 0.22, s * 0.05, 0, 0, Math.PI * 2);
    g.fill();
  } else if (suit === 'S') {
    // spada
    const bladeGrad = g.createLinearGradient(-s * 0.2, 0, s * 0.2, 0);
    bladeGrad.addColorStop(0, '#ffffff');
    bladeGrad.addColorStop(0.45, '#c8d0dd');
    bladeGrad.addColorStop(1, '#7d8a9e');
    g.fillStyle = bladeGrad;
    g.strokeStyle = '#33415c';
    g.lineWidth = s * 0.07;
    g.beginPath();
    g.moveTo(0, -s * 0.96);
    g.lineTo(s * 0.22, -s * 0.42);
    g.lineTo(s * 0.16, s * 0.3);
    g.lineTo(-s * 0.16, s * 0.3);
    g.lineTo(-s * 0.22, -s * 0.42);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(0, -s * 0.74);
    g.lineTo(0, s * 0.22);
    g.lineWidth = s * 0.035;
    g.strokeStyle = 'rgba(51,65,92,0.65)';
    g.stroke();
    g.fillStyle = color;
    g.strokeStyle = color;
    roundRect(g, -s * 0.55, s * 0.3, s * 1.1, s * 0.16, s * 0.07);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(g, -s * 0.5, s * 0.32, s * 1.0, s * 0.045, s * 0.02);
    g.fill();
    g.fillStyle = color;
    roundRect(g, -s * 0.1, s * 0.46, s * 0.2, s * 0.38, s * 0.05);
    g.fill();
    for (const gy of [0.56, 0.68, 0.8]) {
      g.strokeStyle = 'rgba(255,255,255,0.25)';
      g.lineWidth = s * 0.025;
      g.beginPath();
      g.moveTo(-s * 0.09, s * gy);
      g.lineTo(s * 0.09, s * gy + s * 0.04);
      g.stroke();
    }
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, s * 0.92, s * 0.13, 0, Math.PI * 2);
    g.fill();
  } else {
    // bastone (mazza): randello di legno con nodi, gemma e foglie
    const grad = g.createLinearGradient(-s * 0.3, -s * 0.8, s * 0.3, s * 0.8);
    grad.addColorStop(0, '#8fbe63');
    grad.addColorStop(0.45, '#568c35');
    grad.addColorStop(1, '#2f521b');
    g.save();
    g.rotate(-0.16);
    g.fillStyle = grad;
    g.strokeStyle = '#25421a';
    g.lineWidth = s * 0.07;
    g.beginPath();
    g.moveTo(-s * 0.13, -s * 0.9);
    g.quadraticCurveTo(-s * 0.21, -s * 0.55, -s * 0.13, -s * 0.2);
    g.quadraticCurveTo(-s * 0.21, s * 0.25, -s * 0.15, s * 0.62);
    g.quadraticCurveTo(-s * 0.12, s * 0.92, 0, s * 0.98);
    g.quadraticCurveTo(s * 0.12, s * 0.92, s * 0.15, s * 0.62);
    g.quadraticCurveTo(s * 0.21, s * 0.25, s * 0.13, s * 0.2);
    g.quadraticCurveTo(s * 0.21, -s * 0.55, s * 0.13, -s * 0.9);
    g.quadraticCurveTo(0, -s * 1.0, -s * 0.13, -s * 0.9);
    g.closePath();
    g.fill();
    g.stroke();
    // nodi del legno
    g.fillStyle = 'rgba(30,56,18,0.55)';
    for (const [ny, nr] of [[-0.52, 0.095], [-0.08, 0.075], [0.38, 0.1], [0.7, 0.08]]) {
      g.beginPath();
      g.ellipse(0, s * ny, s * nr, s * nr * 0.55, 0.3, 0, Math.PI * 2);
      g.fill();
    }
    // venatura chiara
    g.strokeStyle = 'rgba(220,245,190,0.5)';
    g.lineWidth = s * 0.035;
    g.beginPath();
    g.moveTo(-s * 0.05, -s * 0.8);
    g.quadraticCurveTo(-s * 0.03, 0, -s * 0.05, s * 0.82);
    g.stroke();
    // gemma in cima e due foglie
    g.fillStyle = grad;
    g.strokeStyle = '#25421a';
    g.lineWidth = s * 0.06;
    g.beginPath();
    g.ellipse(s * 0.17, -s * 0.82, s * 0.21, s * 0.09, -0.7, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(-s * 0.15, -s * 0.72, s * 0.18, s * 0.085, 0.8, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }
  g.restore();
}

/* ── carte siciliane ufficiali (512×720) ─────────────────────────────────── */

const SIC_ROBE = { D: '#c9961a', C: '#a84420', S: '#3d5c92', B: '#4b7d31' };
const SIC_ROBE_DARK = { D: '#8a6208', C: '#7a2c12', S: '#283f68', B: '#2f5520' };

const SIC_PIPS = {
  2: [[256, 235, 122], [256, 495, 122]],
  3: [[256, 190, 104], [256, 366, 104], [256, 542, 104]],
  4: [[166, 240, 100], [346, 240, 100], [166, 492, 100], [346, 492, 100]],
  5: [[160, 214, 92], [352, 214, 92], [256, 366, 92], [160, 518, 92], [352, 518, 92]],
  6: [[158, 206, 92], [354, 206, 92], [158, 366, 92], [354, 366, 92], [158, 526, 92], [354, 526, 92]],
  7: [[158, 196, 88], [354, 196, 88], [256, 282, 84], [158, 366, 88], [354, 366, 88], [158, 536, 88], [354, 536, 88]],
};

function sicStar(g, x, y, r, color) {
  g.save();
  g.translate(x, y);
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const rr = i % 2 ? r * 0.42 : r;
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  g.restore();
}

/** Viso tondo con tratti semplici, come nelle carte siciliane. */
function sicFace(g, cx, cy, s = 1) {
  g.save();
  g.fillStyle = '#f0c9a0';
  g.strokeStyle = '#3a1c0c';
  g.lineWidth = 4 * s;
  g.beginPath();
  g.ellipse(cx, cy, 32 * s, 38 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#2e1808';
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.ellipse(cx + sx * 12 * s, cy - 4 * s, 3.4 * s, 5 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#2e1808';
    g.lineWidth = 2.6 * s;
    g.beginPath();
    g.moveTo(cx + sx * 6 * s, cy - 14 * s);
    g.quadraticCurveTo(cx + sx * 13 * s, cy - 18 * s, cx + sx * 20 * s, cy - 14 * s);
    g.stroke();
  }
  g.lineWidth = 2.6 * s;
  g.strokeStyle = '#2e1808';
  g.beginPath();
  g.moveTo(cx, cy - 2 * s);
  g.lineTo(cx - 2 * s, cy + 9 * s);
  g.quadraticCurveTo(cx + 1 * s, cy + 11 * s, cx + 4 * s, cy + 9 * s);
  g.stroke();
  g.beginPath();
  g.moveTo(cx - 11 * s, cy + 19 * s);
  g.quadraticCurveTo(cx, cy + 25 * s, cx + 11 * s, cy + 19 * s);
  g.stroke();
  g.restore();
}

/** Donna (la figura più bassa del mazzo siciliano, al posto del fante). */
function sicDonna(g, W, robe, robeDark, color, suit) {
  const cx = W / 2;
  const ink = '#3a1c0c';
  // gonna ampia
  g.fillStyle = robe;
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - 44, 322);
  g.quadraticCurveTo(cx - 70, 470, cx - 120, 630);
  g.quadraticCurveTo(cx - 60, 652, cx, 644);
  g.quadraticCurveTo(cx + 60, 652, cx + 120, 630);
  g.quadraticCurveTo(cx + 70, 470, cx + 44, 322);
  g.closePath();
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = robeDark;
  g.lineWidth = 6;
  for (const dx of [-66, -22, 22, 66]) {
    g.beginPath();
    g.moveTo(cx + dx * 0.45, 330);
    g.quadraticCurveTo(cx + dx * 0.9, 470, cx + dx * 1.35, 640);
    g.stroke();
  }
  g.fillStyle = 'rgba(217,165,32,0.85)';
  g.fillRect(cx - 130, 616, 260, 14);
  g.restore();
  g.stroke();

  // busto e maniche
  g.fillStyle = robe;
  g.beginPath();
  g.moveTo(cx - 46, 332);
  g.quadraticCurveTo(cx - 52, 292, cx - 30, 278);
  g.lineTo(cx + 30, 278);
  g.quadraticCurveTo(cx + 52, 292, cx + 46, 332);
  g.closePath();
  g.fill();
  g.stroke();
  // cintura dorata
  g.fillStyle = '#d9a520';
  g.fillRect(cx - 46, 318, 92, 18);
  g.strokeRect(cx - 46, 318, 92, 18);
  // manica sinistra lungo il fianco
  g.fillStyle = robe;
  g.beginPath();
  g.ellipse(cx - 52, 306, 24, 26, 0.2, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(cx - 66, 326);
  g.quadraticCurveTo(cx - 84, 400, cx - 72, 466);
  g.lineWidth = 26;
  g.strokeStyle = ink;
  g.stroke();
  g.lineWidth = 18;
  g.strokeStyle = robe;
  g.stroke();
  // mano sinistra
  g.beginPath();
  g.arc(cx - 71, 480, 13, 0, Math.PI * 2);
  g.fillStyle = '#f0c9a0';
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.stroke();

  // manica destra piegata che regge l'oggetto
  g.lineWidth = 26;
  g.strokeStyle = ink;
  g.beginPath();
  g.moveTo(cx + 52, 306);
  g.quadraticCurveTo(cx + 92, 344, cx + 76, 396);
  g.stroke();
  g.lineWidth = 18;
  g.strokeStyle = robe;
  g.stroke();
  g.beginPath();
  g.arc(cx + 52, 306, 20, 0, Math.PI * 2);
  g.fillStyle = robe;
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.stroke();

  // collana e scollo
  g.fillStyle = '#fbf3dc';
  g.beginPath();
  g.moveTo(cx - 26, 278);
  g.lineTo(cx + 26, 278);
  g.lineTo(cx + 14, 296);
  g.lineTo(cx - 14, 296);
  g.closePath();
  g.fill();
  g.stroke();

  // capelli lunghi
  g.fillStyle = '#5a3418';
  g.beginPath();
  g.ellipse(cx, 206, 56, 54, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(cx - 52, 218);
  g.quadraticCurveTo(cx - 78, 290, cx - 46, 322);
  g.lineTo(cx - 28, 290);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(cx + 52, 218);
  g.quadraticCurveTo(cx + 78, 290, cx + 46, 322);
  g.lineTo(cx + 28, 290);
  g.closePath();
  g.fill();
  g.stroke();

  // viso
  sicFace(g, cx, 222, 1.05);
  // frangia e treccia
  g.fillStyle = '#5a3418';
  g.beginPath();
  g.ellipse(cx, 184, 36, 16, 0, Math.PI, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(cx + 54, 236, 12, 22, -0.25, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // rossetto
  g.fillStyle = '#b03028';
  g.beginPath();
  g.ellipse(cx, 245, 10, 4, 0, 0, Math.PI * 2);
  g.fill();

  // oggetto nella mano destra, diverso per seme
  g.save();
  g.translate(cx + 80, 408);
  if (suit === 'D') {
    drawSicilianSuit(g, 'D', 0, -8, 34);
  } else if (suit === 'C') {
    drawSicilianSuit(g, 'C', 0, -8, 34);
  } else if (suit === 'S') {
    drawSicilianSuit(g, 'S', 0, -8, 34);
  } else {
    drawSicilianSuit(g, 'B', 0, -8, 34);
  }
  g.restore();
  g.beginPath();
  g.arc(cx + 78, 418, 13, 0, Math.PI * 2);
  g.fillStyle = '#f0c9a0';
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.stroke();
}

/** Cavallo: cavaliere sul cavallo grigio. */
function sicCavallo(g, W, robe, robeDark) {
  const cx = W / 2;
  const ink = '#3a1c0c';
  const grey = '#b9bcc4';
  const greyDark = '#7e838f';

  // cavallo: corpo
  g.fillStyle = grey;
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.beginPath();
  g.ellipse(cx + 10, 468, 104, 66, -0.05, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // collo e testa
  g.beginPath();
  g.moveTo(cx - 52, 430);
  g.quadraticCurveTo(cx - 96, 372, cx - 118, 318);
  g.lineTo(cx - 78, 306);
  g.quadraticCurveTo(cx - 42, 356, cx - 12, 414);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(cx - 126, 326);
  g.lineTo(cx - 158, 372);
  g.quadraticCurveTo(cx - 154, 392, cx - 134, 388);
  g.lineTo(cx - 112, 360);
  g.closePath();
  g.fill();
  g.stroke();
  // orecchie
  g.beginPath();
  g.moveTo(cx - 112, 306);
  g.lineTo(cx - 122, 278);
  g.lineTo(cx - 98, 296);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(cx - 92, 300);
  g.lineTo(cx - 90, 270);
  g.lineTo(cx - 74, 296);
  g.closePath();
  g.fill();
  g.stroke();
  // occhio e narice
  g.fillStyle = ink;
  g.beginPath();
  g.arc(cx - 116, 330, 5, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(cx - 148, 376, 3, 0, Math.PI * 2);
  g.fill();
  // criniera
  g.fillStyle = greyDark;
  g.beginPath();
  g.moveTo(cx - 82, 300);
  g.quadraticCurveTo(cx - 108, 330, cx - 112, 360);
  g.quadraticCurveTo(cx - 90, 336, cx - 70, 306);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(cx - 58, 344);
  g.quadraticCurveTo(cx - 42, 400, cx - 22, 428);
  g.quadraticCurveTo(cx - 48, 412, cx - 64, 360);
  g.closePath();
  g.fill();
  g.stroke();
  // coda
  g.fillStyle = greyDark;
  g.beginPath();
  g.moveTo(cx + 104, 424);
  g.quadraticCurveTo(cx + 152, 430, cx + 160, 512);
  g.quadraticCurveTo(cx + 146, 560, cx + 126, 574);
  g.quadraticCurveTo(cx + 138, 520, cx + 126, 478);
  g.quadraticCurveTo(cx + 116, 452, cx + 98, 444);
  g.closePath();
  g.fill();
  g.stroke();
  // zampe
  const leg = (x1, y1, x2, y2, x3, y3) => {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.lineTo(x3, y3);
    g.lineWidth = 22;
    g.strokeStyle = ink;
    g.stroke();
    g.lineWidth = 13;
    g.strokeStyle = grey;
    g.stroke();
  };
  leg(cx - 44, 508, cx - 66, 556, cx - 64, 606);
  leg(cx - 16, 518, cx - 6, 566, cx - 2, 612);
  leg(cx + 62, 512, cx + 88, 562, cx + 76, 612);
  leg(cx + 94, 498, cx + 122, 548, cx + 128, 600);
  g.fillStyle = '#3a2a1a';
  for (const [hx, hy] of [[cx - 64, 612], [cx - 2, 618], [cx + 76, 618], [cx + 128, 606]]) {
    roundRect(g, hx - 12, hy - 6, 24, 12, 5);
    g.fill();
  }

  // gualdrappa con il colore del seme
  g.fillStyle = robe;
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - 34, 418);
  g.quadraticCurveTo(cx + 20, 430, cx + 72, 420);
  g.lineTo(cx + 82, 500);
  g.quadraticCurveTo(cx + 26, 516, cx - 26, 500);
  g.closePath();
  g.fill();
  g.stroke();
  g.strokeStyle = '#d9a520';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - 22, 492);
  g.quadraticCurveTo(cx + 26, 506, cx + 76, 492);
  g.stroke();

  // cavaliere: busto
  g.fillStyle = robe;
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx + 2, 430);
  g.quadraticCurveTo(cx - 8, 350, cx + 2, 316);
  g.lineTo(cx + 54, 314);
  g.quadraticCurveTo(cx + 66, 370, cx + 66, 442);
  g.closePath();
  g.fill();
  g.stroke();
  // corazza e cintura
  g.fillStyle = robeDark;
  g.beginPath();
  g.moveTo(cx + 8, 372);
  g.lineTo(cx + 62, 370);
  g.lineTo(cx + 64, 398);
  g.lineTo(cx + 6, 398);
  g.closePath();
  g.fill();
  // braccio sinistro alle redini
  g.lineWidth = 22;
  g.strokeStyle = ink;
  g.beginPath();
  g.moveTo(cx + 20, 330);
  g.quadraticCurveTo(cx - 40, 356, cx - 70, 336);
  g.stroke();
  g.lineWidth = 14;
  g.strokeStyle = robe;
  g.stroke();
  // briglie
  g.strokeStyle = '#5a3418';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - 70, 336);
  g.quadraticCurveTo(cx - 90, 330, cx - 104, 344);
  g.stroke();
  g.beginPath();
  g.arc(cx - 72, 334, 11, 0, Math.PI * 2);
  g.fillStyle = '#f0c9a0';
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.stroke();
  // braccio destro con la spada alzata
  g.lineWidth = 22;
  g.strokeStyle = ink;
  g.beginPath();
  g.moveTo(cx + 48, 330);
  g.quadraticCurveTo(cx + 96, 316, cx + 102, 276);
  g.stroke();
  g.lineWidth = 14;
  g.strokeStyle = robe;
  g.stroke();
  // spada
  g.beginPath();
  g.moveTo(cx + 96, 280);
  g.lineTo(cx + 138, 190);
  g.lineTo(cx + 110, 182);
  g.lineTo(cx + 84, 274);
  g.closePath();
  g.fillStyle = '#dfe3ea';
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.stroke();
  g.beginPath();
  g.moveTo(cx + 78, 290);
  g.lineTo(cx + 112, 302);
  g.strokeStyle = '#d9a520';
  g.lineWidth = 9;
  g.stroke();
  // mano
  g.beginPath();
  g.arc(cx + 102, 286, 12, 0, Math.PI * 2);
  g.fillStyle = '#f0c9a0';
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.stroke();

  // testa e cappello piumato
  // capelli dietro
  g.fillStyle = '#5a3418';
  g.beginPath();
  g.ellipse(cx + 28, 278, 38, 38, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.stroke();
  sicFace(g, cx + 28, 286, 0.92);
  // cappello
  g.fillStyle = robeDark;
  g.beginPath();
  g.ellipse(cx + 28, 258, 40, 12, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(cx - 8, 256);
  g.quadraticCurveTo(cx + 20, 220, cx + 62, 254);
  g.closePath();
  g.fill();
  g.stroke();
  // piuma
  g.fillStyle = '#b03028';
  g.beginPath();
  g.moveTo(cx + 54, 248);
  g.quadraticCurveTo(cx + 96, 214, cx + 122, 232);
  g.quadraticCurveTo(cx + 92, 240, cx + 72, 260);
  g.closePath();
  g.fill();
  g.stroke();
  // gamba e stivale
  g.lineWidth = 26;
  g.strokeStyle = ink;
  g.beginPath();
  g.moveTo(cx + 46, 436);
  g.quadraticCurveTo(cx + 76, 470, cx + 62, 508);
  g.stroke();
  g.lineWidth = 18;
  g.strokeStyle = robe;
  g.stroke();
  g.fillStyle = '#3a2a1a';
  roundRect(g, cx + 48, 500, 34, 22, 8);
  g.fill();
}

/** Re: figura intera con corona, manto e insegne. */
function sicRe(g, W, robe, robeDark, color, suit) {
  const cx = W / 2;
  const ink = '#3a1c0c';
  const gold = '#d9a520';
  const matta = suit === 'D';

  // raggi d'oro dietro il Re di Denari (la matta del sette e mezzo)
  if (matta) {
    g.save();
    g.translate(cx, 240);
    g.fillStyle = 'rgba(217,165,32,0.8)';
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      g.beginPath();
      g.moveTo(Math.cos(a - 0.07) * 76, Math.sin(a - 0.07) * 76);
      g.lineTo(Math.cos(a) * 124, Math.sin(a) * 124);
      g.lineTo(Math.cos(a + 0.07) * 76, Math.sin(a + 0.07) * 76);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  // manto ampio
  g.fillStyle = robe;
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - 58, 300);
  g.quadraticCurveTo(cx - 92, 450, cx - 128, 628);
  g.quadraticCurveTo(cx - 64, 650, cx, 644);
  g.quadraticCurveTo(cx + 64, 650, cx + 128, 628);
  g.quadraticCurveTo(cx + 92, 450, cx + 58, 300);
  g.closePath();
  g.fill();
  g.save();
  g.clip();
  // pieghe del manto
  g.strokeStyle = robeDark;
  g.lineWidth = 6;
  for (const dx of [-72, -28, 28, 72]) {
    g.beginPath();
    g.moveTo(cx + dx * 0.4, 310);
    g.quadraticCurveTo(cx + dx * 0.95, 470, cx + dx * 1.45, 640);
    g.stroke();
  }
  // stolone centrale dorato
  g.fillStyle = gold;
  g.fillRect(cx - 17, 300, 34, 344);
  g.strokeStyle = '#7a5406';
  g.lineWidth = 3;
  g.strokeRect(cx - 17, 300, 34, 344);
  g.fillStyle = '#7a5406';
  for (let y = 330; y < 630; y += 46) {
    g.beginPath();
    g.moveTo(cx, y);
    g.lineTo(cx + 9, y + 13);
    g.lineTo(cx, y + 26);
    g.lineTo(cx - 9, y + 13);
    g.closePath();
    g.fill();
  }
  // orlo dorato in basso
  g.fillStyle = 'rgba(217,165,32,0.9)';
  g.fillRect(cx - 140, 618, 280, 14);
  g.restore();
  g.stroke();

  // busto
  g.fillStyle = robe;
  g.beginPath();
  g.moveTo(cx - 58, 312);
  g.quadraticCurveTo(cx - 66, 274, cx - 36, 258);
  g.lineTo(cx + 36, 258);
  g.quadraticCurveTo(cx + 66, 274, cx + 58, 312);
  g.closePath();
  g.fill();
  g.stroke();
  // cintura
  g.fillStyle = '#d9a520';
  g.fillRect(cx - 58, 300, 116, 20);
  g.strokeRect(cx - 58, 300, 116, 20);
  g.fillStyle = '#7a5406';
  g.beginPath();
  g.arc(cx, 310, 9, 0, Math.PI * 2);
  g.fill();

  // braccio sinistro con scettro
  g.lineWidth = 26;
  g.strokeStyle = ink;
  g.beginPath();
  g.moveTo(cx - 56, 294);
  g.quadraticCurveTo(cx - 96, 350, cx - 82, 430);
  g.stroke();
  g.lineWidth = 18;
  g.strokeStyle = robe;
  g.stroke();
  g.beginPath();
  g.arc(cx - 56, 292, 21, 0, Math.PI * 2);
  g.fillStyle = robe;
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.stroke();
  // scettro dorato
  g.strokeStyle = ink;
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(cx - 82, 470);
  g.lineTo(cx - 82, 286);
  g.stroke();
  g.strokeStyle = '#c8961e';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(cx - 82, 470);
  g.lineTo(cx - 82, 286);
  g.stroke();
  g.fillStyle = gold;
  g.beginPath();
  g.arc(cx - 82, 274, 16, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.stroke();
  g.beginPath();
  g.arc(cx - 82, 254, 7, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // braccio destro con globo (o moneta d'oro per la matta)
  g.lineWidth = 26;
  g.strokeStyle = ink;
  g.beginPath();
  g.moveTo(cx + 56, 294);
  g.quadraticCurveTo(cx + 98, 344, cx + 98, 410);
  g.stroke();
  g.lineWidth = 18;
  g.strokeStyle = robe;
  g.stroke();
  g.beginPath();
  g.arc(cx + 56, 292, 21, 0, Math.PI * 2);
  g.fillStyle = robe;
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.stroke();
  if (matta) {
    drawSicilianSuit(g, 'D', cx + 100, 388, 40);
  } else {
    g.beginPath();
    g.arc(cx + 100, 404, 24, 0, Math.PI * 2);
    g.fillStyle = gold;
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.stroke();
    g.lineWidth = 3.5;
    g.strokeStyle = ink;
    g.beginPath();
    g.moveTo(cx + 100, 380);
    g.lineTo(cx + 100, 428);
    g.moveTo(cx + 76, 404);
    g.lineTo(cx + 124, 404);
    g.stroke();
  }
  // mani
  for (const [hx, hy] of [[cx - 82, 440], [cx + 100, 424]]) {
    g.beginPath();
    g.arc(hx, hy, 13, 0, Math.PI * 2);
    g.fillStyle = '#f0c9a0';
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.stroke();
  }

  // mantellina d'ermellino sulle spalle
  g.fillStyle = '#fbf3dc';
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - 62, 270);
  g.quadraticCurveTo(cx - 30, 296, cx, 296);
  g.quadraticCurveTo(cx + 30, 296, cx + 62, 270);
  g.lineTo(cx + 52, 252);
  g.lineTo(cx - 52, 252);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = ink;
  for (const [dx, dy] of [[-36, 268], [-12, 278], [12, 278], [36, 268]]) {
    g.beginPath();
    g.ellipse(cx + dx, dy, 3.4, 5.6, 0.5, 0, Math.PI * 2);
    g.fill();
  }

  // capelli lunghi e barba
  g.fillStyle = '#6b4a2a';
  g.beginPath();
  g.ellipse(cx, 206, 56, 56, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(cx, 250, 34, 34, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(cx - 50, 218);
  g.quadraticCurveTo(cx - 84, 286, cx - 54, 320);
  g.lineTo(cx - 32, 286);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(cx + 50, 218);
  g.quadraticCurveTo(cx + 84, 286, cx + 54, 320);
  g.lineTo(cx + 32, 286);
  g.closePath();
  g.fill();
  g.stroke();

  // viso
  sicFace(g, cx, 220, 1.1);
  // baffi e barba
  g.strokeStyle = '#6b4a2a';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(cx - 26, 248);
  g.quadraticCurveTo(cx - 10, 238, cx, 248);
  g.quadraticCurveTo(cx + 10, 238, cx + 26, 248);
  g.stroke();
  g.fillStyle = '#6b4a2a';
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(cx - 28, 256);
  g.quadraticCurveTo(cx - 22, 300, cx, 308);
  g.quadraticCurveTo(cx + 22, 300, cx + 28, 256);
  g.quadraticCurveTo(cx + 12, 268, cx, 262);
  g.quadraticCurveTo(cx - 12, 268, cx - 28, 256);
  g.closePath();
  g.fill();
  g.stroke();

  // corona
  g.fillStyle = gold;
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(cx - 52, 178);
  g.lineTo(cx - 62, 128);
  g.lineTo(cx - 32, 150);
  g.lineTo(cx, 112);
  g.lineTo(cx + 32, 150);
  g.lineTo(cx + 62, 128);
  g.lineTo(cx + 52, 178);
  g.closePath();
  g.fill();
  g.stroke();
  // berretto rosso e gemme
  g.fillStyle = '#a8242c';
  g.beginPath();
  g.moveTo(cx - 40, 176);
  g.lineTo(cx - 52, 134);
  g.lineTo(cx - 28, 152);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(cx + 40, 176);
  g.lineTo(cx + 52, 134);
  g.lineTo(cx + 28, 152);
  g.closePath();
  g.fill();
  g.fillStyle = '#7a5406';
  for (const px of [-30, 0, 30]) {
    g.beginPath();
    g.arc(cx + px, 168, 5, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#f3e2a0';
  g.strokeStyle = ink;
  g.lineWidth = 3;
  for (const [px, py] of [[cx - 62, 124], [cx, 108], [cx + 62, 124]]) {
    g.beginPath();
    g.arc(px, py, 7, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
}

function sicilianFaceCanvas(card) {
  const W = 512;
  const H = 720;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const color = SIC_COLOR[card.s] ?? '#8a3b1c';
  const robe = SIC_ROBE[card.s] ?? '#a84420';
  const robeDark = SIC_ROBE_DARK[card.s] ?? '#7a2c12';

  // carta in pergamena
  roundRect(g, 4, 4, W - 8, H - 8, 38);
  const paper = g.createLinearGradient(0, 0, 0, H);
  paper.addColorStop(0, '#fbf3dc');
  paper.addColorStop(0.5, '#f3e6c4');
  paper.addColorStop(1, '#e7d3a8');
  g.fillStyle = paper;
  g.fill();
  g.save();
  g.clip();
  paperGrain(g, W, H, 0.05);
  const edge = g.createRadialGradient(W / 2, H / 2, 230, W / 2, H / 2, 520);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(110,60,20,0.26)');
  g.fillStyle = edge;
  g.fillRect(0, 0, W, H);
  g.restore();
  g.lineWidth = 9;
  g.strokeStyle = '#5a2a12';
  g.stroke();
  roundRect(g, 26, 26, W - 52, H - 52, 24);
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(138,74,28,0.7)';
  g.stroke();

  const isFig = Boolean(SIC_RANK[card.r]);
  if (!isFig) {
    const n = Number(card.r);
    if (n === 1) {
      // asso: grande seme al centro (il sole per i Denari)
      if (card.s === 'D') {
        g.save();
        g.translate(W / 2, 372);
        g.fillStyle = 'rgba(217,165,32,0.85)';
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const long = i % 2 ? 168 : 198;
          g.beginPath();
          g.moveTo(Math.cos(a - 0.06) * 96, Math.sin(a - 0.06) * 96);
          g.lineTo(Math.cos(a) * long, Math.sin(a) * long);
          g.lineTo(Math.cos(a + 0.06) * 96, Math.sin(a + 0.06) * 96);
          g.closePath();
          g.fill();
        }
        g.restore();
      }
      drawSicilianSuit(g, card.s, W / 2, 372, card.s === 'D' ? 104 : card.s === 'S' ? 152 : 140);
      sicStar(g, 130, 206, 16, '#b8860b');
      sicStar(g, W - 130, 206, 16, '#b8860b');
      sicStar(g, 130, 536, 12, '#b8860b');
      sicStar(g, W - 130, 536, 12, '#b8860b');
    } else {
      for (const [x, y, s] of SIC_PIPS[n] ?? [[256, 366, 110]]) drawSicilianSuit(g, card.s, x, y, s);
      // piccole stelle negli spazi vuoti, come i mazzi tradizionali
      sicStar(g, 88, 132, 10, 'rgba(138,74,28,0.45)');
      sicStar(g, W - 88, 132, 10, 'rgba(138,74,28,0.45)');
      sicStar(g, 88, 592, 10, 'rgba(138,74,28,0.45)');
      sicStar(g, W - 88, 592, 10, 'rgba(138,74,28,0.45)');
    }
  } else {
    // figure intere; segno del seme in alto a sinistra e in basso a destra
    drawSicilianSuit(g, card.s, 88, 98, 40);
    g.save();
    g.translate(W - 88, H - 98);
    g.rotate(Math.PI);
    drawSicilianSuit(g, card.s, 0, 0, 40);
    g.restore();
    if (card.r === 'F') sicDonna(g, W, robe, robeDark, color, card.s);
    else if (card.r === 'C') sicCavallo(g, W, robe, robeDark);
    else sicRe(g, W, robe, robeDark, color, card.s);
  }

  // lucido
  const sheen = g.createLinearGradient(0, 0, W, H);
  sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
  sheen.addColorStop(0.4, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.05)');
  roundRect(g, 4, 4, W - 8, H - 8, 42);
  g.fillStyle = sheen;
  g.fill();
  return c;
}

/* ── dorso (512×720) ─────────────────────────────────────────────────────── */

function cardBackCanvas(sicilian) {
  const W = 512;
  const H = 720;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  roundRect(g, 4, 4, W - 8, H - 8, 42);
  g.fillStyle = '#f7f3e8';
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = '#d6cebc';
  g.stroke();

  roundRect(g, 26, 26, W - 52, H - 52, 28);
  g.save();
  g.clip();
  if (sicilian) {
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#8e1f18');
    bg.addColorStop(0.5, '#6f1511');
    bg.addColorStop(1, '#4c0d0b');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(232,194,90,0.4)';
    g.lineWidth = 3;
    for (let i = -H; i < W + H; i += 52) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + H, H);
      g.moveTo(i + H, 0);
      g.lineTo(i, H);
      g.stroke();
    }
    // sole siciliano
    g.save();
    g.translate(W / 2, H / 2);
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = 24;
    g.shadowOffsetY = 8;
    g.fillStyle = '#e8c25a';
    g.beginPath();
    g.arc(0, 0, 132, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.save();
    g.translate(W / 2, H / 2);
    g.fillStyle = '#7a1a16';
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const rr = i % 2 ? 58 : 116;
      const a = (i / 16) * Math.PI * 2;
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.fillStyle = '#e8c25a';
    g.beginPath();
    g.arc(0, 0, 30, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#7a1a16';
    g.beginPath();
    g.arc(0, 0, 13, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // tondi d'angolo
    g.strokeStyle = 'rgba(232,194,90,0.65)';
    g.lineWidth = 4;
    for (const [dx, dy] of [[66, 66], [W - 66, 66], [66, H - 66], [W - 66, H - 66]]) {
      g.beginPath();
      g.arc(dx, dy, 24, 0, Math.PI * 2);
      g.stroke();
    }
  } else {
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#1e3a8a');
    bg.addColorStop(0.5, '#162c6e');
    bg.addColorStop(1, '#0d1c48');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    // reticolo di rombi con puntini
    g.strokeStyle = 'rgba(159,180,232,0.32)';
    g.lineWidth = 2.5;
    for (let y = -10; y < H + 30; y += 46) {
      for (let x = -10; x < W + 30; x += 46) {
        const ox = (Math.floor(y / 46) % 2) * 23;
        g.beginPath();
        g.moveTo(x + ox, y);
        g.lineTo(x + 23 + ox, y + 23);
        g.lineTo(x + ox, y + 46);
        g.lineTo(x - 23 + ox, y + 23);
        g.closePath();
        g.stroke();
      }
    }
    g.fillStyle = 'rgba(232,196,104,0.75)';
    for (let y = 13; y < H; y += 46) {
      for (let x = 13; x < W; x += 46) {
        const ox = (Math.floor((y - 13) / 46) % 2) * 23;
        g.beginPath();
        g.arc(x + ox, y, 3.4, 0, Math.PI * 2);
        g.fill();
      }
    }
    // medaglione
    g.save();
    g.translate(W / 2, H / 2);
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = 24;
    g.shadowOffsetY = 8;
    g.fillStyle = '#e8c46a';
    g.beginPath();
    g.arc(0, 0, 96, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.save();
    g.translate(W / 2, H / 2);
    g.fillStyle = '#16295e';
    g.beginPath();
    g.arc(0, 0, 78, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(232,196,106,0.8)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, 66, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#e8c46a';
    g.font = `86px ${SUIT_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♠', 0, 4);
    g.restore();
  }
  g.restore();

  roundRect(g, 26, 26, W - 52, H - 52, 28);
  g.lineWidth = 7;
  g.strokeStyle = sicilian ? '#e8c25a' : '#d4b263';
  g.stroke();
  roundRect(g, 38, 38, W - 76, H - 76, 20);
  g.lineWidth = 2;
  g.strokeStyle = sicilian ? 'rgba(232,194,90,0.55)' : 'rgba(212,178,99,0.55)';
  g.stroke();

  return c;
}

/* ── panno del tavolo (2048×1384, coordinate logiche 1024×692) ───────────── */

export const FELT = { w: 1024, h: 692 };
export const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33,
  1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];
const RED_SET = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const rouletteColor = (n) => (n === 0 ? 'green' : RED_SET.has(n) ? 'red' : 'black');

export const RL = {
  zero: { x: 54, y: 250, w: 58, h: 192 },
  grid: { x: 112, y: 250, cw: 65.5, ch: 64 },
  dozens: { x: 112, y: 442, w: 786, h: 50 },
  outside: { x: 112, y: 498, w: 786, h: 50 },
  columns: { x: 898, y: 250, w: 62, ch: 64 },
};

export function feltCanvas(game) {
  const W = FELT.w;
  const H = FELT.h;
  const c = makeCanvas(W * 2, H * 2);
  const g = c.getContext('2d');
  g.scale(2, 2);

  const palette = {
    blackjack: ['#1a7046', '#0f4a2c', '#0a301d'],
    baccarat: ['#17607f', '#0e3c54', '#092636'],
    roulette: ['#1a7449', '#0f4b2e', '#0a2e1d'],
    setteemezzo: ['#9a2226', '#5a1014', '#33080b'],
  }[game] ?? ['#1a7046', '#0f4a2c', '#0a301d'];

  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, palette[1]);
  grad.addColorStop(0.5, palette[0]);
  grad.addColorStop(1, palette[1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // luce soffusa del lampadario al centro
  const glow = g.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H * 0.42, 560);
  glow.addColorStop(0, 'rgba(255,255,255,0.10)');
  glow.addColorStop(0.6, 'rgba(255,255,255,0.02)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  // vignettatura
  const vg = g.createRadialGradient(W / 2, H / 2, 150, W / 2, H / 2, 660);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);

  // tessitura del panno (più fitta: grana fine)
  for (let i = 0; i < 26000; i++) {
    const dark = Math.random() < 0.5;
    g.fillStyle = dark
      ? `rgba(0,0,0,${0.025 + Math.random() * 0.055})`
      : `rgba(255,255,255,${0.015 + Math.random() * 0.03})`;
    g.fillRect(Math.random() * W, Math.random() * H, 1.4, 1.4);
  }

  // bordo oro con doppia riga
  roundRect(g, 22, 22, W - 44, H - 44, 26);
  g.lineWidth = 5;
  g.strokeStyle = 'rgba(236,200,110,0.85)';
  g.stroke();
  roundRect(g, 33, 33, W - 66, H - 66, 19);
  g.lineWidth = 1.6;
  g.strokeStyle = 'rgba(236,200,110,0.5)';
  g.stroke();

  g.textAlign = 'center';
  g.textBaseline = 'middle';

  // marchio del casinò sul panno, sotto tutti gli altri elementi
  g.save();
  g.fillStyle = 'rgba(255,232,176,0.24)';
  g.font = 'bold 96px Georgia, "Times New Roman", serif';
  if ('letterSpacing' in g) g.letterSpacing = '6px';
  g.fillText('BIGBET365', W / 2, H * 0.5);
  g.restore();

  if (game === 'blackjack') {
    g.shadowColor = 'rgba(0,0,0,0.35)';
    g.shadowBlur = 6;
    g.shadowOffsetY = 2;
    g.fillStyle = 'rgba(248,228,170,0.95)';
    g.font = 'bold 46px Georgia, "Times New Roman", serif';
    g.fillText('BLACKJACK PAGA 3 A 2', W / 2, 88);
    g.font = '600 24px Georgia, "Times New Roman", serif';
    g.fillStyle = 'rgba(248,228,170,0.78)';
    g.fillText('IL BANCO STA SU TUTTE LE 17', W / 2, 130);
    g.shadowColor = 'transparent';

    // arco decorativo con doppia riga e pallini
    g.strokeStyle = 'rgba(236,200,110,0.62)';
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(W / 2, 640, 360, Math.PI * 1.16, Math.PI * 1.84);
    g.stroke();
    g.beginPath();
    g.arc(W / 2, 640, 375, Math.PI * 1.18, Math.PI * 1.82);
    g.lineWidth = 1.5;
    g.stroke();
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 1.19 + (i / 6) * Math.PI * 0.62;
      g.beginPath();
      g.arc(W / 2 + Math.cos(a) * 393, 640 + Math.sin(a) * 393, 3.2, 0, Math.PI * 2);
      g.fillStyle = 'rgba(236,200,110,0.7)';
      g.fill();
    }

    // area di puntata
    g.fillStyle = 'rgba(248,228,170,0.62)';
    g.font = '600 20px Arial, sans-serif';
    g.fillText('P U N T A T A', W / 2, 520);
    g.beginPath();
    g.arc(W / 2, 600, 86, 0, Math.PI * 2);
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(236,200,110,0.9)';
    g.stroke();
    g.beginPath();
    g.arc(W / 2, 600, 73, 0, Math.PI * 2);
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(236,200,110,0.55)';
    g.stroke();
    g.save();
    g.translate(W / 2, 600);
    g.fillStyle = 'rgba(236,200,110,0.16)';
    g.beginPath();
    g.arc(0, 0, 66, 0, Math.PI * 2);
    g.fill();
    g.restore();
  } else if (game === 'baccarat') {
    g.shadowColor = 'rgba(0,0,0,0.35)';
    g.shadowBlur = 6;
    g.shadowOffsetY = 2;
    g.fillStyle = 'rgba(248,228,170,0.97)';
    g.font = 'bold 50px Georgia, "Times New Roman", serif';
    g.fillText('BACCARAT', W / 2, 78);
    g.font = '600 22px Georgia, "Times New Roman", serif';
    g.fillStyle = 'rgba(248,228,170,0.74)';
    g.fillText('P U N T O   B A N C O', W / 2, 120);
    g.shadowColor = 'transparent';

    const zone = (x, y, w, h, title, sub, accent) => {
      roundRect(g, x, y, w, h, 18);
      g.fillStyle = accent;
      g.fill();
      g.lineWidth = 3.5;
      g.strokeStyle = 'rgba(236,200,110,0.85)';
      g.stroke();
      roundRect(g, x + 9, y + 9, w - 18, h - 18, 12);
      g.lineWidth = 1.3;
      g.strokeStyle = 'rgba(236,200,110,0.5)';
      g.stroke();
      g.fillStyle = 'rgba(248,228,170,0.95)';
      g.font = `bold ${title.length > 7 ? 30 : 34}px Georgia, "Times New Roman", serif`;
      g.fillText(title, x + w / 2, y + h / 2 - 14);
      g.font = `600 ${sub.length > 24 ? 14 : 18}px Arial, sans-serif`;
      g.fillStyle = 'rgba(248,228,170,0.72)';
      g.fillText(sub, x + w / 2, y + h / 2 + 26);
    };
    zone(76, 468, 312, 150, 'GIOCATORE', 'VINCE IL GIOCATORE · PAGA 1 A 1', 'rgba(8,52,70,0.45)');
    zone(636, 468, 312, 150, 'BANCO', 'VINCE IL BANCO · PAGA 19 SU 20', 'rgba(8,52,70,0.45)');
    zone(400, 486, 224, 118, 'PAREGGIO', 'PAGA 8 A 1', 'rgba(8,52,70,0.45)');

    g.strokeStyle = 'rgba(236,200,110,0.4)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(250, 320, 70, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(774, 320, 70, 0, Math.PI * 2);
    g.stroke();
  } else if (game === 'roulette') {
    // pista della ruota
    g.strokeStyle = 'rgba(236,200,110,0.62)';
    g.lineWidth = 4.5;
    g.beginPath();
    g.arc(W / 2, 112, 168, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(W / 2, 112, 154, 0, Math.PI * 2);
    g.lineWidth = 1.6;
    g.stroke();

    g.lineWidth = 2;
    g.strokeStyle = 'rgba(244,232,200,0.9)';
    roundRect(g, RL.zero.x, RL.zero.y, RL.zero.w, RL.zero.h, 5);
    g.fillStyle = '#0f7a3a';
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = 'bold 34px Arial, sans-serif';
    g.fillText('0', RL.zero.x + RL.zero.w / 2, RL.zero.y + RL.zero.h / 2);
    g.stroke();

    for (let n = 1; n <= 36; n++) {
      const col = Math.floor((n - 1) / 3);
      const rowFromTop = 2 - ((n - 1) % 3);
      const x = RL.grid.x + col * RL.grid.cw;
      const y = RL.grid.y + rowFromTop * RL.grid.ch;
      g.fillStyle = rouletteColor(n) === 'red' ? '#b3202b' : '#17171c';
      g.fillRect(x, y, RL.grid.cw, RL.grid.ch);
      g.strokeStyle = 'rgba(244,232,200,0.82)';
      g.lineWidth = 1.6;
      g.strokeRect(x, y, RL.grid.cw, RL.grid.ch);
      g.fillStyle = '#ffffff';
      g.font = 'bold 26px Arial, sans-serif';
      g.fillText(String(n), x + RL.grid.cw / 2, y + RL.grid.ch / 2 + 2);
    }

    const dz = ['1-12', '13-24', '25-36'];
    for (let i = 0; i < 3; i++) {
      const x = RL.dozens.x + i * (RL.dozens.w / 3);
      roundRect(g, x + 2, RL.dozens.y, RL.dozens.w / 3 - 4, RL.dozens.h, 7);
      g.fillStyle = 'rgba(8,40,26,0.6)';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(140,226,176,0.88)';
      g.stroke();
      g.fillStyle = '#f6f3e6';
      g.font = 'bold 22px Arial, sans-serif';
      g.fillText(dz[i], x + RL.dozens.w / 6, RL.dozens.y + RL.dozens.h / 2 + 2);
    }

    const out = [
      ['1-18', 'rgba(8,40,26,0.6)', '#f6f3e6'],
      ['PARI', 'rgba(8,40,26,0.6)', '#f6f3e6'],
      ['ROSSO', '#b3202b', '#ffffff'],
      ['NERO', '#17171c', '#ffffff'],
      ['DISPARI', 'rgba(8,40,26,0.6)', '#f6f3e6'],
      ['19-36', 'rgba(8,40,26,0.6)', '#f6f3e6'],
    ];
    out.forEach(([label, fill, ink], i) => {
      const x = RL.outside.x + i * (RL.outside.w / 6);
      roundRect(g, x + 2, RL.outside.y, RL.outside.w / 6 - 4, RL.outside.h, 7);
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(244,232,200,0.8)';
      g.stroke();
      g.fillStyle = ink;
      g.font = 'bold 20px Arial, sans-serif';
      g.fillText(label, x + RL.outside.w / 12, RL.outside.y + RL.outside.h / 2 + 2);
    });

    for (let i = 0; i < 3; i++) {
      const y = RL.columns.y + i * RL.columns.ch;
      roundRect(g, RL.columns.x, y + 2, RL.columns.w, RL.columns.ch - 4, 7);
      g.fillStyle = 'rgba(8,40,26,0.6)';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(140,226,176,0.88)';
      g.stroke();
      g.fillStyle = '#f6f3e6';
      g.font = 'bold 19px Arial, sans-serif';
      g.fillText('2:1', RL.columns.x + RL.columns.w / 2, y + RL.columns.ch / 2 + 2);
    }
  } else if (game === 'setteemezzo') {
    g.shadowColor = 'rgba(0,0,0,0.4)';
    g.shadowBlur = 6;
    g.shadowOffsetY = 2;
    g.fillStyle = 'rgba(255,230,158,0.97)';
    g.font = 'bold 54px Georgia, "Times New Roman", serif';
    g.fillText('SETTE E MEZZO', W / 2, 78);
    g.font = '600 22px Georgia, "Times New Roman", serif';
    g.fillStyle = 'rgba(255,230,158,0.76)';
    g.fillText('C A R T E   S I C I L I A N E', W / 2, 118);
    g.font = '600 21px Georgia, "Times New Roman", serif';
    g.fillStyle = 'rgba(255,230,158,0.86)';
    g.fillText('IL BANCO PESCA FINO A 6 · STA DA 6 IN SU', W / 2, 156);
    g.shadowColor = 'transparent';

    // motivi ornamentali laterali: volute e rametti d'alloro
    g.strokeStyle = 'rgba(255,220,140,0.5)';
    g.lineWidth = 3.5;
    for (const sx of [1, -1]) {
      g.save();
      g.translate(W / 2 + sx * 392, H / 2);
      g.scale(sx, 1);
      g.beginPath();
      g.arc(-42, 0, 50, -Math.PI * 0.62, Math.PI * 0.62);
      g.stroke();
      g.beginPath();
      g.arc(-84, 0, 32, -Math.PI * 0.56, Math.PI * 0.56);
      g.stroke();
      g.beginPath();
      g.arc(-40, 0, 26, -Math.PI * 0.5, Math.PI * 0.5);
      g.lineWidth = 2;
      g.stroke();
      g.restore();
    }
    g.strokeStyle = 'rgba(255,220,140,0.55)';
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(W / 2, 640, 352, Math.PI * 1.16, Math.PI * 1.84);
    g.stroke();
    g.beginPath();
    g.arc(W / 2, 640, 367, Math.PI * 1.18, Math.PI * 1.82);
    g.lineWidth = 1.5;
    g.stroke();

    g.fillStyle = 'rgba(255,230,158,0.66)';
    g.font = '600 20px Arial, sans-serif';
    g.fillText('P U N T A T A', W / 2, 520);
    g.beginPath();
    g.arc(W / 2, 600, 84, 0, Math.PI * 2);
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(255,220,140,0.92)';
    g.stroke();
    g.beginPath();
    g.arc(W / 2, 600, 71, 0, Math.PI * 2);
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(255,220,140,0.55)';
    g.stroke();
    g.save();
    g.translate(W / 2, 600);
    g.fillStyle = 'rgba(255,220,140,0.14)';
    g.beginPath();
    g.arc(0, 0, 64, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  return c;
}

/* ── ruota della roulette (2048×2048, coordinate logiche 1024) ───────────── */

export const WHEEL_BALL_REST = 0.66; // raggio mondiale della pallina a riposo

export function wheelCanvas() {
  const c = makeCanvas(2048, 2048);
  const g = c.getContext('2d');
  g.scale(2, 2);
  const S = 1024;
  const cx = S / 2;
  const cy = S / 2;

  // disco di fondo
  g.fillStyle = '#1c0d08';
  g.fillRect(0, 0, S, S);

  // corona esterna in legno lucido
  const wood = g.createRadialGradient(cx - 80, cy - 80, 300, cx, cy, 512);
  wood.addColorStop(0, '#8a4a22');
  wood.addColorStop(0.55, '#5c2e14');
  wood.addColorStop(1, '#2a1208');
  g.fillStyle = wood;
  g.beginPath();
  g.arc(cx, cy, 512, 0, Math.PI * 2);
  g.fill();

  // venature del legno (archi concentrici)
  for (let r = 444; r < 512; r += 6) {
    g.strokeStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.07})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  }

  // anelli d'oro
  for (const [r, w, a] of [[446, 9, 0.95], [424, 4, 0.8], [352, 5, 0.85]]) {
    g.strokeStyle = `rgba(232,190,90,${a})`;
    g.lineWidth = w;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  }

  // pista della pallina: legno chiaro
  const track = g.createRadialGradient(cx, cy, 430, cx, cy, 512);
  track.addColorStop(0, 'rgba(0,0,0,0)');
  track.addColorStop(0.25, 'rgba(255,214,160,0.08)');
  track.addColorStop(0.75, 'rgba(255,214,160,0.10)');
  track.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = track;
  g.beginPath();
  g.arc(cx, cy, 512, 0, Math.PI * 2);
  g.fill();

  // caselle colorate
  const n = WHEEL_ORDER.length;
  const step = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const theta = (i + 0.5) * step;
    const num = WHEEL_ORDER[i];
    const col = rouletteColor(num);
    const grad = g.createRadialGradient(cx, cy, 330, cx, cy, 420);
    if (col === 'red') {
      grad.addColorStop(0, '#c22833');
      grad.addColorStop(1, '#8e1620');
    } else if (col === 'green') {
      grad.addColorStop(0, '#12964a');
      grad.addColorStop(1, '#0a6a34');
    } else {
      grad.addColorStop(0, '#22222a');
      grad.addColorStop(1, '#0e0e12');
    }
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, 420, theta - step / 2, theta + step / 2);
    g.closePath();
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(232,196,104,0.85)';
    g.lineWidth = 2.5;
    g.stroke();

    g.save();
    g.translate(cx + Math.cos(theta) * 384, cy + Math.sin(theta) * 384);
    g.rotate(theta + Math.PI / 2);
    g.fillStyle = '#ffffff';
    g.shadowColor = 'rgba(0,0,0,0.6)';
    g.shadowBlur = 4;
    g.font = 'bold 31px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(num), 0, 0);
    g.restore();
  }

  // mozzo in legno intarsiato con stella
  const hub = g.createRadialGradient(cx - 60, cy - 60, 20, cx, cy, 345);
  hub.addColorStop(0, '#9a5a2c');
  hub.addColorStop(0.55, '#5c2e14');
  hub.addColorStop(1, '#2a1208');
  g.fillStyle = hub;
  g.beginPath();
  g.arc(cx, cy, 340, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(232,190,90,0.75)';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(cx, cy, 337, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(232,196,104,0.35)';
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? 80 : 250;
    const a = (i / 16) * Math.PI * 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();

  return c;
}

/* ── sala: carta da parati, tende, moquette ──────────────────────────────── */

export function wallpaperCanvas() {
  const W = 1024;
  const H = 512;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1c070c');
  bg.addColorStop(0.55, '#351018');
  bg.addColorStop(1, '#1a0609');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // damasco: motivo a goccia ripetuto
  const motif = (x, y, col) => {
    g.save();
    g.translate(x, y);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, -30);
    g.bezierCurveTo(20, -14, 20, 14, 0, 30);
    g.bezierCurveTo(-20, 14, -20, -14, 0, -30);
    g.fill();
    g.beginPath();
    g.arc(0, -34, 6, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(0, 36, 6, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(-22, 0, 7, 18, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(22, 0, 7, 18, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 13; col++) {
      const x = col * 88 + (row % 2) * 44;
      const y = row * 92 + 46;
      motif(x, y, 'rgba(214,150,90,0.12)');
      motif(x + 44, y + 46, 'rgba(214,150,90,0.07)');
    }
  }
  // patina d'ombra in alto e in basso
  const shade = g.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(0,0,0,0.55)');
  shade.addColorStop(0.35, 'rgba(0,0,0,0.05)');
  shade.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H);
  return c;
}

export function curtainCanvas() {
  const W = 512;
  const H = 1024;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#3a0d14';
  g.fillRect(0, 0, W, H);
  // pieghe verticali
  for (let i = 0; i < 26; i++) {
    const x = (i / 26) * W;
    const w = W / 26;
    const fold = g.createLinearGradient(x, 0, x + w, 0);
    fold.addColorStop(0, 'rgba(0,0,0,0.55)');
    fold.addColorStop(0.45, 'rgba(150,40,50,0.35)');
    fold.addColorStop(0.6, 'rgba(220,90,90,0.22)');
    fold.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = fold;
    g.fillRect(x, 0, w + 1, H);
  }
  const v = g.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0, 'rgba(0,0,0,0.45)');
  v.addColorStop(0.4, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  return c;
}

export function carpetCanvas() {
  const W = 512;
  const H = 512;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#151022';
  g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 64) {
    for (let x = 0; x < W; x += 64) {
      g.strokeStyle = 'rgba(120,90,160,0.16)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + 32, y);
      g.lineTo(x + 64, y + 32);
      g.lineTo(x + 32, y + 64);
      g.lineTo(x, y + 32);
      g.closePath();
      g.stroke();
      g.fillStyle = 'rgba(200,160,80,0.10)';
      g.beginPath();
      g.arc(x + 32, y + 32, 5, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (let i = 0; i < 6000; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.2})`;
    g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
  return c;
}

export function wainscotCanvas() {
  const W = 512;
  const H = 256;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const wood = g.createLinearGradient(0, 0, 0, H);
  wood.addColorStop(0, '#3a1e12');
  wood.addColorStop(0.5, '#2a140c');
  wood.addColorStop(1, '#1c0c07');
  g.fillStyle = wood;
  g.fillRect(0, 0, W, H);
  // pannello incassato
  roundRect(g, 26, 26, W - 52, H - 52, 12);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fill();
  roundRect(g, 40, 40, W - 80, H - 80, 8);
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(190,140,70,0.35)';
  g.stroke();
  g.strokeStyle = 'rgba(255,220,160,0.10)';
  g.lineWidth = 2;
  g.strokeRect(4, 4, W - 8, H - 8);
  return c;
}

/* ── fiches ──────────────────────────────────────────────────────────────── */

const hex = (n) => `#${(n >>> 0).toString(16).padStart(6, '0')}`;

/** Restituisce { top, side } (canvas) per una fiche del colore/taglio indicato. */
export function chipCanvases(colorHex, label, selected = false) {
  const base = hex(colorHex);
  const txt = String(label ?? '');

  // faccia superiore (512×512): ceramica con inserti, anelli incisi e medaglione
  const top = makeCanvas(512, 512);
  const t = top.getContext('2d');
  const cx = 256, cy = 256, r = 236;
  // ombra morbida sotto la fiche
  t.beginPath();
  t.arc(cx, cy + 9, r + 6, 0, Math.PI * 2);
  t.fillStyle = 'rgba(0,0,0,0.46)';
  t.fill();
  // bordo scuro e corpo in ceramica
  t.beginPath();
  t.arc(cx, cy, r, 0, Math.PI * 2);
  t.fillStyle = '#1c120f';
  t.fill();
  t.beginPath();
  t.arc(cx, cy, r - 3, 0, Math.PI * 2);
  t.fillStyle = base;
  t.fill();
  const body = t.createRadialGradient(cx - 80, cy - 96, 8, cx, cy, r);
  body.addColorStop(0, 'rgba(255,255,255,0.58)');
  body.addColorStop(0.14, 'rgba(255,255,255,0.16)');
  body.addColorStop(0.55, 'rgba(255,255,255,0)');
  body.addColorStop(0.82, 'rgba(0,0,0,0.2)');
  body.addColorStop(1, 'rgba(0,0,0,0.62)');
  t.fillStyle = body;
  t.fill();
  // grana sottile della ceramica
  t.save();
  t.beginPath();
  t.arc(cx, cy, r - 4, 0, Math.PI * 2);
  t.clip();
  let seed = (colorHex * 2654435761) >>> 0 || 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 520; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = Math.sqrt(rnd()) * (r - 10);
    t.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
    t.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.6 + rnd() * 1.8, 1.6 + rnd() * 1.8);
  }
  t.restore();
  // 8 inserti bianchi sul bordo, leggermente svasati
  t.save();
  t.beginPath();
  t.arc(cx, cy, r - 4, 0, Math.PI * 2);
  t.clip();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    t.save();
    t.translate(cx, cy);
    t.rotate(a);
    const ins = t.createLinearGradient(0, -r, 0, -r + 76);
    ins.addColorStop(0, '#fffdf5');
    ins.addColorStop(0.62, '#eee8d8');
    ins.addColorStop(1, '#cfc8b6');
    t.fillStyle = ins;
    t.beginPath();
    t.moveTo(-36, -r + 4);
    t.lineTo(36, -r + 4);
    t.lineTo(27, -r + 74);
    t.lineTo(-27, -r + 74);
    t.closePath();
    t.fill();
    t.lineWidth = 2;
    t.strokeStyle = 'rgba(0,0,0,0.28)';
    t.stroke();
    t.restore();
  }
  t.restore();
  // solco circolare e anello color oro (ciano se selezionata)
  t.lineWidth = 4;
  t.strokeStyle = 'rgba(0,0,0,0.35)';
  t.beginPath();
  t.arc(cx, cy, r - 74, 0, Math.PI * 2);
  t.stroke();
  t.lineWidth = 2.5;
  t.strokeStyle = 'rgba(255,255,255,0.32)';
  t.beginPath();
  t.arc(cx, cy, r - 77, 0, Math.PI * 2);
  t.stroke();
  t.save();
  t.lineWidth = selected ? 7 : 4;
  t.strokeStyle = selected ? '#35e0ff' : 'rgba(255,236,186,0.72)';
  if (selected) { t.shadowColor = '#35e0ff'; t.shadowBlur = 14; }
  t.beginPath();
  t.arc(cx, cy, r - 86, 0, Math.PI * 2);
  t.stroke();
  t.restore();
  // medaglione interno
  const inner = t.createRadialGradient(cx - 52, cy - 62, 8, cx, cy, r - 98);
  inner.addColorStop(0, 'rgba(255,255,255,0.3)');
  inner.addColorStop(0.45, 'rgba(255,255,255,0.07)');
  inner.addColorStop(1, 'rgba(0,0,0,0.3)');
  t.beginPath();
  t.arc(cx, cy, r - 100, 0, Math.PI * 2);
  t.fillStyle = inner;
  t.fill();
  t.lineWidth = 4;
  t.strokeStyle = 'rgba(0,0,0,0.3)';
  t.stroke();
  t.lineWidth = 2;
  t.strokeStyle = 'rgba(255,255,255,0.36)';
  t.beginPath();
  t.arc(cx, cy, r - 103, 0, Math.PI * 2);
  t.stroke();
  // scritta ad arco sul medaglione
  const arcText = (str, rad, a0, a1, size, alpha) => {
    t.save();
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    t.font = `800 ${size}px "Segoe UI", Arial, sans-serif`;
    t.fillStyle = `rgba(255,255,255,${alpha})`;
    for (let i = 0; i < str.length; i++) {
      const a = a0 + ((a1 - a0) * i) / Math.max(1, str.length - 1);
      t.save();
      t.translate(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      t.rotate(a + Math.PI / 2);
      t.fillText(str[i], 0, 0);
      t.restore();
    }
    t.restore();
  };
  arcText('BIGBET365', 113, -Math.PI * 0.82, -Math.PI * 0.18, 20, 0.75);
  arcText('CASINO', 117, Math.PI * 0.35, Math.PI * 0.65, 21, 0.62);
  // euro e valore in rilievo
  t.textAlign = 'center';
  t.textBaseline = 'middle';
  t.fillStyle = 'rgba(255,255,255,0.9)';
  t.font = '900 46px "Segoe UI", Arial, sans-serif';
  t.fillText('€', cx, cy - 48);
  const vsize = txt.length > 4 ? 78 : txt.length > 3 ? 88 : 118;
  t.font = `900 ${vsize}px "Segoe UI", Arial, sans-serif`;
  t.fillStyle = 'rgba(0,0,0,0.45)';
  t.fillText(txt, cx + 2, cy + 36 + 3);
  t.fillStyle = '#ffffff';
  t.fillText(txt, cx, cy + 32);
  t.strokeStyle = 'rgba(0,0,0,0.25)';
  t.lineWidth = 1.5;
  t.strokeText(txt, cx, cy + 32);
  // riflesso lucido in alto a sinistra e luce sul bordo
  t.save();
  t.beginPath();
  t.arc(cx, cy, r - 8, 0, Math.PI * 2);
  t.clip();
  const gloss = t.createLinearGradient(0, cy - r, 0, cy);
  gloss.addColorStop(0, 'rgba(255,255,255,0.34)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  t.fillStyle = gloss;
  t.beginPath();
  t.ellipse(cx - 18, cy - r * 0.65, r * 0.74, r * 0.38, -0.12, 0, Math.PI * 2);
  t.fill();
  t.lineWidth = 3;
  t.strokeStyle = 'rgba(255,255,255,0.28)';
  t.beginPath();
  t.arc(cx, cy, r - 7, -Math.PI * 0.88, -Math.PI * 0.2);
  t.stroke();
  t.restore();

  // lato (512×96): inserti bianchi, microrighe e luce sul bordo
  const side = makeCanvas(512, 96);
  const s = side.getContext('2d');
  const sb = s.createLinearGradient(0, 0, 0, 96);
  sb.addColorStop(0, base);
  sb.addColorStop(0.5, base);
  sb.addColorStop(1, '#2a1712');
  s.fillStyle = sb;
  s.fillRect(0, 0, 512, 96);
  for (let i = 0; i < 512; i += 8) {
    s.fillStyle = 'rgba(0,0,0,0.07)';
    s.fillRect(i, 0, 2, 96);
  }
  for (let i = 0; i < 8; i++) {
    const grd = s.createLinearGradient(0, 0, 0, 96);
    grd.addColorStop(0, '#fffdf4');
    grd.addColorStop(0.5, '#efe9da');
    grd.addColorStop(1, '#c9c2b0');
    s.fillStyle = grd;
    s.fillRect(i * 64 + 12, 0, 30, 96);
    s.fillStyle = 'rgba(0,0,0,0.25)';
    s.fillRect(i * 64 + 12, 0, 3, 96);
    s.fillRect(i * 64 + 39, 0, 3, 96);
  }
  const sh = s.createLinearGradient(0, 0, 0, 96);
  sh.addColorStop(0, 'rgba(255,255,255,0.35)');
  sh.addColorStop(0.22, 'rgba(255,255,255,0.07)');
  sh.addColorStop(0.55, 'rgba(0,0,0,0.05)');
  sh.addColorStop(0.85, 'rgba(0,0,0,0.38)');
  sh.addColorStop(1, 'rgba(0,0,0,0.6)');
  s.fillStyle = sh;
  s.fillRect(0, 0, 512, 96);
  s.fillStyle = 'rgba(0,0,0,0.25)';
  s.fillRect(0, 0, 512, 5);
  s.fillRect(0, 91, 512, 5);

  return { top, side };
}

/** Targhetta con il nome del tavolo (per il croupier o il bordo). */
export function plaqueCanvas() {
  const W = 512;
  const H = 128;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  roundRect(g, 4, 4, W - 8, H - 8, 22);
  const gold = g.createLinearGradient(0, 0, 0, H);
  gold.addColorStop(0, '#f0d27a');
  gold.addColorStop(0.5, '#b8892c');
  gold.addColorStop(1, '#7a5614');
  g.fillStyle = gold;
  g.fill();
  roundRect(g, 14, 14, W - 28, H - 28, 14);
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(60,35,10,0.65)';
  g.stroke();
  return c;
}

export { standardFaceCanvas, sicilianFaceCanvas, cardBackCanvas, drawSicilianSuit as drawSuit };
