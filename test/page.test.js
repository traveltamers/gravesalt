// Plays the real page, panels and all. The worst bug so far lived between the rules and the page,
// where tests of the rules alone could not see it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Tab } from './browser.js';
import { Bot, chooseCharm, chooseDrop } from '../src/bot.js';
import { waysOut } from '../src/engine.js';
import { fallIn } from '../src/below.js';
import { W } from '../src/maze.js';

const ARROWS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
const quiet = (s) => Object.assign(s, { hunters: [], dreads: [], graves: [], pit: null, pitDue: false, shots: [], boss: null, drift: 999, relicDue: 0, fear: 0 });
// The night waits until you press a way to go.
const setOff = (t) => {
  t.run(0.5);
  t.press(ARROWS[waysOut(t.game.s)[0]]);
  t.run(0.1);
  assert.equal(t.game.s.phase, 'play');
};
async function start(options) {
  const t = await new Tab(options).boot();
  t.run(0.3);
  t.press('Enter');
  t.run(2);
  assert.equal(t.game.s.phase, 'ready');
  setOff(t);
  return t;
}
const kill = (t, hp = 1) => {
  const s = quiet(t.game.s);
  s.hp = hp;
  s.player.safe = 0;
  s.dreads = [{ id: 1e6, size: 3, r: 1.15, x: s.player.c % W, y: Math.floor(s.player.c / W), vx: 0, vy: 0, hp: 99, flash: 0 }]; // too tough to split under fire: its halves would be harmless
};
const pickClean = (t) => { const s = quiet(t.game.s); s.grain.fill(0); s.left = 0; };
// All Souls, after the third and seventh nights, runs its course before the charms.
const allSouls = (t, each) => {
  const s = t.game.s;
  if (!s.feast) return false;
  if (s.phase === 'ready') setOff(t);
  assert.equal(t.panel, null);
  for (let i = 0; i < 300 && s.phase !== 'charm'; i++) t.run(0.1, each);
  return true;
};
const clean = (...tabs) => { for (const t of tabs) assert.deepEqual(t.errors.map((e) => e.stack), []); };

test('every night opens the charm panel, the tenth opens the victory, and the vigil goes on', async () => {
  const t = await start();
  for (let night = 1; night <= 12; night++) {
    assert.equal(t.game.s.night, night);
    pickClean(t);
    t.run(3);
    assert.equal(allSouls(t), [3, 7].includes(night));
    t.run(1);
    if (night === 10) {
      assert.match(t.panel, /The Hollow King falls/);
      assert.match(t.panel, /Run won!/);
      t.press('Space'); // a win is not an ending: one key carries on
      t.run(1);
    }
    assert.match(t.panel ?? 'no panel', /Dawn/);
    t.press('Digit1');
    if (/Let one go/.test(t.panel ?? '')) { t.run(0.8); t.press('Digit1'); } // full: the first worn makes way
    t.run(2);
    assert.equal(t.panel, null);
    setOff(t);
  }
  assert.ok([1, 5, 12].every((n) => t.game.keep.pace[n] > 0), 'each dawn keeps your best for that night');
  clean(t);
});

test('winning opens the next darkness, which the title then offers and new runs use', async () => {
  const t = await start();
  t.game.s.night = 10;
  pickClean(t);
  t.run(4);
  assert.match(t.ids.panel.textContent, /Darkness I is open/);
  t.click('Title');
  t.click('Change darkness');
  t.click('I +20%');
  assert.match(t.panel, /Candles burn half as long/);
  t.click('Back');
  t.press('Enter');
  t.run(1);
  assert.equal(t.game.s.dark, 1);
  clean(t);
});

const SHELF = (...ids) => Object.fromEntries(ids.map((id) => [id, 1]));
const with_ = (keep) => ({ store: { 'gravesalt.2': JSON.stringify(keep) } });

