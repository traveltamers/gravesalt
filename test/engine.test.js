import test from 'node:test';
import assert from 'node:assert/strict';
import { fallIn, mark, FLOOR, piece, wormLeft, LID, lidOf, BANK, MOORED, MOORINGS, RIVER, under, captainWave, MIDDLE, SLOTS } from '../src/below.js';
import { newRun, tick, takeCharm, unlock, keepVigil, at, waysOut, ammoMax, grainsPerShot, packSize, fearMax, DARKNESS, DT, feastAfter, lanterns, MAX_LIVES, isOpen, cleanPay, BORN, GILD, INHALE } from '../src/engine.js';
import { N, W, H, NEXT, START, UP, RIGHT, LEFT, cell, flood } from '../src/maze.js';
import { choose } from '../src/ghosts.js';
import { CHARMS, BONDS, bondsOf, wouldBind } from '../src/charms.js';
import { rand } from '../src/rng.js';
import { RELICS, WAKES } from '../src/relics.js';
import { daring } from '../src/dares.js';
import { BADGES, award } from '../src/badges.js';
import { MOONS } from '../src/moons.js';
import { worth, WIND } from '../src/engine.js';

const STILL = { dir: -1, fire: false };

// An open corridor along row 9 with the keeper in the middle and nothing else about.
function lane(charms = {}) {
  const s = newRun(1);
  s.wall = s.wall.map((_, c) => (Math.floor(c / W) === 9 ? 0 : 1));
  s.grain = s.wall.map(() => 0);
  s.left = 1e6;
  Object.assign(s, { hunters: [], dreads: [], graves: [], souls: [], relicDue: 0, charms, phase: 'play', ammo: 5, loose: 0, nextId: 5000 });
  s.player = { c: cell(8, 9), dir: RIGHT, want: RIGHT, p: 0, moving: false, safe: 0, cool: 0 };
  return s;
}
const run = (s, secs, input = STILL) => {
  const ev = [];
  for (let t = 0; t < secs && s.phase === 'play'; t += DT) ev.push(...tick(s, input));
  return ev;
};
const hunter = (type, c, extra) => ({ id: 900 + c, type, c, dir: LEFT, p: 0, hp: 1, flash: 0, ...extra });
const has = (ev, type) => ev.filter((e) => e.type === type);

test('every maze is whole: one piece, no dead ends, all salt within reach', () => {
  for (let seed = 0; seed < 600; seed++) {
    const s = newRun(seed), reach = flood(s.wall, START);
    assert.equal(s.wall[START], 0);
    for (let c = 0; c < N; c++) {
      if (s.wall[c]) { assert.equal(s.grain[c], 0); continue; }
      assert.ok(reach[c] >= 0, `seed ${seed}: cell ${c} cut off`);
      assert.ok(NEXT[c].filter((n) => n >= 0 && !s.wall[n]).length >= 2, `seed ${seed}: dead end at ${c}`);
    }
    assert.ok(s.left > 100 && s.left < 240, `seed ${seed}: ${s.left} grains`);
    assert.equal(s.grain.filter((g) => g === 2).length, 4);
  }
});

test('salt loads shots, and a shot costs one', () => {
  const s = lane();
  for (let i = 9; i < 9 + grainsPerShot(s); i++) s.grain[cell(i, 9)] = 1;
  const ev = run(s, 2, { dir: RIGHT, fire: false });
  assert.equal(has(ev, 'grain').length, 5);
  assert.equal(s.ammo, 6);
  run(s, DT, { dir: RIGHT, fire: true });
  assert.equal(s.ammo, 5);
});

test('the pouch has a limit, and an empty gun only clicks', () => {
  const s = lane();
  s.ammo = ammoMax(s);
  for (let i = 9; i < 14; i++) s.grain[cell(i, 9)] = 1;
  run(s, 2, { dir: RIGHT, fire: false });
  assert.equal(s.ammo, ammoMax(s));
  s.ammo = 0;
  const ev = run(s, 0.5, { dir: RIGHT, fire: true });
  assert.ok(has(ev, 'dry').length && !has(ev, 'shot').length);
});

test('a shot bursts a hunter, which spills souls and comes back later', () => {
  const s = lane();
  s.player.want = s.player.dir = RIGHT;
  s.hunters = [hunter('hound', cell(13, 9))];
  const ev = run(s, 0.4, { dir: RIGHT, fire: true });
  assert.equal(has(ev, 'burst').length, 1);
  assert.equal(s.hunters.length, 0);
  assert.ok(s.souls.length + has(ev, 'soul').length === 3);
  assert.equal(s.graves.length, 1);
});

test('a dread splits in two, twice, then is gone: seven bursts in all', () => {
  const s = lane();
  let bursts = 0;
  s.dreads = [{ id: 1, size: 3, r: 1.15, x: 11, y: 9, vx: 0, vy: 0, hp: 1, flash: 0 }];
  for (let i = 0; i < 400 && s.dreads.length; i++) {
    s.phase = 'play';
    s.player.safe = 1;
    s.ammo = 5;
    Object.assign(s.dreads[0], { x: 11, y: 9, vx: 0, vy: 0 });
    s.dreads.slice(1).forEach((d, n) => Object.assign(d, { x: 3, y: 1 + n, vx: 0, vy: 0 }));
    s.player.c = cell(8, 9); s.player.p = 0;
    bursts += has(tick(s, { dir: RIGHT, fire: true }), 'burst').length;
  }
  assert.equal(bursts, 7);
});

test('the halves of a dread you just split cannot catch you for a moment, then they can', () => {
  const s = lane();
  s.hp = 3;
  s.player.want = s.player.dir = RIGHT;
  s.dreads = [{ id: 1, size: 2, r: 0.8, x: 10.2, y: 9, vx: 0, vy: 0, hp: 1, flash: 0 }];
  const ev = [...tick(s, { dir: RIGHT, fire: true })];
  for (let i = 0; i < 60 && s.dreads.length < 2; i++) ev.push(...tick(s, { dir: 0, fire: false }));
  assert.equal(has(ev, 'burst').length, 1);
  assert.equal(s.dreads.length, 2);
  const hold = () => { const [x, y] = at(s.player); s.dreads.forEach((d) => Object.assign(d, { x, y, vx: 0, vy: 0 })); };
  for (let t = 0; t < BORN - 0.3; t += DT) { hold(); tick(s, { dir: 0, fire: false }); }
  assert.equal(s.hp, 3); // sat right on top of you, and harmless
  for (let t = 0; t < 0.6; t += DT) { hold(); tick(s, { dir: 0, fire: false }); }
  assert.equal(s.hp, 3); // and still harmless while it never left you
  s.dreads.forEach((d) => Object.assign(d, { x: 1, y: 1 }));
  tick(s, { dir: 0, fire: false });
  for (let t = 0; t < 0.3 && s.hp === 3; t += DT) { hold(); tick(s, { dir: 0, fire: false }); }
  assert.equal(s.hp, 2); // once parted, it can have you
});

test('a hallowed candle lets you devour hunters, each worth double the last', () => {
  const s = lane();
  s.fear = 5;
  s.hunters = [hunter('hound', cell(9, 9)), hunter('shade', cell(11, 9))];
  const points = has(run(s, 1.2, { dir: RIGHT, fire: false }), 'burst').map((e) => e.points / e.mult);
  assert.deepEqual(points, [200, 400]);
});

test('being caught costs a candle and play resumes; the last one ends the run', () => {
  const s = lane();
  s.hp = 2;
  s.hunters = [hunter('hound', cell(9, 9))];
  run(s, 1);
  assert.deepEqual([s.hp, s.phase], [1, 'dying']);
  for (let i = 0; i < 200; i++) tick(s, STILL);
  assert.equal(s.phase, 'ready');
  s.wall[START + 1] = 0; // this made-up yard has no way out of where the keeper starts
  tick(s, { dir: RIGHT, fire: false });
  assert.equal(s.phase, 'play');
  s.player.safe = 0;
  s.hunters = [hunter('hound', s.player.c)];
  tick(s, STILL);
  for (let i = 0; i < 100; i++) tick(s, STILL);
  assert.equal(s.phase, 'dead');
});

test('the side gates wrap', () => {
  const s = lane();
  s.player.c = cell(W - 1, 9);
  run(s, 0.3, { dir: RIGHT, fire: false });
  assert.ok(at(s.player)[0] < 3, `at ${at(s.player)}`);
});

test('turning into a hedge is remembered until there is an opening', () => {
  const s = lane();
  s.wall[cell(11, 8)] = 0;
  s.wall[cell(11, 7)] = 0;
  run(s, 0.9, { dir: UP, fire: false });
  assert.equal(s.player.c % W, 11);
  assert.ok(at(s.player)[1] < 9);
});

test('clearing the salt ends the night, and the charm taken is kept', () => {
  const s = lane();
  s.left = 1;
  s.grain[cell(9, 9)] = 1;
  const ev = run(s, 1, { dir: RIGHT, fire: false });
  assert.equal(has(ev, 'dawn').length, 1);
  for (let i = 0; i < 120; i++) tick(s, STILL);
  assert.equal(s.phase, 'charm');
  const id = s.offer[0];
  assert.ok(takeCharm(s, id));
  assert.deepEqual([s.night, s.charms[id], s.phase], [2, 1, 'ready']);
});

test('endless nights go on when there are no charms left to offer', () => {
  const s = newRun(1);
  for (const id of Object.keys(CHARMS)) s.charms[id] = CHARMS[id].max;
  s.phase = 'won';
  assert.ok(keepVigil(s));
  s.offer = [];
  assert.ok(takeCharm(s, null));
  assert.equal(s.phase, 'ready');
});

test('a run survives being written down, to the last tick', () => {
  for (let seed = 1; seed < 12; seed++) {
    const drive = (s, n, dice) => {
      let input = STILL;
      for (let i = 0; i < n; i++) {
        if (s.phase === 'charm') takeCharm(s, s.offer[0]);
        if (i % 12 === 0) input = { dir: Math.floor(rand(dice) * 4), fire: rand(dice) < 0.4 };
        tick(s, input);
      }
      return JSON.stringify(s);
    };
    const a = newRun(seed);
    a.hp = 50;
    drive(a, 900, { rng: seed });
    const b = JSON.parse(JSON.stringify(a));
    assert.equal(drive(a, 900, { rng: 9 }), drive(b, 900, { rng: 9 }), `seed ${seed}`);
  }
});

test('an empty gun fills itself slowly, so nobody is ever stuck without a shot', () => {
  const s = lane();
  s.ammo = 0;
  run(s, 1);
  assert.equal(s.ammo, 0);
  run(s, 5);
  assert.equal(s.ammo, 1);
  run(s, 10);
  assert.equal(s.ammo, 1);
});

test('souls are worth salt', () => {
  const s = lane(), [x, y] = at(s.player);
  s.souls = Array.from({ length: grainsPerShot(s) }, (_, id) => ({ id, x, y, vx: 0, vy: 0, t: 5 }));
  run(s, 0.1);
  assert.equal(s.ammo, 6);
});

test('a night that drags on quickens the dead until they outrun you', () => {
  const pace = (time) => {
    const s = lane();
    s.time = time;
    s.late = true;
    s.hunters = [hunter('shade', cell(2, 9), { dir: RIGHT })];
    s.player.c = cell(14, 9);
    run(s, 1);
    return at(s.hunters[0])[0] - 2;
  };
  assert.ok(pace(400) > pace(30) * 1.5);
});

test('no phase ever changes in silence, or the page would never know to open a panel', () => {
  for (const night of [1, 10]) {
    const s = lane();
    Object.assign(s, { night, left: 1, boss: null });
    s.grain[cell(9, 9)] = 1;
    const passed = [];
    for (let t = 0; t < 5; t += DT) {
      const was = s.phase, ev = tick(s, { dir: RIGHT, fire: false });
      if (s.phase === was) continue;
      passed.push(s.phase);
      assert.ok(ev.length, `${was} became ${s.phase} with no event`);
    }
    assert.deepEqual(passed, ['clear', night === 10 ? 'won' : 'charm']);
  }
});

