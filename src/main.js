import { newRun, tick, takeCharm, unlock, keepVigil, bossFor, multOf, vigilMax, ammoMax, grainsPerShot, SALTS, DT } from './engine.js';
import { CHARMS, count } from './charms.js';
import { GHOSTS } from './ghosts.js';
import { RELICS } from './relics.js';
import { DEEDS, deckFor, tally, nextDeed } from './deeds.js';
import { Bot, chooseCharm } from './bot.js';
import { hashSeed } from './rng.js';
import { View, STRANGE } from './view.js';
import { drawGhost, drawDread } from './sprites.js';
import { drawRelic } from './relicart.js';
import { listen } from './input.js';
import { load, save } from './store.js';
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
const keepRun = () => { keep.run = s && !['dead', 'won'].includes(s.phase) ? { state: s, ...run } : null; save(keep); };

function advance(dt, now) {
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
    if (e.type === 'late') whisper('The night grows long. The dead are quickening.', 3500);
    if (e.type === 'strange') learn(e.kind);
    if (e.type === 'relicOut') whisper(`${RELICS[e.id].name} is loose in the yard.`, 3000);
    if (e.type === 'relic') gain(e.id);
    if (e.type === 'dawn') whisper(`Dawn. ${e.unhurt ? 'Never caught. ' : ''}+${fmt(e.bonus)}`, 1800);
  }
  const won = tally(ev, s, keep);
  if (won.length) {
    run.deeds.push(...won);
    if (!run.daily) won.forEach((id) => unlock(s, id)); // tonight's yard is the same for everyone
    whisper(`New charm unlocked: ${CHARMS[won[0]].name}.${run.daily ? '' : ' Yours to choose at dawn.'}`, 4200);
  }
  teach(ev);
  if (['dead', 'won', 'charm'].includes(s.phase)) {
    if (s.phase !== 'charm') record(); // at once: the tab may not be there in a second
    keepRun();
    clearTimeout(after);
    after = setTimeout({ dead: over, won: victory, charm: offer }[s.phase], s.phase === 'dead' ? 500 : 60);
  }
}

function gain(id) {
  const first = !keep.relics[id];
  keep.relics[id] = (keep.relics[id] || 0) + 1;
  if (first) run.finds.push(id);
  save(keep);
  whisper(first ? `${RELICS[id].name}, for the reliquary.` : `Another ${RELICS[id].name}.`, 3200);
}

function begin(seed, day = null) {
  if (keep.run && !s) bury();
  run = { daily: day, target: day ? keep.daily[day]?.score || 0 : keep.best, deeds: [], finds: [], counted: 0 };
  s = newRun(seed, day ? undefined : deckFor(keep)); // everyone has the same deck in tonight's yard
  enter();
  lesson = keep.taught ? DONE : 0;
  if (lesson) announce(); else whisper('Arrow keys, or swipe, to run. Gather the salt.');
}

// A saved run being replaced still counts for what it had earned.
function bury() {
  const old = keep.run;
  keep.run = null;
  if (Number.isFinite(old.state?.score)) settle(old.state, old);
}

function resume() {
  const { state, ...rest } = keep.run;
  try {
    if (!Array.isArray(state.wall) || !state.player || !Number.isFinite(state.score)) throw new Error('not a run');
    s = state;
    run = { daily: null, target: 0, counted: 0, ...rest, deeds: rest.deeds || [], finds: rest.finds || [] };
    if (s.phase === 'play') { s.phase = 'ready'; s.clock = 1.4; }
    lesson = DONE;
    enter();
  } catch { keep.run = null; s = null; save(keep); title(); return; }
  if (s.phase === 'charm') offer(); else announce();
}

function enter() {
  audio.wake();
  clearTimeout(after);
  view.reset();
  controls.drop();
  closePanel();
  owed = freeze = 0;
  shownScore = -1;
}

function announce() {
  const boss = bossFor(s.night);
  whisper(`Night ${roman(s.night)}. ${boss ? `${GHOSTS[boss].name} walks.` : 'Gather every grain.'}`, 2200);
}

// ---------------------------------------------------------------- a first night, taught by doing

const DONE = 99;
let lesson = DONE, whisperTimer = 0;

function whisper(text, ms = 0) {
  clearTimeout(whisperTimer);
  $('whisper').textContent = text;
  $('whisper').classList.toggle('on', Boolean(text));
  if (ms) whisperTimer = setTimeout(() => $('whisper').classList.remove('on'), ms);
}