test('badges: older saves get what they already did, the first dawn stamps one on the dawn panel, and the title marks it new', async () => {
  const t = await new Tab(with_({ best: 5000, bestNight: 21 })).boot();
  t.run(0.3);
  assert.match(t.ids.panel.textContent, /Badges 3\/28/); // first light, fifteen and twenty nights
  t.click('Badges');
  t.run(0.8);
  assert.match(t.panel, /^Badges 3\/28/);
  const u = await start();
  pickClean(u);
  u.run(4);
  assert.match(u.ids.panel.textContent, /^Dawn\s*Badge earned\s*First Light\s*New hat! Worn now\s*Pilgrim Hat/); // held while the dawn panel covered the yard, then stamped at its top
  assert.deepEqual([u.game.keep.badges, u.game.keep.unseen, u.game.keep.hat], [['dawn'], ['dawn'], 'pilgrim']);
  u.game.title();
  u.run(0.2);
  assert.match(u.ids.panel.textContent, /Badges 1\/28 new/);
  clean(t, u);
});

test('somebody who won before there was a darkness has the first one open, and the fifth opens nothing more', async () => {
  const t = await new Tab(with_({ wins: 2, best: 9 })).boot();
  t.run(0.3);
  assert.match(t.ids.panel.textContent, /Change darkness/);
  const u = await start(with_({ wins: 9, darkest: 5, dark: 5 }));
  assert.equal(u.game.s.dark, 5);
  u.game.s.night = 10;
  pickClean(u);
  u.run(4);
  assert.match(u.panel, /The Hollow King falls/);
  assert.doesNotMatch(u.panel, /is open to you/);
  clean(t, u);
});

test('one press goes from a win into the new darkness, and from a full shelf into the new keeper', async () => {
  const t = await start();
  t.game.s.night = 10;
  pickClean(t);
  t.run(4);
  t.click('New run in darkness I');
  t.run(3);
  assert.deepEqual([t.game.s.dark, t.game.s.night, t.saved.laurels], [1, 1, { keeper: 1 }]);
  const u = await start(with_({ relics: SHELF('button', 'thimble', 'penny') })), s = quiet(u.game.s);
  s.hp = 9;
  s.player.p = 0;
  s.relic = { id: 'key', c: s.player.c, dir: 1, p: 0, t: 9 };
  u.run(0.2);
  kill(u);
  u.run(5);
  u.click('Play as The Seamstress');
  u.run(1);
  assert.equal(u.game.s.who, 'seamstress');
  clean(t, u);
});

test('the death screen says what nearly went right', async () => {
  const t = await start(with_({ best: 100000 }));
  kill(t);
  t.game.s.grain.fill(0);
  t.game.s.grain[W + 1] = 1;
  t.game.s.left = 1;
  t.run(5);
  assert.match(t.ids.panel.textContent, /One grain of salt from dawn/);
  assert.doesNotMatch(t.ids.panel.textContent, /short of your best/);
  clean(t);
});

test('the dread that ends your run has your hat in the next one, until you win it back, and never in tonight’s yard', async () => {
  const t = await start();
  kill(t);
  t.run(5);
  assert.match(t.ids.panel.textContent, /A dread took you on night I and kept your hat/);
  t.click('Again');
  t.run(0.5);
  const s = t.game.s;
  assert.equal(s.dreads.filter((d) => d.hat === 'keeper').length, 1);
  setOff(t);
  quiet(s);
  s.dreads = [{ id: 1e6, size: 1, r: 0.42, x: s.player.c % W, y: Math.floor(s.player.c / W), vx: 0, vy: 0, hp: 1, flash: 0, hat: 'keeper' }];
  s.fear = 5; // harmless, so running into it bursts it
  const lives = s.hp;
  t.run(0.5, () => { s.player.safe = 9; s.shots.push({ kind: null, id: s.nextId++, x: s.dreads[0]?.x ?? 0, y: s.dreads[0]?.y ?? 0, dir: 1, t: 1, turns: 0, hit: [], counts: false }); });
  assert.equal(s.hp, lives + 1);
  assert.equal(t.game.keep.grudge, null);
  kill(t);
  t.run(5);
  t.click('Title');
  t.click('Daily yard');
  t.run(1);
  assert.ok(t.game.s.dreads.every((d) => !d.hat));
  clean(t);
});

