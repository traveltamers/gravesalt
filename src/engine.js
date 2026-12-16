// The rules of GRAVESALT. No drawing, no clock, no DOM: step(state, action) -> events.
import { NEXT, FENCE, N, W, H, WAIT, cell, dist, around, RING } from './grid.js';
import { rand, randInt, pick, weighted, shuffle } from './rng.js';
import { GHOSTS, decide, distanceField } from './ghosts.js';
import { CHARMS, count } from './charms.js';

export const LAST_NIGHT = 10;
export const VIGIL = 12;
const RISE_TURNS = 4;
const LURE_TURNS = 22;

// When each spirit first walks, and how common it is from then on.
const ROSTER = [['shade', 1, 10], ['wisp', 2, 6], ['gnawer', 3, 4], ['hound', 4, 5], ['twin', 6, 3], ['watcher', 7, 4]];

export const saltMax = (s) => 14 + 4 * count(s, 'pouch');
export const vigilMax = (s) => VIGIL + 6 * count(s, 'rosary');
export const quotaFor = (night) => 3 + night;
export const bossFor = (night) => (night % 10 === 5 ? 'sexton' : night % 10 === 0 ? 'king' : null);

export function newRun(seed, deck = Object.keys(CHARMS)) {
  const s = {
    seed, rng: seed | 0, night: 0, turn: 0, nightTurn: 0, phase: 'play',
    pc: cell(5, 5), hp: 3, hpMax: 3, score: 0, chain: 0, vigil: 0,
    circles: 0, banished: 0, best: 0, quota: 0, veil: 0,
    stone: new Uint8Array(N), saltAt: new Uint8Array(N), salt: [],
    ghosts: [], graves: [], unsure: true, cooldown: 0, nextId: 1, charms: {}, deck, offer: [], killer: null,
    lure: null, lureWait: 0, hurtTonight: false,
  };
  startNight(s);
  return s;
}

// A copy for planning ahead. It spawns nothing new, so a planner cannot peek at the dice.
export function forecast(s) {
  return {
    ...s, forecast: true, stone: s.stone, saltAt: s.saltAt.slice(), salt: s.salt.slice(),
    lure: s.lure && { ...s.lure },
    ghosts: s.ghosts.map((g) => ({ ...g, path: g.path.slice() })), graves: s.graves.map((g) => ({ ...g })),
  };
}

function startNight(s) {
  s.night++;
  s.nightTurn = 0;
  s.quota = bossFor(s.night) ? GHOSTS[bossFor(s.night)].boss : quotaFor(s.night);
  s.phase = 'play';
  s.vigil = 0;
  s.chain = 0;
  s.veil = count(s, 'veil');
  s.salt = [];
  s.saltAt.fill(0);
  s.stone = new Uint8Array(N);
  s.ghosts = [];
  s.graves = [];
  s.cooldown = 1;
  s.lure = null;
  s.lureWait = 8;
  s.hurtTonight = false;
  s.pc = cell(5, 5);
  placeStones(s, 5 + randInt(s, 4));
  const boss = bossFor(s.night);
  if (boss) addGhost(s, boss, cell(5, 1));
  for (let i = 0; i < 2; i++) bury(s, 1 + i);
  think(s);
}

function placeStones(s, n) {
  for (let tries = 0; n > 0 && tries < 300; tries++) {
    const c = cell(1 + randInt(s, W - 2), 1 + randInt(s, H - 2));
    if (dist(c, s.pc) < 3 || c === cell(5, 1) || around(c).some((a) => s.stone[a])) continue;
    s.stone[c] = 1;
    n--;
  }
}

function addGhost(s, type, c, link = 0) {
  const g = { id: s.nextId++, type, c, dir: randInt(s, 4), clock: 0, stun: 0, hp: GHOSTS[type].boss || 1, link, path: [] };
  s.ghosts.push(g);
  s.unsure = true; // it may have risen inside a ring that is already shut
  return g;
}

// ---------------------------------------------------------------- the dead rise

function bury(s, delay = RISE_TURNS) {
  const roster = ROSTER.filter(([, from]) => s.night >= from)
    .map(([type, from, w]) => [type, s.night === from ? w * 2 : w]);
  const type = weighted(s, roster);
  for (let n = type === 'twin' ? 2 : 1, link = type === 'twin' ? s.nextId++ : 0; n > 0; n--) {
    const c = freeCell(s);
    if (c >= 0) s.graves.push({ c, type, t: delay, link });
  }
}

