// The sixteen relics, each drawn in a box one unit wide centred on the origin.
const TAU = 6.2832;
let g;
const fill = (color) => { g.fillStyle = color; g.fill(); };
const dot = (x, y, rx, ry, color, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); fill(color); };
const shape = (color, ...pts) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); fill(color); };
const box = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
const line = (color, width, ...pts) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.strokeStyle = color; g.lineWidth = width; g.stroke(); };
const hoop = (x, y, r, color, width) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = color; g.lineWidth = width; g.stroke(); };

const BONE = '#ece5d3', INK = '#1b1a18', GOLD = '#e9b64a', DARK = '#8f6a22', TIN = '#aab4b6', RUST = '#b0633a';

const ART = {
  button() { dot(0, 0, 0.32, 0.32, '#b9ae92'); dot(0, 0, 0.25, 0.25, BONE); for (const [x, y] of [[-0.08, -0.08], [0.08, -0.08], [-0.08, 0.08], [0.08, 0.08]]) dot(x, y, 0.04, 0.04, INK); },
  thimble() { shape(TIN, [-0.16, -0.28], [0.16, -0.28], [0.26, 0.28], [-0.26, 0.28]); dot(0, -0.27, 0.16, 0.08, '#d5dddd'); for (let y = -0.12; y < 0.2; y += 0.11) for (let x = -0.12; x < 0.15; x += 0.12) dot(x, y, 0.022, 0.022, '#6b7779'); box(-0.27, 0.22, 0.54, 0.08, '#d5dddd'); },
  penny() { dot(0, 0, 0.31, 0.31, '#7d4a26'); dot(0, 0, 0.25, 0.25, '#c67d45'); dot(0.02, -0.06, 0.09, 0.11, '#7d4a26'); shape('#7d4a26', [-0.13, 0.17], [0, 0.02], [0.15, 0.17]); },
  key() { hoop(-0.19, 0, 0.13, RUST, 0.08); line(RUST, 0.09, [-0.06, 0], [0.36, 0]); line(RUST, 0.08, [0.2, 0], [0.2, 0.16]); line(RUST, 0.08, [0.32, 0], [0.32, 0.2]); },
  spoon() { dot(0, -0.2, 0.15, 0.19, TIN); dot(-0.02, -0.2, 0.09, 0.12, '#e6ecec'); line(TIN, 0.075, [0, -0.02], [0, 0.34]); dot(0, 0.35, 0.07, 0.05, TIN); },
  feather() { g.beginPath(); g.moveTo(-0.26, 0.34); g.quadraticCurveTo(-0.28, -0.22, 0.28, -0.38); g.quadraticCurveTo(0.24, 0.14, -0.26, 0.34); fill('#3d4a66'); line('#93a4cc', 0.03, [-0.3, 0.4], [-0.05, 0.02], [0.22, -0.32]); },
  die() { shape(BONE, [-0.27, -0.18], [0.02, -0.32], [0.29, -0.18], [0.29, 0.16], [0, 0.33], [-0.27, 0.16]); shape('#cabf9f', [0, -0.04], [0.29, -0.18], [0.29, 0.16], [0, 0.33]); for (const [x, y] of [[-0.19, 0.0], [-0.08, 0.04], [-0.19, 0.12], [-0.08, 0.18]]) dot(x, y, 0.03, 0.035, INK); dot(0.14, 0.06, 0.04, 0.05, INK); dot(0.01, -0.18, 0.05, 0.03, '#b5432f'); },
  pipe() { line(BONE, 0.07, [-0.36, -0.14], [0.1, 0.12]); shape(BONE, [0.04, 0.2], [0.05, -0.16], [0.31, -0.16], [0.28, 0.2]); box(0.07, -0.16, 0.22, 0.06, '#7a4a2b'); dot(0.18, -0.28, 0.05, 0.05, '#c9d3dfaa'); dot(0.25, -0.38, 0.035, 0.035, '#c9d3df77'); },
  ring() { hoop(0, 0.08, 0.22, GOLD, 0.08); shape('#d8503f', [-0.12, -0.2], [0, -0.36], [0.12, -0.2], [0, -0.08]); shape('#ff9382', [-0.05, -0.21], [0, -0.3], [0.04, -0.21]); },
  bottle() { box(-0.07, -0.36, 0.14, 0.2, '#3d74b8'); g.beginPath(); g.moveTo(-0.07, -0.18); g.quadraticCurveTo(-0.24, -0.08, -0.22, 0.34); g.lineTo(0.22, 0.34); g.quadraticCurveTo(0.24, -0.08, 0.07, -0.18); fill('#3d74b8'); dot(0, 0.14, 0.12, 0.12, '#bfe9f5'); dot(-0.04, 0.12, 0.018, 0.026, INK); dot(0.04, 0.12, 0.018, 0.026, INK); box(-0.09, -0.4, 0.18, 0.08, '#8a6a45'); },
  bell() { g.beginPath(); g.moveTo(-0.28, 0.2); g.quadraticCurveTo(-0.16, 0.08, -0.16, -0.12); g.arc(0, -0.12, 0.16, Math.PI, 0); g.quadraticCurveTo(0.16, 0.08, 0.28, 0.2); fill(GOLD); box(-0.3, 0.18, 0.6, 0.07, DARK); dot(0, 0.3, 0.07, 0.07, DARK); hoop(0, -0.33, 0.05, DARK, 0.04); },
  eye() { dot(0, 0, 0.3, 0.3, '#f7f3e8'); dot(0.03, 0.01, 0.16, 0.16, '#4f9a8b'); dot(0.03, 0.01, 0.08, 0.08, INK); dot(-0.03, -0.06, 0.04, 0.04, '#fff'); },
  locket() { line(GOLD, 0.03, [-0.2, -0.38], [0, -0.14], [0.2, -0.38]); g.beginPath(); g.moveTo(0, 0.34); g.bezierCurveTo(-0.46, 0.04, -0.2, -0.3, 0, -0.06); g.bezierCurveTo(0.2, -0.3, 0.46, 0.04, 0, 0.34); fill(GOLD); dot(0, 0.06, 0.09, 0.11, '#eec9a0'); box(-0.09, -0.07, 0.18, 0.06, '#2c2018'); },
  hand() { box(-0.13, 0.06, 0.26, 0.3, '#b59a78'); [-0.15, -0.05, 0.05, 0.15].forEach((x, i) => { line('#b59a78', 0.08, [x * 0.8, 0.1], [x, -0.14 - (i % 3 ? 0.05 : 0)]); dot(x, -0.27 - (i % 3 ? 0.05 : 0), 0.035, 0.07, '#f2a541'); }); line('#b59a78', 0.08, [0.1, 0.22], [0.28, 0.05]); },
  mask() { g.beginPath(); g.moveTo(-0.25, -0.2); g.quadraticCurveTo(0, -0.46, 0.25, -0.2); g.quadraticCurveTo(0.27, 0.2, 0, 0.38); g.quadraticCurveTo(-0.27, 0.2, -0.25, -0.2); fill('#e7e2d6'); for (const x of [-0.1, 0.1]) { g.beginPath(); g.arc(x, -0.06, 0.055, 0.2, 2.9); g.strokeStyle = INK; g.lineWidth = 0.03; g.stroke(); } g.beginPath(); g.arc(0, 0.12, 0.1, 0.3, 2.84); g.stroke(); },
  crown() { shape(GOLD, [-0.34, 0.24], [-0.36, -0.22], [-0.17, 0.02], [0, -0.32], [0.17, 0.02], [0.36, -0.22], [0.34, 0.24]); box(-0.34, 0.14, 0.68, 0.12, DARK); for (const x of [-0.2, 0, 0.2]) dot(x, 0.2, 0.04, 0.04, '#d8503f'); },
};

export function drawRelic(ctx, id, x, y, size, unknown = false) {
  g = ctx;
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.lineCap = g.lineJoin = 'round';
  ART[id]();
  if (unknown) { g.globalCompositeOperation = 'source-atop'; box(-0.6, -0.6, 1.2, 1.2, '#26332f'); } // only on its own canvas
  g.restore();
}
