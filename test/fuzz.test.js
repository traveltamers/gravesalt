import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, tick, takeCharm, at } from '../src/engine.js';
import { W, H } from '../src/maze.js';
import { fallIn } from '../src/below.js';
import { CHARMS } from '../src/charms.js';
import { rand } from '../src/rng.js';

// Mash the controls with random charms on random nights, and check the yard never breaks.
test('fuzz: 60 chaotic runs keep every creature on the board and every count honest', () => {
  for (let seed = 0; seed < 60; seed++) {
    const s = newRun(seed), dice = { rng: seed * 31 + 7 };
    for (const id of Object.keys(CHARMS)) if (rand(dice) < 0.5) s.charms[id] = CHARMS[id].max;
    s.night = Math.floor(rand(dice) * 21);
    s.phase = 'charm';
    s.offer = [];
    takeCharm(s, null);
    s.hp = 99;
    let input = { dir: -1, fire: false };
    for (let i = 0; i < 2400; i++) {
      if (s.phase === 'charm' || s.phase === 'won') { s.phase = 'charm'; if (s.dare) s.dare.on = rand(dice) < 0.7; takeCharm(s, s.offer[0]); }
      if (i % 600 === 300 && s.phase === 'play' && !s.below && !s.boss) fallIn(s, ['ranks', 'lock', 'worm', 'ossuary', 'ferry'][(i / 600) % 5 | 0], []);
      if (i % 9 === 0) input = { dir: Math.floor(rand(dice) * 4), fire: rand(dice) < 0.6 };
      tick(s, input);
      if (i % 10) continue;
      const where = `seed ${seed} night ${s.night} tick ${i}`;
      assert.equal(s.left, s.grain.filter((g) => g && g !== 2).length, `grain count, ${where}`);
      assert.ok(!s.wall[s.player.c], `keeper in a hedge, ${where}`);
      assert.ok(s.hunters.every((g) => !s.wall[g.c] && g.hp > 0), `hunter, ${where}`);
      assert.ok(s.ammo >= 0 && Number.isFinite(s.score), `sums, ${where}`);
      for (const [x, y] of [at(s.player), ...s.hunters.map(at), ...[...s.dreads, ...s.souls, ...s.shots, ...(s.boss ? [s.boss] : [])].map((o) => [o.x, o.y])]) {
        assert.ok(x >= -1 && x <= W && y >= -1 && y <= H, `${x},${y} off the board, ${where}`);
      }
    }
  }
});
