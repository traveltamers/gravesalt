// Draws the rooms under the yard. Called with the View, which keeps the sparks, the shaking and the scale.
import { W, H, xOf, yOf } from './maze.js';
import { CAPTAIN, SQ, EDGE, FLOOR, REACH, SLOTS, BONES, FALL, LOW, LID, BRICK_W, BRICK_H, BANK, MIDDLE, MOORED, RIVER, ROAD, VERGES, MOORINGS, mark, piece, skullSize, lidOf } from './below.js';
import { drawGhost, drawKeeper, drawHat } from './sprites.js';
import { hatShape } from './hats.js';
import { drawBadge } from './badgeart.js';

const INK = '#0c0908', FLAME = '#f2a541', PALE = '#7fb4c9';
const TINT = ['#efe7d2', '#dc5a48', '#7fc98a', '#f3c552', '#6fa8dc', '#b493ff', '#ff8fb8', '#4fd6c4'];
const dot = (g, x, y, rx, ry = rx) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
const speck = (c, i) => { const v = Math.sin(c * 91.7 + i * 47.3) * 43758.5453; return v - Math.floor(v); };

// Eight bones, told apart by shape as well as by colour.
const SHAPE = [
  (g) => { g.rotate(-0.7); g.fillRect(-0.28, -0.07, 0.56, 0.14); for (const x of [-0.3, 0.3]) for (const y of [-0.09, 0.09]) dot(g, x, y, 0.11); }, // thigh bone
  (g) => { dot(g, 0, -0.07, 0.31, 0.28); g.fillRect(-0.17, 0.08, 0.34, 0.25); g.fillStyle = INK; dot(g, -0.12, -0.04, 0.08); dot(g, 0.12, -0.04, 0.08); g.fillRect(-0.02, 0.17, 0.04, 0.16); }, // skull
  (g) => { g.lineWidth = 0.1; g.lineCap = 'round'; for (const r of [0.14, 0.32]) { g.beginPath(); g.arc(0.1, 0, r, 1.75, 4.55); g.stroke(); } g.fillRect(0.1, -0.36, 0.1, 0.72); }, // ribs
  (g) => { g.beginPath(); g.moveTo(-0.26, -0.1); g.quadraticCurveTo(-0.24, -0.36, 0, -0.24); g.quadraticCurveTo(0.24, -0.36, 0.26, -0.1); g.quadraticCurveTo(0.24, 0.1, 0.15, 0.36); g.quadraticCurveTo(0.06, 0.12, 0, 0.1); g.quadraticCurveTo(-0.06, 0.12, -0.15, 0.36); g.quadraticCurveTo(-0.24, 0.1, -0.26, -0.1); g.fill(); }, // tooth
  (g) => { for (const a of [0, 2.094, 4.189]) { g.save(); g.rotate(a); dot(g, 0, -0.26, 0.1, 0.13); g.restore(); } dot(g, 0, 0, 0.21); g.fillStyle = INK; dot(g, 0, 0, 0.08); }, // a joint of the spine
  (g) => { g.beginPath(); g.moveTo(-0.3, 0.3); g.quadraticCurveTo(-0.22, -0.3, 0.34, -0.32); g.quadraticCurveTo(0.06, -0.1, 0.06, 0.3); g.fill(); }, // claw
  (g) => { g.lineWidth = 0.13; g.lineCap = 'round'; g.beginPath(); g.arc(0, -0.08, 0.27, 0.15, Math.PI - 0.15); g.stroke(); for (const x of [-0.16, -0.05, 0.05, 0.16]) g.fillRect(x - 0.035, 0.02, 0.07, 0.1); }, // jaw
  (g) => { g.rotate(-0.6); for (const [y, l] of [[-0.24, 0.16], [0, 0.2], [0.26, 0.17]]) { g.fillRect(-0.07, y - l / 2, 0.14, l); dot(g, 0, y - l / 2, 0.09, 0.06); dot(g, 0, y + l / 2, 0.09, 0.06); } }, // finger
];
function drawBone(g, n, x, y, size, alpha = 1, color = TINT[n]) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.globalAlpha = alpha;
  g.fillStyle = g.strokeStyle = color;
  SHAPE[n](g);
  g.restore();
}

