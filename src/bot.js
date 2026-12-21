// Players for measuring balance, and for the title screen. They react late and aim badly on purpose.
import { NEXT, N, DX, DY, xOf, yOf, flood } from './maze.js';
import { at, tick, takeCharm, waysOut, needsRoom, isOpen, MAX_LIVES, WIND, CRY_REACH } from './engine.js';
import { FLOOR, SLOTS, BONES, EDGE, LOW, LID, SKULL, MOORED, MOORINGS, MOOR_REACH, RIVER, MIDDLE, mark, piece, swayOf } from './below.js';
import { rand } from './rng.js';
import { GHOSTS } from './ghosts.js';
const harms = (g) => !GHOSTS[g.type].harmless;

// react: seconds between looks. dread: how wide a berth it gives. slip: how often it presses nothing useful.
export const SKILL = {
  novice: { react: 0.42, berth: 1.2, slip: 0.16, shy: 2, aim: 4, trigger: 0.35 },
  decent: { react: 0.2, berth: 1.6, slip: 0.04, shy: 3, aim: 7, trigger: 0.75 },
  expert: { react: 0.07, berth: 1.9, slip: 0, shy: 4, aim: 10, trigger: 1 },
};
const LIKES = ['shards', 'cross', 'lantern', 'bounce', 'pierce', 'quick', 'coarse', 'rear', 'magnet', 'boots', 'iron', 'brine', 'pouch', 'wick', 'toll', 'rosary'];

function dangers(s, k) {
  const bad = new Uint8Array(N);
  if (s.fear > 1 || s.feast) return bad;
  for (const g of s.hunters.filter(harms)) {
    const far = flood(s.wall, g.c);
    for (let c = 0; c < N; c++) if (far[c] >= 0 && far[c] <= k.shy - 1) bad[c] = 1;
  }
  const loose = [...s.dreads, ...(s.boss ? [s.boss] : [])];
  for (const g of loose) for (const t of [0, 0.35, 0.8]) {
    const x = g.x + g.vx * t, y = g.y + g.vy * t;
    for (let c = 0; c < N; c++) if (Math.hypot(xOf(c) - x, yOf(c) - y) < g.r + k.berth - 0.8) bad[c] = 1;
  }
  return bad;
}

// The first step of the shortest safe walk to something worth having.
function seek(s, from, bad) {
  const want = (c) => s.grain[c] || (s.feast && s.dreads.some((g) => Math.hypot(g.x - xOf(c), g.y - yOf(c)) < 2)) || s.souls.some((o) => Math.hypot(o.x - xOf(c), o.y - yOf(c)) < 1) || s.relic?.c === c || s.hunters.some((g) => g.c === c && (s.fear > 1.5 || !harms(g)));
  const first = new Int8Array(N).fill(-1), queue = [from];
  first[from] = 4;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    if (c !== from && want(c)) return first[c];
    for (let d = 0; d < 4; d++) {
      const n = NEXT[c][d];
      if (n < 0 || s.wall[n] || bad[n] || first[n] >= 0) continue;
      first[n] = c === from ? d : first[c];
      queue.push(n);
    }
  }
  return -1;
}

function flee(s, from) {
  let best = -1, safest = -1;
  for (let d = 0; d < 4; d++) {
    const n = NEXT[from][d];
    if (n < 0 || s.wall[n]) continue;
    let near = 99;
    for (const g of s.hunters.filter(harms)) near = Math.min(near, flood(s.wall, g.c)[n]);
    for (const g of [...s.dreads, ...(s.boss ? [s.boss] : [])]) near = Math.min(near, Math.hypot(g.x - xOf(n), g.y - yOf(n)) - g.r);
    if (near > safest) { safest = near; best = d; }
  }
  return best;
}

// Is there something to hit if I fire this way?
function lined(s, dir, reach) {
  const [px, py] = at(s.player);
  let range = 0;
  for (let c = s.player.c; range < reach; range++) { c = NEXT[c][dir]; if (c < 0 || s.wall[c]) break; }
  const ahead = (x, y, r) => {
    const along = (x - px) * DX[dir] + (y - py) * DY[dir], off = Math.abs((x - px) * DY[dir]) + Math.abs((y - py) * DX[dir]);
    return along > 0 && along < range + r && off < r;
  };
  return s.hunters.some((g) => ahead(...at(g), 0.5)) || [...s.dreads, ...(s.boss ? [s.boss] : [])].some((g) => ahead(g.x, g.y, g.r));
}

