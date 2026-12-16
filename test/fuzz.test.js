import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, step, forecast, takeCharm } from '../src/engine.js';
import { N } from '../src/grid.js';
import { rand } from '../src/rng.js';
import { has } from './helpers.js';

test('fuzz: 300 random runs keep the board legal', () => {
  for (let seed = 0; seed < 300; seed++) {
    const s = newRun(seed), dice = { rng: seed * 31 };
    s.hp = s.hpMax = 12;
    for (let i = 0; i < 300 && s.phase !== 'dead'; i++) {
      if (s.phase === 'charm') { takeCharm(s, s.offer[0]); continue; }
      step(s, Math.floor(rand(dice) * 5));
      const cells = s.ghosts.map((g) => g.c);
      assert.equal(new Set(cells).size, cells.length, `stacked ghosts, seed ${seed}`);
      assert.ok(cells.every((c) => c >= 0 && c < N && !s.stone[c] && c !== s.pc), `bad ghost cell, seed ${seed}`);
      assert.equal(s.salt.length, s.saltAt.reduce((a, b) => a + b, 0), `salt ledger, seed ${seed}`);
    }
  }
});

test('the planner\'s shortcut sees exactly the circles the real rules do', () => {
  let circles = 0;
  for (let seed = 0; seed < 1500; seed++) {
    const s = newRun(seed), dice = { rng: seed };
    s.hp = s.hpMax = 50;
    for (let i = 0; i < 80 && s.phase === 'play'; i++) {
      const a = Math.floor(rand(dice) * 4), guess = step(forecast(s), a), real = step(s, a);
      const n = (ev) => has(ev, 'circle')?.n || 0;
      assert.equal(n(guess), n(real), `seed ${seed} turn ${i}`);
      circles += n(real) > 0;
    }
  }
  assert.ok(circles > 40, `only ${circles} circles seen`);
});