function freeCell(s) {
  for (let tries = 0; tries < 60; tries++) {
    const c = randInt(s, N);
    if (dist(c, s.pc) >= 4 && isFree(s, c) && !s.graves.some((g) => g.c === c)) return c;
  }
  return -1;
}

const isFree = (s, c) => !s.stone[c] && !s.saltAt[c] && c !== s.pc && !s.ghosts.some((g) => g.c === c);

export function crowd(s) {
  return Math.min(2 + Math.ceil(s.night * 0.7), 9) + Math.floor(s.nightTurn / 25);
}

function stir(s, ev) {
  for (const grave of s.graves.slice()) {
    if (--grave.t > 0) continue;
    if (s.saltAt[grave.c] && count(s, 'seal')) {
      s.graves.splice(s.graves.indexOf(grave), 1);
      ev.push({ type: 'sealed', c: grave.c, ghost: grave.type });
      credit(s, 1, 10 * s.night, ev);
      continue;
    }
    if (!isFree(s, grave.c)) { grave.t = 1; continue; } // salted or stood upon: it waits
    s.graves.splice(s.graves.indexOf(grave), 1);
    const g = addGhost(s, grave.type, grave.c, grave.link);
    ev.push({ type: 'rise', c: grave.c, id: g.id, ghost: g.type });
  }
  if (s.forecast) return;
  if (--s.cooldown <= 0 && s.ghosts.length + s.graves.length < crowd(s)) {
    bury(s);
    s.cooldown = Math.max(1, 4 - Math.floor(s.night / 3));
  }
}

// A corpse candle: a light with nobody under it. Sealed along with a ghost, it doubles the circle.
function flicker(s, ev) {
  if (s.lure) {
    if (s.lure.c === s.pc || --s.lure.t <= 0) { ev.push({ type: 'snuff', c: s.lure.c }); s.lure = null; s.lureWait = 10; }
    return;
  }
  if (s.forecast || s.night < 2 || --s.lureWait > 0) return;
  const inner = Array.from({ length: N }, (_, c) => c).filter((c) => !NEXT[c].includes(-1) && isFree(s, c) && dist(c, s.pc) >= 2);
  if (!inner.length) return;
  s.lure = { c: pick(s, inner), t: LURE_TURNS };
  ev.push({ type: 'lure', c: s.lure.c });
}

function think(s) {
  const field = distanceField(s, s.pc);
  for (const g of s.ghosts) g.path = decide(s, g, field);
}

// ---------------------------------------------------------------- salt and circles

function pour(s, c) {
  if (s.stone[c]) return;
  if (s.saltAt[c]) s.salt.splice(s.salt.indexOf(c), 1);
  s.saltAt[c] = 1;
  s.salt.push(c);
}

function blowAway(s, n, ev) {
  while (n-- > 0 && s.salt.length) {
    const c = s.salt.shift();
    s.saltAt[c] = 0;
    ev.push({ type: 'fade', c });
  }
}

// Cells no ghost could walk out of: not reachable from the fence past salt, stones and keeper.
export function enclosed(s) {
  const open = new Uint8Array(N), stack = [];
  const blocked = (c) => s.stone[c] || s.saltAt[c] || c === s.pc;
  const fence = count(s, 'fence');
  const seeds = fence ? biggestOpenRegion(s, blocked) : FENCE;
  for (const c of seeds) if (!blocked(c) && !open[c]) { open[c] = 1; stack.push(c); }
  while (stack.length) {
    for (const n of NEXT[stack.pop()]) if (n >= 0 && !open[n] && !blocked(n)) { open[n] = 1; stack.push(n); }
  }
  const inside = [];
  for (let c = 0; c < N; c++) if (!open[c] && !blocked(c)) inside.push(c);
  return inside;
}

// With a blessed fence the "outside" is simply the largest region of the yard.
function biggestOpenRegion(s, blocked) {
  const seen = new Uint8Array(N);
  let best = [];
  for (let c = 0; c < N; c++) {
    if (seen[c] || blocked(c)) continue;
    const region = [c];
    seen[c] = 1;
    for (let i = 0; i < region.length; i++) {
      for (const n of NEXT[region[i]]) if (n >= 0 && !seen[n] && !blocked(n)) { seen[n] = 1; region.push(n); }
    }
    if (region.length > best.length) best = region;
  }
  return best;
}

