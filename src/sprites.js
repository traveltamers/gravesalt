// Every figure is drawn from code, in a box one unit wide centred on the origin.
import { KEEPERS } from './keepers.js';
import { hatShape, look } from './hats.js';

export const HUE = {
  shade: '#c9d3df', wisp: '#6fd0e8', gnawer: '#a9c65a', hound: '#e06a52',
  twin: '#e39bc0', watcher: '#e8c95a', gleaner: '#d9b77a', sexton: '#b79ae0', banshee: '#cfe3ea', king: '#f4f0e2', dread: '#7fc4d8',
};

const LIT = '#ffd07a';

function sheet(g, w, h, wave, t) {
  g.beginPath();
  g.moveTo(-w, h);
  g.bezierCurveTo(-w * 1.05, -h * 0.5, -w * 0.75, -h, 0, -h);
  g.bezierCurveTo(w * 0.75, -h, w * 1.05, -h * 0.5, w, h);
  const folds = 4;
  for (let i = 1; i <= folds; i++) {
    const x = w - (2 * w * i) / folds, mid = w - (2 * w * (i - 0.5)) / folds;
    g.quadraticCurveTo(mid, h - wave * (1.6 + Math.sin(t * 5 + i * 1.7)), x, h + (i < folds ? Math.sin(t * 5 + i) * 0.02 : 0));
  }
  g.closePath();
}
const dot = (g, x, y, r, ry = r) => { g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill(); };
const INK = '#10181b';

