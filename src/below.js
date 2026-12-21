// What is under the yard. Now and then the ground gives way, and whoever steps in plays an older game
// for a prize. Clear it and another, harder wave comes, until the keeper is beaten. The first clear
// wins the prize, the third a life, the fifth the prize again. The yard holds still until they climb out. Losing costs nothing.
import { UP, RIGHT, DOWN, LEFT, xOf, yOf, flood } from './maze.js';
import { rand, randInt, pick, shuffle } from './rng.js';
import { DT, at, worth, holdStill, ammoMax, bossFor, life, wake } from './engine.js';

export const ROOMS = {
  ranks: { name: 'The Ranks', rule: 'Move, fire. Let none reach you.' },
  lock:  { name: 'The Bone Lock', rule: 'Up and down change a bone. Fire moves on.' },
  worm:  { name: 'The Worm', rule: 'Fire upward. Cut the worm to nothing.' },
  ossuary: { name: 'The Ossuary', rule: 'Keep the skull up. Break every bone.' },
  ferry: { name: 'The Ferry', rule: 'Hop the road, ride the coffins. Fill every mooring.' },
};
export const FLOOR = 15.8;       // where the keeper stands in the ranks
export const BONES = 6, SLOTS = 4, TRIES = 5;
// Each lock is harder than the last, but never a lottery: four tries are always enough for a sharp eye.
// What grows is the heap of bones to choose from. Bones and tries, by wave.
export const lockSize = (wave) => [[6, 5], [6, 4], [7, 4]][wave - 1] || [8, 4];
export const FALL = 0.6;         // seconds of falling before the room is there
export const REACH = 14.6;       // the dead have you when they come this low
const CLOSE = FLOOR - 4;         // dead this low drop nothing: a bone from that near could not be dodged
const COLS = 8, ROWS = 4;

// ---------------------------------------------------------------- the hole

// Settled at dusk: whether tonight has a sinkhole. The second night always has one, so a new player meets the rooms below early.
export const pitTonight = (s) => s.night > 1 && !bossFor(s.night) && (rand(s) < 0.4 || !s.pits);

// Settled at dusk too: on some nights one walk through a side gate (the first, second or third)
// ends somewhere else. 0 for none.
export const gateTonight = (s) => (s.night > 1 && !bossFor(s.night) && rand(s) < 0.35 ? 1 + randInt(s, 3) : 0);
const ROOM_KINDS = Object.keys(ROOMS);
const MAKE = { ranks: newRanks, worm: newWorm, ossuary: newOssuary, lock: newLock, ferry: newFerry }; // each room's next wave

export function tendPit(s, ev) {
  if (s.noRooms) { s.crossed = false; return; } // switched off for testing the yard alone
  if (s.crossed) {
    s.crossed = false;
    if (s.gateDue && !s.feast && --s.gateDue === 0) {
      s.trips = (s.trips || 0) + 1;
      fallIn(s, ROOM_KINDS[(Math.abs(s.seed | 0) + s.trips + 1) % ROOM_KINDS.length], ev, 'gate');
      return;
    }
  }
  if (!s.pit) {
    if (!s.pitDue || s.left > s.total * 0.75 || s.left < 12) return;
    const far = flood(s.wall, s.player.c), spots = [...far.keys()].filter((c) => far[c] >= 4 && far[c] <= 8 && s.grain[c] !== 2 && xOf(c) > 0 && xOf(c) < 16);
    if (!spots.length) return;
    s.pitDue = false;
    s.pits = (s.pits || 0) + 1;
    s.pit = { c: pick(s, spots), t: 20, age: 0, kind: ROOM_KINDS[(Math.abs(s.seed | 0) + s.pits) % ROOM_KINDS.length] };
    ev.push({ type: 'pit', c: s.pit.c });
    return;
  }
  const p = s.pit, [x, y] = at(s.player);
  p.age += DT;
  if ((p.t -= DT) <= 0) { s.pit = null; ev.push({ type: 'pitShut', c: p.c }); return; }
  if (p.age > 0.7 && Math.hypot(x - xOf(p.c), y - yOf(p.c)) < 0.4) fallIn(s, p.kind, ev);
}

export function fallIn(s, kind, ev, how = 'pit') {
  s.pit = null;
  s.shots = [];
  s.below = { kind, how, age: -FALL, wait: true, over: null, clock: 0, held: true, was: null, wave: 1, tally: 0, rest: 0, hat: true };
  Object.assign(s.below, MAKE[kind](s, s.below));
  ev.push({ type: 'fall', kind, how });
}

// How hard a wave is: the night (past the fourth, only half of each), then two steps more for each wave
// already cleared. The first wave is the prize: it must stay winnable on a late night.
const hardOf = (s, b) => Math.min(s.night, 2 + s.night / 2, 8) + 2 * (b.wave - 1);

// The wall, the ranks, the worm or the lock is gone: a breath, your hat back, then the next.
function cleared(b, ev) {
  b.rest = 1.6;
  ev.push({ type: 'wave', kind: b.kind, how: b.how, n: b.wave, tally: b.tally });
}

// One sixtieth of a second underground.
export function below(s, input, ev) {
  const b = s.below, was = b.age;
  b.age += DT;
  if (b.age < 0) return;
  if (was < 0) ev.push({ type: 'land', kind: b.kind, how: b.how });
  if (b.over) { if ((b.clock -= DT) <= 0) climb(s, ev); return; }
  if (b.rest > 0) {
    if ((b.rest -= DT) > 0) return;
    b.wave++;
    b.hat = true;
    Object.assign(b, MAKE[b.kind](s, b));
    ev.push({ type: 'waveOn', kind: b.kind, n: b.wave });
  }
  const press = presses(b, input);
  if (b.wait) { // nothing down here moves until you do
    if (press.dir < 0 && !press.fire) return;
    b.wait = false;
    ev.push({ type: 'go' });
  }
  if (b.kind === 'lock' || b.kind === 'ferry') ({ lock, ferry })[b.kind](s, b, press, ev); else ({ ranks, worm, ossuary })[b.kind](s, b, input, ev);
}

