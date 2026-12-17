// Each deed unlocks a charm. Each is something a player will nearly do by accident.
import { CHARMS } from './charms.js';
import { RELICS } from './relics.js';
import { multOf } from './engine.js';

const any = (ev, type, test = () => true) => ev.some((e) => e.type === type && test(e));

export const DEEDS = {
  toll:    { text: 'Catch a relic', done: ({ ev }) => any(ev, 'relic') },
  pierce:  { text: 'Light a corner candle and catch three hunters before it burns out', done: ({ ev }) => any(ev, 'burst', (e) => e.devoured >= 3) },
  shards:  { text: 'Reach a streak of ×3', so: ({ s }) => `best ×${s.bestMult}`, done: ({ s }) => multOf(s) >= 3 },
  iron:    { text: 'Reach night III', done: ({ s }) => s.night >= 3 },
  lantern: { text: 'Finish night II or later without being caught', done: ({ ev }) => any(ev, 'dawn', (e) => e.unhurt && e.night >= 2) },
  bounce:  { text: 'Own five different relics', so: ({ keep }) => `${Object.keys(keep.relics).length} so far`, done: ({ keep }) => Object.keys(keep.relics).filter((id) => RELICS[id]).length >= 5 },
  rosary:  { text: 'Reach a streak of ×5', so: ({ s }) => `best ×${s.bestMult}`, done: ({ s }) => multOf(s) >= 5 },
  cross:   { text: 'Lay the Sexton to rest', done: ({ ev }) => any(ev, 'bossDown') },
};

export const STARTING = Object.keys(CHARMS).filter((id) => !DEEDS[id]);
export const deckFor = (keep) => [...STARTING, ...keep.deeds.filter((id) => DEEDS[id])];

// Deeds just accomplished, recorded on `keep` and returned so they can be announced.
export function tally(ev, s, keep) {
  const fresh = Object.keys(DEEDS).filter((id) => !keep.deeds.includes(id) && DEEDS[id].done({ ev, s, keep }));
  keep.deeds.push(...fresh);
  return fresh;
}

export const nextDeed = (keep) => Object.keys(DEEDS).find((id) => !keep.deeds.includes(id));
