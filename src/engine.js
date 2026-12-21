// The rules of GRAVESALT. No drawing, no DOM: tick(state, input) advances 1/60 s and returns events.
// Distances are in tiles, times in seconds. Same seed and same inputs give the same run.
import { W, H, N, NEXT, DX, DY, START, CANDLES, xOf, yOf, growMaze, flood, YARDS, shapeYard, CHAPEL, CROSS } from './maze.js';
import { hashSeed, rand, randInt, pick, shuffle } from './rng.js';
import { GHOSTS, HUNTERS, DREAD, choose, sees, isGate } from './ghosts.js';
import { CHARMS, count, bound, wouldBind } from './charms.js';
import { RELICS, WAKES } from './relics.js';
import { DARES, PRIZES, daring } from './dares.js';
import { below, pitTonight, gateTonight, tendPit } from './below.js';
import { KEEPERS } from './keepers.js';
import { moonOdds, moonsFor, payOf } from './moons.js';

export const DT = 1 / 60;
export const LAST_NIGHT = 10;
export const MAX_MULT = 9;
export const MAX_LIVES = 6; // a life past this is paid in points
export const CHARM_ROOM = 8; // different charms one keeper can wear at once
export const OMEN_WORTH = 0.25; // every score is worth this much more for each omen kept
const SHOT_SPEED = 17, RISE = 1.4, EXTRA = [10000, 50000, 200000, 500000, 1000000];

const keeperOf = (s) => KEEPERS[s.who] || KEEPERS.keeper;
export const ammoMax = (s) => keeperOf(s).pouch + 6 * count(s, 'pouch');
export const grainsPerShot = (s) => Math.max(1, 5 - 2 * count(s, 'coarse') - (s.moon === 'harvest' ? 2 : 0)) + (daring(s, 'thin') ? 3 : 0);
export const packSize = (s) => (count(s, 'pouch') ? 14 : 22); // spare grains in a great shot
export const vigilMax = (s) => 4 + 1.5 * count(s, 'rosary');
export const fearMax = (s) => Math.max(3, 7.5 - 0.35 * s.night) * (s.dark >= 1 ? 0.5 : 1) + 3 * count(s, 'wick') + (s.moon === 'black' ? 3 : 0);
// Strange salt: grains 3 and up. Each loads a handful of shots that cost nothing and do something else.
export const SALTS = { ember: 3, moon: 4, storm: 5 };
const SALT_OF = { 3: 'ember', 4: 'moon', 5: 'storm' };
export const strangeShots = (s) => 5 + 3 * count(s, 'brine');
const SHARD_BLAST = 1.1; // a shard of Bone Meal goes off small
const BLAST = 2.3, WAKE = 4.2, LEAP = 5.5;

export const bossFor = (night) => (night % 10 === 5 ? (night > 10 ? 'banshee' : 'sexton') : night % 10 === 0 ? 'king' : null);
export const WIND = 1.3, CRY = 0.4, CRY_REACH = 0.5; // the Banshee: how long she draws breath, how long she wails, how wide
// All Souls: after these nights the hedges lie down for a while and the keeper cannot be touched or run dry.
export const feastAfter = (night) => night % 10 === 3 || night % 10 === 7;
export const FEAST = 20;
const feastGoal = (s) => (s.night % 10 === 3 ? 80 : 120) + 10 * darkOf(s) + 6 * Math.max(0, s.night - 10);
export const multOf = (s) => Math.min(MAX_MULT, 1 + Math.floor(s.chain / 4));

// `dark` is the darkness chosen by a keeper who has already won. Each step is worth a fifth more and
// adds one rule to those before it.
export const DARKNESS = [
  'Candles burn half as long',
  'Fog comes often and no longer hides you',
  'Hunters climb out again twice as fast',
  'Dreads blow in twice as often',
  'The Sexton and the King take half as many shots again',
];
export const MAX_DARK = DARKNESS.length;
export function newRun(seed, deck = Object.keys(CHARMS), dark = 0, who = 'keeper', wanted = [], grudge = null) {
  const s = {
    seed, dark, who, wanted, grudge, rng: seed | 0, night: 0, phase: 'ready', clock: 0, time: 0, hp: KEEPERS[who].hp, score: 0, extras: 0, clean: 0,
    chain: 0, vigil: 0, bestMult: 1, banished: 0, shotsFired: 0, shotsHit: 0, ammo: 6, loose: 0, scraped: 0, strange: null, packed: 0, charms: { ...KEEPERS[who].charms }, deck: [...deck], fresh: [], offer: [],
    relics: [], nextId: 1, killer: null, endless: false,
  };
  startNight(s);
  return s;
}

// Yard, relic and charms come from the seed alone, however the nights before were played.
const reseed = (s, part) => { s.rng = hashSeed(`${s.seed} ${part} ${s.night}`) | 0; };

const isSalt = (g) => g === 1 || g > 2; // everything but the corner candles has to be gathered

function startNight(s) {
  s.night++;
  reseed(s, 'night');
  s.wall = growMaze(s);
  s.yard = yardFor(s);
  if (s.yard) { const shaped = shapeYard(s.wall, s.yard, { rng: hashSeed(`${s.seed} yard shape ${s.night}`) | 0 }); if (shaped) s.wall = shaped; else s.yard = null; }
  s.grain = s.wall.map((w) => (w ? 0 : 1));
  for (const c of CANDLES) s.grain[c] = daring(s, 'snuffed') ? 1 : 2;
  s.grain[START] = 0;
  scatterStrange(s);
  s.left = s.grain.filter(isSalt).length;
  s.total = s.left;
  s.hunters = [];
  s.dreads = [];
  s.graves = [];
  s.shots = [];
  s.souls = [];
  s.relic = null;
  s.relicDue = chooseRelic(s);
  s.boss = null;
  s.feast = null;
  s.time = 0;
  s.hurtTonight = false;
  s.late = false;
  s.trail = []; // tiles still burning behind the keeper
  s.spared = false;
  s.round = 0; // how far round the chapel you have walked
  s.blessed = false;
  s.dealt = false;
  s.bell = false;
  s.rung = false; // the Angelus rings once a night
  s.gift = {}; // what woken relics are doing, and for how many seconds more
  s.last = -1; // where the last grain is, once there is only one
  const murk = s.dark >= 2; // fog on most nights
  s.fog = s.night === 4 || (s.night > (murk ? 1 : 5) && !bossFor(s.night) && rand(s) < (murk ? 0.6 : 0.35)) || daring(s, 'blind');
  s.moon = moonFor(s);
  if (s.moon === 'eclipse') { for (const c of CANDLES) if (s.grain[c] === 2) s.grain[c] = 1; s.left = s.total = s.grain.filter(isSalt).length; }
  s.sweep = 0;
  s.ammo = Math.max(s.ammo, 6);
  cast(s).forEach((type, i) => bury(s, type, i * (s.night === 1 ? 14 : 1.5) + rand(s))); // the first night begins gently
  const big = bossFor(s.night) ? 1 : Math.min(1 + Math.floor(s.night / 2), 5) + (daring(s, 'swarm') ? 2 : 0) + (s.moon === 'ghost' ? 2 : 0);
  s.drift = driftWait(s);
  for (let i = 0; i < big; i++) addDread(s, 3, ...farEdge(s));
  if (bossFor(s.night)) raiseBoss(s, bossFor(s.night));
  for (const g of [s.boss, s.dreads[0]]) if (g) wearHat(s, g, g.type || 'dread');
  s.pit = null;
  s.below = null;
  s.pitDue = pitTonight(s);
  s.gateDue = gateTonight(s);
  s.crossed = false;
  s.daw = null;
  s.dawAt = jackdawAt(s);
  ready(s);
}

// From the third night, about one night in three the yard is a named one. Rolled apart from the night's dice.
export const YARD_FROM = 3;
function yardFor(s) {
  if (s.night < YARD_FROM || bossFor(s.night)) return null;
  const roll = hashSeed(`${s.seed} yard ${s.night}`) >>> 0, kinds = Object.keys(YARDS);
  return roll % 3 ? null : kinds[Math.floor(roll / 3) % kinds.length];
}

// ---------------------------------------------------------------- the jackdaw

// From night six on, some nights a jackdaw comes for the newest charm you wear. Shoot it and it
// drops what it took; let it leave the yard and the charm goes with it. Rolled apart from the
// night's own dice, like the moon.
export const DAW_FROM = 6, DAW_HUNT = 14;
function jackdawAt(s) {
  if (s.night < DAW_FROM || bossFor(s.night)) return 0;
  const roll = hashSeed(`${s.seed} jackdaw ${s.night}`) >>> 0;
  if ((roll % 1000) / 1000 >= Math.min(0.75, 0.45 + 0.03 * (s.night - DAW_FROM))) return 0;
  return 18 + (Math.floor(roll / 1000) % 25);
}
export const newestCharm = (s) => Object.keys(s.charms).filter((id) => s.charms[id] > 0).at(-1) || null;

