/** Micro tween engine guidato dal ticker Pixi: niente dipendenze extra. */

export const ease = {
  linear: (t) => t,
  outCubic: (t) => 1 - (1 - t) ** 3,
  outQuart: (t) => 1 - (1 - t) ** 4,
  outQuint: (t) => 1 - (1 - t) ** 5,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
  outElastic: (t) => {
    if (t === 0 || t === 1) return t;
    return 2 ** (-9 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
};

export class Tweens {
  constructor() {
    this.list = [];
  }

  /**
   * @param {object} target oggetto da animare (anche una "proxy")
   * @param {object} to proprieta' finali numeriche
   * @param {object} opts { duration ms, delay ms, ease, onComplete }
   */
  to(target, to, { duration = 400, delay = 0, easing = ease.outCubic, onComplete } = {}) {
    const from = {};
    for (const key of Object.keys(to)) from[key] = target[key] ?? 0;
    this.list.push({ target, from, to, duration, delay, easing, elapsed: 0, onComplete, done: false });
    return this;
  }

  update(dt) {
    for (const t of this.list) {
      if (t.done) continue;
      if (t.delay > 0) {
        t.delay -= dt;
        continue;
      }
      t.elapsed += dt;
      const p = Math.min(1, t.elapsed / t.duration);
      const e = t.easing(p);
      for (const key of Object.keys(t.to)) {
        t.target[key] = t.from[key] + (t.to[key] - t.from[key]) * e;
      }
      if (p >= 1) {
        t.done = true;
        t.onComplete?.();
      }
    }
    if (this.list.some((t) => t.done)) this.list = this.list.filter((t) => !t.done);
  }
}

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