function teach(ev) {
  if (lesson === DONE) return;
  const saw = (type) => ev.some((e) => e.type === type);
  if (lesson === 0 && saw('load')) { lesson = 1; whisper('Salt is your shot. Space, or tap, to fire.'); }
  else if (lesson === 1 && saw('burst')) { lesson = 2; whisper('Scoop up the souls before they fade.', 3500); }
  else if (lesson === 2 && saw('candle')) { lesson = DONE; whisper('Now they run from you. Go and get them.', 3500); }
  if (lesson === DONE || s.night > 1) { lesson = DONE; keep.taught = true; save(keep); }
}

const STRANGE_SALT = {
  ember: 'Ember salt. Shots that explode.',
  moon: 'Moon salt. Shots that fly over hedges and through the dead.',
  storm: 'Storm salt. Shots that leap from one to the next.',
};
function learn(kind) {
  if (keep.seen.includes(kind)) return;
  keep.seen.push(kind);
  save(keep);
  whisper(STRANGE_SALT[kind], 4200);
}

function meet(type) {
  if (keep.seen.includes(type)) return;
  keep.seen.push(type);
  save(keep);
  if (lesson === DONE) whisper(`${GHOSTS[type].name}. ${GHOSTS[type].hint}`, 4200);
}

// ---------------------------------------------------------------- reading the game

const FLAME = '<path d="M7.500 1C12 7 11 13 7.500 13.500 4 13 3 7 7.500 1Z" fill="#f2a541"/>';
const CANDLE = `<svg viewBox="0 0 15 36" aria-hidden="true"><rect x="4" y="15" width="7" height="19" fill="#ece5d3"/>${FLAME}</svg>`;
const shown = {};
const put = (id, key, set) => { if (shown[id] !== key) { shown[id] = key; set($(id)); } }; // touch the page only when it changes

