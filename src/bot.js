// Players for measuring balance, and for the title screen. They see only what a person sees: the board, the announced
// moves and the graves already glowing. forecast() hides future spawns from them.
import { step, forecast, canMove, takeCharm, saltMax } from './engine.js';
import { NEXT, dist } from './grid.js';
import { rand } from './rng.js';

export const SKILL = {
  novice: { depth: 5, width: 10, blunder: 0.12, greed: 0.2, commit: 1 },
  decent: { depth: 8, width: 26, blunder: 0.03, greed: 0.6, commit: 2 },
  demo: { depth: 7, width: 12, blunder: 0, greed: 1, commit: 1 },
  expert: { depth: 11, width: 36, blunder: 0, greed: 1, commit: 3 },
};
const LIKES = ['pouch', 'brine', 'echo', 'iron', 'wax', 'veil', 'tallow', 'rock', 'wound', 'bell', 'fence', 'seal', 'tithe', 'rosary', 'lone', 'still'];

function value(s, base, k) {
  if (s.phase === 'dead') return -1e6;
  let v = (s.hp - base.hp) * 60 + (s.banished - base.banished) * 25 + (base.quota - s.quota) * 15;
  v += k.greed * 12 * Math.sqrt(Math.max(0, s.score - base.score) / s.night);
  if (s.phase !== 'play') return v + 40;
  let near = 99;
  for (const g of s.ghosts) {
    let walls = 0;
    for (const n of NEXT[g.c]) if (n < 0 || s.stone[n] || s.saltAt[n]) walls++;
    v += walls * 2.2;
    near = Math.min(near, dist(g.c, s.pc));
  }
  if (s.ghosts.length) v -= near * 1.2;
  return v + Math.min(s.salt.length, saltMax(s)) * 0.15;
}

// Two 26-bit hashes side by side: the same board reached by different routes is searched once.
function fingerprint(s) {
  let a = s.pc + 1, b = s.ghosts.length + 7;
  const mix = (n) => { a = (Math.imul(a, 31) + n + 1) | 0; b = Math.imul(b ^ (n + 1), 16777619); };
  for (const c of s.salt) mix(c);
  mix(200);
  for (const g of s.ghosts) mix(g.c);
  return (a & 0x3ffffff) * 0x4000000 + (b & 0x3ffffff);
}

export function plan(s, k) {
  let beam = [{ s: forecast(s), moves: [], v: 0 }], best = null;
  for (let d = 0; d < k.depth; d++) {
    const next = new Map();
    for (const node of beam) {
      if (node.s.phase !== 'play') continue;
      for (let a = 0; a < 5; a++) {
        if (!canMove(node.s, a)) continue;
        const t = forecast(node.s);
        step(t, a);
        const v = value(t, s, k) - d * 0.8;
        const entry = { s: t, moves: [...node.moves, a], v };
        if (!best || v > best.v) best = entry;
        const key = fingerprint(t);
        if (!next.has(key) || next.get(key).v < v) next.set(key, entry);
      }
    }
    beam = [...next.values()].sort((a, b) => b.v - a.v).slice(0, k.width);
    if (!beam.length) break;
  }
  return best;
}

// One decision: a short list of moves to make before looking again.
export function think(s, k, dice) {
  if (rand(dice) < k.blunder) return [Math.floor(rand(dice) * 4)];
  const best = plan(s, k);
  return best ? best.moves.slice(0, k.commit) : [4];
}

export function chooseCharm(s, k, dice) {
  if (k.blunder > 0.1) return s.offer[Math.floor(rand(dice) * s.offer.length)];
  return s.offer.slice().sort((a, b) => LIKES.indexOf(a) - LIKES.indexOf(b))[0];
}

export function playOut(s, k, { maxTurns = 1500, onEvents } = {}) {
  const dice = { rng: s.seed ^ 0x5bd1e995 };
  while (s.turn < maxTurns) {
    if (s.phase === 'charm') { takeCharm(s, chooseCharm(s, k, dice)); continue; }
    if (s.phase !== 'play') break;
    const moves = think(s, k, dice);
    for (const a of moves) {
      const ev = step(s, canMove(s, a) ? a : 4);
      onEvents?.(ev, s);
      if (s.phase !== 'play' || ev.some((e) => e.type === 'hurt' || e.type === 'rise')) break;
    }
  }
  return s;
}
