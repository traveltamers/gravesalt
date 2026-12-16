import { newRun, step, forecast, takeCharm, keepVigil, vigilMax, canMove, bossFor, pack, unpack } from './engine.js';
import { CHARMS, count } from './charms.js';
import { GHOSTS } from './ghosts.js';
import { DEEDS, deckFor, tally, nextDeed } from './deeds.js';
import { plan, chooseCharm, SKILL } from './bot.js';
import { hashSeed } from './rng.js';
import { View } from './view.js';
import { drawGhost } from './sprites.js';
import { listen } from './input.js';
import { load, save } from './store.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};
const NUMERALS = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
const roman = (n) => NUMERALS.reduce((o, [v, r]) => { while (n >= v) { o += r; n -= v; } return o; }, '');
const fmt = (n) => n.toLocaleString('en');
const today = () => {
  const d = new Date(), two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

const keep = load();
const view = new View($('yard'));
let s = newRun(Date.now() & 0x7fffffff);
let hints = null, busyUntil = 0, daily = null, target = 0, lastFrame = 0, shownScore = 0, panelKeys = {}, newDeeds = [], bests = [], demo = null;

// ---------------------------------------------------------------- playing

// What each of the five actions would do, from what is already announced on the board.
function look() {
  hints = [0, 1, 2, 3, 4].map((a) => {
    if (s.phase !== 'play' || !canMove(s, a)) return null;
    const ev = step(forecast(s), a), ring = ev.find((e) => e.type === 'circle');
    return { hurt: ev.some((e) => e.type === 'hurt' || e.type === 'veil'), n: ring?.n || 0, inside: ring?.inside || [] };
  });
}

// Returns true while a held key may keep going.
function act(a, repeating) {
  if (!$('panel').hidden || s.phase !== 'play' || performance.now() < busyUntil) return false;
  audio.wake();
  if (!canMove(s, a) || (repeating && (!hints[a] || hints[a].hurt))) return false;
  const night = s.night, ev = step(s, a);
  audio.play(ev);
  view.react(ev, s, performance.now() / 1000);
  s.ghosts.forEach((g) => meet(g.type));
  teach(ev);
  look();
  hud(ev);
  audio.setMood(s.chain, s.hp === 1 && s.phase === 'play');
  for (const e of ev) if (e.type === 'circle') bests[night - 1] = Math.max(bests[night - 1] || 0, e.n);
  const won = tally(ev, s, keep);
  newDeeds.push(...won);
  if (won.length) whisper(`${DEEDS[won[0]].text}. ${CHARMS[won[0]].name} joins the deck.`, 5200);
  keep.run = s.phase === 'play' || s.phase === 'charm' ? { state: pack(s), daily, target, newDeeds, bests } : null;
  save(keep);
  const pause = { dead: 1300, charm: 1000, won: 1400 }[s.phase];
  if (pause) setTimeout({ dead: over, charm: offer, won: victory }[s.phase], pause);
  const hurt = ev.some((e) => e.type === 'hurt');
  if (hurt) busyUntil = performance.now() + 220;
  return !hurt && !pause;
}

function begin(seed, day = null) {
  audio.wake();
  daily = day;
  newDeeds = [];
  bests = [];
  s = day ? newRun(seed) : newRun(seed, deckFor(keep)); // everyone gets the same deck in tonight's yard
  target = day ? keep.daily[day]?.score || 0 : keep.best;
  shownScore = -1;
  view.reset();
  closePanel();
  look();
  hud([]);
  lesson = keep.taught ? DONE : 0;
  if (lesson) announce(); else whisper('Walk with the arrow keys, or swipe. Salt falls behind you.');
}

function resume() {
  let saved;
  try { saved = unpack(keep.run.state); } catch { keep.run = null; title(); return; }
  audio.wake();
  ({ daily, target, newDeeds, bests = [] } = keep.run);
  s = saved;
  shownScore = -1;
  lesson = DONE;
  view.reset();
  closePanel();
  look();
  hud([]);
  if (s.phase === 'charm') offer(); else announce();
}

function announce() {
  const boss = bossFor(s.night);
  whisper(`Night ${roman(s.night)}. ${boss ? `${GHOSTS[boss].name} walks.` : `${s.quota} to lay to rest.`}`, 2400);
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
  const hurt = ev.some((e) => e.type === 'hurt'), circled = ev.some((e) => e.type === 'circle');
  if (lesson === 0 && s.turn >= 4) { lesson = 1; whisper('Ghosts cannot cross salt. Walk a ring around one.'); }
  if (lesson === 1 && hurt) whisper('A red cross marks a step that will cost a candle.');
  if (lesson <= 1 && circled) {
    lesson = DONE;
    keep.taught = true;
    save(keep);
    whisper('Sealed. Catch several in one circle and it pays far more.', 5200);
  }
}

function meet(type) {
  if (keep.seen.includes(type)) return;
  keep.seen.push(type);
  save(keep);
  if (type !== 'shade') whisper(`${GHOSTS[type].name}. ${GHOSTS[type].hint}`, 5200);
}

// ---------------------------------------------------------------- reading the game

const FLAME = '<path d="M7.500 1C12 7 11 13 7.500 13.500 4 13 3 7 7.500 1Z" fill="#f2a541"/>';
const candle = (lit) => `<svg viewBox="0 0 15 36" aria-hidden="true"><rect x="4" y="15" width="7" height="19" fill="${lit ? '#ece5d3' : '#35423f'}"/>${lit ? FLAME : ''}</svg>`;

function hud(ev) {
  const boss = bossFor(s.night);
  $('night').textContent = `Night ${roman(s.night)}`;
  $('quota').textContent = boss ? GHOSTS[boss].name : `${Math.max(0, s.quota)} to lay to rest`;
  $('candles').innerHTML = Array.from({ length: s.hpMax }, (_, i) => candle(i < s.hp)).join('');
  $('candles').setAttribute('aria-label', `${s.hp} of ${s.hpMax} candles`);
  $('vigil').classList.toggle('on', s.vigil > 0);
  $('vigil').firstElementChild.style.setProperty('--left', `${(100 * s.vigil) / vigilMax(s)}%`);
  $('vigil').lastElementChild.textContent = `vigil ×${s.chain}`;
  $('worn').textContent = Object.entries(s.charms).map(([id, n]) => CHARMS[id].name + (n > 1 ? ` ${roman(n)}` : '')).join(', ');
  if (!ev.some((e) => e.type === 'circle')) return;
  $('score').classList.remove('bump');
  void $('score').offsetWidth; // restart the animation
  $('score').classList.add('bump');
}

// ---------------------------------------------------------------- panels

function panel(keys, ...kids) {
  panelKeys = keys;
  $('panel').className = '';
  $('panel').replaceChildren(...kids);
  $('panel').hidden = false;
  whisper('');
}
function closePanel() { $('panel').hidden = true; demo = null; panelKeys = {}; }

const button = (text, onclick, className = '') => el('button', { type: 'button', onclick, className }, text);
const fresh = () => begin((Math.random() * 2 ** 31) | 0);
const playDaily = () => begin(hashSeed('gravesalt ' + today()), today());

function title() {
  const d = keep.daily[today()], go = keep.run ? resume : fresh;
  demo = { s: newRun((Math.random() * 1e9) | 0), wait: 0.6 };
  demo.s.night = 3; // enough going on to show what the game is
  view.reset();
  panel({ Enter: go, Space: go, KeyN: playDaily },
    el('div', {}, el('h1', {}, 'Gravesalt'), el('p', {}, 'Ghosts can’t cross salt. Walk a circle around them.')),
    el('div', {},
    keep.run ? button('Continue', resume, 'go') : button('Begin', fresh, 'go'),
    el('div', { className: 'row' },
      keep.run ? button('New run', fresh) : '',
      button(d ? `Tonight’s yard: ${fmt(d.score)}` : 'Tonight’s yard', playDaily),
      button('Deeds', () => deeds(title)),
      button('Spirits', () => spirits(title))),
    keep.best ? el('p', {}, `Best ${fmt(keep.best)}, night ${roman(keep.bestNight)}`) : ''));
  $('panel').className = 'title';
}

function offer() {
  const list = el('div', { className: 'charms' }), keys = {};
  const take = (id) => {
    if (!takeCharm(s, id)) return;
    view.reset();
    closePanel();
    look();
    hud([]);
    announce();
  };
  s.offer.forEach((id, i) => {
    const have = count(s, id);
    keys[`Digit${i + 1}`] = () => take(id);
    list.append(el('button', { type: 'button', onclick: () => take(id) },
      el('kbd', {}, i + 1),
      el('strong', {}, CHARMS[id].name + (have ? ` ${roman(have + 1)}` : '')),
      el('span', {}, CHARMS[id].text)));
  });
  panel({ ...keys, Escape: paused }, el('h2', {}, 'Dawn'), el('p', {}, `Night ${roman(s.night)} is over. Take one charm.`), list);
}

function record() {
  keep.runs++;
  keep.run = null;
  keep.banished += s.banished;
  keep.taught = true;
  if (s.score > keep.best) { keep.best = s.score; keep.bestNight = s.night; }
  if (daily && s.score > (keep.daily[daily]?.score || 0)) keep.daily = { [daily]: { score: s.score, night: s.night } };
  save(keep);
}

// The biggest circle of each night, in order. Gives nothing about the yard away.
const CIRCLED = '⓪①②③④⑤⑥⑦⑧⑨';
const tale = () => [
  `GRAVESALT${daily ? ' ' + daily : ''}`,
  Array.from({ length: s.night }, (_, i) => CIRCLED[Math.min(bests[i] || 0, 9)]).join('') + (s.phase === 'dead' ? '💀' : '🕯️'),
  `Night ${roman(s.night)}, score ${fmt(s.score)}`,
  'https://traveltamers.github.io/gravesalt/',
].join('\n');

async function share(e) {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(tale()); b.textContent = 'Copied'; } catch { b.textContent = 'Could not copy'; }
}