function paintRoom(v, kind) {
  const { u } = v, cv = document.createElement('canvas'), w = cv.width = v.canvas.width, h = cv.height = v.canvas.height, g = cv.getContext('2d');
  g.fillStyle = '#0d0907';
  g.fillRect(0, 0, w, h);
  for (let r = 0, c = 0; r < 28; r++) for (let i = -1; i < 11; i++, c++) { // courses of old brick
    g.fillStyle = `hsl(${{ lock: 265, worm: 95, ossuary: 40 }[kind] ?? 22} ${kind === 'lock' ? 10 : 18}% ${6.5 + speck(c, 1) * 3}%)`;
    g.fillRect((i + (r % 2) / 2) * 1.8 * u + 1, r * 0.72 * u + 1, 1.8 * u - u * 0.07, 0.72 * u - u * 0.07);
  }
  for (const x of [0.12, 0.88]) { // a lamp on either wall
    const light = g.createRadialGradient(w * x, h * 0.3, 0, w * x, h * 0.3, w * 0.6);
    light.addColorStop(0, 'rgba(242,165,65,.2)');
    light.addColorStop(1, 'rgba(242,165,65,0)');
    g.fillStyle = light;
    g.fillRect(0, 0, w, h);
  }
  if (kind === 'worm') { // the keeper's rows are bare earth
    g.fillStyle = '#17130d';
    g.fillRect(0, v.px((LOW - 0.6) * SQ), w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = '#2e261a'; g.fillRect(speck(i, 5) * w, v.px((LOW - 0.5) * SQ + speck(i, 6) * 3.5), u * 0.09, u * 0.05); }
  }
  if (kind === 'ranks' || kind === 'ossuary') {
    g.fillStyle = '#1d1410';
    g.fillRect(0, v.px(FLOOR + 0.42), w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = '#3a2a20'; g.fillRect(speck(i, 3) * w, v.px(FLOOR + 0.5 + speck(i, 4) * 2.4), u * 0.09, u * 0.05); }
  }
  if (kind === 'ferry') { // a stone quay, the black river, a strip of grass, the road, the near bank
    const band = (top, bottom, color) => { g.fillStyle = color; g.fillRect(0, v.px(top - 0.5), w, (bottom - top + 1) * u); };
    band(0, MOORED, '#1e1a17');
    band(RIVER[0], RIVER[1], '#081216');
    band(MIDDLE, MIDDLE, '#16200f');
    band(ROAD[0], ROAD[1], '#1a1612');
    for (const r of VERGES) band(r, r, '#16200f');
    band(BANK, 16, '#16200f');
    for (let i = 0; i < 160; i++) { // cobbles, and grass
      const r = ROAD[0] + Math.floor(speck(i, 7) * 6), x = speck(i, 8) * w;
      g.fillStyle = VERGES.includes(r) ? '#22301a' : '#2a231c';
      g.fillRect(x, v.px(r - 0.4 + speck(i, 9) * 0.8), u * (VERGES.includes(r) ? 0.06 : 0.3), u * (VERGES.includes(r) ? 0.14 : 0.12));
    }
    for (const m of MOORINGS) { g.fillStyle = '#07090a'; g.fillRect(v.px(m - 0.85), v.px(MOORED - 0.48), 1.7 * u, 0.96 * u); g.fillStyle = '#3a2c20'; g.fillRect(v.px(m - 0.95), v.px(MOORED + 0.4), 1.9 * u, 0.12 * u); }
  }
  const dark = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.72);
  dark.addColorStop(0, 'rgba(5,4,6,0)');
  dark.addColorStop(1, 'rgba(5,4,6,.85)');
  g.fillStyle = dark;
  g.fillRect(0, 0, w, h);
  return cv;
}

export function drawRoom(v, s, now, dt) {
  const { g, u } = v, b = s.below;
  if (v.room?.kind !== b.kind || v.room.cv.width !== v.canvas.width || v.room.cv.height !== v.canvas.height) v.room = { kind: b.kind, cv: paintRoom(v, b.kind) };
  g.drawImage(v.room.cv, 0, 0);
  ({ ranks: drawRanks, worm: drawWorm, ossuary: drawOssuary, lock: drawLock, ferry: drawFerry })[b.kind](v, s, b, now, dt);
}

// Opens out from the keeper like an eye, both going down and coming up.
export function drawIris(v, now) {
  const p = (now - v.iris.t) / 0.5;
  if (p >= 1 || p < 0) { v.iris = null; return; }
  const { g, u } = v;
  g.fillStyle = '#050406';
  g.beginPath();
  g.arc(v.px(v.iris.x), v.px(v.iris.y), p * p * 22 * u, 0, 6.2832);
  g.moveTo(0, 0);
  for (const [x, y] of [[0, 1], [1, 1], [1, 0], [0, 0]]) g.lineTo(x * v.canvas.width, y * v.canvas.height);
  g.fill('evenodd');
}

// ---------------------------------------------------------------- the hole in the yard