// Turns held keys into presses: one at once, then repeats.
function presses(b, { dir, fire }) {
  b.was ??= dir;
  let step = -1;
  if (dir !== b.was) { step = dir; b.rep = 0.32; } else if (dir >= 0 && !b.wait && (b.rep -= DT) <= 0) { step = dir; b.rep = 0.13; }
  b.was = dir;
  const shot = fire && !b.held;
  b.held = fire;
  return { dir: step, fire: shot };
}

// Beaten at last. Having cleared a wave before that is a win.
function finish(b, ev, wait = 1.8) {
  const won = b.wave > 1;
  b.over = { won };
  b.clock = wait;
  ev.push({ type: 'roomOver', kind: b.kind, how: b.how, won, tally: b.tally, waves: b.wave - 1 });
}

// What each number of waves cleared pays, on the way out.
export const LADDER = { 1: 'prize', 3: 'life', 5: 'prize' };

function climb(s, ev) {
  const { kind, over, how, wave, carry } = s.below;
  s.below = null;
  for (let n = 1; n < wave; n++) {
    if (LADDER[n] === 'life') life(s, ev);
    else if (LADDER[n] !== 'prize') continue;
    else if (how === 'gate') s.score += worth(s, 300 * s.night * n); // a sinkhole pays a charm; a gate, only salt and points
    else s.picks = (s.picks || 1) + 1;
  }
  if (over.won) s.ammo = Math.max(s.ammo, ammoMax(s));
  holdStill(s);
  s.player.safe = 2.5;
  ev.push({ type: 'climb', kind, won: over.won });
  if (carry) { ev.push({ type: 'carried', kind: carry, wakes: CARRY[carry] }); wake(s, CARRY[carry], ev); }
}

// ---------------------------------------------------------------- the ranks

const DEAD = ['watcher', 'shade', 'gnawer', 'hound'];

const headstones = () => [2.6, 6.2, 9.8, 13.4].flatMap((x) => [-0.6, 0, 0.6].map((dx) => ({ x: x + dx, y: 13.6, hp: 4 })));

// Every fourth wave of the ranks is the Bone Captain's: one row of the dead under him, and him.
export const CAPTAIN = { name: 'The Bone Captain', every: 4 };
export const captainWave = (n) => n % CAPTAIN.every === 0;

// Each new wave starts a little lower, behind whatever is left of the stones.
function newRanks(s, b) {
  const foes = [], stones = [], low = 0.55 * Math.min(b.wave - 1, 4), hard = hardOf(s, b), chief = captainWave(b.wave);
  for (let r = chief ? 3 : 0; r < ROWS; r++) for (let i = 0; i < COLS; i++) foes.push({ x: 2 + i * 1.45, y: 3 + low + r * 1.35, col: i, type: DEAD[r], worth: ROWS - r });
  stones.push(...headstones());
  const hp = 6 + Math.floor(hard / 3);
  return { x: b.x ?? 8, hard, dazed: 0, dir: 1, beat: 0.6, step: 0, cool: 0, drip: 1.6, foes, stones: chief ? stones : b.stones || stones, shots: [], drops: [], boons: [], coach: null, coachIn: 9, spread: b.spread || 0, rapid: b.rapid || 0,
    chief: chief ? { x: 8, y: 2.2, hp, max: hp, t: 0, flash: 0, volley: 2.4 } : null };
}

export const swayOf = (c, t) => 8 + Math.sin(t * (0.5 + 0.5 * (1 - c.hp / c.max))) * 5.5;
// The Captain sways across the top, lower and quicker as he is hurt, and throws bones in a fan.
function captain(s, b, ev) {
  const c = b.chief, fury = 1 - c.hp / c.max;
  c.t += DT;
  c.flash -= DT;
  c.x = swayOf(c, c.t);
  c.y = 2.2 + fury * 2.6;
  if ((c.volley -= DT) > 0) return;
  const n = fury > 0.66 ? 5 : 3;
  for (let i = 0; i < n; i++) b.drops.push({ x: c.x, y: c.y + 1, vx: (i - (n - 1) / 2) * 1.2 });
  c.volley = Math.max(1.3, 2.4 - 0.02 * b.hard - 0.6 * fury);
  ev.push({ type: 'volley', x: c.x, y: c.y });
}

const close = (a, b, r) => Math.abs(a.x - b.x) < r && Math.abs(a.y - b.y) < r;

