/**
 * Tavolo 3D (three.js) per i giochi da casinò: Blackjack, Baccarat, Roulette
 * e Sette e Mezzo con carte siciliane.
 *
 * Scena realistica generata in codice (nessun asset di terzi):
 * - sala con carta da parati damascata, boiserie in legno, tende in velluto,
 *   applique calde e moquette
 * - tavolo imbottito in pelle con panno, bordo in legno laccato e filetto d'ottone
 * - croupier completo: camicia, gilet, farfallino, targhetta, testa con occhi,
 *   sopracciglia, naso, orecchie, bocca, capelli, braccia con gomito e dita;
 *   respira, guarda il tavolo, sbatte le palpebre e allunga il braccio per pescare
 * - carte francesi e siciliane con facce disegnate, dorso decorato e riflesso
 * - fiches con faccia e bordo stampati (valore, macchie bianche) e caduta sul panno
 * - roulette europea in legno lucido con pista, deflettori, torretta a razze,
 *   caselle numerate e pallina con rimbalzo
 *
 * Resta un layer WebGL sotto il canvas di Pixi, come per il virtual football:
 * l'interfaccia (saldo, puntate, tasti) è disegnata sopra in Pixi.
 */

import * as THREE from 'three';

import {
  FELT, WHEEL_ORDER, RL,
  standardFaceCanvas, sicilianFaceCanvas, cardBackCanvas, feltCanvas, wheelCanvas,
  wallpaperCanvas, curtainCanvas, carpetCanvas, wainscotCanvas, chipCanvases, plaqueCanvas,
  roundRectShape,
} from './casino-art.js';
import { sicilianCardImage, sicilianBackImage } from './sicilian-cards.js';
import { frenchCardImage, frenchBackImage } from './french-cards.js';
import { STAGE } from './config.js';
import { CasinoHUD } from './casino-hud3d.js';

/** Ingrandimento delle carte sul tavolo: facce più grandi e leggibili. */
const CARD_SCALE = 1.38;

export { FELT, WHEEL_ORDER };

export const TABLE = { w: 7.4, d: 5.0 };
export const WHEEL_BALL_REST = 0.9 * (386 / 512); // raggio della pallina a riposo

/** Da coordinate del panno (canvas 1024×692) a coordinate mondo del tavolo. */
export const feltWorld = (px, py) => ({
  x: (px / FELT.w - 0.5) * TABLE.w,
  y: 0.04,
  z: (py / FELT.h - 0.5) * TABLE.d,
});

/* ── posizione delle fiches sul tavolo ───────────────────────────────────── */

const colOf = (n) => Math.floor((n - 1) / 3); // 0..11 (colonne = terzine)
const rowTopOf = (n) => 2 - ((n - 1) % 3); // 0 = riga in alto (3,6,…36), 2 = riga in basso (1,4,…34)

const cellCenter = (n) => {
  if (n === 0) return { x: RL.zero.x + RL.zero.w / 2, y: RL.zero.y + RL.zero.h / 2 };
  return {
    x: RL.grid.x + colOf(n) * RL.grid.cw + RL.grid.cw / 2,
    y: RL.grid.y + rowTopOf(n) * RL.grid.ch + RL.grid.ch / 2,
  };
};

/**
 * Punto del panno per cavallo, terzina, carré e sestina: sempre sulla linea
 * tra i numeri (o sul bordo esterno per terzina e sestina), come sul tavolo vero.
 */
function comboSpot(type, nums) {
  const gx = RL.grid.x;
  const gy = RL.grid.y;
  const { cw, ch } = RL.grid;
  const colCenterX = (n) => gx + colOf(n) * cw + cw / 2;
  const rowCenterY = (n) => gy + rowTopOf(n) * ch + ch / 2;
  const zeroRight = RL.zero.x + RL.zero.w;
  const zeroLeft = RL.zero.x;

  if (type === 'split' && nums.length === 2) {
    const [a, b] = nums;
    if (a === 0) return { x: zeroRight, y: rowCenterY(b) };
    if (colOf(a) === colOf(b)) {
      // cavallo verticale: linea orizzontale tra due righe della stessa colonna
      return { x: colCenterX(a), y: gy + Math.max(rowTopOf(a), rowTopOf(b)) * ch };
    }
    // cavallo orizzontale: linea verticale tra due colonne della stessa riga
    return { x: gx + Math.max(colOf(a), colOf(b)) * cw, y: rowCenterY(a) };
  }

  if (type === 'street' && nums.length === 3) {
    if (nums[0] === 0) {
      // terzina dello zero: bordo esterno dello zero, sulla linea tra le due righe
      const rest = nums.filter((n) => n !== 0);
      return { x: zeroLeft, y: gy + Math.max(...rest.map(rowTopOf)) * ch };
    }
    // terzina: linea esterna in basso, al centro della colonna (sotto il numero di mezzo)
    return { x: colCenterX(nums[0]), y: gy + 3 * ch };
  }

  if (type === 'corner' && nums.length === 4) {
    const cols = nums.map(colOf);
    const rows = nums.map(rowTopOf);
    return { x: gx + Math.max(...cols) * cw, y: gy + Math.max(...rows) * ch };
  }

  if (type === 'line' && nums.length === 6) {
    const cols = nums.map(colOf);
    return { x: gx + Math.max(...cols) * cw, y: gy + 3 * ch };
  }

  return null;
}

export function rouletteSpot(bet) {
  const t = bet.type;
  const key = String(bet.key ?? '');
  let p;
  if (t === 'straight') {
    p = cellCenter(Number(key));
  } else if (['split', 'street', 'corner', 'line'].includes(t)) {
    const nums = key.split('-').map(Number).filter((n) => Number.isFinite(n));
    p = comboSpot(t, nums);
    if (!p) {
      const pts = (nums.length ? nums : [0]).map(cellCenter);
      p = {
        x: pts.reduce((s, q) => s + q.x, 0) / pts.length,
        y: pts.reduce((s, q) => s + q.y, 0) / pts.length,
      };
    }
  } else if (t === 'column') {
    const c = Math.min(3, Math.max(1, Number(key))) - 1;
    p = { x: RL.columns.x + RL.columns.w / 2, y: RL.columns.y + c * RL.columns.ch + RL.columns.ch / 2 };
  } else if (t === 'dozen') {
    const d = Math.min(3, Math.max(1, Number(key))) - 1;
    p = { x: RL.dozens.x + d * (RL.dozens.w / 3) + RL.dozens.w / 6, y: RL.dozens.y + RL.dozens.h / 2 };
  } else {
    const idx = { low: 0, even: 1, red: 2, black: 3, odd: 4, high: 5 }[t] ?? 2;
    p = { x: RL.outside.x + idx * (RL.outside.w / 6) + RL.outside.w / 12, y: RL.outside.y + RL.outside.h / 2 };
  }
  return feltWorld(p.x, p.y);
}

export function baccaratSpot(on) {
  const x = { player: 238, banker: 786, tie: 512 }[on] ?? 512;
  return feltWorld(x, 555);
}

/* ── helper ──────────────────────────────────────────────────────────────── */