function over() {
  const beat = s.score > target, taker = `${GHOSTS[s.killer].boss ? '' : 'A '}${GHOSTS[s.killer].boss ? GHOSTS[s.killer].name : s.killer} took you on night ${roman(s.night)}`;
  record();
  const again = () => (daily ? playDaily() : fresh());
  panel({ Enter: again, Space: again, KeyR: again, Escape: title },
    el('h2', {}, beat && target ? 'Your best yet' : 'The candles are out'),
    el('p', { className: 'big' }, fmt(s.score)),
    el('p', {}, beat ? `${taker}.` : `${taker}, ${fmt(target - s.score)} short of your best.`),
    el('p', {}, `${s.banished} laid to rest. Biggest circle: ${s.best}.`),
    ...deedLines(),
    button('Again', again, 'go'),
    el('div', { className: 'row' }, button('Copy result', share), button('Title', title)));
}

// What this run earned, and one thing to reach for in the next.
function deedLines() {
  const next = nextDeed(keep);
  return [
    newDeeds.length ? el('p', { className: 'earned' }, `New in the deck: ${newDeeds.map((id) => CHARMS[id].name).join(', ')}.`) : '',
    next ? el('p', {}, `${DEEDS[next].text} to earn ${CHARMS[next].name}.`) : '',
  ];
}

