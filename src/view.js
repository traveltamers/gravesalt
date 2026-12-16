// Draws the yard. Reads the game state; never changes it.
import { W, H, N, NEXT, xOf, yOf, dist } from './grid.js';
import { saltMax } from './engine.js';
import { GHOSTS } from './ghosts.js';
import { drawGhost, drawKeeper, drawStone, HUE } from './sprites.js';

const GLIDE = 0.13;
const PRAISE = ['', '', 'a pair', 'a trio', 'grand circle', 'mass burial', 'all souls'];
const ease = (p) => 1 - (1 - Math.min(1, Math.max(0, p))) ** 3;
const lerp = (a, b, p) => a + (b - a) * p;
const speck = (c, i) => { const v = Math.sin(c * 127.1 + i * 311.7) * 43758.5453; return v - Math.floor(v); };

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.reset();
  }

  reset() {
    this.move = null;
    this.glides = new Map();
    this.born = new Map();
    this.parts = [];
    this.floats = [];
    this.dying = [];
    this.flash = null;
    this.shake = 0;
    this.red = 0;
    this.flip = false;
    this.hold = 0;
    this.ground = null;
  }

  resize() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    const size = Math.floor(Math.min(box.width, box.height)), dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.style.width = this.canvas.style.height = size + 'px';
    this.canvas.width = this.canvas.height = Math.round(size * dpr);
    this.u = this.canvas.width / (W + 0.7);
    this.ground = null;
  }

  px(c) { return (xOf(c) + 0.85) * this.u; }
  py(c) { return (yOf(c) + 0.85) * this.u; }

  cellAt(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect(), k = this.canvas.width / r.width / this.u;
    const x = Math.floor((clientX - r.left) * k - 0.35), y = Math.floor((clientY - r.top) * k - 0.35);
    return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
  }

  // ------------------------------------------------------------ reacting to events

  react(events, s, now) {
    let delay = 0;
    for (const e of events) {
      if (e.type === 'banish') {
        this.dying.push({ c: e.c, ghost: e.ghost, t: now + 0.1 + delay });
        this.burst(e.c, 16, HUE[e.ghost], 3.4, now + 0.1 + delay);
        delay += 0.06;
      } else REACT[e.type]?.call(this, e, now);
    }
  }

  burst(c, n, color, speed, t) {
    if (this.calm) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = speed * (0.3 + Math.random() * 0.7);
      this.parts.push({ x: xOf(c) + 0.85, y: yOf(c) + 0.85, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, t, life: 0.35 + Math.random() * 0.4, r: 0.02 + Math.random() * 0.045, color });
    }
    if (this.parts.length > 700) this.parts.splice(0, this.parts.length - 700);
  }

  say(text, cells, size, color, t, dy = 0) {
    const mean = (f) => cells.reduce((a, c) => a + f(c), 0) / cells.length;
    this.floats.push({ text, x: mean(xOf) + 0.85, y: mean(yOf) + 0.85 + dy, size, color, t });
  }

  // ------------------------------------------------------------ drawing

  draw(s, now, dt, hints) {
    const { g, u } = this;
    if (!u) return;
    this.hold = Math.max(0, this.hold - dt);
    if (!this.ground || this.groundStone !== s.stone) this.paintGround(s);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.ground, 0, 0);
    if (this.shake > 0.004 && !this.calm) g.translate((Math.random() - 0.5) * this.shake * u, (Math.random() - 0.5) * this.shake * u);
    this.shake *= 0.86 ** (dt * 60);
    this.drawGraves(s, now);
    this.drawLure(s, now);
    this.drawHints(s, now, hints, false);
    this.drawSalt(s);
    this.drawFlash(now);
    this.drawThreads(s, now);
    for (const gh of s.ghosts) this.drawIntent(gh, now);
    for (let c = 0; c < N; c++) if (s.stone[c]) drawStone(g, this.px(c), this.py(c), u, c % 3);
    const [kx, ky, walk] = this.keeperAt(s, now);
    drawKeeper(g, kx, ky, u, now, { flip: this.flip, walk });
    for (const gh of s.ghosts) this.drawOne(s, gh, now);
    this.drawDying(now);
    this.drawLight(s, kx, ky, now);
    this.drawHints(s, now, hints, true);
    this.drawParts(now, dt);
    this.drawFloats(now);
    this.drawPain(dt, s.hp === 1 && s.phase === 'play' ? 0.2 + 0.14 * Math.sin(now * 6.6) : 0);
  }

  paintGround(s) {
    const { u } = this, size = this.canvas.width, cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const g = cv.getContext('2d');
    const hue = [165, 150, 190, 130, 265, 200, 175, 235, 145, 285][(s.night - 1) % 10];
    g.fillStyle = `hsl(${hue} 18% 11%)`;
    g.fillRect(0, 0, size, size);
    g.lineCap = 'round';
    for (let c = 0; c < N; c++) this.paintTile(g, c, hue, u);
    this.paintFence(g, size, u);
    this.ground = cv;
    this.groundStone = s.stone;
  }

  paintTile(g, c, hue, u) {
    const x = (xOf(c) + 0.35) * u, y = (yOf(c) + 0.35) * u;
    g.fillStyle = `hsl(${hue} ${17 + speck(c, 1) * 7}% ${((xOf(c) + yOf(c)) % 2 ? 14.5 : 16.5) + speck(c, 2) * 1.6}%)`;
    g.fillRect(x, y, u + 1, u + 1);
    g.strokeStyle = `hsl(${hue} 22% 25%)`;
    g.lineWidth = Math.max(1, u * 0.022);
    for (let i = 0; i < 3; i++) {
      if (speck(c, i + 5) <= 0.5) continue;
      const tx = x + u * (0.15 + 0.7 * speck(c, i + 9)), ty = y + u * (0.3 + 0.6 * speck(c, i + 13));
      for (const lean of [-0.06, 0, 0.06]) {
        g.beginPath();
        g.moveTo(tx, ty);
        g.quadraticCurveTo(tx, ty - u * 0.07, tx + lean * u, ty - u * 0.12);
        g.stroke();
      }
    }
  }

  paintFence(g, size, u) {
    const a = 0.2 * u, b = size - a, k = u * 0.12;
    const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    g.strokeStyle = '#4a5a55';
    g.lineWidth = u * 0.05;
    g.strokeRect(a, a, b - a, b - a);
    for (let p = 0.35 * u; p <= size; p += 0.5 * u) {
      line(p, a - k, p, a + k);
      line(p, b - k, p, b + k);
      line(a - k, p, a + k, p);
      line(b - k, p, b + k, p);
    }
  }

  drawGraves(s, now) {
    const { g, u } = this;
    for (const gr of s.graves) {
      const x = this.px(gr.c), y = this.py(gr.c), near = Math.max(0, 1 - (gr.t - 1) / 4), beat = 0.5 + 0.5 * Math.sin(now * (4 + near * 8));
      g.fillStyle = '#0b1010';
      g.beginPath();
      g.ellipse(x, y, u * (0.24 + near * 0.12), u * (0.16 + near * 0.1), 0, 0, 7);
      g.fill();
      g.strokeStyle = HUE[gr.type];
      g.globalAlpha = 0.35 + 0.5 * near * beat;
      g.lineWidth = u * 0.05;
      g.stroke();
      g.globalAlpha = 1;
      this.text(Math.max(1, gr.t), x, y + u * 0.02, u * 0.34, HUE[gr.type]);
    }
  }

  drawLure(s, now) {
    if (!s.lure) return;
    const { g, u } = this, x = this.px(s.lure.c), y = this.py(s.lure.c), last = s.lure.t <= 5 ? 0.45 + 0.55 * Math.sin(now * 14) ** 2 : 1;
    const glow = g.createRadialGradient(x, y - u * 0.1, 0, x, y - u * 0.1, u * 0.85);
    glow.addColorStop(0, `rgba(122,232,170,${0.42 * last})`);
    glow.addColorStop(1, 'rgba(122,232,170,0)');
    g.fillStyle = glow;
    g.fillRect(x - u, y - u, 2 * u, 2 * u);
    g.fillStyle = '#d9e6d2';
    g.fillRect(x - u * 0.07, y + u * 0.04, u * 0.14, u * 0.28);
    const sway = Math.sin(now * 8) * 0.03 * u, h = u * (0.3 + 0.03 * Math.sin(now * 13));
    g.fillStyle = `rgba(122,232,170,${last})`;
    g.beginPath();
    g.moveTo(x + sway, y - h);
    g.quadraticCurveTo(x + u * 0.16, y - u * 0.02, x, y + u * 0.03);
    g.quadraticCurveTo(x - u * 0.16, y - u * 0.02, x + sway, y - h);
    g.fill();
    if (s.lure.t <= 5) this.text(s.lure.t, x + u * 0.3, y + u * 0.25, u * 0.28, '#7ae8aa');
  }

  text(t, x, y, size, color) {
    const { g } = this;
    g.fillStyle = color;
    g.font = `${size}px Fell`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t, x, y);
  }

  // Promises lie on the ground; dangers are drawn over everything.
  drawHints(s, now, hints, danger) {
    if (!hints || s.phase !== 'play') return;
    const beat = 0.5 + 0.5 * Math.sin(now * 7);
    hints.forEach((h, dir) => {
      const c = dir === 4 ? s.pc : NEXT[s.pc][dir];
      if (c < 0 || !h) return;
      if (h.hurt === danger && (h.hurt || h.n)) h.hurt ? this.drawCross(c, beat) : this.drawPromise(c, h, beat);
    });
  }

  drawCross(c, beat) {
    const { g, u } = this, x = this.px(c), y = this.py(c), r = u * 0.28;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - r, y - r); g.lineTo(x + r, y + r);
    g.moveTo(x + r, y - r); g.lineTo(x - r, y + r);
    g.globalAlpha = 0.55;
    g.strokeStyle = '#0d1418';
    g.lineWidth = u * 0.15;
    g.stroke();
    g.globalAlpha = 0.75 + 0.25 * beat;
    g.strokeStyle = '#ff5a45';
    g.lineWidth = u * 0.075;
    g.stroke();
    g.globalAlpha = 1;
  }

  drawPromise(c, h, beat) {
    const { g, u } = this;
    g.fillStyle = '#fff3d0';
    g.globalAlpha = 0.14 + 0.12 * beat;
    for (const i of h.inside) g.fillRect(this.px(i) - u / 2, this.py(i) - u / 2, u, u);
    g.fillStyle = '#f2a541';
    g.globalAlpha = 0.3 + 0.3 * beat;
    g.fillRect(this.px(c) - u * 0.44, this.py(c) - u * 0.44, u * 0.88, u * 0.88);
    g.globalAlpha = 1;
    this.text('×' + h.n, this.px(c), this.py(c) + u * 0.03, u * 0.5, '#fff3d0');
  }

  // A poured line: a ragged core with loose grains scattered either side.
  drawSalt(s) {
    const { g, u } = this, n = s.salt.length, spare = saltMax(s) - n;
    for (let i = 0; i < n; i++) {
      const c = s.salt[i], next = i + 1 < n ? s.salt[i + 1] : s.pc, linked = dist(c, next) === 1;
      const x = this.px(c), y = this.py(c), dx = linked ? this.px(next) - x : 0, dy = linked ? this.py(next) - y : 0;
      g.globalAlpha = i + spare < 4 && s.phase === 'play' ? 0.3 + 0.17 * (i + spare) : 1; // about to blow away
      g.fillStyle = '#0005';
      this.grains(c, x, y + u * 0.035, dx, dy, 14, 0.12, 0.17);
      g.fillStyle = '#d3cbb4';
      this.grains(c, x, y, dx, dy, 26, 0.17, 0.12);
      g.fillStyle = '#fffaf0';
      this.grains(c + 500, x, y, dx, dy, 30, 0.1, 0.11);
      this.grains(c + 900, x, y, dx, dy, 13, 0.46, 0.04);
    }
    g.globalAlpha = 1;
  }

  grains(seed, x, y, dx, dy, n, spread, size) {
    const { g, u } = this;
    for (let j = 0; j < n; j++) {
      const p = j / n, r = u * size * (0.55 + 0.75 * speck(seed, j + 60));
      g.fillRect(x + dx * p + (speck(seed, j + 20) - 0.5) * u * spread - r / 2, y + dy * p + (speck(seed, j + 40) - 0.5) * u * spread - r / 2, r, r);
    }
  }

  drawFlash(now) {
    const f = this.flash, { g, u } = this;
    if (!f) return;
    const p = (now - f.t) / 0.5;
    if (p >= 1) { this.flash = null; return; }
    g.globalAlpha = (1 - p) ** 1.5;
    g.fillStyle = '#fff6dc';
    const r = u * (0.5 + p * 0.06);
    for (const c of f.inside) g.fillRect(this.px(c) - r, this.py(c) - r, r * 2, r * 2);
    g.fillStyle = '#f2a541';
    for (const c of f.ring) { g.beginPath(); g.arc(this.px(c), this.py(c) - p * u * 0.3, u * 0.34 * (1 - p), 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }

  drawThreads(s, now) {
    const { g, u } = this, seen = new Map();
    for (const gh of s.ghosts) {
      if (!gh.link) continue;
      if (!seen.has(gh.link)) { seen.set(gh.link, gh); continue; }
      const [x1, y1] = this.ghostAt(seen.get(gh.link), now), [x2, y2] = this.ghostAt(gh, now);
      g.strokeStyle = HUE.twin;
      g.globalAlpha = 0.5;
      g.lineWidth = u * 0.03;
      g.setLineDash([u * 0.1, u * 0.1]);
      g.beginPath();
      g.moveTo(x1, y1);
      g.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + u * 0.5, x2, y2);
      g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
    }
  }

  drawIntent(gh, now) {
    if (!gh.path.length) return;
    const { g, u } = this, end = gh.path.at(-1), prev = gh.path.at(-2) ?? gh.c;
    const ang = Math.atan2(yOf(end) - yOf(prev), xOf(end) - xOf(prev)), x = this.px(end), y = this.py(end);
    const back = u * 0.22 - Math.sin(now * 6) * 0.03 * u;
    g.strokeStyle = HUE[gh.type];
    g.lineWidth = u * 0.06;
    g.lineCap = g.lineJoin = 'round';
    if (gh.path.length > 1) { g.globalAlpha = 0.4; g.beginPath(); g.moveTo(this.px(gh.c), this.py(gh.c)); g.lineTo(x, y); g.stroke(); }
    g.globalAlpha = 0.85;
    g.save();
    g.translate(x - Math.cos(ang) * back, y - Math.sin(ang) * back);
    g.rotate(ang);
    g.beginPath();
    g.moveTo(-u * 0.08, -u * 0.13);
    g.lineTo(u * 0.06, 0);
    g.lineTo(-u * 0.08, u * 0.13);
    g.stroke();
    g.restore();
    g.globalAlpha = 1;
  }

  keeperAt(s, now) {
    const m = this.move;
    if (!m || m.to !== s.pc) return [this.px(s.pc), this.py(s.pc), 0];
    const p = ease((now - m.t) / (GLIDE * 0.8));
    return [lerp(this.px(m.from), this.px(m.to), p), lerp(this.py(m.from), this.py(m.to), p), p];
  }

  ghostAt(gh, now) {
    const a = this.glides.get(gh.id), legs = a ? a.cells.length - 1 : 0;
    const p = a ? ease((now - a.t - 0.03) / GLIDE) * legs : 1;
    if (!a || a.cells.at(-1) !== gh.c || p >= legs) return [this.px(gh.c), this.py(gh.c)];
    const i = Math.floor(p), from = a.cells[i], to = a.cells[i + 1];
    return [lerp(this.px(from), this.px(to), p - i), lerp(this.py(from), this.py(to), p - i)];
  }

  drawOne(s, gh, now) {
    const { g, u } = this, [x, y] = this.ghostAt(gh, now), frozen = gh.stun > 0;
    const grow = this.born.has(gh.id) ? ease((now - this.born.get(gh.id)) / 0.35) : 1;
    drawGhost(g, gh.type, x, y, u * (0.4 + 0.6 * grow), now, {
      seed: gh.id * 1.3, alpha: frozen ? 0.6 : 1, still: frozen, flip: xOf(s.pc) < xOf(gh.c),
      tired: gh.type === 'hound' && !gh.path.length, awake: gh.path.length > 0 || gh.clock % 2 === 1,
    });
    if (frozen) {
      g.strokeStyle = '#9fe0f0';
      g.lineWidth = u * 0.035;
      g.strokeRect(x - u * 0.36, y - u * 0.4, u * 0.72, u * 0.8);
    }
    if (!GHOSTS[gh.type].boss) return;
    g.fillStyle = '#f2a541';
    for (let i = 0; i < gh.hp; i++) { g.beginPath(); g.arc(x + (i - (gh.hp - 1) / 2) * u * 0.2, y + u * 0.66, u * 0.06, 0, 7); g.fill(); }
  }

  drawDying(now) {
    this.dying = this.dying.filter((d) => now - d.t < 0.4);
    for (const d of this.dying) {
      const p = Math.max(0, (now - d.t) / 0.4);
      drawGhost(this.g, d.ghost, this.px(d.c), this.py(d.c) - p * p * this.u * 1.2, this.u, now, { white: p < 0.25, alpha: 1 - p, sx: 1 - p * 0.6, sy: 1 + p * 0.9 });
    }
  }

  drawLight(s, x, y, now) {
    const { g, u } = this, size = this.canvas.width, r = u * (4.2 + s.hp * 1.1 + Math.sin(now * 9) * 0.06) * 1.5;
    const l = g.createRadialGradient(x, y, u * 0.6, x, y, r);
    l.addColorStop(0, 'rgba(242,165,65,.13)');
    l.addColorStop(0.45, 'rgba(8,12,14,.06)');
    l.addColorStop(1, 'rgba(6,10,13,.55)');
    g.fillStyle = l;
    g.fillRect(-u, -u, size + 2 * u, size + 2 * u);
  }

  drawParts(now, dt) {
    const { g, u } = this, step = this.hold > 0 ? 0 : dt, drag = 0.92 ** (step * 60);
    this.parts = this.parts.filter((p) => now - p.t < p.life);
    for (const p of this.parts) {
      if (now < p.t) continue;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.vx *= drag;
      p.vy = p.vy * drag + 2.5 * step;
      g.globalAlpha = 1 - (now - p.t) / p.life;
      g.fillStyle = p.color;
      g.fillRect((p.x - p.r) * u, (p.y - p.r) * u, p.r * 2 * u, p.r * 2 * u);
    }
    g.globalAlpha = 1;
  }

  drawFloats(now) {
    const { g, u } = this, wide = this.canvas.width;
    this.floats = this.floats.filter((f) => now - f.t < 1.1);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const f of this.floats) {
      const p = (now - f.t) / 1.1;
      if (p < 0) continue;
      const pop = p < 0.12 ? 0.6 + (p / 0.12) * 0.55 : 1.15 - Math.min(0.15, (p - 0.12) * 1.2);
      g.font = `${f.size * u * pop}px "Fell SC"`;
      const half = g.measureText(f.text).width / 2 + u * 0.3;
      const x = Math.min(Math.max(f.x * u, half), wide - half), y = Math.max((f.y - ease(p) * 0.9) * u, u * 0.7);
      g.globalAlpha = Math.min(1, (1 - p) * 3);
      g.strokeStyle = '#0d1418';
      g.lineWidth = u * 0.13;
      g.strokeText(f.text, x, y);
      g.fillStyle = f.color;
      g.fillText(f.text, x, y);
    }
    g.globalAlpha = 1;
  }

  drawPain(dt, dread) {
    const { g } = this, size = this.canvas.width, mid = size / 2;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const red = Math.max(this.red, dread);
    if (red < 0.02) return;
    const v = g.createRadialGradient(mid, mid, size * 0.25, mid, mid, size * 0.72);
    v.addColorStop(0, 'rgba(216,80,63,0)');
    v.addColorStop(1, `rgba(216,80,63,${red * 0.7})`);
    g.fillStyle = v;
    g.fillRect(0, 0, size, size);
    this.red *= 0.9 ** (dt * 60);
  }
}

