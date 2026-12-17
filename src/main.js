import { newRun, tick, takeCharm, unlock, keepVigil, bossFor, multOf, vigilMax, ammoMax, grainsPerShot, packSize, greatReady, unarmed, MAX_DARK, DARKNESS, SALTS, DT } from './engine.js';
import { CHARMS, count } from './charms.js';
import { GHOSTS } from './ghosts.js';
import { RELICS } from './relics.js';
import { KEEPERS, shelfOf, hired, known } from './keepers.js';
import { DEEDS, deckFor, tally, nextDeed } from './deeds.js';
import { Bot, chooseCharm } from './bot.js';
import { hashSeed } from './rng.js';
import { View, STRANGE } from './view.js';
import { drawGhost, drawDread, drawKeeper } from './sprites.js';
import { drawRelic } from './relicart.js';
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
const view = new View($('yard'));
let s = null;          // the run in hand, or null
let demo = null;       // the yard that plays itself behind the title
let run = {};          // what belongs to the run but not to the rules: daily, target, deeds, finds, counted
let after = 0, owed = 0, freeze = 0, lastFrame = 0, shownScore = 0, panelKeys = {};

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
    const ev = tick(s, controls.read());
    if (ev.length) answer(ev, now);
  }
}

const PAUSE = { caught: 0.28, candle: 0.1, bossDown: 0.35, relic: 0.12 };
function answer(ev, now) {
  audio.play(ev);
  view.now = now;
  view.react(ev, s);
  for (const e of ev) {
    if (!view.calm) freeze = Math.max(freeze, PAUSE[e.type] || (e.type === 'burst' ? (e.devoured ? 0.16 : e.size === 3 ? 0.05 : 0.025) : 0));
    if (e.type === 'shot' || e.type === 'dry') controls.spent();
    if (e.type === 'rise') meet(e.ghost);
    if (e.type === 'late') note('The night grows long. The dead are quickening.');
    if (e.type === 'burst' && e.size === 3) meet('dread');
    if (e.type === 'bossDown') note(`${GHOSTS[e.ghost].name} is laid to rest.`);
    if (e.type === 'strange') learn(e.kind);
    if (e.type === 'packing') tell('packing', 'Your pouch is full. Spare salt packs into one great shot.');
    if (e.type === 'great') tell(s.who === 'keeper' ? 'great' : `great ${s.who}`, `A great shot is ready. It ${KEEPERS[s.who].great}.`);
    if (e.type === 'relicOut') note(`A relic: ${RELICS[e.id].name}. Catch it before it goes.`);
    if (e.type === 'relic') gain(e.id);
    if (e.type === 'dawn') view.banner = { title: 'Dawn', sub: `+${fmt(e.bonus)}${e.unhurt ? ', never caught' : ''}${e.unlit ? `, ${e.unlit} candle${e.unlit > 1 ? 's' : ''} saved` : ''}` };
  }
  const won = tally(ev, s, keep);
  if (won.length) {
    run.deeds.push(...won);
    if (!run.daily) won.forEach((id) => unlock(s, id)); // tonight's yard is the same for everyone
    note(`New charm unlocked: ${CHARMS[won[0]].name}.${s.fresh?.includes(won[0]) ? ' Yours to choose at dawn.' : ''}`);
  }
  teach(ev);
  if (['dead', 'won', 'charm'].includes(s.phase)) {
    if (s.phase !== 'charm') record(); // at once: the tab may not be there in a second
    keepRun();
    clearTimeout(after);
    after = setTimeout({ dead: over, won: victory, charm: offer }[s.phase], s.phase === 'dead' ? 500 : 60);
  }
}

const hiredTonight = () => [].concat(run.hired || []);
function gain(id) {
  const first = !keep.relics[id];
  keep.relics[id] = (keep.relics[id] || 0) + 1;
  const full = first && Object.keys(KEEPERS).find((who) => shelfOf(who).includes(id) && hired(who, keep.relics));
  if (first) { run.finds.push(id); s.wanted = s.wanted?.filter((w) => w !== id); }
  save(keep);
  if (full) { run.hired = hiredTonight().concat(full); note(`A full shelf! ${KEEPERS[full].name} will keep the yard for you.`); }
  else note(first ? `${RELICS[id].name} is yours to keep.` : `Another ${RELICS[id].name}.`);
}