const mist = (id, x, y) => ({ id, size: 1, r: 0.42, x, y, vx: 0, vy: 0, hp: 1, flash: 0 });
const fireOne = (s, secs = 1) => { const ev = tick(s, { dir: RIGHT, fire: true }); return ev.concat(run(s, secs)); };

test('strange salt loads special shots that cost no salt, and stacks with its own kind', () => {
  const s = lane();
  s.grain[cell(9, 9)] = 3;
  s.grain[cell(10, 9)] = 3;
  s.grain[cell(11, 9)] = 4;
  assert.equal(has(run(s, 0.3, { dir: RIGHT, fire: false }), 'strange').length, 2);
  assert.deepEqual(s.strange, { kind: 'ember', n: 10 });
  run(s, 0.2, { dir: RIGHT, fire: false });
  assert.deepEqual(s.strange, { kind: 'moon', n: 5 });
  const ammo = s.ammo;
  run(s, 3, { dir: RIGHT, fire: true });
  assert.equal(s.strange, null);
  assert.ok(s.ammo < ammo);
});

test('ember bursts a crowd, moon crosses hedges, storm leaps between them', () => {
  const crowd = [mist(901, 13, 9), mist(902, 13, 7.6), mist(903, 14.4, 9)];
  const ember = Object.assign(lane(), { strange: { kind: 'ember', n: 1 }, dreads: structuredClone(crowd) });
  assert.equal(has(fireOne(ember), 'burst').length, 3);

  const walled = { dreads: [mist(901, 14, 9)] }, shut = (s) => { s.wall[cell(11, 9)] = 1; return s; };
  const plain = shut(Object.assign(lane(), structuredClone(walled)));
  assert.equal(has(fireOne(plain), 'burst').length, 0);
  const moon = shut(Object.assign(lane(), structuredClone(walled), { strange: { kind: 'moon', n: 1 } }));
  assert.equal(has(fireOne(moon), 'burst').length, 1);

  const far = [mist(901, 11, 9), mist(902, 12, 5), mist(903, 13, 1.5), mist(904, 2, 17)];
  const storm = Object.assign(lane(), { strange: { kind: 'storm', n: 1 }, dreads: far });
  assert.equal(has(fireOne(storm), 'burst').length, 3); // the one it hit and two leaps
});

test('every tenth burst in a vigil leaves a strange grain, and the count stays honest', () => {
  const s = lane();
  for (let x = 0; x < 15; x++) s.grain[cell(x, 3)] = 1;
  s.left = 15;
  s.chain = 9;
  s.vigil = 4;
  s.dreads = [mist(901, 12, 9)];
  assert.equal(has(fireOne(s, 0.4), 'crystal').length, 1);
  assert.ok(s.grain.some((g) => g > 2));
  assert.equal(s.left, s.grain.filter(Boolean).length);
  const last = Object.assign(lane(), { left: 3, chain: 9, vigil: 4, dreads: [mist(901, 12, 9)] });
  assert.equal(has(fireOne(last, 0.4), 'crystal').length, 0); // or a night could be kept going for ever
});

test('a charm unlocked tonight is on offer at the next dawn, once', () => {
  const s = newRun(4, ['quick', 'boots', 'magnet', 'pouch', 'rear']);
  unlock(s, 'toll');
  Object.assign(s, { phase: 'clear', clock: 0 });
  tick(s, STILL);
  assert.equal(s.offer[0], 'toll');
  assert.equal(new Set(s.offer.slice(0, 3)).size, 3);
  assert.deepEqual(s.offer.slice(3), ['purse']); // three lives: no mending on offer
  takeCharm(s, s.offer[1]);
  assert.deepEqual(s.fresh, []);
  assert.ok(s.deck.includes('toll'));
});

test('candles are optional, and one left unlit is worth something at dawn', () => {
  const s = lane();
  s.left = 1;
  s.grain[cell(9, 9)] = 1;
  s.grain[cell(2, 9)] = 2;
  const [dawn] = has(run(s, 1, { dir: RIGHT, fire: false }), 'dawn');
  assert.equal(dawn.unlit, 1);
});

test('dawn comes soon after a boss falls, whatever salt is left', () => {
  const s = lane();
  s.left = 1;
  s.grain[cell(1, 9)] = 1;
  s.boss = { id: 1, boss: true, type: 'sexton', size: 4, r: 1.35, x: 12, y: 9, vx: 0, vy: 0, hp: 1, max: 16, flash: 0, act: 9 };
  assert.equal(has(fireOne(s), 'bossDown').length, 1);
  assert.equal(s.phase, 'play');
  assert.equal(has(run(s, 3), 'dawn').length, 1);
});

test('in fog a far hunter wanders and a near one still comes', () => {
  const ends = (c) => {
    const s = newRun(3);
    s.fog = true;
    s.phase = 'play';
    s.player.c = START;
    const seen = new Set();
    for (let i = 0; i < 40; i++) { const g = hunter('hound', c); seen.add(choose(s, g)); }
    return seen.size;
  };
  const s = newRun(3), far = flood(s.wall, START), junction = (near) => far.findIndex((d, c) => d > 0 && NEXT[c].filter((n) => n >= 0 && !s.wall[n]).length > 2
    && (Math.abs(c % W - START % W) + Math.abs(Math.floor(c / W) - Math.floor(START / W)) <= 8) === near);
  assert.ok(ends(junction(false)) > 1);
  assert.equal(ends(junction(true)), 1);
});

test('an ember shot always goes off, even out of breath', () => {
  const s = lane();
  s.shots = [{ id: 1, kind: 'ember', x: 8, y: 9, dir: RIGHT, t: 0.1, turns: 2, hit: [], counts: true }];
  assert.equal(has(run(s, 0.3), 'blast').length, 1);
});

test('a dread never blows in on top of the keeper', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const s = lane();
    s.rng = seed * 7919;
    s.player.c = cell(1, 9);
    s.wall[cell(2, 9)] = 1;
    s.player.want = s.player.dir = LEFT;
    s.drift = 0;
    const p = at(s.player);
    for (let i = 0; i < 20 && !s.dreads.length; i++) tick(s, STILL);
    for (const d of s.dreads) assert.ok(Math.hypot(d.x - p[0], d.y - p[1]) > 3.5, `seed ${seed}: ${d.x},${d.y}`);
  }
});

test('spare salt packs a great shot, which goes through a line of the dead', () => {
  const s = lane();
  s.ammo = ammoMax(s);
  for (let i = 0; i < packSize(s); i++) s.souls.push({ id: i, x: 8, y: 9, vx: 0, vy: 0, t: 5 });
  assert.equal(has(run(s, 0.1), 'great').length, 1);
  s.wall[cell(10, 9)] = 1; // nor does a hedge stop it
  s.hunters = [hunter('gnawer', cell(12, 9), { hp: 3 }), hunter('shade', cell(14, 9))];
  s.dreads = [mist(901, 13, 8.2)];
  assert.equal(has(fireOne(s), 'burst').length, 3);
  assert.equal(s.ammo, ammoMax(s));
  assert.ok(s.packed < packSize(s));
});

test('each darkness adds its own rule to the ones before', () => {
  const at = (dark, night) => { const s = newRun(8, undefined, dark); while (s.night < night) { s.phase = 'charm'; takeCharm(s, null); } return s; };
  const fogs = (dark) => [2, 3, 6, 7, 8, 9].reduce((n, night) => n + Array.from({ length: 30 }, (_, i) => { const s = newRun(i, undefined, dark); while (s.night < night) { s.phase = 'charm'; takeCharm(s, null); } return s.fog; }).filter(Boolean).length, 0);
  assert.equal(fearMax(at(1, 3)), fearMax(at(0, 3)) / 2);
  assert.ok(fogs(2) > 2 * fogs(1));
  assert.ok(at(3, 6).drift === 2 * at(4, 6).drift);
  assert.equal(at(5, 5).boss.hp, 1.5 * at(4, 5).boss.hp);
  assert.equal(DARKNESS.length, 5);
});

test('darkness pays a fifth more for each step, and brings hunters back sooner', () => {
  const kill = (dark) => { const s = lane(); s.dark = dark; s.hunters = [hunter('shade', cell(11, 9))]; const [b] = has(fireOne(s, 0.4), 'burst'); return [b.points, s.graves[0].wait]; };
  const [plain, wait] = kill(0), [rich, sooner] = kill(5);
  assert.equal(rich, plain * 2);
  assert.ok(sooner < wait * 0.75);
});

test('each keeper brings their own gun', () => {
  const as = (who, dreads, wall) => { const s = lane(); s.who = who; s.dreads = dreads; if (wall) s.wall[wall] = 1; return s; };
  const line = () => [mist(901, 12, 9), mist(902, 14, 9)];
  assert.equal(has(fireOne(as('keeper', line())), 'burst').length, 1);
  assert.equal(has(fireOne(as('seamstress', line())), 'burst').length, 2);
  assert.equal(has(fireOne(as('pale', line(), cell(10, 9))), 'burst').length, 1);
  const g = newRun(5, undefined, 0, 'gambler'), kinds = new Set();
  g.phase = 'play';
  for (let i = 0; i < 80; i++) { g.ammo = 9; g.player.cool = 0; g.player.safe = 9; g.strange = null; g.packed = 0; for (const e of has(tick(g, { dir: -1, fire: true }), 'shot')) kinds.add(e.kind); }
  assert.ok(kinds.has(null) && kinds.size >= 3);
  assert.deepEqual([newRun(1, [], 0, 'widow').hp, newRun(1, [], 0, 'widow').charms], [1, { lantern: 1, rosary: 1 }]);
});

test('relics you lack turn up more often than ones you have', () => {
  let wanted = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = newRun(seed, undefined, 0, 'keeper', ['thimble']);
    Object.assign(s, { phase: 'play', left: 1 });
    for (const e of has(tick(s, STILL), 'relicOut')) if (e.id === 'thimble') wanted++;
  }
  assert.ok(wanted > 100, `${wanted} of 200`);
});

test('the yards, relics and charms of a seed do not depend on how the nights before were played', () => {
  const tour = (dawdle) => {
    const s = newRun(77), seen = [];
    for (let night = 1; night <= 4; night++) {
      s.hp = 9;
      s.phase = 'play';
      seen.push(s.wall.join(''), s.relicDue);
      for (let i = 0; i < dawdle; i++) rand(s);
      Object.assign(s, { phase: 'clear', clock: 0 });
      tick(s, STILL);
      seen.push(...s.offer);
      takeCharm(s, s.offer[0]);
    }
    return seen;
  };
  assert.deepEqual(tour(0), tour(37));
  assert.equal(new Set(tour(0).filter((x) => x?.length > 99)).size, 4); // and every night is a new yard
});

test('a great shot waits for somebody to fire it at', () => {
  const s = lane();
  s.packed = packSize(s);
  assert.equal(has(fireOne(s, 0), 'shot')[0].kind, null);
  assert.equal(s.packed, packSize(s));
  s.hunters = [hunter('shade', cell(12, 9))];
  s.player.cool = 0;
  assert.equal(has(fireOne(s), 'shot')[0].kind, 'great');
  assert.equal(s.packed, 0);
});

test('no keeper is offered a charm their gun makes useless', () => {
  for (const [who, id] of [['seamstress', 'pierce'], ['pale', 'bounce']]) {
    const s = newRun(3, [id, 'boots'], 0, who);
    Object.assign(s, { phase: 'clear', clock: 0 });
    tick(s, STILL);
    assert.deepEqual(s.offer, who === 'pale' ? ['boots', 'mend', 'purse'] : ['boots', 'purse']); // an empty place stays empty; the Pale One, with two lives, may mend
  }
});

