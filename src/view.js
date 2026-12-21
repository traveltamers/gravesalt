// Draws the yard. Reads the game state; never changes it.
import { W, H, N, NEXT, DX, DY, xOf, yOf, cell, CHAPEL } from './maze.js';
import { at, waysOut, lanterns, unarmed, SALTS, WIND, CRY_REACH, INHALE } from './engine.js';
import { drawGhost, drawDread, drawKeeper, drawHat, HUE } from './sprites.js';
import { Light } from './light.js';
import { drawRelic } from './relicart.js';
import { drawCharm } from './charmart.js';
import { CHARMS } from './charms.js';
import { WAKES } from './relics.js';
import { drawRoom, drawIris, drawPit, drawFalling } from './belowview.js';
import { BOONS } from './below.js';
import { MOONS, moonLine, drawMoon } from './moons.js';

const PAD = 0.3; // tiles of border either side of the maze
const ease = (p) => 1 - (1 - Math.min(1, Math.max(0, p))) ** 3;
const speck = (c, i) => { const v = Math.sin(c * 127.1 + i * 311.7) * 43758.5453; return v - Math.floor(v); };
export const STRANGE = { 3: '#ff7a3c', 4: '#a58bff', 5: '#ffe45e' };
const TAIL = { ember: STRANGE[3], moon: STRANGE[4], storm: STRANGE[5], great: '#fff3cf', pale: '#bfe9ff', needle: '#f0e6cc' };
const hexA = (h) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},`;
const HUES = [150, 190, 130, 215, 268, 170, 235, 100, 200, 290];

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.toasts = []; // kept through resets: something earned stays to be seen
    this.reset();
  }

  // Something earned, shown big in the corner for a few seconds without stopping play.
  // { kicker, title, color, paint(g, x, y, size) }
  toast(t) { if (this.toasts.length < 6) this.toasts.push({ ...t, t0: null }); }

  drawToast(now) {
    const t = this.toasts[0];
    if (!t) return;
    t.t0 ??= now;
    const age = now - t.t0, LONG = 3.2;
    if (age > LONG) { this.toasts.shift(); return; }
    const { g, u } = this, w = this.canvas.width, slide = this.calm ? 0 : Math.max(0, 1 - age / 0.28) ** 2 + Math.max(0, (age - LONG + 0.3) / 0.3) ** 2;
    g.save();
    g.globalAlpha = this.calm ? Math.min(1, age / 0.3, (LONG - age) / 0.3) : 1;
    const bw = u * 5.4, bh = u * 6.1, x = w - bw - u * 0.5 + slide * (bw + u), y = u * 0.6;
    g.fillStyle = 'rgba(10,15,18,.88)';
    g.fillRect(x, y, bw, bh);
    g.fillStyle = t.color;
    g.fillRect(x, y, bw, u * 0.1); g.fillRect(x, y + bh - u * 0.1, bw, u * 0.1);
    const glow = 0.5 + 0.5 * Math.sin(age * 5);
    g.fillStyle = `rgba(242,165,65,${0.12 + 0.1 * glow})`;
    g.beginPath(); g.arc(x + bw / 2, y + u * 2.5, u * 2.1, 0, 6.2832); g.fill();
    const pop = this.calm ? 1 : 1 + 0.25 * Math.max(0, 1 - age / 0.35);
    t.paint(g, x + bw / 2, y + u * 2.5, u * 3.6 * pop);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `italic ${0.62 * u}px Fell`; g.fillStyle = '#a79fb0';
    g.fillText(t.kicker, x + bw / 2, y + u * 4.75, bw - u * 0.4);
    g.font = `${0.82 * u}px "Fell SC"`; g.fillStyle = t.color;
    g.fillText(t.title, x + bw / 2, y + u * 5.5, bw - u * 0.4);
    g.restore();
  }

  reset() {
    this.parts = [];
    this.floats = [];
    this.rings = [];
    this.bolts = [];
    this.banner = null;
    this.light = new Light(PAD);
    this.shake = 0;
    this.red = 0;
    this.kick = 0;
    this.pop = new Map();
    this.ground = null;
    this.walk = 0;
    this.iris = null;
    this.hole = { x: 8, y: 9 };
    this.now = 0;
  }

  resize() {
    const box = this.canvas.parentElement.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const u = Math.min(box.width / (W + 2 * PAD), box.height / (H + 2 * PAD));
    this.canvas.style.width = `${u * (W + 2 * PAD)}px`;
    this.canvas.style.height = `${u * (H + 2 * PAD)}px`;
    this.u = u * dpr;
    this.tile = u; // in the page's own pixels
    this.canvas.width = Math.round(this.u * (W + 2 * PAD));
    this.canvas.height = Math.round(this.u * (H + 2 * PAD));
    this.ground = null;
  }

  px(x) { return (x + 0.5 + PAD) * this.u; }

  // ------------------------------------------------------------ reacting to events

  react(events, s) {
    for (const e of events) REACT[e.type]?.call(this, e, s);
  }

  burst(x, y, n, color, speed, size = 1) {
    if (this.calm) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = speed * (0.25 + Math.random() * 0.75);
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: this.now, life: 0.3 + Math.random() * 0.45, r: (0.03 + Math.random() * 0.06) * size, color });
    }
    if (this.parts.length > 900) this.parts.splice(0, this.parts.length - 900);
  }

  ring(x, y, r, color) { this.rings.push({ x, y, r, color, t: this.now }); }
  say(text, x, y, size, color, life = 0.95) { this.floats.push({ text, x, y, size, color, life, t: this.now }); }
  flash(x, y, r, life) { this.light.flash(x, y, r, life, this.now); }
  jolt(n) { if (!this.calm) this.shake = Math.max(this.shake, n); }

  // ------------------------------------------------------------ drawing

  draw(s, now, dt) {
    const { g, u } = this;
    if (!u) return;
    this.now = now;
    if (s.below?.age >= 0) { this.drawUnder(s, now, dt); return; }
    if (!this.ground || this.groundWall !== s.wall) this.paintGround(s);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.drawImage(this.ground, 0, 0);
    g.save();
    if (this.shake > 0.004) g.translate((Math.random() - 0.5) * this.shake * u, (Math.random() - 0.5) * this.shake * u);
    this.shake *= 0.87 ** (dt * 60);
    this.drawGrain(s, now);
    this.drawTrail(s, now);
    this.drawGraves(s, now);
    if (s.pit) drawPit(this, s.pit, now);
    if (s.relic) this.drawRoamer(s, now);
    for (const h of s.hunters) this.drawHunter(s, h, now);
    if (s.below) drawFalling(this, s, now); else this.drawKeeperAt(s, now, dt);
    this.drawShots(s);
    for (const d of s.dreads) this.twice(d.x, d.r, (x) => { this.underHat(d, x, this.px(d.y)); g.globalAlpha = s.time < (d.born || 0) ? 0.4 + 0.2 * Math.sin(now * (d.born - s.time < 0.5 ? 60 : 30)) : 1; drawDread(g, d, x, this.px(d.y), u, now, this.harmless(s, now)); this.hatOn(d, x, this.px(d.y - d.r * 0.8), 0.9 + d.r * 0.9); g.globalAlpha = 1; });
    if (s.boss) this.drawBoss(s, now);
    this.drawSouls(s, now);
    this.drawLight(s, now);
    if (s.yard) this.drawYard(s, now); // over the dark too: what the yard asks must always be seen
    if (s.daw) this.drawDaw(s.daw, now); // over the dark: it must always be seen
    if (s.boss?.type === 'banshee') this.drawWail(s.boss, now);
    this.drawParts(now, dt);
    this.drawFloats(now);
    if (s.phase === 'ready') this.drawWaysOut(s, now);
    if (this.banner) this.drawBanner();
    g.restore();
    if (this.iris) drawIris(this, now);
    this.drawPain(s, now, dt);
    this.drawToast(now);
  }

  // The rooms below have no ground, no hedges and no dark of their own.
  drawUnder(s, now, dt) {
    const { g, u } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.save();
    if (this.shake > 0.004) g.translate((Math.random() - 0.5) * this.shake * u, (Math.random() - 0.5) * this.shake * u);
    this.shake *= 0.87 ** (dt * 60);
    drawRoom(this, s, now, dt);
    this.drawParts(now, dt);
    this.drawFloats(now);
    if (this.banner) this.drawBanner();
    g.restore();
    if (this.iris) drawIris(this, now);
    this.drawToast(now);
  }

  // Things half way through a side gate show at both ends.
  twice(x, r, paint) {
    paint(this.px(x));
    if (x < r) paint(this.px(x + W));
    if (x > W - 1 - r) paint(this.px(x - W));
  }

  paintGround(s) {
    const { u } = this, cv = document.createElement('canvas');
    cv.width = this.canvas.width;
    cv.height = this.canvas.height;
    const g = cv.getContext('2d'), hue = HUES[(s.night - 1) % 10];
    g.fillStyle = `hsl(${hue} 20% 8%)`;
    g.fillRect(0, 0, cv.width, cv.height);
    for (let c = 0; c < N; c++) {
      const x = this.px(xOf(c)), y = this.px(yOf(c));
      g.fillStyle = `hsl(${hue} 14% ${12.5 + speck(c, 2) * 2}%)`;
      g.fillRect(x - u * 0.62, y - u * 0.62, u * 1.24, u * 1.24);
      g.fillStyle = `hsl(${hue} 14% 20%)`;
      for (let i = 0; i < 3; i++) if (speck(c, i) > 0.55) g.fillRect(x + (speck(c, i + 5) - 0.5) * u, y + (speck(c, i + 9) - 0.5) * u, u * 0.05, u * 0.035);
    }
    this.paintHedges(g, s, hue);
    if (s.yard === 'chapel') this.paintChapel(g);
    this.ground = cv;
    this.groundWall = s.wall;
  }

  // Clipped yew: a dark body, a lit upper edge, and leaves scattered over it.
  paintHedges(g, s, hue) {
    const { u } = this;
    const trace = (w, color, lift) => {
      g.strokeStyle = g.fillStyle = color;
      g.lineWidth = u * w;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      for (let c = 0; c < N; c++) {
        if (!s.wall[c]) continue;
        const x = xOf(c), y = yOf(c);
        g.moveTo(this.px(x), this.px(y) + lift * u);
        g.lineTo(this.px(x) + 0.01, this.px(y) + lift * u);
        if (x < W - 1 && s.wall[cell(x + 1, y)]) { g.moveTo(this.px(x), this.px(y) + lift * u); g.lineTo(this.px(x + 1), this.px(y) + lift * u); }
        if (y < H - 1 && s.wall[cell(x, y + 1)]) { g.moveTo(this.px(x), this.px(y) + lift * u); g.lineTo(this.px(x), this.px(y + 1) + lift * u); }
      }
      g.stroke();
    };
    trace(0.66, '#05090b', 0.09);
    trace(0.62, `hsl(${hue} 26% 34%)`, -0.02);
    trace(0.52, `hsl(${hue} 28% 19%)`, 0.02);
    for (let c = 0; c < N; c++) {
      if (!s.wall[c]) continue;
      const x = this.px(xOf(c)), y = this.px(yOf(c));
      for (let i = 0; i < 9; i++) {
        g.fillStyle = `hsl(${hue} 30% ${22 + speck(c, i) * 16}%)`;
        g.beginPath();
        g.ellipse(x + (speck(c, i + 20) - 0.5) * u * 0.42, y + (speck(c, i + 40) - 0.5) * u * 0.42, u * 0.055, u * 0.03, speck(c, i + 60) * 3, 0, 7);
        g.fill();
      }
      const alone = NEXT[c].every((n) => n < 0 || !s.wall[n]);
      if (alone) this.paintStone(g, x, y, c % 3);
    }
  }

  // What the named yard asks of you, drawn live: the chapel's sides light as you walk them; the sigil waits at the crossroads.
  drawYard(s, now) {
    const { g, u } = this;
    if (s.yard === 'chapel') {
      const x0 = this.px(CHAPEL.x0 - 0.45), y0 = this.px(CHAPEL.y0 - 0.45), x1 = this.px(CHAPEL.x1 + 0.45), y1 = this.px(CHAPEL.y1 + 0.45);
      const sides = [[x1, y0, x1, y1], [x0, y1, x1, y1], [x0, y0, x0, y1], [x0, y0, x1, y0]]; // right, bottom, left, top
      g.lineCap = 'round';
      sides.forEach(([a, b, c, d], i) => {
        const lit = s.blessed || (s.round & (1 << i));
        g.strokeStyle = lit ? `rgba(255,214,120,${s.blessed ? 0.35 : 0.85})` : 'rgba(255,214,120,.12)';
        g.lineWidth = u * (lit ? 0.16 : 0.08);
        g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke();
      });
    }
    if (s.yard === 'cross' && !s.dealt) {
      const x = this.px(8), y = this.px(9), r = u * (0.62 + 0.06 * Math.sin(now * 3));
      this.glow(x, y, u * 1.6, 'rgba(216,80,63,.35)');
      g.strokeStyle = '#e0574a'; g.lineWidth = u * 0.06;
      g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.stroke();
      g.beginPath();
      for (let i = 0; i <= 5; i++) { const a = now * 0.4 - Math.PI / 2 + i * 2 * 2.5133; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      g.stroke();
    }
  }

  // The chapel in the middle of the yard, seen from above: a slate roof, a tower with a cross, lit windows.
  paintChapel(g) {
    const { u } = this, x0 = this.px(CHAPEL.x0 - 0.45), y0 = this.px(CHAPEL.y0 - 0.45), w = (CHAPEL.x1 - CHAPEL.x0 + 0.9) * u, h = (CHAPEL.y1 - CHAPEL.y0 + 0.9) * u, mid = x0 + w / 2;
    g.fillStyle = '#05090b';
    g.fillRect(x0 + u * 0.12, y0 + u * 0.16, w, h);
    g.fillStyle = '#6b6a66'; // the stone walls
    g.fillRect(x0, y0, w, h);
    g.fillStyle = '#34383f'; // the nave roof, two slopes
    g.fillRect(x0 + u * 0.35, y0 + u * 1.5, w / 2 - u * 0.35, h - u * 1.85);
    g.fillStyle = '#454a52';
    g.fillRect(mid, y0 + u * 1.5, w / 2 - u * 0.35, h - u * 1.85);
    g.strokeStyle = '#1c1f24'; g.lineWidth = u * 0.04;
    for (let i = 1; i < 9; i++) { const y = y0 + u * 1.5 + i * (h - u * 1.85) / 9; g.beginPath(); g.moveTo(x0 + u * 0.35, y); g.lineTo(x0 + w - u * 0.35, y); g.stroke(); }
    g.fillStyle = '#5a5955'; // the tower
    g.fillRect(mid - u * 0.75, y0 + u * 0.1, u * 1.5, u * 1.5);
    g.fillStyle = '#d9d2bf'; // its cross
    g.fillRect(mid - u * 0.07, y0 + u * 0.35, u * 0.14, u * 1);
    g.fillRect(mid - u * 0.35, y0 + u * 0.62, u * 0.7, u * 0.14);
    for (const side of [0, 1]) for (let i = 0; i < 3; i++) { // candlelit windows down each side
      const wx = side ? x0 + w - u * 0.24 : x0 + u * 0.08, wy = y0 + u * (2.1 + i * 1.05);
      g.fillStyle = 'rgba(242,165,65,.35)'; g.fillRect(wx - u * 0.12, wy - u * 0.1, u * 0.4, u * 0.6);
      g.fillStyle = '#f2c46a'; g.fillRect(wx, wy, u * 0.16, u * 0.4);
    }
  }

  paintStone(g, x, y, kind) {
    const { u } = this;
    g.save();
    g.translate(x, y);
    g.scale(u, u);
    g.fillStyle = '#05090bcc';
    g.beginPath(); g.ellipse(0.03, 0.3, 0.36, 0.1, 0, 0, 7); g.fill();
    g.fillStyle = '#6f7f79';
    g.beginPath();
    if (kind === 1) for (const [a, b] of [[-0.08, 0.32], [-0.08, -0.02], [-0.25, -0.02], [-0.25, -0.17], [-0.08, -0.17], [-0.08, -0.42], [0.08, -0.42], [0.08, -0.17], [0.25, -0.17], [0.25, -0.02], [0.08, -0.02], [0.08, 0.32]]) g.lineTo(a, b);
    else { g.moveTo(-0.24, 0.32); g.lineTo(-0.24, -0.14); g.arc(0, -0.14, 0.24, Math.PI, 0); g.lineTo(0.24, 0.32); }
    g.fill();
    g.strokeStyle = '#a3b2aa';
    g.lineWidth = 0.03;
    g.stroke();
    g.restore();
  }

  drawGrain(s, now) {
    const { g, u } = this;
    const few = s.left <= 6 && !s.boss; // the last few grains call out, so nobody has to hunt for them
    if (s.last >= 0 && s.grain[s.last]) this.glow(this.px(xOf(s.last)), this.px(yOf(s.last)), u * (2.6 + 0.7 * Math.sin(now * 4)), 'rgba(255,243,207,.75)');
    for (let c = 0; c < N; c++) {
      if (few && (s.grain[c] === 1 || s.grain[c] > 2)) this.glow(this.px(xOf(c)), this.px(yOf(c)), u * (0.8 + 0.25 * Math.sin(now * 6)), 'rgba(255,248,230,.6)');
      if (s.grain[c] === 2) { this.drawCandle(this.px(xOf(c)), this.px(yOf(c)), now + c); continue; }
      if (!s.grain[c]) continue;
      if (s.grain[c] > 2) { this.drawStrange(s.grain[c], this.px(xOf(c)), this.px(yOf(c)), now + c); continue; }
      const x = this.px(xOf(c)), y = this.px(yOf(c)), glint = Math.sin(now * 3 + c * 1.9) > 0.93;
      g.fillStyle = glint ? '#ffffff' : '#d9d2bd';
      g.fillRect(x - u * 0.08, y - u * 0.05, u * 0.12, u * 0.12);
      g.fillStyle = '#fbf7ea';
      g.fillRect(x + u * 0.02, y - u * 0.09, u * 0.08, u * 0.08);
      g.fillRect(x - u * 0.02, y + u * 0.05, u * 0.07, u * 0.06);
    }
  }

  // Told apart by shape as well as colour: a coal, a crescent, a bolt.
  drawStrange(kind, x, y, t) {
    const { g, u } = this, color = STRANGE[kind], k = 1 + 0.12 * Math.sin(t * 6);
    this.glow(x, y, u * 0.8, `${hexA(color)}0.5)`);
    g.save();
    g.translate(x, y);
    g.scale(u * k, u * k);
    g.fillStyle = color;
    g.strokeStyle = '#fff8e6';
    g.lineWidth = 0.035;
    g.lineJoin = 'round';
    g.beginPath();
    if (kind === SALTS.ember) for (const [a, b] of [[0, -0.26], [0.22, -0.05], [0.15, 0.22], [-0.15, 0.22], [-0.22, -0.05]]) g.lineTo(a, b);
    if (kind === SALTS.moon) { g.arc(0, 0, 0.25, 0.9, 5.4); g.arc(0.14, 0, 0.2, 4.9, 1.4, true); }
    if (kind === SALTS.storm) for (const [a, b] of [[0.06, -0.3], [-0.18, 0.05], [-0.02, 0.05], [-0.07, 0.3], [0.19, -0.07], [0.02, -0.07]]) g.lineTo(a, b);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  drawCandle(x, y, t) {
    const { g, u } = this, beat = 0.75 + 0.25 * Math.sin(t * 5);
    this.glow(x, y - u * 0.1, u * 1.15, `rgba(242,165,65,${0.4 * beat})`);
    g.fillStyle = '#ece5d3';
    g.fillRect(x - u * 0.12, y - u * 0.02, u * 0.24, u * 0.36);
    g.fillStyle = '#f2a541';
    g.beginPath();
    g.ellipse(x + Math.sin(t * 9) * u * 0.015, y - u * 0.2, u * 0.11, u * 0.2 * (0.9 + 0.15 * Math.sin(t * 13)), 0, 0, 7);
    g.fill();
    g.fillStyle = '#fff1c9';
    g.beginPath(); g.ellipse(x, y - u * 0.15, u * 0.05, u * 0.1, 0, 0, 7); g.fill();
  }

  glow(x, y, r, color) {
    const { g } = this, l = g.createRadialGradient(x, y, 0, x, y, r);
    l.addColorStop(0, color);
    l.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = l;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  drawGraves(s, now) {
    const { g, u } = this;
    for (const gr of s.graves) {
      if (gr.c < 0) continue;
      const x = this.px(xOf(gr.c)), y = this.px(yOf(gr.c)), near = 1 - Math.max(0, gr.t) / 1.4;
      g.fillStyle = '#05090b';
      g.beginPath(); g.ellipse(x, y, u * (0.2 + 0.22 * near), u * (0.14 + 0.16 * near), 0, 0, 7); g.fill();
      g.strokeStyle = HUE[gr.type];
      g.lineWidth = u * 0.06;
      g.globalAlpha = 0.4 + 0.6 * Math.sin(now * (6 + 14 * near)) ** 2;
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  drawRoamer(s, now) {
    const { u, g } = this, [x, y] = at(s.relic), hop = Math.abs(Math.sin(now * 5)) * 0.14;
    if (s.relic.t < 3 && Math.sin(now * 16) < -0.2) return;
    this.twice(x, 0.6, (sx) => {
      this.glow(sx, this.px(y), u * 0.95, 'rgba(255,236,170,.38)');
      drawRelic(g, s.relic.id, sx, this.px(y - hop), u * 0.95);
    });
  }

  // The Banshee's row and column: flickering while she draws breath, white while she wails. Over the dark.
  drawWail(b, now) {
    if (!(b.cry > 0 || b.act < WIND)) return;
    const { g, u } = this, cry = b.cry > 0, lx = this.px(cry ? b.lx : b.x), ly = this.px(cry ? b.ly : b.y), w = u * CRY_REACH * 2;
    g.fillStyle = cry ? 'rgba(235,248,252,.7)' : `rgba(207,227,234,${(0.22 + 0.16 * Math.sin(now * 24)).toFixed(3)})`;
    g.fillRect(0, ly - w / 2, this.canvas.width, w); g.fillRect(lx - w / 2, 0, w, this.canvas.height);
  }

  // A jackdaw: black, with a grey nape and a pale eye, and whatever it took held in its beak.
  drawDaw(d, now) {
    const { g, u } = this, x = this.px(d.x), y = this.px(d.y), way = d.vx < 0 ? -1 : 1, beat = Math.sin(now * (d.holds ? 13 : 18));
    if (d.holds) this.glow(x, y, u * 1.6, 'rgba(242,165,65,.45)');
    g.save();
    g.translate(x, y);
    g.scale(u * way * 1.5, u * 1.5);
    g.fillStyle = '#0c0b10';
    for (const side of [-1, 1]) { // the wings, beating
      g.beginPath(); g.moveTo(-0.1, -0.05); g.quadraticCurveTo(-0.1 + 0.15 * side, -0.55 * beat - 0.1, -0.45, -0.6 * beat * side ** 2 - 0.05); g.lineTo(0.15, 0.02); g.fill();
    }
    g.beginPath(); g.ellipse(0, 0.05, 0.36, 0.2, -0.1, 0, 6.2832); g.fill(); // body
    g.beginPath(); g.moveTo(-0.3, 0.05); g.lineTo(-0.62, -0.04); g.lineTo(-0.6, 0.16); g.fill(); // tail
    g.fillStyle = '#56535e'; g.beginPath(); g.arc(0.3, -0.1, 0.17, 0, 6.2832); g.fill(); // grey nape
    g.fillStyle = '#0c0b10'; g.beginPath(); g.arc(0.38, -0.12, 0.13, 0, 6.2832); g.fill();
    g.fillStyle = '#e8ecf2'; g.beginPath(); g.arc(0.42, -0.15, 0.045, 0, 6.2832); g.fill(); // the pale eye
    g.fillStyle = '#1d1a22'; g.beginPath(); g.moveTo(0.48, -0.14); g.lineTo(0.68, -0.08); g.lineTo(0.48, -0.04); g.fill();
    g.restore();
    if (d.holds && CHARMS[d.holds]) drawCharm(g, d.holds, x + way * u * 1.05, y + u * 0.15, u * 1.1);
    if (!d.holds && d.t < 1.2) this.ring(d.x, d.y, 0.8 + d.t, '#c9d3df'); // where it came in
  }

  // Lit while they cannot hurt you; for the last two seconds their true colours gutter through.
  // Bosses are never harmless, so they never light up.
  harmless(s, now) { return s.fear > 0 && (s.fear > 2 || Math.sin(now * 18) > 0); }

  drawHunter(s, h, now) {
    const { g, u } = this, [x, y] = at(h);
    if (h.good === 'shroud') { // unseen until close: only a pale glint of eyes further off
      const [px, py] = at(s.player), far = Math.hypot(x - px, y - py);
      if (far > 3.5 && !this.harmless(s, now)) {
        const a = Math.max(0, 0.55 - (far - 3.5) * 0.12) * (0.6 + 0.4 * Math.sin(now * 3 + h.id));
        g.fillStyle = `rgba(205,225,240,${a.toFixed(3)})`;
        for (const side of [-1, 1]) { g.beginPath(); g.arc(this.px(x + side * 0.14), this.px(y - 0.1), u * 0.06, 0, 6.2832); g.fill(); }
        return;
      }
    }
    if (h.good === 'ward') { // a ring of salt-proof runes turning about it
      g.strokeStyle = 'rgba(150,215,235,.95)'; g.lineWidth = u * 0.09;
      for (let i = 0; i < 6; i++) { const a = now * 1.4 + i * 1.047; g.beginPath(); g.arc(this.px(x), this.px(y), u * 0.66, a, a + 0.6); g.stroke(); }
    }
    if (h.good === 'swift' && h.p > 0) { // streaks behind it
      g.strokeStyle = 'rgba(232,201,90,.85)'; g.lineWidth = u * 0.07;
      for (const o of [-0.2, 0, 0.2]) { g.beginPath(); g.moveTo(this.px(x - DX[h.dir] * 0.5 + DY[h.dir] * o), this.px(y - DY[h.dir] * 0.5 + DX[h.dir] * o)); g.lineTo(this.px(x - DX[h.dir] * 1.1 + DY[h.dir] * o), this.px(y - DY[h.dir] * 1.1 + DX[h.dir] * o)); g.stroke(); }
    }
    this.twice(x, 0.6, (sx) => { this.underHat(h, sx, this.px(y)); drawGhost(g, h.type, sx, this.px(y - 0.08), u * 1.22, now, {
      seed: h.id, flip: h.dir === 3, white: h.flash > 0, lit: !h.gild && this.harmless(s, now), gold: Boolean(h.gild), frost: s.gift?.freeze > 0 && (s.gift.freeze > 1 || Math.sin(now * 20) > 0), awake: h.awake || h.type !== 'watcher', dir: h.dir, ate: h.ate,
    }); this.hatOn(h, sx, this.px(y - 0.46), 1.3); });
    if (h.hp > 1 || h.type === 'gnawer') this.pips(x, y + 0.5, h.hp, '#ece5d3');
  }

  // Whoever has your hat carries a little lamplight with it, so that you can pick them out.
  underHat(d, x, y) { if (d.hat) this.glow(x, y, this.u * (1.3 + (d.r || 0.4)), 'rgba(242,165,65,.4)'); }
  hatOn(d, x, y, size) { if (d.hat) drawHat(this.g, d.hat, x, y, this.u * size); }

  pips(x, y, n, color) {
    const { g, u } = this;
    g.fillStyle = color;
    for (let i = 0; i < n; i++) g.fillRect(this.px(x + (i - (n - 1) / 2) * 0.18) - u * 0.06, this.px(y), u * 0.12, u * 0.07);
  }

  drawBoss(s, now) {
    const { g, u } = this, b = s.boss, x = this.px(b.x), y = this.px(b.y);
    const swell = b.type === 'king' && b.act < INHALE ? 1 - b.act / INHALE : 0; // he draws breath: a breath is coming
    this.glow(x, y, u * (3 + swell * 2), swell ? `rgba(191,233,245,${(0.22 + swell * 0.4).toFixed(2)})` : 'rgba(183,154,224,.22)');
    drawGhost(g, b.type, x, y, u * 2.15 * (1 + swell * 0.22), now, { white: b.flash > 0, awake: true, cry: b.cry > 0 });
    this.hatOn(b, x, y - u * 0.95, 2.2);
    const w = u * 3, p = b.hp / b.max, bx = Math.min(Math.max(x, w / 2 + u * 0.2), this.canvas.width - w / 2 - u * 0.2), by = Math.min(y + u * 1.42, this.canvas.height - u * 0.4);
    g.fillStyle = '#05090bcc';
    g.fillRect(bx - w / 2 - u * 0.06, by, w + u * 0.12, u * 0.26);
    g.fillStyle = '#f2a541';
    g.fillRect(bx - w / 2, by + u * 0.06, w * p, u * 0.14);
  }

  drawKeeperAt(s, now, dt) {
    if (s.phase === 'dead') return;
    const { g, u } = this, p = s.player, [x, y] = at(p);
    this.kick *= 0.8 ** (dt * 60);
    if (p.moving && s.phase === 'play') this.walk += dt * 7;
    if (s.phase === 'dying') { // goes out like a candle
      const t = ease((1.3 - s.clock) / 0.8);
      g.globalAlpha = 1 - t;
      drawKeeper(g, this.px(x), this.px(y) + t * u * 0.3, u * 1.25 * (1 - 0.5 * t), now, { who: s.who, dir: p.dir, walk: 0, out: true });
      g.globalAlpha = 1;
      return;
    }
    if (p.safe > 0 && s.phase === 'play' && Math.sin(now * 22) > 0.2) g.globalAlpha = 0.35;
    this.twice(x, 0.6, (sx) => drawKeeper(g, sx - DX[p.dir] * this.kick * u, this.px(y - 0.06) - DY[p.dir] * this.kick * u, u * 1.25, now, { who: s.who, dir: p.dir, walk: p.moving ? this.walk : 0, empty: unarmed(s) }));
    g.globalAlpha = 1;
    for (const [lx, ly] of lanterns(s)) {
      this.glow(this.px(lx), this.px(ly), u * 0.8, 'rgba(122,232,170,.6)');
      g.fillStyle = '#d7ffe6';
      g.beginPath(); g.arc(this.px(lx), this.px(ly), u * 0.12, 0, 7); g.fill();
    }
  }

  drawTrail(s, now) {
    const { g, u } = this;
    for (const { c, t } of s.trail || []) {
      const x = this.px(xOf(c)), y = this.px(yOf(c));
      this.glow(x, y, u * 0.95, `rgba(255,150,70,${0.55 * t})`);
      g.fillStyle = `rgba(255,240,205,${0.35 + 0.6 * t})`;
      for (let i = 0; i < 7; i++) g.fillRect(x + (speck(c, i) - 0.5) * u * 0.8, y + (speck(c, i + 7) - 0.5) * u * 0.8 - Math.abs(Math.sin(now * 9 + i)) * u * 0.12, u * 0.09, u * 0.09);
    }
  }

  drawShots(s) {
    const { g, u } = this;
    g.lineCap = 'round';
    for (const b of s.shots) {
      const x = this.px(b.x), y = this.px(b.y), tx = x - DX[b.dir] * u * 0.7, ty = y - DY[b.dir] * u * 0.7;
      const trail = g.createLinearGradient(x, y, tx, ty);
      const tail = TAIL[b.kind] || '#f2a541';
      trail.addColorStop(0, b.kind ? tail : '#fff6dc');
      trail.addColorStop(1, `${hexA(tail)}0)`);
      g.strokeStyle = trail;
      const great = b.kind === 'great';
      g.lineWidth = u * (great ? 1.1 : b.kind === 'needle' ? 0.14 : b.kind ? 0.32 : s.who === 'seamstress' ? 0.1 : 0.2);
      g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x, y, u * (great ? 0.6 : 0.11), 0, 7); g.fill();
    }
  }

  drawSouls(s, now) {
    const { g, u } = this;
    for (const o of s.souls) {
      if (o.t < 2 && Math.sin(now * 18 + o.id) < -0.1) continue;
      const x = this.px(o.x), y = this.px(o.y + Math.sin(now * 5 + o.id) * 0.07);
      this.glow(x, y, u * 0.55, 'rgba(122,232,170,.55)');
      g.fillStyle = '#dcffea';
      g.beginPath();
      g.moveTo(x, y - u * 0.2);
      g.quadraticCurveTo(x + u * 0.17, y + u * 0.02, x, y + u * 0.13);
      g.quadraticCurveTo(x - u * 0.17, y + u * 0.02, x, y - u * 0.2);
      g.fill();
    }
  }

  drawLight(s, now) {
    const { g, u } = this;
    this.light.draw(g, s, now, this.canvas, this.harmless(s, now));
    if ((!s.fog && s.moon !== 'black') || s.fear > 0) return;
    const eyes = (x, y, gap, color) => { // all you see of them in the fog
      g.fillStyle = color;
      for (const side of [-1, 1]) { g.beginPath(); g.arc(this.px(x + side * gap), this.px(y - 0.1), u * 0.065, 0, 7); g.fill(); }
    };
    const [px, py] = at(s.player), hidden = (x, y) => Math.hypot(x - px, y - py) > 2.6;
    for (const h of s.hunters) { const [x, y] = at(h); if (hidden(x, y)) eyes(x, y, 0.1, HUE[h.type]); }
    for (const d of s.dreads) eyes(d.x, d.y, d.r * 0.2, HUE.dread); // they drift through hedges, where no light reaches: their eyes always show
  }

  drawParts(now, dt) {
    const { g, u } = this, drag = 0.93 ** (dt * 60);
    this.parts = this.parts.filter((p) => now - p.t < p.life);
    for (const p of this.parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag;
      p.vy *= drag;
      g.globalAlpha = 1 - (now - p.t) / p.life;
      g.fillStyle = p.color;
      g.fillRect(this.px(p.x) - p.r * u, this.px(p.y) - p.r * u, p.r * 2 * u, p.r * 2 * u);
    }
    this.rings = this.rings.filter((r) => now - r.t < 0.45);
    for (const r of this.rings) {
      const p = (now - r.t) / 0.45;
      g.globalAlpha = (1 - p) ** 1.5;
      g.strokeStyle = r.color;
      g.lineWidth = u * 0.22 * (1 - p) + 1;
      g.beginPath(); g.arc(this.px(r.x), this.px(r.y), r.r * u * ease(p), 0, 7); g.stroke();
    }
    this.bolts = this.bolts.filter((b) => now - b.t < 0.28);
    g.lineJoin = g.lineCap = 'round';
    for (const b of this.bolts) {
      g.globalAlpha = 1 - (now - b.t) / 0.28;
      for (const [w, color] of [[0.3, STRANGE[5]], [0.1, '#ffffff']]) {
        g.lineWidth = u * w;
        g.strokeStyle = color;
        g.beginPath();
        for (const [x, y] of b.points) g.lineTo(this.px(x), this.px(y));
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  drawFloats(now) {
    const { g, u } = this;
    this.floats = this.floats.filter((f) => now - f.t < (f.life || 0.95));
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const f of this.floats) {
      const p = (now - f.t) / (f.life || 0.95), pop = p < 0.12 ? 0.6 + (p / 0.12) * 0.6 : 1.2 - Math.min(0.2, (p - 0.12) * 1.5);
      g.font = `${f.size * u * pop}px "Fell SC"`;
      const half = g.measureText(f.text).width / 2 + u * 0.3;
      const x = Math.min(Math.max(this.px(f.x), half), this.canvas.width - half), y = Math.max(this.px(f.y - 0.3 - ease(p) * 0.8), u * 0.7);
      g.globalAlpha = Math.min(1, (1 - p) * 3);
      g.strokeStyle = '#0a0f12';
      g.lineWidth = f.size * u * 0.22;
      g.strokeText(f.text, x, y);
      g.fillStyle = f.color;
      g.fillText(f.text, x, y);
    }
    g.globalAlpha = 1;
  }

  // Which ways the keeper could set off, while the night waits for them.
  drawWaysOut(s, now) {
    const { g, u } = this, [x, y] = at(s.player), out = 0.95 + (this.calm ? 0 : 0.12 * Math.sin(now * 5));
    g.fillStyle = '#f2a541';
    for (const d of waysOut(s)) {
      g.save();
      g.translate(this.px(x + DX[d] * out), this.px(y + DY[d] * out));
      g.rotate((d * Math.PI) / 2);
      g.beginPath();
      g.moveTo(0, -0.24 * u);
      g.lineTo(0.22 * u, 0.14 * u);
      g.lineTo(-0.22 * u, 0.14 * u);
      g.fill();
      g.restore();
    }
  }

  drawBanner() {
    const { g, u } = this, x = this.canvas.width / 2, y = this.px(7.4);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = '#0a0f12';
    const moon = this.banner.moon && MOONS[this.banner.moon], lines = [[this.banner.title, 2.5, y, '#ece5d3'], [this.banner.sub, moon ? 1.3 : 0.85, y + u * (moon ? 2 : 1.75), moon ? moon.color : '#f2a541']];
    if (moon) { // a moon night: the moon rises behind the title and says what it does
      drawMoon(g, this.banner.moon, x, y - u * 0.4, u * 2.6 * (1 + 0.03 * Math.sin(this.now * 2)));
      lines.push([moonLine(this.banner.moon), 0.95, y + u * 3.3, '#ece5d3']);
    }
    for (const [text, size, at, color] of lines) {
      g.font = `${size * u}px "Fell SC"`;
      g.lineWidth = u * 0.35;
      g.strokeText(text, x, at);
      g.fillStyle = color;
      g.fillText(text, x, at);
    }
  }

  drawPain(s, now, dt) {
    const { g } = this, { width: w, height: h } = this.canvas;
    const dread = s.hp === 1 && s.phase === 'play' ? 0.22 + 0.12 * Math.sin(now * 6.6) : 0, red = Math.max(this.red, dread);
    this.red *= 0.93 ** (dt * 60);
    if (red < 0.02) return;
    const v = g.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, h * 0.68);
    v.addColorStop(0, 'rgba(216,80,63,0)');
    v.addColorStop(1, `rgba(216,80,63,${red * 0.75})`);
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
  }
}

// How the yard answers each thing that happens. Called with the View as `this`.
const REACT = {
  go() { this.banner = null; },
  pit(e) { this.burst(xOf(e.c), yOf(e.c), 26, '#8a6a48', 3, 1.4); this.ring(xOf(e.c), yOf(e.c), 2, '#8a6a48'); this.jolt(0.3); },
  pitShut(e) { this.burst(xOf(e.c), yOf(e.c), 10, '#8a6a48', 2); },
  fall(e, s) { const [x, y] = at(s.player); this.hole = { x, y }; this.jolt(0.3); },
  land(e) { this.parts = []; this.floats = []; this.rings = []; this.bolts = []; this.iris = { t: this.now, x: 8, y: e.kind === 'lock' ? 8 : 15 }; },
  hop(e) { this.burst(e.x, e.y + 0.3, 4, '#8d7450', 2, 0.4); },
  moor(e) { this.ring(e.x, e.y, 3, '#f2a541'); this.burst(e.x, e.y, 40, '#f2a541', 7, 1.1); },
  climb(e, s) { const [x, y] = at(s.player); this.parts = []; this.floats = []; this.rings = []; this.iris = { t: this.now, x, y }; },
  sling(e) { this.burst(e.x, e.y, 4, '#ffd98a', 3, 0.7); },
  knock(e) { const c = e.what === 'coach' ? '#b493ff' : HUE[e.what] || '#cfa9a0'; this.burst(e.x, e.y, e.what === 'coach' ? 50 : 16, c, 6); this.say(String(e.points), e.x, e.y, 0.6, c); if (e.what === 'coach') { this.ring(e.x, e.y, 4, c); this.jolt(0.3); } },
  lid(e) { this.burst(e.x, e.y, 5, '#c79a63', 3, 0.8); },
  stone(e) { this.burst(e.x, e.y, 5, '#8a9a94', 2.5, 0.8); },
  spit(e) { this.burst(e.x, e.y, 8, '#ff8a6a', 2); },
  cracked(e) { this.jolt(0.35); this.burst(e.x, e.y, 20, '#8a6a4a', 4); this.say('Lid cracked!', e.x, e.y - 1, 0.8, '#d8503f', 1.2); },
  eyeHit(e) { this.burst(e.x, e.y, 12, '#ff5a3c', 3); this.jolt(0.15); },
  eyeOut(e) { this.flash(e.x, e.y, 10, 0.8); for (const r of [1.5, 3]) this.ring(e.x, e.y, r, '#ff5a3c'); this.burst(e.x, e.y, 50, '#ff5a3c', 7, 1.2); this.jolt(0.45); this.say('An eye!', e.x, e.y - 1, 1, '#ff5a3c', 1.4); },
  jawBroken(e) { this.ring(e.x, e.y, 4, '#efe7d2'); this.say('Jaw broken!', e.x, e.y + 1.2, 0.9, '#efe7d2', 1.4); },
  pushed() { this.say('Pushed back!', 8, 11, 1, '#f2a541', 1.6); },
  brink() { this.say('Too low!', 8, 13.4, 0.8, '#d8503f', 1.2); },
  struck(e) { this.jolt(0.6); this.burst(e.x, e.y, 30, '#d8503f', 6); this.ring(e.x, e.y, 3, '#d8503f'); },
  turn() { this.jolt(0.12); },
  badge(e, s) { const [x, y] = s.below ? [8, 8] : at(s.player); this.ring(x, y, 6, ['#c67d45', '#e6ecec', '#f3c552'][e.tier]); this.ring(x, y, 9, '#f2a541'); this.burst(x, y, 40, ['#c67d45', '#e6ecec', '#f3c552'][e.tier], 7, 1.2); },
  boon(e) { this.ring(e.x, e.y, 3, '#ffd98a'); this.burst(e.x, e.y, 36, '#ffd98a', 7, 1); this.say(`${BOONS[e.kind].name}!`, e.x, e.y - 1.6, 0.9, '#ffd98a'); },
  chiefHit(e) { this.burst(e.x, e.y, 10, '#ece5d3', 4, 0.5); },
  chiefDown(e) { this.ring(e.x, e.y, 6, '#b02a22'); this.burst(e.x, e.y, 120, '#ece5d3', 12, 1.6); this.jolt(0.6); this.say('Captain down!', 8, 7, 1.4, '#f2a541', 2); },
  wave() { this.ring(8, 8, 10, '#f2a541'); this.burst(8, 8, 60, '#f2a541', 9, 1.2); },
  roomOver(e) { if (e.won) { this.ring(8, 8, 12, '#f2a541'); this.burst(8, 8, 90, '#f2a541', 11, 1.4); } },
  grain(e) { this.burst(xOf(e.c), yOf(e.c), 2, '#fbf7ea', 1.6, 0.6); },
  candle(e) {
    this.flash(xOf(e.c), yOf(e.c), 11, 0.7);
    this.ring(xOf(e.c), yOf(e.c), 9, '#f2a541');
    this.burst(xOf(e.c), yOf(e.c), 30, '#f2a541', 6);
    this.jolt(0.25);
  },
  shot(e) {
    this.kick = e.kind === 'great' ? 0.5 : 0.2;
    if (e.kind === 'great') { this.jolt(0.5); this.flash(e.x, e.y, 8, 0.4); this.ring(e.x, e.y, 2.6, '#fff3cf'); }
    this.flash(e.x + DX[e.dir] * 0.7, e.y + DY[e.dir] * 0.7, 3, 0.14);
    this.jolt(0.09);
    this.burst(e.x + DX[e.dir] * 0.6, e.y + DY[e.dir] * 0.6, 7, '#ffd98a', 4, 0.8);
  },
  strange(e) { const c = STRANGE[SALTS[e.kind]]; this.ring(xOf(e.c), yOf(e.c), 2.4, c); this.burst(xOf(e.c), yOf(e.c), 22, c, 5); },
  crystal(e) { this.ring(xOf(e.c), yOf(e.c), 2, '#fff8e6'); this.burst(xOf(e.c), yOf(e.c), 14, '#fff8e6', 3); },
  blast(e) { const hue = e.great ? '#7ae8aa' : STRANGE[3]; this.flash(e.x, e.y, e.great ? 10 : 6.5, 0.6); this.ring(e.x, e.y, e.r, hue); this.ring(e.x, e.y, e.r * 0.6, '#fff1c9'); this.burst(e.x, e.y, e.great ? 80 : 46, hue, 9, 1.4); this.jolt(0.4); },
  leap(e) {
    const points = e.path.flatMap(([x, y], i) => {
      const n = e.path[i + 1];
      if (!n) return [[x, y]];
      return [0, 0.25, 0.5, 0.75].map((k) => [x + (n[0] - x) * k + (k && (Math.random() - 0.5) * 0.7), y + (n[1] - y) * k + (k && (Math.random() - 0.5) * 0.7)]);
    });
    for (const [x, y] of e.path) this.flash(x, y, 3.5, 0.4);
    this.bolts.push({ points, t: this.now });
    this.jolt(0.25);
  },
  spent(e) { this.burst(e.x, e.y, 6, '#fbf7ea', 3, 0.7); },
  chip(e) { this.burst(e.x, e.y, 8, '#fbf7ea', 4); },
  bossHit(e) { this.burst(e.x, e.y, 10, '#f2a541', 5); this.jolt(0.12); },
  burst(e, s) {
    const big = e.size === 3 || e.devoured, color = HUE[e.ghost];
    if (s && this.peakOf !== s) { this.peakOf = s; this.peak = Math.max(1, s.bestMult - 1); }
    if (s && e.mult > this.peak) { // a streak higher than any yet this run: said once, big
      this.peak = e.mult;
      this.say(`×${e.mult}`, e.x, e.y - 1, 1.2 + Math.min(0.6, e.mult * 0.06), '#f2a541', 1.3);
      this.ring(e.x, e.y, 1.6, '#f2a541');
    }
    this.flash(e.x, e.y, big ? 4.5 : 3, 0.4);
    this.burst(e.x, e.y, big ? 34 : 20, color, big ? 8 : 5.5, big ? 1.4 : 1);
    if (e.good) { this.ring(e.x, e.y, 2, '#f2a541'); this.burst(e.x, e.y, 24, '#f2a541', 6); }
    this.burst(e.x, e.y, 8, '#ffffff', 4);
    this.ring(e.x, e.y, big ? 2.6 : 1.5, color);
    this.jolt(big ? 0.34 : 0.18);
    this.say(e.points.toLocaleString('en'), e.x, e.y, Math.min(1.3, 0.62 + e.mult * 0.06 + (e.devoured || 0) * 0.1), e.devoured ? '#ffd07a' : '#fff3d0');
  },
  soul(e) { this.burst(e.x, e.y, 5, '#7ae8aa', 2.4, 0.7); },
  relic(e) {
    this.ring(e.x, e.y, 4, '#ffe9a8');
    this.burst(e.x, e.y, 40, '#ffe9a8', 7);
    this.say(e.points.toLocaleString('en'), e.x, e.y, 0.95, '#ffe9a8');
    if (e.wakes) { // a relic caught again wakes: said big, on the spot, so it is never missed
      this.flash(e.x, e.y, 14, 1);
      this.jolt(0.4);
      for (const r of [2, 5, 9]) this.ring(e.x, e.y, r, '#f3c552');
      this.say(WAKES[e.wakes], e.x, e.y - 1.3, 1.05, '#f3c552', 2.2);
    }
  },
  last(e) { for (const r of [1.2, 2.4, 4]) this.ring(xOf(e.c), yOf(e.c), r, '#fff8e6'); this.say('the last grain', xOf(e.c), yOf(e.c) - 0.9, 0.6, '#fff8e6'); },
  bang(e) { const x = xOf(e.c), y = yOf(e.c); this.flash(x, y, 24, 1.6); for (const r of [3, 7, 12]) this.ring(x, y, r, '#fff3cf'); this.burst(x, y, 140, '#fff3cf', 14, 1.6); this.jolt(0.8); },
  relicOut(e) { this.ring(xOf(e.c), yOf(e.c), 2, '#ffe9a8'); },
  relicGone(e) { this.burst(e.x, e.y, 10, '#8a8468', 2); },
  chainLost(e, s) { const [x, y] = at(s.player); this.say(`Clean ×${e.pay} lost`, x, y - 2.3, 0.9, '#d8503f', 1.8); },
  dareLost(e, s) { const [x, y] = at(s.player); this.say('Dare lost', x, y - 1.2, 0.9, '#d8503f', 1.6); },
  warded(e) { this.ring(e.x, e.y, 0.9, '#7fc4d8'); if (this.now - (this.wardSaid || -9) > 2.5) { this.wardSaid = this.now; this.say('Warded!', e.x, e.y - 1, 0.75, '#7fc4d8', 1.2); } },
  jackdaw(e) { this.say('a jackdaw!', Math.min(14, Math.max(2, e.x)), Math.min(17, Math.max(1, e.y)), 0.75, '#c9d3df'); },
  stolen(e) { this.jolt(0.4); this.burst(e.x, e.y, 26, '#f2a541', 5); this.say(`it took ${CHARMS[e.id]?.name || 'a charm'}! shoot it`, e.x, e.y - 0.9, 0.8, '#f2a541'); },
  recovered(e) { this.flash(e.x, e.y, 9, 0.8); this.ring(e.x, e.y, 3, '#f2a541'); this.burst(e.x, e.y, 60, '#f2a541', 8, 1.2); this.say(`${CHARMS[e.id]?.name || 'charm'} back! ${e.points.toLocaleString('en')}`, e.x, e.y - 0.9, 0.8, '#f2a541'); },
  dawDown(e) { this.burst(e.x, e.y, 30, '#3a3744', 5); this.say(e.points.toLocaleString('en'), e.x, e.y, 0.7, '#fff3d0'); },
  stir(e) { this.burst(xOf(e.c), yOf(e.c), 8, '#5b6b54', 1.6); },
  rise(e) {
    this.burst(xOf(e.c), yOf(e.c), 16, HUE[e.ghost], 3);
    if (e.gild) { const x = xOf(e.c), y = yOf(e.c); this.flash(x, y, 8, 0.7); for (const r of [1.5, 3, 5]) this.ring(x, y, r, '#f6c945'); this.burst(x, y, 40, '#f6c945', 5); this.say('GILDED!', x, y - 1, 1.1, '#f6c945', 2); }
    if (e.ghost === 'gleaner') { this.ring(xOf(e.c), yOf(e.c), 2.2, '#ffd98a'); this.say('catch it!', xOf(e.c), yOf(e.c) - 0.9, 0.6, '#ffd98a'); }
  },
  gilt(e) {
    this.flash(e.x, e.y, 16, 1.2);
    this.jolt(0.5);
    for (const r of [2, 5, 9]) this.ring(e.x, e.y, r, '#f6c945');
    this.burst(e.x, e.y, 120, '#f6c945', 10, 1.4);
    this.say('TREASURE!', e.x, e.y - 1.6, 1.2, '#f6c945', 2.2);
    this.say(WAKES[e.wakes], e.x, e.y + 1.4, 0.85, '#fff3d0', 2.4);
  },
  gildGone(e) { this.burst(e.x, e.y, 24, '#8a7a3a', 3); this.say('gone to ground', e.x, e.y - 0.8, 0.6, '#b8a35a', 1.2); },
  glean(e) { this.burst(xOf(e.c), yOf(e.c), 4, '#ffd98a', 1.8, 0.7); },
  gleaned(e) { this.ring(e.x, e.y, 2.4, '#ffd98a'); this.burst(e.x, e.y, 30, '#ffd98a', 6); this.say(`${e.n} grains back`, e.x, e.y - 0.9, 0.7, '#ffd98a'); },
  spot(e) { this.say('!', xOf(e.c), yOf(e.c), 1.1, HUE.watcher); },
  dig(e) { this.burst(e.x, e.y, 18, '#5b6b54', 4); },
  breath(e) { this.ring(e.x, e.y, 3.5, '#bfe9f5'); },
  singe(e) { this.burst(e.x, e.y, 14, '#ffd08a', 5); },
  spared(e) { const x = xOf(e.c), y = yOf(e.c); this.flash(x, y, 8, 0.6); this.ring(x, y, 3, '#f2a541'); this.say('spared', x, y - 0.6, 0.8, '#f2a541'); this.jolt(0.4); },
  toll() { this.ring(8, 9, 14, '#f2a541'); this.jolt(0.5); },
  keen(e) { this.ring(e.x, e.y, 2.5, '#cfe3ea'); },
  wail(e) { this.flash(e.x, e.y, 10, 0.5); this.jolt(0.35); for (const r of [2, 5]) this.ring(e.x, e.y, r, '#e6f5fa'); },
  bossDown(e) { this.flash(e.x, e.y, 22, 2); for (const r of [3, 6, 10]) this.ring(e.x, e.y, r, '#f2a541'); this.burst(e.x, e.y, 120, HUE[e.ghost], 10, 1.6); this.jolt(0.9); },
  hat(e) { this.flash(e.x, e.y, 9, 0.7); for (const r of [1.6, 3]) this.ring(e.x, e.y, r, '#f2a541'); this.burst(e.x, e.y, 50, '#f2a541', 8, 1.3); this.say('your hat back: an extra life', e.x, e.y - 0.8, 0.6, '#f2a541'); },
  extra(e, s) { const [x, y] = at(s.player); this.flash(x, y, 9, 0.7); for (const r of [1.6, 3, 5]) this.ring(x, y, r, '#f2a541'); this.burst(x, y, 50, '#f2a541', 8, 1.3); this.say('+1 LIFE', x, y - 1, 1.15, '#f2a541', 2); },
  vigilOver(e, s) { if (e.mult < 2) return; const [x, y] = at(s.player); this.say(`×${e.mult} lost`, x, y - 1.6, 0.8, '#d8503f', 1.4); },
  roundStep(e, s) { const [x, y] = at(s.player); if (e.n < 4) this.say(`${e.n} of 4`, x, y - 0.9, 0.6, '#ffd678', 0.9); },
  roundLost(e, s) { const [x, y] = at(s.player); this.say('round broken', x, y - 0.9, 0.55, '#a79fb0', 0.9); },
  blessed(e) { this.flash(e.x, e.y, 16, 1.2); for (const r of [3, 6, 10]) this.ring(e.x, e.y, r, '#ffd678'); this.burst(e.x, e.y, 90, '#ffd678', 9, 1.4); this.jolt(0.4); this.say('BLESSED!', e.x, e.y - 3.4, 1.2, '#ffd678', 2.2); },
  deal(e) { this.flash(e.x, e.y, 14, 1); for (const r of [2, 5, 9]) this.ring(e.x, e.y, r, '#e0574a'); this.burst(e.x, e.y, 80, '#e0574a', 8, 1.2); this.jolt(0.5); this.say('A DEAL!', e.x, e.y - 1.6, 1.2, '#e0574a', 2.2); this.say('double pay · the dead run faster', e.x, e.y + 1.4, 0.6, '#f2d0c8', 2.4); },
  inhale(e) { this.ring(e.x, e.y, 2.2, '#bfe9f5'); },
  caught(e, s) { const [x, y] = at(s.player); this.red = 1; this.jolt(0.7); this.burst(x, y, 44, '#d8503f', 7); this.ring(x, y, 4, '#d8503f'); },
  feast() { this.flash(8, 9, 20, 1); for (const r of [4, 9, 15]) this.ring(8, 9, r, '#7ae8aa'); this.burst(8, 9, 90, '#7ae8aa', 12, 1.4); },
  spare(e, s) { const [x, y] = at(s.player); this.say(`+${e.points}`, x, y - 0.6, 0.7, '#f2a541'); },
  feastWon(e, s) { const [x, y] = at(s.player); this.say('a life', x, y, 0.8, '#f2a541'); this.ring(x, y, 6, '#f2a541'); this.burst(x, y, 60, '#f2a541', 9, 1.3); },
  dawn() { this.ring(8, 9, 16, '#fff3d0'); },
};