const chosen = () => (hired(keep.who, keep.relics) ? keep.who : 'keeper');
function begin(seed, day = null, dark = day ? 0 : keep.dark, who = day ? 'keeper' : chosen()) {
  bury(slot(day));
  run = { daily: day, target: day ? keep.daily[day]?.score || 0 : keep.best, deeds: [], finds: [], counted: 0 };
  s = newRun(seed, day ? undefined : deckFor(keep), dark, who, day ? [] : Object.keys(RELICS).filter((id) => !keep.relics[id])); // tonight's yard is the same for everyone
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
    run = { daily: null, target: 0, counted: 0, ...rest, deeds: rest.deeds || [], finds: rest.finds || [] };
    if (s.phase === 'play') { s.phase = 'ready'; s.clock = 1.4; }
    s.drift ??= 20; // runs saved before dreads blew in, before there were other keepers, and so on
    if (!known(s.who)) s.who = 'keeper';
    if (!Array.isArray(s.wanted)) s.wanted = [];
    s.dark = Math.min(MAX_DARK, Math.max(0, Math.floor(s.dark) || 0));
    s.packed = Number(s.packed) || 0;
    enter();
  } catch { keep[where] = null; s = null; save(keep); title(); return; }
  if (s.phase === 'charm') offer(); else announce();
}

function enter() {
  audio.wake();
  clearTimeout(after);
  view.reset();
  controls.settle();
  closePanel();
  owed = freeze = 0;
  shownScore = -1;
}