test('the same yard again means the same keeper, whoever is chosen for new runs', async () => {
  const t = await start(with_({ relics: SHELF('button', 'thimble', 'penny', 'key') }));
  const walls = t.game.s.wall.join('');
  t.game.keep.who = 'seamstress';
  kill(t);
  t.run(5);
  t.click('Same yard');
  t.run(1);
  assert.equal(t.game.s.who, 'keeper');
  assert.equal(t.game.s.wall.join(''), walls);
  t.press('Escape');
  t.run(1);
  t.click('Title');
  assert.ok(t.buttons.some((b) => b.getAttribute('aria-label') === 'Play as The Seamstress')); // she stands on the title
  clean(t);
});

test('a saved run with odd or missing parts still plays', async () => {
  const a = await start();
  a.fire('pagehide');
  for (const odd of [{ who: 'constructor', dark: 99, wanted: 'no', packed: null }, { who: undefined, dark: undefined, wanted: undefined, packed: undefined, relicDue: 1 }]) {
    const keep = a.saved;
    Object.assign(keep.run.state, odd);
    const t = await start(with_(JSON.parse(JSON.stringify(keep))));
    const s = t.game.s;
    assert.deepEqual([s.who, s.dark, s.wanted, s.packed], ['keeper', odd.dark ? 5 : 0, [], 0]);
    quiet(s);
    s.relicDue = 1;
    s.left = 1;
    t.run(1);
    assert.ok(s.relic || s.relics.length, 'no relic came'); // a lucky keeper may have caught it already
    clean(t);
  }
});

test('leaving at any moment, by the title or by closing the tab, keeps the run and counts it once', async () => {
  for (const way of ['title', 'close']) for (const phase of ['ready', 'play', 'dying', 'clear', 'charm', 'won', 'dead']) {
    const t = await start(), s = t.game.s, where = `${way} during ${phase}`;
    quiet(s);
    s.score = 5000;
    if (phase === 'ready') { s.phase = 'ready'; s.clock = 1; }
    if (phase === 'dying') { kill(t, 2); t.run(0.05); }
    if (phase === 'dead') { kill(t); t.run(4); }
    if (['clear', 'charm', 'won'].includes(phase)) { if (phase === 'won') s.night = 10; pickClean(t); t.run(phase === 'clear' ? 0.05 : 4); }
    assert.equal(s.phase, phase, where);
    const score = s.score;
    if (way === 'title') { if (!t.panel || phase === 'charm') t.press('Escape'); t.run(1); t.click('Title'); } else { t.hide(); t.fire('pagehide'); }
    const b = await new Tab({ store: t.store }).boot();
    b.run(0.2);
    const over = ['won', 'dead'].includes(phase);
    assert.match(b.buttons[0].textContent, over ? /Begin/ : /Continue night I/, where);
    assert.deepEqual([b.game.keep.runs, b.game.keep.best], over ? [1, score] : [0, 0], where);
    if (!over) { b.press('Enter'); b.run(0.1); assert.equal(b.game.s.score, score, where); }
    clean(t, b);
  }
});

test('an old tab cannot undo what a newer one has saved', async () => {
  const a = await start();
  a.hide();
  const b = await new Tab({ store: a.store }).boot();
  b.run(0.2);
  b.press('Enter');
  b.run(2);
  setOff(b);
  b.game.s.score = 50000;
  kill(b);
  b.run(4);
  a.fire('pagehide');
  assert.equal(a.saved.best, 50000);
  assert.equal(a.saved.run, null);
  clean(a, b);
});

test('tonight’s yard and your own run do not disturb each other', async () => {
  const t = await start();
  t.game.s.score = 4321;
  t.press('Escape');
  t.click('Title');
  t.press('KeyN');
  t.run(2);
  assert.ok(t.game.run.daily);
  t.press('Escape');
  t.click('Title');
  t.press('Enter');
  assert.equal(t.game.s.score, 4321);
});

test('hammering fire through your last death does not skip the result', async () => {
  const t = await start();
  kill(t);
  let shown = 0;
  t.run(2.6, (i) => { if (i % 10 === 0) t.down('Space'); if (i % 10 === 5) t.up('Space'); if (t.panel?.includes('The dead have you')) shown++; });
  assert.ok(shown > 25, `${shown} frames`);
});

test('pausing right after a blow lets the shaking die down', async () => {
  const t = await start();
  kill(t, 2);
  t.run(0.1);
  t.press('Escape');
  t.run(3);
  assert.ok(t.game.view.shake < 0.01);
});

