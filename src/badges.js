// Badges: marks of things done, kept for good. They win nothing but the having.
// Bronze for things most players do in their first few runs, silver for a good run, gold for a great one.
import { RELICS } from './relics.js';
import { ROOMS } from './below.js';
import { multOf } from './engine.js';
import { MOONS } from './moons.js';

const any = (ev, type, test = () => true) => ev.some((e) => e.type === type && test(e));
const deep = (n) => ({ keep }) => keep.deepest >= n;
const room = (kind, n = 2) => ({ keep }) => (keep.waves[kind] || 0) >= n;

export const BADGES = {
  dawn:    { name: 'First Light',       text: 'See a dawn',                                   tier: 0, done: deep(1) },
  thief:   { name: 'Thief Taker',       text: 'Catch the Gleaner',                            tier: 0, done: ({ ev }) => any(ev, 'gleaned') },
  feast:   { name: 'Feast Day',         text: 'Win a feast',                                  tier: 0, done: ({ ev }) => any(ev, 'feastWon') },
  daw:     { name: 'Jackdaw Catcher',   text: 'Shoot down a jackdaw and win back your charm', tier: 0, done: ({ ev }) => any(ev, 'recovered') },
  gilt:    { name: 'Gold Digger',       text: 'Catch a gilded ghost',                         tier: 0, done: ({ ev }) => any(ev, 'gilt') },
  dare:    { name: 'Daredevil',         text: 'Win a dare',                                   tier: 0, done: ({ ev }) => any(ev, 'dawn', (e) => e.dare) },
  ranks:   { name: 'Rank Breaker',      text: `Reach wave III in ${ROOMS.ranks.name}`,        tier: 1, done: room('ranks') },
  worm:    { name: 'Worm Cutter',       text: `Reach wave III in ${ROOMS.worm.name}`,         tier: 1, done: room('worm') },
  ossuary: { name: 'Bone Breaker',      text: `Reach wave III in ${ROOMS.ossuary.name}`,      tier: 1, done: room('ossuary') },
  lock:    { name: 'Lock Picker',       text: `Reach wave III in ${ROOMS.lock.name}`,         tier: 1, done: room('lock') },
  ferry:   { name: 'Ferryman',          text: `Reach wave III in ${ROOMS.ferry.name}`,        tier: 1, done: room('ferry') },
  streak:  { name: 'Eightfold',         text: 'Reach a streak of ×8',                         tier: 1, done: ({ s }) => Boolean(s) && multOf(s) >= 8 },
  king:    { name: 'Kingslayer',        text: 'Lay the Hollow King to rest',                  tier: 1, done: ({ ev }) => any(ev, 'bossDown', (e) => e.ghost === 'king') },
  clean:   { name: 'Not a Scratch',     text: 'Finish night X or later without being caught', tier: 1, done: ({ ev }) => any(ev, 'dawn', (e) => e.unhurt && e.night >= 10) },
  n15:     { name: 'Fifteen Nights',    text: 'See the dawn after night XV',                  tier: 1, done: deep(15) },
  ranks5:  { name: 'Captain\u2019s Bane',  text: `Sink the Bone Captain in ${ROOMS.ranks.name}`, tier: 2, done: room('ranks', 4) },
  worm5:   { name: 'Worm Lord',         text: `Reach wave V in ${ROOMS.worm.name}`,           tier: 2, done: room('worm', 4) },
  ossuary5: { name: 'Bone Mason',       text: `Break the Skull Wall in ${ROOMS.ossuary.name}`,        tier: 2, done: room('ossuary', 4) },
  lock5:   { name: 'Locksmith',         text: `Reach wave V in ${ROOMS.lock.name}`,           tier: 2, done: room('lock', 4) },
  ferry5:  { name: 'Charon',            text: `Reach wave V in ${ROOMS.ferry.name}`,          tier: 2, done: room('ferry', 4) },
  holes:   { name: 'Down Every Hole',   text: 'Win in every room below',                  tier: 2, done: ({ keep }) => Object.keys(ROOMS).every((k) => keep.waves[k] >= 1) },
  n20:     { name: 'Twenty Nights',     text: 'See the dawn after night XX',                  tier: 2, done: deep(20) },
  n25:     { name: 'Twenty-five Nights', text: 'See the dawn after night XXV',                tier: 2, done: deep(25) },
  banshee: { name: 'Hush',              text: 'Lay the Banshee to rest',                      tier: 2, done: ({ ev }) => any(ev, 'bossDown', (e) => e.ghost === 'banshee') },
  n30:     { name: 'Thirty Nights',     text: 'See the dawn after night XXX',                 tier: 2, done: deep(30) },
  n40:     { name: 'Forty Nights',      text: 'See the dawn after night XL',                  tier: 2, done: deep(40) },
  n50:     { name: 'Fifty Nights',      text: 'See the dawn after night L',                   tier: 2, done: deep(50) },
  moons:   { name: 'Moonwatcher',       text: 'See a dawn under every moon',                  tier: 2, done: ({ keep }) => Object.keys(MOONS).every((m) => keep.moons?.[m]) },
  full:    { name: 'Full Reliquary',    text: 'Own every relic',                              tier: 2, done: ({ keep }) => Object.keys(RELICS).every((id) => keep.relics[id]) },
};

// The badge a player is closest to, with what is left to do, or null. `s` may be null.
export function closest(keep, s) {
  const lacks = (id) => !keep.badges.includes(id);
  for (const k of Object.keys(ROOMS)) if (lacks(k) && keep.waves[k] === 1) return { id: k, text: `One more wave cleared in ${ROOMS[k].name} for ${BADGES[k].name}` };
  for (const k of Object.keys(ROOMS)) if (lacks(`${k}5`) && keep.waves[k] === 3) return { id: `${k}5`, text: `One more wave cleared in ${ROOMS[k].name} for ${BADGES[`${k}5`].name}` };
  for (const [id, n] of [['n15', 15], ['n20', 20], ['n25', 25], ['n30', 30], ['n40', 40], ['n50', 50]]) {
    const left = n - keep.deepest;
    if (lacks(id) && left > 0 && left <= 4) return { id, text: `${left} more night${left > 1 ? 's' : ''} for ${BADGES[id].name}` };
  }
  if (s && lacks('streak') && s.bestMult >= 6) return { id: 'streak', text: `Best streak ×${s.bestMult}. ${BADGES.streak.name} at ×8` };
  return null;
}

// Badges just earned, recorded on `keep` and returned so they can be announced. `s` may be null.
export function award(ev, s, keep) {
  const fresh = Object.keys(BADGES).filter((id) => !keep.badges.includes(id) && BADGES[id].done({ ev, s, keep }));
  keep.badges.push(...fresh);
  return fresh;
}