function hud() {
  const boss = s.boss, mult = multOf(s), cap = ammoMax(s);
  put('night', s.night, (n) => { n.textContent = `Night ${roman(s.night)}`; });
  put('quota', boss ? GHOSTS[boss.type].name : s.left, (n) => { n.textContent = boss ? GHOSTS[boss.type].name : `${s.left} salt`; });
  put('candles', s.hp, (n) => { n.innerHTML = s.hp > 5 ? `${CANDLE}<b>×${s.hp}</b>` : CANDLE.repeat(Math.max(0, s.hp)); n.setAttribute('aria-label', `${s.hp} candles`); });
  put('vigil', s.vigil > 0 && mult > 1 ? Math.ceil(60 * s.vigil) : 0, (n) => {
    n.classList.toggle('on', s.vigil > 0 && mult > 1);
    n.firstElementChild.style.setProperty('--left', `${(100 * s.vigil) / vigilMax(s)}%`);
    n.lastElementChild.textContent = `vigil ×${mult}`;
  });
  const odd = s.strange;
  put('shots', `${s.ammo}/${cap}/${s.loose}/${odd?.kind}${odd?.n}`, (n) => {
    n.classList.toggle('empty', s.ammo === 0 && !odd);
    n.innerHTML = (odd ? `<em style="--c:${STRANGE[SALTS[odd.kind]]}">${'<u></u>'.repeat(Math.min(odd.n, 10))}${odd.n > 10 ? `+${odd.n - 10}` : ''}</em>` : '') + Array.from({ length: cap }, (_, i) => `<i style="--full:${i < s.ammo ? 1 : i === s.ammo ? s.loose / grainsPerShot(s) : 0}"></i>`).join('');
    n.setAttribute('aria-label', `${s.ammo} shots${odd ? `, ${odd.n} ${odd.kind}` : ''}`);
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
  panelKeys = keys;
  $('panel').className = '';
  $('panel').replaceChildren(...kids.filter((k) => k !== ''));
  $('panel').hidden = false;
  $('panel').scrollTop = 0;
  whisper('');
}
function closePanel() { $('panel').hidden = true; demo = null; panelKeys = {}; }

const button = (text, onclick, className = '') => el('button', { type: 'button', onclick, className }, text);
const row = (...kids) => el('div', { className: 'row' }, ...kids);
const fresh = () => begin((Math.random() * 2 ** 31) | 0);
const playDaily = () => begin(hashSeed('gravesalt ' + today()), today());

function title() {
  clearTimeout(after);
  if (s) { keepRun(); s = null; }
  const d = keep.daily[today()], go = keep.run ? resume : fresh;
  demo = newDemo();
  view.reset();
  panel({ Enter: go, Space: go, KeyN: playDaily },
    el('div', {}, el('h1', {}, 'Gravesalt'), el('p', {}, 'Gather the salt. Shoot the dead.')),
    el('div', {},
      button(keep.run ? 'Continue' : 'Begin', go, 'go'),
      row(keep.run ? button('New run', fresh) : '', button(d ? `Tonight’s yard: ${fmt(d.score)}` : 'Tonight’s yard', playDaily)),
      row(button(`Reliquary ${found().length}/${Object.keys(RELICS).length}`, () => reliquary(title)), button('Deeds', () => deeds(title)), button('The dead', () => spirits(title))),
      keep.best ? el('p', {}, `Best ${fmt(keep.best)}, night ${roman(keep.bestNight)}`) : ''));
  $('panel').className = 'title';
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
const record = () => { keep.taught = true; if (s.phase === 'won') keep.wins++; settle(s, run); };

const tale = () => [
  `GRAVESALT${run.daily ? ' ' + run.daily : ''}`,
  `Night ${roman(s.night)}, ${fmt(s.score)} points`,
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
  const again = () => { const day = run.daily; s = null; day ? playDaily() : fresh(); };
  panel({ Enter: again, Space: again, KeyR: again, Escape: title },
    el('h2', {}, beat && run.target ? 'Your best yet' : 'The candles are out'),
    el('p', { className: 'big' }, fmt(s.score)),
    el('p', {}, run.target > s.score ? `${taker}, ${fmt(run.target - s.score)} short of your best.` : `${taker}.`),
    el('p', {}, `${s.banished} laid to rest. Best vigil ×${s.bestMult}. ${Math.round((100 * s.shotsHit) / Math.max(1, s.shotsFired))}% of shots hit.`),
    ...spoils(),
    button('Again', again, 'go'),
    row(button('Copy result', share), button('Title', title)));
}

// What this run earned, and one thing to reach for in the next.
function spoils() {
  const next = nextDeed(keep);
  return [
    run.finds.length ? relicRow(run.finds) : '',
    run.deeds.length ? el('p', { className: 'earned' }, `New charm${run.deeds.length > 1 ? 's' : ''} unlocked: ${run.deeds.map((id) => CHARMS[id].name).join(', ')}. From now on you may be offered ${run.deeds.length > 1 ? 'them' : 'it'} at dawn.`) : '',
    next ? el('p', {}, `Next unlock: ${DEEDS[next].text.toLowerCase()} for the charm ${CHARMS[next].name}.`) : '',
  ];
}

function victory() {
  const stay = () => { keepVigil(s); keepRun(); offer(); };
  panel({ Enter: stay, Escape: title },
    el('h2', {}, 'The yard is quiet'),
    el('p', { className: 'big' }, fmt(s.score)),
    el('p', {}, `The Hollow King is under the ground. ${s.banished} laid to rest, best vigil ×${s.bestMult}.`),
    ...spoils(),
    button('Keep the vigil', stay, 'go'),
    row(button('Copy result', share), button('Title', title)));
}

function paused() {
  const back = s.phase === 'charm' ? offer : () => { closePanel(); controls.drop(); };
  const charms = Object.entries(s.charms);
  panel({ Escape: back, Enter: back, Space: back, KeyP: back }, el('h2', {}, 'Night ' + roman(s.night)),
    charms.length ? el('dl', {}, ...charms.flatMap(([id, n]) => [el('dt', {}, CHARMS[id].name + (n > 1 ? ` ${roman(n)}` : '')), el('dd', {}, CHARMS[id].text)])) : el('p', {}, 'Arrows or swipe to run. Space or tap to fire.'),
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

function reliquary(back) {
  const note = el('p', { className: 'note' }, found().length ? 'Touch a relic to read its label.' : 'One relic wanders the yard each night. Catch it before it leaves.');
  const shelf = el('div', { className: 'shelf' }, ...Object.keys(RELICS).map((id) => {
    const have = keep.relics[id] || 0;
    const b = el('button', { type: 'button', onclick: () => { note.textContent = have ? `${RELICS[id].name}. ${RELICS[id].text}${have > 1 ? ` You have ${have}.` : ''}` : `Not found yet. Seen from night ${roman(Math.max(1, RELICS[id].from - 1))}.`; } }, relicPic(id));
    b.setAttribute('aria-label', have ? RELICS[id].name : 'Not found yet');
    return b;
  }));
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
  if (code === 'KeyM') { mute(); return true; }
  if ($('panel').hidden) {
    if ((code !== 'Escape' && code !== 'KeyP') || !canPause()) return false;
    paused();
    return true;
  }
  const onButton = document.activeElement?.tagName === 'BUTTON' && (code === 'Enter' || code === 'Space');
  if (onButton || e.repeat || !panelKeys[code]) return false;
  panelKeys[code]();
  return true;
}
const controls = listen({ stage: $('app'), trigger: $('b-fire'), command });
addEventListener('resize', () => view.resize());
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
