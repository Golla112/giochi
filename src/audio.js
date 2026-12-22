/**
 * Audio con Howler: un'istanza per effetto, loop dei rulli gestito a parte
 * in modo che parta/fermi senza sovrapporsi al jingle di vincita.
 */

import { Howl, Howler } from 'howler';

import { asset } from './assets.js';

const FILES = {
  loop: asset('assets/audio/reel-loop.wav'),
  tick: asset('assets/audio/tick.wav'),
  stop: asset('assets/audio/reel-stop.wav'),
  scatter: asset('assets/audio/scatter.wav'),
  win: asset('assets/audio/win.wav'),
  bigwin: asset('assets/audio/bigwin.wav'),
  bonus: asset('assets/audio/bonus.wav'),
  click: asset('assets/audio/click.wav'),
  coin: asset('assets/audio/coin.wav'),
};

const VOLUME = {
  loop: 0.16,
  tick: 0.28,
  stop: 0.4,
  scatter: 0.55,
  win: 0.5,
  bigwin: 0.6,
  bonus: 0.6,
  click: 0.3,
  coin: 0.22,
};

class AudioManager {
  constructor() {
    this.sounds = {};
    this.muted = false;
    this.loopId = null;
    this.ready = false;
  }

  init() {
    if (this.ready) return;
    this.ready = true;
    for (const [key, src] of Object.entries(FILES)) {
      this.sounds[key] = new Howl({
        src: [src],
        volume: VOLUME[key] ?? 0.4,
        loop: key === 'loop',
        preload: true,
        html5: key === 'loop',
      });
    }
    // iOS/Safari: il contesto audio parte solo dopo un gesto dell'utente.
    const unlock = () => {
      Howler.ctx?.resume?.();
      this.sounds.click?.play?.();
      this.sounds.click?.stop?.();
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { once: true });
  }

  play(key) {
    if (this.muted || !this.sounds[key]) return;
    this.sounds[key].play();
  }

  startLoop() {
    if (this.muted || !this.sounds.loop) return;
    if (this.loopId !== null && this.sounds.loop.playing(this.loopId)) return;
    this.loopId = this.sounds.loop.play();
  }

  stopLoop() {
    if (this.sounds.loop && this.loopId !== null) {
      this.sounds.loop.stop(this.loopId);
      this.loopId = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    Howler.mute(this.muted);
    if (this.muted) { this.stopLoop(); this.stopTease(0.05); }
    return this.muted;
  }

  /** Suspense: tono che sale e pulsa mentre l'ultimo rullo gira a lungo. */
  startTease() {
    if (this.muted) return;
    const ctx = Howler.ctx;
    if (!ctx || !ctx.createOscillator) return;
    this.stopTease(0.05);
    try {
      if (ctx.state === 'suspended') ctx.resume?.();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(64, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 2.6);
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(4.5, now);
      lfo.frequency.linearRampToValueAtTime(10, now + 2.6);
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(0.035, now);
      lfoDepth.gain.linearRampToValueAtTime(0.075, now + 2.6);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.09, now + 0.25);
      gain.gain.linearRampToValueAtTime(0.13, now + 2.4);
      lfo.connect(lfoDepth).connect(gain.gain);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      lfo.start(now);
      this.teaseNodes = { osc, lfo, gain };
      this.sounds.loop?.volume?.(0.3, this.loopId);
    } catch { this.teaseNodes = null; }
  }

  stopTease(fade = 0.12) {
    const nodes = this.teaseNodes;
    this.teaseNodes = null;
    this.sounds.loop?.volume?.(VOLUME.loop, this.loopId);
    if (!nodes) return;
    const ctx = Howler.ctx;
    try {
      const now = ctx.currentTime;
      nodes.gain.gain.cancelScheduledValues(now);
      nodes.gain.gain.setTargetAtTime(0.0001, now, 0.06);
      nodes.osc.stop(now + fade + 0.2);
      nodes.lfo.stop(now + fade + 0.2);
    } catch {}
  }

  /** Breve suono discendente del near-miss. */
  nearMiss() {
    if (this.muted) return;
    const ctx = Howler.ctx;
    if (!ctx || !ctx.createOscillator) return;
    try {
      if (ctx.state === 'suspended') ctx.resume?.();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(330, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.35);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.1, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    } catch {}
  }
}

export const audio = new AudioManager();
