/**
 * Motore della partita: 22 giocatori che giocano davvero.
 *
 * Cosa fa (tutto in codice, nessuna immagine, nessun video):
 * - palla con fisica propria (velocità, attrito, altezza, rimbalzo);
 * - possesso: chi ha la palla dribbla verso la porta, i compagni si muovono
 *   per aprirsi, la squadra che difende arretra e pressa i due più vicini;
 * - decisioni ogni ~0,3 s: passaggio (al compagno più libero avanti), tiro
 *   (dentro il raggio), dribbling, scarico indietro sotto pressione;
 * - contrasti, palle perse, sponde, tiri parati o fuori, pali;
 * - rimesse: fallo laterale, rinvio dal fondo, calcio d'angolo, con pausa;
 * - portiere che si posiziona sulla linea palla-porta e para (tuffo).
 *
 * L'ESITO NON SI DECIDE QUI. Il server ha già deciso il punteggio: il motore
 * riceve il punteggio "vero" e, quando è più alto del suo, costruisce
 * un'azione che finisce in rete. I tiri "normali" non fanno mai gol: finiscono
 * fuori o parati. Così la partita sembra vera ma il risultato resta quello
 * deciso prima delle puntate (RTP e fair play intatti).
 */

const PITCH = { length: 105, width: 68 };
const HL = PITCH.length / 2;
const HW = PITCH.width / 2;
const GOAL_HALF = 3.66;

/** 4-3-3: ruoli e posizioni base (u lungo il campo, v di traverso, per la casa). */
const FORMATION = [
  ['gk', 0.045, 0.5],
  ['lb', 0.21, 0.15],
  ['cb', 0.16, 0.39],
  ['cb', 0.16, 0.61],
  ['rb', 0.21, 0.85],
  ['cm', 0.35, 0.27],
  ['cm', 0.31, 0.5],
  ['cm', 0.35, 0.73],
  ['lw', 0.55, 0.17],
  ['st', 0.57, 0.5],
  ['rw', 0.55, 0.83],
];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const toward = (p, tx, ty, speed, dt) => {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.001) return 0;
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
  return step / Math.max(dt, 0.001);
};

