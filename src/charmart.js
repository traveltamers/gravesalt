// A small picture for every charm, each on its own dark token, drawn in a box one unit wide centred
// on the origin. A bond shows both of its charms on one gilt token.
const TAU = 6.2832;
let g;
const fill = (color) => { g.fillStyle = color; g.fill(); };
const dot = (x, y, rx, ry, color, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); fill(color); };
const shape = (color, ...pts) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); fill(color); };
const box = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
const line = (color, width, ...pts) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.strokeStyle = color; g.lineWidth = width; g.stroke(); };
const hoop = (x, y, r, color, width, from = 0, to = TAU) => { g.beginPath(); g.arc(x, y, r, from, to); g.strokeStyle = color; g.lineWidth = width; g.stroke(); };
const bone = (x1, y1, x2, y2, color) => {
  line(color, 0.09, [x1, y1], [x2, y2]);
  const a = Math.atan2(y2 - y1, x2 - x1), n = [Math.sin(a) * 0.06, -Math.cos(a) * 0.06];
  for (const [x, y] of [[x1, y1], [x2, y2]]) { dot(x + n[0], y + n[1], 0.065, 0.065, color); dot(x - n[0], y - n[1], 0.065, 0.065, color); }
};

const BONE = '#ece5d3', INK = '#1b1a18', GOLD = '#e9b64a', IRON = '#7d8a90', LEATHER = '#8a5a34', FLAME = '#f2a541';