export class Bot {
  constructor(skill, seed = 1) { this.k = SKILL[skill]; this.dice = { rng: seed }; this.wait = 0; this.input = { dir: -1, fire: false }; }

  look(s) {
    if (s.phase === 'ready') return { dir: s.clock > 0 ? -1 : waysOut(s)[0], fire: false };
    if (s.below) return { ranks: () => this.shootRanks(s.below), worm: () => this.cutWorm(s.below), ossuary: () => this.catchSkull(s.below), lock: () => this.pickLock(s.below), ferry: () => this.crossFerry(s.below) }[s.below.kind]();
    this.wait -= 1 / 60;
    if (this.wait > 0 || s.phase !== 'play') return this.input;
    const { k, dice } = this;
    this.wait = k.react * (0.7 + 0.6 * rand(dice));
    if (rand(dice) < k.slip) { this.input = { dir: Math.floor(rand(dice) * 4), fire: false }; return this.input; }
    const p = s.player, from = p.p > 0.5 ? NEXT[p.c][p.dir] : p.c, bad = dangers(s, k);
    let dir = seek(s, from, bad), fire = false;
    if (dir < 0 || dir > 3) dir = flee(s, from);
    const out = this.outOfLine(s, from);
    if (out !== null && rand(dice) > k.slip) { this.input = { dir: out, fire: false }; return this.input; }
    if ((s.ammo > 0 || s.strange || s.feast) && s.fear <= 0) {
      const shot = [p.dir, dir, 0, 1, 2, 3].find((d) => d >= 0 && NEXT[from][d] >= 0 && !s.wall[NEXT[from][d]] && lined(s, d, d === p.dir ? k.aim : k.aim * 0.6));
      if (shot !== undefined && rand(dice) < k.trigger) { dir = shot; fire = true; }
    }
    this.input = { dir, fire };
    return this.input;
  }

  // When the Banshee draws breath, the first way that leads out of her row and column.
  outOfLine(s, from) {
    const b = s.boss;
    if (b?.type !== 'banshee' || !(b.act < WIND + 0.3 || b.cry > 0)) return null;
    const lx = b.cry > 0 ? b.lx : b.x, ly = b.cry > 0 ? b.ly : b.y, inLine = (c) => Math.abs(xOf(c) - lx) < CRY_REACH + 0.5 || Math.abs(yOf(c) - ly) < CRY_REACH + 0.5;
    if (!inLine(from)) return null;
    let best = null, least = 9;
    for (let d = 0; d < 4; d++) { // a short walk each way: how many steps to be clear
      let c = from;
      for (let n = 1; n <= 4; n++) {
        c = NEXT[c][d];
        if (c < 0 || s.wall[c]) break;
        if (!inLine(c) && n < least) { least = n; best = d; break; }
        const side = [0, 1, 2, 3].find((e) => e % 2 !== d % 2 && NEXT[c][e] >= 0 && !s.wall[NEXT[c][e]] && !inLine(NEXT[c][e]));
        if (side !== undefined && n + 1 < least) { least = n + 1; best = d; break; }
      }
    }
    return best;
  }

  // Step out from under falling bones, otherwise get beneath the nearest of the dead and fire.
  shootRanks(b) {
    if ((this.wait -= 1 / 60) > 0) return this.input;
    this.wait = this.k.react * 0.6;
    const bone = b.drops.filter((d) => d.y < FLOOR && d.y > FLOOR - 4.5 && Math.abs(d.x - b.x) < 0.75).sort((p, q) => q.y - p.y)[0];
    const mark = b.foes.slice().sort((p, q) => Math.abs(p.x - b.x) - 0.4 * p.y - Math.abs(q.x - b.x) + 0.4 * q.y)[0] || b.chief;
    const at = mark === b.chief && mark ? swayOf(mark, mark.t + (FLOOR - mark.y) / 17) : mark ? mark.x + b.dir * 0.4 : b.x; // aim where it will be
    const blocked = (x) => b.stones.some((k) => Math.abs(k.x - x) < 0.42); // do not shoot your own headstones
    const to = [0, -0.5, 0.5, -0.8, 0.8].map((o) => at + o).find((x) => !blocked(x)) ?? at, lead = to - b.x;
    let dir = Math.abs(lead) < 0.3 ? -1 : lead > 0 ? 1 : 3;
    if (bone && rand(this.dice) > this.k.slip) dir = (bone.x > b.x && b.x > 1.2) || b.x > 14.8 ? 3 : 1;
    return (this.input = { dir, fire: b.wait ? b.was !== null && !b.held : !blocked(b.x) || dir !== -1 });
  }

