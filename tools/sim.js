// node tools/sim.js [games per skill] [seconds] [skills,comma,separated]
// Plays the game on spare cores and reports how it feels from the numbers.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { newRun } from '../src/engine.js';
import { SKILL, playOut } from '../src/bot.js';

if (isMainThread) await main(); else work();

function work() {
  const { counter, total, skills, deadline } = workerData;
  for (;;) {
    const i = Atomics.add(counter, 0, 1);
    if (i >= total || Date.now() > deadline) break;
    // Longest games first, so no core is left finishing one alone at the end.
    const games = total / skills.length, skill = skills[skills.length - 1 - Math.floor(i / games)], seed = (i % games) + 1;
    const t = Date.now(), sizes = {}, hurtBy = {};
    const s = playOut(newRun(seed), SKILL[skill], {
      onEvents: (ev) => ev.forEach((e) => {
        if (e.type === 'circle') sizes[Math.min(e.n, 6)] = (sizes[Math.min(e.n, 6)] || 0) + 1;
        if (e.type === 'hurt') hurtBy[e.ghost] = (hurtBy[e.ghost] || 0) + 1;
      }),
    });
    parentPort.postMessage({ skill, seed, phase: s.phase, night: s.night, turns: s.turn, score: s.score, killer: s.killer, sizes, hurtBy, ms: Date.now() - t });
  }
}

async function main() {
  const games = Number(process.argv[2] || 24), seconds = Number(process.argv[3] || 50);
  const skills = (process.argv[4] || 'novice,decent,expert').split(',');
  const counter = new Int32Array(new SharedArrayBuffer(4)), total = games * skills.length;
  const began = Date.now(), out = [];
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { counter, total, skills, deadline: began + seconds * 1000 } });
    w.on('message', (m) => out.push(m));
    w.on('exit', done);
    w.on('error', fail);
  })));
  console.log(`${out.length}/${total} games in ${((Date.now() - began) / 1000).toFixed(1)}s, slowest ${Math.max(...out.map((o) => o.ms))}ms`);
  for (const skill of skills) report(skill, out.filter((o) => o.skill === skill));
}

function report(skill, runs) {
  if (!runs.length) return console.log(skill, 'no games finished');
  const mid = (f) => runs.map(f).sort((a, b) => a - b)[runs.length >> 1];
  const tally = (f) => runs.reduce((t, r) => { for (const [k, v] of Object.entries(f(r))) t[k] = (t[k] || 0) + v; return t; }, {});
  console.log(`\n${skill}: ${runs.length} games, won ${Math.round(100 * runs.filter((r) => r.phase === 'won').length / runs.length)}%, unfinished ${runs.filter((r) => r.phase === 'play').length}`);
  console.log('  median night', mid((r) => r.night), ' turns', mid((r) => r.turns), ' score', mid((r) => r.score), ' turns/night', (runs.reduce((a, r) => a + r.turns, 0) / runs.reduce((a, r) => a + r.night, 0)).toFixed(0));
  console.log('  died on night', JSON.stringify(tally((r) => (r.phase === 'dead' ? { [r.night]: 1 } : {}))));
  console.log('  circle sizes ', JSON.stringify(tally((r) => r.sizes)));
  console.log('  hurt by      ', JSON.stringify(tally((r) => r.hurtBy)));
}
