import { newRun, step } from '../src/engine.js';
import { cell } from '../src/grid.js';

// An empty yard with nothing due to rise, for laying out exact situations.
export function yard(ghosts = [], charms = {}) {
  const s = newRun(1);
  s.stone.fill(0);
  s.graves = [];
  s.cooldown = 1e9;
  s.charms = charms;
  s.quota = 99;
  s.pc = cell(4, 4);
  s.ghosts = ghosts.map(([type, x, y, extra], i) => (
    { id: 100 + i, type, c: cell(x, y), dir: 0, clock: 0, stun: 99, hp: 1, link: 0, path: [], ...extra }));
  return s;
}
export const walk = (s, dirs) => dirs.flatMap((d) => step(s, d));
export const has = (ev, type) => ev.find((e) => e.type === type);