function tendJackdaw(s, ev) {
  if (!s.daw) {
    if (!s.dawAt || s.time < s.dawAt || !newestCharm(s) || s.left < 4) return;
    s.dawAt = 0;
    const [x, y] = farEdge(s);
    s.daw = { x, y, vx: 0, vy: 0, t: 0, holds: null, flap: 0 };
    ev.push({ type: 'jackdaw', x, y });
    return;
  }
  const d = s.daw, [px, py] = at(s.player);
  d.t += DT;
  const leaving = d.holds || d.t > DAW_HUNT, fleeing = s.fear > 0;
  let ax, ay, v;
  if (leaving) { // straight for the nearest side of the yard
    const sides = [[-2, d.y, d.x], [W + 1, d.y, W - d.x], [d.x, -2, d.y]];
    const [tx, ty] = sides.sort((a, b) => a[2] - b[2])[0];
    [ax, ay, v] = [tx - d.x, ty - d.y, 2.7];
  } else {
    const dx = ((px - d.x + W * 1.5) % W) - W / 2; // the short way round
    [ax, ay, v] = fleeing ? [-dx, d.y - py, 3.2] : [dx, py - d.y, Math.min(4.4, 3.4 + 0.05 * s.night)];
  }
  const want = Math.atan2(ay, ax), have = d.vx || d.vy ? Math.atan2(d.vy, d.vx) : want;
  const turn = Math.atan2(Math.sin(want - have), Math.cos(want - have)), most = (leaving ? 6 : 2.4) * DT;
  const a = have + Math.max(-most, Math.min(most, turn));
  d.vx = Math.cos(a) * v; d.vy = Math.sin(a) * v;
  d.x += d.vx * DT; d.y += d.vy * DT;
  if (!leaving) d.x = (d.x + W) % W;
  if (d.x < -1.5 || d.x > W + 0.5 || d.y < -1.5 || d.y > H + 0.5) {
    if (d.holds) ev.push({ type: 'dawGone', id: d.holds });
    s.daw = null;
    return;
  }
  for (const b of s.shots) {
    if (b.t <= 0 || !near(b.x, b.y, d.x, d.y, 0.6)) continue;
    if (!count(s, 'pierce') && s.who !== 'seamstress') b.t = 0;
    return downDaw(s, ev);
  }
  if (!d.holds && !leaving && near(px, py, d.x, d.y, 0.6)) {
    if (fleeing) return downDaw(s, ev);
    if (s.player.safe > 0) return;
    const id = newestCharm(s);
    if (!id) return;
    if (!(s.charms[id] -= 1)) delete s.charms[id];
    d.holds = id;
    ev.push({ type: 'stolen', id, x: d.x, y: d.y });
  }
}

function downDaw(s, ev) {
  const d = s.daw, points = worth(s, (d.holds ? 500 : 250) * s.night);
  if (d.holds) s.charms[d.holds] = count(s, d.holds) + 1;
  s.score += points;
  spill(s, d.x, d.y, d.holds ? 6 : 3);
  ev.push({ type: d.holds ? 'recovered' : 'dawDown', id: d.holds, x: d.x, y: d.y, points });
  s.daw = null;
}

// Tonight's moon, if any: never on the first night, a boss night or a foggy one. Rolled apart from
// the night's own dice, so a moon changes nothing else about the yard.
function moonFor(s) {
  if (s.night < 2 || s.fog || bossFor(s.night)) return null;
  const roll = hashSeed(`${s.seed} moon ${s.night}`) >>> 0;
  if ((roll % 1000) / 1000 >= moonOdds(s.night)) return null;
  const all = moonsFor(s.night);
  return all[Math.floor(roll / 1000) % all.length];
}

function startFeast(s, ev) {
  reseed(s, 'feast');
  s.wall = s.wall.map((w, c) => (w && (xOf(c) % (W - 1) === 0 || yOf(c) % (H - 1) === 0) ? w : 0));
  s.yard = null;
  Object.assign(s, { hunters: [], dreads: [], graves: [], shots: [], souls: [], relic: null, gift: {}, last: -1, fog: false, moon: null, sweep: 0, late: false, drift: 0.8 });
  s.grain.fill(0);
  s.left = 0;
  s.feast = { t: FEAST, n: 0, goal: feastGoal(s), over: false };
  for (let i = 0; i < 5; i++) addDread(s, 3, ...farEdge(s));
  ready(s);
  s.player.safe = 0;
  ev.push({ type: 'feast', goal: s.feast.goal });
}

function feast(s, input, ev) {
  const before = s.banished;
  movePlayer(s, input, ev);
  fire(s, input, ev);
  moveShots(s, ev);
  moveDreads(s);
  gatherSouls(s, ev);
  const f = s.feast;
  f.n += s.banished - before;
  if (f.n >= f.goal && f.n - (s.banished - before) < f.goal) { ev.push({ type: 'feastWon' }); life(s, ev); }
  if ((f.t -= DT) > 0) return;
  f.over = true;
  s.phase = 'clear';
  s.clock = 1.8;
  s.shots = [];
  ev.push({ type: 'feastOver', n: f.n, won: f.n >= f.goal });
}

// Three strange grains lie about each night. A new kind turns up on each of the first three nights.
function scatterStrange(s) {
  const kinds = Object.values(SALTS).slice(0, s.night), far = flood(s.wall, START);
  const spots = shuffle(s, s.grain.map((g, c) => (g === 1 && far[c] > 6 ? c : -1)).filter((c) => c >= 0));
  for (let i = 0; i < (s.yard === 'ruin' ? 9 : 3); i++) s.grain[spots[i]] = i === 0 ? kinds.at(-1) : pick(s, kinds);
}

// Fresh dreads keep blowing in over the fence, sooner on later nights.
const driftWait = (s) => (s.night === 1 ? 45 : Math.max(9, 26 - 2 * s.night)) * (s.dark >= 4 ? 0.5 : 1) * (daring(s, 'swarm') ? 0.5 : 1) * (s.moon === 'ghost' ? 0.6 : 1);
const darkOf = (s) => s.dark || 0;
export const worth = (s, points) => Math.round(points * (1 + 0.2 * darkOf(s) + OMEN_WORTH * (s.curses?.length || 0)) * payOf(s));
const returnIn = (s) => (5 + rand(s) * 2) * (s.dark >= 3 ? 0.5 : 1);

// Two hunters on the first night, rising to six, with each newcomer guaranteed on its first night.
function cast(s) {
  const known = HUNTERS.filter((t) => GHOSTS[t].from <= s.night);
  const n = bossFor(s.night) ? 2 : Math.min(2 + Math.floor(s.night / 2), 6);
  const list = known.slice().reverse();
  return Array.from({ length: n }, (_, i) => list[i % list.length]);
}

// Nothing stirs until the player presses a way to go, and that is the way the keeper sets off.
export function holdStill(s) {
  s.phase = 'ready';
  s.clock = 0.4;
  s.held = null; // a key still down from before is not an answer
  s.lean = -1;
}
export const waysOut = (s) => [0, 1, 2, 3].filter((d) => openCell(s, NEXT[s.player.c][d]) || (s.player.p > 0 && d % 2 === s.player.dir % 2));

function lean(s, dir) {
  s.held ??= dir;
  if (dir < 0) s.held = -1;
  else if (dir !== s.held && waysOut(s).includes(dir)) s.lean = dir;
  s.clock -= DT;
  return s.clock <= 0 && s.lean >= 0;
}

function ready(s) {
  holdStill(s);
  s.player = { c: START, dir: 3, want: 3, p: 0, moving: false, safe: 2.2, cool: 0 };
  s.fear = 0;
  s.eaten = 0;
  s.chain = 0;
  s.vigil = 0;
  s.slow = 0;
}

// ---------------------------------------------------------------- where things are

export const at = (a) => {
  const x = (xOf(a.c) + DX[a.dir] * a.p + W) % W;
  return [x > W - 0.5 ? x - W : x, yOf(a.c) + DY[a.dir] * a.p];
};
const gap = (a, b, size) => { const d = Math.abs(a - b) % size; return Math.min(d, size - d); };
const near = (x1, y1, x2, y2, r) => gap(x1, x2, W) ** 2 + (y1 - y2) ** 2 < r * r;
const openCell = (s, c) => c >= 0 && !s.wall[c];

// Move along the paths. `turn` picks the next direction at each tile centre, or -1 to stand still.
function run(s, a, dist, turn) {
  while (dist > 0) {
    if (a.p === 0) {
      const d = turn(a);
      if (d < 0) { a.moving = false; return; }
      a.dir = d;
    }
    a.moving = true;
    const go = Math.min(dist, 1 - a.p);
    a.p += go;
    dist -= go;
    if (a.p > 1 - 1e-9) { a.c = NEXT[a.c][a.dir]; a.p = 0; }
  }
}