function paused() {
  const back = s.phase === 'charm' ? offer : closePanel, worn = Object.entries(s.charms);
  panel({ Escape: back, Enter: back }, el('h2', {}, 'Night ' + roman(s.night)),
    worn.length ? el('dl', {}, ...worn.flatMap(([id, n]) => [el('dt', {}, CHARMS[id].name + (n > 1 ? ` ${roman(n)}` : '')), el('dd', {}, CHARMS[id].text)])) : el('p', {}, 'You wear no charms yet.'),
    button('Back to the yard', back, 'go'),
    el('div', { className: 'row' }, button('Spirits', () => spirits(paused)), button('Deeds', () => deeds(paused)), button('Title', title)));
}

function deeds(back) {
  panel({ Escape: back, Enter: back }, el('h2', {}, 'Deeds'),
    el('dl', {}, ...Object.keys(DEEDS).flatMap((id) => {
      const done = keep.deeds.includes(id);
      return [el('dt', { className: done ? 'earned' : '' }, DEEDS[id].text), el('dd', {}, done ? `${CHARMS[id].name}. ${CHARMS[id].text}` : `Earns ${CHARMS[id].name}`)];
    })), button('Back', back, 'go'));
}

function victory() {
  record();
  keep.wins++;
  save(keep);
  const stay = () => { keepVigil(s); offer(); };
  panel({ Enter: stay, Escape: title },
    el('h2', {}, 'The yard is quiet'),
    el('p', { className: 'big' }, fmt(s.score)),
    el('p', {}, `The Hollow King is under the salt. ${s.banished} laid to rest, biggest circle ${s.best}.`),
    button('Keep the vigil', stay, 'go'),
    el('div', { className: 'row' }, button('Copy result', share), button('Title', title)));
}