function announce() {
  const boss = bossFor(s.night);
  view.banner = { title: `Night ${roman(s.night)}`, sub: boss ? `${GHOSTS[boss].name} walks` : s.fog ? 'Fog' : s.dark && s.night === 1 ? `Darkness ${roman(s.dark)}` : '' };
  if (s.fog) s.dark >= 2 ? tell('fog2', 'Fog. You cannot see far. In this darkness, they can.') : tell('fog', 'Fog. You cannot see far, and neither can they.');
  if (boss) tell(boss, `${GHOSTS[boss].name}. ${GHOSTS[boss].hint}`);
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
  write(current?.text || LESSONS.find(([type]) => !keep.learned.includes(type))?.[1] || '');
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
const meet = (type) => { if (keep.learned.includes('burst')) tell(type, `${GHOSTS[type].name}. ${GHOSTS[type].hint}`); };

// ---------------------------------------------------------------- reading the game

const HAT = '<svg viewBox="0 0 30 24" aria-hidden="true"><path d="M8 18V5q7-4 14 0v13z" fill="#8a6647"/><path d="M8 12h14v4H8z" fill="#d8503f"/><ellipse cx="15" cy="18.5" rx="14" ry="3.5" fill="#a57c57"/></svg>';
const shown = {};
const put = (id, key, set) => { if (shown[id] !== key) { shown[id] = key; set($(id)); } }; // touch the page only when it changes

function hud() {
  const boss = s.boss, mult = multOf(s), cap = ammoMax(s);
  put('night', s.night, (n) => { n.textContent = `Night ${roman(s.night)}`; });
  put('quota', boss ? GHOSTS[boss.type].name : s.left, (n) => { n.textContent = boss ? GHOSTS[boss.type].name : `${s.left} salt`; });
  put('candles', s.hp, (n) => { n.innerHTML = s.hp > 5 ? `${HAT}<b>×${s.hp}</b>` : HAT.repeat(Math.max(0, s.hp)); n.setAttribute('aria-label', `${s.hp} lives`); });
  put('vigil', s.vigil > 0 && mult > 1 ? Math.ceil(60 * s.vigil) : 0, (n) => {
    n.classList.toggle('on', s.vigil > 0 && mult > 1);
    n.firstElementChild.style.setProperty('--left', `${(100 * s.vigil) / vigilMax(s)}%`);
    n.lastElementChild.textContent = `vigil ×${mult}`;
  });
  const odd = s.strange;
  const pack = (s.packed || 0) / packSize(s);
  put('shots', `${s.ammo}/${cap}/${s.loose}/${pack}/${odd?.kind}${odd?.n}`, (n) => {
    n.classList.toggle('empty', unarmed(s));
    n.innerHTML = (odd ? `<em style="--c:${STRANGE[SALTS[odd.kind]]}">${'<u></u>'.repeat(Math.min(odd.n, 10))}${odd.n > 10 ? `+${odd.n - 10}` : ''}</em>` : '') + Array.from({ length: cap }, (_, i) => `<i style="--full:${i < s.ammo ? 1 : i === s.ammo ? s.loose / grainsPerShot(s) : 0}"></i>`).join('') + (pack ? `<s class="${pack >= 1 ? 'ready' : ''}" style="--full:${pack}"></s>` : '');
    n.setAttribute('aria-label', `${s.ammo} shots${odd ? `, ${odd.n} ${odd.kind}` : ''}${greatReady(s) ? ', great shot ready' : ''}`);
  });
  put('worn', JSON.stringify(s.charms), (n) => { n.textContent = worn().join(', '); });
  if (shownScore !== s.score) {
    shownScore = shownScore < 0 ? s.score : shownScore + Math.ceil((s.score - shownScore) / 5);
    $('score').textContent = fmt(shownScore);
  }
}
const worn = () => Object.entries(s.charms).map(([id, n]) => CHARMS[id].name + (n > 1 ? ` ${roman(n)}` : ''));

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
const darkName = () => (keep.dark ? `Darkness ${roman(keep.dark)}, points +${20 * keep.dark}%` : 'No darkness');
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
  const d = keep.daily[today()], go = keep.run ? () => resume('run') : fresh, tonight = keep.nightly?.daily === today();
  demo = newDemo();
  view.reset();
  panel({ Enter: go, Space: go, KeyN: playDaily },
    el('div', {}, el('h1', {}, 'Gravesalt'), el('p', {}, 'Gather the salt. Shoot the dead.')),
    el('div', {},
      button(keep.run ? `Continue night ${roman(keep.run.state?.night || 1)}` : 'Begin', go, 'go'),
      row(keep.run ? button('New run', replace) : '', button(tonight ? `Tonight’s yard, night ${roman(keep.nightly.state?.night || 1)}` : d ? `Tonight’s yard: ${fmt(d.score)}` : 'Tonight’s yard', playDaily)),
      row(button(`Reliquary ${found().length}/${Object.keys(RELICS).length}`, () => reliquary(title)), button('Deeds', () => deeds(title)), button('The dead', () => spirits(title))),
      keep.darkest || others() ? button(`New runs: ${KEEPERS[chosen()].name}${keep.dark ? `, darkness ${roman(keep.dark)}` : ''}`, setup) : '',
      keep.best ? el('p', {}, `Best ${fmt(keep.best)}, night ${roman(keep.bestNight)}`) : ''));
  $('panel').className = 'title';
}

const others = () => Object.keys(KEEPERS).some((who) => who !== 'keeper' && hired(who, keep.relics));

// How new runs will go, once there is anything to choose.
function setup() {
  const law = el('p', { className: 'rules' }, rules(keep.dark) || 'The nights as they come.');
  const darker = (e) => {
    keep.dark = (keep.dark + 1) % (keep.darkest + 1);
    save(keep);
    e.currentTarget.textContent = darkName();
    law.textContent = rules(keep.dark) || 'The nights as they come.';
  };
  panel({ Escape: title, Enter: title }, el('h2', {}, 'New runs'),
    others() ? button(KEEPERS[chosen()].name, () => reliquary(setup)) : '',
    others() ? el('p', { className: 'rules' }, `${KEEPERS[chosen()].text} Their great shot ${KEEPERS[chosen()].great}.`) : '',
    keep.darkest ? button(darkName(), darker) : '',
    keep.darkest ? law : '',
    button('Back', title, 'go'));
}