// ---------------------------------------------------------------- the keeper

function movePlayer(s, input, ev) {
  const p = s.player;
  if (input.dir >= 0) p.want = input.dir;
  if (p.p > 0 && p.want === (p.dir + 2) % 4) { p.c = NEXT[p.c][p.dir]; p.dir = p.want; p.p = 1 - p.p; } // turn on your heel
  const from = p.c;
  s.trail = (s.trail || []).filter((f) => (f.t -= DT) > 0);
  run(s, p, (5.9 + 0.65 * count(s, 'boots') + (given(s, 'swift') ? 1.5 : 0)) * DT, (a) => {
    for (const d of [a.want, a.dir]) if (openCell(s, NEXT[a.c][d])) return d;
    return -1;
  });
  // A wish to turn is remembered until the next opening, but facing changes at once when stood still.
  if (!p.moving) p.dir = p.want;
  if (p.c !== from && bound(s, 'trail')) s.trail.push({ c: from, t: TRAIL });
  if (Math.abs(xOf(p.c) - xOf(from)) > 1) s.crossed = true; // through a side gate
  if (p.c !== from || s.grain[p.c]) take(s, p.c, ev);
  if (p.p > 0.5) take(s, NEXT[p.c][p.dir], ev);
  const reach = count(s, 'magnet');
  if (reach) for (const n of NEXT[p.c]) if (openCell(s, n) && s.grain[n] === 1) take(s, n, ev);
  if (reach > 1) for (const n of NEXT[p.c]) if (openCell(s, n)) for (const m of NEXT[n]) if (openCell(s, m) && s.grain[m] === 1) take(s, m, ev);
}

// Each tile of the trail burns one hunter, once.
const TRAIL = 1;
function burnTrail(s, ev) {
  for (const g of [...s.hunters]) {
    const [x, y] = at(g), f = s.trail.find((t) => t.t > 0 && near(x, y, xOf(t.c), yOf(t.c), 0.55));
    if (!f || s.time < (g.burnt || 0)) continue;
    f.t = 0;
    g.burnt = s.time + 0.4;
    ev.push({ type: 'singe', x, y });
    helped(ev, 'trail');
    wound(s, g, ev, g.dir);
  }
}

function frighten(s) {
  s.fear = fearMax(s);
  s.eaten = 0;
  for (const g of s.hunters) if (g.p > 0) { g.c = NEXT[g.c][g.dir]; g.p = 1 - g.p; g.dir = (g.dir + 2) % 4; } // they turn and run
}

// Each named yard asks something of you. Once round the chapel, and you are blessed: the dead fear you
// as if you had lit a candle. At the crossroads, a deal: double pay till dawn, and the dead run faster.
const ROUND = { x0: CHAPEL.x0 - 1.4, x1: CHAPEL.x1 + 1.4, y0: CHAPEL.y0 - 1.4, y1: CHAPEL.y1 + 1.4 };
function tendYard(s, ev) {
  const [x, y] = at(s.player);
  if (s.yard === 'chapel' && !s.blessed) {
    if (x < ROUND.x0 || x > ROUND.x1 || y < ROUND.y0 || y > ROUND.y1) { if (s.round) ev.push({ type: 'roundLost' }); s.round = 0; return; } // stray from the path, and start again
    const a = Math.atan2(y - 9, x - 8), side = Math.round(a / (Math.PI / 2) + 4) % 4, was = s.round || 0;
    s.round = was | (1 << side);
    if (s.round !== was) ev.push({ type: 'roundStep', n: [1, 2, 4, 8].filter((b) => s.round & b).length });
    if (s.round === 15) { s.blessed = true; frighten(s); ev.push({ type: 'blessed', x: 8, y: 9 }); }
  }
  if (s.yard === 'cross' && !s.dealt && s.player.c === CROSS && s.player.p < 0.3) {
    s.dealt = true;
    s.gift ??= {};
    s.gift.double = TILL_DAWN;
    ev.push({ type: 'deal', x: 8, y: 9 });
  }
}

function take(s, c, ev) {
  const what = s.grain[c];
  if (!what) return;
  s.grain[c] = 0;
  if (what !== 2) s.left--;
  if (what === 2) {
    s.score += worth(s, 50);
    frighten(s);
    ev.push({ type: 'candle', c });
    if (count(s, 'wick')) helped(ev, 'wick');
    return;
  }
  if (what > 2) {
    const kind = SALT_OF[what], n = strangeShots(s);
    s.score += worth(s, 50);
    s.strange = { kind, n: s.strange?.kind === kind ? s.strange.n + n : n };
    ev.push({ type: 'strange', c, kind });
    if (count(s, 'brine')) helped(ev, 'brine');
    return;
  }
  s.score += worth(s, 10);
  ev.push({ type: 'grain', c, n: s.total - s.left });
  pinch(s, ev);
}

// One pinch of salt towards the next shot.
function pinch(s, ev) {
  if (s.feast) return; // you leave All Souls with the gun you brought
  if (s.ammo >= ammoMax(s)) { // no room: the rest is packed into one great shot
    s.loose = 0;
    if (s.packed >= packSize(s)) return;
    s.packed = (s.packed || 0) + 1;
    if (s.packed === 1) ev.push({ type: 'packing' });
    if (s.packed >= packSize(s)) ev.push({ type: 'great' });
    return;
  }
  if (++s.loose < grainsPerShot(s)) return;
  s.loose = 0;
  s.ammo++;
  ev.push({ type: 'load' });
}

// An empty gun is never the end: the keeper turns out their pockets, slowly.
function scrape(s, ev) {
  if (s.ammo > 0) { s.scraped = 0; return; }
  if ((s.scraped += DT) < 0.9) return;
  s.scraped = 0;
  pinch(s, ev);
}

// ---------------------------------------------------------------- shooting

export const greatReady = (s) => s.packed >= packSize(s);
export const unarmed = (s) => !s.feast && s.ammo === 0 && !s.strange && !greatReady(s);

// The great shot is kept until there is somebody in front of the gun.
function facing(s) {
  const [x, y] = at(s.player), d = s.player.dir;
  return everyone(s).some((g) => {
    const [gx, gy] = placeOf(g), ahead = (gx - x) * DX[d] + (gy - y) * DY[d], aside = Math.abs((gx - x) * DY[d]) + Math.abs((gy - y) * DX[d]);
    const wide = (g.r || 0.42) + 0.8;
    if (g.hp <= 0) return false;
    if (s.who === 'widow') return near(gx, gy, x, y, WAKE - 0.5 + (g.r || 0.3));
    if (s.who === 'seamstress') return aside < wide || Math.abs(ahead) < wide;
    if (s.who === 'pale') return aside < wide;
    return ahead > 0 && ahead < 13 && aside < wide;
  });
}

// What the spare grains become depends on who packed them.
function greatShot(s, x, y, dirs, ev) {
  if (s.who === 'widow') { // everything close by, at once
    const b = { hit: [], dir: s.player.dir };
    blast(s, b, x, y, ev, WAKE, true);
    if (b.hit.length) s.shotsHit++;
    s.player.safe = Math.max(s.player.safe, 0.8); // what splits is left standing next to them
  } else if (s.who === 'seamstress') { // three needles abreast on every side
    for (let d = 0; d < 4; d++) for (const o of [0, -0.9, 0.9]) shoot(s, x + DY[d] * o, y + DX[d] * o, d, d === dirs[0] && !o, 'needle');
  } else if (s.who === 'gambler') {
    dirs.forEach((dir, i) => Object.keys(SALTS).forEach((salt, j) => shoot(s, x, y, dir, i + j === 0, salt)));
  } else {
    dirs.forEach((dir, i) => {
      const b = shoot(s, x, y, dir, i === 0, 'great');
      if (s.who === 'pale') { b.round = true; b.t = (DX[dir] ? W : H) / SHOT_SPEED; } // once round the yard and home
    });
  }
}