export function circleScore(s, n) {
  let points = 5 * n * (n + 1);
  if (n >= 3) points *= 1 + 0.5 * count(s, 'tithe');
  if (n === 1 && count(s, 'lone')) points *= 3;
  return Math.round(points * s.chain * s.night);
}

function credit(s, n, points, ev) {
  s.score += points;
  s.banished += n;
  if (!bossFor(s.night)) s.quota -= n;
}

// Stepping onto `c` can only shut a region if it joins two separate runs of wall around it.
function couldClose(s, c) {
  let runs = 0, before = wall(s, RING[c][7]);
  for (const n of RING[c]) {
    const here = wall(s, n);
    if (here && !before) runs++;
    before = here;
  }
  return runs >= 2 || count(s, 'fence') > 0;
}
const wall = (s, n) => n >= 0 && (s.stone[n] || s.saltAt[n]) === 1;

function closeCircle(s, ev) {
  if (s.forecast && !s.unsure && !couldClose(s, s.pc)) return; // planners ask thousands of times a move
  s.unsure = false;
  const inside = enclosed(s);
  if (!inside.length) return;
  const caught = s.ghosts.filter((g) => inside.includes(g.c));
  if (!caught.length) return;
  if (count(s, 'brine')) {
    const ring = new Set(s.salt.filter((c) => NEXT[c].some((n) => inside.includes(n))));
    for (const g of s.ghosts) {
      if (!caught.includes(g) && NEXT[g.c].some((n) => ring.has(n))) caught.push(g);
    }
  }
  s.chain = s.vigil > 0 ? s.chain + 1 : 1;
  s.vigil = vigilMax(s) + 1;
  s.circles++;
  s.best = Math.max(s.best, caught.length);
  const lure = Boolean(s.lure) && inside.includes(s.lure.c);
  const points = circleScore(s, caught.length) * (lure ? 2 : 1);
  if (lure) { s.lure = null; s.lureWait = 10; }
  ev.push({ type: 'circle', inside, ring: s.salt.slice(), n: caught.length, points, chain: s.chain, lure });
  for (const g of caught) banish(s, g, caught, ev);
  credit(s, caught.length, points, ev);
  if (caught.length >= (count(s, 'tallow') ? 3 : 4) && s.hp < s.hpMax) {
    s.hp++;
    ev.push({ type: 'heal', c: s.pc });
  }
  if (!count(s, 'echo')) { s.salt = []; s.saltAt.fill(0); }
  if (count(s, 'iron')) stunAll(s, 2 * count(s, 'iron'));
  if (count(s, 'bell') && s.circles % 4 === 0) { stunAll(s, 4); ev.push({ type: 'bell' }); }
}

const stunAll = (s, n) => { for (const g of s.ghosts) g.stun = Math.max(g.stun, n); };

function banish(s, g, caught, ev) {
  if (GHOSTS[g.type].boss) {
    g.hp--;
    s.quota = g.hp;
    ev.push({ type: 'bossHit', c: g.c, hp: g.hp, id: g.id });
    if (g.hp > 0) {
      const c = freeCell(s);
      if (c >= 0) g.c = c;
      g.stun = 2;
      s.unsure = true;
      return;
    }
  }
  s.ghosts.splice(s.ghosts.indexOf(g), 1);
  ev.push({ type: 'banish', c: g.c, id: g.id, ghost: g.type });
  const twinLeft = g.link && s.ghosts.some((o) => o.link === g.link && !caught.includes(o));
  if (twinLeft) s.graves.push({ c: g.c, type: 'twin', t: RISE_TURNS + 4, link: g.link });
}

// ---------------------------------------------------------------- ghosts act

function haunt(s, ev) {
  for (const g of s.ghosts.slice()) {
    if (s.phase !== 'play') return;
    const from = g.c, tx = [];
    for (const c of g.path) {
      if (s.saltAt[c] && g.type !== 'gnawer') {
        if (count(s, 'rock')) g.stun = 4;
        ev.push({ type: 'bump', id: g.id, c });
        break;
      }
      if (s.stone[c] || s.ghosts.some((o) => o !== g && o.c === c)) break;
      if (c === s.pc) { touch(s, g, ev); break; }
      if (s.saltAt[c]) {
        s.saltAt[c] = 0;
        s.salt.splice(s.salt.indexOf(c), 1);
        ev.push({ type: 'gnaw', id: g.id, c });
      }
      g.c = c;
      tx.push(c);
    }
    if (tx.length) ev.push({ type: 'glide', id: g.id, from, path: tx });
    if (g.stun > 0) g.stun--; else g.clock++;
    bossTricks(s, g, ev);
  }
}