function ranks(s, b, input, ev) {
  const hard = b.hard, run = (input.dir === RIGHT) - (input.dir === LEFT);
  const x = Math.min(15.4, Math.max(0.6, b.x + run * 7.5 * DT + (input.slide || 0)));
  b.dazed -= DT;
  b.moving = x !== b.x;
  b.x = x;
  ticking(b, 'spread', 'rapid');
  if ((b.cool -= DT) <= 0 && input.fire && b.shots.length < (b.rapid > 0 ? 4 : 2) * (b.spread > 0 ? 3 : 1)) {
    b.cool = b.rapid > 0 ? 0.14 : 0.3;
    sling(b, b.x, FLOOR - 0.7, 3.5);
    ev.push({ type: 'sling', x: b.x, y: FLOOR - 0.7 });
  }
  b.boons ??= [];
  for (const d of b.boons) { // boons fall from the ranks, and are caught by walking under them
    d.y += BOON_FALL * DT;
    if (Math.abs(d.y - FLOOR) < 0.5 && Math.abs(d.x - b.x) < 0.75) { d.y = 99; boon(b, d.kind, ev, { x: b.x, y: FLOOR - 1 }); }
  }
  b.boons = b.boons.filter((d) => d.y < FLOOR + 1);

  // They step together, faster as they thin out, and come lower at each side.
  if ((b.beat -= DT) <= 0) {
    const xs = b.foes.map((f) => f.x), turn = b.dir > 0 ? Math.max(...xs) > 14.9 : Math.min(...xs) < 1.1;
    for (const f of b.foes) if (turn) f.y += 0.55; else f.x += 0.42 * b.dir;
    if (turn) b.dir *= -1;
    b.beat = (0.07 + 0.55 * (b.foes.length / (COLS * ROWS))) * Math.max(0.35, 1 - 0.025 * hard);
    ev.push({ type: 'march', n: b.step++ });
  }
  if ((b.drip -= DT) <= 0 && b.foes.length && !b.chief) { // the lowest of a column lets go of a bone, half the time the one above you
    const low = (c) => b.foes.filter((f) => f.col === c).at(-1), cols = [...new Set(b.foes.map((f) => f.col))].filter((c) => low(c).y < CLOSE);
    const from = !cols.length ? null : rand(s) < 0.5 ? cols.map(low).sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0] : low(pick(s, cols));
    if (from && b.drops.length < 4) b.drops.push({ x: from.x, y: from.y + 0.5 });
    b.drip = (0.55 + rand(s) * 0.9) * Math.max(0.3, 1 - 0.035 * hard);
  }
  if (b.chief) captain(s, b, ev);
  if (b.coach) { if ((b.coach.x += b.coach.v * DT) < -2 || b.coach.x > 18) b.coach = null; }
  else if ((b.coachIn -= DT) <= 0) { const v = rand(s) < 0.5 ? 4 : -4; b.coach = { x: v > 0 ? -1.5 : 17.5, y: 1.2, v }; b.coachIn = 12; ev.push({ type: 'coach' }); }

  for (const shot of b.shots) {
    shot.y -= 17 * DT;
    shot.x += (shot.vx || 0) * DT;
    const c = b.chief;
    if (c && Math.abs(c.x - shot.x) < 1.15 && Math.abs(c.y - shot.y) < 1.1) {
      shot.y = -9;
      c.flash = 0.12;
      ev.push({ type: 'chiefHit', x: shot.x, y: c.y + 0.6, left: --c.hp });
      if (c.hp > 0) continue;
      gain(s, 500 * s.night, c, ev, 'chief');
      ev.push({ type: 'chiefDown', x: c.x, y: c.y });
      for (const f of b.foes) gain(s, 10 * f.worth * s.night, f, ev, f.type); // his ranks fall with him
      b.foes = [];
      b.chief = null;
      continue;
    }
    const foe = b.foes.find((f) => close(f, shot, 0.55)), stone = b.stones.find((k) => close(k, shot, 0.33)), drop = b.drops.find((d) => close(d, shot, 0.3));
    if (foe) { b.foes.splice(b.foes.indexOf(foe), 1); gain(s, 10 * foe.worth * s.night, foe, ev, foe.type); shake(s, b, foe); }
    else if (b.coach && Math.abs(b.coach.x - shot.x) < 1.1 && Math.abs(b.coach.y - shot.y) < 0.6) { gain(s, 150 * s.night, b.coach, ev, 'coach'); b.coach = null; }
    else if (stone) chip(b, stone, ev);
    else if (drop) drop.y = 99;
    else continue;
    shot.y = -9;
  }
  for (const d of b.drops) {
    d.y += (5.5 + 0.12 * hard) * DT;
    d.x += (d.vx || 0) * DT;
    const stone = b.stones.find((k) => close(k, d, 0.33));
    if (stone) { chip(b, stone, ev); d.y = 99; }
    else if (b.dazed <= 0 && Math.abs(d.x - b.x) < 0.38 && Math.abs(d.y - FLOOR) < 0.45) { // the first knocks your hat off, the second finishes it
      d.y = 99;
      ev.push({ type: 'struck', x: b.x, y: FLOOR, out: !b.hat });
      if (!b.hat) { finish(b, ev); return; }
      b.hat = false;
      b.dazed = 1.5;
    }
  }
  b.shots = b.shots.filter((k) => k.y > 0 && k.x > -1 && k.x < 17);
  b.drops = b.drops.filter((d) => d.y < FLOOR + 1);
  b.stones = b.stones.filter((k) => k.hp > 0 && !b.foes.some((f) => close(f, k, 0.7)));
  b.drops = b.drops.filter((d) => d.x > -1 && d.x < 17);
  const lowest = Math.max(-9, ...b.foes.map((f) => f.y));
  if (lowest > REACH - 1.2 !== Boolean(b.brink)) { b.brink = !b.brink; if (b.brink) ev.push({ type: 'brink' }); } // the grave line flares as they near it
  if (!b.foes.length && !b.chief) cleared(b, ev);
  else if (lowest > REACH) { // over the grave line: your hat buys them back three rows; without it, you are done
    ev.push({ type: 'struck', x: b.x, y: FLOOR, out: !b.hat });
    if (!b.hat) { finish(b, ev); return; }
    b.hat = false;
    b.dazed = 1.5;
    b.drops = [];
    for (const f of b.foes) f.y -= 3;
    ev.push({ type: 'pushed' });
  }
}

function chip(b, stone, ev) { stone.hp--; ev.push({ type: 'stone', x: stone.x, y: stone.y }); }