  // Get under where the skull will come down, a little to one side so it heads back toward the bones.
  catchSkull(b) {
    if ((this.wait -= 1 / 60) > 0) return this.input;
    this.wait = this.k.react * 0.5;
    // The skull that will come down first; with none coming, a boon worth catching.
    const balls = b.balls || [], down = balls.filter((k) => k.vy > 0).sort((p, q) => (LID - p.y) / p.vy - (LID - q.y) / q.vy);
    const k = down[0] || balls.slice().sort((p, q) => q.y - p.y)[0];
    const boon = (b.boons || []).filter((d) => d.y < LID).sort((p, q) => q.y - p.y)[0];
    if (boon && (!down[0] || (LID - down[0].y) / (down[0].vy * b.speed) > (LID - boon.y) / 4 + 0.4)) {
      const dir = Math.abs(boon.x - b.x) < 0.25 ? -1 : boon.x > b.x ? 1 : 3;
      return (this.input = { dir, fire: false });
    }
    if (!k) return (this.input = { dir: -1, fire: b.wait ? b.was !== null && !b.held : true });
    let x = k.x;
    if (k.vy > 0) { // follow it down past the walls
      x = k.x + (k.vx / k.vy) * (LID - SKULL - k.y);
      for (let i = 0; i < 4 && (x < SKULL || x > 16 - SKULL); i++) x = x < SKULL ? 2 * SKULL - x : 2 * (16 - SKULL) - x;
    }
    const aim = b.bricks.length ? b.bricks.reduce((n, q) => n + q.x, 0) / b.bricks.length : 8;
    const want = x - 0.5 * Math.sign(aim - x) + (rand(this.dice) < this.k.slip ? 2 : 0);
    const dir = Math.abs(want - b.x) < 0.25 ? -1 : want > b.x ? 1 : 3;
    return (this.input = { dir, fire: false });
  }

  // Keep to the bottom, step aside from the worm when it comes close, otherwise get under its lowest piece.
  cutWorm(b) {
    if ((this.wait -= 1 / 60) > 0) return this.input;
    this.wait = this.k.react * 0.6;
    const pieces = b.worms.flatMap((w) => w.segs.map((_, i) => piece(b, w, i))).filter((p) => p.x >= 0 && p.x <= EDGE);
    const near = pieces.filter((p) => Math.abs(p.y - b.y) < 1.4 && Math.abs(p.x - b.x) < 2.4).sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0];
    let dir;
    if (near) {
      dir = near.x > b.x ? 3 : 1;
      if ((dir === 3 && b.x < 0.8) || (dir === 1 && b.x > EDGE - 0.8)) dir = b.y > LOW + 1 ? 0 : 2;
    } else if (b.y < EDGE - 0.6) dir = 2;
    else {
      const mark = pieces.filter((p) => p.y < b.y - 1).sort((p, q) => q.y - p.y)[0];
      dir = !mark || Math.abs(mark.x - b.x) < 0.3 ? -1 : mark.x > b.x ? 1 : 3;
    }
    if (rand(this.dice) < this.k.slip) dir = Math.floor(rand(this.dice) * 4);
    return (this.input = { dir, fire: b.wait ? b.was !== null && !b.held : true });
  }

  // Hop up when the square ahead stays clear a moment; side-step or back off when where you stand will not.
  crossFerry(b) {
    if (this.input.dir >= 0) return (this.input = { dir: -1, fire: false }); // let go, so the next press counts
    if ((this.wait -= 1 / 60) > 0) return this.input;
    this.wait = this.k.react * 0.45;
    const river = (y) => y >= RIVER[0] && y <= RIVER[1];
    const at = (lane, t) => lane.items.map((k) => ({ x: k.x + lane.dir * lane.v * t, len: k.len }));
    const ok = (x, y, long) => {
      const lane = b.lanes.find((l) => l.r === y);
      if (!lane) return true;
      if (river(y)) { const k = at(lane, 0).find((q) => x > q.x + 0.25 && x < q.x + q.len - 0.25), off = x + lane.dir * lane.v * (long + 0.8); return Boolean(k) && off > 0.4 && off < 15.6; }
      for (let t = 0; t <= long; t += 0.05) if (at(lane, t).some((q) => x > q.x - 0.5 && x < q.x + q.len + 0.5)) return false;
      return true;
    };
    const look = 0.12 + this.k.react * 1.6, open = MOORINGS.filter((m, i) => !b.moored[i]).sort((p, q) => Math.abs(p - b.x) - Math.abs(q - b.x))[0];
    let dir = -1;
    const toward = (y) => { const l = b.lanes.find((q) => q.r === y); return Math.abs(open - b.x) < 2 || (l && l.dir === Math.sign(open - b.x)); };
    if (b.y === MIDDLE && Math.abs(open - b.x) > 1) dir = open > b.x ? 1 : 3; // line up on the safe bank first
    else if (river(b.y - 1) && b.y - 1 !== MOORED) { // onto a lane only if it carries you toward a free mooring
      if (ok(b.x, b.y - 1, look) && toward(b.y - 1)) dir = 0;
      else if (river(b.y) && !toward(b.y) && ok(b.x + Math.sign(open - b.x), b.y, look)) dir = open > b.x ? 1 : 3;
    } else if (b.y - 1 === MOORED) {
      if (Math.abs(open - b.x) < MOOR_REACH - 0.35) dir = 0;
      else if (!river(b.y)) dir = open > b.x ? 1 : 3;
      else if (ok(b.x + Math.sign(open - b.x), b.y, look)) dir = open > b.x ? 1 : 3;
    } else if (ok(b.x, b.y - 1, look)) dir = 0;
    if (dir < 0 && !ok(b.x, b.y, look)) dir = [1, 3, 2].find((d) => ok(b.x + (d === 1 ? 1 : d === 3 ? -1 : 0), b.y + (d === 2 ? 1 : 0), look)) ?? -1;
    if (b.y !== this.row) { this.row = b.y; this.since = 0; }
    if ((this.since = (this.since || 0) + this.k.react * 0.45) > 9) { dir = 2; this.since = 0; } // stuck too long: step back and try again
    if (rand(this.dice) < this.k.slip * 0.5) dir = Math.floor(rand(this.dice) * 4);
    return (this.input = { dir, fire: false });
  }

  // The first answer that fits every mark so far, put in one press at a time.
  pickLock(b) {
    if ((this.wait -= 1 / 60) > 0) return { dir: -1, fire: false };
    this.wait = 0.12;
    const want = locks(b.bones || BONES).find((c) => b.tries.every((t) => `${mark(c, t.row)}` === `${mark(b.code, t.row)}`));
    if (b.at < SLOTS && b.row[b.at] !== want[b.at]) return { dir: 0, fire: false };
    return { dir: -1, fire: true };
  }
}

