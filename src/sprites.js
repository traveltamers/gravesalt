// Every figure is drawn from code, in a box one unit wide centred on the origin.
import { GHOSTS } from './ghosts.js';

export const HUE = {
  shade: '#c9d3df', wisp: '#6fd0e8', gnawer: '#a9c65a', hound: '#e06a52',
  twin: '#e39bc0', watcher: '#e8c95a', sexton: '#b79ae0', king: '#f4f0e2',
};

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
  sexton(g, t) {
    g.lineWidth = 0.05; g.strokeStyle = '#8d7450'; g.beginPath(); g.moveTo(0.34, -0.38); g.lineTo(0.34, 0.28); g.stroke();
    const c = g.fillStyle; g.fillStyle = '#aab4b6'; g.beginPath(); g.moveTo(0.24, 0.24); g.lineTo(0.44, 0.24); g.lineTo(0.42, 0.42); g.lineTo(0.34, 0.48); g.lineTo(0.26, 0.42); g.fill();
    g.fillStyle = c; sheet(g, 0.34, 0.44, 0.08, t); g.fill();
    g.fillStyle = INK; dot(g, 0, -0.14, 0.2, 0.17);
    g.fillStyle = '#f2a541'; dot(g, -0.08, -0.14, 0.035); dot(g, 0.08, -0.14, 0.035);
  },
  king(g, t) {
    sheet(g, 0.38, 0.46, 0.1, t); g.fill();
    g.fillStyle = INK; dot(g, -0.13, -0.1, 0.075, 0.11); dot(g, 0.13, -0.1, 0.075, 0.11); dot(g, 0, 0.16, 0.1, 0.13);
    g.fillStyle = '#f2a541'; g.beginPath(); g.moveTo(-0.26, -0.34); g.lineTo(-0.3, -0.62); g.lineTo(-0.13, -0.48); g.lineTo(0, -0.68); g.lineTo(0.13, -0.48); g.lineTo(0.3, -0.62); g.lineTo(0.26, -0.34); g.fill();
  },
};

export function drawGhost(g, type, x, y, size, t, o = {}) {
  g.save();
  g.translate(x, y + (o.still ? 0 : Math.sin(t * 2.4 + (o.seed || 0)) * size * 0.035));
  const big = GHOSTS[type].boss ? 1.25 : 1;
  g.scale(size * big * (o.sx || 1), size * big * (o.sy || 1));
  g.globalAlpha *= o.alpha ?? 1;
  g.fillStyle = o.white ? '#fff' : HUE[type];
  DRAW[type](g, t + (o.seed || 0), o);
  g.restore();
}

export function drawKeeper(g, x, y, size, t, o = {}) {
  g.save();
  g.translate(x, y);
  g.scale(size * (o.flip ? -1 : 1), size);
  const bob = Math.abs(Math.sin((o.walk || 0) * Math.PI)) * 0.06;
  g.translate(0, -bob);
  g.fillStyle = '#0008'; dot(g, 0, 0.36 + bob, 0.24, 0.07);
  g.fillStyle = '#7a4a2b'; // coat
  g.beginPath(); g.moveTo(-0.22, 0.34); g.quadraticCurveTo(-0.2, -0.08, 0, -0.1); g.quadraticCurveTo(0.2, -0.08, 0.22, 0.34); g.fill();
  g.fillStyle = '#eec9a0'; dot(g, 0.02, -0.15, 0.12);
  g.fillStyle = '#2c2018'; g.beginPath(); g.ellipse(0, -0.22, 0.25, 0.055, 0, 0, 7); g.fill(); g.fillRect(-0.13, -0.42, 0.26, 0.21);
  g.fillStyle = '#b5432f'; g.fillRect(-0.13, -0.28, 0.26, 0.045);
  g.fillStyle = INK; dot(g, 0.07, -0.14, 0.018);
  g.fillStyle = '#ece5d3'; dot(g, -0.2, 0.15, 0.09, 0.11); // salt sack
  g.strokeStyle = '#2c2018'; g.lineWidth = 0.04; g.beginPath(); g.moveTo(0.14, 0.06); g.lineTo(0.3, 0.02); g.stroke();
  const f = 1 + Math.sin(t * 11) * 0.12;
  g.fillStyle = '#ece5d3'; g.fillRect(0.27, -0.06, 0.06, 0.12);
  g.fillStyle = '#f2a541'; dot(g, 0.3, -0.12, 0.04, 0.075 * f);
  g.fillStyle = '#fff1c9'; dot(g, 0.3, -0.1, 0.02, 0.04 * f);
  g.restore();
}

export function drawStone(g, x, y, size, kind) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.fillStyle = '#0006'; dot(g, 0.04, 0.37, 0.36, 0.09);
  g.fillStyle = '#56645f';
  g.beginPath();
  if (kind === 0) { g.moveTo(-0.28, 0.38); g.lineTo(-0.28, -0.12); g.arc(0, -0.12, 0.28, Math.PI, 0); g.lineTo(0.28, 0.38); }
  else if (kind === 1) { for (const [px, py] of [[-0.09, 0.38], [-0.09, 0], [-0.3, 0], [-0.3, -0.18], [-0.09, -0.18], [-0.09, -0.44], [0.09, -0.44], [0.09, -0.18], [0.3, -0.18], [0.3, 0], [0.09, 0], [0.09, 0.38]]) g.lineTo(px, py); }
  else { g.moveTo(-0.34, 0.38); g.lineTo(-0.3, -0.2); g.lineTo(-0.1, -0.34); g.lineTo(0.12, -0.26); g.lineTo(0.3, -0.36); g.lineTo(0.34, 0.38); }
  g.fill();
  g.strokeStyle = '#7d8d86'; g.lineWidth = 0.035; g.stroke();
  if (kind !== 1) { g.strokeStyle = '#37423f'; g.lineWidth = 0.04; for (const ly of [-0.04, 0.09, 0.2]) { g.beginPath(); g.moveTo(-0.15, ly); g.lineTo(0.15 - ly * 0.3, ly); g.stroke(); } }
  g.restore();
}