// How the yard answers each thing that happens. Called with the View as `this`.
const REACT = {
  walk(e, now) {
    this.move = { from: e.from, to: e.to, t: now };
    if (xOf(e.to) !== xOf(e.from)) this.flip = xOf(e.to) < xOf(e.from);
    this.burst(e.from, 5, '#f4efe0', 1.1, now);
  },
  glide(e, now) { this.glides.set(e.id, { cells: [e.from, ...e.path], t: now }); },
  circle(e, now) {
    this.flash = { ...e, t: now };
    this.hold = this.calm ? 0 : 0.05 + 0.025 * Math.min(e.n, 6);
    this.shake = Math.max(this.shake, 0.06 + 0.045 * Math.min(e.n, 7));
    for (const c of e.ring) this.burst(c, 4, '#fff6dc', 2.4, now);
    this.say(`+${e.points.toLocaleString('en')}`, e.inside, e.n > 2 ? 0.95 : 0.7, '#fff3d0', now, -0.55);
    const praise = [PRAISE[Math.min(e.n, 6)], e.lure && 'doubled'].filter(Boolean).join(', ');
    if (praise) this.say(praise, e.inside, 0.46, e.lure ? '#7ae8aa' : '#f2a541', now + 0.12, 0.1);
  },
  bossHit(e, now) { this.burst(e.c, 34, '#f2a541', 5, now); this.shake = 0.4; },
  hurt(e, now) {
    this.shake = 0.42;
    this.red = 1;
    this.hold = this.calm ? 0 : 0.09;
    this.burst(e.c, 26, '#d8503f', 4.5, now);
  },
  veil(e, now) { this.burst(e.c, 26, '#cfd8e6', 4, now); },
  heal(e, now) { this.say('a candle is relit', [e.c], 0.46, '#f2a541', now + 0.3, -0.4); },
  rise(e, now) { this.born.set(e.id, now); this.burst(e.c, 12, '#5b6b54', 2.2, now); },
  sealed(e, now) { this.burst(e.c, 14, '#fff6dc', 2.6, now); this.say('sealed', [e.c], 0.46, '#fff3d0', now); },
  lure(e, now) { this.burst(e.c, 14, '#7ae8aa', 2, now); },
  snuff(e, now) { this.burst(e.c, 8, '#8fa596', 1.2, now); },
  gnaw(e, now) { this.burst(e.c, 7, '#a9c65a', 1.8, now); },
  bump(e, now) { this.burst(e.c, 4, '#fff6dc', 1.5, now); },
  breath(e, now) { for (let i = 0; i < 24; i++) this.burst(Math.floor(Math.random() * N), 2, '#d8dfe2', 3.5, now); },
};