function gain(s, points, { x, y }, ev, what) {
  s.below.tally += points; // the room's own score, kept apart from the streak
  points = worth(s, points);
  s.score += points;
  ev.push({ type: 'knock', x, y, points, what });
}

// ---------------------------------------------------------------- the ossuary

// A skull bounces between the wall of bones and the coffin lid the keeper holds up. Break every bone.
// The first time the last skull gets past the lid it takes your hat; the second time, it is over.
// Now and then a broken bone lets fall a boon: catch it on the lid.
export const LID = 14.5, LID_W = 1.15, SKULL = 0.3; // the lid's height and half its width; the skull's size
export const BRICK_W = 0.95, BRICK_H = 0.44;         // half a bone's width and height
const BRICK_ROWS = 3, BRICK_COLS = 8;
export const BOONS = {
  long:  { name: 'Long lid', secs: 12 },       // the lid grows
  three: { name: 'Three skulls' },             // every skull in play becomes three
  fire:  { name: 'Burning skull', secs: 7 },   // skulls go straight through bones
  slow:  { name: 'Slow skull', secs: 10 },     // skulls slow right down
  hat:   { name: 'Hat back' },                 // only falls when your hat is gone
  spread: { name: 'Three shots', secs: 9 },    // the ranks and the worm: every shot fans out three ways
  rapid: { name: 'Quick sling', secs: 9 },     // the ranks and the worm: shots come quicker and more at once
  mend:  { name: 'Stones mended' },            // the ranks: the headstones stand whole again
  still: { name: 'Worm stills', secs: 5 },     // the worm: it stops where it is
  calm:  { name: 'Slow road', secs: 8 },       // the ferry: road and river slow right down
  goods: { name: 'Grave goods' },              // the ferry: points
  shown: { name: 'A bone shown' },             // the lock: one bone of the answer is shown
  more:  { name: 'One more try' },             // the lock: a try more on this lock
};
const BOON_ODDS = 0.17, BOON_FALL = 4;
// What may fall in the rooms with a sling, and how often a hit shakes one loose.
const SHAKEN = { ranks: { kinds: ['spread', 'rapid', 'mend'], odds: 0.06 }, worm: { kinds: ['spread', 'rapid', 'still'], odds: 0.12 } };
function shake(s, b, { x, y }) {
  b.boons ??= [];
  const { kinds, odds } = SHAKEN[b.kind];
  if (b.boons.length >= 2 || rand(s) >= odds) return;
  b.boons.push({ x, y, kind: !b.hat && rand(s) < 0.4 ? 'hat' : pick(s, kinds) });
}
const ticking = (b, ...kinds) => { for (const k of kinds) b[k] = Math.max(0, (b[k] || 0) - DT); };
// A sling shot, or three in a fan while Three shots lasts.
const sling = (b, x, y, fan) => { for (const vx of b.spread > 0 ? [-fan, 0, fan] : [0]) b.shots.push({ x, y, vx }); };

// The skull swells as the bones thin out, so the last few are not a long hunt.
export const skullSize = (b) => SKULL + 0.32 * Math.max(0, 1 - b.bricks.length / (b.total || BRICK_ROWS * BRICK_COLS));
export const lidOf = (b) => b.lid * (b.long > 0 ? 1.6 : 1) * (b.cracked > 0 ? 0.6 : 1);

// Every fourth wave of the ossuary the bones are built into a great skull. Its eyes take three blows
// each and pay well. Its jaw spits bones at your lid; one that lands cracks the lid short for a while.
// Break the jaw and it spits no more.
export const SKULL_WALL = { name: 'The Skull Wall', every: 4 };
export const skullWave = (n) => n % SKULL_WALL.every === 0;
const SKULL_ART = ['.XXXXXX.', 'XXXXXXXX', 'XXEXXEXX', 'XXXXXXXX', '.XX..XX.', '..JJJJ..'];
function skullWall() {
  const bricks = [];
  SKULL_ART.forEach((line, r) => [...line].forEach((ch, i) => {
    if (ch === '.') return;
    bricks.push({ x: 1.1 + i * 1.97, y: 2.6 + r * 0.98, row: Math.min(2, r >> 1), ...(ch === 'E' ? { eye: true, hp: 3 } : ch === 'J' ? { jaw: true } : { skull: true }) });
  }));
  return bricks;
}
const skullsOf = (b) => (b.balls ??= b.ball ? [b.ball] : []); // a tab closed in an older version had one skull

// The wall hangs well down from the top, so a skull that gets in behind it has room to rattle about.
// Each wave the skull starts quicker and the lid is a little shorter.
function newOssuary(s, b) {
  let bricks = [];
  const n = b.wave - 1, boss = skullWave(b.wave);
  if (boss) bricks = skullWall();
  else for (let r = 0; r < BRICK_ROWS; r++) for (let i = 0; i < BRICK_COLS; i++) bricks.push({ x: 1.1 + i * 1.97, y: 4.4 + r * 1.04, row: r });
  const hard = hardOf(s, b);
  return { x: b.x ?? 8, hard, lid: LID_W * Math.max(0.5, 1 - 0.1 * n), balls: [], boons: [], long: 0, fire: 0, slow: 0, serve: n ? 1 : 0.5, speed: 9.5 + 1.5 * n, top: 13.5 + 2 * n, since: 0, bricks, total: bricks.length,
    spits: [], cracked: 0, spit: boss ? 3 : 0 };
}