function fire(s, input, ev) {
  const p = s.player;
  p.cool -= DT;
  if (!input.fire || p.cool > 0) return;
  const kind = s.feast ? null : greatReady(s) && facing(s) ? 'great' : s.strange?.kind; // strange salt can wait, or a great shot never gets its turn
  if (!kind && !s.feast && s.ammo <= 0) { p.cool = 0.3; ev.push({ type: 'dry' }); return; }
  if (kind === 'great') {
    s.packed = 0;
    if (bound(s, 'hands')) helped(ev, 'hands');
    if (bound(s, 'hands')) s.strange = { kind: s.strange?.kind || pick(s, Object.keys(SALTS)), n: (s.strange?.n || 0) + 10 };
  }
  else if (kind) { if (--s.strange.n <= 0) s.strange = null; }
  else if (!s.feast) s.ammo--;
  s.shotsFired++;
  p.cool = 0.24 / (1 + 0.5 * count(s, 'quick'));
  if (s.who === 'seamstress') p.cool *= 0.85;
  if (count(s, 'iron')) s.slow = 0.9;
  const round = kind || (s.feast ? pick(s, Object.keys(SALTS)) : s.who === 'pale' ? 'pale' : s.who === 'gambler' && rand(s) < 0.2 ? pick(s, Object.keys(SALTS)) : null);
  const [x, y] = at(p), dirs = [p.dir];
  if (count(s, 'rear')) dirs.push((p.dir + 2) % 4);
  if (count(s, 'cross')) dirs.push((p.dir + 1) % 4, (p.dir + 3) % 4);
  if (kind === 'great') greatShot(s, x, y, dirs, ev);
  else dirs.forEach((dir, i) => { shoot(s, x, y, dir, i === 0, round).why = i && (dir === (p.dir + 2) % 4 ? 'rear' : 'cross'); });
  ev.push({ type: 'shot', x, y, dir: p.dir, kind: round });
}

function shoot(s, x, y, dir, counts = false, kind = null) {
  const home = bound(s, 'home');
  const b = { kind, id: s.nextId++, x, y, dir, t: home ? 2.2 : 1.1, turns: home ? 8 : 2 * count(s, 'bounce'), bend: bound(s, 'horseshoe') ? 2 : 0, hit: [], counts };
  s.shots.push(b);
  return b;
}

const OVER = ['moon', 'great', 'pale', 'needle']; // these clear the hedges
const tileAt = (x, y) => { const c = Math.round(y) * W + ((Math.round(x) + W) % W); return y < -0.5 || y > H - 0.5 ? -1 : c; };

function moveShots(s, ev) {
  for (const b of s.shots) {
    if ((b.t -= DT) <= 0 && b.kind === 'ember') blast(s, b, b.x, b.y, ev); // an ember always goes off
    for (let i = 0; i < 2 && b.t > 0; i++) { // two half steps, so nothing is skipped over
      const nx = b.x + DX[b.dir] * SHOT_SPEED * DT / 2, ny = b.y + DY[b.dir] * SHOT_SPEED * DT / 2;
      if (OVER.includes(b.kind)) { // over the hedges and out of the yard
        b.x = b.round ? (nx + W) % W : nx;
        b.y = b.round ? (ny + H) % H : ny;
        if (b.round) strike(s, b, ev);
        else if (nx < -0.5 || nx > W - 0.5 || ny < -0.5 || ny > H - 0.5) b.t = 0; else strike(s, b, ev);
        continue;
      }
      if (b.bend > 0 && bend(s, b)) continue;
      if (!openCell(s, tileAt(nx + DX[b.dir] * 0.2, ny + DY[b.dir] * 0.2))) { glance(s, b, ev); continue; }
      b.x = (nx + W) % W;
      b.y = ny;
      strike(s, b, ev);
    }
  }
  s.shots = s.shots.filter((b) => b.t > 0);
}

// A shot passing an opening with one of the dead down it turns that way.
function bend(s, b) {
  const c = tileAt(b.x, b.y);
  if (c < 0 || Math.abs(b.x - xOf(c)) + Math.abs(b.y - yOf(c)) > SHOT_SPEED * DT / 4 + 0.01) return false; // only at the middle of a tile
  for (const d of [(b.dir + 1) % 4, (b.dir + 3) % 4]) {
    for (let i = 1, n = NEXT[c][d]; i <= 6 && openCell(s, n); i++, n = NEXT[n][d]) {
      if (!everyone(s).some((g) => { const [x, y] = placeOf(g); return g.hp > 0 && !b.hit.includes(g.id) && near(x, y, xOf(n), yOf(n), (g.r || 0.42) + 0.1); })) continue;
      Object.assign(b, { dir: d, x: xOf(c), y: yOf(c), bend: b.bend - 1, bent: true });
      return true;
    }
  }
  return false;
}

function glance(s, b, ev) {
  const c = tileAt(b.x, b.y);
  const ways = [(b.dir + 1) % 4, (b.dir + 3) % 4].filter((d) => c >= 0 && openCell(s, NEXT[c][d]));
  if (b.turns > 0 && ways.length) {
    b.turns--;
    b.turned = true;
    b.dir = pick(s, ways);
    b.x = xOf(c);
    b.y = yOf(c);
    return;
  }
  b.t = 0;
  if (b.kind === 'ember') blast(s, b, b.x, b.y, ev);
  else ev.push({ type: 'spent', x: b.x, y: b.y });
}

// A charm or a bond has just done something for you, so the page can show which.
const helped = (ev, id) => ev.push({ type: 'helped', id });

function strike(s, b, ev) {
  for (const g of [...s.hunters, ...s.dreads, ...(s.boss ? [s.boss] : [])]) {
    if (b.t <= 0) return;
    const [x, y] = 'size' in g ? [g.x, g.y] : at(g), r = 'size' in g ? g.r : 0.42;
    if (g.hp <= 0 || b.hit.includes(g.id) || !near(b.x, b.y, x, y, r + (b.kind === 'great' ? 0.8 : 0.18))) continue;
    b.hit.push(g.id);
    if (warded(g) && b.why === 'shards') { ev.push({ type: 'warded', x, y }); continue; } // shards are not your own shot
    if (b.counts && b.hit.length === 1) s.shotsHit++;
    if (b.why) helped(ev, b.why);
    if (b.turned) helped(ev, 'bounce');
    if (b.bent) helped(ev, 'horseshoe');
    if (b.hit.length > 1 && b.kind !== 'great' && count(s, 'pierce')) helped(ev, 'pierce');
    if (b.kind === 'great') g.hp = Math.max(1, g.hp - (g.boss && !b.counts ? 0 : 3)); // four shots' worth, and it does not stop
    else if (!count(s, 'pierce') && s.who !== 'seamstress' && b.kind !== 'moon') b.t = 0;
    const mark = s.nextId;
    echoing(b.why === 'shards', () => {
      wound(s, g, ev, b.dir);
      if (b.kind === 'ember') blast(s, b, b.x, b.y, ev);
      if (b.kind === 'storm') leap(s, b, x, y, ev);
    });
    for (let id = mark; id < s.nextId; id++) b.hit.push(id); // as with a blast: what splits out is not caught by the shot that split it
  }
}

const everyone = (s) => [...s.hunters, ...s.dreads, ...(s.boss ? [s.boss] : [])];
const placeOf = (g) => ('size' in g ? [g.x, g.y] : at(g));

// Ember salt goes off where it lands. What splits out of the blast is not caught in it.
function blast(s, b, x, y, ev, r = b.why === 'shards' ? SHARD_BLAST : BLAST, great = false) {
  if (b.why === 'shards' && !echo) { echoing(true, () => blast(s, b, x, y, ev, r, great)); return; }
  const mark = s.nextId;
  ev.push({ type: 'blast', x, y, r, great });
  for (const g of everyone(s)) {
    const [gx, gy] = placeOf(g);
    if (g.hp <= 0 || g.id >= mark || b.hit.includes(g.id) || !near(x, y, gx, gy, r + (g.r || 0.3))) continue;
    b.hit.push(g.id);
    if (warded(g)) { ev.push({ type: 'warded', x: gx, y: gy }); continue; }
    if (great) g.hp = Math.max(1, g.hp - 3);
    wound(s, g, ev, b.dir);
  }
}

// Storm salt jumps from one to the next, twice.
function leap(s, b, x, y, ev) {
  const mark = s.nextId, path = [[x, y]];
  for (let i = 0; i < 2; i++) {
    let best = null, least = LEAP;
    for (const g of everyone(s)) {
      const [gx, gy] = placeOf(g), d = Math.hypot(gx - x, gy - y);
      if (g.hp > 0 && g.id < mark && !b.hit.includes(g.id) && !warded(g) && d < least) { least = d; best = g; }
    }
    if (!best) break;
    [x, y] = placeOf(best);
    path.push([x, y]);
    b.hit.push(best.id);
    wound(s, best, ev, b.dir);
  }
  if (path.length > 1) ev.push({ type: 'leap', path });
}

// ---------------------------------------------------------------- bursting ghosts

function reward(s, base, x, y, ev, extra) {
  if (!s.feast) { s.chain++; s.vigil = vigilMax(s); } // streaks are for the nights, where they can be lost
  const mult = multOf(s), points = worth(s, s.feast ? 20 : base * mult * (given(s, 'double') ? 2 : 1));
  s.bestMult = Math.max(s.bestMult, mult);
  s.score += points;
  s.banished++;
  ev.push({ type: 'burst', x, y, points, mult, ...extra });
  if (!s.feast && s.chain % 10 === 0) crystallise(s, x, y, ev);
  if (!s.feast && !s.rung && s.chain >= 25 && bound(s, 'angelus')) s.bell = s.rung = true; // rung once the rest of this moment is over
}