test('every keeper has a great shot of their own, kept until it would hit', () => {
  const as = (who, hunters, charms) => { const s = Object.assign(lane(charms), { who, hunters }); s.packed = packSize(s); return s; };
  const all = (s, secs) => { s.player.want = s.player.dir; const ev = tick(s, { dir: -1, fire: true }); s.wall = s.wall.map((w, c) => (c === s.player.c ? 0 : 1)); return ev.concat(run(s, secs)); };
  const on = (x, y) => hunter('shade', cell(x, y));
  // needles: all four sides at once
  assert.equal(has(all(as('seamstress', [on(12, 9), on(4, 9), on(8, 5), on(8, 13)]), 0.5), 'burst').length, 4);
  // three salts at once
  assert.deepEqual(new Set(tickShots(as('gambler', [on(12, 9)]))), new Set(['ember', 'moon', 'storm']));
  // everything close by, nothing far off, and no shot at all
  const w = as('widow', [on(10, 9), on(6, 9), on(8, 6), on(15, 9)]), ev = all(w, 0.1);
  assert.equal(has(ev, 'burst').length, 3);
  assert.equal(w.shots.length, 0);
  assert.ok(w.player.safe > 0.5);
  const far = as('widow', [on(15, 9)]);
  tick(far, { dir: -1, fire: true });
  assert.equal(far.packed, packSize(far));
  // round the yard: it comes at whoever stands behind
  const p = as('pale', [on(3, 9)]);
  assert.equal(has(all(p, 1.2), 'burst').length, 1);
  assert.equal(p.shots.length, 0);
  // nobody's is lost on the empty air
  for (const who of ['keeper', 'seamstress', 'gambler', 'widow', 'pale']) { const s = as(who, []); tick(s, { dir: -1, fire: true }); assert.equal(s.packed, packSize(s), who); }
});
function tickShots(s) { tick(s, { dir: -1, fire: true }); return s.shots.map((b) => b.kind); }

test('whatever ended the last run comes back in your hat, and bursting it gives a life', () => {
  const grudge = (type) => ({ type, who: 'widow' });
  // a hunter: the first of its kind to rise, and only one
  const h = newRun(6, undefined, 0, 'keeper', [], grudge('shade'));
  h.phase = 'play';
  h.graves = [{ type: 'shade', wait: 0, c: -1, t: 0 }, { type: 'shade', wait: 0, c: -1, t: 0 }];
  h.player.safe = 9;
  run(h, 0.1);
  assert.deepEqual(h.hunters.map((g) => g.hat), ['widow', undefined]);
  // it takes one shot more, then the hat is yours, once
  const s = Object.assign(lane(), { grudge: grudge('shade') });
  s.hunters = [hunter('shade', cell(15, 9), { hp: 2, hat: 'widow' })];
  assert.equal(has(fireOne(s, 0.5), 'hat').length, 0);
  s.player = { ...s.player, c: cell(8, 9), p: 0, cool: 0 };
  assert.equal(has(fireOne(s, 0.4), 'hat').length, 1);
  assert.deepEqual([s.hp, s.grudge], [4, null]);
  // a dread: the hat goes down through the halves to the last wisp
  const d = newRun(6, undefined, 0, 'keeper', [], grudge('dread'));
  assert.equal(d.dreads.filter((g) => g.hat).length, 1);
  const m = Object.assign(lane(), { grudge: grudge('dread'), dreads: [{ ...mist(901, 12, 9), size: 2, r: 0.74, hat: 'widow' }] });
  assert.equal(has(fireOne(m, 0.28), 'hat').length, 0);
  assert.equal(m.dreads.filter((g) => g.hat).length, 1);
  // the same seed with nobody to settle with has no hats in it
  assert.ok(newRun(6).dreads.every((g) => !g.hat));
});

test('the dead gather round the last grain, and taking it bursts them all', () => {
  const s = lane({});
  s.grain[cell(16, 9)] = 1;
  s.left = s.total = 1;
  s.grudge = { type: 'shade', who: 'keeper' };
  s.hunters = [hunter('shade', cell(12, 9), { dir: LEFT, hp: 2, hat: 'keeper' }), hunter('hound', cell(13, 9), { dir: RIGHT })];
  s.dreads = [{ ...mist(901, 3, 3), size: 3, r: 1.15 }];
  assert.equal(has(tick(s, STILL), 'last')[0].c, cell(16, 9));
  s.player.safe = 99;
  const ev = run(s, 3, { dir: RIGHT, fire: false });
  assert.deepEqual([has(ev, 'last').length, has(ev, 'bang').length, has(ev, 'burst').length, has(ev, 'dawn').length], [0, 1, 3, 1]);
  assert.equal(has(ev, 'hat').length, 0); // a hat has to be won
  assert.ok(s.grudge);
});

test('a relic you own wakes when you catch it again, and one you lack does not', () => {
  const grab = (id, wanted = []) => { const s = Object.assign(lane(), { wanted, relic: { id, c: cell(8, 9), dir: RIGHT, p: 0, t: 9 } }); s.player.safe = 1; const ev = tick(s, STILL); return [s, has(ev, 'relic')[0], ev]; };
  assert.equal(grab('key', ['key'])[1].wakes, null);
  assert.equal(grab('key', ['key'])[0].packed, 0);
  assert.equal(grab('key')[0].packed, packSize(lane()));
  assert.equal(grab('button')[0].ammo, ammoMax(lane()));
  assert.equal(grab('die')[0].strange.n, 10);
  assert.ok(grab('ring')[0].chain >= 12);
  assert.ok(grab('locket')[0].player.safe > 7);
  const [f] = grab('eye');
  f.player.safe = 99;
  f.hunters = [hunter('hound', cell(14, 9))];
  run(f, 4);
  assert.equal(f.hunters[0].c, cell(14, 9)); // frozen
  run(f, 2);
  assert.notEqual(f.hunters[0]?.c, cell(14, 9));
  for (const id of Object.keys(RELICS)) assert.ok(WAKES[grab(id)[1].wakes], id);
});

test('All Souls: open yard, endless salt, no harm, a life for enough of them, then the charms', () => {
  const s = newRun(5);
  s.night = 3; s.phase = 'clear'; s.clock = 0; s.ammo = 4; s.packed = 9; s.strange = { kind: 'moon', n: 2 };
  const hp = s.hp, wanted = has(tick(s, STILL), 'feast')[0].goal;
  assert.equal(s.phase, 'ready');
  assert.ok(s.wall.every((w, c) => !w || c % W === 0 || c % W === W - 1 || c < W || c >= W * (H - 1)));
  for (let i = 0; i < 60; i++) tick(s, { dir: i % 30 ? -1 : RIGHT, fire: false });
  run(s, 3);
  s.dreads = [mist(950, ...at(s.player))]; // on top of the keeper
  const early = run(s, 5, { dir: -1, fire: true });
  assert.equal(has(early, 'caught').length + has(early, 'dry').length, 0);
  assert.deepEqual([s.ammo, s.packed, s.strange, s.chain], [4, 9, { kind: 'moon', n: 2 }, 0]);
  s.feast.n = wanted - 1;
  s.dreads = [];
  let won = 0, over = null;
  for (let i = 0; i < 60 * 30 && s.phase !== 'charm'; i++) {
    if (!over && i % 30 === 0) s.dreads = [{ ...mist(960 + i, ...at(s.player)), x: at(s.player)[0] + 1.5 }];
    for (const e of tick(s, { dir: RIGHT, fire: true })) { if (e.type === 'feastWon') won++; if (e.type === 'feastOver') over = e; }
  }
  assert.equal(won, 1); // once, however many more are burst
  assert.equal(s.hp, hp + 1);
  assert.ok(over.won && over.n >= wanted);
  assert.equal(s.phase, 'charm');
  takeCharm(s, s.offer[0]);
  assert.deepEqual([s.night, s.feast, s.phase], [4, null, 'ready']);
});

test('All Souls comes after the third and seventh nights only, and leaves the charms on offer alone', () => {
  const nights = Array.from({ length: 20 }, (_, i) => i + 1).filter(feastAfter);
  assert.deepEqual(nights, [3, 7, 13, 17]);
  const play = (fire) => { const s = newRun(77); s.night = 3; s.phase = 'clear'; s.clock = 0; for (let i = 0; i < 60 * 30 && s.phase !== 'charm'; i++) tick(s, { dir: i % 4, fire }); return s.offer; };
  assert.deepEqual(play(true), play(false));
});

const wearing = (...ids) => { const s = lane(); for (const id of ids) s.charms[id] = 1; s.player.safe = 99; return s; };

test('bonds are made of charms that can be worn together, and need both', () => {
  for (const [id, { of }] of Object.entries(BONDS)) {
    assert.ok(of.length === 2 && of.every((c) => CHARMS[c]), id);
    assert.deepEqual(bondsOf({ charms: { [of[0]]: 1 } }), [], id);
    assert.ok(bondsOf({ charms: { [of[0]]: 1, [of[1]]: 1 } }).includes(id), id);
    assert.deepEqual(wouldBind({ charms: { [of[0]]: 1 } }, of[1]).includes(id), true, id);
  }
});

test('Salt Trail burns the hunter who follows, one to a tile, and dies out', () => {
  const s = wearing('boots', 'coarse');
  s.player.safe = 0;
  s.hunters = [hunter('shade', cell(5, 9), { dir: RIGHT })];
  const ev = run(s, 0.6, { dir: RIGHT, fire: false });
  assert.ok(s.trail.length);
  assert.equal(has(ev, 'singe').length + has(ev, 'caught').length, has(ev, 'singe').length);
  run(s, 3, STILL);
  s.hunters = [];
  const at0 = s.trail.length;
  s.player.dir = s.player.want = LEFT;
  assert.ok(at0 <= 8);
});

test('Horseshoe turns a shot into an opening with one of the dead down it', () => {
  for (const on of [true, false]) {
    const s = newRun(3), shot = () => { s.phase = 'play'; s.player.safe = 99; s.hunters = []; s.dreads = []; s.graves = []; };
    shot();
    // an opening beside a straight run: find one in the yard itself
    let place = null;
    for (let c = 0; c < N && !place; c++) {
      const a = NEXT[c][RIGHT], b = a >= 0 ? NEXT[a][RIGHT] : -1, up = b >= 0 ? NEXT[b][UP] : -1;
      if ([c, a, b, up].every((n) => n >= 0 && !s.wall[n])) place = [c, up];
    }
    if (on) { s.charms.magnet = 1; s.charms.iron = 1; }
    Object.assign(s.player, { c: place[0], dir: RIGHT, want: RIGHT, p: 0 });
    s.ammo = 3;
    s.gift = { freeze: 9 };
    s.hunters = [hunter('shade', place[1])];
    const ev = tick(s, { dir: RIGHT, fire: true });
    for (let i = 0; i < 40; i++) ev.push(...tick(s, STILL));
    assert.equal(has(ev, 'burst').length, on ? 1 : 0, on ? 'bound' : 'apart');
  }
});

test('Bone Meal, Both Hands, Angelus and Procession do what they say', () => {
  const meal = wearing('shards', 'brine');
  meal.hunters = [hunter('shade', cell(11, 9), { hp: 1 })];
  meal.gift = { freeze: 9 };
  assert.ok(has(run(meal, 2, { dir: RIGHT, fire: true }), 'blast').length >= 2);

  const hands = wearing('quick', 'pouch');
  hands.packed = packSize(hands);
  hands.gift = { freeze: 9 };
  hands.hunters = [hunter('shade', cell(12, 9))];
  run(hands, 0.05, { dir: RIGHT, fire: true });
  assert.deepEqual([hands.packed, hands.strange?.n], [0, 10]);

  const bell = wearing('rosary', 'toll');
  bell.chain = 24; bell.vigil = 5; bell.ammo = 9;
  bell.gift = { freeze: 9 };
  bell.hunters = [hunter('shade', cell(11, 9)), hunter('hound', cell(2, 1))];
  const rung = run(bell, 1, { dir: RIGHT, fire: true });
  assert.equal(has(rung, 'toll').length, 1);
  assert.equal(bell.hunters.length, 0);

  assert.equal(lanterns(wearing('lantern')).length, 1);
  assert.equal(lanterns(wearing('lantern', 'wick')).length, 2);
});

test('a candle in the window is spent instead of a life, once a night and only if one is unlit', () => {
  const s = wearing('wick', 'rosary');
  const meet = () => { s.player.safe = 0; s.phase = 'play'; s.dreads = [mist(900, ...at(s.player))]; return tick(s, STILL); };
  const hp = s.hp;
  s.grain[cell(1, 3)] = 2;
  s.grain[cell(15, 3)] = 2;
  assert.equal(has(meet(), 'spared').length, 1);
  assert.deepEqual([s.hp, s.phase, s.grain.filter((g) => g === 2).length], [hp, 'play', 1]);
  assert.ok(s.player.safe > 2);
  assert.equal(has(meet(), 'caught').length, 1);
  const bare = wearing('wick', 'rosary');
  bare.grain = bare.grain.map((g) => (g === 2 ? 0 : g));
  bare.player.safe = 0;
  bare.dreads = [mist(900, ...at(bare.player))];
  assert.equal(has(tick(bare, STILL), 'caught').length, 1);
});

