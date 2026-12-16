// What each spirit is and how it decides its next move. Every decision is made one turn
// ahead and shown to the player, so a ghost never does anything it did not announce.
import { NEXT, N, dist } from './grid.js';

export const GHOSTS = {
  shade:   { name: 'Shade',   hint: 'Drifts toward you every other turn.' },
  wisp:    { name: 'Wisp',    hint: 'Flies straight and turns back when blocked. Ignores you.' },
  gnawer:  { name: 'Gnawer',  hint: 'Eats your salt. Seal it before it opens your line.' },
  hound:   { name: 'Hound',   hint: 'Runs at you for three turns, then pants for two.' },
  twin:    { name: 'Twin',    hint: 'Seal both in one circle, or the other calls it back.' },
  watcher: { name: 'Watcher', hint: 'Waits. Cross its line of sight and it lunges three tiles.' },
  sexton:  { name: 'The Sexton', hint: 'Must be sealed three times. Digs up the dead.', boss: 3 },
  king:    { name: 'The Hollow King', hint: 'Must be sealed five times. His breath scatters salt.', boss: 5 },
};

const queue = new Int16Array(N), field = new Int16Array(N);

// Steps to `goal` from every cell, walking only where a ghost can walk. Stops once every ghost
// is reached: the neighbours a ghost might step to are nearer, so they are already filled in.
export function distanceField(s, goal) {
  const d = field.fill(-1); // reused: valid until the next call
  let head = 0, tail = 0, unmet = s.ghosts.length;
  d[goal] = 0;
  queue[tail++] = goal;
  while (head < tail) {
    const c = queue[head++];
    for (const g of s.ghosts) if (g.c === c) unmet--;
    if (!unmet) break;
    for (const n of NEXT[c]) {
      if (n < 0 || d[n] >= 0 || s.stone[n] || s.saltAt[n]) continue;
      d[n] = d[c] + 1;
      queue[tail++] = n;
    }
  }
  return d;
}

function chase(s, g, field) {
  let best = -1, bestScore = Infinity;
  for (let i = 0; i < 4; i++) {
    const dir = (g.dir + i) % 4, n = NEXT[g.c][dir];
    if (n < 0 || s.stone[n] || s.saltAt[n]) continue;
    // Cut off by salt? Press toward the keeper anyway, as the crow flies.
    const score = field[n] >= 0 ? field[n] : 100 + dist(n, s.pc);
    if (score < bestScore) { bestScore = score; best = dir; }
  }
  if (best < 0) return [];
  const here = field[g.c] >= 0 ? field[g.c] : 100 + dist(g.c, s.pc);
  if (bestScore >= here) return [];
  g.dir = best;
  return [NEXT[g.c][best]];
}

function drift(s, g) {
  for (const turn of [0, 2, 1, 3]) {
    const dir = (g.dir + turn) % 4, n = NEXT[g.c][dir];
    if (n < 0 || s.stone[n] || s.saltAt[n]) continue;
    g.dir = dir;
    return [n];
  }
  return [];
}

function gnaw(s, g, field) {
  if (!s.salt.length) return chase(s, g, field);
  let target = -1, near = Infinity;
  for (const c of s.salt) if (dist(c, g.c) < near) { near = dist(c, g.c); target = c; }
  let best = -1, bestDist = near;
  for (let dir = 0; dir < 4; dir++) {
    const n = NEXT[g.c][dir];
    if (n >= 0 && !s.stone[n] && dist(n, target) < bestDist) { bestDist = dist(n, target); best = dir; }
  }
  if (best < 0) return drift(s, g);
  g.dir = best;
  return [NEXT[g.c][best]];
}

function lunge(s, g) {
  for (let dir = 0; dir < 4; dir++) {
    let c = g.c, seen = false;
    for (let i = 0; i < 12 && !seen; i++) {
      c = NEXT[c][dir];
      if (c < 0 || s.stone[c]) break;
      seen = c === s.pc;
    }
    if (!seen) continue;
    g.dir = dir;
    const path = [];
    for (let p = NEXT[g.c][dir], i = 0; i < 3 && p >= 0 && !s.stone[p]; i++, p = NEXT[p][dir]) path.push(p);
    return path;
  }
  return [];
}

export function decide(s, g, field) {
  if (g.stun > 0) return [];
  switch (g.type) {
    case 'wisp': return drift(s, g);
    case 'gnawer': return g.clock % 3 === 2 ? [] : gnaw(s, g, field);
    case 'hound': return g.clock % 5 < 3 ? chase(s, g, field) : [];
    case 'watcher': return g.clock % 2 ? lunge(s, g) : [];
    case 'king': return g.clock % 3 ? chase(s, g, field) : [];
    default: return g.clock % 2 ? chase(s, g, field) : [];
  }
}