const DRAW = {
  shade(g, t) {
    sheet(g, 0.27, 0.34, 0.07, t); g.fill();
    g.fillStyle = INK; dot(g, -0.1, -0.1, 0.045, 0.07); dot(g, 0.1, -0.1, 0.045, 0.07); dot(g, 0, 0.07, 0.04, 0.06);
  },
  wisp(g, t) {
    const f = Math.sin(t * 9) * 0.04;
    g.beginPath(); g.moveTo(f, -0.4);
    g.bezierCurveTo(0.12, -0.15, 0.3, 0, 0.2, 0.2); g.bezierCurveTo(0.12, 0.36, -0.12, 0.36, -0.2, 0.2);
    g.bezierCurveTo(-0.3, 0, -0.02, -0.1, f, -0.4); g.fill();
    g.fillStyle = '#eafcff'; dot(g, 0, 0.13, 0.1, 0.12);
    g.fillStyle = INK; dot(g, -0.045, 0.1, 0.022, 0.035); dot(g, 0.045, 0.1, 0.022, 0.035);
  },
  gnawer(g, t) {
    const chew = 0.05 + Math.abs(Math.sin(t * 7)) * 0.07;
    dot(g, 0, 0, 0.33, 0.27);
    dot(g, -0.23, -0.22, 0.09); dot(g, 0.23, -0.22, 0.09);
    g.fillStyle = INK; dot(g, -0.12, -0.08, 0.035); dot(g, 0.12, -0.08, 0.035);
    g.beginPath(); g.ellipse(0, 0.09, 0.19, chew, 0, 0, 7); g.fill();
    g.fillStyle = '#f4f0e2';
    for (const x of [-0.1, 0, 0.1]) { g.beginPath(); g.moveTo(x - 0.045, 0.09 - chew); g.lineTo(x + 0.045, 0.09 - chew); g.lineTo(x, 0.09); g.fill(); }
  },
  hound(g, t, o) {
    if (o.flip) g.scale(-1, 1);
    const run = o.tired ? 0 : Math.sin(t * 14) * 0.07;
    dot(g, -0.04, 0.02, 0.27, 0.13);
    g.beginPath(); g.moveTo(0.1, -0.02); g.lineTo(0.16, -0.32); g.lineTo(0.24, -0.2); g.lineTo(0.42, -0.1); g.lineTo(0.38, 0.0); g.lineTo(0.2, 0.06); g.fill();
    g.lineWidth = 0.065; g.lineCap = 'round'; g.strokeStyle = g.fillStyle;
    for (const [x, k] of [[-0.24, 1], [-0.15, -1], [0.08, 1], [0.16, -1]]) { g.beginPath(); g.moveTo(x, 0.08); g.lineTo(x + run * k, 0.31); g.stroke(); }
    g.beginPath(); g.moveTo(-0.28, 0); g.quadraticCurveTo(-0.42, -0.05, -0.4, o.tired ? 0.12 : -0.2); g.stroke();
    g.fillStyle = INK; dot(g, 0.24, -0.12, 0.028);
  },
  twin(g, t) {
    sheet(g, 0.2, 0.34, 0.05, t); g.fill();
    g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = 0.035; g.lineCap = 'round';
    for (const x of [-0.08, 0.08]) { g.beginPath(); g.arc(x, -0.12, 0.045, 0.2, 2.9); g.stroke(); }
    g.beginPath(); g.arc(0, 0.06, 0.04, 3.4, 6); g.stroke();
  },
  watcher(g, t, o) {
    sheet(g, 0.17, 0.42, 0.05, t * 0.4); g.fill();
    g.fillStyle = INK; dot(g, 0, -0.14, 0.12, o.awake ? 0.1 : 0.03);
    g.fillStyle = o.awake ? '#fff' : HUE.watcher; if (o.awake) dot(g, 0.02, -0.14, 0.045);
  },
  gleaner(g, t, o) {
    if (o.flip) g.scale(-1, 1);
    const sack = 0.15 + Math.min(0.14, (o.ate || 0) * 0.008), bob = Math.sin(t * 12) * 0.02;
    const c = g.fillStyle;
    g.fillStyle = '#8a6a3e'; dot(g, -0.26, 0.02 + bob, sack, sack * 1.1); // the sack of stolen salt, on its back
    g.fillStyle = '#efe6d0'; dot(g, -0.26, 0.02 + bob - sack * 0.8, 0.06, 0.035);
    g.fillStyle = c; sheet(g, 0.26, 0.38, 0.06, t * 1.4); g.fill();
    g.fillStyle = INK; dot(g, 0.07, -0.14, 0.04, 0.055); dot(g, 0.18, -0.14, 0.035, 0.05);
    g.beginPath(); g.ellipse(0.13, 0.04, 0.06, 0.035, 0, 0, 7); g.fill();
    const glint = Math.max(0, Math.sin(t * 4)); // stolen salt winks out of the sack, so the thief is seen
    if (glint > 0.2) {
      const k = 0.06 + glint * 0.07, x = -0.26, y = bob - sack * 1.25;
      g.fillStyle = '#fff3cf';
      g.beginPath(); g.moveTo(x, y - k); g.lineTo(x + k * 0.3, y); g.lineTo(x, y + k); g.lineTo(x - k * 0.3, y); g.fill();
      g.beginPath(); g.moveTo(x - k, y); g.lineTo(x, y + k * 0.3); g.lineTo(x + k, y); g.lineTo(x, y - k * 0.3); g.fill();
    }
  },
  sexton(g, t) {
    g.lineWidth = 0.05; g.strokeStyle = '#8d7450'; g.beginPath(); g.moveTo(0.34, -0.38); g.lineTo(0.34, 0.28); g.stroke();
    const c = g.fillStyle; g.fillStyle = '#aab4b6'; g.beginPath(); g.moveTo(0.24, 0.24); g.lineTo(0.44, 0.24); g.lineTo(0.42, 0.42); g.lineTo(0.34, 0.48); g.lineTo(0.26, 0.42); g.fill();
    g.fillStyle = c; sheet(g, 0.34, 0.44, 0.08, t); g.fill();
    g.fillStyle = INK; dot(g, 0, -0.14, 0.2, 0.17);
    g.fillStyle = '#f2a541'; dot(g, -0.08, -0.14, 0.035); dot(g, 0.08, -0.14, 0.035);
  },
  banshee(g, t, o) {
    const c = g.fillStyle;
    g.strokeStyle = '#8fa9b4'; g.lineWidth = 0.05; g.lineCap = 'round'; // hair, streaming
    for (let i = 0; i < 5; i++) { const y = -0.32 + i * 0.07; g.beginPath(); g.moveTo(-0.12, y); g.quadraticCurveTo(-0.42, y + 0.1 + Math.sin(t * 6 + i) * 0.05, -0.6, y + 0.25 + Math.sin(t * 5 + i) * 0.08); g.stroke(); }
    g.fillStyle = c; sheet(g, 0.32, 0.5, 0.1, t); g.fill();
    g.fillStyle = INK; dot(g, -0.1, -0.14, 0.06, 0.08); dot(g, 0.1, -0.14, 0.06, 0.08);
    dot(g, 0, 0.08, 0.08, o.cry ? 0.17 : 0.1); // the mouth, open wider when she wails
  },
  king(g, t) {
    sheet(g, 0.38, 0.46, 0.1, t); g.fill();
    g.fillStyle = INK; dot(g, -0.13, -0.1, 0.075, 0.11); dot(g, 0.13, -0.1, 0.075, 0.11); dot(g, 0, 0.16, 0.1, 0.13);
    g.fillStyle = '#f2a541'; g.beginPath(); g.moveTo(-0.26, -0.34); g.lineTo(-0.3, -0.62); g.lineTo(-0.13, -0.48); g.lineTo(0, -0.68); g.lineTo(0.13, -0.48); g.lineTo(0.3, -0.62); g.lineTo(0.26, -0.34); g.fill();
  },
};