test('the dead do not sit on the last grain for ever', () => {
  const s = newRun(9);
  s.phase = 'play';
  const spot = s.grain.findIndex((g, c) => g === 1 && flood(s.wall, START)[c] > 14);
  s.grain = s.grain.map((g, c) => (c === spot ? 1 : 0));
  s.left = 1;
  Object.assign(s, { graves: [], dreads: [], drift: 999, relicDue: 0, hunters: ['hound', 'gnawer'].map((type) => hunter(type, spot, { id: type })) });
  Object.assign(s.player, { safe: 99 });
  s.wall = s.wall.slice();
  let away = 0, round = 0;
  for (let i = 0; i < 60 * 13; i++) {
    s.player.c = START; s.player.p = 0;
    tick(s, STILL);
    const near = s.hunters.filter((g) => Math.abs((g.c % W) - (spot % W)) + Math.abs(Math.floor(g.c / W) - Math.floor(spot / W)) <= 3).length;
    if (i > 60 * 4 && i < 60 * 8 && near) round++;
    if (i > 60 * 11 && !near) away++;
  }
  assert.ok(round > 100, 'they gather');
  assert.ok(away > 30, 'and then they come for you');
});

test('taking the last grain wins the night, whoever is reaching for you, and always with a bang', () => {
  const s = lane();
  s.hp = 1;
  s.grain[cell(8, 9)] = 1;
  s.left = 1;
  s.dreads = [mist(900, 8, 9)];
  const ev = tick(s, STILL);
  assert.deepEqual([has(ev, 'caught').length, has(ev, 'bang').length, has(ev, 'dawn').length, s.phase], [0, 1, 1, 'clear']);
  const two = lane({ magnet: 1 });
  two.grain[cell(9, 9)] = two.grain[cell(7, 9)] = 1;
  two.left = 2;
  assert.equal(has(tick(two, STILL), 'bang').length, 1); // both at once, so there never was a last one
});

test('the hat goes to a half of the dread that had it, however crowded the yard', () => {
  const s = lane();
  s.player.safe = 99;
  s.dreads = Array.from({ length: 30 }, (_, i) => ({ ...mist(1000 + i, 2, 2), size: 3, r: 1.15 }));
  s.dreads.unshift({ ...mist(900, 11, 9), size: 3, r: 1.15, hat: 'keeper' });
  run(s, 0.2, { dir: RIGHT, fire: true });
  const holders = s.dreads.filter((d) => d.hat);
  assert.deepEqual(holders.map((d) => d.size), [2]);
});

test('a relic that stills the dead saves you from one already within reach', () => {
  const s = lane();
  s.relic = { id: 'eye', c: cell(8, 9), dir: RIGHT, p: 0, t: 9 };
  s.hunters = [hunter('hound', cell(9, 9), { p: 0.1, dir: LEFT })];
  const first = tick(s, STILL);
  assert.equal(has(first, 'relic').length, 1);
  assert.ok(s.player.safe > 0.9);
  assert.equal(has([...first, ...run(s, 0.8)], 'caught').length, 0);
});

test('from far off the dead do not know the Pale One, and close by they do', () => {
  const heads = (who, gap) => {
    let towards = 0;
    for (let i = 0; i < 60; i++) {
      const s = newRun(i, undefined, 0, who), far = flood(s.wall, START), c = far.findIndex((d) => d === gap);
      if (c < 0) continue;
      s.scatter = false; s.fog = false;
      const g = hunter('hound', c, { dir: i % 4 }), aimed = choose({ ...s, who: 'keeper' }, g);
      if (choose(s, g) === aimed) towards++;
    }
    return towards;
  };
  assert.equal(heads('pale', 5), heads('keeper', 5));
  assert.ok(heads('pale', 16) < heads('keeper', 16) * 0.85);
});

// A keeper at dawn with a dare on the table, taken or not.
const dared = (id, prize = 'life', on = true, seed = 5) => {
  const s = newRun(seed);
  Object.assign(s, { night: 5, phase: 'charm', offer: ['boots', 'magnet', 'quick'], dare: { id, prize, on } });
  takeCharm(s, 'boots');
  return s;
};

test('each dare makes the night worse in its own way, and only if you took it', () => {
  const plain = dared('thin', 'life', false);
  assert.equal(plain.omen, null);
  assert.equal(plain.dare, null);
  assert.equal(grainsPerShot(dared('thin')), grainsPerShot(plain) + 3);
  assert.ok(plain.grain.includes(2) && !dared('snuffed').grain.includes(2));
  assert.equal(dared('blind').fog, true);
  assert.equal(dared('swarm').dreads.length, plain.dreads.length + 2);
  const speed = (s) => { s.phase = 'play'; s.player.safe = 99; s.dreads = []; s.hunters = [hunter('hound', cell(1, 1))]; const g = s.hunters[0]; let far = 0, was = g.p; for (let i = 0; i < 30; i++) { tick(s, STILL); far += (g.p - was + 1) % 1; was = g.p; } return far; };
  assert.ok(speed(dared('fleet')) > speed(plain) * 1.1);
});

test('a dare pays only if you were never caught, and only once', () => {
  const finish = (s, hurt) => {
    const ev = [];
    Object.assign(s, { phase: 'play', hurtTonight: hurt, hunters: [], dreads: [], relicDue: 0 });
    s.player.safe = 99;
    s.grain.fill(0);
    s.left = 0;
    for (let i = 0; i < 600 && s.phase !== 'charm'; i++) ev.push(...tick(s, STILL));
    return ev;
  };
  const life = dared('thin'), before = life.hp;
  assert.equal(has(finish(life, false), 'dawn')[0].dare, 'life');
  assert.equal(life.hp, before + 1);
  const hurt = dared('thin');
  finish(hurt, true);
  assert.equal(hurt.hp, before);

  const two = dared('thin', 'charm');
  finish(two, false);
  const [a, b] = two.offer, night = two.night;
  assert.ok(takeCharm(two, a));
  assert.equal(two.phase, 'charm');
  assert.ok(two.offer.includes(a) && !isOpen(two, a) && two.night === night); // it keeps its place, taken
  assert.ok(takeCharm(two, b));
  assert.equal(two.night, night + 1);
  assert.ok(two.charms[a] && two.charms[b]);
});

test('being caught loses the dare once, and no dare comes before a boss', () => {
  const s = dared('thin');
  Object.assign(s, { phase: 'play', hp: 5, dreads: [], hunters: [hunter('hound', s.player.c)] });
  s.player.safe = 0;
  assert.equal(has(run(s, 0.2), 'dareLost').length, 1);
  for (let seed = 1; seed < 20; seed++) {
    const t = newRun(seed);
    Object.assign(t, { night: 4, phase: 'clear', clock: 0.001, offer: [] });
    for (let i = 0; i < 2000 && t.phase !== 'charm'; i++) tick(t, STILL);
    assert.equal(t.dare, null);
  }
});

test('a charm says when it has helped you, and only then', () => {
  const ids = (ev) => has(ev, 'helped').map((e) => e.id);
  const shot = (charms, dreads) => { const s = lane(charms); s.player.safe = 99; s.dreads = dreads; return ids(run(s, 0.6, { dir: RIGHT, fire: true })); };
  assert.deepEqual(shot({ rear: 1 }, [mist(901, 12, 9)]), []);
  assert.ok(shot({ rear: 1 }, [mist(901, 5, 9)]).includes('rear'));
  assert.deepEqual(shot({ pierce: 1 }, [mist(901, 12, 9)]), []);
  assert.ok(shot({ pierce: 1 }, [mist(901, 11, 9), mist(902, 12, 9)]).includes('pierce'));
  const s = lane({ wick: 1 });
  s.grain[s.player.c] = 2;
  assert.deepEqual(ids(tick(s, STILL)), ['wick']);
});

test('a night waits for as long as you like, then sets off the way you press', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = newRun(seed), ways = waysOut(s), shut = [0, 1, 2, 3].find((d) => !ways.includes(d));
    const before = JSON.stringify([s.dreads, s.graves, s.hunters, s.time]);
    for (let i = 0; i < 600; i++) tick(s, { dir: -1, fire: i % 2 === 0 });
    assert.equal(s.phase, 'ready');
    if (shut !== undefined) { tick(s, { dir: shut, fire: false }); assert.equal(s.phase, 'ready'); }
    assert.equal(JSON.stringify([s.dreads, s.graves, s.hunters, s.time]), before);
    const way = ways[seed % ways.length], c = s.player.c;
    tick(s, STILL);
    assert.equal(has(tick(s, { dir: way, fire: false }), 'go').length, 1);
    for (let i = 0; i < 14; i++) tick(s, STILL);
    assert.equal(s.player.dir, way);
    assert.ok(s.player.c === NEXT[c][way] || s.player.p > 0);
  }
});

test('a key held since before the night does not start it, but one pressed early does', () => {
  const s = newRun(4), [way] = waysOut(s), tap = { dir: way, fire: false };
  for (let i = 0; i < 120; i++) tick(s, tap);
  assert.equal(s.phase, 'ready');
  tick(s, STILL);
  tick(s, tap);
  assert.equal(s.phase, 'play');
  const t = newRun(4);
  tick(t, STILL);
  tick(t, tap);
  for (let i = 0; i < 40; i++) tick(t, STILL);
  assert.equal(t.phase, 'play');
});

// Falls straight into a room and waits for the ground to stop moving.
const fallen = (kind, seed = 3, night = 4) => {
  const s = newRun(seed);
  Object.assign(s, { night, phase: 'play' });
  fallIn(s, kind, []);
  for (let i = 0; i < 60; i++) tick(s, STILL);
  return s;
};
const until = (s, input, done, secs = 10) => { const ev = []; for (let i = 0; i < secs * 60 && !done(); i++) ev.push(...tick(s, typeof input === 'function' ? input(i) : input)); return ev; };

test('a sinkhole opens near you on some nights, never with a boss, and closes if you leave it', () => {
  let seen = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = newRun(seed);
    while (s.night < 6) { if (s.night === 5) assert.ok(!s.pitDue); if (s.pitDue) seen++; if (s.pitDue) s.pits = 1; s.phase = 'charm'; takeCharm(s, null); }
    assert.equal(s.pits, 1); // everyone meets one by the fourth night
  }
  assert.ok(seen < 100, `${seen}`);
  const s = newRun(2);
  Object.assign(s, { phase: 'play', pitDue: true, left: Math.floor(s.total * 0.7), relicDue: 0, hunters: [], graves: [], dreads: [], drift: 999 });
  s.player.safe = 99;
  assert.equal(has(tick(s, STILL), 'pit').length, 1);
  const far = flood(s.wall, s.player.c)[s.pit.c];
  assert.ok(far >= 3 && far <= 9, `${far}`);
  s.grain.fill(0);
  assert.equal(has(until(s, { dir: s.player.dir === LEFT ? LEFT : s.player.dir, fire: false }, () => !s.pit, 21), 'pitShut').length + (s.below ? 1 : 0), 1);
});

test('on some nights a side gate leads below instead, on the walk through it the night chose', () => {
  let nights = 0, trips = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = newRun(seed);
    while (s.night < 7) { if (s.night === 1 || s.night === 5) assert.equal(s.gateDue, 0); else { nights++; if (s.gateDue) { trips++; assert.ok(s.gateDue >= 1 && s.gateDue <= 3); } } s.phase = 'charm'; takeCharm(s, null); }
  }
  assert.ok(trips > nights * 0.2 && trips < nights * 0.5, `${trips} of ${nights}`);
  const s = newRun(2), y = [...Array(H).keys()].find((r) => !s.wall[cell(0, r)]);
  Object.assign(s, { phase: 'play', night: 3, gateDue: 2, pitDue: false, relicDue: 0, hunters: [], dreads: [], graves: [], drift: 999 });
  Object.assign(s.player, { c: cell(1, y), p: 0, dir: LEFT, want: LEFT, safe: 99 });
  until(s, { dir: LEFT, fire: false }, () => s.gateDue === 1, 3);
  assert.equal(s.below, null);
  const ev = until(s, { dir: RIGHT, fire: false }, () => s.below, 3);
  assert.equal(has(ev, 'fall')[0]?.how, 'gate');
  assert.equal(s.gateDue, 0);
  until(s, STILL, () => s.below.age >= 0, 2);
  const score = s.score;
  Object.assign(s.below, { over: { won: true }, clock: 0, wave: 2 });
  until(s, STILL, () => !s.below, 2);
  assert.deepEqual([s.picks || 1, s.score > score, s.ammo], [1, true, ammoMax(s)]); // a gate pays salt and points, not a charm
});