// Every tenth burst in one vigil leaves a strange grain on the nearest bit of path. Not when the
// night is nearly over, or the last few grains would never run out.
function crystallise(s, x, y, ev) {
  if (s.left < 10 && !s.boss) return;
  let best = -1, least = 99;
  for (let c = 0; c < N; c++) {
    const d = Math.hypot(xOf(c) - x, yOf(c) - y);
    if (!s.wall[c] && s.grain[c] < 2 && c !== s.player.c && d < least) { least = d; best = c; }
  }
  if (best < 0) return;
  if (!s.grain[best]) s.left++;
  s.grain[best] = pick(s, Object.values(SALTS).slice(0, s.night));
  ev.push({ type: 'crystal', c: best });
}

function spill(s, x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = rand(s) * 6.283, v = 1.5 + rand(s) * 2.5;
    s.souls.push({ id: s.nextId++, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 7 });
  }
}

function wound(s, g, ev, dir = 0) {
  if (--g.hp > 0) {
    const [x, y] = 'size' in g ? [g.x, g.y] : at(g);
    g.flash = 0.12;
    ev.push({ type: g.boss ? 'bossHit' : 'chip', x, y, hp: g.hp });
    return;
  }
  if (g.boss) return fellBoss(s, g, ev);
  if ('size' in g) return splitDread(s, g, ev, dir);
  const [x, y] = at(g);
  s.hunters.splice(s.hunters.indexOf(g), 1);
  if (g.gild) return gilt(s, g, x, y, ev);
  reward(s, g.good ? 300 : 100, x, y, ev, { ghost: g.type, good: g.good });
  giveHat(s, g, x, y, ev);
  spill(s, x, y, 3 + Math.min(6, Math.ceil((g.ate || 0) / 4))); // what a gleaner ate comes back as souls
  if (g.ate) { s.score += worth(s, 20 * g.ate); ev.push({ type: 'gleaned', x, y, n: g.ate }); }
  shards(s, x, y);
  bury(s, g.type, returnIn(s));
}

// Shards come only from what your own shots bring down: what the shards themselves (or a blast, or the
// whole yard bursting) bring down sheds none, or one shot could empty the yard.
let echo = false;
const echoing = (yes, then) => { const was = echo; echo = was || yes; try { then(); } finally { echo = was; } };
function shards(s, x, y) {
  if (count(s, 'shards') && !echo) for (let d = 0; d < 4; d++) if (openCell(s, tileAt(x, y))) shoot(s, Math.round(x), Math.round(y), d, false, bound(s, 'meal') ? 'ember' : null).why = 'shards';
}

export const BORN = 1.5;
function splitDread(s, g, ev, dir) {
  s.dreads.splice(s.dreads.indexOf(g), 1);
  // What the Hollow King breathes out is thin stuff, so that sparing him is never the way to score.
  reward(s, g.thin ? 10 : DREAD[g.size].points, g.x, g.y, ev, { ghost: 'dread', size: g.size });
  spill(s, g.x, g.y, g.thin ? 1 : DREAD[g.size].souls);
  if (g.size > 1) shards(s, g.x, g.y);
  if (g.size === 1) return giveHat(s, g, g.x, g.y, ev);
  for (const side of [-1, 1]) { // the halves fly apart across the line of the shot
    const a = Math.atan2(DY[dir], DX[dir]) + side * (0.7 + rand(s) * 0.7);
    const half = addDread(s, g.size - 1, g.x, g.y, a, false, Boolean(g.hat) && side < 0);
    if (g.hat && side < 0) half.hat = g.hat; // one half keeps it, down to the last wisp
    if (half) half.born = s.time + BORN; // fresh halves are only mist for a moment: you shot it, you should not die of it
  }
}

// Whatever ended your last run comes back wearing your hat. Burst it and the hat, a life, is yours.
function wearHat(s, g, type) {
  if (s.grudge?.type !== type || s.hunters.some((h) => h.hat)) return;
  g.hat = s.grudge.who;
  if (!('size' in g)) g.hp++;
}
function giveHat(s, g, x, y, ev) {
  if (!g.hat) return;
  s.grudge = null;
  life(s, ev);
  spill(s, x, y, 5);
  ev.push({ type: 'hat', x, y, who: g.hat });
}

function gilt(s, g, x, y, ev) {
  const wakes = pick(s, Object.keys(WAKES));
  reward(s, 1000, x, y, ev, { ghost: g.type, gild: true });
  spill(s, x, y, 12);
  ev.push({ type: 'gilt', x, y, wakes });
  bury(s, g.type, returnIn(s));
  wake(s, wakes, ev);
}

function burstAll(s, ev) {
  echoing(true, () => {
    for (const g of s.hunters.slice()) if (warded(g)) ev.push({ type: 'warded', x: at(g)[0], y: at(g)[1] }); else { g.hp = 1; wound(s, g, ev); }
    for (const g of s.dreads.slice()) { g.size = 1; g.hp = 1; wound(s, g, ev); }
    if (s.boss) { s.boss.hp = Math.max(1, s.boss.hp - 7); wound(s, s.boss, ev); }
  });
}

// ---------------------------------------------------------------- the dead

function farEdge(s) {
  const side = randInt(s, 4);
  return [side < 2 ? side * (W - 1) : rand(s) * W, side < 2 ? rand(s) * 8 : 0];
}

function addDread(s, size, x, y, angle = rand(s) * 6.283, thin = false, must = false) {
  if (s.dreads.length > 26 && !must) return null;
  const v = DREAD[size].speed * (0.68 + rand(s) * 0.3 + s.night * 0.04);
  s.dreads.push({ id: s.nextId++, size, r: DREAD[size].r, x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, hp: 1, flash: 0, thin });
  return s.dreads.at(-1);
}

// Hunters climb out of the ground well away from you, and the ground glows first.
function bury(s, type, wait) { s.graves.push({ type, wait, c: -1, t: RISE }); }

function tendGraves(s, ev) {
  for (const g of s.graves.slice()) {
    if (g.c < 0) {
      if ((g.wait -= DT) > 0) continue;
      const far = flood(s.wall, s.player.c), spots = [];
      for (let c = 0; c < N; c++) if (far[c] >= 10) spots.push(c);
      g.c = spots.length ? pick(s, spots) : START;
      ev.push({ type: 'stir', c: g.c, ghost: g.type });
    }
    if ((g.t -= DT) > 0) continue;
    s.graves.splice(s.graves.indexOf(g), 1);
    const dir = [0, 1, 2, 3].find((d) => openCell(s, NEXT[g.c][d]));
    s.hunters.push({ id: s.nextId++, type: g.type, c: g.c, dir, p: 0, hp: GHOSTS[g.type].hp + (s.night > 10 ? Math.floor((s.night - 8) / 3) : 0), flash: 0 }); // past the tenth night they come back harder
    const h = s.hunters.at(-1);
    if (s.night > LAST_NIGHT && !GHOSTS[g.type].harmless && (s.moon === 'red' || rand(s) < Math.min(0.55, 0.2 + 0.04 * (s.night - LAST_NIGHT - 1)))) h.good = pick(s, GOODS);
    wearHat(s, h, g.type);
    gild(s, h);
    ev.push({ type: 'rise', c: g.c, ghost: g.type, good: h.good, gild: Boolean(h.gild) });
  }
}

// Now and then one of the dead rises gilded: it flees, it cannot hurt you, and it sinks again soon.
// Catch it or shoot it for a fortune. Rolled on its own seed, so no yard changes because of it.
export const GILD = { from: 2, odds: 18, t: 14 };
function gild(s, h) {
  if (h.good || h.hat || GHOSTS[h.type].harmless || h.type === 'watcher' || s.feast || s.boss || s.gildNight === s.night || s.night < GILD.from) return;
  if ((hashSeed(`${s.seed} gild ${s.night} ${h.id}`) >>> 0) % GILD.odds) return;
  s.gildNight = s.night;
  h.gild = GILD.t;
  h.hp = 1;
}

// Past the tenth night some of the dead rise wearing charms of their own. Warded: blasts, shards,
// sparks and bells pass them by, so only a shot of yours will do. Swift: quicker. Shrouded: unseen
// until close. Each is worth three times as much.
export const GOODS = ['ward', 'swift', 'shroud'];
const warded = (g) => g.good === 'ward';

// Nobody may leave the last grain lying and live off the yard: long nights quicken the dead.
export const lateAt = (s) => (s.boss?.type === 'sexton' ? 170 : 110);
const haste = (s) => Math.min(1.7, 1 + 0.012 * Math.max(0, s.time - lateAt(s)));

