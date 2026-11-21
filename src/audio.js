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
    if (this.muted) this.stopLoop();
    return this.muted;
  }
}

export const audio = new AudioManager();