test('deep in a room the prizes climb: a pick for the first wave, a life for the third, a pick again for the fifth', () => {
  const pays = (waves) => {
    const s = fallen('worm');
    s.hp = 2;
    Object.assign(s.below, { over: { won: waves > 0 }, clock: 0, wave: waves + 1 });
    until(s, STILL, () => !s.below, 2);
    return [s.picks || 1, s.hp];
  };
  assert.deepEqual([pays(0), pays(1), pays(2), pays(3), pays(5)], [[1, 2], [2, 2], [2, 2], [2, 3], [3, 3]]);
});

test('the yard holds still while you are below, and you climb out safe where you fell', () => {
  const s = newRun(3);
  Object.assign(s, { night: 4, phase: 'play' });
  s.hunters = [hunter('hound', cell(1, 1))];
  fallIn(s, 'lock', []);
  const yard = () => JSON.stringify([s.hunters, s.dreads, s.grain, s.left, s.time, s.player.c, s.hp]), before = yard();
  until(s, (i) => ({ dir: i % 4 ? -1 : i % 16 / 4, fire: i % 50 === 0 }), () => !s.below, 120);
  assert.equal(s.below, null);
  assert.equal(yard(), before);
  assert.deepEqual([s.phase, s.player.safe], ['ready', 2.5]);
});

test('the ranks wait for you, march, fall to your shots, and send a lower wave when the last is gone', () => {
  const s = fallen('ranks'), b = s.below, was = JSON.stringify(b.foes);
  for (let i = 0; i < 300; i++) tick(s, STILL);
  assert.equal(JSON.stringify(b.foes), was);
  const top = Math.min(...b.foes.map((f) => f.y));
  b.foes = [{ x: b.x, y: 8, col: 0, type: 'hound', worth: 1 }];
  b.drip = 99;
  b.hat = false;
  const score = s.score;
  let ev = until(s, (i) => ({ dir: -1, fire: i > 2 }), () => b.rest > 0);
  assert.equal(has(ev, 'knock').length, 1);
  assert.ok(s.score > score && b.tally > 0);
  assert.deepEqual(has(ev, 'wave').map((e) => e.n), [1]);
  ev = until(s, STILL, () => b.wave > 1, 3);
  assert.deepEqual([b.foes.length, b.hat, b.over], [32, true, null]); // your hat back, and a new wave
  assert.ok(Math.min(...b.foes.map((f) => f.y)) > top);
  b.hat = false;
  b.beat = b.drip = 99;
  b.drops = [{ x: b.x, y: FLOOR - 0.5 }];
  ev = until(s, STILL, () => !s.below);
  assert.deepEqual(has(ev, 'roomOver').map((e) => [e.won, e.waves]), [[true, 1]]); // beaten, but a wave was cleared
  assert.deepEqual(has(ev, 'climb').map((e) => e.won), [true]);
  assert.equal(s.picks, 2);
});

test('in the ranks one bone takes your hat, the next sends you up, and neither takes a life', () => {
  const s = fallen('ranks'), b = s.below, hp = s.hp;
  b.wait = false;
  b.beat = b.drip = 99;
  const hit = () => { b.drops = [{ x: b.x, y: FLOOR - 0.5 }]; return until(s, STILL, () => !b.drops.length || b.over, 1); };
  assert.equal(has(hit(), 'struck')[0].out, false);
  assert.equal(b.hat, false);
  b.dazed = 0;
  assert.equal(has(hit(), 'struck')[0].out, true);
  until(s, STILL, () => !s.below);
  assert.deepEqual([s.hp, s.picks || 1, s.phase], [hp, 1, 'ready']);
});

test('in the ossuary the skull breaks bones and comes back off the lid; two misses end it, a bare wall brings the next', () => {
  const s = fallen('ossuary'), b = s.below, hp = s.hp, score = s.score;
  assert.equal(b.bricks.length, 24);
  for (let i = 0; i < 120; i++) tick(s, STILL);
  assert.deepEqual(b.balls, []); // nothing moves until you do
  b.wait = false;
  const [one, two] = b.bricks;
  b.bricks = [one, two];
  b.x = one.x;
  const k = { x: one.x, y: one.y + 3, vx: 0, vy: -1 };
  b.balls = [k];
  let ev = until(s, STILL, () => b.bricks.length < 2, 2);
  assert.equal(has(ev, 'knock').length, 1);
  assert.ok(s.score > score && k.vy > 0);
  ev = until(s, STILL, () => k.vy < 0, 3);
  assert.equal(has(ev, 'lid').length, 1); // back up off the lid
  b.x = 12;
  b.balls = [{ x: 2, y: 15.4, vx: 0, vy: 1 }];
  assert.equal(has(until(s, STILL, () => !b.balls.length, 1), 'struck')[0].out, false);
  assert.equal(b.hat, false);
  b.balls = [{ x: 2, y: 15.4, vx: 0, vy: 1 }];
  assert.equal(has(until(s, STILL, () => !b.balls.length || b.over, 1), 'struck')[0].out, true);
  until(s, STILL, () => !s.below);
  assert.deepEqual([s.hp, s.picks || 1], [hp, 1]);

  const w = fallen('ossuary'), c = w.below;
  c.wait = false;
  c.bricks = [c.bricks[5]];
  c.balls = [{ x: c.bricks[0].x, y: c.bricks[0].y + 2, vx: 0, vy: -1 }];
  const lid = c.lid, speed = c.speed;
  ev = until(w, STILL, () => c.wave > 1, 3);
  assert.equal(has(ev, 'wave').length, 1);
  assert.deepEqual([c.bricks.length, c.balls, c.over], [24, [], null]);
  assert.ok(c.lid < lid && c.speed > speed && Math.min(...c.bricks.map((q) => q.y)) > 4); // a shorter lid, a quicker skull, and room above the wall
  ev = until(w, STILL, () => !w.below, 30);
  assert.deepEqual(has(ev, 'climb').map((e) => e.won), [true]);
  assert.equal(w.picks, 2);
});

test('in the ossuary boons fall from broken bones and are caught on the lid', () => {
  const s = fallen('ossuary'), b = s.below;
  b.wait = false;
  b.balls = [{ x: 4, y: 10, vx: 0.6, vy: -0.8 }];
  const catchIt = (kind) => { b.boons = [{ x: b.x, y: LID - 1, kind }]; return has(until(s, STILL, () => !b.boons.length, 1), 'boon').map((e) => e.kind); };
  const wide = lidOf(b);
  assert.deepEqual(catchIt('long'), ['long']);
  assert.ok(lidOf(b) > wide);
  b.balls = [{ x: 4, y: 10, vx: 0.6, vy: -0.8 }];
  catchIt('three');
  assert.equal(b.balls.length, 3);
  assert.ok(b.balls.every((k) => Math.abs(Math.hypot(k.vx, k.vy) - 1) < 0.3));
  b.hat = false;
  catchIt('hat');
  assert.equal(b.hat, true);
  catchIt('fire');
  b.balls = [{ x: b.bricks[0].x, y: b.bricks[0].y + 2.5, vx: 0, vy: -1 }];
  const many = b.bricks.length;
  until(s, STILL, () => b.balls[0].y < 2, 2);
  assert.ok(many - b.bricks.length >= 3 && b.balls[0].vy < 0); // a burning skull goes straight through the courses
  b.boons = [{ x: (b.x + 8) % 16, y: 10, kind: 'slow' }]; // one not caught is simply lost
  const missed = until(s, STILL, () => !b.boons.length, 3);
  assert.equal(has(missed, 'boon').length, 0);
  let dropped = 0; // bones let boons fall now and then, never more than two at once
  for (let i = 0; i < 400; i++) { const t = fallen('ossuary', i), q = t.below; q.wait = false; q.balls = [{ x: q.bricks[20].x, y: q.bricks[20].y + 1.2, vx: 0, vy: -1 }]; for (let k = 0; k < 8; k++) tick(t, STILL); dropped += q.boons.length; }
  assert.ok(dropped > 30 && dropped < 120, `${dropped}`);
});

test('the worm turns at toadstools, and a cut leaves a toadstool and a second head', () => {
  const s = fallen('worm'), b = s.below;
  b.caps = [];
  const w = b.worms[0], long = w.segs.length;
  w.segs = Array.from({ length: long }, (_, i) => ({ c: 8 - i, r: 5 }));
  w.prev = w.segs.map((p) => ({ ...p }));
  Object.assign(w, { dir: 1, vy: 1 });
  b.caps.push({ c: 9, r: 5, hp: 3 });
  b.t = 0.999;
  tick(s, { dir: -1, fire: true }); // the first press only wakes the room
  tick(s, STILL);
  assert.deepEqual([w.segs[0], w.dir], [{ c: 8, r: 6 }, -1]); // down a row and back the other way
  b.x = 5; b.y = 15.5; b.shots = [{ x: 5, y: 5.4 }]; b.t = 0; b.every = 99;
  w.prev = w.segs.map((p) => ({ ...p }));
  tick(s, STILL);
  assert.equal(b.worms.length, 2);
  assert.equal(wormLeft(b), long - 1);
  assert.ok(b.caps.some((k) => k.c === 5 && k.r === 5));
  assert.ok(b.worms.every((part) => part.dir === 1 || part.dir === -1));
});

test('the worm takes your hat first, ends it second, and is beaten when nothing is left of it', () => {
  const s = fallen('worm'), b = s.below;
  tick(s, { dir: -1, fire: true });
  b.every = 99;
  const touch = () => { const w = b.worms[0]; w.segs[0] = { c: Math.round(b.x), r: Math.round(b.y) }; w.prev[0] = { ...w.segs[0] }; b.dazed = 0; return tick(s, STILL); };
  assert.equal(has(touch(), 'struck')[0].out, false);
  assert.equal(b.hat, false);
  assert.equal(has(touch(), 'struck')[0].out, true);
  assert.deepEqual(b.over, { won: false });
  const t = fallen('worm'), c = t.below;
  tick(t, { dir: -1, fire: true });
  const long = wormLeft(c);
  c.worms = [];
  c.hat = false;
  assert.equal(has(tick(t, STILL), 'wave').length, 1);
  until(t, STILL, () => c.wave > 1, 3);
  assert.deepEqual([c.over, c.hat], [null, true]);
  assert.ok(wormLeft(c) > long); // a longer worm
});

test('when the charms run out, dawn offers tempering and an omen, and past the tenth night the rewards are always there', () => {
  const s = newRun(8);
  for (const [id, { max }] of Object.entries(CHARMS)) s.charms[id] = max;
  Object.assign(s, { phase: 'play', night: 12, endless: true, hp: 2, relicDue: 0, hunters: [], dreads: [], graves: [] });
  s.grain.fill(0); s.left = 0;
  until(s, STILL, () => s.phase === 'charm', 10);
  assert.equal(s.phase, 'charm');
  assert.deepEqual(s.offer.map((o) => o.split(':')[0]), ['temper', 'temper', 'omen', 'mend', 'purse', 'salt']);
  const omen = s.offer[2].split(':')[1];
  Object.assign(s, { picks: 5, ammo: 0, packed: 0 });
  Object.assign(s, { hp: MAX_LIVES });
  const score = s.score;
  takeCharm(s, 'mend'); // mending with full lives pays points
  assert.ok(s.score > score && s.hp === MAX_LIVES);
  assert.ok(isOpen(s, 'mend') && takeCharm(s, 'mend')); // a reward is never used up
  takeCharm(s, 'salt');
  assert.deepEqual([s.ammo, s.packed], [ammoMax(s), packSize(s)]);
  const tempered = s.offer[0].split(':')[1], was = s.charms[tempered];
  takeCharm(s, s.offer[0]);
  assert.equal(s.charms[tempered], was + 1);
  assert.ok(!isOpen(s, s.offer[0]) && !takeCharm(s, s.offer[0]));
  takeCharm(s, s.offer[2]);
  assert.deepEqual(s.curses, [omen]);
  assert.ok(daring(s, omen));
  assert.notEqual(s.dare?.id, omen);
});

