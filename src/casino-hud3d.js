/**
 * Interfaccia dei tavoli disegnata dentro la scena 3D (Three.js).
 * Niente pannelli HTML: fiches fisiche sul tavolo, pulsanti e cartello
 * dell'esito come oggetti 3D, barra saldo e riepilogo ancorati alla camera.
 */

import * as THREE from 'three';
import { chipCanvases } from './casino-art.js';

const chipColorNum = (color) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(color ?? ''));
  return m ? parseInt(m[1], 16) : 0xc0392b;
};

const STYLE = {
  primary: { a: '#2bd585', b: '#129a55', edge: '#63efa7', text: '#ffffff', sub: 'rgba(255,255,255,0.86)' },
  gold: { a: '#4a3a18', b: '#2a200e', edge: '#f2c14e', text: '#ffe9b8', sub: '#d8b472' },
  ghost: { a: '#1b2c42', b: '#101a29', edge: '#33506f', text: '#e8f1fb', sub: '#8fa5bf' },
  dark: { a: '#131d2b', b: '#0c141f', edge: '#223247', text: '#7b90ab', sub: '#5d7590' },
};

const TONE = {
  win: { edge: '#34d399', bg: 'rgba(9,36,26,0.95)', title: '#a6ffd0', sub: '#9fd9c0' },
  lose: { edge: '#ff6b7a', bg: 'rgba(44,12,18,0.95)', title: '#ffc2c8', sub: '#e0a3a8' },
  push: { edge: '#9fb3cc', bg: 'rgba(14,24,37,0.95)', title: '#e8f1fb', sub: '#9fb3cc' },
  default: { edge: '#e8b84b', bg: 'rgba(12,10,20,0.93)', title: '#ffe9b0', sub: '#c9b28a' },
};

const rr = (g, x, y, w, h, r) => {
  const rad = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
};

const makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

const fitText = (g, text, maxW, size, weight = '900', font = '"Segoe UI", system-ui, sans-serif') => {
  let s = size;
  do {
    g.font = `${weight} ${s}px ${font}`;
    if (g.measureText(text).width <= maxW) break;
    s -= 2;
  } while (s > 12);
  return s;
};

export class CasinoHUD {
  constructor({ camera, scene, fov = 35, game = 'blackjack' }) {
    this.camera = camera;
    this.scene = scene;
    this.game = game;
    this.aspect = 1;
    this.state = null;
    this.pickables = [];
    this.camPick = [];
    this.buttons = []; // bottoni mondo (sprite)
    this.rays = new THREE.Raycaster();
    this.sideTex = new Map();
    this.faceTex = new Map();
    this.btnTex = new Map();
    this.statusTex = new Map();
    this.geoCache = new Map();
    this.geoSet = new Set();
    this.lastSig = '';
    this.topKey = '';
    this.round = null;

    this.worldGroup = new THREE.Group();
    scene.add(this.worldGroup);

    // HUD ancorato alla camera: coordinate virtuali 900 px di altezza.
    this.camGroup = new THREE.Group();
    const visH = 2 * 10 * Math.tan((fov * Math.PI / 180) / 2);
    this.unit = visH / 900;
    this.camGroup.position.set(0, 0, -10);
    this.camGroup.scale.setScalar(this.unit);
    camera.add(this.camGroup);

    this.#buildCamHud();
  }

  /* ── HUD camera (barra alta + striscia riepilogo) ─────────────────────── */