export function drawPit(v, pit, now) {
  const { g, u } = v, x = v.px(xOf(pit.c)), y = v.px(yOf(pit.c)), open = Math.min(1, pit.age / 0.7), shut = Math.min(1, pit.t / 1.2), r = 0.56 * u * open * shut;
  if (pit.t < 4 && Math.sin(now * 14) < -0.3) return;
  g.fillStyle = '#6b4a2c'; dot(g, x, y, r * 1.16, r);
  g.fillStyle = '#000000'; dot(g, x, y, r, r * 0.84);
  g.strokeStyle = FLAME;
  g.lineWidth = u * 0.07;
  g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { // something down there has a light on
    const a = now * 2.2 + i * 2.094;
    g.globalAlpha = 0.75 - 0.2 * i;
    g.beginPath(); g.ellipse(x, y, r * (0.8 - i * 0.2), r * (0.66 - i * 0.17), 0, a, a + 1.5); g.stroke();
  }
  g.globalAlpha = 1;
  if (open >= 1) drawBadge(g, pit.kind, x, y - u * (1.25 + 0.12 * Math.sin(now * 3)), u * 1.05); // which room is down there
}

export function drawFalling(v, s, now) {
  const t = Math.min(1, (s.below.age + FALL) / FALL), { g, u } = v, x = v.px(v.hole.x), y = v.px(v.hole.y);
  g.fillStyle = '#000000'; dot(g, x, y, 0.6 * u, 0.5 * u);
  g.save();
  g.translate(x, y);
  g.rotate(v.calm ? 0 : t * 5);
  g.globalAlpha = 1 - t * 0.7;
  drawKeeper(g, 0, 0, u * 1.25 * (1 - 0.85 * t), now, { who: s.who, dir: 2, walk: now * 9 });
  g.restore();
  g.globalAlpha = 1;
}

// ---------------------------------------------------------------- the ranks

function drawRanks(v, s, b, now, dt) {
  const { g, u } = v;
  // The grave line: past it the dead have you. It burns when they come near it.
  const hot = b.brink ? 0.55 + 0.45 * Math.sin(now * 10) : 0;
  g.fillStyle = `rgba(216,80,63,${(0.22 + hot * 0.7).toFixed(2)})`;
  g.fillRect(v.px(0.2), v.px(REACH + 0.55), 15.6 * u, u * (0.08 + hot * 0.1));
  for (const k of b.stones) { // what is left of each headstone
    g.fillStyle = `hsl(150 6% ${18 + k.hp * 6}%)`;
    const hgt = 0.3 + 0.15 * k.hp;
    g.fillRect(v.px(k.x - 0.31), v.px(k.y + 0.5 - hgt), 0.62 * u, hgt * u);
    if (k.hp < 4) { g.strokeStyle = INK; g.lineWidth = u * 0.05; g.beginPath(); g.moveTo(v.px(k.x - 0.1), v.px(k.y + 0.5 - hgt)); g.lineTo(v.px(k.x + 0.08), v.px(k.y + 0.2)); g.stroke(); }
  }
  for (const f of b.foes) drawGhost(g, f.type, v.px(f.x), v.px(f.y), u * 1.25 * (b.step % 2 ? 1 : 0.93), b.step * 0.9, { still: true, dir: b.dir > 0 ? 1 : 3, seed: f.col, awake: b.foes.length < 9 });
  if (b.coach) drawCoach(g, v.px(b.coach.x), v.px(b.coach.y), u, Math.sign(b.coach.v), now);
  if (b.chief) drawCaptain(v, b.chief, now);
  for (const d of b.boons || []) drawBoon(v, d, now);
  g.lineCap = 'round';
  for (const k of b.shots) for (const [w, color] of [[0.3, 'rgba(255,217,138,.35)'], [0.12, '#fffaf0']]) { g.strokeStyle = color; g.lineWidth = u * w; g.beginPath(); g.moveTo(v.px(k.x), v.px(k.y)); g.lineTo(v.px(k.x), v.px(k.y + 0.5)); g.stroke(); }
  for (const d of b.drops) { g.save(); g.translate(v.px(d.x), v.px(d.y)); g.rotate(d.y * 2); drawBone(g, 0, 0, 0, u * 0.85); g.restore(); }
  if (b.over && !b.over.won) return;
  if (b.dazed > 0 && Math.sin(now * 26) < -0.2) return;
  if (b.moving) v.walk += dt * 8;
  drawKeeper(g, v.px(b.x), v.px(FLOOR), u * 1.3, now, { who: s.who, dir: 0, walk: b.moving ? v.walk : 0 });
  if (!b.hat) { g.fillStyle = '#4a3626'; dot(g, v.px(b.x), v.px(FLOOR - 0.34), u * 0.17, u * 0.13); drawHat(g, s.who, v.px(b.x + 1.1), v.px(FLOOR + 0.35), u * 0.7); }
}