test('lives stop at six and the rest are paid in points', () => {
  const s = newRun(5);
  Object.assign(s, { phase: 'play', hp: MAX_LIVES, night: 12, relicDue: 0, hunters: [], dreads: [], graves: [] });
  s.player.safe = 99;
  s.score = 10000;
  const before = s.score, ev = tick(s, STILL);
  assert.equal(has(ev, 'extra').length, 1);
  assert.equal(s.hp, MAX_LIVES);
  assert.ok(has(ev, 'spare')[0].points > 0 && s.score >= before + has(ev, 'spare')[0].points);
});

test('past the tenth night the dead rise harder', () => {
  const rise = (night) => {
    const s = newRun(5);
    Object.assign(s, { phase: 'play', night, relicDue: 0, hunters: [], dreads: [], graves: [{ c: START, type: 'shade', t: 0 }] });
    s.player.safe = 99;
    tick(s, STILL);
    return s.hunters[0].hp;
  };
  assert.equal(rise(10), rise(4));
  assert.ok(rise(14) > rise(10) && rise(20) > rise(14));
});

test('the bone lock judges each bone where it lies', () => {
  assert.deepEqual(mark([0, 1, 2, 3], [0, 1, 2, 3]), [2, 2, 2, 2]);
  assert.deepEqual(mark([0, 1, 2, 3], [3, 2, 1, 0]), [1, 1, 1, 1]);
  assert.deepEqual(mark([0, 1, 2, 3], [0, 2, 4, 5]), [2, 1, 0, 0]);
  assert.deepEqual(mark([0, 1, 2, 3], [5, 4, 2, 1]), [0, 0, 2, 1]);
  assert.deepEqual(mark([0, 1, 2, 3], [4, 0, 0, 5]), [0, 1, 1, 0]);
});

test('the bone lock opens for the right four, and after five wrong tries shows you out', () => {
  const tap = (s, input) => { tick(s, input); tick(s, STILL); };
  const turn = (s) => { while (s.below.at < 4) tap(s, { dir: -1, fire: true }); tap(s, { dir: -1, fire: true }); };
  const good = fallen('lock');
  assert.equal(new Set(good.below.code).size, 4);
  for (let i = 0; i < 4; i++) { while (good.below.row[i] !== good.below.code[i]) tap(good, { dir: UP, fire: false }); tap(good, { dir: RIGHT, fire: false }); }
  tap(good, { dir: -1, fire: true });
  assert.ok(good.below.rest > 0 && good.below.tally > 0);
  until(good, STILL, () => good.below.wave > 1, 3);
  assert.equal(good.below.most, 4); // the next lock allows a try fewer
  good.below.code = [5, 4, 3, 2];
  for (let i = 0; i < 4; i++) { assert.equal(good.below.over, null); turn(good); }
  assert.deepEqual(good.below.over, { won: true });
  until(good, STILL, () => !good.below);
  assert.equal(good.picks, 2);
  const bad = fallen('lock');
  bad.below.code = [5, 4, 3, 2];
  for (let i = 0; i < 5; i++) { assert.equal(bad.below.over, null); turn(bad); }
  assert.deepEqual(bad.below.over, { won: false });
});

test('a keeper wears eight charms at most, and a new one means letting one go', () => {
  const s = wearing('quick', 'lantern', 'rear', 'brine', 'boots', 'shards', 'coarse', 'iron');
  Object.assign(s, { phase: 'charm', offer: ['magnet', 'quick', 'mend'] });
  assert.equal(takeCharm(s, 'magnet'), false);
  assert.equal(takeCharm(s, 'magnet', 'pouch'), false); // only one that is worn can go
  assert.equal(takeCharm(s, 'magnet', 'iron'), true);
  assert.deepEqual([s.charms.iron, s.charms.magnet, Object.keys(s.charms).length], [undefined, 1, 8]);
  const more = wearing('quick', 'lantern', 'rear', 'brine', 'boots', 'shards', 'coarse', 'iron');
  Object.assign(more, { phase: 'charm', offer: ['quick'] });
  assert.equal(takeCharm(more, 'quick'), true); // one already worn grows without asking
  assert.equal(more.charms.quick, 2);
});

test('the Angelus rings once a night', () => {
  const bell = wearing('rosary', 'toll');
  bell.chain = 24; bell.vigil = 5; bell.ammo = 30; bell.gift = { freeze: 9 };
  bell.hunters = [hunter('shade', cell(11, 9)), hunter('hound', cell(2, 1))];
  assert.equal(has(run(bell, 1, { dir: RIGHT, fire: true }), 'toll').length, 1);
  bell.chain = 49; bell.hunters = [hunter('shade', cell(11, 9)), hunter('hound', cell(2, 1))];
  assert.equal(has(run(bell, 1, { dir: RIGHT, fire: true }), 'toll').length, 0);
});

test('a gleaner runs off eating salt, cannot catch you, and gives the salt back when caught', () => {
  const s = lane();
  s.night = 11;
  s.player.safe = 0;
  const g = hunter('gleaner', cell(12, 9), { dir: RIGHT });
  s.hunters = [g];
  for (let x = 9; x < W; x++) s.grain[cell(x, 9)] = 1;
  const before = s.left;
  run(s, 0.6, STILL);
  assert.ok(g.ate > 0 && before - s.left >= g.ate, 'it eats as it goes');
  assert.equal(s.hp, newRun(1).hp, 'and never catches anyone');
  Object.assign(g, { c: s.player.c, p: 0 });
  const ev = run(s, 0.05, STILL);
  assert.equal(s.hunters.length, 0);
  assert.ok(has(ev, 'gleaned').length === 1 && s.souls.length >= 4);
});

test('badges are earned once, from what happened or what was kept', () => {
  const keep = { badges: [], waves: {}, deepest: 0, relics: {} };
  assert.deepEqual(award([{ type: 'gleaned' }], null, keep), ['thief']);
  assert.deepEqual(award([{ type: 'gleaned' }], null, keep), []); // once only
  keep.waves = { ranks: 2, worm: 1, ossuary: 1 };
  assert.deepEqual(award([], null, keep), ['ranks']);
  keep.waves.lock = 1;
  keep.waves.ferry = 1;
  keep.deepest = 16;
  assert.deepEqual(award([{ type: 'dawn', night: 16, unhurt: true }], null, keep), ['dawn', 'clean', 'n15', 'holes']);
  const s = newRun(3);
  s.chain = 40;
  assert.deepEqual(award([], s, keep), ['streak']);
  keep.waves.ranks = 4; // the Captain sunk
  keep.waves.ferry = 4;
  assert.deepEqual(award([], null, keep), ['ferry', 'ranks5', 'ferry5']);
  assert.ok(Object.values(BADGES).every((b) => b.name && b.text && [0, 1, 2].includes(b.tier)));
});

test('some nights have a moon: never the first, a boss night or fog; the same for the same seed; and it changes the night', () => {
  const seen = {};
  let nights = 0, moons = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = newRun(seed), t = newRun(seed);
    while (s.night < 9) {
      if (s.night === 1 || s.night === 5 || s.fog) assert.equal(s.moon, null);
      else { nights++; if (s.moon) { moons++; seen[s.moon] = 1; } }
      assert.equal(s.moon, t.moon);
      for (const r of [s, t]) { r.phase = 'charm'; takeCharm(r, null); }
    }
  }
  assert.ok(moons > nights * 0.3 && moons < nights * 0.6, `${moons} of ${nights}`);
  assert.deepEqual(Object.keys(seen).sort(), Object.keys(MOONS).filter((id) => !MOONS[id].from).sort()); // the late moons wait
  const s = newRun(4);
  const plain = [worth(s, 100), grainsPerShot(s)];
  s.moon = 'blood';
  assert.equal(worth(s, 100), plain[0] * 2);
  s.moon = 'harvest';
  assert.equal(grainsPerShot(s), plain[1] - 2);
});

test('the ferry: a hop a square at a time, the road and the river take your hat, coffins carry you, and three moorings clear it', () => {
  const s = fallen('ferry'), b = s.below, hp = s.hp;
  const hop = (dir) => [...tick(s, { dir, fire: false }), ...tick(s, STILL)];
  const road = b.lanes.find((l) => l.kind === 'hearse' && l.r === BANK - 1);
  road.items = [{ x: b.x - 0.5, len: 2 }]; road.v = 0;
  assert.equal(has(hop(UP), 'struck')[0]?.out, false); // the first press wakes the room and hops into a hearse
  assert.deepEqual([b.hat, b.y], [false, BANK]);
  road.items = [];
  const water = b.lanes.find((l) => l.r === RIVER[1]);
  b.y = RIVER[1] + 1; b.x = 8.5; b.dazed = 0;
  water.items = [{ x: 7, len: 3 }]; water.v = 1;
  hop(UP);
  assert.equal(b.y, RIVER[1]);
  const x = b.x;
  for (let i = 0; i < 30; i++) tick(s, STILL);
  assert.ok(Math.abs(b.x - (x + water.dir * 0.5)) < 0.05); // carried
  water.items = [];
  assert.equal(has(tick(s, STILL), 'struck')[0]?.out, true); // in the water, hat already gone
  const t = fallen('ferry'), c = t.below;
  tick(t, { dir: -1, fire: true }); tick(t, STILL);
  for (const [i, m] of MOORINGS.entries()) {
    Object.assign(c, { x: m + 0.4, y: MOORED + 1 });
    c.lanes.find((l) => l.r === MOORED + 1).items = [{ x: m - 2, len: 4 }];
    const ev = [...tick(t, { dir: UP, fire: false }), ...tick(t, STILL)];
    assert.equal(has(ev, 'moor').length, 1, `mooring ${i}`);
    assert.equal(c.y, i < 2 ? BANK : c.y);
  }
  assert.ok(c.rest > 0 && c.tally > 0); // all three: the next wave
  Object.assign(c, { x: 5, y: MOORED + 1, rest: 0, hat: true });
  c.lanes.find((l) => l.r === MOORED + 1).items = [{ x: 3, len: 4 }];
  tick(t, STILL);
  assert.equal(has(tick(t, { dir: UP, fire: false }), 'struck').length, 1); // the wall between moorings
  assert.equal(s.hp, hp);
});

test('the jackdaw takes the newest charm, gives it back when shot, keeps it when it gets away', () => {
  const s = lane({ boots: 1, coarse: 2 });
  Object.assign(s, { night: 7, time: 30, dawAt: 20, shots: [] });
  let ev = run(s, DT * 2);
  assert.equal(has(ev, 'jackdaw').length, 1);
  Object.assign(s.daw, { x: 8.3, y: 9, vx: 0, vy: 0 }); // on top of the keeper at (8, 9)
  s.player.safe = 0;
  ev = run(s, DT * 2);
  assert.deepEqual(has(ev, 'stolen').map((e) => e.id), ['coarse']);
  assert.deepEqual(s.charms, { boots: 1, coarse: 1 });
  run(s, 0.4);
  assert.equal(has(run(s, 0.4), 'stolen').length, 0, 'one charm and it is off');
  const score = s.score;
  s.shots = [{ x: s.daw.x, y: s.daw.y, dir: RIGHT, t: 1, hit: [], kind: null }];
  ev = run(s, DT);
  assert.equal(has(ev, 'recovered')[0]?.id, 'coarse');
  assert.deepEqual(s.charms, { boots: 1, coarse: 2 });
  assert.ok(s.score > score && s.daw === null);

  const t = lane({ boots: 1 });
  Object.assign(t, { night: 7, time: 30, dawAt: 20, shots: [] });
  run(t, DT);
  Object.assign(t.daw, { x: 8.3, y: 9.2 });
  t.player.safe = 0;
  run(t, DT * 2);
  assert.deepEqual(t.charms, {});
  ev = run(t, 12);
  assert.deepEqual(has(ev, 'dawGone').map((e) => e.id), ['boots']);
  assert.deepEqual([t.daw, t.charms], [null, {}]);
});