test('held keys: they outlast a panel, and their repeats press nothing', async () => {
  const t = await start();
  pickClean(t);
  t.run(3);
  t.down('ArrowRight');
  t.press('Digit1');
  t.run(1);
  assert.equal(t.game.s.phase, 'ready'); // a key still down is not an answer
  const other = waysOut(t.game.s).find((d) => d !== 1);
  t.down(ARROWS[other]);
  t.run(0.1);
  t.up(ARROWS[other]);
  t.run(0.1);
  assert.deepEqual([t.game.s.phase, t.game.s.player.want], ['play', 1]);
  t.up('ArrowRight');
  t.run(2);
  t.press('Escape');
  t.down('Escape');
  for (let i = 0; i < 5; i++) { t.down('Escape', true); t.run(0.03); }
  assert.equal(t.panel, null);
});

test('touch: one tap one shot from any finger, and a second finger never stops you steering', async () => {
  const t = await start(), s = t.game.s;
  const fired = (act) => { quiet(s); s.ammo = 10; t.run(0.5); const was = s.shotsFired; act(); t.run(0.6); return s.shotsFired - was; };
  for (const ms of [50, 120, 180]) {
    assert.equal(fired(() => { t.ptr('pointerdown', 1, 100, 100); t.run(ms / 1000); t.ptr('pointerup', 1, 100, 100); }), 1);
    assert.equal(fired(() => {
      t.ptr('pointerdown', 1, 100, 100); t.ptr('pointermove', 1, 140, 100); t.run(0.05);
      t.ptr('pointerdown', 2, 300, 300); t.run(ms / 1000); t.ptr('pointerup', 2, 300, 300);
      t.run(0.2); t.ptr('pointerup', 1, 140, 100);
    }), 1, `second finger, ${ms} ms`);
  }
  t.ptr('pointerdown', 1, 100, 100);
  t.run(0.3);
  t.ptr('pointerdown', 2, 300, 300);
  t.ptr('pointermove', 1, 100, 160);
  t.run(0.05);
  assert.equal(s.player.want, 2);
});

test('a gamepad that rests off centre does not take the controls', async () => {
  const t = await start(), button = { pressed: false };
  t.pads = [{ index: 0, axes: [-1, -1], buttons: [] }, { index: 1, axes: [0, 0], buttons: Array(16).fill(button) }];
  t.down('ArrowRight');
  t.run(0.1);
  assert.equal(t.game.s.player.want, 1);
  t.up('ArrowRight');
  t.pads[1].axes = [0, 1];
  t.run(0.1);
  assert.equal(t.game.s.player.want, 2);
});

test('a bot plays the page through forty nights without one bad frame', async () => {
  const t = await start();
  for (let night = 1; night <= 40; night++) {
    if (night > 1) setOff(t);
    const s = t.game.s, bot = new Bot('expert', night);
    let held = -1;
    t.run(9, () => {
      s.hp = 9;
      if (s.phase === 'ready' && held >= 0) { t.up(ARROWS[held]); held = -1; }
      else if (s.phase === 'ready' && s.clock < 0) t.press(ARROWS[waysOut(s)[0]]);
      if (s.phase !== 'play') return;
      const { dir, fire } = bot.look(s);
      if (dir >= 0 && dir !== held) { if (held >= 0) t.up(ARROWS[held]); t.down(ARROWS[dir]); held = dir; }
      if (fire) t.press('Space');
    });
    if (held >= 0) t.up(ARROWS[held]);
    for (let i = 0; i < 40 && ['ready', 'dying', 'clear'].includes(s.phase); i++) { if (s.phase === 'ready') setOff(t); else t.run(0.1); } // the bot may have beaten the night itself
    if (s.phase === 'play' && !s.feast) { s.below = null; pickClean(t); t.run(4); }
    allSouls(t, () => { if (s.phase === 'play' && bot.look(s).fire) t.press('Space'); });
    if (s.phase === 'won') { t.run(1); t.click('On to night'); }
    assert.equal(s.phase, 'charm', `night ${night}`);
    t.run(1);
    const id = s.offer.length ? chooseCharm(s, 'expert', s) : null;
    if (id) t.press(`Digit${1 + s.offer.indexOf(id)}`); else t.press('Enter');
    if (id && /Let one go/.test(t.panel ?? '')) t.run(0.8), t.press(`Digit${1 + Object.keys(s.charms).filter((c) => s.charms[c]).indexOf(chooseDrop(s, id))}`);
    t.run(2);
  }
  clean(t);
});