// The skull wall's jaw spits a bone down at you now and then, while any of its jaw is left.
function spitting(s, b, ev) {
  b.spits ??= [];
  b.cracked = Math.max(0, (b.cracked || 0) - DT);
  if (b.spit && b.bricks.some((q) => q.jaw) && (b.spit -= DT) <= 0) {
    const jaw = b.bricks.filter((q) => q.jaw);
    b.spits.push({ x: pick(s, jaw).x + (rand(s) - 0.5), y: 8.2 });
    b.spit = Math.max(1.6, 3.2 - 0.06 * b.hard);
    ev.push({ type: 'spit', x: b.spits.at(-1).x, y: 8.2 });
  }
  for (const d of b.spits) {
    d.y += 6 * DT;
    if (Math.abs(d.y - LID) < 0.3 && Math.abs(d.x - b.x) < lidOf(b) + 0.2) { d.y = 99; b.cracked = 5; ev.push({ type: 'cracked', x: d.x, y: LID }); }
  }
  b.spits = b.spits.filter((d) => d.y < 16.6);
}

function letFall(s, b, { x, y }) {
  if (b.boons.length >= 2 || rand(s) >= BOON_ODDS) return;
  const kind = !b.hat && rand(s) < 0.4 ? 'hat' : pick(s, ['long', 'three', 'fire', 'slow']);
  b.boons.push({ x, y, kind });
}

// The last boon you caught down here comes up with you, as one of the powers a woken relic has.
export const CARRY = { spread: 'great', three: 'great', rapid: 'fill', long: 'fill', still: 'freeze', calm: 'freeze', slow: 'freeze', mend: 'safe', goods: 'double', fire: 'strange', shown: 'strange', more: 'strange' };

function boon(b, kind, ev, at = { x: b.x, y: LID }) {
  if (CARRY[kind]) b.carry = kind;
  if (kind === 'three') b.balls = b.balls.flatMap((k) => [k, ...[-0.45, 0.45].map((a) => {
    const vx = k.vx * Math.cos(a) - k.vy * Math.sin(a), vy = k.vx * Math.sin(a) + k.vy * Math.cos(a);
    return { x: k.x, y: k.y, vx, vy: vy > -0.25 && vy < 0.25 ? -0.4 : vy };
  })]).slice(0, 9);
  else if (kind === 'hat') b.hat = true;
  else if (kind === 'mend') b.stones = headstones();
  else if (kind === 'shown') b.shown = [...(b.shown || []), [...Array(SLOTS).keys()].find((i) => !(b.shown || []).includes(i))];
  else if (kind === 'more') b.most++;
  else if (kind !== 'goods') b[kind] = BOONS[kind].secs;
  ev.push({ type: 'boon', kind, ...at });
}

function ossuary(s, b, input, ev) {
  const hard = Math.min(b.hard, 12), run = (input.dir === RIGHT) - (input.dir === LEFT);
  skullsOf(b);
  b.boons ??= [];
  for (const k of ['long', 'fire', 'slow']) b[k] = Math.max(0, (b[k] || 0) - DT);
  const W = lidOf(b), x = Math.min(16 - W, Math.max(W, b.x + run * 12.5 * DT + (input.slide || 0)));
  b.moving = x !== b.x;
  b.x = x;
  for (const d of b.boons) { // boons fall, and are caught on the lid or lost
    d.y += BOON_FALL * DT;
    if (d.y > LID - 0.4 && d.y < LID + 0.3 && Math.abs(d.x - b.x) < W + 0.3) { d.y = 99; boon(b, d.kind, ev); }
  }
  b.boons = b.boons.filter((d) => d.y < 16.6);
  spitting(s, b, ev);
  const balls = b.balls; // read after the boons: three skulls may have just become nine
  if (!balls.length) { // the skull sits on the lid until you fire, or a moment passes
    if ((b.serve -= DT) > 0 && !input.fire) return;
    const a = (rand(s) < 0.5 ? -1 : 1) * (0.3 + rand(s) * 0.3);
    balls.push({ x: b.x, y: LID - SKULL - 0.1, vx: Math.sin(a), vy: -Math.cos(a) });
    ev.push({ type: 'sling', x: b.x, y: LID });
  }
  const step = (((b.slow > 0 ? 0.6 : 1) * b.speed + 0.2 * hard) * DT) / 4, R = skullSize(b);
  b.since += DT;
  for (const k of balls) for (let i = 0; i < 4; i++) {
    k.x += k.vx * step;
    k.y += k.vy * step;
    if (k.x < R || k.x > 16 - R) { k.x = Math.min(16 - R, Math.max(R, k.x)); k.vx = -k.vx; }
    if (k.y < R) { k.y = R; k.vy = Math.abs(k.vy); }
    const hit = b.bricks.find((q) => Math.abs(k.x - q.x) < BRICK_W + R && Math.abs(k.y - q.y) < BRICK_H + R);
    if (hit) { // off whichever face it went in least far, unless it is burning
      if (b.fire > 0) { /* straight through */ }
      else if (BRICK_W + R - Math.abs(k.x - hit.x) < BRICK_H + R - Math.abs(k.y - hit.y)) k.vx = Math.sign(k.x - hit.x) * Math.abs(k.vx);
      else k.vy = Math.sign(k.y - hit.y) * Math.abs(k.vy);
      if (hit.hp > 1 && !(b.fire > 0)) { hit.hp--; hit.flash = 0.15; ev.push({ type: 'eyeHit', x: hit.x, y: hit.y, left: hit.hp }); break; } // an eye takes three blows
      b.bricks.splice(b.bricks.indexOf(hit), 1);
      if (hit.eye) { gain(s, 300 * s.night, hit, ev, 'eye'); ev.push({ type: 'eyeOut', x: hit.x, y: hit.y }); }
      else gain(s, 10 * (BRICK_ROWS - hit.row) * s.night, hit, ev, 'bone');
      if (hit.jaw && !b.bricks.some((q) => q.jaw)) ev.push({ type: 'jawBroken', x: 8, y: hit.y });
      letFall(s, b, hit);
      b.speed = Math.min(b.top, b.speed + 0.15);
      b.since = 0;
    }
    if (k.vy > 0 && k.y > LID - R - 0.2 && k.y < LID + 0.1 && Math.abs(k.x - b.x) < W + R) {
      // Where it lands on the lid steers it: the ends send it off steeply to that side.
      let a = Math.max(-1, Math.min(1, (k.x - b.x) / (W + R))) * 1.05;
      if (b.since > 9 && Math.abs(a) < 0.2) a += a < 0 ? -0.25 : 0.25; // never stuck bouncing straight up and down for long
      k.vx = Math.sin(a);
      k.vy = -Math.cos(a);
      k.y = LID - R - 0.2;
      ev.push({ type: 'lid', x: k.x, y: LID });
    }
  }
  const lost = balls.filter((k) => k.y > 16.6);
  b.balls = balls.filter((k) => k.y <= 16.6);
  if (lost.length && !b.balls.length) { // the last skull gone
    b.serve = 1;
    b.fire = 0;
    ev.push({ type: 'struck', x: lost[0].x, y: LID, out: !b.hat });
    if (!b.hat) { finish(b, ev); return; }
    b.hat = false;
  }
  for (const q of b.bricks) if (q.flash) q.flash = Math.max(0, q.flash - DT);
  if (!b.bricks.length) { b.balls = []; b.boons = []; b.spits = []; cleared(b, ev); }
}