function offer() {
  const list = el('div', { className: 'charms' }), keys = { Escape: paused };
  const take = (id) => {
    if (!takeCharm(s, id)) return;
    keepRun();
    enter();
    announce();
  };
  s.offer.forEach((id, i) => {
    const have = count(s, id);
    keys[`Digit${i + 1}`] = () => take(id);
    list.append(el('button', { type: 'button', onclick: () => take(id) },
      el('kbd', {}, i + 1),
      el('strong', {}, CHARMS[id].name + (have ? ` ${roman(have + 1)}` : ''), s.fresh?.includes(id) ? el('b', {}, 'new') : ''),
      el('span', {}, CHARMS[id].text)));
  });
  const none = !s.offer.length;
  if (none) keys.Enter = keys.Space = () => take(null);
  panel(keys, el('h2', {}, 'Dawn'), el('p', {}, none ? 'You already wear every charm there is.' : 'Choose a charm. You keep it until this run ends.'), none ? button('Go on', () => take(null), 'go') : list);
  settlePanel();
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
const record = () => { if (s.phase === 'won') { keep.wins++; const next = Math.min(MAX_DARK, (s.dark || 0) + 1); if (next > keep.darkest) keep.darkest = run.darker = next; } settle(s, run); };

const tale = () => [
  `GRAVESALT${run.daily ? ' ' + run.daily : ''}${s.who && s.who !== 'keeper' ? `, ${KEEPERS[s.who].name}` : ''}`,
  `Night ${roman(s.night)}${s.dark ? `, darkness ${roman(s.dark)}` : ''}, ${fmt(s.score)} points`,
  `${s.banished} laid to rest, best vigil ×${s.bestMult}${s.relics.length ? `, ${s.relics.length} relic${s.relics.length > 1 ? 's' : ''}` : ''}`,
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
  const close = s.boss && killer.boss ? ` ${killer.name} had ${s.boss.hp} of ${s.boss.max} left.` : '';
  panel({ Enter: again, Space: again, KeyR: again, Escape: title },
    el('h2', {}, beat && run.target ? 'Your best yet' : 'The dead have you'),
    el('p', { className: 'big' }, fmt(s.score)),
    el('p', {}, run.target > s.score ? `${taker}, ${fmt(run.target - s.score)} short of your best.${close}` : `${taker}.${close}`),
    el('p', {}, `${s.banished} laid to rest. Best vigil ×${s.bestMult}. ${Math.round((100 * s.shotsHit) / Math.max(1, s.shotsFired))}% of shots hit.`),
    ...spoils(),
    button('Again', again, 'go'),
    row(run.daily ? '' : button('Same yard', same), button('Copy result', share), button('Title', title)));
  settlePanel();
}

// What this run earned, and one thing to reach for in the next.
function spoils() {
  const next = nextDeed(keep);
  return [
    run.finds.length ? relicRow(run.finds) : '',
    ...hiredTonight().filter(known).map((who) => el('p', { className: 'earned' }, `${KEEPERS[who].name} can keep the yard now. Choose them in the reliquary.`)),
    run.deeds.length ? el('p', { className: 'earned' }, `New charm${run.deeds.length > 1 ? 's' : ''} unlocked: ${run.deeds.map((id) => CHARMS[id].name).join(', ')}. From now on you may be offered ${run.deeds.length > 1 ? 'them' : 'it'} at dawn.`) : '',
    next ? el('p', {}, `Next charm: ${CHARMS[next].name}. ${DEEDS[next].text}${DEEDS[next].so ? ` (${DEEDS[next].so({ s, keep })})` : ''}.`) : '',
  ];
}

function victory() {
  const stay = () => { keepVigil(s); keepRun(); offer(); };
  panel({ Enter: stay, Escape: title },
    el('h2', {}, 'The yard is quiet'),
    el('p', { className: 'big' }, fmt(s.score)),
    el('p', {}, `The Hollow King is under the ground. ${s.banished} laid to rest, best vigil ×${s.bestMult}.`),
    run.darker ? el('p', { className: 'earned' }, `Darkness ${roman(run.darker)} is open to you. ${DARKNESS[run.darker - 1]}, and points are worth more. Set it under New runs on the title.`) : '',
    ...spoils(),
    button(`Stay for night ${roman(s.night + 1)}`, stay, 'go'),
    row(button('Copy result', share), button('Title', title)));
  settlePanel();
}

function paused() {
  const back = s.phase === 'charm' ? offer : () => { closePanel(); controls.settle(); };
  const charms = Object.entries(s.charms);
  panel({ Escape: back, Enter: back, Space: back, KeyP: back }, el('h2', {}, 'Night ' + roman(s.night)),
    s.who !== 'keeper' || s.dark ? el('p', {}, [KEEPERS[s.who].name, s.dark ? `darkness ${roman(s.dark)}` : ''].filter(Boolean).join(', ')) : '',
    s.dark ? el('p', { className: 'rules' }, rules(s.dark)) : '',
    charms.length ? el('dl', {}, ...charms.flatMap(([id, n]) => [el('dt', {}, CHARMS[id].name + (n > 1 ? ` ${roman(n)}` : '')), el('dd', {}, CHARMS[id].text)])) : '',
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
    })), button('Back', back, 'go'));
}