function moveHunters(s, ev) {
  const base = Math.min(5.6, 2.75 + 0.33 * s.night) * haste(s) * (daring(s, 'fleet') ? 1.15 : 1) * (s.moon === 'blood' ? 1.12 : 1), low = s.left < s.total * 0.25;
  for (const g of s.hunters) {
    g.flash = Math.max(0, g.flash - DT);
    let v = base * GHOSTS[g.type].speed * (g.hat ? 1.08 : 1) * (g.good === 'swift' ? 1.2 : 1) * (g.gild ? 0.8 : 1) * (s.dealt ? 1.15 : 1);
    if (g.type === 'hound' && low) v *= 1.14;
    if (g.type === 'watcher') {
      const was = g.awake;
      g.awake = s.fear <= 0 && sees(s, g);
      if (g.awake) v = base * 1.3;
      if (g.awake && !was) ev.push({ type: 'spot', c: g.c });
    }
    if (s.fear > 0) v *= 0.55;
    if (s.slow > 0) v *= 0.6;
    if (isGate(g.c, g.dir)) v *= 0.7;
    run(s, g, v * DT, (a) => choose(s, a));
    if (g.gild && (g.gild -= DT) <= 0) g.sunk = true;
    if (g.type === 'gleaner' && s.grain[g.c] === 1 && s.left > 1) { s.grain[g.c] = 0; s.left--; g.ate = (g.ate || 0) + 1; ev.push({ type: 'glean', c: g.c, n: g.ate }); } // never the last grain
  }
}

// A gilded one not caught in time goes back into the ground, gold and all.
function sinkGilded(s, ev) {
  for (const g of s.hunters.filter((h) => h.sunk)) {
    s.hunters.splice(s.hunters.indexOf(g), 1);
    const [x, y] = at(g);
    ev.push({ type: 'gildGone', x, y });
    bury(s, g.type, returnIn(s));
  }
}

function moveDreads(s) {
  if ((s.drift -= DT) <= 0) {
    const [x, y] = farEdge(s), [px, py] = at(s.player);
    if (near(x, y, px, py, 5)) s.drift = DT; // never on top of you: look for another gap in the fence
    else {
      s.drift = s.feast ? 0.7 : driftWait(s);
      if (s.dreads.length < (s.feast ? 12 : 3 + s.night)) addDread(s, rand(s) < 0.55 ? 3 : 2, x, y);
    }
  }
  for (const g of s.dreads) {
    g.flash = Math.max(0, g.flash - DT);
    const k = s.fear > 0 ? 0.5 : 1;
    g.x = wrap(g.x + g.vx * DT * k, W);
    g.y += g.vy * DT * k; // the top and bottom are fence: a dread turns back there rather than coming out of nowhere at the far side
    if ((g.y < 0 && g.vy < 0) || (g.y > H - 1 && g.vy > 0)) g.vy = -g.vy;
  }
}
const wrap = (v, size) => (v < -0.5 ? v + size : v >= size - 0.5 ? v - size : v);

// ---------------------------------------------------------------- bosses

function raiseBoss(s, type) {
  const hp = Math.round((GHOSTS[type].boss + 8 * Math.floor((s.night - 1) / 10)) * (s.dark >= 5 ? 1.5 : 1));
  s.boss = { id: s.nextId++, boss: true, type, size: 4, r: 1.35, x: 8, y: 3, vx: 0, vy: 0, hp, max: hp, flash: 0, act: 4 };
}

export const INHALE = 0.7;
function moveBoss(s, ev) {
  const b = s.boss;
  if (!b) return;
  b.flash = Math.max(0, b.flash - DT);
  const [px, py] = at(s.player), d = Math.hypot(px - b.x, py - b.y) || 1, pull = s.fear > 0 ? -1.6 : 1.7;
  b.vx += (px - b.x) / d * pull * DT;
  b.vy += (py - b.y) / d * pull * DT;
  if (b.type === 'banshee') return keen(s, b, ev);
  const v = Math.hypot(b.vx, b.vy), top = 1.9 + 0.8 * (1 - b.hp / b.max);
  if (v > top) { b.vx *= top / v; b.vy *= top / v; }
  b.x = Math.min(W - 1, Math.max(0, b.x + b.vx * DT));
  b.y = Math.min(H - 1, Math.max(0, b.y + b.vy * DT));
  if (b.type === 'king' && b.act > INHALE && b.act - DT <= INHALE) ev.push({ type: 'inhale', x: b.x, y: b.y }); // he swells before he breathes
  if ((b.act -= DT) > 0) return;
  b.act = b.type === 'king' ? 3.6 : 6;
  if (b.type === 'sexton' && s.hunters.length + s.graves.length < 4) { bury(s, pick(s, ['hound', 'shade', 'gnawer']), 0); ev.push({ type: 'dig', x: b.x, y: b.y }); }
  if (b.type === 'king') { for (let i = 0; i < 4; i++) { const w = addDread(s, 1, b.x, b.y, i * 1.571 + rand(s), true); if (w) w.born = s.time + 0.6; } ev.push({ type: 'breath', x: b.x, y: b.y }); }
}

// She drifts after you, then stops to draw breath with her row and column lit, then wails down both:
// anyone in line is caught. Quicker to wail once she is hurt.
function keen(s, b, ev) {
  const [px, py] = at(s.player), d = Math.hypot(px - b.x, py - b.y) || 1, still = b.act < WIND || b.cry > 0;
  b.vx += (px - b.x) / d * (s.fear > 0 ? -1.6 : 1.4) * DT;
  b.vy += (py - b.y) / d * (s.fear > 0 ? -1.6 : 1.4) * DT;
  const v = Math.hypot(b.vx, b.vy), top = still ? 0.25 : 1.7;
  if (v > top) { b.vx *= top / v; b.vy *= top / v; }
  b.x = Math.min(W - 1, Math.max(0, b.x + b.vx * DT));
  b.y = Math.min(H - 1, Math.max(0, b.y + b.vy * DT));
  if (b.cry > 0) {
    b.cry -= DT;
    if (s.player.safe <= 0 && s.fear <= 0 && (Math.abs(px - b.lx) < CRY_REACH || Math.abs(py - b.ly) < CRY_REACH)) caught(s, 'banshee', ev);
    return;
  }
  const was = b.act;
  if ((b.act -= DT) < WIND && was >= WIND) ev.push({ type: 'keen', x: b.x, y: b.y });
  if (b.act > 0) return;
  b.act = b.hp > b.max / 2 ? 5 : 3.8;
  b.cry = CRY; b.lx = b.x; b.ly = b.y; // where it goes is where she stood when it began
  ev.push({ type: 'wail', x: b.x, y: b.y });
}

function fellBoss(s, b, ev) {
  s.boss = null;
  reward(s, 2000 * (b.type === 'king' ? 2 : 1), b.x, b.y, ev, { ghost: b.type });
  spill(s, b.x, b.y, 16);
  burstAll(s, ev);
  s.graves = [];
  s.sweep = 3; // a moment to gather the souls, then dawn, however much salt is left
  s.player.safe = 4;
  giveHat(s, b, b.x, b.y, ev);
  ev.push({ type: 'bossDown', x: b.x, y: b.y, ghost: b.type });
}

// On a boss night the yard does not stay picked clean, so you can always reload.
function regrow(s) {
  if (!s.boss || rand(s) > DT * 5) return;
  const c = randInt(s, N);
  if (!s.wall[c] && !s.grain[c] && c !== s.player.c) { s.grain[c] = 1; s.left++; }
}

// ---------------------------------------------------------------- souls, relics, the lantern

function gatherSouls(s, ev) {
  const [px, py] = at(s.player), reach = 1.9 + 1.5 * count(s, 'magnet');
  for (const o of s.souls) {
    o.t -= DT;
    o.vx *= 0.95;
    o.vy *= 0.95;
    const dx = px - o.x, dy = py - o.y, d = Math.hypot(dx, dy) || 1;
    if (d < reach) { o.vx += (dx / d) * 1.6; o.vy += (dy / d) * 1.6; }
    o.x = Math.min(W - 1, Math.max(0, o.x + o.vx * DT));
    o.y = Math.min(H - 1, Math.max(0, o.y + o.vy * DT));
    if (d > 0.5) continue;
    o.t = 0;
    s.vigil = Math.max(s.vigil, vigilMax(s) * 0.75);
    const points = worth(s, 25 * multOf(s));
    s.score += points;
    pinch(s, ev);
    ev.push({ type: 'soul', x: o.x, y: o.y, points });
  }
  s.souls = s.souls.filter((o) => o.t > 0);
}

