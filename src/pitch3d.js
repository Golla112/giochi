/**
 * Campo 3D vero (three.js) per il virtual football.
 *
 * È un layer WebGL separato dal canvas di Pixi: la scena vive sopra l'area
 * campo e sotto l'interfaccia, che resta in Pixi (quote, boleta, score bug).
 * Quindi il canvas di Pixi gira trasparente e il gioco disegna un "buco"
 * esattamente dove sta il campo.
 *
 * Tutto è generato in codice: erba con strisce di taglio, linee regolamentari,
 * porte con rete, tribune, cartelloni, 22 giocatori con maglia/pantaloncini/
 * calzettoni/scarpini, capelli, ombre proiettate da una luce direzionale bassa
 * (come nelle riprese di sera) e palla. Nessun modello scaricato, nessuna
 * licenza di asset da gestire.
 */

import * as THREE from 'three';

export const PITCH = { length: 105, width: 68 };
const HL = PITCH.length / 2;
const HW = PITCH.width / 2;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const SKIN = [0xe2b48c, 0xd0a077, 0xc08a5e, 0xa87050, 0x8a5a3c];
const HAIR = [0x241a12, 0x110d0a, 0x5a3a1e, 0x8a6a3a, 0x1b1b1b];

/* ── texture generate a runtime ─────────────────────────────────────────── */