function picture(size, paint) {
  const cv = el('canvas', { width: size * 2, height: size * 2 });
  cv.style.width = cv.style.height = size + 'px';
  paint(cv.getContext('2d'), size);
  return cv;
}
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
    return tag(id, have, relicPic(id, 46), have ? RELICS[id].name : 'A relic', () => { note.textContent = have ? `${RELICS[id].name}. ${RELICS[id].text}${have > 1 ? ` You have ${have}.` : ''}` : `Not found yet. Seen from night ${roman(Math.max(1, RELICS[id].from - 1))}.`; });
  };
  const shelf = el('div', { className: 'shelf' });
  const person = (who) => {
    const have = hired(who, keep.relics), k = KEEPERS[who];
    const b = tag(who, have, picture(46, (g, c) => drawKeeper(g, c, c + 2, 88, 0, { who, dir: 2 })), k.name, () => {
      if (have) { keep.who = who; save(keep); mark(); }
      const left = shelfOf(who).filter((id) => !keep.relics[id]).length;
      note.textContent = `${k.name}. ${k.text} Their great shot ${k.great}. ${have ? 'New runs will use them.' : `${left} more relic${left > 1 ? 's' : ''} from this shelf to bring them.`}`;
    });
    b.classList.add('person');
    b.classList.toggle('away', !have);
    b.dataset.who = who;
    return b;
  };
  const mark = () => { for (const b of shelf.querySelectorAll('.person')) b.classList.toggle('on', b.dataset.who === (chosen())); };
  for (const who of Object.keys(KEEPERS).slice(1)) shelf.append(...shelfOf(who).map(relic), person(who));
  const home = person('keeper');
  shelf.append(home);
  mark();
  panel({ Escape: back }, el('h2', {}, 'Reliquary'), shelf, note, button('Back', back, 'go'));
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
new ResizeObserver(() => view.resize()).observe($('stage'));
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
    if (d.phase === 'charm') takeCharm(d, chooseCharm(d, 'expert', d));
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
    audio.setMood({ playing: running() && s.phase === 'play', rush: 1 - s.left / s.total, fear: s.fear > 0, boss: Boolean(s.boss), last: s.hp === 1, mult: multOf(s) });
  } else audio.setMood({ playing: false });
  if (scene) view.draw(scene, now, freeze > 0 ? 0 : dt);
}

await document.fonts.ready;
view.resize();
title();
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
if (location.hash === '#test') window.game = { get s() { return s; }, get run() { return run; }, keep, view, begin, advance, hud, offer, title, reliquary, tick, frame };