// A shade four times over in a black bicorne, and how much of him is left across the top.
function drawCaptain(v, c, now) {
  const { g, u } = v, x = v.px(c.x), y = v.px(c.y), size = u * 4.2;
  drawGhost(g, 'shade', x, y, size, now, { still: false, awake: true, dir: 2, white: c.flash > 0 });
  g.save(); g.translate(x, y - size * 0.3); g.scale(size * 1.1, size * 1.1); hatShape(g, 'bicorne', '#15121a', '#b02a22'); g.restore();
  const w = u * 9, left = v.px(8) - w / 2, top = v.px(0.35);
  g.fillStyle = 'rgba(10,8,12,.8)'; g.fillRect(left - u * 0.08, top - u * 0.08, w + u * 0.16, u * 0.36);
  g.fillStyle = '#b02a22'; g.fillRect(left, top, w * (c.hp / c.max), u * 0.2);
  g.font = `${u * 0.5}px "Fell SC"`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = '#ece5d3';
  g.fillText(CAPTAIN.name, v.px(8), top + u * 0.3);
}

// The worm's room is drawn in its own small squares: everything in it three quarters size.
function drawWorm(v, s, b, now, dt) {
  const { g } = v, o = v.px(0);
  g.save(); g.translate(o, o); g.scale(SQ, SQ); g.translate(-o, -o);
  wormRoom(v, s, b, now, dt);
  g.restore();
}

