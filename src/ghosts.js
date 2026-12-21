// Who haunts the yard. Hunters run the paths; dreads drift straight through the hedges.
import { W, H, NEXT, DX, DY, LEFT, RIGHT, xOf, yOf, cell } from './maze.js';
import { randInt } from './rng.js';

export const GHOSTS = {
  hound:   { name: 'Hound',   from: 1, speed: 1.0,  hp: 1, hint: 'Comes straight for you.' },
  shade:   { name: 'Shade',   from: 1, speed: 0.94, hp: 1, hint: 'Goes where you are about to be.' },
  gnawer:  { name: 'Gnawer',  from: 3, speed: 0.66, hp: 3, hint: 'Slow and thick. Takes three shots.' },
  twin:    { name: 'Twin',    from: 4, speed: 0.96, hp: 1, hint: 'Comes at you from the far side.' },
  watcher: { name: 'Watcher', from: 6, speed: 0.62, hp: 2, hint: 'Creeps, until it sees you.' },
  gleaner: { name: 'Gleaner', from: 11, speed: 0.8, hp: 2, harmless: true, hint: 'Runs off with your salt. Catch it.' },
  dread:   { name: 'Dread',   from: 1, hint: 'Drifts through hedges. Splits when shot.' },
  sexton:  { name: 'The Sexton', boss: 12, hint: 'Digs up the dead as fast as you put them down.' },
  banshee: { name: 'The Banshee', boss: 22, hint: 'She wails along her row and her column. Get out of line.' },
  king:    { name: 'The Hollow King', boss: 34, hint: 'Breathes out wisps. Keep moving.' },
};
export const HUNTERS = ['hound', 'shade', 'gnawer', 'twin', 'watcher', 'gleaner'];

// Dreads by size: 3 is the big one, 1 is a wisp.
export const DREAD = {
  3: { r: 1.15, speed: 1.25, points: 50, souls: 1 },
  2: { r: 0.74, speed: 1.9, points: 80, souls: 1 },
  1: { r: 0.42, speed: 2.7, points: 120, souls: 2 },
};

const CORNER = { hound: cell(15, 1), shade: cell(1, 1), gnawer: cell(1, 17), twin: cell(15, 17), watcher: cell(8, 9), gleaner: cell(1, 1) };

function aim(s, g) {
  const p = s.player, px = xOf(p.c), py = yOf(p.c);
  if (g.gild) { const gx = xOf(g.c), gy = yOf(g.c); return clampCell(gx + 3 * (gx - px), gy + 3 * (gy - py)); } // gilded: away from you
  if (g.type !== 'gleaner' && s.last >= 0 && (s.watch || 0) % 14 < 8 && steps(p.c, s.last) > 5) return s.last; // they know which grain you need, but cannot sit still for long
  if (s.scatter) return CORNER[g.type];
  if (g.type === 'shade') return clampCell(px + 4 * DX[p.dir], py + 4 * DY[p.dir]);
  if (g.type === 'twin') return clampCell(2 * px - 8, 2 * py - 9); // the far side of you from the middle
  if (g.type === 'gleaner') { const gx = xOf(g.c), gy = yOf(g.c); return clampCell(gx + 3 * (gx - px), gy + 3 * (gy - py)); } // away from you
  return p.c;
}
const clampCell = (x, y) => cell(Math.min(W - 1, Math.max(0, x)), Math.min(H - 1, Math.max(0, y)));

// Can it look down a straight path and see you?
export function sees(s, g) {
  for (let d = 0; d < 4; d++) {
    let c = g.c;
    for (let i = 0; i < 9; i++) {
      c = NEXT[c][d];
      if (c < 0 || s.wall[c]) break;
      if (c === s.player.c) return true;
    }
  }
  return false;
}

// Fog hides you as well as them: past this far they only wander.
const steps = (a, b) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b));
const hears = (s, g) => steps(g.c, s.player.c) <= 8;

// At each junction a hunter takes the way that looks nearest its aim, and never doubles back.
export function choose(s, g) {
  const back = (g.dir + 2) % 4;
  const ways = [0, 1, 2, 3].filter((d) => d !== back && NEXT[g.c][d] >= 0 && !s.wall[NEXT[g.c][d]]);
  if (!ways.length) return back;
  if (s.fear > 0 || s.gift?.hide > 0 || (((s.fog && !(s.dark >= 2) && s.omen?.id !== 'blind') || s.who === 'pale') && !hears(s, g))) return ways[randInt(s, ways.length)];
  const t = aim(s, g);
  let best = ways[0], near = Infinity;
  for (const d of ways) {
    const n = NEXT[g.c][d], gap = (xOf(n) - xOf(t)) ** 2 + (yOf(n) - yOf(t)) ** 2;
    if (gap < near) { near = gap; best = d; }
  }
  return best;
}

export const isGate = (c, d) => (d === LEFT && xOf(c) === 0) || (d === RIGHT && xOf(c) === W - 1);
