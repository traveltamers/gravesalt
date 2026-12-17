// node tools/sim.js [games per skill] [seconds] [skills,comma,separated] [darkness 0-5] [keeper]
// Plays the game on spare cores and reports how it feels from the numbers.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { newRun, LAST_NIGHT } from '../src/engine.js';
import { playOut } from '../src/bot.js';

if (isMainThread) await main(); else work();

function work() {
  const { counter, total, skills, deadline, dark, who } = workerData, games = total / skills.length;
  for (;;) {
    const i = Atomics.add(counter, 0, 1);
    if (i >= total || Date.now() > deadline) break;
    const skill = skills[skills.length - 1 - Math.floor(i / games)], seed = (i % games) + 1; // longest first
    const t = Date.now(), tally = {}, bump = (k, n = 1) => { tally[k] = (tally[k] || 0) + n; };
    const s = newRun(seed, undefined, dark, who);
    const secs = playOut(s, skill, { onEvents: (ev) => ev.forEach((e) => {
      if (e.type === 'caught') bump('by ' + e.ghost);
      if (e.type === 'burst') bump(e.devoured ? 'devoured' : 'shot ' + e.ghost + (e.size || ''));
      if (['soul', 'relic', 'relicOut', 'dry', 'dawn'].includes(e.type)) bump(e.type);
      if (e.type === 'dawn' && e.unhurt) bump('unhurt');
    }) });
    parentPort.postMessage({ skill, seed, phase: s.phase, night: s.night, secs, score: s.score, fired: s.shotsFired, hit: s.shotsHit, mult: s.bestMult, tally, ms: Date.now() - t });
  }
}

async function main() {
  const games = Number(process.argv[2] || 24), seconds = Number(process.argv[3] || 40);
  const skills = (process.argv[4] || 'novice,decent,expert').split(',');
  const counter = new Int32Array(new SharedArrayBuffer(4)), total = games * skills.length, began = Date.now(), out = [];
  await Promise.all(Array.from({ length: Math.min(4, Math.max(1, availableParallelism() - 2)) }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { who: process.argv[6] || 'keeper', dark: Number(process.argv[5] || 0), counter, total, skills, deadline: began + seconds * 1000 } });
    w.on('message', (m) => out.push(m));
    w.on('exit', done);
    w.on('error', fail);
  })));
  console.log(`${out.length}/${total} games in ${((Date.now() - began) / 1000).toFixed(1)}s, slowest ${Math.max(...out.map((o) => o.ms))}ms`);
  if (out.length < total) console.log('CUT SHORT: the longest games, mostly wins, are missing. Allow more seconds before trusting the win rate.');
  for (const skill of skills) report(skill, out.filter((o) => o.skill === skill));
}

function report(skill, runs) {
  if (!runs.length) return console.log(skill, 'no games finished');
  const mid = (f) => runs.map(f).sort((a, b) => a - b)[runs.length >> 1], sum = (f) => runs.reduce((a, r) => a + f(r), 0);
  const died = {}, tally = {};
  for (const r of runs) {
    if (r.phase === 'dead') died[r.night] = (died[r.night] || 0) + 1;
    for (const [k, v] of Object.entries(r.tally)) tally[k] = (tally[k] || 0) + v;
  }
  const nights = sum((r) => r.night);
  console.log(`\n${skill}: ${runs.length} runs, finished night ${LAST_NIGHT} ${Math.round(100 * runs.filter((r) => r.phase === 'won').length / runs.length)}%, timed out ${runs.filter((r) => !['won', 'dead'].includes(r.phase)).length}`);
  console.log(`  median night ${mid((r) => r.night)}, minutes ${(mid((r) => r.secs) / 60).toFixed(1)}, seconds/night ${(sum((r) => r.secs) / nights).toFixed(0)}, score ${mid((r) => r.score)}, best vigil x${mid((r) => r.mult)}`);
  console.log(`  shots/night ${(sum((r) => r.fired) / nights).toFixed(0)}, accuracy ${Math.round(100 * sum((r) => r.hit) / Math.max(1, sum((r) => r.fired)))}%`);
  console.log('  died on night', JSON.stringify(died));
  console.log('  per night    ', Object.entries(tally).sort().map(([k, v]) => `${k} ${(v / nights).toFixed(1)}`).join(', '));
}