const tex = (canvas) => {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeOutQuart = (t) => 1 - (1 - t) ** 4;
const lerp = (a, b, t) => a + (b - a) * t;

// appoggi riusati dal mazziere (cinematica inversa e sguardo)
const _dealerAct = new THREE.Vector3();
const _dealerLookT = new THREE.Vector3();
const _dealerInv = new THREE.Quaternion();
const _dealerRestR = new THREE.Vector3();
const _dealerRestL = new THREE.Vector3();
const _dealerRestL2 = new THREE.Vector3();
const _dealerActL = new THREE.Vector3();
const _dealerDir = new THREE.Vector3();
const _dealerReachP = new THREE.Vector3();
const _dealerBendR = new THREE.Vector3();
const _dealerBendL = new THREE.Vector3();
const _dealerLookL = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikElbow = new THREE.Vector3();
const _ikUpper = new THREE.Vector3();
const _ikHand = new THREE.Vector3();
const _ikFore = new THREE.Vector3();
const _ikDown = new THREE.Vector3(0, -1, 0);
const _ikQ1 = new THREE.Quaternion();
const _ikQ2 = new THREE.Quaternion();
const _ikQInv = new THREE.Quaternion();

const CHIP_LABELS = {
  0x8b5a2b: '0,50',
  0x2f6fd0: '1',
  0xc0392b: '2',
  0x1f8a4d: '5',
  0x2a2624: '10',
  0x7a2fa0: '20',
  0xd4a017: '50',
};

/* ── scena ───────────────────────────────────────────────────────────────── */

export class Casino3D {
  constructor({ width = 720, height = 756, view, game }) {
    this.game = game;
    this.view = view;
    this.time = 0;
    this.cardMap = new Map();
    this.chipMap = new Map();
    this.faceTex = new Map();
    this.chipTex = new Map();
    this.anims = [];
    this.dealPulse = 0;
    this.pulseTimes = [];

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'casino3d';

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    this.renderer.setSize(width, height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07050b);
    this.scene.fog = new THREE.Fog(0x08060d, 17, 34);

    this.camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 80);
    this.camera.position.set(0, 6.3, 8.9);
    this.camera.lookAt(0, 0.42, -0.72);
    this.scene.add(this.camera);
    // vista normale e vista ravvicinata sulla ruota (durante il giro)
    this.camBase = { pos: new THREE.Vector3(0, 6.3, 8.9), look: new THREE.Vector3(0, 0.42, -0.72) };
    this.camZoom = { pos: new THREE.Vector3(0, 3.0, 0.85), look: new THREE.Vector3(0, 0.18, -1.42) };
    this.camT = 0;

    // posizione del distributore e punto da cui partono le carte (bocca dello shoe)
    this.shoeBase = new THREE.Vector3(2.95, 0.095, -1.58);
    this.shoe = new THREE.Vector3(2.79, 0.3, -1.11);

    this.#buildEnvMap();
    this.#buildMaterials();
    this.#buildLights();
    this.#buildRoom();
    this.#buildTable();
    this.#buildDealer();
    this.#buildShoe();
    if (game === 'roulette') {
      this.#buildWheel();
      // anello luminoso sul numero vincente del panno
      const spot = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.024, 12, 44),
        new THREE.MeshStandardMaterial({ color: 0xffd36a, emissive: 0xffb020, emissiveIntensity: 0.9, roughness: 0.3 }),
      );
      spot.rotation.x = -Math.PI / 2;
      spot.visible = false;
      this.scene.add(spot);
      this.winSpot = spot;
    }
    this.hud = new CasinoHUD({ camera: this.camera, scene: this.scene, fov: 35, game });
  }

  /** Aggiorna l'interfaccia 3D (fiches, pulsanti, esito, saldo). */
  setHud(state) {
    this.hud?.update(state);
  }

  /** Trova l'oggetto 3D toccato sotto il puntatore (o la zona del panno). */
  pick(clientX, clientY) {
    if (!this.hud) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const hit = this.hud.pick(clientX, clientY, rect);
    if (hit) return hit;
    if (this.game === 'baccarat' || this.game === 'roulette') {
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.camera.updateMatrixWorld(true);
      const rc = new THREE.Raycaster();
      rc.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
      const h = rc.intersectObject(this.felt, false)[0];
      if (h && h.point) {
        const px = (h.point.x / TABLE.w + 0.5) * FELT.w;
        const py = (h.point.z / TABLE.d + 0.5) * FELT.h;
        return { cs: 'felt', px, py };
      }
    }
    return null;
  }

  /** Evidenzia sul panno il numero uscito (null per nasconderlo). */
  showWinningSpot(pocket) {
    if (!this.winSpot) return;
    if (pocket === null || pocket === undefined) {
      this.winSpot.visible = false;
      return;
    }
    const c = cellCenter(Number(pocket));
    const p = feltWorld(c.x, c.y);
    this.winSpot.position.set(p.x, 0.075, p.z);
    this.winSpot.visible = true;
  }

  place(canvasRect) {
    if (!canvasRect) return;
    const k = canvasRect.width / STAGE.w;
    const v = this.view;
    Object.assign(this.canvas.style, {
      left: `${canvasRect.left + v.x * k}px`,
      top: `${canvasRect.top + v.y * k}px`,
      width: `${v.w * k}px`,
      height: `${v.h * k}px`,
    });
    this.renderer.setSize(v.w * k, v.h * k, false);
    this.camera.aspect = v.w / v.h;
    this.camera.updateProjectionMatrix();
    this.hud?.layout(v.w / v.h);
  }

  /* ── materiali condivisi ─────────────────────────────────────────────── */

  #buildMaterials() {
    this.mat = {
      brass: new THREE.MeshStandardMaterial({ color: 0xd4a02c, roughness: 0.24, metalness: 0.95, envMapIntensity: 1.25 }),
      leather: new THREE.MeshPhysicalMaterial({ color: 0x2e140e, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.55, envMapIntensity: 0.5 }),
      wood: new THREE.MeshPhysicalMaterial({ color: 0x24110b, roughness: 0.32, clearcoat: 0.65, clearcoatRoughness: 0.28, envMapIntensity: 0.8 }),
      darkWood: new THREE.MeshPhysicalMaterial({ color: 0x190c08, roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.4, envMapIntensity: 0.5 }),
      silver: new THREE.MeshStandardMaterial({ color: 0xcfd6e0, roughness: 0.16, metalness: 0.95, envMapIntensity: 1.3 }),
    };
  }

  /* ── mappa ambientale: piccola stanza calda resa con PMREM ───────────── */

  #buildEnvMap() {
    try {
      const env = new THREE.Scene();
      const shell = new THREE.Mesh(
        new THREE.BoxGeometry(24, 14, 24),
        new THREE.MeshBasicMaterial({ color: 0x1c0d12, side: THREE.BackSide }),
      );
      env.add(shell);

      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: 0xfff1d6 }));
      lamp.position.set(0, 6.9, 1);
      lamp.rotation.x = Math.PI / 2;
      env.add(lamp);

      const panel = (color, x, y, z, rx, ry) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 9), new THREE.MeshBasicMaterial({ color }));
        m.position.set(x, y, z);
        m.rotation.set(rx, ry, 0);
        env.add(m);
      };
      panel(0x7a2a2c, -11.8, 0.5, -1, 0, Math.PI / 2);
      panel(0x7a2a2c, 11.8, 0.5, -1, 0, -Math.PI / 2);
      panel(0x4a1c2c, 0, 0.5, -11.8, 0, 0);
      panel(0x164a30, 0, -6.8, 0, -Math.PI / 2, 0);
      panel(0xffd9a0, 0, -1, 11.8, 0, Math.PI);

      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const rt = pmrem.fromScene(env, 0.05);
      this.scene.environment = rt.texture;
      this.scene.environmentIntensity = 0.55;
      pmrem.dispose();
      env.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    } catch (err) {
      console.warn('[casino] mappa ambientale non disponibile', err);
    }
  }

  /* ── luci ────────────────────────────────────────────────────────────── */

  #buildLights() {
    this.scene.add(new THREE.HemisphereLight(0xffe8d2, 0x1a0e10, 0.42));

    // luce principale calda dall'alto: proietta le ombre morbide
    const key = new THREE.DirectionalLight(0xfff1dc, 2.5);
    key.position.set(2.6, 8.6, 6.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 26;
    key.shadow.camera.left = -6.5;
    key.shadow.camera.right = 6.5;
    key.shadow.camera.top = 6.5;
    key.shadow.camera.bottom = -6.5;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 3;
    this.scene.add(key);

    // lampadario sopra il tavolo (alone caldo)
    const lamp = new THREE.PointLight(0xffd9a4, 26, 15, 2);
    lamp.position.set(0, 4.5, 0.4);
    this.scene.add(lamp);

    // cono di luce che isola il panno
    const pool = new THREE.SpotLight(0xfff4e0, 55, 16, 0.52, 0.9, 1.5);
    pool.position.set(0, 8.4, 0.9);
    pool.target.position.set(0, 0, -0.35);
    this.scene.add(pool, pool.target);

    // controluce freddo per staccare il croupier dal fondo
    const rim = new THREE.DirectionalLight(0x9fb6ff, 0.5);
    rim.position.set(-4, 5, -8);
    this.scene.add(rim);

    // luce dedicata al croupier: mette in risalto volto e gilet
    const face = new THREE.SpotLight(0xffedd6, 11, 10, 0.46, 0.9, 1.5);
    face.position.set(0.8, 3.3, -1.0);
    face.target.position.set(0, 1.42, -2.86);
    this.scene.add(face, face.target);

    // luce di riempimento laterale: scolpisce guance e naso
    const faceFill = new THREE.PointLight(0xffe2c4, 2.4, 6, 2);
    faceFill.position.set(-1.25, 2.2, -1.35);
    this.scene.add(faceFill);

    // luce calda di rimbalzo dal tavolo verso il viso
    const bounce = new THREE.PointLight(0xffc08a, 0.9, 4.5, 2);
    bounce.position.set(0, 0.5, -2.1);
    this.scene.add(bounce);

    // controluce caldo laterale per capelli e spalle
    const hairRim = new THREE.SpotLight(0xffd2a0, 7, 8, 0.55, 0.9, 1.5);
    hairRim.position.set(-2.1, 3.2, -4.2);
    hairRim.target.position.set(0, 1.6, -2.9);
    this.scene.add(hairRim, hairRim.target);

    // luce dedicata alle carte: le rende chiare e leggibili anche sul fondo
    if (this.game !== 'roulette') {
      const cards = new THREE.SpotLight(0xfff6e6, 20, 10, 0.6, 0.85, 1.4);
      cards.position.set(0, 4.0, 2.6);
      cards.target.position.set(0, 0, -0.1);
      this.scene.add(cards, cards.target);
    }
  }

  /* ── sala ────────────────────────────────────────────────────────────── */

  #buildRoom() {
    const floorMap = tex(carpetCanvas());
    floorMap.wrapS = THREE.RepeatWrapping;
    floorMap.wrapT = THREE.RepeatWrapping;
    floorMap.repeat.set(5, 4);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 32),
      new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.95 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -1.5, -3);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // parete con carta da parati damascata
    const wallMap = tex(wallpaperCanvas());
    wallMap.wrapS = THREE.RepeatWrapping;
    wallMap.repeat.set(3, 1);
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 9.5),
      new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.92 }),
    );
    wall.position.set(0, 2.9, -6.6);
    this.scene.add(wall);

    // boiserie: pannelli in legno lungo tutto il muro
    const wainMap = tex(wainscotCanvas());
    const wainMat = new THREE.MeshStandardMaterial({ map: wainMap, roughness: 0.5, envMapIntensity: 0.55 });
    for (let i = 0; i < 9; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.48, 0.14), wainMat);
      p.position.set(-12.8 + i * 3.2, -0.84, -6.42);
      p.receiveShadow = true;
      this.scene.add(p);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(32, 0.09, 0.26), this.mat.brass);
    rail.position.set(0, -0.08, -6.34);
    this.scene.add(rail);
    const baseboard = new THREE.Mesh(
      new THREE.BoxGeometry(32, 0.2, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x150a07, roughness: 0.5 }),
    );
    baseboard.position.set(0, -1.42, -6.34);
    this.scene.add(baseboard);

    // tende in velluto con pieghe geometriche
    const curtainMat = new THREE.MeshStandardMaterial({
      map: tex(curtainCanvas()), roughness: 0.95, side: THREE.DoubleSide,
    });
    const mkCurtain = (x, w, h) => {
      const geo = new THREE.PlaneGeometry(w, h, 56, 1);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        pos.setZ(i, Math.sin(px * 8.5) * 0.12 + Math.sin(px * 16 + 1.2) * 0.045);
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, curtainMat);
      m.position.set(x, 1.95, -6.1);
      this.scene.add(m);
    };
    mkCurtain(-7.6, 4.2, 7.8);
    mkCurtain(7.6, 4.2, 7.8);

    // mantovana in velluto e cordone oro
    const valance = new THREE.Mesh(
      new THREE.BoxGeometry(21, 0.55, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x4c111a, roughness: 0.88 }),
    );
    valance.position.set(0, 5.65, -6.05);
    this.scene.add(valance);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 21, 10), this.mat.brass);
    cord.rotation.z = Math.PI / 2;
    cord.position.set(0, 5.36, -5.72);
    this.scene.add(cord);

    // applique a parete con paralume acceso
    for (const sx of [-4.7, 4.7]) {
      const g = new THREE.Group();
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.4, 0.05), this.mat.brass);
      g.add(plate);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.32, 10), this.mat.brass);
      arm.rotation.x = Math.PI / 2 - 0.5;
      arm.position.set(0, 0.07, 0.14);
      g.add(arm);
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.19, 0.28, 20, 1, true),
        new THREE.MeshStandardMaterial({
          color: 0xffe8c0, emissive: 0xffc36a, emissiveIntensity: 2.6, roughness: 0.7, side: THREE.DoubleSide,
        }),
      );
      shade.position.set(0, 0.22, 0.3);
      g.add(shade);
      g.position.set(sx, 1.52, -6.42);
      this.scene.add(g);
      const l = new THREE.PointLight(0xffb86a, 9, 10, 2);
      l.position.set(sx, 1.85, -5.85);
      this.scene.add(l);
    }
  }

  /* ── tavolo ──────────────────────────────────────────────────────────── */

  #buildTable() {
    // piedistallo scuro fino a terra
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.95, 4.2), this.mat.darkWood);
    pedestal.position.set(0, -1.03, 0);
    pedestal.receiveShadow = true;
    this.scene.add(pedestal);

    // fascia in legno laccato sotto il bordo
    const apronShape = new THREE.Shape();
    roundRectShape(apronShape, -4.1, -2.9, 8.2, 5.8, 0.66);
    const apronGeo = new THREE.ExtrudeGeometry(apronShape, {
      depth: 0.46, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3,
    });
    apronGeo.rotateX(-Math.PI / 2);
    const apron = new THREE.Mesh(apronGeo, this.mat.wood);
    apron.position.y = -0.56;
    apron.castShadow = true;
    apron.receiveShadow = true;
    this.scene.add(apron);

    // filetto d'ottone tra legno e pelle
    const trimShape = new THREE.Shape();
    roundRectShape(trimShape, -4.13, -2.93, 8.26, 5.86, 0.68);
    const trimHole = new THREE.Path();
    roundRectShape(trimHole, -4.04, -2.84, 8.08, 5.68, 0.62);
    trimShape.holes.push(trimHole);
    const trimGeo = new THREE.ExtrudeGeometry(trimShape, { depth: 0.035, bevelEnabled: false });
    trimGeo.rotateX(-Math.PI / 2);
    const trim = new THREE.Mesh(trimGeo, this.mat.brass);
    trim.position.y = -0.075;
    this.scene.add(trim);

    // bordo imbottito in pelle
    const railShape = new THREE.Shape();
    roundRectShape(railShape, -4.0, -2.8, 8.0, 5.6, 0.6);
    const railHole = new THREE.Path();
    roundRectShape(railHole, -3.72, -2.52, 7.44, 5.04, 0.4);
    railShape.holes.push(railHole);
    const railGeo = new THREE.ExtrudeGeometry(railShape, {
      depth: 0.17, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4,
    });
    railGeo.rotateX(-Math.PI / 2);
    const rail = new THREE.Mesh(railGeo, this.mat.leather);
    rail.position.y = -0.055;
    rail.castShadow = true;
    rail.receiveShadow = true;
    this.scene.add(rail);

    // panno con disegno del gioco (2048×1384)
    const feltMap = tex(feltCanvas(this.game));
    const felt = new THREE.Mesh(
      new THREE.PlaneGeometry(TABLE.w, TABLE.d),
      new THREE.MeshStandardMaterial({ map: feltMap, roughness: 0.96, metalness: 0, envMapIntensity: 0.25 }),
    );
    felt.rotation.x = -Math.PI / 2;
    felt.position.y = 0.014;
    felt.receiveShadow = true;
    this.scene.add(felt);
    this.felt = felt;

    // inserti in ottone per le fiches sul bordo del tavolo
    for (const sx of [-3.3, 3.3]) {
      const cup = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 24), this.mat.brass);
      cup.rotation.x = Math.PI / 2;
      cup.position.set(sx, 0.115, 2.26);
      this.scene.add(cup);
      const hole = new THREE.Mesh(
        new THREE.CircleGeometry(0.09, 20),
        new THREE.MeshStandardMaterial({ color: 0x0a0605, roughness: 0.9 }),
      );
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(sx, 0.112, 2.26);
      this.scene.add(hole);
    }
  }

  /* ── shoe (distributore di carte) ────────────────────────────────────── */

  #buildShoe() {
    if (this.game === 'roulette') return;
    const sic = this.game === 'setteemezzo';
    const g = new THREE.Group();
    const W = 0.7, L = 1.02;

    const blackGloss = new THREE.MeshPhysicalMaterial({
      color: 0x0d0c0f, roughness: 0.2, metalness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.16, envMapIntensity: 1.2,
    });
    const acrylic = new THREE.MeshPhysicalMaterial({
      color: 0xb8ccd8, roughness: 0.06, metalness: 0.02, transparent: true, opacity: 0.26,
      clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.35, depthWrite: false, side: THREE.DoubleSide,
    });
    const brass = this.mat.brass;
    const rubber = new THREE.MeshStandardMaterial({ color: 0x090807, roughness: 0.92 });

    // base con piedini in gomma e filo d'ottone
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.018, 16), rubber);
        foot.position.set(sx * (W / 2 - 0.02), 0.009, sz * (L / 2 - 0.06));
        g.add(foot);
      }
    }
    const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, 0.05, L + 0.06), blackGloss);
    base.position.y = 0.03;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);
    const inlay = new THREE.Mesh(new THREE.BoxGeometry(W + 0.105, 0.01, L + 0.065), brass);
    inlay.position.y = 0.057;
    g.add(inlay);

    // corpo in acrilico fumé: profilo a cuneo inclinato verso la bocca
    const prof = new THREE.Shape();
    prof.moveTo(-0.5, 0.06);
    prof.lineTo(0.5, 0.06);
    prof.lineTo(0.5, 0.16);
    prof.lineTo(0.12, 0.23);
    prof.lineTo(-0.32, 0.4);
    prof.lineTo(-0.5, 0.4);
    prof.closePath();
    const shellW = W - 0.03;
    const shellGeo = new THREE.ExtrudeGeometry(prof, {
      depth: shellW, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3, curveSegments: 1,
    });
    shellGeo.translate(0, 0, -shellW / 2);
    shellGeo.rotateY(-Math.PI / 2);
    const shell = new THREE.Mesh(shellGeo, acrylic);
    shell.renderOrder = 3;
    g.add(shell);

    // schiena e montanti neri lucidi
    const back = new THREE.Mesh(new THREE.BoxGeometry(W, 0.36, 0.045), blackGloss);
    back.position.set(0, 0.23, -0.505);
    back.castShadow = true;
    g.add(back);
    for (const sx of [-1, 1]) {
      const footRail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.055, L - 0.04), blackGloss);
      footRail.position.set(sx * (W / 2 - 0.002), 0.084, 0);
      g.add(footRail);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.03, 0.52), blackGloss);
      topRail.position.set(sx * (W / 2 - 0.002), 0.322, -0.12);
      topRail.rotation.x = 0.37;
      g.add(topRail);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.44), brass);
      strip.position.set(sx * (W / 2 + 0.014), 0.086, 0);
      g.add(strip);
    }

    // piano inclinato interno e mazzo di carte con il dorso a vista
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(W - 0.08, 0.022, 0.92), blackGloss);
    ramp.position.set(0, 0.11, -0.02);
    ramp.rotation.x = 0.24;
    g.add(ramp);

    const edgeCan = document.createElement('canvas');
    edgeCan.width = 64;
    edgeCan.height = 128;
    const eg = edgeCan.getContext('2d');
    eg.fillStyle = '#ece6d8';
    eg.fillRect(0, 0, 64, 128);
    for (let y = 0; y < 128; y += 3) {
      eg.fillStyle = y % 6 ? 'rgba(110,96,74,0.35)' : 'rgba(255,255,255,0.5)';
      eg.fillRect(0, y, 64, 1);
    }
    const edgeTex = tex(edgeCan);
    edgeTex.wrapS = edgeTex.wrapT = THREE.RepeatWrapping;
    edgeTex.repeat.set(2, 2);
    const edgeMat = new THREE.MeshStandardMaterial({ map: edgeTex, roughness: 0.72 });
    const backMat = new THREE.MeshPhysicalMaterial({
      map: this.#backTexture(sic), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.45,
    });
    const stack = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.1, 0.78),
      [edgeMat, edgeMat, backMat, edgeMat, edgeMat, edgeMat],
    );
    stack.position.set(0, 0.23, -0.06);
    stack.rotation.x = 0.24;
    stack.castShadow = true;
    g.add(stack);
    const topCard = new THREE.Mesh(
      new THREE.BoxGeometry(0.57, 0.006, 0.8),
      [edgeMat, edgeMat, backMat, edgeMat, edgeMat, edgeMat],
    );
    topCard.position.set(0.005, 0.287, -0.045);
    topCard.rotation.x = 0.24;
    g.add(topCard);

    // peso scorrevole con pomello in ottone, visibile attraverso l'acrilico
    const weight = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.075, 0.14), blackGloss);
    weight.position.set(0, 0.355, -0.35);
    weight.rotation.x = 0.37;
    weight.castShadow = true;
    g.add(weight);
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.46, 20), brass);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(0, 0.405, -0.33);
    g.add(roller);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.055, 18), brass);
    knob.position.set(0, 0.445, -0.35);
    g.add(knob);

    // bocca di uscita: blocco nero, fessura, labbro e viti in ottone
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(W, 0.17, 0.085), blackGloss);
    mouth.position.set(0, 0.135, 0.505);
    mouth.castShadow = true;
    g.add(mouth);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.04), rubber);
    slot.position.set(0, 0.15, 0.548);
    g.add(slot);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.016, 0.11), brass);
    lip.position.set(0, 0.203, 0.535);
    lip.rotation.x = -0.18;
    lip.castShadow = true;
    g.add(lip);
    for (const sx of [-1, 1]) {
      const screw = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), brass);
      screw.position.set(sx * 0.275, 0.185, 0.55);
      g.add(screw);
    }

    // targhetta del tavolo sulla bocca
    const pc = document.createElement('canvas');
    pc.width = 256;
    pc.height = 72;
    const pg = pc.getContext('2d');
    const gr = pg.createLinearGradient(0, 0, 0, 72);
    gr.addColorStop(0, '#f0d27a');
    gr.addColorStop(0.5, '#b8892c');
    gr.addColorStop(1, '#7a5614');
    pg.fillStyle = gr;
    pg.fillRect(0, 0, 256, 72);
    pg.strokeStyle = 'rgba(60,35,10,0.65)';
    pg.lineWidth = 4;
    pg.strokeRect(4, 4, 248, 64);
    pg.fillStyle = '#2a1a08';
    pg.textAlign = 'center';
    pg.textBaseline = 'middle';
    pg.font = '900 34px Georgia, "Times New Roman", serif';
    pg.fillText('BIGBET365', 128, 38);
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.2, 0.056),
      new THREE.MeshStandardMaterial({ map: tex(pc), roughness: 0.32, metalness: 0.55, envMapIntensity: 0.9 }),
    );
    badge.position.set(-0.245, 0.09, 0.551);
    badge.rotation.y = -0.28;
    g.add(badge);

    g.position.copy(this.shoeBase);
    g.rotation.y = -0.35;
    this.scene.add(g);
  }

  /* ── croupier ────────────────────────────────────────────────────────── */

  #buildDealer() {
    const g = new THREE.Group();

    const skinTex = tex(skinCanvas());
    skinTex.wrapS = skinTex.wrapT = THREE.RepeatWrapping;
    skinTex.repeat.set(2, 2);
    const vestTex = tex(weaveCanvas({ step: 4, diagonal: true, dark: 'rgba(18,4,8,0.2)', light: 'rgba(255,200,208,0.06)' }));
    vestTex.wrapS = vestTex.wrapT = THREE.RepeatWrapping;
    vestTex.repeat.set(4, 3);
    const shirtTex = tex(weaveCanvas({ step: 3, diagonal: false, dark: 'rgba(110,100,88,0.10)', light: 'rgba(255,255,255,0.10)' }));
    shirtTex.wrapS = shirtTex.wrapT = THREE.RepeatWrapping;
    shirtTex.repeat.set(5, 5);
    const hairTex = tex(hairCanvas());
    hairTex.wrapS = hairTex.wrapT = THREE.RepeatWrapping;
    hairTex.repeat.set(2, 1);

    const M = {
      skin: new THREE.MeshPhysicalMaterial({
        color: 0xffffff, map: skinTex, bumpMap: skinTex, bumpScale: 0.012, vertexColors: true, roughness: 0.6, sheen: 0.05,
        sheenColor: new THREE.Color('#ffd2b4'), sheenRoughness: 0.6,
        clearcoat: 0.008, clearcoatRoughness: 0.55, envMapIntensity: 0.18,
      }),
      skinPlain: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color().setStyle('#dfad92'), map: skinTex, bumpMap: skinTex, bumpScale: 0.008, roughness: 0.58, sheen: 0.06,
        sheenColor: new THREE.Color('#ffd2b4'), sheenRoughness: 0.55, envMapIntensity: 0.22,
      }),
      skinShade: new THREE.MeshStandardMaterial({ color: new THREE.Color().setStyle('#b98b74'), roughness: 0.6 }),
      shirt: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color().setStyle('#f4f0e7'), map: shirtTex, bumpMap: shirtTex, bumpScale: 0.004, roughness: 0.8, sheen: 0.22,
        sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.8, envMapIntensity: 0.22,
      }),
      shirtDouble: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color().setStyle('#f4f0e7'), roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.22,
      }),
      vest: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color().setStyle('#4e0f1b'), map: vestTex, bumpMap: vestTex, bumpScale: 0.008, roughness: 0.78, sheen: 0.32,
        sheenColor: new THREE.Color('#9c2a3a'), sheenRoughness: 0.5, envMapIntensity: 0.18,
      }),
      lapel: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color().setStyle('#3c0a14'), roughness: 0.34, sheen: 0.9,
        sheenColor: new THREE.Color('#8e2135'), sheenRoughness: 0.3, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.5,
      }),
      vestTrim: new THREE.MeshStandardMaterial({ color: new THREE.Color().setStyle('#2f0811'), roughness: 0.6 }),
      bow: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color().setStyle('#1c0a10'), roughness: 0.36, sheen: 0.85,
        sheenColor: new THREE.Color('#8c2a3c'), sheenRoughness: 0.35, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.5,
      }),
      hair: new THREE.MeshPhysicalMaterial({
        color: 0xffffff, map: hairTex, roughness: 0.48, sheen: 0.42,
        sheenColor: new THREE.Color('#8a603e'), sheenRoughness: 0.42, clearcoat: 0.035, clearcoatRoughness: 0.5, envMapIntensity: 0.24,
      }),
      hairHi: new THREE.MeshStandardMaterial({
        color: new THREE.Color().setStyle('#8f6a48'), map: hairTex, roughness: 0.5, envMapIntensity: 0.2,
      }),
      brow: new THREE.MeshStandardMaterial({ color: new THREE.Color().setStyle('#2f1f16'), roughness: 0.78 }),
      lash: new THREE.MeshStandardMaterial({ color: new THREE.Color().setStyle('#1e120c'), roughness: 0.7 }),
      mouth: new THREE.MeshStandardMaterial({ color: new THREE.Color().setStyle('#7a3a3a'), roughness: 0.5 }),
      tear: new THREE.MeshStandardMaterial({ color: new THREE.Color().setStyle('#cc9084'), roughness: 0.45 }),
      gold: this.mat.brass,
      eye: new THREE.MeshPhysicalMaterial({
        map: tex(eyeCanvas()), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.0,
      }),
      badge: new THREE.MeshStandardMaterial({ map: tex(plaqueCanvas()), roughness: 0.32, metalness: 0.55, envMapIntensity: 0.9 }),
    };

    // ── busto: gilet avvolgente con profilo anatomico ──
    const vest = new THREE.Mesh(
      new THREE.LatheGeometry(TORSO_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 48),
      M.vest,
    );
    vest.scale.z = TORSO_Z;
    vest.castShadow = true;
    vest.receiveShadow = true;
    g.add(vest);

    // chiusura frontale, bottoni, targhetta
    const seamPts = [];
    for (let y = 1.268; y >= 0.86; y -= 0.045) seamPts.push(new THREE.Vector3(0, y, torsoFrontZ(y, 0) + 0.004));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPts), 24, 0.0042, 6), M.vestTrim));

    for (let i = 0; i < 4; i++) {
      const y = 1.21 - i * 0.1;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10), M.gold);
      b.scale.set(1, 1, 0.55);
      b.position.set(0, y, torsoFrontZ(y, 0) + 0.011);
      g.add(b);
    }

    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.027, 0.007), M.badge);
    badge.position.set(-0.15, 1.3, torsoFrontZ(1.3, -0.15) + 0.004);
    badge.rotation.y = -0.53;
    g.add(badge);

    // scollo a V della camicia, baveri satinati del gilet, taschino e fazzoletto
    const vShirt = new THREE.Mesh(vPatchGeometry(), M.shirtDouble);
    g.add(vShirt);
    for (const sx of [-1, 1]) g.add(new THREE.Mesh(lapelGeometry(sx), M.lapel));
    const ppx = 0.168, ppy = 1.208;
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.016, 0.006), M.vestTrim);
    pocket.position.set(ppx, ppy, torsoFrontZ(ppy, ppx) + 0.006);
    pocket.rotation.y = 0.44;
    g.add(pocket);
    const sqShape = new THREE.Shape();
    sqShape.moveTo(-0.034, 0);
    sqShape.lineTo(-0.012, 0.052);
    sqShape.lineTo(0.004, 0.02);
    sqShape.lineTo(0.02, 0.044);
    sqShape.lineTo(0.034, 0);
    sqShape.closePath();
    const square = new THREE.Mesh(new THREE.ShapeGeometry(sqShape), M.shirtDouble);
    square.position.set(ppx, ppy + 0.007, torsoFrontZ(ppy, ppx) + 0.011);
    square.rotation.y = 0.44;
    g.add(square);

    // catenella d'oro del taschino del gilet (dal bottone al taschino)
    {
      const chainPts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const x = 0.02 + (ppx - 0.02) * t;
        const y = 1.11 + (ppy - 1.11) * t - Math.sin(t * Math.PI) * 0.05;
        chainPts.push(new THREE.Vector3(x, y, torsoFrontZ(y, x) + 0.012));
      }
      const chain = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chainPts), 24, 0.0038, 6),
        M.gold,
      );
      chain.castShadow = true;
      g.add(chain);
    }

    // occhiello del bavero e spilla sul bavero sinistro
    const lapelPin = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 10), M.gold);
    lapelPin.position.set(-0.062, 1.415, torsoFrontZ(1.415, -0.062) + 0.014);
    g.add(lapelPin);

    // colletto della camicia: fascia e due punte ripiegate
    const collarBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.084, 0.044, 28, 1, true),
      M.shirtDouble,
    );
    collarBand.position.set(0, 1.528, -0.006);
    g.add(collarBand);
    // bordo superiore del colletto, per staccarlo dal collo
    const collarEdge = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.0048, 8, 28), M.shirtDouble);
    collarEdge.rotation.x = Math.PI / 2;
    collarEdge.position.set(0, 1.551, -0.006);
    g.add(collarEdge);
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.016);
    wingShape.lineTo(0.09, 0.008);
    wingShape.quadraticCurveTo(0.104, -0.012, 0.086, -0.036);
    wingShape.lineTo(0.026, -0.082);
    wingShape.quadraticCurveTo(0.006, -0.064, 0.004, -0.03);
    wingShape.closePath();
    const wingGeo = new THREE.ShapeGeometry(wingShape, 10);
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, M.shirtDouble);
      wing.position.set(sx * 0.022, 1.564, 0.07);
      wing.scale.x = sx;
      wing.rotation.set(-0.42, sx * 0.72, sx * 0.1);
      wing.castShadow = true;
      g.add(wing);
    }

    // farfallino in raso: due ali morbide estrose e nodo centrale
    const bowShape = new THREE.Shape();
    bowShape.moveTo(0.006, 0.012);
    bowShape.quadraticCurveTo(0.026, 0.044, 0.056, 0.038);
    bowShape.quadraticCurveTo(0.068, 0.022, 0.068, 0);
    bowShape.quadraticCurveTo(0.068, -0.022, 0.056, -0.038);
    bowShape.quadraticCurveTo(0.026, -0.044, 0.006, -0.012);
    bowShape.closePath();
    const bowWingGeo = new THREE.ExtrudeGeometry(bowShape, {
      depth: 0.009, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 10,
    });
    bowWingGeo.translate(0, 0, -0.0045);
    const bow = new THREE.Group();
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(bowWingGeo, M.bow);
      wing.scale.x = sx;
      wing.rotation.z = sx * -0.06;
      wing.castShadow = true;
      bow.add(wing);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 12), M.bow);
    knot.scale.set(0.82, 1.0, 0.7);
    knot.castShadow = true;
    bow.add(knot);
    bow.position.set(0, 1.478, torsoFrontZ(1.478, 0) + 0.014);
    bow.scale.setScalar(1.0);
    g.add(bow);

    // ── collo e testa scolpita ──
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.082, 0.27, 24), M.skinPlain);
    neck.position.set(0, 1.535, -0.012);
    g.add(neck);
    const neckBase = new THREE.Mesh(new THREE.SphereGeometry(0.082, 20, 14), M.skinPlain);
    neckBase.scale.set(1.05, 0.55, 1.0);
    neckBase.position.set(0, 1.575, -0.014);
    g.add(neckBase);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.63, 0);
    headPivot.rotation.x = 0.1;
    g.add(headPivot);

    const head = new THREE.Group();
    head.position.set(0, 0.13, 0.006);
    head.scale.setScalar(0.97);
    headPivot.add(head);

    const skull = new THREE.Mesh(sculptHeadGeometry(), M.skin);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    // occhi con palpebre, ciglia assottigliate, piega della palpebra e angolo interno
    const eyes = [];
    for (const sx of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(sx * 0.058, 0.021, 0.143);
      eye.scale.set(1.04, 0.9, 1);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0225, 32, 24), M.eye);
      eye.add(ball);
      const lidTop = new THREE.Mesh(new THREE.SphereGeometry(0.0244, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.4), M.skinPlain);
      lidTop.rotation.x = 0.44;
      eye.add(lidTop);
      const lidBot = new THREE.Mesh(new THREE.SphereGeometry(0.0244, 24, 14, 0, Math.PI * 2, Math.PI * 0.8, Math.PI * 0.2), M.skinPlain);
      lidBot.rotation.x = 0.22;
      eye.add(lidBot);
      // linea delle ciglia sulla palpebra superiore
      const lashCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.019 * sx, 0.001, 0.0155),
        new THREE.Vector3(-0.009 * sx, 0.009, 0.019),
        new THREE.Vector3(0, 0.012, 0.0208),
        new THREE.Vector3(0.009 * sx, 0.009, 0.019),
        new THREE.Vector3(0.02 * sx, 0.002, 0.0145),
      ]);
      eye.add(new THREE.Mesh(taperedTubeGeometry(lashCurve, 0.0018, 0.0022, 16, 5), M.lash));
      // piega sopra la palpebra
      const crease = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.018 * sx, 0.0135, 0.0135),
        new THREE.Vector3(0, 0.021, 0.0185),
        new THREE.Vector3(0.019 * sx, 0.0135, 0.0135),
      ]);
      eye.add(new THREE.Mesh(taperedTubeGeometry(crease, 0.001, 0.001, 10, 5), M.mouth));
      // angolo interno dell'occhio
      const tear = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 8, 6), M.tear);
      tear.position.set(-sx * 0.019, -0.001, 0.0142);
      eye.add(tear);
      head.add(eye);
      eyes.push(eye);
    }

    // sopracciglia: archi più sottili e naturali, leggermente più bassi
    const brows = [];
    for (const sx of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.02, 0.045, 0.173),
        new THREE.Vector3(sx * 0.04, 0.056, 0.166),
        new THREE.Vector3(sx * 0.062, 0.055, 0.154),
        new THREE.Vector3(sx * 0.083, 0.048, 0.138),
        new THREE.Vector3(sx * 0.097, 0.041, 0.123),
      ]);
      const brow = new THREE.Mesh(taperedTubeGeometry(curve, 0.0052, 0.0013, 26, 6), M.brow);
      brow.castShadow = true;
      head.add(brow);
      brows.push(brow);
    }

    // orecchie con padiglione
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 16), M.skinPlain);
      ear.scale.set(0.28, 0.8, 0.56);
      ear.position.set(sx * 0.141, 0.006, 0.0);
      ear.rotation.z = sx * -0.08;
      ear.castShadow = true;
      head.add(ear);
      const concha = new THREE.Mesh(new THREE.SphereGeometry(0.021, 14, 10), M.skinShade);
      concha.scale.set(0.28, 0.82, 0.48);
      concha.position.set(sx * 0.151, 0.01, 0.009);
      head.add(concha);
    }

    // capelli: calotta pettinata con riga laterale e ciuffo; crocchia sulla nuca
    const hair = new THREE.Mesh(hairGeometry(), M.hair);
    hair.castShadow = true;
    hair.receiveShadow = true;
    head.add(hair);
    // ciuffo laterale scolpito, per un taglio più naturale
    const sweep = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), M.hair);
    sweep.scale.set(1.02, 0.3, 0.56);
    sweep.position.set(-0.052, 0.152, 0.078);
    sweep.rotation.z = 0.22;
    sweep.rotation.x = -0.22;
    sweep.castShadow = true;
    head.add(sweep);
    // sottili ciocche chiare per texture
    for (let s = 0; s < 5; s++) {
      const sx = -1 + s * 0.5;
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.1, 0.185, 0.03),
        new THREE.Vector3(-0.04 + sx * 0.04, 0.215, 0.085 + sx * 0.015),
        new THREE.Vector3(0.07 + sx * 0.05, 0.188, 0.115 + sx * 0.012),
      ]);
      head.add(new THREE.Mesh(taperedTubeGeometry(c, 0.0022, 0.0007, 14, 4), M.hairHi));
    }
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16), M.hair);
    bun.scale.set(0.95, 0.82, 0.72);
    bun.position.set(0, 0.06, -0.186);
    bun.rotation.x = 0.32;
    bun.castShadow = true;
    head.add(bun);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.11, 8), M.gold);
    pin.position.set(0, 0.064, -0.211);
    pin.rotation.z = Math.PI / 2 + 0.18;
    head.add(pin);

    // ── braccia: spalla, gomito, polsino, gemello e mano con dita ──
    const makeArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.256, 1.355, -0.006);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.074, 22, 16), M.shirt);
      cap.castShadow = true;
      shoulder.add(cap);

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.21, 8, 16), M.shirt);
      upper.position.y = -0.148;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.295;
      shoulder.add(elbow);

      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 14), M.shirt);
      elbowCap.castShadow = true;
      elbow.add(elbowCap);
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.19, 8, 16), M.shirt);
      fore.position.y = -0.125;
      fore.castShadow = true;
      elbow.add(fore);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.052, 0.05, 20), M.shirt);
      cuff.position.y = -0.242;
      cuff.castShadow = true;
      elbow.add(cuff);
      const cufflink = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), M.gold);
      cufflink.position.set(side * 0.049, -0.242, 0.004);
      elbow.add(cufflink);

      const hand = new THREE.Group();
      hand.position.y = -0.295;
      // polso e palmo più anatomici
      const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12), M.skinPlain);
      wrist.scale.set(0.95, 0.78, 0.82);
      wrist.castShadow = true;
      hand.add(wrist);
      const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.039, 0.044, 6, 14), M.skinPlain);
      palm.scale.set(1.12, 1.0, 0.56);
      palm.position.y = -0.032;
      palm.castShadow = true;
      hand.add(palm);
      // dorso della mano con nocche morbide
      for (let k = 0; k < 4; k++) {
        const kn = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 10, 8), M.skinPlain);
        kn.position.set([-0.03, -0.01, 0.011, 0.03][k], -0.066, 0.012);
        hand.add(kn);
      }
      // dita in due falangi, leggermente arcuate verso il tavolo
      const flen = [0.05, 0.06, 0.056, 0.044];
      const fx = [-0.03, -0.01, 0.011, 0.03];
      const fingers = [];
      for (let f = 0; f < 4; f++) {
        const root = new THREE.Group();
        root.position.set(fx[f], -0.072, 0.004);
        const baseX = -0.08 - f * 0.015;
        root.rotation.x = baseX;
        root.rotation.z = side * (f - 1.5) * 0.025;
        const prox = new THREE.Mesh(new THREE.CapsuleGeometry(0.0112, flen[f] * 0.42, 5, 10), M.skinPlain);
        prox.position.y = -flen[f] * 0.27;
        prox.castShadow = true;
        root.add(prox);
        const tip = new THREE.Group();
        tip.position.y = -flen[f] * 0.52;
        const baseTip = -0.34;
        tip.rotation.x = baseTip;
        const dist = new THREE.Mesh(new THREE.CapsuleGeometry(0.0098, flen[f] * 0.34, 5, 10), M.skinPlain);
        dist.position.y = -flen[f] * 0.2;
        dist.castShadow = true;
        tip.add(dist);
        root.add(tip);
        hand.add(root);
        fingers.push({ root, tip, baseX, baseTip });
      }
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.036, 5, 10), M.skinPlain);
      thumb.position.set(-side * 0.047, -0.024, 0.016);
      thumb.rotation.set(-0.2, 0, -side * 0.85);
      thumb.castShadow = true;
      hand.add(thumb);
      elbow.add(hand);
      return { shoulder, elbow, hand, fingers };
    };
    const armL = makeArm(-1);
    const armR = makeArm(1);
    // postura naturale: avambracci appoggiati sul tavolo e mani distese sul panno
    armL.shoulder.rotation.set(-0.13, 0, 0.03);
    armL.elbow.rotation.x = -1.34;
    armL.hand.rotation.set(-0.08, 0, 0.06);
    armR.shoulder.rotation.set(-0.13, 0, -0.03);
    armR.elbow.rotation.x = -1.34;
    armR.hand.rotation.set(-0.08, 0, -0.06);
    g.add(armL.shoulder, armR.shoulder);

    // il croupier sta dietro il tavolo, in piedi, più vicino e in evidenza
    g.position.set(0, -1.82, -2.8);
    g.scale.setScalar(1.85);
    this.scene.add(g);

    this.dealer = {
      group: g, armL, armR, headPivot, head, eyes, brows,
      baseY: -1.82, blinkAt: 2.4, blinkT: 0, blinkDur: 0.16,
      look: 0, saccX: 0, saccY: 0, saccTX: 0, saccTY: 0, saccT: 0.4,
      lookPoint: new THREE.Vector3(0, 0.12, 0.35), reach: 0,
    };
  }

  /** Il croupier allunga il braccio verso il tavolo (quando pesca una carta). */
  dealerPulse() {
    this.dealPulse = 0.55;
  }

  /** Cinematica inversa a due ossa: porta la mano sul bersaglio (spazio locale del mazziere). */
  #solveArm(arm, side, target, bend) {
    const S = arm.shoulder.position;
    const L1 = 0.295, L2 = 0.295;
    _ikDir.subVectors(target, S);
    let d = _ikDir.length();
    const maxD = L1 + L2 - 0.006;
    if (d > maxD) { _ikDir.multiplyScalar(maxD / d); d = maxD; } else if (d < 1e-4) { _ikDir.set(0, -1, 0); d = 1e-4; }
    _ikDir.normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    _ikPole.copy(bend);
    _ikPole.addScaledVector(_ikDir, -_ikPole.dot(_ikDir));
    if (_ikPole.lengthSq() < 1e-6) _ikPole.set(side, -0.5, 0);
    _ikPole.normalize();
    _ikElbow.copy(S).addScaledVector(_ikDir, a).addScaledVector(_ikPole, h);
    // spalla: ruota la direzione di riposo del braccio (0,-1,0) verso il gomito
    _ikUpper.subVectors(_ikElbow, S).normalize();
    _ikQ1.setFromUnitVectors(_ikDown, _ikUpper);
    arm.shoulder.quaternion.copy(_ikQ1);
    // gomito: piega l'avambraccio verso la mano
    _ikHand.copy(S).addScaledVector(_ikDir, d);
    _ikFore.subVectors(_ikHand, _ikElbow).normalize();
    _ikQInv.copy(_ikQ1).invert();
    _ikFore.applyQuaternion(_ikQInv);
    _ikQ2.setFromUnitVectors(_ikDown, _ikFore);
    arm.elbow.quaternion.copy(_ikQ2);
  }

  /* ── roulette 3D ─────────────────────────────────────────────────────── */

  #buildWheel() {
    const g = new THREE.Group();
    g.position.set(0, 0.02, -1.42);

    // vasca in legno lucido
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.02, 0.9, 0.16, 64),
      new THREE.MeshPhysicalMaterial({ color: 0x3a1c0e, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.25, envMapIntensity: 0.9 }),
    );
    bowl.position.y = 0.02;
    bowl.castShadow = true;
    bowl.receiveShadow = true;
    g.add(bowl);

    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.058, 16, 72),
      new THREE.MeshPhysicalMaterial({ color: 0x4e2511, roughness: 0.26, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 0.9 }),
    );
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.11;
    lip.castShadow = true;
    g.add(lip);

    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.955, 0.014, 8, 72), this.mat.brass);
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 0.158;
    g.add(brassRing);

    // rotore che gira
    const rotor = new THREE.Group();
    rotor.position.y = 0.15;
    g.add(rotor);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.9, 96),
      new THREE.MeshPhysicalMaterial({
        map: tex(wheelCanvas()), roughness: 0.38, metalness: 0.05, clearcoat: 0.55, clearcoatRoughness: 0.22, envMapIntensity: 0.8,
      }),
    );
    disc.rotation.x = -Math.PI / 2;
    disc.receiveShadow = true;
    rotor.add(disc);

    // deflettori d'argento sulla pista
    const deflGeo = new THREE.OctahedronGeometry(0.036, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.35;
      const d = new THREE.Mesh(deflGeo, this.mat.silver);
      d.position.set(Math.cos(a) * 0.795, 0.04, Math.sin(a) * 0.795);
      d.scale.set(1, 0.55, 1);
      d.rotation.y = a;
      d.castShadow = true;
      rotor.add(d);
    }

    // mozzo, cupola, torretta e quattro razze
    const hubBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.41, 0.09, 44),
      new THREE.MeshPhysicalMaterial({ color: 0x6b3c18, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }),
    );
    hubBase.position.y = 0.045;
    hubBase.castShadow = true;
    rotor.add(hubBase);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2),
      this.mat.brass,
    );
    dome.position.y = 0.085;
    dome.scale.set(1, 0.48, 1);
    dome.castShadow = true;
    rotor.add(dome);

    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.11, 24), this.mat.brass);
    turret.position.y = 0.28;
    turret.castShadow = true;
    rotor.add(turret);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 22, 16), this.mat.brass);
    knob.position.y = 0.355;
    knob.castShadow = true;
    rotor.add(knob);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const spoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.28, 5, 10), this.mat.brass);
      spoke.position.set(Math.cos(a) * 0.17, 0.255, Math.sin(a) * 0.17);
      spoke.rotation.z = Math.PI / 2;
      spoke.rotation.y = -a;
      spoke.castShadow = true;
      rotor.add(spoke);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 10), this.mat.brass);
      tip.position.set(Math.cos(a) * 0.335, 0.255, Math.sin(a) * 0.335);
      tip.castShadow = true;
      rotor.add(tip);
    }

    // pallina d'avorio
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 26, 18),
      new THREE.MeshPhysicalMaterial({ color: 0xfbf7ea, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1 }),
    );
    ball.visible = false;
    ball.castShadow = true;
    g.add(ball);

    this.scene.add(g);
    this.wheelGroup = g;
    this.rotor = rotor;
    this.ballMesh = ball;
    this.wheel = { active: false, t: 0, duration: 3.4 };
  }

  spinWheel(pocket, duration = 3.4) {
    if (!this.wheel || !this.rotor) return;
    const idx = Math.max(0, WHEEL_ORDER.indexOf(Number(pocket)));
    const phi0 = this.rotor.rotation.y;
    const phiEnd = phi0 + Math.PI * 2 * 4.35;
    const beta = ((idx + 0.5) / WHEEL_ORDER.length) * Math.PI * 2;
    Object.assign(this.wheel, { active: true, t: 0, duration, phi0, phiEnd, ballEnd: beta - phiEnd, holdUntil: 0 });
    this.ballMesh.visible = true;
  }

  #updateWheel(dt) {
    const w = this.wheel;
    if (!w?.active) return;
    w.t += dt;
    const p = clamp01(w.t / w.duration);
    const e = easeOutQuart(p);
    this.rotor.rotation.y = lerp(w.phi0, w.phiEnd, e);

    // la pallina perde velocità, scende nella pista e rimbalza nella casella
    const settle = p > 0.82 ? Math.sin(((p - 0.82) / 0.18) * Math.PI) * 0.075 : 0;
    const bounce = p > 0.9 ? Math.abs(Math.sin(((p - 0.9) / 0.1) * Math.PI * 3)) * 0.025 * (1 - (p - 0.9) / 0.1) : 0;
    const radius = lerp(0.835, WHEEL_BALL_REST, easeOutCubic(p)) + settle;
    const angle = w.ballEnd + (1 - e) * Math.PI * 2 * 7;
    this.ballMesh.position.set(
      Math.cos(angle) * radius,
      0.2 + bounce,
      Math.sin(angle) * radius,
    );
    this.ballMesh.rotation.y += dt * 14;

    if (p >= 1) {
      w.active = false;
      w.holdUntil = this.time + 0.5; // resta un attimo sulla ruota prima di tornare indietro
      this.ballMesh.position.set(Math.cos(w.ballEnd) * WHEEL_BALL_REST, 0.2, Math.sin(w.ballEnd) * WHEEL_BALL_REST);
    }
  }

  /** Zoom sulla ruota mentre gira, poi ritorno alla vista del tavolo. */
  #updateCamera(dt) {
    const w = this.wheel;
    const target = w && (w.active || (w.holdUntil && this.time < w.holdUntil)) ? 1 : 0;
    if (Math.abs(this.camT - target) < 1e-4) { this.camT = target; return; }
    const speed = target === 1 ? 1 / 0.8 : 1 / 0.7;
    this.camT += Math.sign(target - this.camT) * Math.min(Math.abs(target - this.camT), dt * speed);
    const e = this.camT * this.camT * (3 - 2 * this.camT);
    this.camera.position.lerpVectors(this.camBase.pos, this.camZoom.pos, e);
    const look = new THREE.Vector3().lerpVectors(this.camBase.look, this.camZoom.look, e);
    this.camera.lookAt(look);
    if (this.winSpot?.visible) this.winSpot.scale.setScalar(1 + Math.sin(this.time * 6) * 0.12);
  }

  /* ── texture carte e fiches (in cache) ───────────────────────────────── */

  #faceTexture(card, sicilian) {
    if (!card || card.hidden) return this.#backTexture(sicilian);
    const key = `${sicilian ? 's' : 'f'}:${card.r}:${card.s}`;
    let t = this.faceTex.get(key);
    if (!t) {
      // carta ufficiale (scansione siciliana o mazzo francese) se disponibile
      const img = sicilian ? sicilianCardImage(card) : frenchCardImage(card);
      if (img) {
        t = new THREE.Texture(img);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        t.needsUpdate = true;
      } else {
        t = tex(sicilian ? sicilianFaceCanvas(card) : standardFaceCanvas(card));
      }
      this.faceTex.set(key, t);
    }
    return t;
  }

  #backTexture(sicilian) {
    const key = `back:${sicilian ? 's' : 'f'}`;
    let t = this.faceTex.get(key);
    if (!t) {
      // dorso reale del mazzo (siciliano Modiano o francese) se disponibile
      const img = sicilian ? sicilianBackImage() : frenchBackImage();
      if (img) {
        t = new THREE.Texture(img);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        t.needsUpdate = true;
      } else {
        t = tex(cardBackCanvas(sicilian));
      }
      this.faceTex.set(key, t);
    }
    return t;
  }

  #chipTextures(color, label) {
    const key = `${color}:${label}`;
    let t = this.chipTex.get(key);
    if (!t) {
      const { top, side } = chipCanvases(color, label);
      t = { top: tex(top), side: tex(side) };
      this.chipTex.set(key, t);
    }
    return t;
  }

  /* ── carte ───────────────────────────────────────────────────────────── */

  static #cardId(card) {
    return card && !card.hidden ? `${card.r}|${card.s}` : null;
  }

  #spawnCard(spec, sicilian, delay) {
    const hidden = !!spec.faceDown || !spec.card || spec.card.hidden;
    // le carte siciliane sono più strette (50x83,5 mm, rapporto 0,6)
    const w = sicilian ? 0.6 : 0.7;
    const h = 0.98;
    const geo = new THREE.BoxGeometry(w, h, 0.02);
    const side = new THREE.MeshStandardMaterial({ color: 0xf3eee2, roughness: 0.6 });
    const frontTex = this.#faceTexture(hidden ? null : spec.card, sicilian);
    const front = new THREE.MeshPhysicalMaterial({
      map: frontTex,
      emissive: 0xffffff,
      emissiveMap: frontTex,
      emissiveIntensity: 0.16,
      alphaTest: 0.35,
      roughness: 0.42,
      clearcoat: 0.35,
      clearcoatRoughness: 0.35,
      envMapIntensity: 0.5,
    });
    const back = new THREE.MeshPhysicalMaterial({
      map: this.#backTexture(sicilian),
      alphaTest: 0.35,
      roughness: 0.5,
      clearcoat: 0.3,
      clearcoatRoughness: 0.4,
      envMapIntensity: 0.4,
    });
    const mesh = new THREE.Mesh(geo, [side, side, side, side, front, back]);
    mesh.castShadow = true;
    const targetScale = CARD_SCALE * (spec.scale ?? 1);
    mesh.scale.setScalar(targetScale);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = spec.flat ?? 0;
    mesh.rotation.x = Math.PI / 2;
    mesh.position.copy(this.shoe);
    this.scene.add(mesh);

    return {
      mesh, front, back,
      key: spec.key,
      start: this.shoe.clone(),
      target: new THREE.Vector3(spec.pos.x, spec.pos.y, spec.pos.z),
      targetScale,
      flat: spec.flat ?? 0,
      delay,
      dur: 0.34,
      t: 0,
      anim: 'deal',
      faceDown: hidden,
      hidden,
      cardId: hidden ? null : Casino3D.#cardId(spec.card),
      rotX: Math.PI / 2,
      flipFrom: Math.PI / 2,
      flipTo: null,
      flipT: 0,
      flipDur: 0.5,
      startYaw: (spec.pos.x - this.shoe.x) * 0.22 + (spec.pos.z - this.shoe.z) * 0.08,
    };
  }

  #applyFace(entry, card, sicilian) {
    if (card && !card.hidden) {
      const t = this.#faceTexture(card, sicilian);
      entry.front.map = t;
      entry.front.emissiveMap = t;
      entry.front.needsUpdate = true;
      entry.hidden = false;
      entry.cardId = Casino3D.#cardId(card);
    }
  }

  /**
   * Sincronizza le carte sul tavolo con la lista richiesta.
   * Le carte nuove entrano dallo shoe una dopo l'altra; quelle che cambiano
   * da coperte a scoperte si girano; quelle non più richieste spariscono.
   */
  #disposeCard(entry) {
    this.scene.remove(entry.mesh);
    entry.mesh.geometry?.dispose?.();
    entry.front?.dispose?.();
    entry.back?.dispose?.();
    const i = this.anims.indexOf(entry);
    if (i >= 0) this.anims.splice(i, 1);
  }

  syncCards(specs, {
    sicilian = false, step = 0.17, startDelay = 0.06,
    flipStep = 0, flipAfter = 0, flipDur = 0.5, exit = 'collect',
  } = {}) {
    const seen = new Set();
    let added = 0;
    let flips = 0;

    for (const spec of specs) {
      seen.add(spec.key);
      const existing = this.cardMap.get(spec.key);
      if (!existing) {
        const delay = startDelay + added * step;
        const entry = this.#spawnCard(spec, sicilian, delay);
        this.cardMap.set(spec.key, entry);
        this.anims.push(entry);
        added += 1;
        continue;
      }

      existing.target.set(spec.pos.x, spec.pos.y, spec.pos.z);
      existing.targetScale = CARD_SCALE * (spec.scale ?? 1);
      if (spec.flat !== undefined) existing.flat = spec.flat;

      const wantDown = !!spec.faceDown || !spec.card || spec.card.hidden;
      const cid = wantDown ? null : Casino3D.#cardId(spec.card);
      // carta coperta (dorso a vista) che non mostra ancora la faccia
      const wasHidden = existing.hidden || existing.faceDown || existing.cardId === null;
      if (!wantDown && !wasHidden && existing.cardId !== cid) {
        // in questa posizione c'è una carta diversa (es. dopo una divisione):
        // la nuova carta entra dallo shoe come una carta appena servita
        this.#applyFace(existing, spec.card, sicilian);
        existing.faceDown = false;
        existing.delay = startDelay + added * step;
        existing.start.copy(this.shoe);
        existing.t = 0;
        existing.anim = 'deal';
        existing.rotX = Math.PI / 2;
        existing.flipTo = null;
        existing.mesh.position.copy(this.shoe);
        existing.mesh.scale.setScalar(existing.targetScale);
        added += 1;
      } else if (wantDown !== existing.faceDown || (!wantDown && (existing.hidden || existing.cardId !== cid))) {
        // la carta è già sul tavolo: si gira sul posto, senza tornare nello shoe
        existing.faceDown = wantDown;
        existing.flipFrom = existing.rotX;
        existing.flipTo = wantDown ? Math.PI / 2 : -Math.PI / 2;
        existing.flipT = 0;
        existing.flipDur = flipDur;
        const wait = existing.anim === 'deal' ? 0 : flipAfter + flips * flipStep;
        existing.delay = wait;
        existing.anim = 'flip';
        flips += 1;
        if (!wantDown) this.#applyFace(existing, spec.card, sicilian);
      } else if (!wantDown && existing.hidden) {
        this.#applyFace(existing, spec.card, sicilian);
      }
    }

    // Le carte che non servono più vengono raccolte dal mazziere (o rimosse).
    const exiting = [];
    for (const [key, entry] of [...this.cardMap]) {
      if (seen.has(key)) continue;
      this.cardMap.delete(key);
      exiting.push(entry);
    }
    exiting.forEach((entry, i) => {
      if (exit === 'collect' && this.game !== 'roulette') {
        entry.anim = 'collect';
        entry.t = 0;
        entry.delay = 0.04 + i * 0.05;
        entry.startPos = entry.mesh.position.clone();
        entry.startRotX = entry.rotX ?? entry.mesh.rotation.x;
        entry.startRotY = entry.mesh.rotation.y;
        entry.spinDir = i % 2 ? 1 : -1;
        entry.collectSide = entry.startPos.x >= 0 ? 1 : -1;
        entry.mesh.position.y = Math.max(entry.mesh.position.y, entry.target?.y ?? entry.startPos.y);
        entry.startPos.copy(entry.mesh.position);
      } else {
        this.#disposeCard(entry);
      }
    });

    if (!specs.length) this.pulseTimes.length = 0;
    return { added, flips, total: startDelay + added * step + (added ? 0.45 : 0) };
  }

  /* ── fiches ──────────────────────────────────────────────────────────── */

  #spawnChip(spec, delay) {
    const color = spec.color ?? 0xc0392b;
    const label = spec.label ?? CHIP_LABELS[color] ?? '';
    const texs = this.#chipTextures(color, label);
    const geo = new THREE.CylinderGeometry(0.18, 0.18, 0.065, 64);
    const sideMat = new THREE.MeshPhysicalMaterial({
      map: texs.side, roughness: 0.38, metalness: 0.06, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.65,
    });
    const topMat = new THREE.MeshPhysicalMaterial({
      map: texs.top, roughness: 0.3, metalness: 0.08, clearcoat: 0.45, clearcoatRoughness: 0.28, envMapIntensity: 0.9,
    });
    const bottomMat = new THREE.MeshStandardMaterial({ color, roughness: 0.65 });
    const mesh = new THREE.Mesh(geo, [sideMat, topMat, bottomMat]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const group = new THREE.Group();
    group.add(mesh);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.172, 0.012, 10, 56),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(1.25), roughness: 0.32, metalness: 0.18 }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.033;
    group.add(rim);

    const pos = new THREE.Vector3(spec.pos.x, spec.pos.y + 0.02, spec.pos.z);
    const start = new THREE.Vector3(
      pos.x + (Math.random() - 0.5) * 0.34,
      pos.y + 0.95,
      pos.z + 0.55 + Math.random() * 0.25,
    );
    group.position.copy(start);
    const startRot = Math.random() * Math.PI * 2;
    const tiltX = (Math.random() - 0.5) * 0.4;
    const tiltZ = (Math.random() - 0.5) * 0.4;
    group.rotation.set(tiltX, startRot, tiltZ);
    group.scale.setScalar(0.86);
    this.scene.add(group);

    const endRot = ((pos.x * 5.3 + pos.y * 9.7 + pos.z * 3.1) % 0.34) - 0.17;
    return {
      group, mesh, sideMat, topMat, bottomMat, color, label,
      key: spec.key,
      target: pos,
      start,
      startRot,
      spin: (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 3),
      tiltX, tiltZ, endRot,
      t: 0,
      delay,
      dur: 0.4,
      anim: 'drop',
    };
  }

  syncChips(specs, { step = 0.06, startDelay = 0.04 } = {}) {
    const seen = new Set();
    let added = 0;
    for (const spec of specs) {
      seen.add(spec.key);
      const existing = this.chipMap.get(spec.key);
      if (!existing) {
        const entry = this.#spawnChip(spec, startDelay + added * step);
        this.chipMap.set(spec.key, entry);
        this.anims.push(entry);
        added += 1;
        continue;
      }
      existing.target.set(spec.pos.x, spec.pos.y + 0.02, spec.pos.z);
      const color = spec.color ?? 0xc0392b;
      const label = spec.label ?? CHIP_LABELS[color] ?? '';
      if (existing.color !== color || existing.label !== label) {
        existing.color = color;
        existing.label = label;
        const texs = this.#chipTextures(color, label);
        existing.sideMat.map = texs.side;
        existing.topMat.map = texs.top;
        existing.sideMat.needsUpdate = true;
        existing.topMat.needsUpdate = true;
        existing.bottomMat.color.setHex(color);
      }
    }
    for (const [key, entry] of [...this.chipMap]) {
      if (seen.has(key)) continue;
      this.#removeChip(key, entry, false);
    }
  }

  /** Le fiches vincenti restano (keep), le altre volano verso il croupier. */
  clearChips({ toDealer = false, keep = [] } = {}) {
    const keepSet = new Set(keep);
    let moved = 0;
    for (const [key, entry] of [...this.chipMap]) {
      if (keepSet.has(key)) continue;
      this.#removeChip(key, entry, toDealer);
      if (toDealer) moved += 1;
    }
    if (toDealer && moved > 0) this.dealerPulse();
  }

  #removeChip(key, entry, toDealer) {
    this.chipMap.delete(key);
    if (toDealer) {
      entry.anim = 'exit';
      entry.t = 0;
      entry.delay = 0;
      entry.start = entry.group.position.clone();
      entry.startRot = entry.group.rotation.y;
      entry.exitSpin = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 4);
      entry.exitTo = new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.3, -2.55);
    } else {
      this.scene.remove(entry.group);
      entry.mesh.geometry.dispose();
      entry.sideMat.dispose();
      entry.topMat.dispose();
      entry.bottomMat.dispose();
      const i = this.anims.indexOf(entry);
      if (i >= 0) this.anims.splice(i, 1);
    }
  }

  /* ── aggiornamento per frame ─────────────────────────────────────────── */

  update(dt) {
    this.time += dt;

    for (const entry of [...this.anims]) {
      if (entry.mesh && !entry.group) {
        // carta
        if (entry.anim === 'idle') {
          const pos = entry.mesh.position;
          const k = Math.min(1, dt * 12);
          pos.x += (entry.target.x - pos.x) * k;
          pos.y += (entry.target.y - pos.y) * k;
          pos.z += (entry.target.z - pos.z) * k;
          const ts = entry.targetScale ?? CARD_SCALE;
          const cur = entry.mesh.scale.x;
          if (Math.abs(ts - cur) > 0.001) entry.mesh.scale.setScalar(cur + (ts - cur) * k);
          continue;
        }
        if (entry.delay > 0) { entry.delay -= dt; continue; }
        if (entry.anim === 'deal') {
          entry.t += dt;
          const p = clamp01(entry.t / entry.dur);
          // scivola dallo shoe con una leggera curva e rallenta sul panno
          const e = 1 - Math.pow(1 - p, 2.4);
          const pos = entry.mesh.position;
          pos.x = lerp(entry.start.x, entry.target.x, e);
          pos.z = lerp(entry.start.z, entry.target.z, e);
          const arc = 0.32 + Math.hypot(entry.target.x - entry.start.x, entry.target.z - entry.start.z) * 0.045;
          pos.y = lerp(entry.start.y, entry.target.y, e) + Math.sin(Math.PI * p) * arc;
          if (entry.faceDown) {
            entry.rotX = Math.PI / 2;
          } else {
            const fp = clamp01((p - 0.42) / 0.58);
            entry.rotX = lerp(Math.PI / 2, -Math.PI / 2, easeOutCubic(fp));
          }
          entry.mesh.rotation.x = entry.rotX;
          entry.mesh.rotation.y = entry.flat * e + (entry.startYaw ?? 0) * (1 - e) + Math.sin(Math.PI * p) * 0.08 * (1 - p);
          entry.mesh.scale.setScalar(entry.targetScale * (0.9 + 0.1 * easeOutCubic(clamp01(p * 1.6))));
          if (p >= 1) {
            entry.anim = 'idle';
            entry.mesh.position.copy(entry.target);
            entry.rotX = entry.faceDown ? Math.PI / 2 : -Math.PI / 2;
            entry.mesh.rotation.x = entry.rotX;
            entry.mesh.rotation.y = entry.flat;
            entry.mesh.scale.setScalar(entry.targetScale);
          }
        } else if (entry.anim === 'flip') {
          entry.flipT += dt / (entry.flipDur ?? 0.5);
          const p = clamp01(entry.flipT);
          // giro morbido: la carta si stacca dal panno a metà giro e ricade
          const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
          entry.rotX = lerp(entry.flipFrom, entry.flipTo, e);
          const lift = Math.sin(Math.PI * p);
          entry.mesh.rotation.x = entry.rotX;
          entry.mesh.rotation.y = entry.flat + lift * 0.13 * (entry.target.x > 0 ? -1 : 1);
          entry.mesh.position.x = entry.target.x - lift * 0.04 * (entry.target.x > 0 ? 1 : -1);
          entry.mesh.position.y = entry.target.y + lift * 0.2 + Math.sin(Math.min(1, p * 2.6) * Math.PI) * 0.035;
          entry.mesh.position.z = entry.target.z + lift * 0.08;
          if (p >= 1) {
            entry.anim = 'idle';
            entry.mesh.position.copy(entry.target);
            entry.mesh.rotation.y = entry.flat;
            entry.mesh.rotation.x = entry.flipTo;
            entry.rotX = entry.flipTo;
          }
        } else if (entry.anim === 'collect') {
          entry.t += dt / 0.55;
          const p = clamp01(entry.t);
          const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          const sp = entry.startPos;
          const side = entry.collectSide ?? 1;
          const pos = entry.mesh.position;
          pos.x = lerp(sp.x, side * 0.62, e);
          pos.z = lerp(sp.z, -2.3, e);
          pos.y = lerp(sp.y, 0.12, e) + Math.sin(Math.PI * p) * 0.4;
          entry.mesh.rotation.x = entry.startRotX + p * Math.PI * 2 * (entry.spinDir ?? 1);
          entry.mesh.rotation.y = entry.startRotY + p * 1.1 * (entry.spinDir ?? 1);
          entry.rotX = entry.mesh.rotation.x;
          entry.mesh.scale.setScalar(entry.targetScale * (1 - 0.6 * e));
          if (p >= 1) this.#disposeCard(entry);
        }
      } else if (entry.group) {
        // fiche
        if (entry.delay > 0) { entry.delay -= dt; continue; }
        if (entry.anim === 'drop') {
          entry.t += dt;
          const p = clamp01(entry.t / entry.dur);
          const e = 1 - Math.pow(1 - p, 2.2);
          const g = entry.group;
          g.position.x = lerp(entry.start.x, entry.target.x, e);
          g.position.z = lerp(entry.start.z, entry.target.z, e);
          if (p <= 0.72) {
            g.position.y = lerp(entry.start.y, entry.target.y, Math.pow(p / 0.72, 2));
          } else {
            const b = (p - 0.72) / 0.28;
            g.position.y = entry.target.y + Math.abs(Math.sin(b * Math.PI * 2)) * (1 - b) * 0.075;
          }
          g.rotation.y = lerp(entry.startRot + entry.spin, entry.endRot, e);
          g.rotation.x = lerp(entry.tiltX ?? 0, 0, Math.min(1, p * 1.6));
          g.rotation.z = lerp(entry.tiltZ ?? 0, 0, Math.min(1, p * 1.6));
          g.scale.setScalar(lerp(0.84, 1, Math.min(1, p * 2.2)));
          if (p >= 1) {
            entry.anim = 'idle';
            g.position.copy(entry.target);
            g.rotation.set(0, entry.endRot ?? 0, 0);
            g.scale.setScalar(1);
          }
        } else if (entry.anim === 'idle') {
          const g = entry.group;
          const k = Math.min(1, dt * 14);
          g.position.x += (entry.target.x - g.position.x) * k;
          g.position.y += (entry.target.y - g.position.y) * k;
          g.position.z += (entry.target.z - g.position.z) * k;
          g.rotation.x += (0 - g.rotation.x) * k;
          g.rotation.y += ((entry.endRot ?? 0) - g.rotation.y) * k;
          g.rotation.z += (0 - g.rotation.z) * k;
        } else if (entry.anim === 'exit') {
          entry.t += dt / 0.42;
          const p = clamp01(entry.t);
          const e = easeOutCubic(p);
          const g = entry.group;
          g.position.x = lerp(entry.start.x, entry.exitTo.x, e);
          g.position.z = lerp(entry.start.z, entry.exitTo.z, e);
          g.position.y = lerp(entry.start.y, entry.exitTo.y, e) + Math.sin(Math.PI * p) * 0.62;
          g.rotation.y = (entry.startRot ?? 0) + (entry.exitSpin ?? 0) * p;
          g.scale.setScalar(1 - p * 0.45);
          if (p >= 1) {
            this.scene.remove(g);
            entry.mesh.geometry.dispose();
            entry.sideMat.dispose();
            entry.topMat.dispose();
            entry.bottomMat.dispose();
            const i = this.anims.indexOf(entry);
            if (i >= 0) this.anims.splice(i, 1);
          }
        }
      }
    }

    // croupier: segue le carte con sguardo, postura e braccio (cinematica inversa)
    if (this.dealer) {
      const d = this.dealer;
      this.dealPulse = Math.max(0, this.dealPulse - dt);
      const nod = this.dealPulse > 0 ? Math.sin((1 - this.dealPulse / 0.55) * Math.PI) : 0;
      const t = this.time;
      const g = d.group;

      // 1) Cosa sta facendo: carte in volo, carte che si girano, raccolta o fiches
      let action = null;
      let lookAt = null;
      let wantReach = 0;
      let dealE = null, flipE = null, pendDeal = null, pendFlip = null, collE = null;
      let pendD = 9;
      let chipSum = null, chipN = 0;
      for (const e of this.anims) {
        if (e.group) {
          if (e.anim === 'exit') {
            if (!chipSum) chipSum = new THREE.Vector3();
            chipSum.add(e.group.position);
            chipN += 1;
          }
          continue;
        }
        if (!e.mesh) continue;
        if (e.anim === 'deal') {
          if (e.delay > 0) { if (e.delay < pendD) { pendD = e.delay; pendDeal = e; pendFlip = null; } }
          else if (!dealE || e.t > dealE.t) dealE = e;
        } else if (e.anim === 'flip') {
          if (e.delay > 0) { if (e.delay < pendD) { pendD = e.delay; pendFlip = e; pendDeal = null; } }
          else if (!flipE || e.flipT < flipE.flipT) flipE = e;
        } else if (e.anim === 'collect' && !(e.delay > 0)) {
          if (!collE || e.t > collE.t) collE = e;
        }
      }
      if (dealE) {
        // accompagna la carta appena partita dallo shoe fino al panno
        action = _dealerAct.copy(dealE.mesh.position);
        lookAt = _dealerLookT.copy(dealE.target);
        wantReach = 0.95;
      } else if (flipE) {
        // tocca il bordo della carta che si sta girando
        action = _dealerAct.copy(flipE.target);
        action.y += 0.05;
        action.z += 0.16;
        lookAt = _dealerLookT.copy(flipE.mesh.position);
        wantReach = 0.8;
      } else if (pendDeal && pendD < 0.3) {
        // mano pronta sulla bocca dello shoe
        action = _dealerAct.copy(this.shoe);
        lookAt = _dealerLookT.copy(pendDeal.target);
        wantReach = 0.75;
      } else if (pendFlip && pendD < 0.2) {
        action = _dealerAct.copy(pendFlip.target);
        action.z += 0.16;
        lookAt = _dealerLookT.copy(pendFlip.target);
        wantReach = 0.6;
      } else if (collE) {
        action = _dealerAct.copy(collE.mesh.position);
        lookAt = _dealerLookT.copy(collE.mesh.position);
        wantReach = 0.5;
      } else if (chipN > 0) {
        action = _dealerAct.copy(chipSum).multiplyScalar(1 / chipN);
        lookAt = _dealerLookT.copy(action);
        wantReach = 0.35;
      } else if (this.game === 'roulette' && this.wheel && (this.wheel.active || (this.wheel.holdUntil && t < this.wheel.holdUntil))) {
        lookAt = _dealerLookT.set(0, 0.2, -1.42);
        wantReach = 0.12;
      } else {
        // a riposo lo sguardo spazia sul tavolo
        lookAt = _dealerLookT.set(
          Math.sin(t * 0.33) * 1.05 + Math.sin(t * 0.71 + 1.3) * 0.25,
          0.12,
          0.25 + Math.cos(t * 0.41) * 0.35,
        );
      }

      // 2) Inseguimento morbido di sguardo e braccio
      d.lookPoint.lerp(lookAt, 1 - Math.exp(-dt * 6.5));
      d.reach += (wantReach - d.reach) * (1 - Math.exp(-dt * 11));
      d.look += ((wantReach > 0.12 ? 1 : 0) - d.look) * Math.min(1, dt * 5);

      // 3) Postura: busto che si china e ruota verso l'azione, respiro e peso
      const sx = Math.max(-1, Math.min(1, d.lookPoint.x / 2.6));
      const fwd = Math.max(0, Math.min(1, (d.lookPoint.z + 1.8) / 2.2));
      const lean = d.reach;
      g.position.set(
        sx * 0.14 * lean + Math.sin(t * 0.4) * 0.006,
        d.baseY + Math.sin(t * 1.22) * 0.009,
        -2.8 + fwd * 0.3 * lean,
      );
      g.rotation.set(
        0.01 + fwd * 0.085 * lean + Math.sin(t * 0.6) * 0.004,
        sx * 0.24 * (0.3 + 0.7 * lean) + Math.sin(t * 0.31) * 0.018,
        -sx * 0.06 * lean + Math.sin(t * 0.4) * 0.01,
      );

      // 4) Braccia: cinematica inversa a due ossa verso il punto d'azione
      _dealerInv.copy(g.quaternion).invert();
      const toLocal = (world, out) => out.copy(world).sub(g.position).applyQuaternion(_dealerInv).divideScalar(g.scale.x);
      const restR = _dealerRestR.set(0.286, 0.993 + Math.sin(t * 1.22 + 0.4) * 0.004, 0.281);
      const restL = _dealerRestL.set(-0.286, 0.993 + Math.sin(t * 1.22 + 0.2) * 0.004, 0.281);
      let targetR = restR;
      if (action) {
        const aLocal = toLocal(action, _dealerActL);
        const dir = _dealerDir.subVectors(aLocal, d.armR.shoulder.position);
        if (dir.lengthSq() > 1e-6) dir.normalize();
        const reachP = _dealerReachP.copy(d.armR.shoulder.position).addScaledVector(dir, 0.555);
        targetR = restR.lerp(reachP, Math.min(1, d.reach));
      }
      const targetL = _dealerRestL2.copy(restL);
      targetL.x += sx * 0.03 * lean;
      targetL.z += fwd * 0.03 * lean;
      this.#solveArm(d.armR, 1, targetR, _dealerBendR.set(0.32, -0.56, -0.76));
      this.#solveArm(d.armL, -1, targetL, _dealerBendL.set(-0.32, -0.56, -0.76));
      const grip = d.reach * (0.78 + 0.22 * Math.sin(t * 7.5));
      d.armR.hand.rotation.x = lerp(-0.08, -0.36, d.reach) + Math.sin(t * 1.22) * 0.01;
      d.armR.hand.rotation.z = -0.06 * (1 - d.reach);
      d.armL.hand.rotation.x = -0.08 + Math.sin(t * 1.22 + 0.3) * 0.008;
      d.armL.hand.rotation.z = 0.06;
      for (const f of d.armR.fingers) {
        f.root.rotation.x = f.baseX - 0.5 * grip;
        f.tip.rotation.x = f.baseTip - 0.55 * grip;
      }
      for (const f of d.armL.fingers) {
        f.root.rotation.x = f.baseX - 0.08 * d.reach;
        f.tip.rotation.x = f.baseTip - 0.1 * d.reach;
      }

      // 5) Testa: guarda il punto d'azione (o spazia a riposo)
      const lLocal = toLocal(d.lookPoint, _dealerLookL);
      const relX = lLocal.x - d.headPivot.position.x;
      const relY = lLocal.y - (d.headPivot.position.y + 0.12);
      const relZ = lLocal.z - d.headPivot.position.z;
      const desYaw = Math.max(-0.6, Math.min(0.6, Math.atan2(relX, Math.max(0.25, relZ))));
      const desPitch = Math.max(-0.08, Math.min(0.6, Math.atan2(-relY, Math.hypot(relX, relZ))));
      const restYaw = Math.sin(t * 0.33) * 0.11 + Math.sin(t * 0.71 + 1.7) * 0.025;
      const restPitch = 0.12 + Math.sin(t * 0.27 + 0.8) * 0.03;
      const yaw = restYaw + (desYaw - restYaw) * d.look;
      const pitch = restPitch + (desPitch - restPitch) * d.look;
      d.headPivot.rotation.y = yaw;
      d.headPivot.rotation.x = pitch + nod * 0.06 + Math.sin(t * 1.22) * 0.005;
      d.headPivot.rotation.z = -yaw * 0.1 + Math.sin(t * 0.5) * 0.012;

      // 6) Occhi: saccadi e inseguimento dell'azione
      d.saccT -= dt;
      if (d.saccT <= 0) {
        d.saccT = 0.5 + Math.random() * 1.4;
        d.saccTX = (Math.random() - 0.5) * 0.18;
        d.saccTY = (Math.random() - 0.5) * 0.08;
      }
      d.saccX += (d.saccTX - d.saccX) * Math.min(1, dt * 16);
      d.saccY += (d.saccTY - d.saccY) * Math.min(1, dt * 16);
      const eyeYaw = Math.max(-0.32, Math.min(0.32, yaw * 0.55 + d.saccX * 0.6 + Math.sin(t * 0.37) * 0.015));
      const eyePitch = Math.max(-0.2, Math.min(0.26, 0.02 + pitch * 0.38 + d.saccY * 0.6));
      for (const e of d.eyes) {
        e.rotation.y = eyeYaw;
        e.rotation.x = eyePitch;
      }

      // 7) Sopracciglia: si alzano quando il mazziere agisce
      if (d.brows) {
        const by = d.reach * 0.004 + nod * 0.002;
        for (const b of d.brows) b.position.y = by;
      }

      // battito di ciglia (più frequente durante il gesto)
      if (t > d.blinkAt) {
        d.blinkT = d.blinkDur;
        d.blinkAt = t + (d.reach > 0.3 ? 1.6 : 2.4) + Math.random() * (d.reach > 0.3 ? 1.6 : 3.4);
      }
      if (d.blinkT > 0) {
        d.blinkT -= dt;
        const p = Math.min(1, Math.max(0, d.blinkT / d.blinkDur));
        const k = 1 - 0.92 * Math.pow(Math.sin(p * Math.PI), 0.7);
        for (const e of d.eyes) e.scale.y = k;
      } else {
        for (const e of d.eyes) e.scale.y = 1;
      }
    }

    this.#updateWheel(dt);
    if (this.wheel) this.#updateCamera(dt);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    for (const entry of this.anims) {
      if (entry.mesh && !entry.group) {
        entry.mesh.geometry?.dispose?.();
        entry.front?.dispose?.();
        entry.back?.dispose?.();
      }
      if (entry.group) {
        entry.mesh?.geometry?.dispose?.();
        entry.sideMat?.dispose?.();
        entry.topMat?.dispose?.();
        entry.bottomMat?.dispose?.();
      }
    }
    this.anims = [];
    this.cardMap.clear();
    this.chipMap.clear();
    for (const t of this.faceTex.values()) t.dispose();
    this.faceTex.clear();
    for (const t of this.chipTex.values()) { t.top.dispose(); t.side.dispose(); }
    this.chipTex.clear();
    this.scene.traverse((o) => {
      o.geometry?.dispose?.();
      if (Array.isArray(o.material)) o.material.forEach((m) => { m.map?.dispose?.(); m.dispose?.(); });
      else { o.material?.map?.dispose?.(); o.material?.dispose?.(); }
    });
    this.renderer.dispose();
    this.canvas.remove();
  }
}