test('jackdaws come from night six, on about half the nights, never to a keeper with nothing to take', () => {
  let nights = 0, comes = 0;
  for (let seed = 0; seed < 40; seed++) {
    const s = newRun(seed);
    while (s.night < 12) {
      if (s.night < 6 || s.night === 10) assert.equal(s.dawAt, 0);
      else { nights++; if (s.dawAt) comes++; }
      s.phase = 'charm'; takeCharm(s, null);
    }
  }
  assert.ok(comes > nights * 0.35 && comes < nights * 0.8, `${comes} of ${nights}`);
  const bare = lane({});
  Object.assign(bare, { night: 7, time: 30, dawAt: 20 });
  assert.equal(has(run(bare, 1), 'jackdaw').length, 0);
});

test('past night ten some of the dead wear charms: warded ones shrug off blasts but not a shot, and pay three times', () => {
  let risen = 0, worn = 0;
  const kinds = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const s = newRun(seed);
    while (s.night < 14) { s.phase = 'charm'; takeCharm(s, null); }
    const ev = [];
    s.phase = 'play';
    for (let i = 0; i < 1800 && s.phase === 'play'; i++) { s.player.safe = 9; ev.push(...tick(s, STILL)); }
    for (const e of has(ev, 'rise')) { risen++; if (e.good) { worn++; kinds.add(e.good); } }
  }
  assert.ok(worn > risen * 0.15 && worn < risen * 0.6, `${worn} of ${risen}`);
  assert.equal(kinds.size, 3);
  const s = lane({});
  s.night = 1;
  s.hunters = [hunter('shade', cell(11, 9), { good: 'ward' }), hunter('shade', cell(12, 9))];
  s.shots = [{ x: 11.6, y: 9, dir: RIGHT, t: 1, hit: [], kind: 'ember', why: null }];
  const ev = run(s, DT * 3);
  assert.deepEqual(s.hunters.map((h) => h.good), ['ward'], 'the blast took the plain one only');
  assert.ok(has(ev, 'warded').length);
  const before = s.score;
  s.chain = 0;
  s.shots = [{ x: 10.6, y: 9, dir: RIGHT, t: 1, hit: [], kind: null, counts: true }];
  const hit = has(run(s, 0.2), 'burst');
  assert.deepEqual([hit.length, hit[0].good, hit[0].points], [1, 'ward', 300]);
});

test('the second night always has a sinkhole waiting', () => {
  for (let seed = 0; seed < 50; seed++) {
    const s = newRun(seed);
    s.phase = 'charm'; takeCharm(s, null);
    assert.equal(s.night, 2);
    assert.ok(s.pitDue, `seed ${seed}`);
  }
});

test('every hat but the first comes with a real badge, and is owned once that badge is', async () => {
  const { HATS, owned, hatFor } = await import('../src/hats.js');
  for (const [id, h] of Object.entries(HATS)) if (h.from) { assert.ok(BADGES[h.from], id); assert.equal(hatFor(h.from), id); }
  assert.deepEqual(owned({ badges: [] }), ['topper']);
  assert.deepEqual(owned({ badges: ['daw', 'n15'] }), ['topper', 'feather', 'cowl']);
});

test('the Banshee walks on nights XV and XXV: she lights her row and column, then wails down them', () => {
  const s = newRun(5);
  while (s.night < 15) { s.phase = 'charm'; takeCharm(s, null); }
  assert.equal(s.boss.type, 'banshee');
  Object.assign(s, { phase: 'play', hunters: [], graves: [], dreads: [] });
  s.player.safe = 0;
  const [px, py] = at(s.player);
  Object.assign(s.boss, { x: px + 5, y: py + 0.2, act: WIND + 0.1, vx: 0, vy: 0 }); // in your row
  let ev = [];
  for (let i = 0; i < 40 && s.phase === 'play'; i++) ev.push(...tick(s, STILL));
  assert.ok(has(ev, 'keen').length, 'she draws breath first');
  assert.equal(has(ev, 'caught').length, 0, 'and the breath does no harm');
  for (let i = 0; i < 100 && s.phase === 'play'; i++) ev.push(...tick(s, STILL));
  assert.ok(has(ev, 'wail').length);
  assert.equal(has(ev, 'caught')[0]?.ghost, 'banshee');

  const t = newRun(5);
  while (t.night < 15) { t.phase = 'charm'; takeCharm(t, null); }
  Object.assign(t, { phase: 'play', hunters: [], graves: [], dreads: [] });
  t.player.safe = 0;
  const [qx, qy] = at(t.player);
  Object.assign(t.boss, { x: qx + 4, y: qy + 3, act: 0.5, vx: 0, vy: 0 }); // out of line
  ev = [];
  for (let i = 0; i < 90; i++) ev.push(...tick(t, STILL));
  assert.ok(has(ev, 'wail').length);
  assert.equal(has(ev, 'caught').length, 0);
});

test('every dawn offers a life and a purse, and neither is worn or makes room', () => {
  const s = wearing('quick', 'lantern', 'rear', 'brine', 'boots', 'shards', 'coarse', 'iron');
  Object.assign(s, { phase: 'clear', clock: 0, night: 2, hp: 2 });
  tick(s, STILL);
  assert.deepEqual(s.offer.slice(-2), ['mend', 'purse']);
  assert.ok(!s.offer.includes('salt')); // salt joins after the tenth night
  const worn = { ...s.charms };
  assert.equal(takeCharm(s, 'mend'), true);
  assert.deepEqual([s.hp, s.charms], [3, worn]);
  const full = wearing('quick');
  Object.assign(full, { phase: 'clear', clock: 0, night: 4, hp: MAX_LIVES });
  tick(full, STILL);
  assert.ok(!full.offer.includes('mend') && full.offer.includes('purse')); // lives not low: no life to offer
  const score = full.score;
  assert.equal(takeCharm(full, 'purse'), true);
  assert.equal(full.score - score, worth(full, 4000));
  assert.ok(!CHARMS.wax); // a life is never a charm
});

test('the Banshee and the deep nights have badges, and each new deep badge brings a hat', async () => {
  const { hatFor } = await import('../src/hats.js');
  const keep = { badges: [], deepest: 51, waves: {}, relics: {} };
  const won = award([{ type: 'bossDown', ghost: 'banshee' }], null, keep);
  assert.ok(['banshee', 'n20', 'n25', 'n40', 'n50'].every((id) => won.includes(id)));
  assert.deepEqual(['banshee', 'n20', 'n25', 'n50'].map(hatFor), ['veil', 'bicorne', 'wreath', 'halo']);
});

test('past night XX most nights have a moon, and two late ones: the Red Moon charms every one of the dead, the Eclipse puts out the candles', () => {
  const seen = {};
  let nights = 0, moons = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = newRun(seed);
    Object.assign(s, { night: 20, endless: true });
    while (s.night < 24) {
      s.phase = 'charm';
      takeCharm(s, null);
      if (s.fog || s.night % 10 === 5) continue;
      nights++;
      if (s.moon) { moons++; seen[s.moon] = 1; }
      if (s.moon === 'eclipse') assert.equal(s.grain.filter((g) => g === 2).length, 0);
      if (s.moon === 'eclipse') assert.equal(s.left, s.grain.filter((g) => g === 1 || g > 2).length);
      if (s.moon === 'red') {
        Object.assign(s, { phase: 'play' });
        for (let i = 0; i < 1200 && s.hunters.length < 3; i++) { s.player.safe = 99; s.graves.forEach((g) => { g.t = Math.min(g.t, 0.05); }); tick(s, STILL); }
        assert.ok(s.hunters.length && s.hunters.every((h) => h.good || h.type === 'gleaner'), `seed ${seed}`);
      }
    }
  }
  assert.ok(moons > nights * 0.7, `${moons} of ${nights}`);
  assert.ok(seen.red && seen.eclipse);
});

test('Moonwatcher wants a dawn under every moon', () => {
  const keep = { badges: [], deepest: 1, waves: {}, relics: {}, moons: {} };
  for (const m of Object.keys(MOONS).slice(1)) keep.moons[m] = 1;
  assert.ok(!award([], null, keep).includes('moons'));
  keep.moons[Object.keys(MOONS)[0]] = 1;
  assert.ok(award([], null, keep).includes('moons'));
});

test('nights in a row not caught raise the dawn pay, and being caught breaks the chain loudly', () => {
  const dawn = (s, hurt) => {
    Object.assign(s, { night: 4, phase: 'play', hurtTonight: hurt, hunters: [], dreads: [], relicDue: 0, omen: null });
    s.player.safe = 99;
    s.grain.fill(0);
    s.left = 0;
    return run(s, 0.2).find((e) => e.type === 'dawn');
  };
  assert.deepEqual([1, 2, 3, 7, 12].map(cleanPay), [1, 1.5, 2, 4, 4]);
  const s = newRun(5);
  assert.equal(dawn(s, false).clean, 1);
  const second = dawn(s, false);
  assert.deepEqual([second.clean, second.pay], [2, 1.5]);
  const third = dawn(s, false);
  assert.ok(third.bonus > second.bonus);
  const lane = newRun(5);
  Object.assign(lane, { phase: 'play', clean: 3, hp: 3 });
  lane.player.safe = 0;
  lane.dreads = [mist(900, ...at(lane.player))];
  assert.deepEqual(has(tick(lane, STILL), 'chainLost').map((e) => e.pay), [2.5]);
  assert.equal(lane.clean, 0);
  const caught = dawn(lane, true);
  assert.deepEqual([caught.clean, caught.pay], [0, 1]);
});

test('every fourth wave of the ranks is the Bone Captain: he throws fans of bones, and his ranks fall with him', () => {
  assert.deepEqual([3, 4, 5, 8].map(captainWave), [false, true, false, true]);
  const s = fallen('ranks'), b = s.below;
  b.wave = 3;
  b.foes = [];
  until(s, (i) => ({ dir: -1, fire: i === 1 }), () => b.wave === 4, 4);
  const c = b.chief;
  assert.ok(c && c.hp === c.max && c.max >= 6);
  assert.equal(b.foes.length, 8);
  b.hat = true;
  b.dazed = 99; // bones pass through while he is watched
  const fans = has(until(s, STILL, () => false, 3), 'volley');
  assert.ok(fans.length >= 1);
  assert.ok(b.drops.some((d) => d.vx), 'his bones fan out');
  c.hp = 2;
  b.foes = [{ x: 15.4, y: 3, col: 7, type: 'hound', worth: 1 }]; // one left, out of his way
  b.beat = 99;
  b.stones = [];
  const score = s.score;
  const ev = until(s, (i) => { c.t = 0; b.x = 8; b.drops = []; return { dir: -1, fire: i % 2 === 0 }; }, () => !b.chief, 5);
  assert.deepEqual(has(ev, 'chiefHit').map((e) => e.left), [1, 0]);
  assert.equal(has(ev, 'chiefDown').length, 1);
  assert.equal(b.foes.length, 0);
  assert.ok(s.score > score);
  until(s, STILL, () => b.wave === 5, 3);
  assert.equal(b.chief, null);
  assert.equal(b.foes.length, 32);
});