function wormRoom(v, s, b, now, dt) {
  const { g, u } = v;
  for (const d of b.boons || []) drawBoon(v, d, now);
  for (const k of b.caps) { // toadstools, smaller for every shot they take
    const x = v.px(k.c), y = v.px(k.r), z = u * (0.32 + 0.11 * k.hp);
    g.fillStyle = '#d9ccb0'; g.fillRect(x - z * 0.22, y - z * 0.1, z * 0.44, z * 0.62);
    g.fillStyle = '#9b3d2c'; g.beginPath(); g.ellipse(x, y - z * 0.1, z * 0.75, z * 0.55, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#efe2c2'; dot(g, x - z * 0.32, y - z * 0.32, z * 0.1); dot(g, x + z * 0.2, y - z * 0.45, z * 0.08); dot(g, x + z * 0.42, y - z * 0.22, z * 0.07);
  }
  g.lineCap = g.lineJoin = 'round';
  for (const w of b.worms) { // one body under the rings
    const ps = w.segs.map((_, i) => piece(b, w, i));
    g.strokeStyle = '#9e7a72'; g.lineWidth = u * 0.62; g.beginPath();
    ps.forEach((p, i) => (i && Math.hypot(p.x - ps[i - 1].x, p.y - ps[i - 1].y) < 1.6 ? g.lineTo(v.px(p.x), v.px(p.y)) : g.moveTo(v.px(p.x), v.px(p.y))));
    g.stroke();
  }
  for (const w of b.worms) for (let i = w.segs.length - 1; i >= 0; i--) {
    const p = piece(b, w, i), x = v.px(p.x), y = v.px(p.y) + (v.calm ? 0 : Math.sin(now * 12 + i * 0.9) * u * 0.05);
    if (p.x < -1 || p.x > EDGE + 1) continue;
    const head = i === 0, r = u * (head ? 0.48 : 0.42 - 0.012 * Math.min(i, 8));
    g.fillStyle = head ? '#a8736a' : i % 2 ? '#cfa9a0' : '#c49b92';
    dot(g, x, y, r);
    g.strokeStyle = '#6e4a46'; g.lineWidth = u * 0.05; g.beginPath(); g.ellipse(x, y, r * 0.98, r * 0.98, 0, 0, 6.2832); g.stroke();
    if (head) {
      const way = w.dir;
      g.fillStyle = FLAME; dot(g, x + way * r * 0.38, y - r * 0.28, r * 0.15); dot(g, x + way * r * 0.38, y + r * 0.28, r * 0.15);
      g.strokeStyle = '#3a2622'; g.lineWidth = u * 0.06;
      for (const side of [-1, 1]) { g.beginPath(); g.moveTo(x + way * r * 0.8, y + side * r * 0.3); g.quadraticCurveTo(x + way * r * 1.35, y + side * r * 0.5, x + way * r * 1.25, y + side * r * 0.05); g.stroke(); }
    }
  }
  g.lineCap = 'round';
  for (const k of b.shots) for (const [w, color] of [[0.3, 'rgba(255,217,138,.35)'], [0.12, '#fffaf0']]) { g.strokeStyle = color; g.lineWidth = u * w; g.beginPath(); g.moveTo(v.px(k.x), v.px(k.y)); g.lineTo(v.px(k.x), v.px(k.y + 0.5)); g.stroke(); }
  if (b.over && !b.over.won) return;
  if (b.dazed > 0 && Math.sin(now * 26) < -0.2) return;
  if (b.moving) v.walk += dt * 8;
  drawKeeper(g, v.px(b.x), v.px(b.y), u * 1.3, now, { who: s.who, dir: 0, walk: b.moving ? v.walk : 0 });
  if (!b.hat) { g.fillStyle = '#4a3626'; dot(g, v.px(b.x), v.px(b.y - 0.34), u * 0.17, u * 0.13); }
}

// A wall of bones, three courses, each its own kind; a skull; and the keeper holding a coffin lid up.
function drawOssuary(v, s, b, now, dt) {
  const { g, u } = v, W = lidOf(b), balls = b.balls || [];
  for (const q of b.bricks) {
    const x = v.px(q.x), y = v.px(q.y);
    if (q.eye) { const glow = g.createRadialGradient(x, y, 0, x, y, u * 1.6); glow.addColorStop(0, `rgba(255,60,40,${0.5 + 0.2 * Math.sin(now * 6)})`); glow.addColorStop(1, 'rgba(255,60,40,0)'); g.fillStyle = glow; g.fillRect(x - u * 1.6, y - u * 1.6, u * 3.2, u * 3.2); }
    g.fillStyle = '#1a140e';
    g.fillRect(x - BRICK_W * u, y - BRICK_H * u, 2 * BRICK_W * u, 2 * BRICK_H * u);
    g.fillStyle = q.flash > 0 ? '#ffffff' : q.eye ? '#6a1410' : q.jaw ? '#4a4034' : q.skull ? '#8c8270' : ['#3a2f22', '#33291f', '#2c241b'][q.row];
    g.fillRect(x - (BRICK_W - 0.05) * u, y - (BRICK_H - 0.05) * u, 2 * (BRICK_W - 0.05) * u, 2 * (BRICK_H - 0.05) * u);
    if (q.eye) { drawBone(g, 1, x, y, u * 0.9, 1, '#ff5a3c'); for (let i = 0; i < q.hp; i++) { g.fillStyle = '#ffd0c0'; g.fillRect(x + (i - 1) * u * 0.3 - u * 0.08, y + u * 0.3, u * 0.16, u * 0.08); } }
    else if (q.jaw) for (const dx of [-0.6, -0.2, 0.2, 0.6]) drawBone(g, 3, x + dx * u, y, u * 0.55, 1, '#efe7d2');
    else if (q.skull) for (const dx of [-0.45, 0.45]) drawBone(g, 0, x + dx * u, y, u * 0.7, 1, '#e8dfc8');
    else for (const dx of [-0.45, 0.45]) drawBone(g, [3, 0, 4][q.row], x + dx * u, y, u * 0.78);
  }
  for (const d of b.spits || []) { g.save(); g.translate(v.px(d.x), v.px(d.y)); g.rotate(now * 9); drawBone(g, 0, 0, 0, u * 0.9, 1, '#ff8a6a'); g.restore(); }
  for (const d of b.boons || []) drawBoon(v, d, now);
  const r = skullSize(b), burning = b.fire > 0;
  for (const k of balls) {
    if (burning) { g.fillStyle = `rgba(242,120,50,${0.35 + 0.15 * Math.sin(now * 20)})`; dot(g, v.px(k.x - k.vx * 0.25), v.px(k.y - k.vy * 0.25), u * r * 1.9, u * r * 1.9); }
    g.save(); g.translate(v.px(k.x), v.px(k.y)); g.rotate(v.calm ? 0 : now * 7 * Math.sign(k.vx || 1)); drawBone(g, 1, 0, 0, u * r * 3.2, 1, burning ? '#ffd27a' : '#efe7d2'); g.restore();
  }
  if (b.over && !b.over.won) return;
  if (b.moving) v.walk += dt * 8;
  if (!balls.length && !b.over && !(b.rest > 0)) { g.save(); g.translate(v.px(b.x), v.px(LID - 0.5)); drawBone(g, 1, 0, 0, u * 0.96, 1, '#efe7d2'); g.restore(); } // waiting on the lid
  drawKeeper(g, v.px(b.x), v.px(FLOOR), u * 1.3, now, { who: s.who, dir: 0, walk: b.moving ? v.walk : 0 });
  g.fillStyle = b.cracked > 0 ? (b.cracked > 1.5 || Math.sin(now * 18) > 0 ? '#3a2a1c' : '#5a3f28') : b.long > 0 && (b.long > 2 || Math.sin(now * 18) > 0) ? '#7a5634' : '#5a3f28'; // the lid, held up over the head; a long lid blinks before it shrinks
  g.beginPath();
  g.moveTo(v.px(b.x - W), v.px(LID)); g.lineTo(v.px(b.x - W + 0.3), v.px(LID - 0.2)); g.lineTo(v.px(b.x + W - 0.3), v.px(LID - 0.2));
  g.lineTo(v.px(b.x + W), v.px(LID)); g.lineTo(v.px(b.x + W - 0.3), v.px(LID + 0.2)); g.lineTo(v.px(b.x - W + 0.3), v.px(LID + 0.2)); g.fill();
  g.fillStyle = FLAME; g.fillRect(v.px(b.x - 0.04), v.px(LID - 0.15), u * 0.08, u * 0.3); g.fillRect(v.px(b.x - 0.15), v.px(LID - 0.06), u * 0.3, u * 0.08); // a cross on it
  if (!b.hat) { g.fillStyle = '#4a3626'; dot(g, v.px(b.x), v.px(FLOOR - 0.34), u * 0.17, u * 0.13); drawHat(g, s.who, v.px(Math.min(14.8, b.x + 1.4)), v.px(FLOOR + 0.35), u * 0.7); }
}

// A boon falling from the wall: a little coffin-shaped plaque with its sign on it.
const BOON_LOOK = { long: '#8a5a32', three: '#cfc6b0', fire: '#e0702f', slow: '#5b7fb0', hat: '#c2452f', spread: '#f2a541', rapid: '#e9c46a', mend: '#9aa5a8', still: '#7fc4d8', calm: '#5b7fb0', goods: '#e9b64a' };
function drawBoon(v, d, now) {
  const { g, u } = v, x = v.px(d.x), y = v.px(d.y), s = u * 0.56;
  g.save(); g.translate(x, y); g.rotate(Math.sin(now * 5 + d.x) * 0.25);
  g.fillStyle = 'rgba(255,220,150,.25)'; dot(g, 0, 0, s * 1.5, s * 1.5);
  g.fillStyle = '#1a140e'; g.beginPath(); g.moveTo(-s * 0.55, -s); g.lineTo(s * 0.55, -s); g.lineTo(s * 0.8, -s * 0.3); g.lineTo(s * 0.5, s); g.lineTo(-s * 0.5, s); g.lineTo(-s * 0.8, -s * 0.3); g.fill();
  g.fillStyle = BOON_LOOK[d.kind]; g.beginPath(); g.moveTo(-s * 0.45, -s * 0.88); g.lineTo(s * 0.45, -s * 0.88); g.lineTo(s * 0.68, -s * 0.3); g.lineTo(s * 0.42, s * 0.88); g.lineTo(-s * 0.42, s * 0.88); g.lineTo(-s * 0.68, -s * 0.3); g.fill();
  g.fillStyle = '#1b1a18';
  if (d.kind === 'long') g.fillRect(-s * 0.5, -s * 0.12, s, s * 0.24);
  else if (d.kind === 'three') for (const [a, c] of [[-0.3, 0.25], [0.3, 0.25], [0, -0.3]]) dot(g, a * s, c * s, s * 0.17, s * 0.17);
  else if (d.kind === 'fire') { g.fillStyle = '#ffe1a0'; dot(g, 0, s * 0.12, s * 0.22, s * 0.36); }
  else if (d.kind === 'spread') { g.strokeStyle = '#1b1a18'; g.lineWidth = s * 0.16; for (const a of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(0, s * 0.5); g.lineTo(Math.sin(a) * s * 0.6, s * 0.5 - Math.cos(a) * s * 0.95); g.stroke(); } }
  else if (d.kind === 'rapid') for (const y of [-0.3, 0.15]) { g.beginPath(); g.moveTo(-s * 0.35, (y + 0.3) * s); g.lineTo(0, y * s); g.lineTo(s * 0.35, (y + 0.3) * s); g.lineTo(s * 0.35, (y + 0.48) * s); g.lineTo(0, (y + 0.18) * s); g.lineTo(-s * 0.35, (y + 0.48) * s); g.fill(); }
  else if (d.kind === 'mend') { g.beginPath(); g.moveTo(-s * 0.3, s * 0.5); g.lineTo(-s * 0.3, -s * 0.2); g.arc(0, -s * 0.2, s * 0.3, Math.PI, 0); g.lineTo(s * 0.3, s * 0.5); g.fill(); }
  else if (d.kind === 'still') { g.fillRect(-s * 0.32, -s * 0.42, s * 0.2, s * 0.84); g.fillRect(s * 0.12, -s * 0.42, s * 0.2, s * 0.84); }
  else if (d.kind === 'goods') { g.fillStyle = '#7a5410'; dot(g, 0, 0, s * 0.38, s * 0.38); g.fillStyle = '#f3d27a'; dot(g, 0, 0, s * 0.26, s * 0.26); }
  else if (d.kind === 'slow' || d.kind === 'calm') { g.beginPath(); g.moveTo(-s * 0.3, -s * 0.5); g.lineTo(s * 0.3, -s * 0.5); g.lineTo(-s * 0.3, s * 0.5); g.lineTo(s * 0.3, s * 0.5); g.fill(); }
  else { g.fillStyle = '#2c2018'; g.fillRect(-s * 0.25, -s * 0.45, s * 0.5, s * 0.6); g.fillRect(-s * 0.45, s * 0.1, s * 0.9, s * 0.16); }
  g.restore();
}

// The ferry: ripples on the water, coffins afloat, hearses and wisps on the road, and the moorings.
function drawFerry(v, s, b, now, dt) {
  const { g, u } = v;
  g.fillStyle = 'rgba(127,180,201,.13)';
  for (let r = RIVER[0]; r <= RIVER[1]; r++) for (let i = 0; i < 5; i++) {
    const x = ((i * 4.1 + r * 1.7 + now * (r % 2 ? 0.6 : -0.6)) % 18 + 18) % 18 - 1;
    g.fillRect(v.px(x), v.px(r + 0.25), u * 0.9, u * 0.05);
  }
  for (const l of b.lanes) for (const k of l.items) {
    const x = v.px(k.x), y = v.px(l.r);
    if (l.kind === 'coffin') {
      g.fillStyle = '#0a0705'; g.fillRect(x, y - 0.36 * u, k.len * u, 0.72 * u);
      g.fillStyle = '#5a3f28'; g.fillRect(x + 0.06 * u, y - 0.3 * u, k.len * u - 0.12 * u, 0.6 * u);
      g.fillStyle = '#6e4e33'; g.fillRect(x + 0.06 * u, y - 0.3 * u, k.len * u - 0.12 * u, 0.12 * u);
      g.fillStyle = '#8d7450'; const c = x + k.len * u / 2; g.fillRect(c - 0.04 * u, y - 0.2 * u, 0.08 * u, 0.4 * u); g.fillRect(c - 0.16 * u, y - 0.1 * u, 0.32 * u, 0.08 * u);
    } else if (l.kind === 'hearse') drawCoach(g, v.px(k.x + k.len / 2), y, u * 1.1, l.dir, now);
    else drawGhost(g, 'wisp', v.px(k.x + 0.5), y, u * 1.15, now, { dir: l.dir > 0 ? 1 : 3, awake: true });
  }
  MOORINGS.forEach((m, i) => { // a lantern by each, lit once somebody is moored there
    g.fillStyle = b.moored[i] ? FLAME : '#4a3a2a'; dot(g, v.px(m + 0.95), v.px(MOORED - 0.25), u * 0.12);
    if (b.moored[i]) drawHat(g, s.who, v.px(m), v.px(MOORED + 0.25), u * 0.9);
  });
  for (const d of b.boons || []) drawBoon(v, d, now);
  if (b.over && !b.over.won) return;
  if (b.dazed > 0 && Math.sin(now * 26) < -0.2) return;
  const glow = g.createRadialGradient(v.px(b.x), v.px(b.y), 0, v.px(b.x), v.px(b.y), u * 1.1); // the keeper's lantern, so they stand out
  glow.addColorStop(0, 'rgba(242,165,65,.32)'); glow.addColorStop(1, 'rgba(242,165,65,0)');
  g.fillStyle = glow; dot(g, v.px(b.x), v.px(b.y), u * 1.1);
  drawKeeper(g, v.px(b.x), v.px(b.y + 0.42), u * 1.45, now, { who: s.who, dir: 0 });
  if (!b.hat) { g.fillStyle = '#4a3626'; dot(g, v.px(b.x), v.px(b.y + 0.42 - 0.38), u * 0.18, u * 0.13); }
}

function drawCoach(g, x, y, u, way, now) { // a hearse, with its lamp lit
  g.save();
  g.translate(x, y);
  g.scale(u * way, u);
  g.fillStyle = '#241c2c'; g.fillRect(-0.95, -0.42, 1.5, 0.66); g.fillRect(0.5, -0.14, 0.42, 0.38);
  g.fillStyle = '#b493ff'; g.fillRect(-0.8, -0.3, 1.18, 0.34);
  g.fillStyle = '#3d2a1c'; g.fillRect(-0.66, -0.12, 0.9, 0.16);
  g.fillStyle = FLAME; dot(g, 0.84, -0.2, 0.09);
  g.strokeStyle = '#8d7450'; g.lineWidth = 0.06;
  for (const cx of [-0.6, 0.5]) { g.beginPath(); g.arc(cx, 0.3, 0.2, 0, 6.2832); g.stroke(); const a = now * 9; g.beginPath(); g.moveTo(cx - Math.cos(a) * 0.2, 0.3 - Math.sin(a) * 0.2); g.lineTo(cx + Math.cos(a) * 0.2, 0.3 + Math.sin(a) * 0.2); g.stroke(); }
  g.restore();
}

// ---------------------------------------------------------------- the bone lock

const X = (i) => 2 + i * 3, Y = (r) => 4.6 + r * 2.05, BESIDE = 1.05, KEY = 14.3;

function drawLock(v, s, b, now) {
  const { g, u } = v, over = b.over || b.rest > 0, live = b.tries.length;
  // The lid: what the lock wants, hidden until it is over.
  for (let i = 0; i < SLOTS; i++) {
    const shown = b.shown?.includes(i);
    socket(v, X(i), 2.1, b.rest > 0 || shown ? FLAME : '#4b4256');
    if (over || shown) drawBone(g, b.code[i], v.px(X(i)), v.px(2.1), u * 1.35);
    else { g.fillStyle = '#6d6280'; g.font = `${u}px "Fell SC"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', v.px(X(i)), v.px(2.1)); }
  }
  g.font = `italic ${0.72 * u}px Fell`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#a79fb0';
  if (!over) { g.fillText('No two', v.px(KEY - 1.3), v.px(1.75)); g.fillText('alike', v.px(KEY - 1.3), v.px(2.45)); }
  g.fillStyle = '#4b4256';
  g.fillRect(v.px(1), v.px(3.1), 14 * u, u * 0.06);
  for (let r = 0; r < b.most; r++) {
    const t = b.tries[r], mine = r === live && !over, marks = t && mark(b.code, t.row);
    for (let i = 0; i < SLOTS; i++) {
      socket(v, X(i), Y(r), t ? ['#2c2634', PALE, FLAME][marks[i]] : mine && i === b.at ? FLAME : mine ? '#6d6280' : '#2c2634');
      if (t || mine) drawBone(g, (t || b).row[i], v.px(X(i)), v.px(Y(r)), u * 1.2, t && !marks[i] ? 0.4 : 1);
      if (t) candle(v, X(i) + BESIDE, Y(r), marks[i], now + i);
    }
    if (mine) {
      drawKey(g, v.px(KEY), v.px(Y(r)), u, b.at === SLOTS ? FLAME : '#6d6280', b.at === SLOTS ? Math.sin(now * 6) * 0.12 : 0);
      if (b.at < SLOTS) for (const way of [-1, 1]) arrow(g, v.px(X(b.at)), v.px(Y(r) + way * (0.86 + (v.calm ? 0 : 0.05 * Math.sin(now * 6)))), u * 0.2, way);
    }
  }
  // The bones this lock is made from, so a new one is never a surprise.
  const n = b.bones || 6;
  for (let i = 0; i < n; i++) drawBone(g, i, v.px(8 - (n - 1) * 0.8 + i * 1.6), v.px(14.05), u * 0.7, i >= 6 && b.wave <= 4 ? 0.65 + 0.35 * Math.sin(now * 5) : 0.85);
  // What the candles mean, said once for good at the foot.
  g.font = `italic ${0.62 * u}px Fell`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  [[1.4, 2, 'right place'], [6, 1, 'wrong place'], [10.6, 0, 'not in the lock']].forEach(([x, lit, text]) => {
    candle(v, x, 15.15, lit, now);
    g.fillStyle = ['#a79fb0', PALE, FLAME][lit];
    g.fillText(text, v.px(x + 0.5), v.px(15.15));
  });
}

function socket(v, x, y, color) {
  const { g, u } = v;
  g.fillStyle = '#0b080d';
  g.strokeStyle = color;
  g.lineWidth = u * 0.07;
  g.beginPath(); g.arc(v.px(x), v.px(y), u * 0.62, 0, 6.2832); g.fill(); g.stroke();
}
function arrow(g, x, y, r, way) { g.fillStyle = FLAME; g.beginPath(); g.moveTo(x, y + way * r); g.lineTo(x - r, y - way * r * 0.4); g.lineTo(x + r, y - way * r * 0.4); g.fill(); }
function candle(v, x, y, lit, now) {
  const { g, u } = v, cx = v.px(x), cy = v.px(y);
  g.fillStyle = lit ? '#efe7d2' : '#6d6280';
  g.fillRect(cx - u * 0.11, cy, u * 0.22, u * 0.36);
  if (!lit) return;
  g.fillStyle = lit === 2 ? 'rgba(242,165,65,.3)' : 'rgba(127,180,201,.22)'; dot(g, cx, cy - u * 0.18, u * 0.36);
  g.fillStyle = lit === 2 ? FLAME : PALE; dot(g, cx, cy - u * 0.18, u * 0.11, u * (0.2 + 0.03 * Math.sin(now * 11)));
}
function drawKey(g, x, y, u, color, turn) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(u, u);
  g.strokeStyle = g.fillStyle = color;
  g.lineWidth = 0.13;
  g.beginPath(); g.arc(-0.38, 0, 0.23, 0, 6.2832); g.stroke();
  g.fillRect(-0.16, -0.06, 0.78, 0.12); g.fillRect(0.3, 0, 0.1, 0.26); g.fillRect(0.5, 0, 0.1, 0.2);
  g.restore();
}