export class MatchEngine {
  constructor({ rng = Math.random } = {}) {
    this.rng = rng;
    this.players = [];
    this.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };
    this.score = { home: 0, away: 0 };
    this.target = { home: 0, away: 0 };
    this.holder = null;
    this.lastTouch = null;
    this.mode = 'kickoff'; // kickoff | play | dead | celebrate | attack
    this.timer = 0;
    this.t = 0;
    this.think = 0;
    this.pending = null; // gol deciso dal server non ancora "giocato"
    this.attack = null; // azione costruita verso il gol
    this.events = [];
    this.reset();
  }

  // ── costruzione squadre ────────────────────────────────────────────────
  reset() {
    this.players = [];
    for (const team of ['home', 'away']) {
      FORMATION.forEach(([role, u, v], i) => {
        const mirror = team === 'home' ? 1 : -1;
        const baseX = (u - 0.5) * PITCH.length * mirror;
        const baseY = (v - 0.5) * PITCH.width * mirror;
        this.players.push({
          team,
          role,
          index: i,
          gk: role === 'gk',
          baseX,
          baseY,
          x: baseX,
          y: baseY,
          tx: baseX,
          ty: baseY,
          vx: 0,
          vy: 0,
          speed: 0,
          facing: team === 'home' ? 0 : Math.PI,
          anim: 'idle',
          animT: 0,
          seed: this.rng() * 6.28,
        });
      });
    }
    this.score = { home: 0, away: 0 };
    this.holder = null;
    this.lastTouch = null;
    this.pending = null;
    this.attack = null;
    this.mode = 'kickoff';
    this.timer = 0.8;
    this.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };
  }

  /** Secondi che mancano al fischio finale: serve a non arrivare tardi. */
  setRemaining(seconds) {
    this.remaining = Math.max(0, seconds);
  }

  /** Il punteggio che il server considera già avvenuto. */
  setTargetScore(score) {
    if (!score) return;
    this.target = { home: score.home ?? 0, away: score.away ?? 0 };
    if (!this.pending && !this.attack) {
      const diffHome = this.target.home - this.score.home;
      const diffAway = this.target.away - this.score.away;
      if (diffHome > 0 || diffAway > 0) {
        this.pending = diffHome >= diffAway ? 'home' : 'away';
        this.pendingTimer = 1.2 + this.rng() * 1.6;
      }
    }
  }

  /** Allinea lo scoreboard a fine partita (se l'azione non ha fatto in tempo). */
  snapToTarget() {
    this.score = { ...this.target };
    this.pending = null;
    this.attack = null;
    if (this.mode === 'attack') this.mode = 'kickoff';
  }

  attackDir(team) {
    return team === 'home' ? 1 : -1;
  }

  goalX(team) {
    return this.attackDir(team) * HL;
  }

  // ── ciclo ──────────────────────────────────────────────────────────────
  update(dt) {
    this.events = [];
    this.t += dt;
    dt = Math.min(dt, 0.05);
    this.noPickup = Math.max(0, (this.noPickup ?? 0) - dt);

    // se il server è avanti di uno o più gol, la coda si riempie qui: così
    // anche due reti ravvicinate vengono giocate entrambe
    if (!this.pending && !this.attack) {
      const diffHome = this.target.home - this.score.home;
      const diffAway = this.target.away - this.score.away;
      if (diffHome > 0 || diffAway > 0) {
        this.pending = diffHome >= diffAway ? 'home' : 'away';
        this.pendingTimer = 0.4;
      }
    }

    // gol deciso dal server e non ancora "giocato": tocca costruire l'azione.
    // Nessun teletrasporto: se la palla ce l'ha l'altra squadra si vince un
    // contrasto, altrimenti si aspetta che arrivi al giocatore giusto.
    if (this.pending && !this.attack && (this.mode === 'play' || this.mode === 'kickoff')) {
      this.pendingTimer = (this.pendingTimer ?? 1.4) - dt;
      if (this.pendingTimer <= 0) {
        this.pendingTimer = 1.6;
        const rush = (this.remaining ?? 99) < 30;
        if (rush) {
          // tempo che stringe: ripartenza rapida, l'attaccante punta la porta
          const man = this.#nearest(this.pending, this.attackDir(this.pending) * 24, 0, (p) => !p.gk);
          if (man) {
            man.x = this.attackDir(this.pending) * 24;
            man.y = (this.rng() - 0.5) * 12;
            this.#giveBall(man);
            this.#startScriptedAttack(this.pending);
          }
        } else if (this.holder?.team === this.pending) {
          this.#startScriptedAttack(this.pending);
        } else if (this.holder) {
          const thief = this.#nearest(this.pending, this.ball.x, this.ball.y, (p) => !p.gk);
          if (thief) {
            this.emit('tackle', { player: thief });
            this.#giveBall(thief);
            this.#startScriptedAttack(this.pending);
          }
        }
      }
    }

    if (this.mode === 'kickoff') {
      this.timer -= dt;
      this.#movePlayers(dt, true);
      if (this.timer <= 0) this.#startPlay();
      return this.events;
    }

    if (this.mode === 'celebrate') {
      this.timer -= dt;
      this.#movePlayers(dt, true);
      if (this.timer <= 0) this.#restart('kickoff', this.concededBy);
      return this.events;
    }

    if (this.mode === 'attack') {
      this.#stepBall(dt);
      this.#think(dt);
      this.#movePlayers(dt, false);
      this.#checkBounds();
      return this.events;
    }

    if (this.mode === 'dead') {
      this.timer -= dt;
      this.#movePlayers(dt, true);
      if (this.timer <= 0) this.#startPlay();
      return this.events;
    }

    this.#stepBall(dt);
    this.#think(dt);
    this.#movePlayers(dt, false);
    this.#checkBounds();
    return this.events;
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  #startPlay() {
    this.mode = 'play';
    if (!this.holder) {
      // rimessa in gioco: il più vicino al pallone se lo prende
      const near = this.#nearest('home', this.ball.x, this.ball.y, (p) => !p.gk);
      const nearAway = this.#nearest('away', this.ball.x, this.ball.y, (p) => !p.gk);
      const pick = dist(near, this.ball) <= dist(nearAway, this.ball) ? near : nearAway;
      this.#giveBall(pick);
    }
  }

  #restart(kind, concededBy = 'home') {
    this.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };
    this.holder = null;
    this.attack = null;
    this.concededBy = concededBy;
    this.mode = 'kickoff';
    this.timer = (this.remaining ?? 99) < 20 ? 0.35 : 0.8;
  }

  // ── palla ──────────────────────────────────────────────────────────────
  #giveBall(p) {
    this.holder = p;
    this.lastTouch = p;
    this.shot = null;
    const dir = this.attackDir(p.team);
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.z = 0;
    this.ball.x = p.x + dir * 0.55;
    this.ball.y = p.y;
    p.anim = 'idle';
    p.animT = 0;
  }

  #looseBall(x, y, vx, vy, z = 0, vz = 0) {
    this.holder = null;
    this.ball.x = x;
    this.ball.y = y;
    this.ball.z = z;
    this.ball.vx = vx;
    this.ball.vy = vy;
    this.ball.vz = vz;
  }

  #stepBall(dt) {
    const b = this.ball;

    // parata: il portiere che si trova sulla traiettoria respinge
    if (this.#keeperSave()) return;
    if (this.holder) {
      const p = this.holder;
      const dir = this.attackDir(p.team);
      // palla ai piedi, leggermente avanti nella direzione di corsa
      const lead = 0.62;
      b.x += (p.x + dir * lead - b.x) * Math.min(1, dt * 14);
      b.y += (p.y - b.y) * Math.min(1, dt * 14);
      b.z = 0;
      b.vx = p.vx;
      b.vy = p.vy;
      return;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.z <= 0) {
      b.z = 0;
      b.vz = Math.abs(b.vz) > 0.6 ? -b.vz * 0.45 : 0;
    } else {
      b.vz -= 9.81 * dt;
    }
    // attrito del prato: la palla perde poco, i tiri arrivano in porta
    const damp = Math.exp(-0.42 * dt);
    b.vx *= damp;
    b.vy *= damp;
    if (Math.hypot(b.vx, b.vy) < 0.4) {
      b.vx = 0;
      b.vy = 0;
    }

    // chi è addosso al pallone lo prende
    const near = this.#closestToBall(2.8);
    if (near) {
      const last = this.lastTouch;
      if (last && last.team !== near.team) this.emit('tackle', { player: near });
      this.#giveBall(near);
      this.emit('touch', { player: near });
    }
  }

  /**
   * Il portiere para i tiri normali. Quello decisivo (l'azione costruita per il
   * gol già deciso dal server) lo salta di proposito.
   */
  #keeperSave() {
    const b = this.ball;
    if (this.holder || !this.shot) return false;
    if (this.shot.decisive) return false; // il tiro dell'azione decisiva passa
    if (b.z > 2.4) return false;
    const dir = Math.sign(b.vx) || 1;
    if (Math.abs(b.x) < HL - 7) return false;
    if (Math.abs(b.y) > GOAL_HALF + 1.6) return false; // era fuori, non c'è parata

    const defTeam = dir > 0 ? 'away' : 'home';
    const gk = this.keeperFor(defTeam);
    if (!gk) return false;

    // il portiere ci arriva: si tuffa dal palo e respinge
    gk.x = dir * (HL - 1.3);
    gk.y = b.y;
    gk.vx = 0;
    gk.vy = 0;
    gk.anim = 'dive';
    gk.animT = 0;

    // respinta: a volte la palla esce (angolo o fallo laterale)
    const wide = this.rng() < 0.55;
    this.ball.x = dir * (HL - 2.4);
    this.ball.vx = -dir * Math.abs(b.vx) * (wide ? 0.5 : 0.32);
    this.ball.vy = wide ? Math.sign(b.y || 1) * (14 + this.rng() * 8) : (this.rng() - 0.5) * 16;
    this.ball.vz = 2.2;
    this.ball.z = 0.35;
    this.emit('save', { team: defTeam });
    this.shot = null;
    this.noPickup = 0.4;
    return true;
  }

  #closestToBall(radius) {
    // dopo un tiro nessuno riprende la palla per un attimo (nemmeno chi ha tirato)
    if (this.noPickup > 0) return null;
    let best = null;
    let bestD = radius;
    for (const p of this.players) {
      const d = dist(p, this.ball);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  #nearest(team, x, y, filter = () => true) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== team || !filter(p)) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  // ── decisioni ──────────────────────────────────────────────────────────
  #think(dt) {
    this.think -= dt;
    if (this.think > 0) return;
    this.think = 0.28;

    if (this.attack) {
      this.#scriptedAttackStep();
      return;
    }

    if (!this.holder) return;
    const p = this.holder;

    // il portiere non dribbla: rinvio subito al compagno più libero
    if (p.gk) {
      const target = this.#bestPassTarget(p);
      if (target) this.#pass(p, target);
      return;
    }

    // contrasto: chi è addosso al portatore può rubargli la palla
    let marker = null;
    let markerD = 1.9;
    for (const q of this.players) {
      if (q.team === p.team || q.gk) continue;
      const d = dist(p, q);
      if (d < markerD) {
        markerD = d;
        marker = q;
      }
    }
    if (marker && this.rng() < 0.5) {
      this.emit('tackle', { player: marker });
      this.#giveBall(marker);
      return;
    }

    const dir = this.attackDir(p.team);
    const goal = { x: dir * HL, y: 0 };
    const dGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
    const pressure = this.#pressureOn(p);
    const openShot = dGoal < 24 && Math.abs(p.y) < 20;

    // tiro: più vicino sei, più tiri (qualche conclusione anche da fuori)
    const shootChance = dGoal < 14 ? 0.62 : dGoal < 22 ? 0.3 : dGoal < 30 ? 0.09 : 0;
    if (openShot && this.rng() < shootChance) {
      this.#shoot(p);
      return;
    }

    // dalla propria metà, ogni tanto il lancio lungo per l'attaccante
    const ownHalf = p.x * dir < 0;
    if (ownHalf && pressure > 4 && this.rng() < 0.35) {
      const man = this.#mostAdvanced(p);
      if (man) {
        this.#pass(p, man);
        return;
      }
    }

    // sotto pressione: scarica al compagno più libero
    if (pressure < 2.8 && this.rng() < 0.55) {
      const target = this.#bestPassTarget(p);
      if (target) {
        this.#pass(p, target);
        return;
      }
    }

    // altrimenti ogni tanto cambia gioco
    if (this.rng() < 0.3) {
      const target = this.#bestPassTarget(p);
      if (target && this.rng() < 0.5) {
        this.#pass(p, target);
        return;
      }
    }
  }

  /** Il compagno più avanti, per il lancio in profondità. */
  #mostAdvanced(p) {
    const dir = this.attackDir(p.team);
    let best = null;
    let bestX = -Infinity;
    for (const q of this.players) {
      if (q.team !== p.team || q === p || q.gk) continue;
      const advance = q.x * dir;
      if (advance > bestX + 6) {
        bestX = advance;
        best = q;
      }
    }
    return best;
  }

  /** Distanza del difensore più vicino del giocatore. */
  #pressureOn(p) {
    const dir = this.attackDir(p.team);
    let best = Infinity;
    for (const q of this.players) {
      if (q.team === p.team) continue;
      const d = dist(p, q);
      if (d < best) best = d;
      if (best < 1) break;
    }
    return best;
  }

  #bestPassTarget(p) {
    const dir = this.attackDir(p.team);
    let best = null;
    let bestScore = -Infinity;
    for (const q of this.players) {
      if (q.team !== p.team || q === p || q.gk) continue;
      const d = dist(p, q);
      if (d < 4 || d > 34) continue;
      const ahead = (q.x - p.x) * dir;
      const space = this.#pressureOn(q);
      const lane = this.#laneOpen(p, q);
      const score = ahead * 0.5 + space * 1.4 + lane * 6 - Math.abs(d - 16) * 0.12 + this.rng() * 2.5;
      if (score > bestScore) {
        bestScore = score;
        best = q;
      }
    }
    return best;
  }

  /** Quanto è libera la linea di passaggio (0 = c'è un avversario in mezzo). */
  #laneOpen(a, b) {
    let worst = 1;
    for (const q of this.players) {
      if (q.team === a.team) continue;
      const vx = b.x - a.x;
      const vy = b.y - a.y;
      const len2 = vx * vx + vy * vy || 1;
      const t = clamp(((q.x - a.x) * vx + (q.y - a.y) * vy) / len2, 0, 1);
      const px = a.x + vx * t;
      const py = a.y + vy * t;
      const d = Math.hypot(q.x - px, q.y - py);
      worst = Math.min(worst, d / 4);
    }
    return clamp(worst, 0, 1);
  }

  #pass(from, to) {
    const lead = 0.35;
    const tx = to.x + to.vx * lead;
    const ty = to.y + to.vy * lead;
    const dx = tx - from.x;
    const dy = ty - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const power = clamp(11 + d * 0.55, 11, 26);
    const jitter = (this.rng() - 0.5) * 0.12;

    from.anim = 'kick';
    from.animT = 0;
    from.facing = Math.atan2(dy, dx);
    this.emit('kick', { player: from, pass: true });

    // il ricevente smette di essere "in possesso" e aspetta il pallone
    this.holder = null;
    this.lastTouch = from;
    // la palla parte un po' avanti e per un attimo nessuno la riprende:
    // altrimenti chi passa se la riprende addosso e non c'è mai gioco
    this.ball.x = from.x + Math.cos(Math.atan2(dy, dx)) * 0.7;
    this.ball.y = from.y + Math.sin(Math.atan2(dy, dx)) * 0.7;
    this.ball.z = 0;
    this.ball.vz = 0;
    this.noPickup = 0.26;
    const ang = Math.atan2(dy, dx) + jitter;
    this.ball.vx = Math.cos(ang) * power;
    this.ball.vy = Math.sin(ang) * power;
  }

  #shoot(p) {
    const dir = this.attackDir(p.team);
    const defTeam = p.team === 'home' ? 'away' : 'home';
    const gk = this.keeperFor(defTeam);
    // metà dei tiri fuori, gli altri addosso al portiere: il gol arriva solo
    // dall'azione decisa dal server, così il punteggio non può sballare
    const offTarget = this.rng() < 0.45;
    const aim = offTarget
      ? (this.rng() < 0.5 ? -1 : 1) * (GOAL_HALF + 1 + this.rng() * 2.5)
      : clamp((gk?.y ?? 0) + (this.rng() - 0.5) * 1.8, -GOAL_HALF + 0.6, GOAL_HALF - 0.6);
    const tx = dir * HL;
    const ty = aim;
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const power = clamp(20 + d * 0.35, 20, 32);

    p.anim = 'kick';
    p.animT = 0;
    p.facing = Math.atan2(dy, dx);
    this.emit('kick', { player: p, shot: true });

    this.holder = null;
    this.lastTouch = p;
    this.ball.x = p.x;
    this.ball.y = p.y;
    this.ball.z = 0.1;
    // tiri bassi: la palla arriva al portiere e si vede la parata
    this.ball.vz = 0.4 + this.rng() * 1.1;
    this.ball.vx = (dx / d) * power;
    this.ball.vy = (dy / d) * power;

    this.shot = { decisive: false, team: p.team, offTarget };
    this.noPickup = 0.55;
    if (this.mode === 'attack') {
      this.attack = null;
      this.mode = 'play';
    }
  }

  // ── azione che porta al gol deciso dal server ──────────────────────────
  #startScriptedAttack(team) {
    const carrier = this.holder?.team === team
      ? this.holder
      : this.#nearest(team, this.ball.x, this.ball.y, (p) => !p.gk);
    if (!carrier) return;
    this.#giveBall(carrier);
    this.attack = { team, t: 0, step: 0, carrier };
    this.mode = 'attack';
    this.emit('attack', { team });
  }

  #scriptedAttackStep() {
    const a = this.attack;
    a.t += 0.28;
    const p = this.holder ?? a.carrier;
    if (!p) {
      this.attack = null;
      this.mode = 'play';
      return;
    }
    const dir = this.attackDir(a.team);
    const goalX = dir * HL;

    // porta la palla dentro l'area, poi tira
    const dGoal = Math.abs(goalX - p.x);
    if (dGoal > 16) {
      p.tx = clamp(p.x + dir * 14, -HL + 4, HL - 4);
      p.ty = clamp(p.y + (this.rng() - 0.5) * 6, -22, 22);
      this.holder = p;
    } else if (a.step === 0) {
      a.step = 1;
      p.anim = 'kick';
      p.animT = 0;
      const aim = (this.rng() - 0.5) * 3.2;
      const dx = goalX - p.x;
      const dy = aim - p.y;
      const d = Math.hypot(dx, dy) || 1;
      this.holder = null;
      this.lastTouch = p;
      this.ball.x = p.x;
      this.ball.y = p.y;
      this.ball.z = 0.2;
      this.ball.vz = 1.4;
      this.ball.vx = (dx / d) * 30;
      this.ball.vy = (dy / d) * 30;
      this.shot = { decisive: true, team: a.team };
      this.noPickup = 1.2;
      this.emit('kick', { player: p, shot: true, decisive: true });
      this.goalPending = a.team;
      a.step = 2;
      this.attack = null;
      this.mode = 'play';
    }
  }

  // ── movimento dei giocatori ────────────────────────────────────────────
  #movePlayers(dt, idle) {
    const ballX = this.ball.x;
    const ballY = this.ball.y;

    // palla libera: i due più vicini di ogni squadra la vanno a prendere,
    // anche se sono lontani (altrimenti resta ferma in un angolo)
    this.chasers = new Set();
    if (!this.holder && !idle) {
      for (const team of ['home', 'away']) {
        this.players
          .filter((p) => p.team === team && !p.gk)
          .sort((a, b) => Math.hypot(a.x - ballX, a.y - ballY) - Math.hypot(b.x - ballX, b.y - ballY))
          .slice(0, 2)
          .forEach((p) => this.chasers.add(p));
      }
    }

    for (const p of this.players) {
      if (p.anim === 'kick' || p.anim === 'celebrate') {
        p.animT += dt;
        if (p.animT > (p.anim === 'kick' ? 0.32 : 2.4)) {
          p.anim = 'idle';
          p.animT = 0;
        }
      }

      if (idle && p.anim !== 'celebrate') {
        // posizioni di ripartenza: ognuno nella sua zona
        p.tx = p.baseX * 0.9;
        p.ty = p.baseY * 0.9;
      } else if (!idle) {
        this.#targetFor(p, ballX, ballY);
      }

      const isHolder = p === this.holder;
      const maxSpeed = p.gk ? 6 : isHolder ? 7.4 : 8.2;
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      const want = d > 0.6 ? Math.min(maxSpeed, 2 + d * 1.5) : 0;

      // inseguimento del pallone libero
      let tx = p.tx;
      let ty = p.ty;
      if (this.chasers?.has(p)) {
        tx = this.ball.x;
        ty = this.ball.y;
      }

      const ndx = tx - p.x;
      const ndy = ty - p.y;
      const nd = Math.hypot(ndx, ndy) || 1;
      const targetVx = d > 0.4 ? (ndx / nd) * want : 0;
      const targetVy = d > 0.4 ? (ndy / nd) * want : 0;
      const accel = p.gk ? 8 : 12;
      p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
      p.vy += (targetVy - p.vy) * Math.min(1, accel * dt);
      // passo un po' più lento del reale: 90 minuti in 80 secondi devono
      // sembrare una partita, non un time-lapse
      p.x = clamp(p.x + p.vx * dt * 0.78, -HL + 1, HL - 1);
      p.y = clamp(p.y + p.vy * dt * 0.78, -HW + 1, HW - 1);
      p.speed = Math.hypot(p.vx, p.vy);
      if (p.speed > 0.4) p.facing = Math.atan2(p.vy, p.vx);
    }
  }

  #targetFor(p, ballX, ballY) {
    const dir = this.attackDir(p.team);

    // chi porta palla punta la porta (tranne il portiere, che la rimette in gioco)
    if (p === this.holder && !p.gk) {
      p.tx = clamp(dir * (HL - 5), -HL + 4, HL - 4);
      p.ty = clamp(p.y * 0.75 + (this.rng() - 0.5) * 3, -HW + 4, HW - 4);
      return;
    }
    const ballU = ballX / PITCH.length + 0.5;
    const teamHasBall = this.holder && this.holder.team === p.team;

    if (p.gk) {
      // sulla linea tra palla e centro porta, un po' avanti
      const gx = dir * (HL - 2.5);
      const spread = clamp(ballY * 0.32, -7, 7);
      p.tx = gx;
      p.ty = spread;
      return;
    }

    // blocco squadra: scivola con la palla, i reparti si compattano
    const shift = (ballU - 0.5) * PITCH.length * 0.62 * dir;
    let tx = p.baseX + shift * (p.role === 'st' ? 0.7 : 1);
    let ty = p.baseY + (ballY - p.baseY) * 0.22;

    if (!teamHasBall) {
      // difesa: la linea arretra e si stringe verso la palla
      tx -= dir * 6;
      ty += (ballY - ty) * 0.18;
    } else {
      // attacco: gli attaccanti cercano la profondità
      if (p.role === 'st') tx += dir * 6;
      if (p.role === 'lw' || p.role === 'rw') tx += dir * 3;
    }

    // i due difensori più vicini alla palla la pressano
    const pressing = this.#pressingPlayers(p.team);
    const isPresser = pressing.includes(p);
    if (isPresser) {
      const target = this.holder ?? this.ball;
      tx = target.x - dir * 1.4;
      ty = target.y;
    }

    p.tx = clamp(tx, -HL + 4, HL - 4);
    p.ty = clamp(ty, -HW + 3, HW - 3);
  }

  #pressingPlayers(team) {
    const opponents = this.players.filter((p) => p.team !== team);
    const ref = this.holder ?? this.ball;
    return opponents
      .filter((p) => !p.gk)
      .map((p) => ({ p, d: Math.hypot(p.x - ref.x, p.y - ref.y) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
      .map((x) => x.p);
  }

  // ── fuori campo, gol, rimesse ──────────────────────────────────────────
  #checkBounds() {
    const b = this.ball;

    // gol: solo l'azione decisa dal server può segnare, tutto il resto viene
    // parato o finisce fuori (il risultato non si sblocca giocando meglio)
    const goalLine = HL;
    const insideGoal = Math.abs(b.x) > goalLine - 0.4 && Math.abs(b.y) < GOAL_HALF && b.z < 2.44;
    if (insideGoal && (this.goalPending || this.shot?.decisive)) {
      const scoringTeam = b.x > 0 ? 'home' : 'away';
      this.shot = null;
      this.#scoreGoal(scoringTeam);
      return;
    }
    if (insideGoal) {
      // nessun gol assegnato: il pallone esce dal fondo
      this.ball.x = Math.sign(b.x) * (goalLine + 1);
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.z = 0;
    }

    // palla fuori: fallo laterale
    if (Math.abs(b.y) > HW - 0.3) {
      const side = Math.sign(b.y);
      const team = this.lastTouch?.team === 'home' ? 'away' : 'home';
      const spotX = clamp(b.x, -HL + 8, HL - 8);
      this.emit('out', { kind: 'throw', team });
      this.#deadBall(spotX, side * (HW - 0.8), team);
      return;
    }

    // fondo campo: rinvio o calcio d'angolo
    if (Math.abs(b.x) > goalLine - 0.3) {
      const attacking = this.lastTouch?.team ?? 'home';
      const isCorner = (b.x > 0 && attacking === 'home') || (b.x < 0 && attacking === 'away');
      if (isCorner) {
        this.emit('out', { kind: 'corner' });
        this.#deadBall(Math.sign(b.x) * (HL - 1.2), Math.sign(b.y || 1) * (HW - 1.2), attacking);
      } else {
        this.emit('out', { kind: 'goalkick' });
        const defTeam = b.x > 0 ? 'away' : 'home';
        this.#deadBall(Math.sign(b.x) * (HL - 6), 0, defTeam);
      }
    }
  }

  #deadBall(x, y, team) {
    this.holder = null;
    this.attack = null;
    this.shot = null;
    this.ball = { x, y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };
    this.mode = 'dead';
    this.timer = 1.1;
    this.throwTeam = team;
    // il giocatore più vicino si avvicina al punto di rimessa
    const taker = this.#nearest(team, x, y, (p) => !p.gk);
    if (taker) {
      taker.x = x - this.attackDir(team) * 1.2;
      taker.y = y;
    }
  }

  #scoreGoal(team) {
    this.score[team] += 1;
    this.emit('goal', { team, score: { ...this.score } });

    // esultanza: i compagni alzano le braccia vicino al marcatore
    const scorer = this.lastTouch?.team === team ? this.lastTouch : this.holder;
    if (scorer) {
      scorer.anim = 'celebrate';
      scorer.animT = 0;
      for (const p of this.players) {
        if (p.team !== team || p === scorer) continue;
        if (Math.hypot(p.x - scorer.x, p.y - scorer.y) < 30) {
          p.anim = 'celebrate';
          p.animT = 0;
        }
      }
    }

    this.concededBy = team === 'home' ? 'away' : 'home';
    this.mode = 'celebrate';
    this.timer = (this.remaining ?? 99) < 20 ? 1.0 : 1.9;
    this.holder = null;
    this.attack = null;
    this.goalPending = null;
    this.pending = null;
    this.shot = null;
    this.pendingTimer = 1.4;
    // la palla resta in rete durante l'esultanza (si ferma lì)
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.z = 0;
  }

  /** Il portiere para? Serve al chiamante solo per gli eventi visivi. */
  keeperFor(team) {
    return this.players.find((p) => p.team === team && p.gk);
  }

  /**
   * Stato per il renderer: coordinate (u, v) 0..1 e animazione.
   */
  renderState() {
    return {
      players: this.players.map((p) => ({
        u: p.x / PITCH.length + 0.5,
        v: p.y / PITCH.width + 0.5,
        vx: p.vx,
        vy: p.vy,
        speed: clamp(p.speed / 9, 0, 1),
        facing: p.facing,
        anim: p.anim,
        animT: p.animT,
        gk: p.gk,
        team: p.team,
      })),
      ball: {
        u: this.ball.x / PITCH.length + 0.5,
        v: this.ball.y / PITCH.width + 0.5,
        z: this.ball.z,
        speed: Math.hypot(this.ball.vx, this.ball.vy),
      },
      mode: this.mode,
    };
  }
}