function bossTricks(s, g, ev) {
  if (s.forecast || !GHOSTS[g.type].boss || g.stun > 0) return;
  if (g.type === 'king' && g.clock % 8 === 0) { blowAway(s, 5, ev); ev.push({ type: 'breath', c: g.c }); }
  if (g.type === 'sexton' && g.clock % 9 === 0) { bury(s); ev.push({ type: 'dig', c: g.c }); }
}

// A ghost that reaches you is spent: it costs a candle and is gone, but pays nothing.
function touch(s, g, ev) {
  s.unsure = true; // bosses move and Salted Wounds pours
  if (GHOSTS[g.type].boss) {
    const c = freeCell(s);
    if (c >= 0) g.c = c;
    g.stun = 2;
  } else s.ghosts.splice(s.ghosts.indexOf(g), 1);
  if (count(s, 'wound')) for (const c of around(s.pc)) if (!s.ghosts.some((o) => o.c === c)) pour(s, c);
  if (s.veil > 0) {
    s.veil--;
    ev.push({ type: 'veil', c: s.pc, id: g.id });
    return;
  }
  s.hp--;
  s.hurtTonight = true;
  s.chain = 0;
  s.vigil = 0;
  ev.push({ type: 'hurt', c: s.pc, id: g.id, ghost: g.type });
  if (s.hp <= 0) {
    s.phase = 'dead';
    s.killer = g.type;
    ev.push({ type: 'dead' });
  }
}

// ---------------------------------------------------------------- one turn

export const canMove = (s, dir) => dir === WAIT || (NEXT[s.pc][dir] >= 0 && !s.stone[NEXT[s.pc][dir]]);

export function step(s, action) {
  const ev = [];
  if (s.phase !== 'play' || !canMove(s, action)) return ev;
  s.turn++;
  s.nightTurn++;
  if (action === WAIT) {
    if (!count(s, 'still')) blowAway(s, 1, ev);
  } else {
    const from = s.pc, to = NEXT[from][action];
    pour(s, from);
    s.pc = to;
    ev.push({ type: 'walk', from, to });
    const met = s.ghosts.find((g) => g.c === to);
    if (met) touch(s, met, ev);
    if (s.phase === 'play') closeCircle(s, ev);
    blowAway(s, s.salt.length - saltMax(s), ev);
  }
  if (s.phase === 'play') haunt(s, ev);
  if (s.phase === 'play' && s.quota <= 0) return endNight(s, ev);
  if (s.phase === 'play') {
    if (s.vigil > 0 && --s.vigil === 0) { s.chain = 0; ev.push({ type: 'vigilOver' }); }
    stir(s, ev);
    flicker(s, ev);
    think(s);
  }
  return ev;
}

function endNight(s, ev) {
  const haste = Math.max(0, 40 + 4 * s.night - s.nightTurn) * s.night;
  s.score += haste;
  if (s.hp < s.hpMax) { s.hp++; ev.push({ type: 'heal', c: s.pc }); }
  s.ghosts = [];
  s.graves = [];
  s.phase = s.night === LAST_NIGHT && !s.endless ? 'won' : 'charm';
  if (!s.forecast) s.offer = dealCharms(s);
  ev.push({ type: 'dawn', night: s.night, haste });
  return ev;
}

function dealCharms(s) {
  const open = s.deck.filter((id) => count(s, id) < CHARMS[id].max);
  return shuffle(s, open).slice(0, 3);
}

export function takeCharm(s, id) {
  if (s.phase !== 'charm' || (id && !s.offer.includes(id))) return false;
  if (id) s.charms[id] = count(s, id) + 1;
  if (id === 'wax') { s.hpMax++; s.hp++; }
  startNight(s);
  return true;
}

// After the Hollow King falls the keeper may stay on, for as long as they last.
export function keepVigil(s) {
  if (s.phase !== 'won') return false;
  s.endless = true;
  s.phase = 'charm';
  if (!s.offer.length) s.offer = dealCharms(s);
  return true;
}

// ---------------------------------------------------------------- keeping a run for later

export const pack = (s) => JSON.stringify({ ...s, stone: [...s.stone], saltAt: undefined });

export function unpack(text) {
  const s = JSON.parse(text);
  s.stone = Uint8Array.from(s.stone);
  s.saltAt = new Uint8Array(N);
  for (const c of s.salt) s.saltAt[c] = 1;
  return s;
}