test('All Souls shows its count and its clock, survives a closed tab, and says how it went', async () => {
  const t = await start();
  t.game.s.night = 3;
  pickClean(t);
  t.run(5);
  const s = t.game.s;
  assert.match(t.ids.whisper.textContent, /^Burst \d+ in \d+ seconds for a life/);
  setOff(t);
  assert.match(t.ids.night.textContent, /^\d+ of 80$/);
  assert.match(t.ids.quota.textContent, /^\d+ seconds$/);
  t.fire('pagehide');
  const again = await new Tab({ store: t.store }).boot();
  again.run(0.3);
  again.press('Enter');
  again.run(2);
  assert.ok(again.game.s.feast && again.game.s.phase === 'ready');
  assert.ok(allSouls(again));
  again.run(1);
  assert.match(again.panel, /Dawn/);
  clean(t, again);
});

test('a charm that binds says so on its card, and the bond is kept in the deeds', async () => {
  const t = await start();
  t.game.s.charms = { boots: 1 };
  pickClean(t);
  t.run(3);
  t.game.s.offer = ['coarse', 'magnet', 'quick'];
  t.game.offer();
  t.run(1);
  assert.match(t.panel, /\+ Good Boots: /);
  t.press('Digit1');
  t.run(3);
  assert.match(t.ids.whisper.textContent, /Salt Trail/);
  assert.match(t.ids.worn.textContent.trim(), /^Salt Trail$/);
  t.press('Escape');
  t.run(0.5);
  t.click('Deeds');
  assert.match(t.ids.panel.textContent, /Bonds 1\/8.*Salt Trail.*Not yet found/);
  clean(t);
});

test('a dare can be taken, taken back and saved, and two charms are chosen when it is won', async () => {
  const t = await start();
  pickClean(t);
  t.run(3);
  const s = t.game.s;
  s.dare = { id: 'thin', prize: 'charm' };
  s.offer = ['coarse', 'magnet', 'quick'];
  t.game.offer();
  t.run(1);
  assert.match(t.ids.panel.textContent, /Dare: thin salt/);
  t.press('Digit4');
  assert.match(t.ids.panel.textContent, /Dared: thin salt/);
  t.press('Digit4');
  assert.equal(s.dare.on, false);
  t.press('Digit4');
  t.press('Digit1');
  t.run(1);
  assert.equal(s.omen.id, 'thin');
  assert.match(t.ids.worn.textContent.trim(), /^Dared: thin salt/);
  Object.assign(s, { phase: 'charm', offer: ['boots', 'magnet', 'quick'], picks: 2 });
  t.game.offer();
  t.run(1);
  assert.match(t.panel, /Choose two/);
  t.press('Digit1');
  t.run(1);
  assert.equal(s.phase, 'charm');
  assert.doesNotMatch(t.panel, /Choose two/);
  assert.match(t.panel, /Taken/);
  t.press('Digit1'); // taken: the cards keep their numbers, so this does nothing
  t.press('Digit2');
  t.run(1);
  assert.notEqual(s.phase, 'charm');
  assert.ok(s.charms.boots && s.charms.magnet);
  clean(t);
});

test('the name of a charm glows when it helps you, and then stops', async () => {
  const t = await start();
  quiet(t.game.s); // nothing may catch the keeper first, or the night waits for a key
  t.run(3);
  const s = t.game.s, name = () => t.ids.worn.children.find((n) => /Long Wick/.test(n.textContent));
  Object.assign(s, { hp: 9, charms: { wick: 1, boots: 1 } });
  t.run(0.1);
  assert.ok(!name().classList.contains('lit'));
  s.hunters = []; s.dreads = [];
  s.grain[s.player.c] = 2;
  t.run(0.1);
  assert.ok(name().classList.contains('lit'));
  s.player.safe = 9;
  t.run(1.5);
  assert.ok(!name().classList.contains('lit'));
  clean(t);
});