function pitchTexture() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = Math.round((2048 * PITCH.width) / PITCH.length);
  const g = c.getContext('2d');

  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, '#1a6b3c');
  grad.addColorStop(0.55, '#1d7442');
  grad.addColorStop(1, '#186036');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);

  // strisce di taglio lungo il campo
  const stripes = 18;
  for (let i = 0; i < stripes; i++) {
    if (i % 2) continue;
    g.fillStyle = 'rgba(255,255,255,0.038)';
    g.fillRect((c.width / stripes) * i, 0, c.width / stripes, c.height);
  }

  // rumore d'erba
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * c.width;
    const y = Math.random() * c.height;
    g.fillStyle = `rgba(0,0,0,${0.015 + Math.random() * 0.05})`;
    g.fillRect(x, y, 2, 2);
  }

  const pad = 26;
  const line = 'rgba(255,255,255,0.9)';
  g.strokeStyle = line;
  g.lineWidth = 7;
  g.lineJoin = 'miter';

  g.strokeRect(pad, pad, c.width - pad * 2, c.height - pad * 2);
  g.beginPath();
  g.moveTo(c.width / 2, pad);
  g.lineTo(c.width / 2, c.height - pad);
  g.stroke();

  g.beginPath();
  g.arc(c.width / 2, c.height / 2, 132, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = line;
  g.beginPath();
  g.arc(c.width / 2, c.height / 2, 9, 0, Math.PI * 2);
  g.fill();

  const boxW = 300;
  const boxH = 760;
  const smallW = 120;
  const smallH = 360;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? pad : c.width - pad - boxW;
    g.strokeRect(x0, (c.height - boxH) / 2, boxW, boxH);
    const sx = side === 0 ? pad : c.width - pad - smallW;
    g.strokeRect(sx, (c.height - smallH) / 2, smallW, smallH);
    const spotX = side === 0 ? pad + 200 : c.width - pad - 200;
    g.beginPath();
    g.arc(spotX, c.height / 2, 8, 0, Math.PI * 2);
    g.fill();
    // arco dell'area
    g.beginPath();
    g.arc(spotX, c.height / 2, 132, side === 0 ? -Math.PI / 2.6 : Math.PI - Math.PI / 2.6, side === 0 ? Math.PI / 2.6 : Math.PI + Math.PI / 2.6);
    g.stroke();
  }

  // angoli
  for (const [cx, cy, a0] of [
    [pad, pad, 0], [c.width - pad, pad, Math.PI / 2],
    [c.width - pad, c.height - pad, Math.PI], [pad, c.height - pad, -Math.PI / 2],
  ]) {
    g.beginPath();
    g.arc(cx, cy, 42, a0, a0 + Math.PI / 2);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function ballTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f7f9fb';
  g.fillRect(0, 0, c.width, c.height);

  const pent = (x, y, r, rot = 0) => {
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = rot + (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = '#14181d';
    g.fill();
  };

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      const x = 42 + col * 86 + (row % 2) * 43;
      const y = 44 + row * 84;
      pent(x, y, 24, (row + col) * 0.5);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Numero di maglia: bianco con bordo scuro, leggibile su ogni colore. */
function numberTexture(n) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.font = 'bold 78px Arial, Helvetica, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 12;
  g.strokeStyle = 'rgba(8,12,18,0.85)';
  g.strokeText(String(n), 64, 70);
  g.fillStyle = '#f6f9fc';
  g.fillText(String(n), 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function crowdTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#0a1119';
  g.fillRect(0, 0, c.width, c.height);

  const palette = ['#2f3d4e', '#4a5468', '#6d6152', '#8d99a8', '#3a4a5c', '#7a3a44', '#c8b48a'];
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = palette[(Math.random() * palette.length) | 0];
    const x = Math.random() * c.width;
    const y = Math.random() * c.height;
    g.globalAlpha = 0.35 + Math.random() * 0.55;
    g.beginPath();
    g.arc(x, y, 1.6 + Math.random() * 2.2, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

/* ── scena ──────────────────────────────────────────────────────────────── */

export class Pitch3D {
  constructor({ width = 688, height = 376, view }) {
    this.view = view;
    this.width = width;
    this.height = height;
    this.time = 0;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'pitch3d';

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(width, height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x081019);
    this.scene.fog = new THREE.Fog(0x081019, 120, 260);

    this.camera = new THREE.PerspectiveCamera(28, width / height, 0.4, 400);
    this.camera.position.set(0, 12, 26);
    this.camera.lookAt(0, 1, -4);

    this.#buildLights();
    this.#buildStadium();
    this.#buildGoals();
    this.#buildPlayers();
    this.#buildBall();

    this.cameraTarget = new THREE.Vector3(0, 1, -4);
  }

  place(canvasRect) {
    if (!canvasRect) return;
    const k = canvasRect.width / 720; // 720 = larghezza logica dello stage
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
  }

  // ── luci ───────────────────────────────────────────────────────────────
  #buildLights() {
    this.scene.add(new THREE.HemisphereLight(0xbdd4ff, 0x1d3524, 0.75));

    // sole basso e dal lato della camera: illumina i giocatori che vediamo e
    // allunga le ombre sul prato, come nelle partite in notturna
    const sun = new THREE.DirectionalLight(0xfff2d8, 2.7);
    sun.position.set(42, 32, 50);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 200;
    sun.shadow.camera.left = -80;
    sun.shadow.camera.right = 80;
    sun.shadow.camera.top = 60;
    sun.shadow.camera.bottom = -60;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);
    this.sun = sun;

    const fill = new THREE.DirectionalLight(0xa9c6ff, 0.55);
    fill.position.set(-20, 16, 44);
    this.scene.add(fill);

    // controluce: stacca i giocatori dal fondo come nelle riprese televisive
    const rim = new THREE.DirectionalLight(0xdfefff, 0.5);
    rim.position.set(-46, 22, -58);
    this.scene.add(rim);
  }

  // ── stadio: prato, tribune, cartelloni ─────────────────────────────────
  #buildStadium() {
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(PITCH.length, PITCH.width),
      new THREE.MeshStandardMaterial({ map: pitchTexture(), roughness: 0.95, metalness: 0 }),
    );
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    this.scene.add(grass);

    const surround = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 170),
      new THREE.MeshStandardMaterial({ color: 0x0f2b1b, roughness: 1 }),
    );
    surround.rotation.x = -Math.PI / 2;
    surround.position.y = -0.02;
    surround.receiveShadow = true;
    this.scene.add(surround);

    const crowd = new THREE.MeshStandardMaterial({ map: crowdTexture(), roughness: 1 });

    // tribuna lunga (lato opposto alla camera)
    const standFar = new THREE.Mesh(new THREE.BoxGeometry(190, 16, 14), crowd);
    standFar.position.set(0, 8, -HW - 12);
    this.scene.add(standFar);

    const roofFar = new THREE.Mesh(
      new THREE.BoxGeometry(190, 1, 16),
      new THREE.MeshStandardMaterial({ color: 0x101a24, roughness: 0.9 }),
    );
    roofFar.position.set(0, 16.4, -HW - 12);
    this.scene.add(roofFar);

    // tribune dietro le porte
    for (const side of [-1, 1]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(12, 14, 120), crowd);
      stand.position.set(side * (HL + 10), 7, 0);
      this.scene.add(stand);
    }

    // cartelloni pubblicitari sul lato lungo
    const adColors = [0x14304a, 0x1c4a2a, 0x3a1630, 0x1a2a44];
    for (let i = 0; i < 12; i++) {
      const ad = new THREE.Mesh(
        new THREE.BoxGeometry(14.5, 1.5, 0.4),
        new THREE.MeshStandardMaterial({
          color: adColors[i % adColors.length],
          emissive: adColors[i % adColors.length],
          emissiveIntensity: 0.85,
          roughness: 0.6,
        }),
      );
      ad.position.set(-HL + 8 + i * 16.2, 0.9, -HW - 3.2);
      this.scene.add(ad);
    }

    // torri faro ai quattro angoli
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x24313d, roughness: 0.8 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff6e0,
      emissive: 0xfff1d4,
      emissiveIntensity: 2.4,
      roughness: 0.4,
    });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.8, 26, 0.8), pylonMat);
        pylon.position.set(sx * 66, 13, sz * 52);
        this.scene.add(pylon);
        const head = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.2, 0.6), lampMat);
        head.position.set(sx * 66, 26.4, sz * 52);
        head.lookAt(0, 0, 0);
        this.scene.add(head);
      }
    }

    // linea di bordocampo chiara
    const adStrip = new THREE.Mesh(
      new THREE.BoxGeometry(PITCH.length + 6, 0.12, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x14361f, roughness: 1 }),
    );
    adStrip.position.set(0, 0.02, -HW - 3.2);
    this.scene.add(adStrip);
  }

  // ── porte con rete ─────────────────────────────────────────────────────
  #buildGoals() {
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.45 });
    const netMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32 });

    for (const side of [-1, 1]) {
      const x = side * HL;
      const goalW = 7.32;
      const goalH = 2.44;
      const depth = 2.2;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, goalH, 10), postMat);
      for (const z of [-goalW / 2, goalW / 2]) {
        const p = post.clone();
        p.position.set(x, goalH / 2, z);
        p.castShadow = true;
        this.scene.add(p);
      }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, goalW, 10), postMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(x, goalH, 0);
      bar.castShadow = true;
      this.scene.add(bar);

      // rete: griglia di segmenti
      const pts = [];
      const backX = x + side * depth;
      for (let i = 0; i <= 10; i++) {
        const z = -goalW / 2 + (goalW / 10) * i;
        pts.push(x, 0, z, backX, 0, z);
        pts.push(x, goalH, z, backX, goalH * 0.55, z);
        pts.push(x, 0, z, x, goalH, z);
      }
      for (let j = 0; j <= 6; j++) {
        const y = (goalH / 6) * j;
        pts.push(x, y, -goalW / 2, backX, y * 0.55, -goalW / 2);
        pts.push(x, y, goalW / 2, backX, y * 0.55, goalW / 2);
        pts.push(backX, y * 0.55, -goalW / 2, backX, y * 0.55, goalW / 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      this.scene.add(new THREE.LineSegments(geo, netMat));
    }
  }

  // ── giocatori ──────────────────────────────────────────────────────────
  #makePlayer(seed, number = 1, isGk = false) {
    const g = new THREE.Group();

    const skin = SKIN[seed % SKIN.length];
    const hair = HAIR[seed % HAIR.length];

    const kit = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68 });
    const shortsM = new THREE.MeshStandardMaterial({ color: 0x111a24, roughness: 0.8 });
    const sockM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const skinM = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.85 });
    const hairM = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.95 });
    const bootM = new THREE.MeshStandardMaterial({ color: 0x10131a, roughness: 0.45 });
    const gloveM = new THREE.MeshStandardMaterial({ color: 0x1fd67a, roughness: 0.5 });

    // busto con spalle vere (capsula schiacciata) invece di un cilindro
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.235, 0.46, 6, 14), kit);
    torso.position.y = 1.16;
    torso.scale.set(1.16, 1, 0.74);
    torso.castShadow = true;
    g.add(torso);

    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), kit);
      shoulder.position.set(side * 0.235, 1.35, 0);
      shoulder.castShadow = true;
      g.add(shoulder);
    }

    const hips = new THREE.Mesh(new THREE.CapsuleGeometry(0.225, 0.16, 4, 12), shortsM);
    hips.position.y = 0.82;
    hips.scale.set(1.08, 1, 0.86);
    hips.castShadow = true;
    g.add(hips);

    // bordo dei pantaloncini nel colore della maglia
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.236, 0.236, 0.035, 16), kit);
    trim.position.y = 0.73;
    g.add(trim);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.11, 10), skinM);
    neck.position.y = 1.5;
    g.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 16), skinM);
    head.position.y = 1.655;
    head.scale.set(0.94, 1.06, 0.98);
    head.castShadow = true;
    g.add(head);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.172, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairM,
    );
    cap.position.y = 1.67;
    cap.scale.set(0.96, 1, 1);
    g.add(cap);

    // numero di maglia sulla schiena
    const numberPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.3),
      new THREE.MeshBasicMaterial({ map: numberTexture(number), transparent: true, depthWrite: false }),
    );
    numberPlate.position.set(0, 1.16, -0.2);
    numberPlate.rotation.y = Math.PI;
    g.add(numberPlate);

    const arm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.275, 1.38, 0);
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.19, 3, 8), kit);
      sleeve.position.y = -0.13;
      sleeve.castShadow = true;
      pivot.add(sleeve);
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.24, 3, 8), skinM);
      fore.position.y = -0.4;
      fore.castShadow = true;
      pivot.add(fore);
      if (isGk) {
        const glove = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), gloveM);
        glove.position.y = -0.56;
        glove.castShadow = true;
        pivot.add(glove);
      }
      pivot.rotation.z = side * 0.13;
      return pivot;
    };
    const armL = arm(-1);
    const armR = arm(1);
    g.add(armL, armR);

    const leg = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.105, 0.76, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, 0.28, 3, 8), shortsM);
      thigh.position.y = -0.18;
      thigh.castShadow = true;
      pivot.add(thigh);
      const sockBand = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.035, 12), kit);
      sockBand.position.y = -0.42;
      pivot.add(sockBand);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.3, 3, 8), sockM);
      shin.position.y = -0.55;
      shin.castShadow = true;
      pivot.add(shin);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.075, 0.25), bootM);
      boot.position.set(0, -0.75, 0.055);
      boot.castShadow = true;
      pivot.add(boot);
      return pivot;
    };
    const legL = leg(-1);
    const legR = leg(1);
    g.add(legL, legR);

    return { group: g, legL, legR, armL, armR, kit, shortsM, sockM, trim, head };
  }

  #buildPlayers() {
    this.players3d = [];
    for (let i = 0; i < 22; i++) {
      const inTeam = i % 11;
      const p = this.#makePlayer(i, inTeam + 1, inTeam === 0);
      this.scene.add(p.group);
      this.players3d.push(p);
    }
  }

  #buildBall() {
    this.ball3d = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 18, 14),
      new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.35, metalness: 0.02 }),
    );
    this.ball3d.castShadow = true;
    this.scene.add(this.ball3d);
  }

  // ── dati dalla simulazione ─────────────────────────────────────────────
  setTeams(teams, kits) {
    if (teams) this.teams = teams;
    if (kits) this.kits = kits;
    if (!this.teams) return;

    this.players3d.forEach((p, i) => {
      const team = i < 11 ? 'home' : 'away';
      const gk = i % 11 === 0;
      const kit = this.kits?.[team] ?? { shirt: 0xffffff, shorts: 0x111a24, socks: 0xffffff };
      p.kit.color.setHex(gk ? 0x2fe08a : kit.shirt);
      p.shortsM.color.setHex(gk ? 0x10261a : kit.shorts);
      p.sockM.color.setHex(gk ? 0x1a3d28 : kit.socks);
    });
  }

  /**
   * Stato dal motore della partita: posizioni, velocità, animazione e palla
   * con la sua altezza (i tiri si alzano davvero).
   */
  update(dt, state) {
    this.time += dt;
    const t = this.time;
    const players = state?.players ?? [];
    const ball = state?.ball;

    if (players.length === this.players3d.length) {
      players.forEach((src, i) => {
        const p = this.players3d[i];
        const x = (src.u - 0.5) * PITCH.length;
        const z = (src.v - 0.5) * PITCH.width;

        p.group.position.x += (x - p.group.position.x) * Math.min(1, dt * 16);
        p.group.position.z += (z - p.group.position.z) * Math.min(1, dt * 16);

        // chi finisce a ridosso dell'obiettivo diventerebbe un ginocchio
        // gigante sullo schermo: si toglie di scena
        const near = Math.hypot(
          p.group.position.x - this.camera.position.x,
          p.group.position.z - this.camera.position.z,
        );
        p.group.visible = near > 5.5;

        const moving = src.speed ?? 0;
        const anim = src.anim ?? 'run';
        const at = src.animT ?? 0;

        // corsa: gambe e braccia in controfase, presa sul terreno
        const swing = Math.sin(t * (7 + moving * 4) + i) * (0.22 + 0.7 * moving);
        p.legL.rotation.x = swing;
        p.legR.rotation.x = -swing;
        p.armL.rotation.x = -swing * 0.75;
        p.armR.rotation.x = swing * 0.75;
        p.armL.rotation.z = -0.13;
        p.armR.rotation.z = 0.13;
        p.group.position.y = Math.abs(Math.sin(t * (7 + moving * 4) + i)) * 0.04 * moving;
        p.group.rotation.z = 0;

        // colpo di piede: la gamba destra va avanti e torna
        if (anim === 'kick' && at < 0.34) {
          const k = Math.sin(clamp01(at / 0.34) * Math.PI);
          p.legR.rotation.x = -1.25 * k;
          p.armL.rotation.x = -0.9 * k;
          p.group.rotation.x = 0.12 * k;
        } else {
          p.group.rotation.x = 0;
        }

        // esultanza: braccia al cielo e saltelli
        if (anim === 'celebrate') {
          p.armL.rotation.z = -2.5;
          p.armR.rotation.z = 2.5;
          p.armL.rotation.x = -0.4;
          p.armR.rotation.x = -0.4;
          p.group.position.y = Math.abs(Math.sin(at * 7)) * 0.28;
          p.legL.rotation.x = 0.2;
          p.legR.rotation.x = -0.2;
        }

        // tuffo del portiere
        if (anim === 'dive' && at < 0.9) {
          const k = clamp01(at / 0.25);
          p.group.rotation.z = (src.v > 0.5 ? -1 : 1) * 0.9 * k;
          p.group.position.y = -0.25 * k;
        }

        // orientamento nella direzione di corsa (vettore velocità)
        if (src.vx || src.vy) {
          const ang = Math.atan2(src.vx, src.vy);
          const cur = p.group.rotation.y;
          let delta = ang - cur;
          while (delta > Math.PI) delta -= Math.PI * 2;
          while (delta < -Math.PI) delta += Math.PI * 2;
          p.group.rotation.y = cur + delta * Math.min(1, dt * 8);
        }
      });
    }

    if (ball) {
      this.ball3d.position.set(
        (ball.u - 0.5) * PITCH.length,
        0.17 + (ball.z ?? 0),
        (ball.v - 0.5) * PITCH.width,
      );
      const roll = Math.min(1, (ball.speed ?? 0) / 20);
      this.ball3d.rotation.x += dt * (2 + roll * 18);
      this.ball3d.rotation.z += dt * (1 + roll * 9);
    }

    // camera da bordo campo che segue l'azione. A palla ferma (prima del
    // fischio) si allarga per far vedere le due squadre schierate.
    const wide = state?.mode === 'kickoff';
    // in attacco la camera arriva fino alla porta: si vede anche il portiere
    const targetX = THREE.MathUtils.clamp(this.ball3d.position.x, -HL + 5, HL - 5);
    const camY = wide ? 24 : 12;
    const camZ = wide ? 48 : 26;
    this.camera.position.x += (targetX * (wide ? 0.55 : 1) - this.camera.position.x) * Math.min(1, dt * 1.6);
    this.camera.position.y += (camY - this.camera.position.y) * Math.min(1, dt * 1.2);
    this.camera.position.z += (camZ - this.camera.position.z) * Math.min(1, dt * 1.2);

    this.cameraTarget.x += (targetX * (wide ? 0.55 : 1) + (wide ? 0 : 1.5) - this.cameraTarget.x) * Math.min(1, dt * 2);
    this.cameraTarget.y += ((wide ? 2 : 1) - this.cameraTarget.y) * Math.min(1, dt * 2);
    this.cameraTarget.z += ((wide ? -2 : -4) - this.cameraTarget.z) * Math.min(1, dt * 2);
    this.camera.lookAt(this.cameraTarget);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.renderer.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose?.();
      if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
      else o.material?.dispose?.();
    });
    this.canvas.remove();
  }
}