/* ── croupier: geometria scolpita e profilo del busto ─────────────────── */

const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const gauss = (d, w) => Math.exp(-(d * d) / (w * w));

// profilo del busto (raggio x, quota y): fianchi, vita, petto, spalle, collo
const TORSO_PROFILE = [
  [0.235, 0.84], [0.25, 0.92], [0.242, 1.02], [0.24, 1.12], [0.252, 1.22],
  [0.27, 1.32], [0.288, 1.4], [0.28, 1.46], [0.238, 1.505], [0.165, 1.535],
  [0.105, 1.55], [0.09, 1.575],
];
const TORSO_Z = 0.68;

function torsoRadius(y) {
  const p = TORSO_PROFILE;
  if (y <= p[0][1]) return p[0][0];
  for (let i = 1; i < p.length; i++) {
    if (y <= p[i][1]) {
      const t = (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1]);
      return p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t;
    }
  }
  return p[p.length - 1][0];
}

// z della superficie frontale del busto nella posizione (x, y)
function torsoFrontZ(y, x) {
  const r = torsoRadius(y);
  return TORSO_Z * Math.sqrt(Math.max(0, r * r - x * x));
}

// scollo a V della camicia, adagiato sulla curva del petto
function vPatchGeometry() {
  const yTop = 1.5, yBot = 1.262, wTop = 0.062, cols = 6, rows = 10;
  const positions = [], indices = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const y = yTop + (yBot - yTop) * t;
    const hw = wTop * (1 - t) + 0.002;
    for (let c = 0; c <= cols; c++) {
      const x = -hw + (2 * hw * c) / cols;
      positions.push(x, y, torsoFrontZ(y, x) + 0.006);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// testa umana scolpita: sfera deformata con fronte, orbite, naso, guance,
// labbra, mento e mascella; i colori sono dipinti per vertice
function sculptHeadGeometry() {
  const geo = new THREE.SphereGeometry(1, 112, 84);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const base = new THREE.Color().setStyle('#dba98f');
  const cTmp = new THREE.Color();
  const cCheek = new THREE.Color().setStyle('#dc8b76');
  const cLip = new THREE.Color().setStyle('#a3585a');
  const cLipLight = new THREE.Color().setStyle('#ba7270');
  const cNose = new THREE.Color().setStyle('#e8a690');
  const cNostril = new THREE.Color().setStyle('#7d4a3b');
  const cUnderEye = new THREE.Color().setStyle('#c79a86');
  const cStubble = new THREE.Color().setStyle('#b59a89');
  const cLidShade = new THREE.Color().setStyle('#cb9d88');
  const cMouthLine = new THREE.Color().setStyle('#5f2e2e');

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const nx = v.x, ny = v.y, nz = v.z;
    const ax = Math.abs(nx);
    const front = sstep(0.14, 0.72, nz);
    const softFront = sstep(-0.1, 0.58, nz);

    // fronte e tempie
    const forehead = 0.022 * gauss(ny - 0.5, 0.22) * gauss(nx, 0.42) * front;
    const temple = -0.024 * gauss(ax - 0.68, 0.12) * gauss(ny - 0.28, 0.16);
    // arcata sopraccigliare, orbite e palpebra
    const brow = 0.042 * gauss(ny - 0.255, 0.05) * front * (1 - 0.4 * gauss(ax - 0.52, 0.2));
    const socket = -0.052 * gauss(ax - 0.36, 0.105) * gauss(ny - 0.105, 0.075) * front;
    const lid = 0.02 * gauss(ax - 0.36, 0.1) * gauss(ny - 0.185, 0.038) * front;
    // naso: ponte, punta, narici
    const bridge = 0.062 * gauss(nx, 0.052) * gauss(ny + 0.02, 0.17) * front;
    const tip = 0.098 * gauss(nx, 0.055) * gauss(ny + 0.15, 0.06) * front;
    const alae = 0.05 * gauss(ax - 0.06, 0.028) * gauss(ny + 0.168, 0.032) * front;
    const nostril = -0.028 * gauss(ax - 0.041, 0.018) * gauss(ny + 0.208, 0.018) * front;
    // guance e zigomi
    const cheekbone = 0.014 * gauss(ax - 0.5, 0.115) * gauss(ny + 0.02, 0.09) * softFront;
    const cheeks = 0.014 * gauss(ax - 0.36, 0.13) * gauss(ny + 0.24, 0.12) * front;
    const fold = -0.013 * gauss(ax - 0.215, 0.03) * gauss(ny + 0.29, 0.09) * front;
    // philtrum, labbra (angoli lievemente sollevati), mento
    const my = ny + 0.435 + 0.022 * sstep(0.055, 0.17, ax);
    const philtrum = -0.013 * gauss(nx, 0.026) * gauss(my + 0.125, 0.045) * front;
    const upLip = 0.03 * gauss(nx, 0.135) * gauss(my + 0.05, 0.03) * front
      - 0.01 * gauss(nx, 0.03) * gauss(my + 0.067, 0.016) * front;
    const mouthCut = -0.04 * gauss(nx, 0.14) * gauss(my, 0.018) * front;
    const lowLip = 0.04 * gauss(nx, 0.125) * gauss(my - 0.055, 0.033) * front;
    const chin = 0.052 * gauss(nx, 0.13) * gauss(ny + 0.62, 0.1) * front;
    const jaw = 0.02 * gauss(ax - 0.46, 0.09) * gauss(ny + 0.46, 0.1) * softFront;

    const r = 1 + forehead + temple + brow + socket + lid + bridge + tip + alae + nostril
      + cheekbone + cheeks + fold + philtrum + upLip + mouthCut + lowLip + chin + jaw;
    // viso più stretto in basso (mascella affusolata)
    const sx = 1 - (ny < 0 ? 0.3 * Math.pow(-ny, 1.6) : 0);
    const sz = 1 - 0.04 * Math.max(0, ny);
    pos.setXYZ(i, nx * r * 0.137 * sx, ny * r * 0.204, nz * r * sz * 0.176);

    // colori
    cTmp.copy(base);
    cTmp.lerp(cLidShade, 0.12 * gauss(ax - 0.36, 0.1) * gauss(ny - 0.2, 0.035) * front);
    cTmp.lerp(cUnderEye, 0.1 * gauss(ax - 0.35, 0.09) * gauss(ny + 0.03, 0.04) * front);
    cTmp.lerp(cCheek, 0.16 * gauss(ax - 0.42, 0.14) * gauss(ny + 0.16, 0.12) * front);
    const lipMask = Math.min(1,
      0.72 * gauss(nx, 0.13) * gauss(my + 0.05, 0.033) * front
      + 0.72 * gauss(nx, 0.125) * gauss(my - 0.055, 0.036) * front);
    cTmp.lerp(cLip, lipMask);
    cTmp.lerp(cLipLight, 0.3 * lipMask * gauss(my - 0.06, 0.02) * front);
    cTmp.lerp(cMouthLine, Math.min(1, 0.8 * gauss(nx, 0.14) * gauss(my, 0.02) * front));
    cTmp.lerp(cNose, 0.16 * gauss(nx, 0.055) * gauss(ny + 0.15, 0.06) * front);
    cTmp.lerp(cNostril, 0.65 * gauss(ax - 0.041, 0.016) * gauss(ny + 0.206, 0.014) * front);
    cTmp.multiplyScalar(1 - 0.06 * gauss(ax - 0.36, 0.11) * gauss(ny - 0.105, 0.08) * front);
    cTmp.lerp(cStubble, 0.075 * sstep(-0.48, -0.86, ny) * sstep(-0.12, 0.5, nz));
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// capelli: calotta aderente su tutta la testa con attaccatura naturale
// (fronte, tempie, sopra le orecchie, nuca), basette, riga laterale e ciuffo
function hairGeometry() {
      const geo = new THREE.SphereGeometry(1, 144, 96);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const partAz = 0.56; // riga laterale più marcata
  // profilo dell'attaccatura: angolo azimutale → elevazione del bordo capelli
  const HL = [
    [0, 0.63], [0.36, 0.62], [0.7, 0.67], [1.05, 0.31], [1.32, 0.42],
    [1.9, 0.42], [2.3, 0.1], [2.8, -0.1], [Math.PI, -0.12],
  ];
  const hlAt = (a) => {
    for (let i = 1; i < HL.length; i++) {
      if (a <= HL[i][0]) {
        const t = sstep(HL[i - 1][0], HL[i][0], a);
        return HL[i - 1][1] + (HL[i][1] - HL[i - 1][1]) * t;
      }
    }
    return HL[HL.length - 1][1];
  };
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const nx = v.x, ny = v.y, nz = v.z;
    const az = Math.atan2(nx, nz);
    const el = Math.asin(Math.max(-1, Math.min(1, ny)));
    const a = Math.abs(az);
    let hl = hlAt(a);
    // basetta davanti all'orecchio, più corta e naturale
    hl -= 0.2 * gauss(a - 1.3, 0.045);
    let r;
    if (el < hl) {
      r = 0.8;
    } else {
      const tE = Math.min(1, (el - hl) / 0.14);
      const edge = tE * tE * (3 - 2 * tE);
      r = 0.8 + 0.29 * edge + 0.1 * sstep(0.5, 1.25, el);
      // volume asimmetrico: ciuffo alto pettinato di lato, parte opposta alla riga
      const body = sstep(0, 0.4, el - hl);
      const side = 0.5 + 0.5 * Math.max(-1, Math.min(1, -az / 0.95));
      const frontK = Math.max(0, Math.cos(az * 0.72));
      r += 0.09 * body * (0.22 + 0.78 * side) * frontK * frontK;
      // riga laterale incisa e solco verso la nuca
      r -= 0.034 * gauss(az - partAz, 0.045) * body;
      r -= 0.016 * gauss(az - partAz - 0.55, 0.3) * body * sstep(0.6, 1.2, el);
      // solchi delle ciocche pettinate
      r += 0.009 * Math.sin(az * 34 + el * 6) * edge;
      r += 0.004 * Math.sin(az * 15 - el * 9) * edge;
    }
    const forward = 0.014 * sstep(0.45, 1.15, el) * Math.max(0, Math.cos(az));
    pos.setXYZ(i, nx * r * 0.138, ny * r * 0.206, nz * r * 0.178 + forward);
  }
  geo.computeVertexNormals();
  return geo;
}

// iride, pupilla e riflesso disegnati sulla sclera (mappa sferica: davanti a u=0.25)
function eyeCanvas() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  // sclera con ombra sulle palpebre
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#b9b0a6');
  grad.addColorStop(0.22, '#ece6dd');
  grad.addColorStop(0.55, '#f6f2eb');
  grad.addColorStop(0.8, '#ece5db');
  grad.addColorStop(1, '#c7beb3');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 128);
  const cx = 64, cy = 64;
  // iride
  const iris = g.createRadialGradient(cx, cy, 4, cx, cy, 22);
  iris.addColorStop(0, '#1f1008');
  iris.addColorStop(0.3, '#4f2e15');
  iris.addColorStop(0.62, '#6b4520');
  iris.addColorStop(0.86, '#4c2c13');
  iris.addColorStop(1, '#1a0d06');
  g.fillStyle = iris;
  g.beginPath();
  g.arc(cx, cy, 21, 0, Math.PI * 2);
  g.fill();
  // fibre dell'iride
  let seed = 11;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2;
    const r0 = 8 + rnd() * 2.5, r1 = 13.5 + rnd() * 4;
    g.strokeStyle = rnd() > 0.5 ? 'rgba(166,118,66,0.35)' : 'rgba(30,15,8,0.35)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    g.stroke();
  }
  // anello limbale e pupilla
  g.strokeStyle = 'rgba(14,7,4,0.9)';
  g.lineWidth = 2.4;
  g.beginPath();
  g.arc(cx, cy, 20.5, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#060403';
  g.beginPath();
  g.arc(cx, cy, 8.8, 0, Math.PI * 2);
  g.fill();
  // riflessi
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  g.arc(cx - 7, cy - 7, 4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.beginPath();
  g.arc(cx + 6, cy + 6, 2.2, 0, Math.PI * 2);
  g.fill();
  // ombra della palpebra superiore
  const sh = g.createLinearGradient(0, 28, 0, 58);
  sh.addColorStop(0, 'rgba(60,35,25,0.35)');
  sh.addColorStop(1, 'rgba(60,35,25,0)');
  g.fillStyle = sh;
  g.fillRect(36, 28, 56, 30);
  return c;
}

// texture: pelle con micro-variazioni (pori e macchie morbide)
function skinCanvas() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const img = g.createImageData(256, 256);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = 238 + Math.round((rnd() - 0.5) * 14);
    d[i] = v;
    d[i + 1] = v - 3;
    d[i + 2] = v - 6;
    d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 256, y = rnd() * 256, r = 6 + rnd() * 22;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rnd() > 0.5 ? 'rgba(190,140,115,0.10)' : 'rgba(255,235,220,0.08)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

// texture: tessuto (trama diagonale per la lana, rigata per il cotone)
function weaveCanvas({ step = 4, diagonal = true, dark = 'rgba(20,4,8,0.30)', light = 'rgba(255,255,255,0.08)' } = {}) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f4f4';
  g.fillRect(0, 0, 128, 128);
  g.lineWidth = 1;
  if (diagonal) {
    for (let i = -128; i < 256; i += step) {
      g.strokeStyle = (Math.floor(i / step) & 1) ? dark : light;
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 128, 128);
      g.stroke();
    }
  } else {
    for (let y = 0; y < 128; y += step) {
      g.strokeStyle = (Math.floor(y / step) & 1) ? dark : light;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(128, y);
      g.stroke();
    }
    for (let x = 0; x < 128; x += step * 2) {
      g.strokeStyle = dark;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 128);
      g.stroke();
    }
  }
  return c;
}