// ---------------------------------------------------------------- the worm

// A grave-worm winds down through toadstools, one square at a time, and turns down a row at each
// toadstool or wall. Cut it and the cut becomes a toadstool, and the part behind grows a head of its own.
// Once among the keeper's rows it stays there, winding up and down.
// Its squares are three quarters of a tile, so worm, toadstools and keeper are small and the room is wide.
export const SQ = 0.75, LOW = 17, EDGE = 21; // the keeper's rows begin at LOW; squares run 0 to EDGE across and down
const big = ({ x, y }) => ({ x: x * SQ, y: y * SQ }); // where on the screen a square is, for what is drawn over the room
// A new worm comes in among the toadstools the last one left, longer and quicker.
function newWorm(s, b) {
  const hard = hardOf(s, b), caps = [];
  for (let i = 0; i < 34; i++) { const c = randInt(s, EDGE + 1), r = 2 + randInt(s, LOW - 3); if (!capAt({ caps }, c, r)) caps.push({ c, r, hp: 3 }); }
  const segs = Array.from({ length: 9 + Math.floor(hard / 3) }, (_, i) => ({ c: -i, r: 1 }));
  return { x: b.x ?? EDGE / 2, y: b.y ?? EDGE - 0.5, dazed: 0, cool: 0, shots: [], caps: b.caps || caps, worms: [{ segs, prev: segs.map((p) => ({ ...p })), dir: 1, vy: 1 }], t: 0, every: 1 / (6.5 + 0.2 * Math.min(hard, 24)), step: 0, boons: [], spread: b.spread || 0, rapid: b.rapid || 0, still: 0 };
}
const capAt = (b, c, r) => b.caps.find((k) => k.c === c && k.r === r);
// Where a piece of the worm is drawn and felt, part way between squares.
export const piece = (b, w, i) => ({ x: w.prev[i].c + (w.segs[i].c - w.prev[i].c) * b.t, y: w.prev[i].r + (w.segs[i].r - w.prev[i].r) * b.t });
export const wormLeft = (b) => b.worms.reduce((n, w) => n + w.segs.length, 0);

function crawl(b) {
  for (const w of b.worms) {
    w.prev = w.segs.map((p) => ({ ...p }));
    const h = w.segs[0];
    let c = h.c + w.dir, r = h.r;
    if ((c < 0 && w.dir < 0) || (c > EDGE && w.dir > 0) || capAt(b, c, r)) {
      c = h.c;
      r = h.r + w.vy;
      if (r > EDGE) { w.vy = -1; r = h.r - 1; } else if (w.vy < 0 && r < LOW) { w.vy = 1; r = h.r + 1; }
      w.dir *= -1;
    }
    w.segs = [{ c, r }, ...w.segs.slice(0, -1)];
  }
}

function cut(s, b, w, i, ev) {
  const seg = w.segs[i], { x, y } = piece(b, w, i);
  gain(s, (i ? 10 : 40) * s.night, big({ x, y }), ev, 'worm');
  shake(s, b, { x, y });
  if (seg.c >= 0 && seg.c <= EDGE && seg.r >= 1 && !capAt(b, seg.c, seg.r)) b.caps.push({ c: seg.c, r: seg.r, hp: 3 });
  const parts = [];
  if (i > 0) parts.push({ ...w, segs: w.segs.slice(0, i), prev: w.prev.slice(0, i) });
  if (i < w.segs.length - 1) { const back = w.segs[i + 1]; parts.push({ segs: w.segs.slice(i + 1), prev: w.prev.slice(i + 1), dir: Math.sign(seg.c - back.c) || w.dir, vy: w.vy }); }
  b.worms.splice(b.worms.indexOf(w), 1, ...parts);
}

