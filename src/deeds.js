// Deeds put new charms into the deck. Each is something a player will nearly do by accident.
import { CHARMS } from './charms.js';

export const DEEDS = {
  brine:  { text: 'Seal three ghosts in one circle', done: ({ ev }) => ev.some((e) => e.type === 'circle' && e.n >= 3) },
  seal:   { text: 'Seal a corpse candle with a ghost', done: ({ ev }) => ev.some((e) => e.type === 'circle' && e.lure) },
  lone:   { text: 'Reach a vigil of ×5', done: ({ s }) => s.chain >= 5 },
  still:  { text: 'Finish night II or later without losing a candle', done: ({ ev, s }) => ev.some((e) => e.type === 'dawn') && s.night >= 2 && !s.hurtTonight },
  tallow: { text: 'Reach night IV', done: ({ s }) => s.night >= 4 },
  fence:  { text: 'Lay the Sexton to rest', done: ({ ev }) => ev.some((e) => e.type === 'dawn' && e.night === 5) },
  echo:   { text: 'Seal five ghosts in one circle', done: ({ ev }) => ev.some((e) => e.type === 'circle' && e.n >= 5) },
  wound:  { text: 'Lay a hundred ghosts to rest, over any number of runs', done: ({ s, keep }) => keep.banished + s.banished >= 100 },
};

export const STARTING = Object.keys(CHARMS).filter((id) => !DEEDS[id]);
export const deckFor = (keep) => [...STARTING, ...keep.deeds];

// Deeds just accomplished, recorded on `keep` and returned so they can be announced.
export function tally(ev, s, keep) {
  const fresh = Object.keys(DEEDS).filter((id) => !keep.deeds.includes(id) && DEEDS[id].done({ ev, s, keep }));
  keep.deeds.push(...fresh);
  return fresh;
}

export const nextDeed = (keep) => Object.keys(DEEDS).find((id) => !keep.deeds.includes(id));
