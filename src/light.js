// Lantern light. Darkness is painted on a small canvas, light is cut out of it, and stretching it
// over the yard softens every edge. Hedges throw shadows away from the keeper.
import { W, H, N, xOf, yOf } from './maze.js';
import { at, lanterns, fearMax } from './engine.js';
import { MOONS } from './moons.js';

const K = 7, RAYS = 220, STEP = 0.15, INTO = 0.55; // pixels per tile; how far light soaks into a hedge

export class Light {
  constructor(pad) {
    this.pad = pad;
    this.cv = document.createElement('canvas');
    this.cv.width = Math.round((W + 2 * pad) * K);
    this.cv.height = Math.round((H + 2 * pad) * K);
    this.g = this.cv.getContext('2d');
    this.flashes = [];
  }

  flash(x, y, r, life, now) { this.flashes.push({ x, y, r, life, t: now }); }

  px(v) { return (v + 0.5 + this.pad) * K; }

  // The outline of what the lantern reaches.
  reach(wall, x, y, far) {
    const path = new Path2D();
    for (let i = 0; i < RAYS; i++) {
      const a = (i / RAYS) * 6.28319, dx = Math.cos(a), dy = Math.sin(a);
      let d = 0.3, end = far;
      for (; d < end; d += STEP) {
        const cx = Math.round(x + dx * d), cy = Math.round(y + dy * d);
        if (cx < 0 || cy < 0 || cx >= W || cy >= H) { end = Math.min(end, d + INTO); break; }
        if (wall[cy * W + cx]) { end = Math.min(far, d + INTO); break; }
      }
      path.lineTo(this.px(x + dx * end), this.px(y + dy * end));
    }
    path.closePath();
    return path;
  }

  pool(x, y, r, strength, rgb = '0,0,0', core = 0.35) {
    const { g } = this, l = g.createRadialGradient(this.px(x), this.px(y), 0, this.px(x), this.px(y), r * K);
    l.addColorStop(0, `rgba(${rgb},${strength})`);
    l.addColorStop(core, `rgba(${rgb},${strength * 0.85})`);
    l.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = l;
  }
  spot(x, y, r, strength) {
    this.pool(x, y, r, strength);
    this.g.beginPath();
    this.g.arc(this.px(x), this.px(y), r * K, 0, 7);
    this.g.fill();
  }

  draw(out, s, now, size, harmless) {
    const { g, cv } = this, [x, y] = at(s.player), warm = s.fear > 0 ? Math.min(1, s.fear / fearMax(s) + 0.35) : 0;
    const flicker = Math.sin(now * 9) * 0.06 + Math.sin(now * 23) * 0.04;
    const far = (s.fog ? 4.6 : s.moon === 'black' ? 4.2 : 9.5) + 4 * warm + flicker, tint = MOONS[s.moon]?.dark;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = s.fog ? `rgba(38,50,56,${0.95 - 0.3 * warm})` : tint ? `rgba(${tint},${(s.moon === 'black' ? 0.9 : 0.62) - 0.2 * warm})` : `rgba(5,9,12,${0.4 - 0.18 * warm})`;
    g.fillRect(0, 0, cv.width, cv.height);
    if (s.fog) this.billow(now);

    g.globalCompositeOperation = 'destination-out';
    const path = this.reach(s.wall, x, y, far);
    this.pool(x, y, far, 1, '0,0,0', 0.5);
    g.fill(path);
    this.spot(x, y, 1.6, 0.9);
    for (let c = 0; c < N; c++) {
      if (s.grain[c] === 2) this.spot(xOf(c), yOf(c), 2.1 + flicker, 0.85);
      else if (s.grain[c] > 2) this.spot(xOf(c), yOf(c), 1.2, 0.8);
      else if (s.grain[c] && s.left <= 6) this.spot(xOf(c), yOf(c), 1.2, 0.9);
    }
    for (const b of s.shots) this.spot(b.x, b.y, b.kind === 'great' ? 4 : 1.9, 0.9);
    for (const o of s.souls) this.spot(o.x, o.y, 1, 0.8);
    for (const [lx, ly] of lanterns(s)) this.spot(lx, ly, 2, 0.9);
    if (s.relic) this.spot(...at(s.relic), 1.6, 0.9);
    if (s.boss) this.spot(s.boss.x, s.boss.y, 3, 0.8);
    for (const gr of s.graves) if (gr.c >= 0) this.spot(xOf(gr.c), yOf(gr.c), 1, 0.7);
    if (harmless) {
      for (const h of s.hunters) this.spot(...at(h), 1.4, 0.9);
      for (const d of s.dreads) this.spot(d.x, d.y, d.r + 0.6, 0.9);
    }
    this.flashes = this.flashes.filter((f) => now - f.t < f.life);
    for (const f of this.flashes) this.spot(f.x, f.y, f.r, (1 - (now - f.t) / f.life) ** 0.6);
    this.stretch(out, size, 'source-over');

    // The same reach again, as warmth on whatever the lantern touches.
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, cv.width, cv.height);
    this.pool(x, y, far, 0.15 + 0.12 * warm, '242,150,60', 0.15);
    g.fill(path);
    this.stretch(out, size, 'lighter');
  }

  billow(now) {
    const { g, cv } = this;
    for (let i = 0; i < 9; i++) {
      const r = (4 + (i % 3)) * K, x = ((i * 47 + now * (5 + (i % 4) * 2)) % (cv.width + 2 * r)) - r, y = ((i * 71) % cv.height) + Math.sin(now * 0.4 + i) * K;
      const l = g.createRadialGradient(x, y, 0, x, y, r);
      l.addColorStop(0, 'rgba(96,116,122,.38)');
      l.addColorStop(1, 'rgba(96,116,122,0)');
      g.fillStyle = l;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }

  stretch(out, size, how) {
    out.save();
    out.globalCompositeOperation = how;
    out.imageSmoothingEnabled = true;
    out.drawImage(this.cv, 0, 0, size.width, size.height);
    out.restore();
  }
}