// Every lock there could be, for the bot to rule out.
const LOCKS = {};
function locks(n) {
  if (LOCKS[n]) return LOCKS[n];
  const all = LOCKS[n] = [];
  (function fill(row) { if (row.length === SLOTS) all.push(row); else for (let b = 0; b < n; b++) if (!row.includes(b)) fill([...row, b]); })([]);
  return all;
}

export function chooseCharm(s, skill, dice) {
  const open = s.offer.filter((id) => isOpen(s, id));
  if (!open.length) return null;
  if (skill === 'novice') return open[Math.floor(rand(dice) * open.length)];
  const rank = (id) => (id.startsWith('temper:') ? 100 : id === 'mend' ? (s.hp < MAX_LIVES ? 150 : 250) : id === 'salt' ? 200 : id === 'purse' ? 260 : id.startsWith('omen:') ? 300 : LIKES.indexOf(id));
  const worst = leastLiked(s), worth = open.filter((id) => !needsRoom(s, id) || LIKES.indexOf(id) < LIKES.indexOf(worst));
  return (worth.length ? worth : open).slice().sort((a, b) => rank(a) - rank(b))[0];
}
// Which worn charm makes way for a new one: the one liked least.
const leastLiked = (s) => Object.keys(s.charms).filter((id) => s.charms[id] > 0).sort((a, b) => LIKES.indexOf(b) - LIKES.indexOf(a))[0];
export const chooseDrop = (s, id) => (needsRoom(s, id) ? leastLiked(s) : null);

export function playOut(s, skill, { maxTime = 1500, onEvents, dares } = {}) {
  const bot = new Bot(skill, s.seed ^ 0x5bd1e995);
  let clock = 0;
  while (s.phase !== 'dead' && s.phase !== 'won' && clock < maxTime) {
    if (s.phase === 'charm') { if (s.dare) s.dare.on = Boolean(dares?.(s)); const id = chooseCharm(s, skill, bot.dice); takeCharm(s, id, chooseDrop(s, id)); continue; }
    clock += 1 / 60;
    const ev = tick(s, bot.look(s));
    if (ev.length) onEvents?.(ev, s);
  }
  return clock;
}