test('every room below has boons: caught in the ranks and the worm, hopped onto in the ferry, earned in the lock', () => {
  // The ranks: walk under it, and every sling fans out three ways.
  const r = fallen('ranks'), rb = r.below;
  tick(r, { dir: -1, fire: true });
  rb.drip = rb.beat = 99;
  rb.boons = [{ x: rb.x, y: FLOOR - 0.6, kind: 'spread' }];
  let ev = until(r, STILL, () => rb.spread > 0, 1);
  assert.deepEqual(has(ev, 'boon').map((e) => e.kind), ['spread']);
  rb.shots = [];
  rb.cool = 0;
  tick(r, { dir: -1, fire: true });
  assert.equal(rb.shots.length, 3);
  rb.stones = [];
  rb.boons = [{ x: rb.x, y: FLOOR - 0.2, kind: 'mend' }];
  tick(r, STILL);
  assert.equal(rb.stones.length, 12); // the headstones stand again
  // The worm: Worm stills stops it where it is.
  const w = fallen('worm'), wb = w.below;
  tick(w, { dir: -1, fire: true });
  wb.boons = [{ x: wb.x, y: wb.y, kind: 'still' }];
  tick(w, STILL);
  const head = { ...wb.worms[0].segs[0] };
  until(w, STILL, () => false, 2);
  assert.deepEqual(wb.worms[0].segs[0], head);
  // The ferry: hop onto it, and the road slows.
  const f = fallen('ferry'), fb = f.below;
  fb.boons = [{ x: fb.x, y: BANK - 1, kind: 'calm' }];
  fb.lanes = [];
  tick(f, { dir: -1, fire: true });
  ev = [...tick(f, { dir: 0, fire: false })];
  assert.deepEqual(has(ev, 'boon').map((e) => e.kind), ['calm']);
  assert.ok(fb.calm > 0 && !fb.boons.length);
  // The lock: a try with a bone in its place sometimes shows a bone of the answer.
  let shown = 0;
  for (let seed = 1; seed <= 12 && !shown; seed++) {
    const l = fallen('lock', seed), lb = l.below;
    lb.row = [lb.code[0], ...[...Array(6).keys()].filter((n) => !lb.code.includes(n)).slice(0, 2), lb.code[0] === 0 ? 1 : 0].slice(0, SLOTS);
    lb.at = SLOTS;
    for (const e of tick(l, { dir: -1, fire: true })) if (e.type === 'boon') shown += lb.shown.length;
  }
  assert.ok(shown > 0);
});

test('a gilded ghost flees, cannot hurt you, pays a fortune when caught, and sinks if left', () => {
  const s = lane();
  s.hp = 3;
  s.hunters = [{ ...hunter('hound', cell(9, 9)), gild: GILD.t, hp: 1 }];
  const ev = run(s, 1.5, { dir: RIGHT, fire: false });
  assert.equal(s.hp, 3);
  const gilt = has(ev, 'gilt');
  assert.equal(gilt.length, 1);
  assert.ok(gilt[0].wakes && has(ev, 'burst')[0].points >= 1000);
  assert.equal(s.graves.length, 1); // it comes back as an ordinary hound
  const t = lane();
  t.hunters = [{ ...hunter('shade', cell(1, 1)), gild: 0.3, hp: 1 }];
  t.player.c = cell(15, 17);
  const gone = run(t, 0.5, { dir: 0, fire: false });
  assert.equal(has(gone, 'gildGone').length, 1);
  assert.equal(t.hunters.length, 0);
});

test('gilded ghosts turn up now and then: on some nights, never twice a night', () => {
  let nights = 0, gilded = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = newRun(seed);
    s.night = 4;
    let rises = 0;
    for (let i = 0; i < 20; i++) { s.graves.push({ type: "hound", wait: 0, c: -1, t: 0 }); for (const e of tick(s, { dir: 0, fire: false })) if (e.type === 'rise' && e.gild) rises++; s.hunters = []; s.phase = 'play'; s.player.safe = 9; }
    nights++;
    assert.ok(rises <= 1);
    gilded += rises;
  }
  assert.ok(gilded >= 5 && gilded <= 25, `${gilded} of ${nights}`);
});

test('no grace runs out with you inside the thing: safe time, a freeze, the King breath', () => {
  // Safe time ends with a hound on top of you: it must leave you first.
  const s = lane();
  s.hp = 3;
  s.player.safe = 0.2;
  s.hunters = [hunter('hound', s.player.c)];
  const pin = () => Object.assign(s.hunters[0], { c: s.player.c, p: s.player.p, dir: s.player.dir });
  for (let t = 0; t < 1; t += DT) { pin(); tick(s, STILL); }
  assert.equal(s.hp, 3);
  // Frozen dead stand still and catch no one.
  const f = lane();
  f.hp = 3;
  f.gift = { freeze: 2 };
  f.hunters = [hunter('hound', cell(9, 9))];
  f.dreads = [{ id: 7, size: 2, r: 0.8, ...Object.fromEntries([['x', at(f.player)[0] + 0.3], ['y', at(f.player)[1]]]), vx: 0, vy: 0, hp: 1, flash: 0 }];
  run(f, 1.5, { dir: RIGHT, fire: false });
  assert.equal(f.hp, 3);
  // The Hollow King swells, then breathes wisps that are only mist for a moment.
  const k = lane();
  k.boss = { id: 99, boss: true, type: 'king', size: 4, r: 1.35, x: 2, y: 2, vx: 0, vy: 0, hp: 40, max: 40, flash: 0, act: INHALE + 0.1 };
  const ev = run(k, 0.9);
  assert.equal(has(ev, 'inhale').length, 1);
  assert.ok(k.dreads.filter((d) => d.thin).every((d) => d.born > k.time));
});

test('dreads turn back at the top and bottom of the yard rather than coming out at the far side', () => {
  const s = lane();
  s.drift = 99;
  s.dreads = [{ id: 7, size: 1, r: 0.5, x: 3, y: 17.5, vx: 0, vy: 2, hp: 1, flash: 0 }];
  s.player.safe = 99;
  run(s, 1);
  assert.ok(s.dreads[0].vy < 0 && s.dreads[0].y > 15);
});

test('the bone lock never drops below four tries: it grows from six bones to seven, then eight', async () => {
  const { lockSize } = await import('../src/below.js');
  assert.deepEqual([1, 2, 3, 4, 9].map(lockSize), [[6, 5], [6, 4], [7, 4], [8, 4], [8, 4]]);
  const s = fallen('lock'), b = s.below;
  Object.assign(b, { wave: 3 });
  for (let i = 0; i < 8; i++) { tick(s, { dir: UP, fire: false }); tick(s, STILL); }
  assert.ok(b.row[0] < 6); // wave I still cycles six
});

test('the ranks: no bone from point-blank, and the grave line costs your hat before it costs the room', () => {
  const s = fallen('ranks'), b = s.below;
  tick(s, { dir: -1, fire: true });
  b.stones = [];
  b.beat = 99;
  for (const f of b.foes) f.y = 12.5; // all of them low, short of the line
  b.drip = 0;
  b.drops = [];
  tick(s, STILL);
  assert.equal(b.drops.length, 0);
  for (const f of b.foes) f.y = 14.7;
  const ev = [...tick(s, STILL)];
  assert.ok(has(ev, 'pushed').length && s.below && !b.hat);
  assert.ok(b.foes.every((f) => f.y < 12));
});

test('on a coffin a step aside is exactly one step', () => {
  const s = fallen('ferry'), b = s.below;
  tick(s, { dir: -1, fire: true });
  const lane = b.lanes.find((l) => l.r === RIVER[0]);
  Object.assign(b, { y: RIVER[0], x: 7.3, dazed: 0 });
  lane.items = [{ x: 5, len: 6 }];
  lane.v = 0;
  tick(s, { dir: RIGHT, fire: false });
  assert.ok(Math.abs(b.x - 8.3) < 1e-9, `${b.x}`);
});

test('named yards: about a night in three from night III, each one whole, the chapel walled in, never on a boss night', async () => {
  const { YARDS, CHAPEL } = await import('../src/maze.js');
  const seen = {};
  let nights = 0, named = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = newRun(seed);
    for (let n = 2; n <= 12; n++) {
      s.phase = "charm"; s.offer = []; takeCharm(s, null); // the next night
      nights++;
      if (!s.yard) continue;
      named++;
      seen[s.yard] = (seen[s.yard] || 0) + 1;
      assert.ok(s.night >= 3 && !s.boss && YARDS[s.yard]);
      const far = flood(s.wall, START);
      assert.ok(s.wall.every((w, c) => w || far[c] >= 0));
      if (s.yard === 'chapel') assert.ok(s.wall[cell(8, 9)] && s.wall[cell(CHAPEL.x0, CHAPEL.y0)]);
    }
  }
  assert.deepEqual(Object.keys(seen).sort(), Object.keys(YARDS).sort());
  assert.ok(named / nights > 0.18 && named / nights < 0.4, `${named} of ${nights}`);
});

test('the last boon caught below comes up to the yard as a woken power', () => {
  const s = fallen('worm'), b = s.below;
  tick(s, { dir: -1, fire: true });
  b.boons = [{ x: b.x, y: b.y, kind: 'still' }];
  tick(s, STILL);
  assert.equal(b.carry, 'still');
  b.over = { won: false };
  b.clock = 0;
  const ev = [...tick(s, STILL)];
  assert.deepEqual(has(ev, 'carried').map((e) => e.wakes), ['freeze']);
  assert.ok(!s.below && s.gift.freeze > 0);
});

test('with rooms switched off, no sinkhole opens and no gate leads below', () => {
  const s = lane();
  Object.assign(s, { noRooms: true, pitDue: true, gateDue: 1, left: 100, total: 100 });
  s.left = 60;
  run(s, 3, { dir: RIGHT, fire: false });
  s.crossed = true;
  run(s, 0.1);
  assert.equal(s.pit, null);
  assert.equal(s.below, null);
});

test('the named yards ask something: round the chapel to be blessed, a deal at the crossroads, strange salt in the ruin', async () => {
  const { YARDS, CROSS, cell: c } = await import('../src/maze.js');
  const find = (kind) => { for (let seed = 1; seed < 400; seed++) { const s = newRun(seed); for (let n = 1; n < 9; n++) { if (s.yard === kind) return s; s.phase = 'charm'; s.offer = []; takeCharm(s, null); } } };
  const ch = find('chapel');
  Object.assign(ch, { phase: 'play', hunters: [], dreads: [], graves: [], drift: 99 });
  ch.player.safe = 99;
  const ev = [];
  for (const [x, y] of [[8, 6], [11, 9], [8, 12], [5, 9]]) { ch.player.c = c(x, y); ch.player.p = 0; ev.push(...tick(ch, { dir: -1, fire: false })); }
  assert.equal(has(ev, 'blessed').length, 1);
  assert.ok(ch.fear > 0 && ch.blessed);
  const cr = find('cross');
  Object.assign(cr, { phase: 'play', hunters: [], dreads: [], graves: [], drift: 99 });
  cr.player.c = CROSS; cr.player.p = 0;
  assert.equal(has(tick(cr, { dir: -1, fire: false }), 'deal').length, 1);
  assert.ok(cr.gift.double > 0 && cr.dealt);
  const ru = find('ruin');
  assert.ok(ru.grain.filter((g) => g > 2).length >= 8);
  assert.ok(YARDS.ruin.short);
});

test('every fourth wave of the ossuary is the skull wall: eyes take three blows, the jaw spits and cracks the lid', async () => {
  const { skullWave, lidOf } = await import('../src/below.js');
  assert.ok(skullWave(4) && !skullWave(3));
  const s = fallen('ossuary'), b = s.below;
  tick(s, { dir: -1, fire: true });
  b.wave = 3; // the next wave is the fourth
  b.rest = DT / 2;
  until(s, STILL, () => b.bricks.some((q) => q.eye), 1);
  const eyes = b.bricks.filter((q) => q.eye);
  assert.equal(eyes.length, 2);
  assert.ok(eyes.every((q) => q.hp === 3));
  // A spat bone that lands on the lid cracks it short.
  const before = lidOf(b);
  b.spits = [{ x: b.x, y: LID - 0.2 }];
  b.spit = 99;
  const ev = [...tick(s, STILL)];
  assert.equal(has(ev, 'cracked').length, 1);
  assert.ok(lidOf(b) < before);
  // Knock an eye three times.
  b.balls = [];
  let hits = 0;
  for (let i = 0; i < 3; i++) {
    const eye = b.bricks.find((q) => q.eye);
    b.balls = [{ x: eye.x, y: eye.y + 0.9, vx: 0, vy: -1 }];
    for (let t = 0; t < 30 && b.balls.length && b.balls[0].vy < 0; t++) for (const e of tick(s, STILL)) if (e.type === 'eyeHit' || e.type === 'eyeOut') hits++;
  }
  assert.equal(hits, 3);
  assert.equal(b.bricks.filter((q) => q.eye).length, 1);
});