export function drawGhost(g, type, x, y, size, t, o = {}) {
  g.save();
  g.translate(x + (o.lit ? Math.sin(t * 30 + o.seed) * size * 0.02 : 0), y + (o.still ? 0 : Math.sin(t * 4 + (o.seed || 0)) * size * 0.03));
  g.scale(size, size);
  if (o.lit) { // candlelight shines through the harmless dead
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 0.62);
    glow.addColorStop(0, 'rgba(242,165,65,.7)');
    glow.addColorStop(1, 'rgba(242,165,65,0)');
    g.fillStyle = glow;
    g.fillRect(-0.62, -0.62, 1.24, 1.24);
    g.globalAlpha = 0.88;
  }
  if (o.gold) { // gilded: it shines, and glints
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 0.8);
    glow.addColorStop(0, 'rgba(255,214,90,.75)');
    glow.addColorStop(1, 'rgba(255,214,90,0)');
    g.fillStyle = glow;
    g.fillRect(-0.8, -0.8, 1.6, 1.6);
  }
  g.fillStyle = o.white ? '#ffffff' : o.gold ? '#f6c945' : o.frost ? '#bfe6f5' : o.lit ? LIT : HUE[type];
  DRAW[type](g, t + (o.seed || 0), o);
  if (o.gold) { // a star of light runs over it
    const a = (t * 2.3 + (o.seed || 0)) % 2.4;
    if (a < 1) { g.fillStyle = '#fffbe8'; g.globalAlpha = Math.sin(a * Math.PI); g.save(); g.translate(-0.18 + a * 0.36, -0.2); g.rotate(0.785); g.fillRect(-0.03, -0.14, 0.06, 0.28); g.fillRect(-0.14, -0.03, 0.28, 0.06); g.restore(); g.globalAlpha = 1; }
  }
  g.restore();
}

// A dread is a lump of grave mist, slowly turning, with too many faces in it.
export function drawDread(g, d, x, y, u, t, lit) {
  const r = d.r * u * 1.12, turn = t * (0.5 + 0.25 * (4 - d.size)) * (d.id % 2 ? 1 : -1), lumps = 7 + d.size * 2;
  g.save();
  g.translate(x, y);
  const body = g.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  const [inner, outer] = lit ? ['rgba(255,208,122,.62)', 'rgba(190,104,34,.4)'] : ['rgba(30,62,76,.95)', 'rgba(127,196,216,.72)'];
  body.addColorStop(0, inner);
  body.addColorStop(0.72, inner);
  body.addColorStop(1, outer);
  g.fillStyle = d.flash > 0 ? '#ffffff' : body;
  g.strokeStyle = lit ? LIT : '#c9eef7';
  g.lineWidth = u * 0.05;
  g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i <= lumps * 4; i++) {
    const a = (i / (lumps * 4)) * 6.2832, wob = 1 + 0.085 * Math.sin(a * lumps + d.id) + 0.05 * Math.sin(a * 3 + t * 2 + d.id);
    g.lineTo(Math.cos(a + turn) * r * wob * 0.94, Math.sin(a + turn) * r * wob * 0.94);
  }
  g.closePath();
  g.fill();
  g.stroke();
  const faces = d.size === 3 ? [[0, -0.06, 0.5], [-0.5, 0.34, 0.3], [0.5, 0.3, 0.27], [0.36, -0.52, 0.22]] : d.size === 2 ? [[0, 0, 0.6], [0.48, 0.34, 0.28]] : [[0, 0, 0.8]];
  for (const [fx, fy, k] of faces) face(g, fx * r, fy * r, k * r, lit);
  g.restore();
}