function worm(s, b, input, ev) {
  const run = (input.dir === RIGHT) - (input.dir === LEFT), climbs = (input.dir === DOWN) - (input.dir === UP);
  const x = Math.min(EDGE, Math.max(0, b.x + run * 10 * DT + (input.slide || 0) / SQ)), y = Math.min(EDGE - 0.2, Math.max(LOW - 0.3, b.y + climbs * 8 * DT));
  b.moving = x !== b.x || y !== b.y;
  b.x = x;
  b.y = y;
  b.dazed -= DT;
  ticking(b, 'spread', 'rapid', 'still');
  if ((b.cool -= DT) <= 0 && input.fire && b.shots.length < (b.rapid > 0 ? 3 : 1) * (b.spread > 0 ? 3 : 1)) {
    b.cool = b.rapid > 0 ? 0.12 : 0.1;
    sling(b, b.x, b.y - 0.6, 5);
    ev.push({ type: 'sling', ...big({ x: b.x, y: b.y - 0.6 }) });
  }
  b.boons ??= [];
  for (const d of b.boons) { // boons fall from the cuts, and are caught by walking into them
    d.y += (BOON_FALL / SQ) * DT;
    if (Math.abs(d.y - b.y) < 0.9 && Math.abs(d.x - b.x) < 0.9) { d.y = 99; boon(b, d.kind, ev, big({ x: b.x, y: b.y - 1.4 })); }
  }
  b.boons = b.boons.filter((d) => d.y < EDGE + 0.6);
  for (b.t += b.still > 0 ? 0 : DT / b.every; b.t >= 1; b.t -= 1) { crawl(b); if (b.step++ % 3 === 0) ev.push({ type: 'creep', n: b.step }); }

  for (const shot of b.shots) for (let k = 0; k < 2 && shot.y > 0; k++) {
    shot.y -= 17 * DT;
    shot.x += (shot.vx || 0) * DT;
    const hit = b.worms.flatMap((w) => w.segs.map((_, i) => [w, i])).find(([w, i]) => close(piece(b, w, i), shot, 0.5));
    const cap = !hit && b.caps.find((c) => Math.abs(c.c - shot.x) < 0.45 && Math.abs(c.r - shot.y) < 0.45);
    if (hit) cut(s, b, ...hit, ev);
    else if (cap) { cap.hp--; ev.push({ type: 'stone', ...big({ x: cap.c, y: cap.r }) }); }
    else continue;
    shot.y = -9;
  }
  b.shots = b.shots.filter((k) => k.y > 0 && k.x > -1 && k.x < EDGE + 1);
  b.caps = b.caps.filter((k) => k.hp > 0);
  b.worms = b.worms.filter((w) => w.segs.length);
  if (!b.worms.length) { cleared(b, ev); return; }
  if (b.dazed <= 0 && b.worms.some((w) => w.segs.some((_, i) => close(piece(b, w, i), b, 0.6)))) { // as in the ranks: the hat first
    ev.push({ type: 'struck', ...big(b), out: !b.hat });
    if (!b.hat) { finish(b, ev); return; }
    b.hat = false;
    b.dazed = 1.5;
  }
}

// ---------------------------------------------------------------- the ferry

// Hop, a square at a time, from the near bank over a road where hearses and wisps go by, rest on the
// middle bank, then ride drifting coffins over the black river to one of three moorings. Fill all three.
// Struck on the road, or in the water, the first time costs your hat; the second, it is over.
export const BANK = 15, MIDDLE = 8, MOORED = 1, RIVER = [2, 7], ROAD = [9, 14], VERGES = [10, 13]; // verges: quiet strips in the road
export const MOORINGS = [3, 8, 13], MOOR_REACH = 1.4; // a mooring takes you if you land this near it
const SPAN = 22, LEFT_END = -3; // things in a lane go round a loop a little wider than the room

function newFerry(s, b) {
  const hard = hardOf(s, b), lanes = [], w = b.wave - 1, quick = 1 + 0.15 * w; // each wave everything moves quicker
  for (let r = RIVER[0]; r <= RIVER[1]; r++) { // coffins, long and short, fewer as it gets harder
    const len = 2 + ((r * 5) % 3), gap = 1.5 + ((r * 3) % 3) * 0.5 + Math.min(1.2, 0.08 * hard) + Math.min(1.5, 0.3 * w), items = [];
    for (let x = LEFT_END + rand(s) * 2; x < LEFT_END + SPAN - len; x += len + gap) items.push({ x, len });
    lanes.push({ r, dir: r % 2 ? 1 : -1, v: (0.8 + 0.25 * ((r * 7) % 4)) * (1 + 0.04 * hard) * quick, kind: 'coffin', items });
  }
  for (let r = ROAD[0]; r <= ROAD[1]; r++) { // hearses, and wisps quicker and alone
    if (VERGES.includes(r)) continue;
    const wisp = r === 11, len = wisp ? 1 : 2, gap = (wisp ? 5.5 : 4.4) + ((r * 2) % 3) * 0.8 - Math.min(1.5, 0.1 * hard) - Math.min(1.6, 0.3 * w), items = [];
    for (let x = LEFT_END + rand(s) * 3; x < LEFT_END + SPAN - len; x += len + gap) items.push({ x, len });
    lanes.push({ r, dir: r % 2 ? -1 : 1, v: (wisp ? 2.8 : 1.2 + 0.3 * ((r * 5) % 3)) * (1 + 0.04 * hard) * quick, kind: wisp ? 'wisp' : 'hearse', items });
  }
  return { x: 8.5, y: BANK, hard, lanes, moored: MOORINGS.map(() => false), far: BANK, dazed: 0, calm: 0, boons: [lay(s, b)] };
}

// A boon lies on the middle bank or a verge, to be hopped onto: a slow road, grave goods, or your hat.
function lay(s, b) {
  return { x: 0.5 + randInt(s, 16), y: pick(s, [MIDDLE, ...VERGES]), kind: !b.hat && rand(s) < 0.5 ? 'hat' : pick(s, ['calm', 'calm', 'goods']) };
}