const ART = {
  rear() { for (const y of [-0.1, 0.1]) { box(-0.34, y - 0.07, 0.62, 0.14, IRON); dot(-0.34, y, 0.035, 0.07, INK); } box(0.2, -0.2, 0.14, 0.4, '#6b4a2e'); dot(-0.4, -0.1, 0.05, 0.05, FLAME); dot(0.4, 0.1, 0.05, 0.05, FLAME); },
  cross() { bone(-0.26, -0.26, 0.26, 0.26, BONE); bone(-0.26, 0.26, 0.26, -0.26, BONE); },
  pierce() { line('#c9d3df66', 0.1, [-0.38, 0.2], [-0.05, 0.03]); dot(0.08, -0.04, 0.18, 0.18, '#b9c4cc'); dot(0.03, -0.09, 0.06, 0.06, '#ffffff'); },
  bounce() { line(BONE, 0.08, [-0.3, 0.3], [-0.3, -0.18], [0.22, -0.18]); shape(BONE, [0.36, -0.18], [0.2, -0.3], [0.2, -0.06]); },
  quick() { dot(0.12, 0, 0.17, 0.2, '#d9b48c'); box(0.0, -0.02, 0.24, 0.05, '#a8845e'); for (const y of [-0.16, 0, 0.16]) line('#c9d3df99', 0.05, [-0.38, y], [-0.12, y]); },
  pouch() { g.beginPath(); g.moveTo(-0.14, -0.18); g.quadraticCurveTo(-0.38, 0.05, -0.24, 0.3); g.lineTo(0.24, 0.3); g.quadraticCurveTo(0.38, 0.05, 0.14, -0.18); fill(LEATHER); shape('#6e4426', [-0.16, -0.2], [-0.22, -0.34], [0.22, -0.34], [0.16, -0.2]); line(BONE, 0.04, [-0.16, -0.19], [0.16, -0.19]); dot(0.18, -0.12, 0.04, 0.04, BONE); },
  coarse() { for (const [x, y, r] of [[-0.16, 0.12, 0.15], [0.16, 0.14, 0.13], [0, -0.14, 0.16]]) { shape(BONE, [x, y - r], [x + r, y], [x, y + r], [x - r, y]); shape('#bdb59f', [x, y], [x + r, y], [x, y + r]); } },
  shards() { bone(-0.3, 0.08, -0.04, 0.08, BONE); for (const [x, y, a] of [[0.12, -0.12, 0.5], [0.24, 0.12, -0.4], [0.1, 0.24, 1.2]]) shape(BONE, [x - 0.07 * Math.cos(a), y - 0.07 * Math.sin(a)], [x + 0.09 * Math.cos(a), y + 0.02], [x, y + 0.08]); },
  boots() { shape(LEATHER, [-0.14, -0.34], [0.06, -0.34], [0.06, 0.12], [0.32, 0.16], [0.32, 0.3], [-0.16, 0.3]); box(-0.18, 0.24, 0.5, 0.08, '#3a2a1e'); box(-0.16, -0.36, 0.24, 0.06, '#6e4426'); },
  magnet() { dot(0, 0.06, 0.24, 0.2, '#4a4f55', 0.3); dot(-0.05, 0.0, 0.08, 0.06, '#6b737a'); for (const [x, y] of [[-0.34, -0.28], [0.36, -0.22], [0.3, 0.34]]) dot(x, y, 0.035, 0.035, BONE); hoop(0, 0.06, 0.34, '#c9d3df55', 0.03, 3.6, 5.8); },
  wax() { box(-0.13, -0.04, 0.26, 0.36, '#e8c15a'); dot(0, -0.04, 0.13, 0.04, '#f4d983'); line(INK, 0.025, [0, -0.06], [0, -0.14]); dot(0, -0.24, 0.06, 0.11, FLAME); },
  wick() { box(-0.07, -0.08, 0.14, 0.44, BONE); g.beginPath(); g.moveTo(0, -0.08); g.quadraticCurveTo(0.12, -0.2, 0, -0.26); g.strokeStyle = INK; g.lineWidth = 0.025; g.stroke(); dot(0, -0.34, 0.05, 0.09, FLAME); },
  iron() { shape(IRON, [-0.05, -0.2], [0.05, -0.2], [0.03, 0.34], [0, 0.4], [-0.03, 0.34]); box(-0.17, -0.27, 0.34, 0.08, '#9aa7ad'); for (const x of [-0.3, 0.3]) dot(x, 0.1, 0.03, 0.03, '#9ad0e6'); },
  lantern() { dot(0, 0.04, 0.3, 0.3, '#7fc98a33'); box(-0.15, -0.16, 0.3, 0.38, '#2e3a2c'); box(-0.1, -0.11, 0.2, 0.28, '#7fc98a'); box(-0.19, -0.22, 0.38, 0.07, IRON); box(-0.19, 0.2, 0.38, 0.07, IRON); hoop(0, -0.27, 0.08, IRON, 0.035, 3.14, 6.28); },
  rosary() { for (let i = 0; i < 11; i++) { const a = -1.1 + (i * TAU * 0.83) / 11; dot(Math.cos(a) * 0.24, Math.sin(a) * 0.22 - 0.06, 0.04, 0.04, '#c46a5a'); } line(GOLD, 0.05, [0, 0.16], [0, 0.4]); line(GOLD, 0.05, [-0.08, 0.25], [0.08, 0.25]); },
  brine() { box(-0.06, -0.36, 0.12, 0.16, '#5a7a4a'); g.beginPath(); g.moveTo(-0.06, -0.2); g.lineTo(-0.24, 0.3); g.lineTo(0.24, 0.3); g.lineTo(0.06, -0.2); fill('#2f5a3a'); shape('#7fc98a', [-0.15, 0.06], [0.15, 0.06], [0.24, 0.3], [-0.24, 0.3]); dot(-0.04, 0.16, 0.03, 0.03, '#d8ffd9'); dot(0.07, 0.11, 0.02, 0.02, '#d8ffd9'); box(-0.08, -0.4, 0.16, 0.06, '#8a6a45'); },
  purse() { for (const [x, y] of [[-0.12, 0.2], [0.14, 0.2], [0.01, 0.05], [0.01, -0.1]]) { dot(x, y + 0.04, 0.17, 0.08, '#a8802e'); dot(x, y, 0.17, 0.08, GOLD); dot(x, y, 0.1, 0.04, '#f6d77e'); } },
  dare() { g.beginPath(); g.moveTo(0, 0.32); g.bezierCurveTo(-0.34, 0.24, -0.22, -0.1, 0, -0.38); g.bezierCurveTo(0.22, -0.1, 0.34, 0.24, 0, 0.32); fill(FLAME); g.beginPath(); g.moveTo(0, 0.26); g.bezierCurveTo(-0.14, 0.2, -0.1, 0.02, 0, -0.1); g.bezierCurveTo(0.1, 0.02, 0.14, 0.2, 0, 0.26); fill('#fff1c9'); },
  toll() { g.beginPath(); g.moveTo(-0.28, 0.2); g.quadraticCurveTo(-0.16, 0.08, -0.16, -0.12); g.arc(0, -0.12, 0.16, Math.PI, 0); g.quadraticCurveTo(0.16, 0.08, 0.28, 0.2); fill('#b07a3a'); box(-0.3, 0.18, 0.6, 0.07, '#7a4f22'); dot(0, 0.3, 0.07, 0.07, '#7a4f22'); for (const s of [-1, 1]) hoop(0, 0, 0.42, '#f2a54177', 0.03, s > 0 ? -0.5 : 2.64, s > 0 ? 0.5 : 3.64); },
};

// A token for a charm, or for a bond when given its two charms. `size` is the token's width.
export function drawCharm(ctx, id, x, y, size, pair = null) {
  g = ctx;
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.lineCap = g.lineJoin = 'round';
  dot(0, 0, 0.48, 0.48, pair ? GOLD : '#3b4a46');
  dot(0, 0, 0.44, 0.44, '#121b1a');
  if (pair) {
    pair.forEach((c, i) => { g.save(); g.translate(i ? 0.17 : -0.17, i ? 0.1 : -0.1); g.scale(0.58, 0.58); ART[c](); g.restore(); });
  } else ART[id]();
  g.restore();
}
export const hasArt = (id) => Boolean(ART[id]);