test('a bot plays every room on the page, they say what to do, a closed tab keeps your place, and each keeps its best', async () => {
  for (const kind of ['ranks', 'lock', 'worm', 'ossuary', 'ferry']) {
    const t = await start(), s = t.game.s, bot = new Bot('expert', 2);
    quiet(s);
    fallIn(s, kind, []);
    t.run(0.9);
    assert.match(t.ids.whisper.textContent, { ranks: /Let none reach you/, lock: /change a bone/, worm: /Cut the worm to nothing/, ossuary: /Keep the skull up/, ferry: /Fill every mooring/ }[kind]);
    const open = waysOut(s)[0];
    // The bot clears one wave, then gives up: still in most, guessing blind at the lock, hopping straight on at the ferry.
    let cleared = false;
    const play = (u) => { let held = -1, space = false; u.run(150, (i) => {
      const y = u.game.s, b = y.below;
      cleared ||= b?.wave > 1;
      const { dir, fire } = !b || b.over ? { dir: -1, fire: false } : b.wave > 1 ? { dir: b.kind === 'ferry' && i % 20 < 10 ? 0 : -1, fire: b.kind === 'lock' && i % 20 < 10 } : bot.look(y);
      if (dir !== held) { if (held >= 0) u.up(ARROWS[held]); if (dir >= 0) u.down(ARROWS[dir]); held = dir; }
      if (fire !== space) { if (fire) u.down('Space'); else u.up('Space'); space = fire; }
    }); };
    t.down('ArrowLeft'); t.run(0.1); t.up('ArrowLeft');
    assert.match(t.ids.quota.textContent, { ranks: /^32 standing$/, lock: /^5 tries left$/, worm: /^\d+ left of it$/, ossuary: /^24 bones left$/, ferry: /^3 moorings left$/ }[kind]);
    t.fire('pagehide');
    const again = await new Tab({ store: t.store }).boot();
    again.run(0.3);
    again.press('Enter');
    again.run(0.5);
    assert.equal(again.game.s.below.kind, kind);
    play(again);
    assert.equal(again.game.s.below, null);
    assert.equal(again.game.s.phase, 'ready');
    assert.equal(again.game.s.picks || 1, cleared ? 2 : 1); // a wave cleared wins the prize
    if (cleared) assert.ok(JSON.parse(again.store['gravesalt.2']).rooms[kind] > 0);
    assert.ok(open >= 0);
    clean(t, again);
  }
});

test('in the ranks a finger drags the keeper and fires; in the lock one stroke is one step', async () => {
  const t = await start(), s = t.game.s;
  quiet(s);
  fallIn(s, 'ranks', []);
  t.run(0.9);
  const x = s.below.x;
  t.ptr('pointerdown', 1, 200, 300);
  t.run(0.05);
  for (let i = 1; i <= 10; i++) { t.ptr('pointermove', 1, 200 + 5 * i, 300); t.run(0.02); }
  assert.ok(s.below.x > x + 1 && s.below.shots.length > 0);
  t.ptr('pointerup', 1, 250, 300);
  s.below = null;
  fallIn(s, 'lock', []);
  t.run(0.9);
  t.ptr('pointerdown', 1, 200, 300);
  for (let i = 1; i <= 12; i++) { t.ptr('pointermove', 1, 200 + 10 * i, 300); t.run(0.02); }
  t.ptr('pointerup', 1, 320, 300);
  t.run(0.3);
  assert.equal(s.below.at, 1);
  clean(t);
});

test('a run saved wearing Beeswax, from before a life was a reward, still carries on', async () => {
  const t = await start();
  t.hide(); t.fire('pagehide');
  const keep = JSON.parse(t.store['gravesalt.2']);
  Object.assign(keep.run.state.charms, { wax: 2, boots: 1 });
  keep.run.state.deck.push('wax');
  const b = await new Tab(with_(keep)).boot();
  b.run(0.2);
  b.press('Enter');
  b.run(1);
  assert.deepEqual([b.game.s.charms, b.game.s.deck.includes('wax')], [{ boots: 1 }, false]);
  clean(t, b);
});