const laneAt = (b, r) => b.lanes.find((l) => l.r === r);
// What in a lane is under the keeper at x, if anything.
export const under = (lane, x, pad = 0) => lane.items.find((k) => x > k.x - pad && x < k.x + k.len + pad);

const pace = (b) => (b.calm > 0 ? 0.45 : 1);

function ferry(s, b, press, ev) {
  b.boons ??= [];
  ticking(b, 'calm');
  for (const l of b.lanes) for (const k of l.items) { // everything goes round its lane
    k.x += l.dir * l.v * pace(b) * DT;
    if (k.x > LEFT_END + SPAN) k.x -= SPAN; else if (k.x < LEFT_END) k.x += SPAN;
  }
  if ((b.dazed -= DT) > 0) return;
  if (press.dir >= 0) {
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][press.dir];
    const afloat = b.y >= RIVER[0] && b.y <= RIVER[1]; // on a coffin a step aside is one step, never snapped to the bank's grid
    const y = Math.min(BANK, Math.max(MOORED, b.y + dy)), x = Math.min(15.5, Math.max(0.5, afloat ? b.x + dx : Math.round(b.x + dx - 0.5) + 0.5));
    if (y !== b.y || x !== b.x) {
      b.x = dy ? ((y >= RIVER[0] && y <= RIVER[1]) || y === MOORED ? b.x : Math.round(b.x - 0.5) + 0.5) : x; // on a coffin, or off one into a mooring, you land where you are
      b.y = y;
      ev.push({ type: 'hop', x: b.x, y: b.y });
      if (b.y < b.far) { b.far = b.y; gain(s, 10 * s.night, b, ev, 'hop'); }
      const got = b.boons.find((d) => d.y === b.y && Math.abs(d.x - b.x) < 0.6);
      if (got) {
        b.boons.splice(b.boons.indexOf(got), 1);
        if (got.kind === 'goods') gain(s, 200 * s.night, got, ev, 'goods');
        boon(b, got.kind, ev, { x: got.x, y: got.y - 1 });
      }
    }
  }
  const lane = laneAt(b, b.y);
  if (b.y === MOORED) {
    const i = MOORINGS.findIndex((m, j) => !b.moored[j] && Math.abs(m - b.x) < MOOR_REACH);
    if (i < 0) { struck(s, b, ev); return; } // the bank wall, or a mooring already taken
    b.moored[i] = true;
    gain(s, 100 * s.night, { x: MOORINGS[i], y: MOORED }, ev, 'moor');
    ev.push({ type: 'moor', x: MOORINGS[i], y: MOORED });
    Object.assign(b, { x: 8.5, y: BANK, far: BANK });
    if (!b.boons.length && rand(s) < 0.6) b.boons.push(lay(s, b));
    if (b.moored.every(Boolean)) cleared(b, ev);
  } else if (lane?.kind === 'coffin') {
    if (!under(lane, b.x)) { struck(s, b, ev, true); return; }
    b.x += lane.dir * lane.v * pace(b) * DT; // carried along
    if (b.x < 0.1 || b.x > 15.9) struck(s, b, ev, true);
  } else if (lane && under(lane, b.x, 0.3)) struck(s, b, ev);
}

function struck(s, b, ev, wet = false) {
  ev.push({ type: 'struck', x: b.x, y: b.y, out: !b.hat, wet });
  if (!b.hat) { finish(b, ev); return; }
  b.hat = false;
  Object.assign(b, { x: 8.5, y: BANK, far: BANK, dazed: 0.8 });
}

// ---------------------------------------------------------------- the bone lock

// Four bones of six (then seven, then eight), no two alike. Every bone in a try gets its own mark, in the
// order they lie: 2 for a bone in its place, 1 for a bone that belongs in another, 0 for a bone the lock has no use for.
function newLock(s, b) {
  const [bones, most] = lockSize(b.wave);
  return { code: shuffle(s, [...Array(bones).keys()]).slice(0, SLOTS), row: [...Array(SLOTS).keys()], at: 0, tries: [], most, bones, shown: [] };
}

export const mark = (code, row) => row.map((b, i) => (b === code[i] ? 2 : code.includes(b) ? 1 : 0));

function lock(s, b, press, ev) {
  if (press.dir === LEFT || press.dir === RIGHT) {
    const to = Math.min(SLOTS, Math.max(0, b.at + (press.dir === RIGHT ? 1 : -1)));
    if (to !== b.at) { b.at = to; ev.push({ type: 'slot' }); }
  } else if ((press.dir === UP || press.dir === DOWN) && b.at < SLOTS) {
    const n = b.bones || BONES; // a lock left open in an older version has six
    b.row[b.at] = (b.row[b.at] + (press.dir === UP ? 1 : n - 1)) % n;
    ev.push({ type: 'bone', n: b.row[b.at] });
  }
  if (!press.fire) return;
  if (b.at < SLOTS) { b.at++; ev.push({ type: 'slot' }); return; }
  const marks = mark(b.code, b.row);
  b.tries.push({ row: b.row.slice() });
  b.at = 0;
  ev.push({ type: 'turn', marks, n: b.tries.length });
  if (marks.every((m) => m === 2)) {
    const points = 100 * s.night * (b.most + 1 - b.tries.length);
    b.tally += points;
    s.score += worth(s, points);
    cleared(b, ev);
  } else {
    // A try with a bone in its right place may earn a boon: a bone of the answer shown, or a try more.
    b.shown ||= []; // a tab closed in an older version had none
    if (marks.includes(2) && b.shown.length < SLOTS - 1 && rand(s) < 0.4) boon(b, b.most >= TRIES || rand(s) < 0.6 ? 'shown' : 'more', ev, { x: 8, y: 2.1 });
    if (b.tries.length >= b.most) finish(b, ev, 3.4);
  }
}