function spirits(back) {
  const list = el('ul');
  for (const id of Object.keys(GHOSTS).filter((k) => keep.seen.includes(k))) {
    const cv = el('canvas', { width: 96, height: 96 });
    cv.style.width = cv.style.height = '48px';
    drawGhost(cv.getContext('2d'), id, 48, 54, 74, 1, { still: true, awake: true });
    list.append(el('li', {}, cv, el('div', {}, el('strong', {}, GHOSTS[id].name), el('span', {}, GHOSTS[id].hint))));
  }
  panel({ Escape: back, Enter: back }, el('h2', {}, 'Spirits'),
    el('div', { className: 'spirits' }, keep.seen.length ? list : el('p', {}, 'You have not met any yet.')),
    button('Back', back, 'go'));
}

// ---------------------------------------------------------------- wiring

const showMute = () => { audio.setMuted(keep.muted); $('b-mute').textContent = keep.muted ? 'Sound off' : 'Sound on'; };
const mute = () => { keep.muted = !keep.muted; showMute(); save(keep); };
const onTap = (id, fn) => $(id).addEventListener('click', (e) => { e.currentTarget.blur(); fn(); });
onTap('b-mute', mute);
onTap('b-wait', () => act(4, false));
onTap('b-help', () => { if ($('panel').hidden && s.phase === 'play') paused(); });
showMute();

function command(code, e) {
  if (code === 'KeyM') { mute(); return true; }
  if ($('panel').hidden) {
    if (code !== 'Escape' || s.phase !== 'play') return false;
    paused();
    return true;
  }
  const onButton = document.activeElement?.tagName === 'BUTTON' && (code === 'Enter' || code === 'Space');
  if (onButton || e.repeat || !panelKeys[code]) return false;
  panelKeys[code]();
  return true;
}
listen({ canvas: $('yard'), act, command, cellAt: (x, y) => view.cellAt(x, y), keeper: () => s.pc });
addEventListener('resize', () => view.resize());

// Behind the title, a keeper who knows what they are doing.
function playDemo(now, dt) {
  demo.wait -= dt;
  if (demo.wait > 0) return;
  demo.wait = 0.21;
  const d = demo.s;
  if (d.phase === 'charm') takeCharm(d, chooseCharm(d, SKILL.demo, d));
  else if (d.phase !== 'play') demo.s = newRun((Math.random() * 1e9) | 0);
  else view.react(step(d, plan(d, SKILL.demo)?.moves[0] ?? 4), d, now);
}

function frame(ms) {
  const now = ms / 1000, dt = Math.min(0.05, now - lastFrame);
  lastFrame = now;
  if (shownScore !== s.score) {
    shownScore += Math.ceil((s.score - shownScore) / 6);
    $('score').textContent = fmt(shownScore);
  }
  if (demo) playDemo(now, dt);
  view.draw(demo ? demo.s : s, now, dt, $('panel').hidden ? hints : null);
  requestAnimationFrame(frame);
}

await document.fonts.ready;
view.resize();
look();
hud([]);
title();
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
if (location.hash === '#test') window.game = { get s() { return s; }, get hints() { return hints; }, act, begin, view, look, hud, offer };
