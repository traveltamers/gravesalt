// The badges, each a medal on two ribbon tails, drawn in a box one unit wide centred on the origin.
import { BADGES } from './badges.js';
import { drawGhost } from './sprites.js';
import { hatShape } from './hats.js';

const TAU = 6.2832;
let g;
const fill = (color) => { g.fillStyle = color; g.fill(); };
const dot = (x, y, rx, ry, color) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); fill(color); };
const shape = (color, ...pts) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); fill(color); };
const line = (color, width, ...pts) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.stroke(); };
const word = (text, size, color) => { g.font = `${size}px "Fell SC"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, 0, 0.02); };

const METAL = [['#b0723f', '#7d4a26'], ['#c6d0d2', '#7f8b8e'], ['#f3c552', '#a5791f']];
const RIBBON = ['#7a2f45', '#3d4a66', '#2f6b4f'];
const BONE = '#ece5d3', INK = '#1b1a18', FLAME = '#f2a541';

const GLYPH = {
  dawn() { dot(0, 0.06, 0.13, 0.13, FLAME); for (let i = 0; i < 7; i++) { const a = Math.PI + (i * Math.PI) / 6; line(FLAME, 0.035, [Math.cos(a) * 0.17, 0.06 + Math.sin(a) * 0.17], [Math.cos(a) * 0.25, 0.06 + Math.sin(a) * 0.25]); } shape('#1d2422', [-0.3, 0.07], [0.3, 0.07], [0.3, 0.3], [-0.3, 0.3]); },
  gilt() { drawGhost(g, 'hound', 0, 0.04, 0.6, 0.3, { still: true, awake: true, gold: true }); },
  thief() { drawGhost(g, 'gleaner', 0, 0.04, 0.62, 0, { still: true, awake: true }); },
  feast() { shape('#e7dcc0', [-0.07, -0.02], [0.07, -0.02], [0.07, 0.24], [-0.07, 0.24]); dot(0, -0.12, 0.06, 0.11, FLAME); dot(0, -0.09, 0.03, 0.05, '#fff1c8'); },
  dare() { shape('#b5432f', [0, -0.24], [0.21, 0.16], [-0.21, 0.16]); line(BONE, 0.05, [0, -0.08], [0, 0.04]); dot(0, 0.1, 0.028, 0.028, BONE); },
  ranks() { drawGhost(g, 'watcher', 0, 0.04, 0.58, 0, { still: true, awake: true }); },
  worm() { for (let i = 4; i >= 0; i--) dot(-0.2 + i * 0.1, 0.04 + Math.sin(i * 1.3) * 0.06, 0.075, 0.075, i ? '#8b5a6a' : '#c98da0'); dot(0.2, 0.0, 0.02, 0.02, INK); },
  ossuary() { dot(0, -0.03, 0.17, 0.15, BONE); shape(BONE, [-0.1, 0.06], [0.1, 0.06], [0.08, 0.19], [-0.08, 0.19]); dot(-0.065, -0.03, 0.045, 0.05, INK); dot(0.065, -0.03, 0.045, 0.05, INK); shape(INK, [0, 0.03], [0.03, 0.08], [-0.03, 0.08]); },
  lock() { g.beginPath(); g.arc(0, -0.06, 0.1, Math.PI, 0); g.strokeStyle = '#aab4b6'; g.lineWidth = 0.05; g.stroke(); shape('#b0633a', [-0.16, -0.06], [0.16, -0.06], [0.16, 0.2], [-0.16, 0.2]); dot(0, 0.04, 0.035, 0.035, INK); line(INK, 0.03, [0, 0.05], [0, 0.13]); },
  daw() { shape('#0c0b10', [-0.28, 0.04], [0.0, -0.1], [0.24, -0.04], [0.3, 0.06], [0.0, 0.12]); line('#0c0b10', 0.06, [-0.05, -0.06], [-0.22, -0.26]); dot(0.2, -0.02, 0.035, 0.035, '#e8ecf2'); dot(0.36, 0.08, 0.05, 0.05, FLAME); },
  ferry() { shape('#5a3f28', [-0.26, 0.0], [0.26, 0.0], [0.2, 0.12], [-0.2, 0.12]); shape('#6fa8dc', [-0.3, 0.14], [0.3, 0.14], [0.3, 0.2], [-0.3, 0.2]); line(FLAME, 0.04, [0.12, -0.02], [0.12, -0.2]); dot(0.12, -0.22, 0.04, 0.04, FLAME); },
  streak() { word('×8', 0.34, FLAME); },
  king() { shape('#e9b64a', [-0.2, 0.14], [-0.22, -0.12], [-0.11, 0.0], [0, -0.18], [0.11, 0.0], [0.22, -0.12], [0.2, 0.14]); for (const x of [-0.1, 0, 0.1]) dot(x, 0.07, 0.025, 0.025, '#b5432f'); },
  clean() { dot(0, 0.12, 0.25, 0.06, '#a57c57'); shape('#a57c57', [-0.13, 0.12], [-0.11, -0.16], [0.11, -0.16], [0.13, 0.12]); shape('#c2452f', [-0.125, 0.0], [0.125, 0.0], [0.13, 0.07], [-0.13, 0.07]); },
  n15() { word('XV', 0.3, BONE); },
  holes() { dot(0, 0.08, 0.24, 0.1, '#050606'); dot(0, 0.05, 0.2, 0.06, INK); for (const [x, c] of [[-0.15, '#dc5a48'], [-0.05, '#7fc98a'], [0.05, '#f3c552'], [0.15, '#6fa8dc']]) dot(x, -0.12, 0.035, 0.035, c); },
  n20() { word('XX', 0.3, BONE); },
  n25() { word('XXV', 0.24, BONE); },
  n30() { word('XXX', 0.24, BONE); },
  moons() { dot(0, 0.02, 0.2, 0.2, '#e8e0cc'); dot(0.08, -0.03, 0.17, 0.17, '#1d2422'); dot(-0.12, 0.12, 0.03, 0.03, '#b5432f'); },
  n40() { word('XL', 0.3, BONE); },
  n50() { word('L', 0.34, FLAME); },
  banshee() { drawGhost(g, 'banshee', 0, 0.04, 0.56, 0, { still: true, awake: true }); },
  full() { for (const [x, y, c] of [[-0.1, -0.08, '#c67d45'], [0.1, -0.08, '#aab4b6'], [-0.1, 0.12, '#e9b64a'], [0.1, 0.12, '#3d4a66']]) dot(x, y, 0.075, 0.075, c); },
};
// A room's second badge: its own mark, smaller, with the wave it took. The Captain's is the Captain.
GLYPH.ranks5 = () => { drawGhost(g, 'shade', 0, 0.06, 0.5, 0, { still: true, awake: true }); g.translate(0, -0.12); g.scale(0.55, 0.55); hatShape(g, 'bicorne', '#15121a', '#b02a22'); };
for (const k of ['worm', 'ossuary', 'lock', 'ferry']) GLYPH[`${k}5`] = () => { g.save(); g.translate(-0.04, -0.05); g.scale(0.8, 0.8); GLYPH[k](); g.restore(); g.translate(0.17, 0.17); word('V', 0.17, FLAME); };

export function drawBadge(ctx, id, x, y, size) {
  g = ctx;
  const tier = BADGES[id].tier, [metal, edge] = METAL[tier];
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  shape(RIBBON[tier], [-0.2, 0.1], [-0.04, 0.12], [-0.1, 0.48], [-0.16, 0.4], [-0.24, 0.46]); // two tails hanging from it
  shape(RIBBON[tier], [0.2, 0.1], [0.04, 0.12], [0.1, 0.48], [0.16, 0.4], [0.24, 0.46]);
  g.translate(0, -0.08);
  dot(0, 0, 0.38, 0.38, edge);
  dot(0, 0, 0.35, 0.35, metal);
  dot(0, 0, 0.3, 0.3, '#1d2422');
  g.save();
  GLYPH[id]();
  g.restore();
  g.restore();
}