const given = (s, gift) => s.gift?.[gift] > 0;
const TILL_DAWN = 9999;
export function wake(s, what, ev) {
  s.gift ??= {};
  if (what === 'fill') s.ammo = Math.max(s.ammo, ammoMax(s));
  else if (what === 'great') s.packed = packSize(s);
  else if (what === 'strange') s.strange = { kind: pick(s, Object.keys(SALTS)), n: 10 };
  else if (what === 'streak') { s.chain = Math.max(s.chain + 12, 12); s.vigil = vigilMax(s) + 3; }
  else if (what === 'toll') burstAll(s, ev);
  else if (what === 'safe') s.player.safe = Math.max(s.player.safe, 8);
  else if (what === 'freeze') { s.gift.freeze = 5; s.player.safe = Math.max(s.player.safe, 1); } // or whoever is already on top of you would still have you
  else s.gift[what] = { hide: 12 }[what] || TILL_DAWN;
}

function chooseRelic(s) {
  const known = Object.keys(RELICS).filter((id) => RELICS[id].from <= s.night + 1);
  const missing = known.filter((id) => s.wanted?.includes(id));
  return pick(s, missing.length && rand(s) < 0.65 ? missing : known);
}

function tendRelic(s, ev) {
  if (!s.relic) {
    if (!s.relicDue || s.left > s.total * 0.6) return;
    const id = RELICS[s.relicDue] ? s.relicDue : chooseRelic(s); // older saves only say that one is due
    s.relicDue = 0;
    const gates = [];
    for (let y = 0; y < H; y++) if (!s.wall[y * W]) gates.push(y * W);
    s.relic = { id, c: pick(s, gates), dir: 1, p: 0, t: 15 };
    ev.push({ type: 'relicOut', c: s.relic.c, id: s.relic.id });
    return;
  }
  const r = s.relic;
  run(s, r, 2.3 * DT, (a) => {
    const ways = [0, 1, 2, 3].filter((d) => d !== (a.dir + 2) % 4 && openCell(s, NEXT[a.c][d]));
    return ways.length ? pick(s, ways) : (a.dir + 2) % 4;
  });
  const [x, y] = at(r), [px, py] = at(s.player);
  if (near(x, y, px, py, 0.75)) {
    const wakes = s.wanted?.includes(r.id) ? null : RELICS[r.id].wakes;
    const points = worth(s, 600 * s.night);
    s.score += points;
    s.relics.push(r.id);
    s.relic = null;
    ev.push({ type: 'relic', id: r.id, x, y, points, wakes });
    if (wakes) wake(s, wakes, ev);
    if (count(s, 'toll')) { ev.push({ type: 'toll' }); helped(ev, 'toll'); burstAll(s, ev); }
  } else if ((r.t -= DT) <= 0) { s.relic = null; ev.push({ type: 'relicGone', x, y }); }
}

export function lanterns(s) {
  const far = bound(s, 'procession') ? 1 : 0, n = count(s, 'lantern') + (given(s, 'lamp') ? 1 : 0) + far, [px, py] = at(s.player);
  return Array.from({ length: n }, (_, i) => {
    const a = s.time * 4.2 + (i * 6.283) / n;
    const r = i >= n - far ? 2.7 : 1.5;
    return [px + Math.cos(a) * r, py + Math.sin(a) * r];
  });
}

function burnLanterns(s, ev) {
  for (const [x, y] of lanterns(s)) {
    for (const g of [...s.hunters, ...s.dreads, ...(s.boss ? [s.boss] : [])]) {
      const [gx, gy] = 'size' in g ? [g.x, g.y] : at(g);
      if (g.hp <= 0 || s.time < (g.burnt || 0) || !near(x, y, gx, gy, ('size' in g ? g.r : 0.4) + 0.15)) continue;
      g.burnt = s.time + 0.6;
      if (count(s, 'lantern')) helped(ev, 'lantern');
      wound(s, g, ev);
    }
  }
}

// ---------------------------------------------------------------- being caught

function touch(s, ev) {
  const p = s.player, [px, py] = at(p);
  p.safe = Math.max(0, p.safe - DT);
  // Whatever is on top of you while you cannot be caught must part from you before it can catch you:
  // no grace runs out with you standing inside the thing.
  const frozen = given(s, 'freeze');
  for (const g of s.hunters.slice()) {
    const [x, y] = at(g);
    if (!near(x, y, px, py, 0.62)) { g.spare = false; continue; }
    if (GHOSTS[g.type].harmless || g.gild) { g.hp = 1; wound(s, g, ev, p.dir); continue; } // caught by you, not you by it
    if (s.fear > 0) { devour(s, g, x, y, ev); continue; }
    if (p.safe > 0 || frozen || g.spare) { g.spare = true; continue; }
    return caught(s, g.type, ev);
  }
  for (const g of s.dreads.slice()) {
    if (!near(g.x, g.y, px, py, g.r + 0.12)) { g.spare = false; continue; } // forgiving: the edges of a dread are only mist
    if (s.fear > 0) { g.hp = 1; wound(s, g, ev, p.dir); continue; }
    if (p.safe > 0 || frozen || g.spare || s.time < (g.born || 0)) { g.spare = true; continue; }
    return caught(s, 'dread', ev);
  }
  if (s.boss && p.safe <= 0 && !frozen && near(s.boss.x, s.boss.y, px, py, s.boss.r)) caught(s, s.boss.type, ev);
}

function devour(s, g, x, y, ev) {
  s.hunters.splice(s.hunters.indexOf(g), 1);
  s.eaten++;
  reward(s, 100 * 2 ** Math.min(s.eaten, 5), x, y, ev, { ghost: g.type, devoured: s.eaten });
  giveHat(s, g, x, y, ev);
  spill(s, x, y, 3);
  bury(s, g.type, returnIn(s));
}

function caught(s, type, ev) {
  const candle = bound(s, 'window') && !s.spared ? s.grain.indexOf(2) : -1;
  if (candle >= 0) {
    s.spared = true;
    s.grain[candle] = 0;
    s.player.safe = 3;
    ev.push({ type: 'spared', c: candle });
    helped(ev, 'window');
    return;
  }
  s.hp--;
  if (s.omen && !s.hurtTonight) ev.push({ type: 'dareLost' });
  if (s.clean >= 2) ev.push({ type: 'chainLost', n: s.clean, pay: cleanPay(s.clean + 1) });
  s.clean = 0;
  s.hurtTonight = true;
  s.killer = type;
  s.phase = 'dying';
  s.clock = 1.3;
  s.shots = [];
  ev.push({ type: 'caught', ghost: type, hp: s.hp });
}

// ---------------------------------------------------------------- the clock

export function tick(s, input) {
  const ev = [];
  if (s.phase === 'ready') {
    if (lean(s, input.dir)) passOn(s, ev);
    return ev;
  }
  if (s.phase === 'dying' || s.phase === 'clear') {
    if ((s.clock -= DT) <= 0) passOn(s, ev);
    return ev;
  }
  if (s.phase !== 'play') return ev;
  if (s.feast) { feast(s, input, ev); return ev; }
  if (s.below) { below(s, input, ev); return ev; }
  s.time += DT;
  if (!s.late && s.time > lateAt(s)) { s.late = true; ev.push({ type: 'late' }); }
  s.scatter = !s.boss && s.time % 24 < Math.max(1.5, 5 - 0.35 * s.night);
  s.slow = Math.max(0, s.slow - DT);
  movePlayer(s, input, ev);
  fire(s, input, ev);
  moveShots(s, ev);
  for (const g in s.gift) s.gift[g] -= DT;
  if (!given(s, 'freeze')) {
    moveHunters(s, ev);
    sinkGilded(s, ev);
    if (s.yard) tendYard(s, ev);
    moveDreads(s);
    moveBoss(s, ev);
  }
  if (count(s, 'lantern') || given(s, 'lamp')) burnLanterns(s, ev);
  if (s.trail.length) burnTrail(s, ev);
  if (s.bell) { s.bell = false; ev.push({ type: 'toll' }); helped(ev, 'angelus'); burstAll(s, ev); }
  if (s.left > 0 || s.boss) touch(s, ev); // whoever takes the last of the salt has won the night
  if (s.phase !== 'play') return ev;
  gatherSouls(s, ev);
  tendRelic(s, ev);
  tendJackdaw(s, ev);
  tendPit(s, ev);
  tendGraves(s, ev);
  regrow(s);
  scrape(s, ev);
  if (s.fear > 0 && (s.fear -= DT) <= 0) { s.fear = 0; ev.push({ type: 'fearOver' }); }
  if (s.vigil > 0 && (s.vigil -= DT) <= 0) { const mult = multOf(s); s.vigil = 0; s.chain = 0; ev.push({ type: 'vigilOver', mult }); }
  if (s.extras < EXTRA.length && s.score >= worth(s, EXTRA[s.extras])) { s.extras++; ev.push({ type: 'extra' }); life(s, ev); }
  if (s.sweep > 0 && (s.sweep -= DT) <= 0) s.left = 0;
  if (s.last >= 0) s.watch = (s.watch || 0) + DT;
  if (s.left === 1 && !s.boss && !(s.last >= 0)) { s.watch = 0; s.last = s.grain.findIndex(isSalt); ev.push({ type: 'last', c: s.last }); }
  if (s.left <= 0 && !s.boss) {
    bang(s, ev);
    endNight(s, ev);
  }
  return ev;
}