// texture: capelli con ciocche chiare e scure
function hairCanvas() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#1e140e';
  g.fillRect(0, 0, 256, 256);
  let seed = 23;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 420; i++) {
    const x = rnd() * 256, y0 = rnd() * 256, len = 40 + rnd() * 160;
    g.strokeStyle = rnd() > 0.5
      ? `rgba(58,40,27,${0.08 + rnd() * 0.14})`
      : `rgba(6,4,2,${0.10 + rnd() * 0.2})`;
    g.lineWidth = 0.5 + rnd() * 1.0;
    g.beginPath();
    g.moveTo(x, y0);
    g.bezierCurveTo(
      x + (rnd() - 0.5) * 10, y0 + len * 0.35,
      x + (rnd() - 0.5) * 14, y0 + len * 0.7,
      x + (rnd() - 0.5) * 8, y0 + len,
    );
    g.stroke();
  }
  return c;
}

// tubo con raggio che si assottiglia (sopracciglia, ciglia, pieghe)
function taperedTubeGeometry(curve, r0, r1, tubular = 22, radial = 6) {
  const frames = curve.computeFrenetFrames(tubular, false);
  const positions = [];
  const normals = [];
  const indices = [];
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const rad = r0 + (r1 - r0) * t;
    for (let j = 0; j <= radial; j++) {
      const ang = (j / radial) * Math.PI * 2;
      const sin = Math.sin(ang), cos = -Math.cos(ang);
      const nx = cos * N.x + sin * B.x;
      const ny = cos * N.y + sin * B.y;
      const nz = cos * N.z + sin * B.z;
      positions.push(p.x + rad * nx, p.y + rad * ny, p.z + rad * nz);
      normals.push(nx, ny, nz);
    }
  }
  for (let i = 1; i <= tubular; i++) {
    for (let j = 1; j <= radial; j++) {
      const a = (radial + 1) * (i - 1) + (j - 1);
      const b = (radial + 1) * i + (j - 1);
      const c = (radial + 1) * i + j;
      const d = (radial + 1) * (i - 1) + j;
      indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

// bavero del gilet: striscia adagiata sulla curva del petto lungo lo scollo a V
function lapelGeometry(sx) {
  const steps = 16;
  const positions = [];
  const uvs = [];
  const indices = [];
  const yTop = 1.497, yBot = 1.262;
  const xTop = 0.086, xBot = 0.018;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = yTop + (yBot - yTop) * t;
    const xEdge = sx * (xTop + (xBot - xTop) * t);
    const w = 0.05 * (1 - 0.5 * t);
    const xOut = xEdge + sx * w;
    positions.push(xEdge, y, torsoFrontZ(y, xEdge) + 0.009);
    positions.push(xOut, y, torsoFrontZ(y, xOut) + 0.009);
    uvs.push(0, t, 1, t);
  }
  for (let i = 0; i < steps; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    if (sx > 0) indices.push(a, c, b, b, c, d);
    else indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