  #buildCamHud() {
    const mk = (w, h, cw, ch, action = null) => {
      const canvas = makeCanvas(cw, ch);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const mat = new THREE.MeshBasicMaterial({
        map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.renderOrder = 2000;
      mesh.userData = { canvas, tex, w, h, action };
      this.camGroup.add(mesh);
      if (action) this.camPick.push(mesh);
      return mesh;
    };

    this.mBack = mk(42, 42, 168, 168, { cs: 'back' });
    this.mBrand = mk(300, 42, 900, 126);
    this.mBalance = mk(214, 50, 642, 150);
    this.mHelp = mk(38, 38, 152, 152, { cs: 'help' });
    this.mMute = mk(38, 38, 152, 152, { cs: 'mute' });
  }

  layout(aspect) {
    this.aspect = Math.max(1, aspect || 1);
    const Wv = 900 * this.aspect;
    const place = (m, left, top, right = false) => {
      const x = right ? Wv / 2 - right - m.userData.w / 2 : -Wv / 2 + left + m.userData.w / 2;
      const y = 450 - top - m.userData.h / 2;
      m.position.set(x, y, 0);
    };
    place(this.mBack, 16, 12);
    place(this.mBrand, 68, 13);
    place(this.mMute, 0, 14, 16);
    place(this.mHelp, 0, 14, 16 + 38 + 8);
    place(this.mBalance, 0, 10, 16 + 38 + 8 + 38 + 10);
  }

  #drawTopHud() {
    const st = this.state ?? {};

    // indietro
    {
      const { canvas: c } = this.mBack.userData;
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      rr(g, 6, 6, c.width - 12, c.height - 12, 34);
      const gr = g.createLinearGradient(0, 0, 0, c.height);
      gr.addColorStop(0, '#22354d'); gr.addColorStop(1, '#0f1a29');
      g.fillStyle = gr; g.fill();
      g.lineWidth = 5; g.strokeStyle = 'rgba(232,184,75,0.75)'; g.stroke();
      g.fillStyle = '#ffe9b0';
      g.font = '900 100px "Segoe UI", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('‹', c.width / 2, c.height / 2 - 6);
      this.mBack.userData.tex.needsUpdate = true;
    }

    // titolo tavolo
    {
      const { canvas: c } = this.mBrand.userData;
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 12; g.shadowOffsetY = 4;
      g.fillStyle = '#ffe4a6';
      g.font = '800 58px Georgia, "Times New Roman", serif';
      if ('letterSpacing' in g) g.letterSpacing = '6px';
      g.fillText(st.gameTitle ?? 'CASINÒ', 8, 52);
      g.shadowColor = 'transparent';
      g.fillStyle = 'rgba(201,178,138,0.85)';
      g.font = '700 22px "Segoe UI", sans-serif';
      if ('letterSpacing' in g) g.letterSpacing = '4px';
      g.fillText('TAVOLO 3D · BIGBET365', 10, 100);
      this.mBrand.userData.tex.needsUpdate = true;
    }

    // saldo
    {
      const { canvas: c } = this.mBalance.userData;
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      rr(g, 5, 5, c.width - 10, c.height - 10, 34);
      g.fillStyle = 'rgba(10,17,26,0.9)'; g.fill();
      g.lineWidth = 4; g.strokeStyle = 'rgba(232,184,75,0.7)'; g.stroke();
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillStyle = '#7b90ab'; g.font = '800 24px "Segoe UI", sans-serif';
      if ('letterSpacing' in g) g.letterSpacing = '4px';
      g.fillText('SALDO', 28, 48);
      g.fillStyle = '#ffe08a'; g.font = '800 52px "Segoe UI", sans-serif';
      if ('letterSpacing' in g) g.letterSpacing = '0px';
      g.textAlign = 'right';
      g.fillText(st.balanceText ?? '', c.width - 26, 82);
      this.mBalance.userData.tex.needsUpdate = true;
    }

    // aiuto e audio
    this.#drawIcon(this.mHelp, '?');
    this.#drawIcon(this.mMute, st.muted ? '✕' : '♪');
  }