// The last grain takes everything with it. The hat is not won that way: whoever has it will be back.
function bang(s, ev) {
  for (const g of [...s.hunters, ...s.dreads]) g.hat = null;
  ev.push({ type: 'bang', c: s.last >= 0 ? s.last : s.player.c });
  if (s.daw) downDaw(s, ev); // the last grain brings the jackdaw down too, and what it holds
  burstAll(s, ev);
}

// One more life, or once there are MAX_LIVES, its worth in points.
export function life(s, ev) {
  if (s.hp < MAX_LIVES) { s.hp++; return; }
  const points = worth(s, 2500 * Math.max(1, s.night));
  s.score += points;
  ev?.push({ type: 'spare', points });
}

// A corner candle left unlit is worth something at dawn, so lighting one is a choice.
function endNight(s, ev) {
  const unlit = s.grain.filter((g) => g === 2).length;
  const won = s.omen && !s.hurtTonight ? s.omen.prize : null;
  if (won === 'life') life(s, ev);
  if (won === 'charm') s.picks = (s.picks || 1) + 1;
  if (!s.hurtTonight) s.clean = (s.clean || 0) + 1;
  const pay = s.hurtTonight ? 1 : cleanPay(s.clean);
  const bonus = worth(s, (200 * s.night + (s.hurtTonight ? 0 : 500) + 10 * s.ammo + 250 * unlit) * pay);
  s.grain = s.grain.map(() => 0);
  s.score += bonus;
  s.phase = 'clear';
  s.clock = 1.6;
  s.shots = [];
  ev.push({ type: 'dawn', night: s.night, bonus, unlit, unhurt: !s.hurtTonight, clean: s.hurtTonight ? 0 : s.clean, pay, dare: won });
}

function passOn(s, ev) {
  if (s.phase === 'ready') { s.player.want = s.lean; if (!s.player.p) s.player.dir = s.lean; s.phase = 'play'; ev.push({ type: 'go' }); return; }
  if (s.phase === 'dying') {
    if (s.hp <= 0) { s.phase = 'dead'; ev.push({ type: 'dead' }); return; }
    for (const g of s.hunters) bury(s, g.type, 0.4 + rand(s) * 2); // everyone back to their corners
    s.hunters = [];
    s.graves.forEach((g) => { g.c = -1; g.t = RISE; });
    ready(s);
    const [px, py] = at(s.player);
    for (const g of s.dreads) if (near(g.x, g.y, px, py, 4)) g.y = wrap(g.y + H / 2, H);
    if (s.boss) { s.boss.x = 8; s.boss.y = 3; s.boss.vx = s.boss.vy = 0; }
    return;
  }
  if (feastAfter(s.night) && !s.feast) return startFeast(s, ev);
  reseed(s, 'dawn');
  s.offer = dealCharms(s);
  const dares = Object.keys(DARES).filter((id) => !s.curses?.includes(id));
  s.dare = s.night >= 2 && !bossFor(s.night + 1) && dares.length ? { id: pick(s, dares), prize: pick(s, Object.keys(PRIZES)) } : null;
  s.phase = s.night === LAST_NIGHT && !s.endless ? 'won' : 'charm';
  ev.push({ type: s.phase }); // the page opens its panels on events, so every change of phase has one
}

// Charms that keep growing if pushed past their limit, and how far.
const TEMPERS = ['quick', 'boots', 'lantern', 'wick', 'rosary', 'brine', 'pouch'];
export const PAST = 2;
// Rewards sit below the charms at every dawn and are never worn, so taking one never costs a charm.
// Taking one never uses it up. Salt joins them after the tenth night.
export const REWARDS = ['mend', 'purse', 'salt'];
// Nights in a row not caught: each one raises the dawn's pay by half, up to four times at seven.
export const cleanPay = (n) => 1 + 0.5 * (Math.min(Math.max(n, 1), 7) - 1);
export const purse = (s) => worth(s, 1000 * Math.max(1, s.night));
// Mending is offered only when lives run low: taken every time it costs the charms a run needs
// (bots that mended whenever hurt won a tenth as often).
export const MEND_BELOW = 3;
const rewardsFor = (s) => REWARDS.filter((id) => (id === 'mend' ? s.hp < MEND_BELOW : id === 'salt' ? s.night >= LAST_NIGHT : true));
export const lateGift = (id) => id.includes(':') || REWARDS.includes(id);
// Whether a place at dawn can still be taken: cards keep their places, and what was taken stays shown.
export const isOpen = (s, id) => s.offer.includes(id) && (REWARDS.includes(id) || (!s.taken?.includes(id) && (lateGift(id) || count(s, id) < CHARMS[id].max)));
const useless = (s, id) => Boolean(keeperOf(s).skips?.includes(id)); // this keeper's gun does it already

// Three to choose from. A charm unlocked tonight is always among them.
function dealCharms(s) {
  const able = (id) => count(s, id) < CHARMS[id].max && !useless(s, id);
  const fresh = (s.fresh || []).filter(able), rest = shuffle(s, s.deck).filter((id) => able(id) && !fresh.includes(id));
  const all = [...fresh, ...rest], mate = all.findIndex((id, i) => i > 2 && wouldBind(s, id).length);
  if (mate > 0 && rand(s) < 0.5) all.splice(2, 0, ...all.splice(mate, 1)); // half the time, something that binds turns up
  // Once the run is past its tenth night, one place always holds an omen, and the rewards follow the
  // three places. Places the charms cannot fill go to charms tempered past their limit.
  const late = s.night >= LAST_NIGHT;
  const omens = late ? Object.keys(DARES).filter((id) => !s.curses?.includes(id)) : [];
  const deal = all.slice(0, omens.length ? 2 : 3);
  const temper = shuffle(s, TEMPERS.filter((id) => count(s, id) >= CHARMS[id].max && count(s, id) < CHARMS[id].max + PAST && !useless(s, id)));
  for (const id of temper) if (deal.length + (omens.length ? 1 : 0) < 3) deal.push(`temper:${id}`);
  if (omens.length) deal.push(`omen:${pick(s, omens)}`);
  return [...deal, ...rewardsFor(s)];
}

export function unlock(s, id) {
  if (s.deck.includes(id)) return;
  s.deck.push(id);
  if (!useless(s, id)) s.fresh = [...(s.fresh || []), id];
}

export const wornCount = (s) => Object.values(s.charms).filter((n) => n > 0).length;
// A charm not yet worn, when there is no room left for one.
export const needsRoom = (s, id) => Boolean(id) && !lateGift(id) && !count(s, id) && wornCount(s) >= CHARM_ROOM;

// Takes what was chosen at dawn. A new charm with no room for it needs one that is worn to make way.
export function takeCharm(s, id, drop = null) {
  if (s.phase !== 'charm' || (id && !isOpen(s, id))) return false;
  if (needsRoom(s, id)) {
    if (!drop || !count(s, drop)) return false;
    delete s.charms[drop];
  }
  const great = greatReady(s);
  const [kind, what] = id ? id.split(':') : [], got = kind === 'temper' ? what : id && !lateGift(id) ? id : null;
  if (kind === 'omen') s.curses = [...(s.curses || []), what];
  else if (id === 'mend') life(s);
  else if (id === 'purse') s.score += purse(s);
  else if (id === 'salt') { s.ammo = Math.max(s.ammo, ammoMax(s)); s.packed = packSize(s); }
  else if (got) s.charms[got] = count(s, got) + 1;
  s.fresh = (s.fresh || []).filter((f) => !s.offer.includes(f));
  if (got === 'pouch') { s.ammo += 6; s.packed = great ? packSize(s) : Math.min(s.packed || 0, packSize(s) - 1); }
  s.ammo = Math.min(s.ammo, ammoMax(s)); // in case a pouch was let go
  if (id) s.taken = [...(s.taken || []), id];
  if (id && (s.picks = (s.picks || 1) - 1) > 0 && s.offer.some((o) => isOpen(s, o))) return true; // a dare won: one more
  s.picks = 1;
  s.taken = [];
  s.omen = s.dare?.on ? s.dare : null;
  s.dare = null;
  startNight(s);
  return true;
}

// After the Hollow King falls the keeper may stay on, for as long as they last.
export function keepVigil(s) {
  if (s.phase !== 'won') return false;
  s.endless = true;
  s.phase = 'charm';
  return true;
}
