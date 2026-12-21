import { DARES, PRIZES } from './dares.js';
import { MOONS, moonLine, drawMoon } from './moons.js';
import { ROOMS, LADDER, wormLeft, CAPTAIN, captainWave, lockSize, SKULL_WALL, skullWave } from './below.js';
import { newRun, tick, takeCharm, holdStill, MAX_LIVES, worth, lateGift, needsRoom, isOpen, REWARDS, purse, CHARM_ROOM, unlock, keepVigil, bossFor, multOf, vigilMax, ammoMax, grainsPerShot, packSize, greatReady, unarmed, MAX_DARK, DARKNESS, SALTS, DT } from './engine.js';
import { CHARMS, BONDS, count, bondsOf, wouldBind } from './charms.js';
import { GHOSTS } from './ghosts.js';
import { YARDS } from './maze.js';
import { RELICS, WAKES } from './relics.js';
import { KEEPERS, shelfOf, hired, known } from './keepers.js';
import { DEEDS, deckFor, tally, nextDeed } from './deeds.js';
import { BADGES, award, closest } from './badges.js';
import { drawBadge } from './badgeart.js';
import { HATS, hatFor, owned, look, hatShape, hatSvg } from './hats.js';
import { Bot, chooseCharm, chooseDrop } from './bot.js';
import { hashSeed } from './rng.js';
import { View, STRANGE } from './view.js';
import { drawGhost, drawDread, drawKeeper } from './sprites.js';
import { drawRelic } from './relicart.js';
import { drawCharm } from './charmart.js';
import { listen } from './input.js';
import { load, save, KEY } from './store.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter((k) => k !== ''));
  return node;
};
const NUMERALS = [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
const roman = (n) => NUMERALS.reduce((o, [v, r]) => { while (n >= v) { o += r; n -= v; } return o; }, '');
const fmt = (n) => Math.round(n).toLocaleString('en');
const today = () => {
  const d = new Date(), two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
const found = () => Object.keys(RELICS).filter((id) => keep.relics[id]);

const keep = load();
// For testing the yard alone: ?rooms=off keeps every sinkhole and gate shut until ?rooms=on.
{ const rooms = new URLSearchParams(location.search).get('rooms'); if (rooms) { keep.noRooms = rooms === 'off'; save(keep); } }
look.hat = HATS[keep.hat] && owned(keep).includes(keep.hat) ? keep.hat : 'topper';
const view = new View($('yard'));
let s = null;          // the run in hand, or null
let demo = null;       // the yard that plays itself behind the title
let run = {};          // what belongs to the run but not to the rules: daily, target, deeds, finds, counted
let after = 0, owed = 0, freeze = 0, lastFrame = 0, shownScore = 0, shownRoom = false, panelKeys = {};

// ---------------------------------------------------------------- playing

const running = () => s && $('panel').hidden;
const slot = (day) => (day ? 'nightly' : 'run'); // tonight's yard is kept apart from your own run
const keepRun = () => { keep[slot(run.daily)] = s && !['dead', 'won'].includes(s.phase) ? { state: s, ...run } : null; save(keep); };

function advance(dt, now) {
  runNotes(dt);
  if (freeze > 0) { freeze -= dt; return; }
  owed = Math.min(owed + dt, 0.1);
  while (owed >= DT && running() && freeze <= 0) {
    owed -= DT;
    const ev = tick(s, hands(controls.read()));
    if (ev.length) answer(ev, now);
  }
}

// In the ranks a finger drags the keeper about, and fires as long as it is down.
function hands(input) {
  if (!['ranks', 'worm', 'ossuary'].includes(s.below?.kind) || !input.touching) return { ...input, slide: 0 };
  return { dir: -1, fire: true, slide: (1.3 * input.slide) / view.tile };
}

const PAUSE = { caught: 0.28, candle: 0.1, bossDown: 0.35, relic: 0.12, spared: 0.28 };
function answer(ev, now) {
  audio.play(ev);
  view.now = now;
  view.react(ev, s);
  for (const e of ev) {
    if (e.type === 'helped') lit[e.id] = s.time;
    if (!view.calm) freeze = Math.max(freeze, PAUSE[e.type] || (e.type === 'burst' ? (e.devoured ? 0.16 : e.size === 3 ? 0.05 : 0.025) : 0));
    if (['shot', 'sling', 'slot', 'turn'].includes(e.type) || e.type === 'dry') controls.spent();
    if (e.type === 'rise' && e.ghost === 'gleaner') seeGleaner();
    else if (e.type === 'rise') meet(e.ghost);
    if (['rise', 'go'].includes(e.type)) hatSeen();
    if (e.type === 'hat') { keep.grudge = null; note('Your hat back, and a life.'); }
    if (e.type === 'spared') note('A candle dies in your place.');
    if (e.type === 'pit') note('The ground gives way.');
    if (e.type === 'fall' && e.how === 'gate') note('The gate leads below.');
    if (e.type === 'fall') view.banner = null;
    if (e.type === 'land') view.banner = { title: ROOMS[e.kind].name, sub: `${e.how === 'gate' ? 'Win: a full gun' : 'Win: an extra pick'}${keep.rooms[e.kind] ? ` · best ${fmt(keep.rooms[e.kind])}` : ''}` };
    if (e.type === 'wave') view.banner = e.kind === 'ranks' && captainWave(e.n + 1) ? { title: CAPTAIN.name, sub: `Wave ${roman(e.n + 1)} · ${ladder(e)}` }
      : e.kind === 'ossuary' && skullWave(e.n + 1) ? { title: SKULL_WALL.name, sub: `Wave ${roman(e.n + 1)} · ${ladder(e)}` }
      : e.kind === 'lock' && lockSize(e.n + 1)[0] > lockSize(e.n)[0] ? { title: `Wave ${roman(e.n + 1)}`, sub: `${['', '', '', '', '', '', '', 'Seven', 'Eight'][lockSize(e.n + 1)[0]]} bones now · ${ladder(e)}` }
      : { title: `Wave ${roman(e.n + 1)}`, sub: ladder(e) };
    if (e.type === 'waveOn') view.banner = null;
    if (e.type === 'roomOver') roomBest(e);
    if (e.type === 'climb') { controls.settle(); view.banner = null; }
    if (e.type === 'carried') view.banner = { title: 'Carried up!', sub: WAKES[e.wakes] };
    if (e.type === 'late') note('The dead quicken.');
    if (e.type === 'burst' && e.size === 3) meet('dread');
    if (e.type === 'bossDown') note(`${GHOSTS[e.ghost].name} is laid to rest.`);
    if (e.type === 'strange') learn(e.kind);
    if (e.type === 'packing') tell('packing', 'Pouch full. Spare salt packs a great shot.');
    if (e.type === 'great') tell(s.who === 'keeper' ? 'great' : `great ${s.who}`, `Great shot ready: it ${KEEPERS[s.who].great}.`);
    if (e.type === 'relicOut') note(`${RELICS[e.id].name}! Catch it.`);
    if (e.type === 'rise' && e.gild) tell('gilded', 'Gilded! Catch it before it sinks.');
    if (e.type === 'gilt' && !keep.seen.includes('gilt')) { keep.seen.push('gilt'); earned({ kind: 'ghost', id: 'hound', gold: true, kicker: 'Gilded dead', title: WAKES[e.wakes], color: '#f6c945' }); }
    if (e.type === 'rise' && e.good) tell(`good ${e.good}`, { ward: 'Warded dead! Blasts and sparks pass them by. Shoot them.', swift: 'Swift dead! They run faster.', shroud: 'Shrouded dead! Unseen until close. Watch for eyes.' }[e.good]);
    if (e.type === 'jackdaw') tell('jackdaw', 'A jackdaw! It steals your newest charm. Shoot it.');
    if (e.type === 'stolen') note(`${CHARMS[e.id].name} stolen! Shoot the jackdaw.`);
    if (e.type === 'recovered') note(`${CHARMS[e.id].name} back.`);
    if (e.type === 'dawGone') note(`The jackdaw got away with ${CHARMS[e.id].name}.`);
    if (e.type === 'relic') gain(e.id, e.wakes);
    if (e.type === 'feast') announce();
    if (e.type === 'feastWon') note('A life for you.');
    if (e.type === 'spare') note(`Lives full: ${fmt(e.points)} points.`);
    if (e.type === 'feastOver') view.banner = { title: `${e.n} laid to rest`, sub: e.won ? 'And a life for you' : `${s.feast.goal - e.n} short of a life` };
    if (e.type === 'last') tell('last', 'Last grain. Take it and the yard goes up.');
    if (e.type === 'dareLost') note('Caught. Dare lost.');
    if (e.type === 'dawn' && e.dare) earned({ kind: 'charm', id: e.dare === 'life' ? 'wax' : 'dare', kicker: 'Dare won!', title: e.dare === 'life' ? 'A life' : 'Pick twice', color: '#f2a541' });
    if (e.type === 'dawn') {
      view.banner = { title: 'Dawn', sub: [`+${fmt(e.bonus)}`, e.unlit ? `${e.unlit} candle${e.unlit > 1 ? 's' : ''} unlit` : '', e.clean >= 2 ? `${e.clean} nights clean ×${e.pay}` : e.unhurt ? 'not caught' : ''].filter(Boolean).join(' · ') }; // what the dawn paid for, so it can be aimed at
      standing = pace(e.night);
      if (e.night > keep.deepest && keep.deepest >= 10 && !run.daily) earned({ kind: 'charm', id: 'dare', kicker: 'Deeper than ever', title: `Night ${roman(e.night)}`, color: '#f3c552' }); // a record every night from here on
      keep.deepest = Math.max(keep.deepest, e.night);
      if (s.moon && !run.daily) keep.moons[s.moon] = 1;
    }
    if (e.type === 'wave') keep.waves[e.kind] = Math.max(keep.waves[e.kind] || 0, e.n);
  }
  const won = tally(ev, s, keep);
  if (won.length) {
    run.deeds.push(...won);
    if (!run.daily) won.forEach((id) => unlock(s, id)); // tonight's yard is the same for everyone
    note(`Unlocked: ${CHARMS[won[0]].name}.`);
    for (const id of won) earned({ kind: 'charm', id, kicker: 'Charm unlocked', title: CHARMS[id].name, color: '#f2a541' });
  }
  const marks = award(ev, s, keep);
  if (marks.length) { // said out loud: a badge is rare
    run.badges.push(...marks);
    keep.unseen = [...new Set([...keep.unseen, ...marks])];
    for (const id of marks) earned({ kind: 'badge', id, kicker: 'Badge earned', title: BADGES[id].name, color: TIER[BADGES[id].tier] });
    const hats = marks.map(hatFor).filter(Boolean);
    for (const h of hats) earned({ kind: 'hat', id: h, kicker: 'New hat! Worn now', title: HATS[h].name, color: '#f2a541' });
    if (hats.length) { keep.hat = look.hat = hats.at(-1); save(keep); } // put on at once, so it is seen
    if (inView()) { // otherwise it chimes when its panel shows it
      const shout = [{ type: 'badge', tier: Math.max(...marks.map((id) => BADGES[id].tier)) }];
      audio.play(shout);
      view.react(shout, s);
    }
    save(keep);
  }
  teach(ev);
  if (['dead', 'won', 'charm'].includes(s.phase)) {
    if (s.phase === 'dead' && !run.daily) keep.grudge = { type: s.killer, who: s.who };
    if (s.phase !== 'charm') record(); // at once: the tab may not be there in a second
    keepRun();
    clearTimeout(after);
    after = setTimeout({ dead: over, won: victory, charm: offer }[s.phase], s.phase === 'dead' ? 500 : 60);
  }
}

function hatSeen() {
  const g = [s.boss, ...s.dreads, ...s.hunters].find((d) => d?.hat);
  if (!g || run.hatSeen) return;
  run.hatSeen = true;
  note(`${g.boss ? GHOSTS[g.type].name : `That ${g.type || 'dread'}`} has your hat. Burst it.`);
}
// How this run stands against your best at the end of the same night, and the best kept up to date.
let standing = '';
function pace(night) {
  if (run.daily) return '';
  const was = keep.pace[night];
  keep.pace[night] = Math.max(was || 0, s.score);
  return !was ? '' : s.score >= was ? `▲ ${fmt(s.score - was)} ahead of your best` : `▼ ${fmt(was - s.score)} behind your best`;
}
const hiredTonight = () => [].concat(run.hired || []);
function gain(id, wakes) {
  const first = !keep.relics[id];
  keep.relics[id] = (keep.relics[id] || 0) + 1;
  const full = first && Object.keys(KEEPERS).find((who) => shelfOf(who).includes(id) && hired(who, keep.relics));
  const owner = Object.keys(KEEPERS).find((who) => shelfOf(who).includes(id)), had = owner ? shelfOf(owner).filter((r) => keep.relics[r]).length : 0;
  const kicker = owner && !full ? `Relic ${had}/4 to ${KEEPERS[owner].name.replace('The', 'the')}` : 'Relic found'; // says out loud that relics bring keepers
  if (first) { run.finds.push(id); s.wanted = s.wanted?.filter((w) => w !== id); earned({ kind: 'relic', id, kicker, title: RELICS[id].name, color: '#e9b64a' }); }
  save(keep);
  if (full) { run.hired = hiredTonight().concat(full); note(`Full shelf! ${KEEPERS[full].name} joins you.`); earned({ kind: 'keeper', id: full, kicker: 'Joins you', title: KEEPERS[full].name, color: '#7ae8aa' }); }
  else note(first ? `${RELICS[id].name} is yours to keep.` : wakes ? `The ${RELICS[id].name} wakes. ${WAKES[wakes]}.` : `Another ${RELICS[id].name}.`);
  if (!first && wakes) earned({ kind: 'relic', id, kicker: `${RELICS[id].name} wakes!`, title: WAKES[wakes], color: '#f3c552' });
}

const grudge = () => (keep.grudge && Object.hasOwn(GHOSTS, keep.grudge.type) && known(keep.grudge.who) ? { ...keep.grudge } : null);
const chosen = () => (hired(keep.who, keep.relics) ? keep.who : 'keeper');
function begin(seed, day = null, dark = day ? 0 : keep.dark, who = day ? 'keeper' : chosen()) {
  bury(slot(day));
  run = { daily: day, target: day ? keep.daily[day]?.score || 0 : keep.best, deeds: [], finds: [], badges: [], pending: [], counted: 0 };
  s = newRun(seed, day ? undefined : deckFor(keep), dark, who, day ? [] : Object.keys(RELICS).filter((id) => !keep.relics[id]), day ? null : grudge()); // tonight's yard is the same for everyone
  enter();
  announce();
}

// A saved run being replaced still counts for what it had earned.
function bury(where) {
  const old = keep[where];
  keep[where] = null;
  if (Number.isFinite(old?.state?.score) && old.state.score > 0) settle(old.state, old);
}

function resume(where) {
  const { state, ...rest } = keep[where];
  try {
    if (!Array.isArray(state.wall) || !state.player || !Number.isFinite(state.score)) throw new Error('not a run');
    s = state;
    run = { daily: null, target: 0, counted: 0, ...rest, deeds: rest.deeds || [], finds: rest.finds || [], badges: rest.badges || [], pending: rest.pending || [] };
    if (s.phase === 'play' || s.phase === 'ready') { if (s.below) { s.below.wait = true; s.below.was = null; s.below.held = true; } else holdStill(s); }
    s.drift ??= 20; // runs saved before dreads blew in, before there were other keepers, and so on
    if (!known(s.who)) s.who = 'keeper';
    if (!Array.isArray(s.wanted)) s.wanted = [];
    s.dark = Math.min(MAX_DARK, Math.max(0, Math.floor(s.dark) || 0));
    s.packed = Number(s.packed) || 0;
    const real = (id) => Boolean(CHARMS[id]) || lateGift(id); // Beeswax was a charm once; now a life is a reward
    s.charms = Object.fromEntries(Object.entries(s.charms || {}).filter(([id]) => CHARMS[id]));
    s.deck = (s.deck || []).filter((id) => CHARMS[id]);
    s.offer = (s.offer || []).filter(real);
    enter();
  } catch { keep[where] = null; s = null; save(keep); title(); return; }
  if (s.phase === 'charm') offer(); else announce();
}

function enter() {
  s.noRooms = Boolean(keep.noRooms);
  audio.wake();
  clearTimeout(after);
  view.reset();
  controls.settle();
  closePanel();
  owed = freeze = 0;
  lit = {};
  shownScore = -1;
}

function announce() {
  if (s.feast) {
    view.banner = { title: 'All Souls', sub: 'Nothing can touch you' };
    note(`Burst ${s.feast.goal} in ${Math.ceil(s.feast.t)} seconds for a life.`);
    return;
  }
  const boss = bossFor(s.night);
  const yard = s.yard && `${YARDS[s.yard].name} · ${YARDS[s.yard].short}`;
  view.banner = { title: `Night ${roman(s.night)}`, sub: boss ? `${GHOSTS[boss].name} walks` : s.moon ? (yard ? `${MOONS[s.moon].name} · ${yard}` : MOONS[s.moon].name) : yard || (s.omen ? `Dared: ${lower(DARES[s.omen.id].name)}` : s.fog ? 'Fog' : run.daily && s.night === 1 ? 'Daily yard' : s.dark && s.night === 1 ? `Darkness ${roman(s.dark)}` : ''), moon: !boss && s.moon };
  const firstMoon = s.moon && !keep.moons[s.moon] && !keep.seen.includes(`moon ${s.moon}`) && !run.daily;
  if (s.moon) tell(`moon ${s.moon}`, `${MOONS[s.moon].name}. ${MOONS[s.moon].text}`);
  if (firstMoon) earned({ kind: 'moon', id: s.moon, kicker: 'First time under', title: MOONS[s.moon].name, color: MOONS[s.moon].color });
  if (s.fog && s.omen?.id !== 'blind') s.dark >= 2 ? tell('fog2', 'Fog. They can see; you cannot.') : tell('fog', 'Fog. Nobody sees far.');
  if (boss) tell(boss, `${GHOSTS[boss].name}. ${GHOSTS[boss].hint}`);
  if (s.yard) tell(`yard ${s.yard}`, YARDS[s.yard].hint);
}

// ---------------------------------------------------------------- things worth saying
// One line of text has to serve for everything, so notes wait their turn. Each gets at least two
// seconds. Underneath them all is the lesson you are on, which stays until you have done it.

const LESSONS = [
  ['load', 'Arrow keys, or swipe, to run. Gather the salt.'],
  ['burst', 'Salt is your shot. Press Space, or tap, to fire.'],
  ['soul', 'Souls reload your gun. Catch them before they fade.'],
  ['candle', 'Reach a corner candle, and the dead run from you.'],
];
let notes = [], current = null, written = '';

function note(text, key = null) {
  if (!notes.some((n) => n.text === text)) notes.push({ text, key, left: 3.6, age: 0 });
}
const tell = (key, text) => { if (!keep.seen.includes(key)) note(text, key); }; // once ever, counted only when shown

function runNotes(dt) {
  if (current) {
    current.age += dt;
    if (current.age > (notes.length ? 2.2 : current.left)) current = null;
  }
  for (const n of notes) n.left -= n.key ? 0 : dt * 0.4; // passing news goes stale in the queue
  notes = notes.filter((n) => n.left > 1);
  if (!current && notes.length) {
    current = notes.shift();
    if (current.key) { keep.seen.push(current.key); save(keep); }
  }
  write((s?.below?.age >= 0 && ROOMS[s.below.kind].rule) || current?.text || LESSONS.find(([type]) => !keep.learned.includes(type))?.[1] || '');
}

function write(text) {
  if (text === written) return;
  written = text;
  if (text) $('whisper').textContent = text; // an ending note fades with its words still in it
  $('whisper').classList.toggle('on', Boolean(text));
}

function teach(ev) {
  for (const { type } of ev) {
    if (keep.learned.includes(type) || !LESSONS.some((l) => l[0] === type)) continue;
    keep.learned.push(type);
    save(keep);
  }
}

const STRANGE_SALT = {
  ember: 'Ember salt. Shots that explode.',
  moon: 'Moon salt. Shots that fly over hedges and through the dead.',
  storm: 'Storm salt. Shots that leap from one to the next.',
};
const learn = (kind) => tell(kind, STRANGE_SALT[kind]);

// Nobody needs a lecture on hounds before they can fire.
// The Gleaner is pointed out every run, not just once ever: it is easy to miss and worth chasing.
const seeGleaner = () => {
  if (!keep.seen.includes('gleaner')) { keep.seen.push('gleaner'); save(keep); }
  if (!run.gleaner) { run.gleaner = true; note('A Gleaner! It steals your salt. Catch it.'); earned({ kind: 'ghost', id: 'gleaner', kicker: 'Steals your salt', title: 'Catch the Gleaner!', color: '#ffd98a' }); }
};
const meet = (type) => { if (keep.learned.includes('burst')) tell(type, `${GHOSTS[type].name}. ${GHOSTS[type].hint}`); };

// ---------------------------------------------------------------- reading the game

const hat = (who) => {
  const { felt, band } = KEEPERS[who] || KEEPERS.keeper;
  return hatSvg(look.hat, felt, band);
};
const shown = {};
const put = (id, key, set) => { if (shown[id] !== key) { shown[id] = key; set($(id)); } }; // touch the page only when it changes

let names = [];
let lit = {}; // when each charm or bond last did something, in seconds of the night
function hud() {
  const boss = s.boss, mult = multOf(s), cap = ammoMax(s);
  const party = s.feast;
  const room = s.below?.age >= 0 ? s.below : null;
  put('night', party ? `feast ${party.n}` : room ? `wave ${room.wave}` : `${s.night}${s.moon}`, (n) => {
    n.textContent = party ? `${party.n} of ${party.goal}` : room ? `Wave ${roman(room.wave)}` : `Night ${roman(s.night)}`;
    if (!party && !room && s.moon) n.append(el('small', { className: `moon ${s.moon}`, style: `color:${MOONS[s.moon].color}` }, `${MOONS[s.moon].name}: ${moonLine(s.moon)}`));
  });
  if (room) {
    const tries = room.most - room.tries?.length, left = room.chief ? `Captain ${room.chief.hp} of ${room.chief.max}` : room.foes ? `${room.foes.length} standing` : room.worms ? `${wormLeft(room)} left of it` : room.bricks ? `${room.bricks.length} bones left` : room.moored ? `${room.moored.filter((m) => !m).length} moorings left` : `${tries} ${tries === 1 ? 'try' : 'tries'} left`;
    put('quota', left, (n) => { n.textContent = left; });
  } else if (party) put('quota', `feast ${Math.ceil(party.t)}`, (n) => { n.textContent = `${Math.max(0, Math.ceil(party.t))} seconds`; });
  else put('quota', boss ? GHOSTS[boss.type].name : s.left, (n) => { n.textContent = boss ? GHOSTS[boss.type].name : `${s.left} salt`; });
  put('candles', `${s.who}${s.hp}${look.hat}`, (n) => { n.innerHTML = s.hp > 5 ? `${hat(s.who)}<b>×${s.hp}</b>` : hat(s.who).repeat(Math.max(0, s.hp)); n.setAttribute('aria-label', `${s.hp} lives`); });
  put('vigil', s.vigil > 0 && mult > 1 ? Math.ceil(60 * s.vigil) : 0, (n) => {
    n.classList.toggle('on', s.vigil > 0 && mult > 1);
    n.firstElementChild.style.setProperty('--left', `${(100 * s.vigil) / vigilMax(s)}%`);
    n.lastElementChild.textContent = `streak ×${mult}`;
  });
  const odd = s.strange;
  const pack = (s.packed || 0) / packSize(s);
  const ammo = party ? cap : s.ammo;
  put('shots', `${ammo}/${cap}/${s.loose}/${pack}/${odd?.kind}${odd?.n}`, (n) => {
    n.classList.toggle('empty', unarmed(s));
    n.innerHTML = (odd ? `<em style="--c:${STRANGE[SALTS[odd.kind]]}">${'<u></u>'.repeat(Math.min(odd.n, 10))}${odd.n > 10 ? `+${odd.n - 10}` : ''}</em>` : '') + Array.from({ length: cap }, (_, i) => `<i style="--full:${i < ammo ? 1 : i === ammo ? s.loose / grainsPerShot(s) : 0}"></i>`).join('') + (pack ? `<s class="${pack >= 1 ? 'ready' : ''}" style="--full:${pack}"></s>` : '');
    n.setAttribute('aria-label', `${s.ammo} shots${odd ? `, ${odd.n} ${odd.kind}` : ''}${greatReady(s) ? ', great shot ready' : ''}`);
  });
  put('worn', JSON.stringify(s.charms) + (s.hurtTonight ? '' : s.omen?.id) + s.curses, (n) => {
    const dare = [...(s.omen && !s.hurtTonight ? [s.omen.id] : []), ...(s.curses || [])].map((id, i) => ({ name: `${i || !s.omen || s.hurtTonight ? 'Omen' : 'Dared'}: ${lower(DARES[id].name)}`, text: DARES[id].text, ids: [], art: 'dare' }));
    names = [...dare, ...worn()].map(({ name, text, ids, art, pair }) => ({ ids, node: el('div', { className: 'charm', title: `${name}. ${text}` }, charmPic(art, pair), el('span', {}, name)) }));
    n.replaceChildren(...names.map(({ node }) => node));
    stack();
  });
  for (const { node, ids } of names) node.classList.toggle('lit', ids.some((id) => s.time >= lit[id] && s.time < lit[id] + 0.7)); // it glows when it helps you
  const target = room ? room.tally : s.score; // below, the room's own score, against its own best
  if (shownRoom !== Boolean(room)) { shownRoom = Boolean(room); shownScore = -1; }
  if (shownScore !== target) {
    shownScore = shownScore < 0 ? target : shownScore + Math.ceil((target - shownScore) / 5);
    $('score').textContent = fmt(shownScore);
  }
  const best = room && (keep.rooms[room.kind] || 0), beat = room && best && room.tally > best;
  put('best', room ? `${room.kind} ${beat ? 'beat' : best}` : '', (n) => { n.textContent = !room ? '' : beat ? 'New best!' : best ? `${ROOMS[room.kind].name} best ${fmt(best)}` : ROOMS[room.kind].name; n.className = beat ? 'beat' : ''; if (beat) { view.say('New best!', 8, 6.5, 1.3, '#f2a541', 1.8); audio.play([{ type: 'wave' }]); } });
}
const lower = (text) => text[0].toLowerCase() + text.slice(1);
// A bond stands in for the two charms that made it.
// The name of each charm worn, or of the bond it is part of, with every id that name answers to.
const worn = () => {
  const bonds = bondsOf(s), inBond = bonds.flatMap((b) => BONDS[b].of);
  return [
    ...bonds.map((b) => ({ name: BONDS[b].name, text: BONDS[b].text, ids: [b, ...BONDS[b].of], art: b, pair: BONDS[b].of })),
    ...Object.entries(s.charms).filter(([id]) => !inBond.includes(id)).map(([id, n]) => ({ name: CHARMS[id].name + (n > 1 ? ` ${roman(n)}` : ''), text: CHARMS[id].text, ids: [id], art: id })),
  ];
};
// The charms stand in a stack beside the yard where there is room, or in a row above it where there is not.
function stack() {
  const n = $('worn'), box = $('stage').getBoundingClientRect(), count = Math.max(1, names.length);
  const wide = (box.width - parseFloat(view.canvas.style.width)) / 2, tall = (box.height - parseFloat(view.canvas.style.height)) / 2;
  const side = wide >= 60, top = !side && tall >= 26;
  const icon = side ? Math.min(40, (box.height - 16) / count - 6) : top ? Math.min(30, tall - 8, box.width / count - 6) : Math.min(30, ((globalThis.innerHeight || 600) - 140) / count - 6);
  n.className = side ? 'side' : top ? 'top' : 'corner'; // pictures only: the name shows on a long look
  n.style.setProperty('--icon', `${Math.max(16, Math.floor(icon))}px`);
  n.style.setProperty('--wide', `${Math.max(0, wide)}px`);
  n.style.setProperty('--tall', `${Math.max(0, tall)}px`);
}

// ---------------------------------------------------------------- panels

function panel(keys, ...kids) {
  freeze = 0; // or the yard behind would be stuck mid-shake
  panelKeys = keys;
  $('panel').className = '';
  $('panel').replaceChildren(...kids.filter((k) => k !== ''));
  $('panel').hidden = false;
  $('panel').scrollTop = 0;
  $('panel').inert = false;
}
// Panels that open by themselves ignore you for a moment, or the shot you were firing would press a button.
function settlePanel() {
  $('panel').inert = true;
  setTimeout(() => { $('panel').inert = false; }, 700);
}
function closePanel() { $('panel').hidden = true; $('panel').inert = false; demo = null; panelKeys = {}; }

const button = (text, onclick, className = '') => el('button', { type: 'button', onclick, className }, text);
const row = (...kids) => el('div', { className: 'row' }, ...kids);
const fresh = () => begin((Math.random() * 2 ** 31) | 0);
const playDaily = () => (keep.nightly?.daily === today() ? resume('nightly') : begin(hashSeed('gravesalt ' + today()), today()));
const rules = (dark) => (dark ? `${DARKNESS.slice(0, dark).join('. ')}.` : '');
// Throwing away a run takes two presses.
const replace = (e) => {
  const b = e.currentTarget, sure = `End night ${roman(keep.run.state?.night || 1)}?`;
  if (b.textContent === sure) fresh(); else b.textContent = sure;
};

function title() {
  clearTimeout(after);
  if (s) { keepRun(); s = null; }
  notes = [];
  current = null;
  write('');
  if (award([], null, keep).length) save(keep); // what older saves had already done
  const d = keep.daily[today()], go = keep.run ? () => resume('run') : fresh, tonight = keep.nightly?.daily === today();
  demo = newDemo();
  view.reset();
  panel({ Enter: go, Space: go, KeyN: playDaily },
    el('div', {}, el('h1', {}, 'Gravesalt'), el('p', {}, 'Gather the salt. Shoot the dead.')),
    el('div', {},
      button(keep.run ? `Continue night ${roman(keep.run.state?.night || 1)}` : 'Begin', go, 'go'),
      row(keep.run ? button('New run', replace) : '', el('button', { type: 'button', className: 'daily', onclick: playDaily }, tonight ? `Daily yard, night ${roman(keep.nightly.state?.night || 1)}` : 'Daily yard', el('small', {}, d ? `Your best today ${fmt(d.score)}` : 'Same yard for everyone today'))),
      cast(),
      row(button(`Reliquary ${found().length}/${Object.keys(RELICS).length}`, () => reliquary(title)), el('button', { type: 'button', onclick: () => badges(title) }, `Badges ${keep.badges.length}/${Object.keys(BADGES).length}`, keep.unseen.length ? el('b', { className: 'new' }, 'new') : ''), button('Deeds', () => deeds(title)), button('The dead', () => spirits(title))),
      keep.darkest ? button('Change darkness', setup) : '',
      keep.best ? el('p', {}, `Best ${fmt(keep.best)}, night ${roman(keep.bestNight)}`) : '',
      keep.noRooms ? el('p', { className: 'dev' }, 'Rooms below are off (?rooms=on)') : ''));
  $('panel').className = 'title';
}

// Every keeper on the title, so it is plain there are others: those still to come are shadows with
// how many of their four relics are found. Touch one to play as them, or to hear how to bring them.
function cast() {
  const say = el('p', { className: 'cast-say' }, `${keep.run ? 'New runs as' : 'Playing as'} ${KEEPERS[chosen()].name}`);
  const row = el('div', { className: 'picks cast' }, ...Object.keys(KEEPERS).map((who) => {
    const have = hired(who, keep.relics), had = who === 'keeper' ? 4 : shelfOf(who).filter((r) => keep.relics[r]).length;
    const b = el('button', { type: 'button', onclick: () => {
      if (have) { keep.who = who; save(keep); title(); return; }
      say.textContent = `${KEEPERS[who].name}: catch ${4 - had} more of their relic${4 - had > 1 ? 's' : ''}.`;
    } }, portrait(who, 46), have ? '' : el('b', {}, `${had}/4`));
    b.setAttribute('aria-label', have ? `Play as ${KEEPERS[who].name}` : `${KEEPERS[who].name}, ${had} of 4 relics`);
    b.classList.toggle('away', !have);
    b.classList.toggle('on', have && chosen() === who);
    return b;
  }));
  return el('div', { className: 'cast-wrap' }, row, say);
}

// Something earned. With the yard in view it shows big in the corner for a moment; with a panel
// over the yard it waits, and is stamped at the top of the next panel instead.
const TIER = ['#d08a52', '#dfe6e8', '#f3c552'];
let stamped = []; // badges the last panel stamped, so its list below does not show them twice
const inView = () => Boolean(s) && ['play', 'ready'].includes(s.phase) && $('panel').hidden;
function earned(item) {
  if (inView()) view.toast({ ...item, paint: (g, x, y, size) => paintEarned(g, item, x, y, size) });
  else run.pending.push(item);
}
function paintEarned(g, { kind, id, gold }, x, y, size) {
  if (kind === 'badge') drawBadge(g, id, x, y, size);
  else if (kind === 'relic') drawRelic(g, id, x, y, size * 0.95);
  else if (kind === 'charm') drawCharm(g, id, x, y, size * 0.9);
  else if (kind === 'bond') drawCharm(g, null, x, y, size * 0.9, BONDS[id].of);
  else if (kind === 'ghost') drawGhost(g, id, x, y + size * 0.08, size * 0.8, 0, { still: true, awake: true, gold });
  else if (kind === 'moon') drawMoon(g, id, x, y, size * 0.32);
  else if (kind === 'keeper') drawKeeper(g, x, y + size * 0.08, size * 1.15, 0, { who: id, dir: 2 });
  else if (kind === 'hat') { const { felt, band } = KEEPERS[s?.who] || KEEPERS.keeper; g.save(); g.translate(x, y + size * 0.14); g.scale(size * 1.35, size * 1.35); hatShape(g, id, felt, band); g.restore(); }
}
// What was earned while a panel was up, stamped in at its top, with the chime once the panel settles.
function stamps() {
  const items = run.pending.splice(0);
  stamped = items.filter((i) => i.kind === 'badge').map((i) => i.id);
  if (!items.length) return '';
  const tier = Math.max(0, ...items.filter((i) => i.kind === 'badge' && BADGES[i.id]).map((i) => BADGES[i.id].tier));
  setTimeout(() => audio.play([{ type: 'badge', tier }]), 650);
  return el('div', { className: 'stamps' }, ...items.map((item, i) => {
    const card = el('span', {}, picture(60, (g, c) => paintEarned(g, item, c, c, 60 * 1.85)), el('small', {}, item.kicker), el('b', { style: `color:${item.color}` }, item.title));
    card.style.animationDelay = `${0.35 + i * 0.25}s`;
    return card;
  }));
}

// Between waves: what was just won, or what the wave ahead pays.
function ladder({ n, how }) {
  const prize = how === 'gate' ? 'points' : 'another pick', won = LADDER[n], next = LADDER[n + 1];
  if (won === 'life') return 'A life! Keep going';
  if (won === 'prize') return n === 1 ? 'Prize won. Keep going!' : `${how === 'gate' ? 'Points' : 'Another pick'}!`;
  return next ? `Clear it for ${next === 'life' ? 'a life' : prize}` : 'For glory';
}

// A room's own high score, kept apart from the yard's.
function roomBest({ kind, tally, won, how }) {
  const best = tally > (keep.rooms[kind] || 0);
  if (best) { keep.rooms[kind] = tally; save(keep); earned({ kind: 'badge', id: kind, kicker: `${ROOMS[kind].name}: best`, title: fmt(tally), color: '#f2a541' }); }
  const prize = won ? (how === 'gate' ? 'A full gun' : 'An extra pick at dawn') : 'No harm done';
  const score = tally && (best ? fmt(tally) : `${fmt(tally)}, best ${fmt(keep.rooms[kind])}`);
  view.banner = { title: best ? 'New best!' : won ? 'Well played' : 'Up you go', sub: [won || !tally ? prize : '', score].filter(Boolean).join(' · ') };
}

const others = () => Object.keys(KEEPERS).some((who) => who !== 'keeper' && hired(who, keep.relics));

// How new runs will go, once there is anything to choose.
function setup() {
  const who = el('p', { className: 'rules' }), law = el('p', { className: 'rules' }), marks = [];
  const choice = (kids, is, pick, label) => {
    const b = el('button', { type: 'button', onclick: () => { pick(); save(keep); show(); } }, ...kids);
    if (label) b.setAttribute('aria-label', label);
    marks.push([b, is]);
    return b;
  };
  const show = () => {
    for (const [b, is] of marks) { b.classList.toggle('on', is()); b.setAttribute('aria-pressed', is()); }
    who.textContent = describe(chosen());
    law.textContent = keep.dark ? rules(keep.dark) : 'The ordinary game. Each darkness is harder and worth more points.';
  };
  const people = Object.keys(KEEPERS).filter((id) => hired(id, keep.relics)).map((id) => choice([portrait(id, 46)], () => chosen() === id, () => { keep.who = id; }, KEEPERS[id].name));
  const darks = Array.from({ length: keep.darkest + 1 }, (_, d) => choice([d ? `${roman(d)} +${20 * d}%` : 'None'], () => keep.dark === d, () => { keep.dark = d; }, d ? `Darkness ${roman(d)}` : 'No darkness'));
  show();
  panel({ Escape: title }, el('h2', {}, 'New runs'),
    ...(others() ? [el('h3', {}, 'Keeper'), el('div', { className: 'picks' }, ...people), who] : []),
    ...(keep.darkest ? [el('h3', {}, 'Darkness'), el('div', { className: 'picks' }, ...darks), law] : []),
    button(keep.run ? 'New run' : 'Begin', keep.run ? replace : fresh, 'go'),
    button('Back', title));
}
const describe = (who) => `${KEEPERS[who].name}. ${KEEPERS[who].text} Their great shot ${KEEPERS[who].great}.`;
const portrait = (who, size) => picture(size, (g, c) => drawKeeper(g, c, c + size * 0.04, size * 1.9, 0, { who, dir: 2 }));

function offer() {
  const list = el('div', { className: 'charms' }), keys = { Escape: paused };
  const take = (id, drop = null) => {
    if (needsRoom(s, id) && !drop) { letGo(id, take); return; }
    const before = bondsOf(s), got = id && REWARDS.includes(id) ? gift(id) : null; // read before it is taken
    if (!takeCharm(s, id, drop)) return;
    const again = s.phase === 'charm'; // a dare won: one more to choose
    const made = bondsOf(s).filter((b) => !before.includes(b));
    for (const b of made) keep.bonds[b] = 1;
    keepRun();
    if (again) offer(); else { enter(); announce(); }
    if (got) earned({ kind: 'charm', id: got.art, kicker: got.name, title: got.text.replace(/\.$/, ''), color: '#f2a541' });
    if (made.length) audio.play([{ type: 'bond' }]);
    for (const b of made) note(`${BONDS[b].of.map((c) => CHARMS[c].name).join(' and ')} bind. ${BONDS[b].name}: ${lower(BONDS[b].text)}`);
    for (const b of made) earned({ kind: 'bond', id: b, kicker: 'Bond!', title: BONDS[b].name, color: '#e9b64a' });
  };
  // Every card keeps its place and its number until dawn is over; one already taken just goes dim.
  const rewards = el('div', { className: 'rewards' });
  s.offer.forEach((id, i) => {
    const open = isOpen(s, id), { text, art } = gift(id), [kind, what] = id.split(':'), was = kind === 'temper' ? what : id;
    const name = !open && CHARMS[was] ? CHARMS[was].name + (count(s, was) > 1 ? ` ${roman(count(s, was))}` : '') : gift(id).name; // taken: the level it was taken at
    if (open) keys[`Digit${i + 1}`] = () => take(id);
    (REWARDS.includes(id) ? rewards : list).append(el('button', { type: 'button', disabled: !open, className: open ? '' : 'taken', onclick: () => take(id) },
      el('kbd', {}, i + 1),
      charmPic(art, null, 44),
      el('strong', {}, name, s.fresh?.includes(id) && open ? el('b', {}, 'new') : ''),
      el('span', {}, open ? text : 'Taken.'),
      open && needsRoom(s, id) ? el('em', { className: 'swap' }, 'No room: one must go.') : '',
      ...(open ? wouldBind(s, id) : []).map((b) => el('em', {}, `+ ${CHARMS[BONDS[b].of.find((c) => c !== id)].name}: ${BONDS[b].name}`))));
  });
  if (s.offer.some((id) => REWARDS.includes(id))) list.append(rewards);
  const none = !s.offer.length;
  let dare = '';
  if (s.dare) {
    const { id, prize } = s.dare, says = el('strong', {});
    const show = () => { dare.setAttribute('aria-pressed', String(Boolean(s.dare.on))); says.textContent = s.dare.on ? `Dared: ${lower(DARES[id].name)}` : `Dare: ${lower(DARES[id].name)}`; };
    const flip = () => { s.dare.on = !s.dare.on; show(); keepRun(); };
    const key = s.offer.length + 1; // after the cards, so no card's number ever moves
    dare = el('button', { type: 'button', className: 'dare', onclick: flip }, el('kbd', {}, key), says, el('span', {}, `${DARES[id].text} Not caught tonight: ${PRIZES[prize]}.`), charmPic(prize === 'life' ? 'wax' : 'dare', null, 44));
    show();
    keys[`Digit${key}`] = flip;
  }
  if (none) keys.Enter = keys.Space = () => take(null);
  panel(keys, el('h2', {}, 'Dawn'), stamps(), none ? el('p', {}, 'Nothing left to choose.') : s.picks > 1 ? el('p', {}, `Choose ${['', '', 'two', 'three'][s.picks] || s.picks}.`) : standing ? el('p', { className: standing[0] === '▲' ? 'ahead' : 'behind' }, standing) : s.night === 1 ? el('p', {}, 'Choose one. It lasts the run.') : '', none ? button('Go on', () => take(null), 'go') : list, dare);
  settlePanel();
}

// A keeper wears only so many charms. Taking a new one when full means choosing one to let go.
function letGo(id, take) {
  const list = el('div', { className: 'charms letgo' }), keys = { Escape: offer, Backspace: offer };
  Object.keys(s.charms).filter((c) => count(s, c)).forEach((c, i) => {
    const breaks = bondsOf(s).filter((b) => BONDS[b].of.includes(c)).map((b) => BONDS[b].name);
    if (i < 9) keys[`Digit${i + 1}`] = () => take(id, c);
    list.append(el('button', { type: 'button', onclick: () => take(id, c) },
      el('kbd', {}, i < 9 ? i + 1 : ''),
      charmPic(c, null, 44),
      el('strong', {}, CHARMS[c].name + (count(s, c) > 1 ? ` ${roman(count(s, c))}` : '')),
      breaks.length ? el('em', { className: 'swap' }, `Unbinds ${breaks.join(' and ')}`) : ''));
  });
  panel(keys, el('h2', {}, 'Let one go'), el('p', {}, `To make room for ${gift(id).name}`), list, button('Back', offer, 'go'));
  settlePanel();
}

// What a place at dawn holds: a charm, or once they run short, a charm tempered past its limit,
// an omen kept for the rest of the run, or mending.
function gift(id) {
  const [kind, what] = id.split(':');
  if (kind === 'temper') return { name: `${CHARMS[what].name} ${roman(count(s, what) + 1)}`, text: CHARMS[what].text, art: what };
  if (kind === 'omen') return { name: `Omen: ${lower(DARES[what].name)}`, text: `${DARES[what].text} For good. Scores +25%.`, art: 'dare' };
  if (id === 'mend') return { name: 'Mend', text: s.hp < MAX_LIVES ? 'A life.' : `+${fmt(worth(s, 2500 * Math.max(1, s.night)))}`, art: 'wax' };
  if (id === 'purse') return { name: 'Purse', text: `+${fmt(purse(s))}`, art: 'purse' };
  if (id === 'salt') return { name: 'Salt', text: 'Full gun, great shot.', art: 'pouch' };
  const have = count(s, id);
  return { name: CHARMS[id].name + (have ? ` ${roman(have + 1)}` : ''), text: CHARMS[id].text, art: id };
}

// Best, tonight's yard, and lifetime counts. Safe to call again for the same run: only the new part is added.
function settle(state, of) {
  if (!of.counted) keep.runs++;
  keep.banished += Math.max(0, state.banished - (of.counted || 0));
  of.counted = Math.max(1, state.banished);
  if (state.score > keep.best) { keep.best = state.score; keep.bestNight = state.night; }
  if (of.daily && state.score > (keep.daily[of.daily]?.score || 0)) keep.daily = { [of.daily]: { score: state.score, night: state.night } };
  save(keep);
}
const record = () => { if (s.phase === 'won') { keep.wins++; const next = Math.min(MAX_DARK, (s.dark || 0) + 1); if (next > keep.darkest) keep.darkest = run.darker = next; run.won = true; keep.laurels[s.who] = Math.max(keep.laurels[s.who] || 0, (s.dark || 0) + 1); } settle(s, run); };

const tale = () => [
  `GRAVESALT${run.daily ? ' ' + run.daily : ''}${s.who && s.who !== 'keeper' ? `, ${KEEPERS[s.who].name}` : ''}`,
  `Night ${roman(s.night)}${s.dark ? `, darkness ${roman(s.dark)}` : ''}, ${fmt(s.score)} points`,
  `${s.banished} laid to rest, best streak ×${s.bestMult}${s.relics.length ? `, ${s.relics.length} relic${s.relics.length > 1 ? 's' : ''}` : ''}`,
  'https://traveltamers.github.io/gravesalt/',
].join('\n');

async function share(e) {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(tale()); b.textContent = 'Copied'; } catch { b.textContent = 'Could not copy'; }
}

function over() {
  const beat = s.score > run.target, killer = GHOSTS[s.killer];
  const taker = `${killer.boss ? killer.name : `A ${s.killer}`} took you on night ${roman(s.night)}`;
  const again = () => { run.daily ? playDaily() : fresh(); }, same = () => begin(s.seed, null, s.dark, s.who);
  const newest = joined().at(-1), on = newest ? () => playAs(newest) : again; // somebody new is the best reason to go again
  panel({ Enter: on, Space: on, KeyR: again, Escape: title },
    el('h2', {}, beat && run.target ? 'Your best yet' : 'The dead have you'),
    stamps(),
    el('p', { className: 'big' }, fmt(s.score)),
    el('p', {}, run.daily ? `${taker}.` : `${taker} and kept your hat.`),
    nearly() ? el('p', { className: 'nearly' }, nearly()) : '',
    newest ? '' : el('p', {}, `${s.banished} laid to rest. Best streak ×${s.bestMult}. ${Math.round((100 * s.shotsHit) / Math.max(1, s.shotsFired))}% of shots hit.`),
    ...spoils(),
    ...invitations(),
    button(newest ? `Play as ${KEEPERS[newest].name}` : 'Again', on, 'go'),
    row(newest ? button('Again', again) : '', run.daily ? '' : button('Same yard', same), button('Copy result', share), button('Title', title)));
  settlePanel();
}

const near = () => { const c = closest(keep, s); return c ? el('p', { className: 'near' }, badgePic(c.id, 30), c.text) : ''; };

// What this run earned, and one thing to reach for in the next.
function spoils() {
  const next = nextDeed(keep);
  return [
    run.finds.length ? relicRow(run.finds) : '',
    near(),
    run.badges.some((id) => !stamped.includes(id)) ? el('div', { className: 'won-badges' }, ...run.badges.filter((id) => !stamped.includes(id)).map((id) => el('span', {}, badgePic(id, 40), BADGES[id].name))) : '',
    run.deeds.length ? el('p', { className: 'earned' }, `New charm${run.deeds.length > 1 ? 's' : ''} unlocked: ${run.deeds.map((id) => CHARMS[id].name).join(', ')}. From now on you may be offered ${run.deeds.length > 1 ? 'them' : 'it'} at dawn.`) : '',
    next ? el('p', {}, `Next charm: ${CHARMS[next].name}. ${DEEDS[next].text}${DEEDS[next].so ? ` (${DEEDS[next].so({ s, keep })})` : ''}.`) : joined().length ? '' : el('p', {}, goal()),
  ];
}

// The one thing that went closest to right.
function nearly() {
  if (s.boss && s.boss.hp < s.boss.max) return `${GHOSTS[s.boss.type].name} had ${s.boss.hp} of ${s.boss.max} left.`;
  if (!s.boss && s.left <= 15) return s.left === 1 ? 'One grain of salt from dawn.' : `${s.left} grains of salt from dawn.`;
  const short = run.target - s.score;
  if (short > 0 && short < run.target * 0.2) return `${fmt(short)} short of your best.`;
  const who = Object.keys(KEEPERS).slice(1).find((id) => shelfOf(id).filter((r) => !keep.relics[r]).length === 1);
  return who ? `One relic from ${KEEPERS[who].name.replace('The', 'the')}.` : '';
}

// Something to aim for when every charm is found: the relics, then a win for each keeper in the dark.
function goal() {
  const missing = Object.keys(RELICS).length - found().length;
  if (missing) return `${missing} relic${missing > 1 ? 's' : ''} still to find. Each full shelf brings a new keeper.`;
  for (let d = 0; d <= keep.darkest; d++) for (const who of Object.keys(KEEPERS)) {
    if ((keep.laurels[who] || 0) <= d) return `Next: beat night X as ${KEEPERS[who].name}${d ? ` in darkness ${roman(d)}` : ''}.`;
  }
  return 'Every keeper has won in every darkness. The dead have started telling stories about you.';
}

// New keepers and new darknesses, each with a way straight into them.
function invitations() {
  const dark = run.darker || 0;
  return [
    ...joined().map((who) => el('figure', { className: 'hired' }, portrait(who, 72), el('figcaption', {}, describe(who)),
      who === joined().at(-1) && s.phase === 'dead' ? '' : button(`Play as ${KEEPERS[who].name}`, () => playAs(who)))),
    dark ? el('p', { className: 'earned' }, `Darkness ${roman(dark)} is open to you. ${DARKNESS[dark - 1]}, and every point is worth more.`) : '',
    dark && s.phase === 'dead' ? button(`Play in darkness ${roman(dark)}`, () => intoDark(dark)) : '',
  ];
}
const joined = () => hiredTonight().filter(known);
const playAs = (who) => { keep.who = who; save(keep); fresh(); };
const intoDark = (dark) => { keep.dark = dark; save(keep); fresh(); };

// Night X won. Not an ending: Space carries straight on into dawn and night XI.
function victory() {
  const stay = () => { keepVigil(s); keepRun(); offer(); };
  const on = () => (run.darker ? intoDark(run.darker) : fresh());
  run.pending.unshift({ kind: 'keeper', id: s.who, kicker: 'Run won!', title: KEEPERS[s.who].name, color: '#f3c552' });
  panel({ Enter: stay, Space: stay, Escape: title },
    el('h2', {}, 'The Hollow King falls'),
    stamps(),
    el('p', { className: 'big' }, fmt(s.score)),
    el('p', {}, `Run won${s.dark ? ` in darkness ${roman(s.dark)}` : ''}. The night goes on.`),
    ...spoils(),
    ...invitations(),
    button(`On to night ${roman(s.night + 1)}`, stay, 'go'),
    row(button(run.darker ? `New run in darkness ${roman(run.darker)}` : 'New run', on), button('Copy result', share), button('Title', title)));
  $('panel').className = 'sunrise';
  settlePanel();
}

function paused() {
  const back = s.phase === 'charm' ? offer : () => { closePanel(); controls.settle(); };
  const charms = Object.entries(s.charms);
  panel({ Escape: back, Enter: back, Space: back, KeyP: back }, el('h2', {}, 'Night ' + roman(s.night)),
    el('p', { className: 'rules' }, describe(s.who)),
    s.dark ? el('p', { className: 'rules' }, `Darkness ${roman(s.dark)}. ${rules(s.dark)}`) : '',
    charms.length ? el('dl', {}, ...bondsOf(s).flatMap((b) => [el('dt', { className: 'earned' }, BONDS[b].name), el('dd', {}, BONDS[b].text)]), ...charms.flatMap(([id, n]) => [el('dt', {}, CHARMS[id].name + (n > 1 ? ` ${roman(n)}` : '')), el('dd', {}, CHARMS[id].text)])) : '',
    el('p', {}, 'Arrows or swipe to run. Space or tap to fire.'),
    button('Back to the yard', back, 'go'),
    row(button('The dead', () => spirits(paused)), button('Deeds', () => deeds(paused)), button('Title', title)));
}

function deeds(back) {
  panel({ Escape: back, Enter: back }, el('h2', {}, 'Deeds'),
    el('p', {}, 'Each deed unlocks a charm for good. At every dawn you choose one of three from the charms you have unlocked.'),
    el('dl', {}, ...Object.keys(DEEDS).flatMap((id) => {
      const done = keep.deeds.includes(id);
      return [el('dt', { className: done ? 'earned' : '' }, DEEDS[id].text), el('dd', {}, `${done ? 'Unlocked' : 'Unlocks'} ${CHARMS[id].name}. ${CHARMS[id].text}`)];
    })),
    el('h2', {}, `Bonds ${Object.keys(BONDS).filter((b) => keep.bonds[b]).length}/${Object.keys(BONDS).length}`),
    el('p', {}, 'Some charms bind when you wear them together, and do something neither does alone.'),
    el('dl', {}, ...Object.entries(BONDS).flatMap(([b, { name, of, text }]) => (keep.bonds[b]
      ? [el('dt', { className: 'earned' }, name), el('dd', {}, `${of.map((c) => CHARMS[c].name).join(' and ')}. ${text}`)]
      : [el('dt', {}, 'Not yet found'), el('dd', {}, `${CHARMS[of[0]].name} and something else.`)]))),
    button('Back', back, 'go'));
}

function picture(size, paint) {
  const cv = el('canvas', { width: size * 2, height: size * 2 });
  cv.style.width = cv.style.height = size + 'px';
  paint(cv.getContext('2d'), size);
  return cv;
}
const charmPic = (id, pair, size = 40) => picture(size, (g, c) => drawCharm(g, id, c, c, size * 1.9, pair));
const badgePic = (id, size = 48) => picture(size, (g, c) => drawBadge(g, id, c, c, size * 1.9));
const relicPic = (id, size = 56) => picture(size, (g, c) => drawRelic(g, id, c, c, size * 1.7, !keep.relics[id]));
const relicRow = (ids) => el('div', { className: 'row finds' }, ...ids.map((id) => el('figure', {}, relicPic(id, 48), el('figcaption', {}, RELICS[id].name))));

// Four relics to a shelf, and at the end of each shelf the keeper it brings.
function reliquary(back) {
  const note = el('p', { className: 'note' }, found().length ? 'Touch anything to read about it. A full shelf brings a new keeper.' : 'One relic wanders the yard each night. Catch it before it leaves.');
  const tag = (id, have, pic, label, say) => {
    const b = el('button', { type: 'button', onclick: say }, pic);
    b.setAttribute('aria-label', have ? label : `${label}, not found yet`);
    return b;
  };
  const relic = (id) => {
    const have = keep.relics[id] || 0;
    return tag(id, have, relicPic(id, 46), have ? RELICS[id].name : 'A relic', () => { note.textContent = have ? `${RELICS[id].name}. ${RELICS[id].text}${have > 1 ? ` You have ${have}.` : ''} Catch it again and it wakes: ${WAKES[RELICS[id].wakes].toLowerCase()}.` : `Not found yet. Seen from night ${roman(Math.max(1, RELICS[id].from - 1))}.`; });
  };
  const shelf = el('div', { className: 'shelf' });
  const person = (who) => {
    const have = hired(who, keep.relics), k = KEEPERS[who], won = keep.laurels[who] || 0;
    const b = tag(who, have, portrait(who, 46), k.name, () => {
      if (have) { keep.who = who; save(keep); mark(); }
      const left = shelfOf(who).filter((id) => !keep.relics[id]).length;
      note.textContent = `${describe(who)} ${have ? `${won ? `Has won ${won > 1 ? `in darkness ${roman(won - 1)}` : 'a run'}. ` : ''}New runs will use them.` : `${left} more relic${left > 1 ? 's' : ''} from this shelf to bring them.`}`;
    });
    b.classList.add('person');
    b.classList.toggle('away', !have);
    b.dataset.who = who;
    if (won) b.append(el('b', {}, won > 1 ? roman(won - 1) : '✦'));
    return b;
  };
  const mark = () => { for (const b of shelf.querySelectorAll('.person')) b.classList.toggle('on', b.dataset.who === (chosen())); };
  for (const who of Object.keys(KEEPERS).slice(1)) shelf.append(...shelfOf(who).map(relic), person(who));
  const home = person('keeper');
  shelf.append(home);
  mark();
  panel({ Escape: back }, el('h2', {}, 'Reliquary'), shelf, note, button('Back', back, 'go'));
  $('panel').className = 'reliquary';
}

function badges(back) {
  const note = el('p', { className: 'note' }, keep.badges.length ? 'Touch a badge to read it, a hat to wear it.' : 'Badges are for things done. Touch one to see how to earn it.');
  const mine = owned(keep), { felt, band } = KEEPERS[keep.who] || KEEPERS.keeper;
  const rack = el('div', { className: 'shelf hats' }, ...Object.keys(HATS).map((h) => {
    const have = mine.includes(h), from = HATS[h].from;
    const b = el('button', { type: 'button', onclick: () => {
      if (!have) { note.textContent = `${HATS[h].name}: comes with ${BADGES[from].name}. ${BADGES[from].text}.`; return; }
      keep.hat = look.hat = h; save(keep); badges(back);
    } }, picture(52, (g, c) => { g.save(); g.translate(c, c + 20); g.scale(205, 205); hatShape(g, h, felt, band); g.restore(); }));
    b.setAttribute('aria-label', have ? `Wear the ${HATS[h].name}` : `${HATS[h].name}, not yet`);
    b.classList.toggle('away', !have);
    b.classList.toggle('worn', look.hat === h);
    return b;
  }));
  const shelf = el('div', { className: 'shelf badges' }, ...Object.keys(BADGES).map((id) => {
    const have = keep.badges.includes(id), { name, text } = BADGES[id];
    const b = el('button', { type: 'button', onclick: () => { note.textContent = `${have ? name : 'Not yet'}. ${text}.`; } }, badgePic(id, 46));
    b.setAttribute('aria-label', have ? name : `${text}, not earned yet`);
    b.classList.toggle('away', !have);
    b.classList.toggle('on', keep.unseen.includes(id));
    return b;
  }));
  if (keep.unseen.length) { keep.unseen = []; save(keep); }
  panel({ Escape: back }, el('h2', {}, `Badges ${keep.badges.length}/${Object.keys(BADGES).length}`), shelf, el('h3', {}, `Hats ${mine.length}/${Object.keys(HATS).length}`), rack, note, button('Back', back, 'go'));
  $('panel').className = 'reliquary';
}

function spirits(back) {
  const list = el('ul');
  for (const id of Object.keys(GHOSTS).filter((k) => k === 'dread' || keep.seen.includes(k))) {
    const pic = picture(48, (g, c) => (id === 'dread' ? drawDread(g, { size: 3, r: 0.46, id: 3, x: 0 }, c, c, 88, 1, false) : drawGhost(g, id, c, c + 6, GHOSTS[id].boss ? 58 : 80, 1, { still: true, awake: true })));
    list.append(el('li', {}, pic, el('div', {}, el('strong', {}, GHOSTS[id].name), el('span', {}, GHOSTS[id].hint))));
  }
  panel({ Escape: back, Enter: back }, el('h2', {}, 'The dead'), el('div', { className: 'spirits' }, list), button('Back', back, 'go'));
}

// ---------------------------------------------------------------- wiring

const showMute = () => { audio.setMuted(keep.muted); $('b-mute').textContent = keep.muted ? 'Sound off' : 'Sound on'; };
const mute = () => { keep.muted = !keep.muted; showMute(); save(keep); };
const onTap = (id, fn) => $(id).addEventListener('click', (e) => { e.currentTarget.blur(); fn(); });
const canPause = () => running() && ['play', 'ready', 'dying', 'clear'].includes(s.phase);
onTap('b-mute', mute);
onTap('b-pause', () => { if (canPause()) paused(); });
showMute();

function command(code, e) {
  if (code === 'KeyM') { if (!e.repeat) mute(); return true; }
  if ($('panel').inert) return Boolean(panelKeys[code]);
  if ($('panel').hidden) {
    if ((code !== 'Escape' && code !== 'KeyP') || !canPause()) return false;
    if (!e.repeat) paused();
    return true;
  }
  const onButton = document.activeElement?.tagName === 'BUTTON' && (code === 'Enter' || code === 'Space');
  if (onButton || e.repeat || !panelKeys[code]) return false;
  panelKeys[code]();
  return true;
}
const controls = listen({ stage: $('app'), trigger: $('b-fire'), command });
new ResizeObserver(() => { view.resize(); stack(); }).observe($('stage'));
// Another tab has played on: what it saved is newer than what this one remembers.
addEventListener('storage', (e) => { if (e.key && e.key !== KEY) return; Object.assign(keep, load()); s = null; showMute(); title(); });
addEventListener('blur', () => { if (canPause()) paused(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && s) { if (canPause()) paused(); keepRun(); } });
addEventListener('pagehide', () => { if (s) keepRun(); });

// Behind the title, a keeper who knows what they are doing.
function newDemo() {
  const d = newRun((Math.random() * 1e9) | 0);
  for (const id of ['cross', 'quick', 'shards', 'coarse']) d.charms[id] = 1;
  return { s: d, bot: new Bot('expert', d.seed), owed: 0 };
}
function playDemo(dt) {
  demo.owed = Math.min(demo.owed + dt, 0.1);
  for (; demo.owed >= DT; demo.owed -= DT) {
    const d = demo.s;
    if (d.phase === 'charm') { const id = chooseCharm(d, 'expert', d); takeCharm(d, id, chooseDrop(d, id)); }
    else if (d.phase === 'dead' || d.phase === 'won') { demo = newDemo(); return; }
    else view.react(tick(d, demo.bot.look(d)), d);
  }
}

function frame(ms) {
  requestAnimationFrame(frame); // first, so one bad frame cannot stop the rest
  const now = ms / 1000, dt = Math.min(0.1, now - lastFrame);
  lastFrame = now;
  if (demo) playDemo(dt);
  else if (running()) advance(dt, now);
  const scene = demo ? demo.s : s;
  if (s) {
    hud();
    audio.setMood({ playing: running() && s.phase === 'play' && !s.below, rush: s.feast ? 0.6 : 1 - s.left / s.total, fear: s.fear > 0 || Boolean(s.feast), boss: Boolean(s.boss), last: s.hp === 1, hush: s.last >= 0, mult: multOf(s) });
  } else audio.setMood({ playing: false });
  if (scene) view.draw(scene, now, freeze > 0 ? 0 : dt);
}

await document.fonts.ready;
view.resize();
title();
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
if (location.hash === '#test') window.game = { get s() { return s; }, get run() { return run; }, keep, view, begin, advance, hud, offer, title, reliquary, tick, frame };