test('the title shows every keeper: shadows count their relics, and one already come is chosen with a touch', async () => {
  const t = await new Tab(with_({ relics: SHELF('button', 'thimble', 'penny', 'key', 'feather') })).boot();
  t.run(0.3);
  const cast = t.buttons.filter((b) => /Play as|of 4 relics/.test(b.getAttribute('aria-label') || ''));
  assert.deepEqual(cast.map((b) => b.getAttribute('aria-label')), ['Play as The Keeper', 'Play as The Seamstress', 'The Gambler, 1 of 4 relics', 'The Widow, 0 of 4 relics', 'The Pale One, 0 of 4 relics']);
  assert.match(t.ids.panel.textContent, /1\/4.*0\/4.*0\/4.*Playing as The Keeper/);
  cast[2].onclick({ currentTarget: cast[2] });
  assert.match(t.ids.panel.textContent, /The Gambler: catch 3 more of their relics/);
  cast[1].onclick({ currentTarget: cast[1] });
  assert.equal(t.game.keep.who, 'seamstress');
  assert.match(t.ids.panel.textContent, /Playing as The Seamstress/);
  clean(t);
});

test('a dawn deeper than ever before, past night X, is stamped loud; one not deeper is not', async () => {
  for (const [deepest, loud] of [[11, true], [12, false], [5, false]]) {
    const t = await start(with_({ deepest }));
    t.game.s.night = 12;
    pickClean(t);
    t.run(4);
    assert.match(t.panel, /^Dawn/);
    assert.equal(/Deeper than ever\s*Night XII/.test(t.ids.panel.textContent), loud, `deepest ${deepest}`);
    assert.equal(t.game.keep.deepest, 12);
    clean(t);
  }
});

test('a dare won is stamped on the dawn that pays it', async () => {
  const t = await start(), s = t.game.s;
  s.omen = { id: 'thin', prize: 'life' };
  const hp = s.hp;
  pickClean(t);
  t.run(3);
  assert.match(t.panel, /^Dawn/);
  assert.match(t.ids.panel.textContent, /Dare won!\s*A life/);
  assert.equal(s.hp, hp + 1);
  clean(t);
});

test('the dawn banner says what the dawn paid for', async () => {
  const t = await start(), s = t.game.s, candles = s.grain.flatMap((g, c) => (g === 2 ? [c] : []));
  pickClean(t);
  candles.slice(0, 2).forEach((c) => { s.grain[c] = 2; });
  t.run(0.1);
  assert.match(t.game.view.banner.sub, /^\+[\d,]+ · 2 candles unlit · not caught$/);
  clean(t);
});

test('a moon night shows the moon, what it does and what it pays, and carries it in the corner', async () => {
  const t = await start(), s = t.game.s;
  let moon = null;
  for (let i = 0; i < 6 && !moon; i++) { // past night XX most nights have a moon
    s.night = 22 + i * 2;
    pickClean(t);
    t.run(4);
    assert.match(t.panel, /^Dawn/);
    t.press('Digit1');
    if (/Let one go/.test(t.panel ?? '')) { t.run(0.8); t.press('Digit1'); }
    t.run(2);
    moon = s.moon;
    if (s.phase === 'ready' && !moon) setOff(t);
  }
  assert.ok(moon, 'a moon rose');
  assert.equal(t.game.view.banner.moon, moon);
  const { moonLine } = await import('../src/moons.js');
  assert.ok(t.ids.night.textContent.includes(moonLine(moon)), t.ids.night.textContent);
  assert.match(moonLine('red'), /×3$/);
  clean(t);
});

test('below, the big number is the room score, with its best under it, and passing the best says so', async () => {
  const t = await start(with_({ rooms: { worm: 500 } })), s = t.game.s;
  quiet(s);
  s.score = 99999;
  fallIn(s, 'worm', []);
  t.run(0.9);
  assert.equal(t.ids.score.textContent, '0');
  assert.match(t.ids.best.textContent, /The Worm best 500/);
  s.below.tally = 800;
  t.run(0.5);
  assert.equal(t.ids.score.textContent, '800');
  assert.equal(t.ids.best.textContent, 'New best!');
  s.below = null;
  t.run(0.5);
  assert.equal(t.ids.best.textContent, '');
  assert.ok(Number(t.ids.score.textContent.replace(/,/g, '')) >= 99999);
  clean(t);
});
