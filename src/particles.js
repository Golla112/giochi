/** Particelle leggere (monete e scintille) per le vincite. */

import { Sprite } from 'pixi.js';

export class Particles {
  constructor(layer, textures) {
    this.layer = layer;
    this.textures = textures;
    this.items = [];
  }

  burst(x, y, { count = 14, kind = 'coin', spread = 1 } = {}) {
    const texture = this.textures[kind] ?? this.textures.coin;
    for (let i = 0; i < count; i++) {
      const sprite = new Sprite(texture);
      const size = kind === 'spark' ? 18 + Math.random() * 22 : 22 + Math.random() * 20;
      sprite.anchor.set(0.5);
      sprite.width = size;
      sprite.height = size;
      sprite.position.set(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 30);
      sprite.alpha = 1;
      this.layer.addChild(sprite);

      this.items.push({
        sprite,
        vx: (Math.random() - 0.5) * 420 * spread,
        vy: -(180 + Math.random() * 320) * spread,
        gravity: 1250,
        life: 900 + Math.random() * 500,
        age: 0,
        spin: (Math.random() - 0.5) * 9,
      });
    }
  }

  update(dt) {
    if (!this.items.length) return;
    const s = dt / 1000;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.age += dt;
      p.vy += p.gravity * s;
      p.sprite.x += p.vx * s;
      p.sprite.y += p.vy * s;
      p.sprite.rotation += p.spin * s;

      const remaining = 1 - p.age / p.life;
      p.sprite.alpha = Math.max(0, Math.min(1, remaining * 1.6));

      if (p.age >= p.life) {
        p.sprite.destroy();
        this.items.splice(i, 1);
      }
    }
  }
}