function face(g, x, y, k, lit) {
  g.fillStyle = '#0a1216';
  if (lit) { // wide eyed
    for (const side of [-1, 1]) dot(g, x + side * k * 0.34, y - k * 0.14, k * 0.24);
    g.fillStyle = LIT;
    for (const side of [-1, 1]) dot(g, x + side * k * 0.34, y - k * 0.2, k * 0.08);
    return;
  }
  dot(g, x - k * 0.34, y - k * 0.14, k * 0.17, k * 0.28);
  dot(g, x + k * 0.34, y - k * 0.14, k * 0.17, k * 0.28);
  dot(g, x, y + k * 0.5, k * 0.2, k * 0.27);
}

// Your hat, on somebody else's head.
export function drawHat(g, who, x, y, size) {
  const { felt, band } = KEEPERS[who] || KEEPERS.keeper;
  g.save();
  g.translate(x, y);
  g.rotate(-0.14);
  g.scale(size * 1.2, size * 1.2);
  hatShape(g, look.hat, felt, band);
  g.restore();
}

export function drawKeeper(g, x, y, size, t, o = {}) {
  const { coat: COAT, hat: HAT, band: BAND, skin: SKIN } = KEEPERS[o.who] || KEEPERS.keeper;
  const left = o.dir === 3, up = o.dir === 0, down = o.dir === 2, step = Math.sin((o.walk || 0) * 2);
  g.save();
  g.translate(x, y);
  g.scale(left ? -size : size, size);
  g.fillStyle = '#0007'; dot(g, 0, 0.36, 0.24, 0.07);
  g.translate(0, -Math.abs(step) * 0.045);
  g.strokeStyle = HAT; g.lineWidth = 0.09; g.lineCap = 'round'; // boots
  for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 0.08, 0.2); g.lineTo(k * 0.08 + step * k * 0.07, 0.34); g.stroke(); }
  if (up) gun(g, 0.12, -0.08, -Math.PI / 2, o.empty);
  g.fillStyle = COAT;
  g.beginPath(); g.moveTo(-0.21, 0.27); g.quadraticCurveTo(-0.2, -0.1, 0, -0.12); g.quadraticCurveTo(0.2, -0.1, 0.21, 0.27); g.fill();
  g.fillStyle = '#ece5d3'; dot(g, up ? 0 : -0.19, 0.12, 0.1, 0.12); // the sack of salt
  g.fillStyle = up ? '#4a3626' : SKIN; dot(g, down || up ? 0 : 0.03, -0.16, 0.12, 0.12);
  g.fillStyle = INK;
  if (down) { dot(g, -0.045, -0.14, 0.018); dot(g, 0.045, -0.14, 0.018); } else if (!up) dot(g, 0.085, -0.15, 0.018);
  g.save(); g.translate(0, -0.23); hatShape(g, o.hat || look.hat, HAT, BAND); g.restore();
  if (down) gun(g, 0.1, 0.06, Math.PI / 2, o.empty);
  else if (!up && !o.out) gun(g, 0.06, 0.07, 0, o.empty);
  g.restore();
}

function gun(g, x, y, turn, empty) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.fillStyle = '#5a3a22'; g.fillRect(-0.12, -0.035, 0.2, 0.08);
  g.fillStyle = empty ? '#5d6668' : '#c8d0d1';
  g.beginPath(); g.moveTo(0.05, -0.035); g.lineTo(0.3, -0.045); g.lineTo(0.4, -0.1); g.lineTo(0.4, 0.1); g.lineTo(0.3, 0.045); g.lineTo(0.05, 0.035); g.fill();
  g.restore();
}