  #drawIcon(mesh, sign) {
    const { canvas: c } = mesh.userData;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    rr(g, 6, 6, c.width - 12, c.height - 12, 34);
    g.fillStyle = 'rgba(19,32,49,0.95)'; g.fill();
    g.lineWidth = 5; g.strokeStyle = 'rgba(81,110,140,0.8)'; g.stroke();
    g.fillStyle = '#dce8f6'; g.font = '900 84px "Segoe UI", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(sign, c.width / 2, c.height / 2 + 4);
    mesh.userData.tex.needsUpdate = true;
  }

  /* ── oggetti 3D nel mondo ─────────────────────────────────────────────── */

  #geo(key, make) {
    let g = this.geoCache.get(key);
    if (!g) {
      g = make();
      this.geoCache.set(key, g);
      this.geoSet.add(g);
    }
    return g;
  }

  #tex(cache, key, makeCanvasFn, anisotropy = 4) {
    let t = cache.get(key);
    if (!t) {
      t = new THREE.CanvasTexture(makeCanvasFn());
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = anisotropy;
      t.userData.keep = true;
      cache.set(key, t);
    }
    return t;
  }

  #sprite(canvas, w, h, action = null, pos = [0, 0, 0], renderOrder = 900, cachedTex = null) {
    const tex = cachedTex ?? new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new THREE.SpriteMaterial({
      map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(w, h, 1);
    sp.position.set(pos[0], pos[1], pos[2]);
    sp.renderOrder = renderOrder;
    sp.userData = { action, tex };
    return sp;
  }

  #disposeWorld() {
    for (const o of [...this.worldGroup.children]) {
      this.worldGroup.remove(o);
      o.traverse?.((n) => {
        if (n.geometry && !this.geoSet.has(n.geometry)) n.geometry.dispose?.();
        if (n.material) {
          const mats = Array.isArray(n.material) ? n.material : [n.material];
          for (const m of mats) {
            if (m.map && !m.map.userData?.keep) m.map.dispose?.();
            m.dispose?.();
          }
        }
      });
    }
  }

  #chipFaceTex(color, label, selected) {
    return this.#tex(this.faceTex, `${color}|${label}|${selected ? 1 : 0}`, () => this.#chipFace(color, label, selected), 8);
  }

  #chipFace(color, label, selected) {
    return chipCanvases(chipColorNum(color), label, !!selected).top;
  }

  #chipSide(color) {
    let t = this.sideTex.get(color);
    if (t) return t;
    t = new THREE.CanvasTexture(chipCanvases(chipColorNum(color), '', false).side);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 4;
    t.userData.keep = true;
    this.sideTex.set(color, t);
    return t;
  }

  #buildChips(st) {
    const chips = st.chips ?? [];
    const n = chips.length;
    const locked = st.setup === false;
    for (let i = 0; i < n; i++) {
      const ch = chips[i];
      const x = (i - (n - 1) / 2) * 0.54;
      const z = 2.18;
      const lift = ch.selected && !locked ? 0.1 : 0;
      const group = new THREE.Group();
      group.position.set(x, 0.04 + lift, z);
      const hex = ch.color || '#c0392b';
      const color = new THREE.Color(hex);
      const geo = this.#geo('chip', () => new THREE.CylinderGeometry(0.205, 0.205, 0.092, 64));
      const topTex = this.#chipFaceTex(hex, ch.label ?? '', ch.selected);
      const sideTex = this.#chipSide(hex);
      const topMat = new THREE.MeshPhysicalMaterial({
        map: topTex, roughness: 0.3, metalness: 0.08, clearcoat: 0.45, clearcoatRoughness: 0.28, envMapIntensity: 0.9,
      });
      const sideMat = new THREE.MeshPhysicalMaterial({
        map: sideTex, roughness: 0.38, metalness: 0.06, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.65,
      });
      const botMat = new THREE.MeshStandardMaterial({ color: color.clone().multiplyScalar(0.55), roughness: 0.7 });
      if (locked) {
        topMat.color.set(0x7a7a7a);
        sideMat.color.set(0x7a7a7a);
        botMat.color.multiplyScalar(0.6);
      }
      const mesh = new THREE.Mesh(geo, [sideMat, topMat, botMat]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.rotation.y = (i % 2 ? 0.05 : -0.05);
      mesh.userData = { action: locked ? null : { cs: 'chip', value: ch.value } };
      group.add(mesh);
      // bordo smussato superiore
      const rim = new THREE.Mesh(
        this.#geo('chipRim', () => new THREE.TorusGeometry(0.196, 0.018, 10, 56)),
        new THREE.MeshStandardMaterial({ color: color.clone().multiplyScalar(1.2), roughness: 0.35, metalness: 0.15 }),
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.046;
      group.add(rim);
      this.worldGroup.add(group);
      if (!locked) this.pickables.push(mesh);
      if (ch.selected && !locked) {
        const ring = new THREE.Mesh(
          this.#geo('chipRing', () => new THREE.TorusGeometry(0.24, 0.02, 12, 56)),
          new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.95 }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x, 0.03, z);
        ring.renderOrder = 20;
        this.worldGroup.add(ring);
        const halo = new THREE.Mesh(
          this.#geo('chipHalo', () => new THREE.RingGeometry(0.255, 0.32, 48)),
          new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.set(x, 0.024, z);
        halo.renderOrder = 19;
        this.worldGroup.add(halo);
      }
    }
  }

  /** Le 3 caselle di puntata sul panno dei tavoli a carte. */
  #buildSpots(st) {
    if (this.game !== 'blackjack' && this.game !== 'setteemezzo') return;
    const spots = st.cardSpots ?? [];
    if (!spots.length) return;
    const px = [274, 512, 750];
    const py = 560;
    for (const sp of spots) {
      const wx = ((px[sp.index] ?? 512) / 1024 - 0.5) * 7.4;
      const wz = (py / 692 - 0.5) * 5.0;
      const active = !!sp.active;
      const used = !!sp.used;
      const col = active ? 0xffd36a : used ? 0x35e0ff : 0xcfe6da;
      const op = active ? 0.95 : used ? 0.7 : 0.4;
      const ring = new THREE.Mesh(
        this.#geo(active ? 'spotRingA' : 'spotRing', () => new THREE.TorusGeometry(0.245, active ? 0.02 : 0.013, 12, 56)),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(wx, 0.025, wz);
      ring.renderOrder = 15;
      this.worldGroup.add(ring);
      if (active) {
        const halo = new THREE.Mesh(
          this.#geo('spotHalo', () => new THREE.RingGeometry(0.26, 0.34, 48)),
          new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }),
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.set(wx, 0.023, wz);
        halo.renderOrder = 14;
        this.worldGroup.add(halo);
      }
      // area trasparente per selezionare la casella con il mouse
      const hit = new THREE.Mesh(
        this.#geo('spotHit', () => new THREE.CircleGeometry(0.32, 24)),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
      );
      hit.rotation.x = -Math.PI / 2;
      hit.position.set(wx, 0.02, wz);
      hit.userData = { action: st.setup === false ? null : { cs: 'spot', index: sp.index } };
      if (hit.userData.action) {
        this.worldGroup.add(hit);
        this.pickables.push(hit);
      }
    }
  }

  #buttonCanvas(a) {
    const w = 480, h = 150;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    const stl = STYLE[a.style] ?? STYLE.ghost;
    const disabled = !!a.disabled;
    g.clearRect(0, 0, w, h);
    // ombra
    rr(g, 7, 14, w - 14, h - 18, 34);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill();
    // corpo
    rr(g, 6, 6, w - 12, h - 22, 32);
    const gr = g.createLinearGradient(0, 6, 0, h - 16);
    gr.addColorStop(0, stl.a); gr.addColorStop(1, stl.b);
    g.fillStyle = disabled ? '#18222f' : gr; g.fill();
    g.lineWidth = 5;
    g.strokeStyle = disabled ? '#263547' : stl.edge;
    g.globalAlpha = disabled ? 0.6 : 1;
    g.stroke();
    g.globalAlpha = 1;
    // lucido
    rr(g, 18, 14, w - 36, 34, 16);
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.fill();
    // testo
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = disabled ? '#5f7188' : stl.text;
    const hasSub = !!a.sub;
    const labelSize = fitText(g, String(a.label ?? ''), w - 46, 46, '900');
    g.font = `900 ${labelSize}px "Segoe UI", system-ui, sans-serif`;
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
    g.fillText(String(a.label ?? ''), w / 2, hasSub ? 58 : 72);
    g.shadowColor = 'transparent';
    if (hasSub) {
      g.fillStyle = disabled ? '#4c5c72' : stl.sub;
      const subSize = fitText(g, String(a.sub), w - 50, 24, '700');
      g.font = `700 ${subSize}px "Segoe UI", system-ui, sans-serif`;
      g.fillText(String(a.sub), w / 2, 104);
    }
    return c;
  }

  #buildButtons(st) {
    const acts = st.actions ?? [];
    const widths = acts.map((a) => (a.wide || a.style === 'primary' ? 1.36 : 1.1));
    const gap = 0.14;
    const total = widths.reduce((s, w) => s + w, 0) + gap * Math.max(0, acts.length - 1);
    let x = -total / 2;
    acts.forEach((a, i) => {
      const bw = widths[i];
      const bh = bw * (150 / 480);
      const cx = x + bw / 2;
      x += bw + gap;
      const key = `${a.cs ?? ''}|${a.action ?? ''}|${a.label ?? ''}|${a.sub ?? ''}|${a.style ?? ''}|${a.disabled ? 1 : 0}`;
      const tex = this.#tex(this.btnTex, key, () => this.#buttonCanvas(a), 4);
      const action = a.disabled ? null : { ...a };
      const sp = this.#sprite(null, bw, bh, action, [cx, 0.44, 3.12], 950 + i, tex);
      this.worldGroup.add(sp);
      if (action) this.pickables.push(sp);
    });
  }

  #buildStatus(st) {
    const key = `${st.status?.title ?? ''}|${st.status?.sub ?? ''}|${st.status?.tone ?? ''}`;
    const tex = this.#tex(this.statusTex, key, () => this.#statusCanvas(st), 4);
    const sp = this.#sprite(null, 4.25, 4.25 * (210 / 1200), null, [0, 2.46, -2.30], 900, tex);
    this.worldGroup.add(sp);
  }

  #statusCanvas(st) {
    const w = 1200, h = 210;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    const tone = TONE[st.status?.tone] ?? TONE.default;
    g.clearRect(0, 0, w, h);
    // ombra
    rr(g, 14, 24, w - 28, h - 36, 54);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fill();
    // pannello
    rr(g, 10, 12, w - 20, h - 34, 52);
    g.fillStyle = tone.bg; g.fill();
    g.lineWidth = 6; g.strokeStyle = tone.edge; g.stroke();
    rr(g, 24, 24, w - 48, 34, 22);
    g.fillStyle = 'rgba(255,255,255,0.06)'; g.fill();

    const title = String(st.status?.title ?? '');
    const sub = String(st.status?.sub ?? '');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = tone.title;
    const tSize = fitText(g, title, w - 110, 62, '900');
    g.font = `900 ${tSize}px "Segoe UI", system-ui, sans-serif`;
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
    g.fillText(title, w / 2, sub ? 82 : 96);
    g.shadowColor = 'transparent';
    if (sub) {
      g.fillStyle = tone.sub;
      const sSize = fitText(g, sub, w - 100, 30, '700');
      g.font = `700 ${sSize}px "Segoe UI", system-ui, sans-serif`;
      g.fillText(sub, w / 2, 148);
    }
    return c;
  }

  update(state) {
    const sig = JSON.stringify({ ...state, muted: state.muted, balanceText: state.balanceText });
    if (sig === this.lastSig) return;
    this.lastSig = sig;
    this.state = state;
    this.pickables = [];
    this.#disposeWorld();
    this.#buildSpots(state);
    this.#buildChips(state);
    this.#buildButtons(state);
    this.#buildStatus(state);
    const topKey = `${state.gameTitle ?? ''}|${state.balanceText ?? ''}|${state.muted ? 1 : 0}`;
    if (topKey !== this.topKey) {
      this.topKey = topKey;
      this.#drawTopHud();
    }
  }

  /* ── selezione con il mouse ───────────────────────────────────────────── */

  pick(clientX, clientY, rect) {
    if (!rect || !rect.width) return null;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.camera.updateMatrixWorld(true);
    this.scene.updateMatrixWorld(true);
    this.rays.setFromCamera(new THREE.Vector2(nx, ny), this.camera);

    const all = [...this.pickables, ...this.camPick];
    const hits = this.rays.intersectObjects(all, false);
    for (const h of hits) {
      const action = h.object?.userData?.action;
      if (action) return { ...action };
    }
    return null;
  }
}
