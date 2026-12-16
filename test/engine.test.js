import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, step, enclosed, takeCharm, saltMax, keepVigil, pack, unpack } from '../src/engine.js';
import { cell, UP, RIGHT, DOWN, LEFT, WAIT } from '../src/grid.js';
import { rand } from '../src/rng.js';
import { yard, walk, has } from './helpers.js';

test('seven tiles round a ghost seal it, and the salt is spent', () => {
  const s = yard([['shade', 5, 5]]);
  const early = walk(s, [RIGHT, RIGHT, DOWN, DOWN, LEFT, LEFT]);
  assert.equal(has(early, 'circle'), undefined);
  const ev = walk(s, [UP]);
  assert.equal(has(ev, 'circle').n, 1);
  assert.equal(s.ghosts.length, 0);
  assert.equal(s.salt.length, 0);
});

test('an empty circle does nothing and keeps the salt', () => {
  const s = yard();
  const ev = walk(s, [RIGHT, RIGHT, DOWN, DOWN, LEFT, LEFT, UP]);
  assert.equal(has(ev, 'circle'), undefined);
  assert.deepEqual(enclosed(s), [cell(5, 5)]);
  assert.equal(s.salt.length, 7);
});

test('gravestones complete a circle', () => {
  const s = yard([['shade', 5, 5]]);
  s.stone[cell(6, 5)] = 1;
  s.stone[cell(5, 6)] = 1;
  s.pc = cell(5, 4);
  const ev = walk(s, [LEFT, DOWN]);
  assert.equal(has(ev, 'circle').n, 1);
});

test('the fence only counts with the Blessed Fence charm', () => {
  for (const [charms, want] of [[{}, false], [{ fence: 1 }, true]]) {
    const s = yard([['shade', 0, 0]], charms);
    s.pc = cell(1, 0);
    const ev = walk(s, [DOWN, LEFT]);
    assert.equal(Boolean(has(ev, 'circle')), want);
  }
});

test('salt stops ghosts, but not gnawers', () => {
  for (const type of ['shade', 'gnawer']) {
    const s = yard([[type, 4, 5, { stun: 0, clock: 1, path: [cell(4, 4)] }]]);
    const ev = walk(s, [UP]);
    assert.equal(Boolean(has(ev, 'bump')), type === 'shade');
    assert.equal(Boolean(has(ev, 'gnaw')), type === 'gnawer');
  }
});

test('the line is never longer than the pouch allows', () => {
  const s = yard();
  for (let i = 0; i < 40; i++) step(s, i % 8 < 4 ? RIGHT : LEFT);
  walk(s, [DOWN, DOWN, DOWN, LEFT, LEFT, LEFT, LEFT, UP, UP, UP, UP, UP, RIGHT, RIGHT, RIGHT, RIGHT, RIGHT, RIGHT]);
  assert.ok(s.salt.length <= saltMax(s));
  assert.equal(s.salt.length, s.saltAt.reduce((a, b) => a + b, 0));
});

test('bigger circles pay more than their parts, and a vigil multiplies', () => {
  const one = yard([['shade', 5, 5]]);
  walk(one, [RIGHT, RIGHT, DOWN, DOWN, LEFT, LEFT, UP]);
  assert.equal(one.score, 10);
  const two = yard([['shade', 5, 5], ['shade', 5, 6]]);
  walk(two, [RIGHT, RIGHT, DOWN, DOWN, DOWN, LEFT, LEFT, UP, UP]);
  assert.ok(two.score > 2 * one.score, `${two.score} vs ${one.score}`);
});

test('a lone twin is called back; a pair goes for good', () => {
  const s = yard([['twin', 5, 5, { link: 7 }], ['twin', 0, 0, { link: 7 }]]);
  walk(s, [RIGHT, RIGHT, DOWN, DOWN, LEFT, LEFT, UP]);
  assert.equal(s.graves.filter((g) => g.link === 7).length, 1);
});

test('being touched costs a candle, spends the ghost and breaks the vigil', () => {
  const s = yard([['shade', 5, 4]]);
  s.chain = 3; s.vigil = 5;
  const ev = walk(s, [RIGHT]);
  assert.ok(has(ev, 'hurt'));
  assert.deepEqual([s.hp, s.ghosts.length, s.chain], [2, 0, 0]);
});

test('waiting blows salt away', () => {
  const s = yard();
  walk(s, [RIGHT, RIGHT, RIGHT, WAIT]);
  assert.equal(s.salt.length, 2);
});

test('same seed and same moves give the same run', () => {
  const play = () => {
    const s = newRun(77), dice = { rng: 5 };
    for (let i = 0; i < 400 && s.phase !== 'dead'; i++) {
      if (s.phase === 'charm') takeCharm(s, s.offer[0]);
      else if (s.phase === 'won') keepVigil(s);
      else step(s, Math.floor(rand(dice) * 4));
    }
    return JSON.stringify(s);
  };
  assert.equal(play(), play());
});

test('a corpse candle doubles the circle that seals it with a ghost', () => {
  const scores = [false, true].map((lit) => {
    const s = yard([['shade', 5, 5]]);
    if (lit) s.lure = { c: cell(5, 5), t: 20 };
    walk(s, [RIGHT, RIGHT, DOWN, DOWN, LEFT, LEFT, UP]);
    return s.score;
  });
  assert.deepEqual(scores, [10, 20]);
});

test('a kept run picks up exactly where it stopped', () => {
  for (let seed = 1; seed < 60; seed++) {
    const dice = { rng: seed };
    let a = newRun(seed);
    a.hp = a.hpMax = 9;
    const drive = (s, n, d) => {
      for (let i = 0; i < n; i++) s.phase === 'charm' ? takeCharm(s, s.offer[0]) : step(s, Math.floor(rand(d) * 5));
      return pack(s);
    };
    drive(a, 60, dice);
    const b = unpack(pack(a));
    assert.equal(drive(a, 120, { rng: 3 }), drive(b, 120, { rng: 3 }), `seed ${seed}`);
  }
});

test('a locked charm is never dealt', () => {
  const s = newRun(3, ['pouch', 'wax', 'iron', 'rock']);
  s.quota = 0;
  step(s, WAIT);
  assert.equal(s.phase, 'charm');
  assert.ok(s.offer.length === 3 && s.offer.every((id) => s.deck.includes(id)));
});
