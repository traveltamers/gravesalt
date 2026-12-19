// Badges: marks of things done, kept for good. They win nothing but the having.
// Bronze for things most players do in their first few runs, silver for a good run, gold for a great one.
import { RELICS } from './relics.js';
import { ROOMS } from './below.js';
import { multOf } from './engine.js';

const any = (ev, type, test = () => true) => ev.some((e) => e.type === type && test(e));
const deep = (n) => ({ keep }) => keep.deepest >= n;
const room = (kind) => ({ keep }) => (keep.waves[kind] || 0) >= 2;

export const BADGES = {
  dawn:    { name: 'First Light',       text: 'See a dawn',                                   tier: 0, done: deep(1) },
  thief:   { name: 'Thief Taker',       text: 'Catch the Gleaner',                            tier: 0, done: ({ ev }) => any(ev, 'gleaned') },
  feast:   { name: 'Feast Day',         text: 'Win a feast',                                  tier: 0, done: ({ ev }) => any(ev, 'feastWon') },
  dare:    { name: 'Daredevil',         text: 'Win a dare',                                   tier: 0, done: ({ ev }) => any(ev, 'dawn', (e) => e.dare) },
  ranks:   { name: 'Rank Breaker',      text: `Reach wave III in ${ROOMS.ranks.name}`,        tier: 1, done: room('ranks') },
  worm:    { name: 'Worm Cutter',       text: `Reach wave III in ${ROOMS.worm.name}`,         tier: 1, done: room('worm') },
  ossuary: { name: 'Bone Breaker',      text: `Reach wave III in ${ROOMS.ossuary.name}`,      tier: 1, done: room('ossuary') },
  lock:    { name: 'Lock Picker',       text: `Reach wave III in ${ROOMS.lock.name}`,         tier: 1, done: room('lock') },
  streak:  { name: 'Eightfold',         text: 'Reach a streak of ×8',                         tier: 1, done: ({ s }) => Boolean(s) && multOf(s) >= 8 },
  king:    { name: 'Kingslayer',        text: 'Lay the Hollow King to rest',                  tier: 1, done: ({ ev }) => any(ev, 'bossDown', (e) => e.ghost === 'king') },
  clean:   { name: 'Not a Scratch',     text: 'Finish night X or later without being caught', tier: 1, done: ({ ev }) => any(ev, 'dawn', (e) => e.unhurt && e.night >= 10) },
  n15:     { name: 'Fifteen Nights',    text: 'See the dawn after night XV',                  tier: 1, done: deep(15) },
  holes:   { name: 'Down Every Hole',   text: 'Win in all four rooms below',                  tier: 2, done: ({ keep }) => Object.keys(ROOMS).every((k) => keep.waves[k] >= 1) },
  n20:     { name: 'Twenty Nights',     text: 'See the dawn after night XX',                  tier: 2, done: deep(20) },
  n25:     { name: 'Twenty-five Nights', text: 'See the dawn after night XXV',                tier: 2, done: deep(25) },
  n30:     { name: 'Thirty Nights',     text: 'See the dawn after night XXX',                 tier: 2, done: deep(30) },
  full:    { name: 'Full Reliquary',    text: 'Own every relic',                              tier: 2, done: ({ keep }) => Object.keys(RELICS).every((id) => keep.relics[id]) },
};

// Badges just earned, recorded on `keep` and returned so they can be announced. `s` may be null.
export function award(ev, s, keep) {
  const fresh = Object.keys(BADGES).filter((id) => !keep.badges.includes(id) && BADGES[id].done({ ev, s, keep }));
  keep.badges.push(...fresh);
  return fresh;
}
