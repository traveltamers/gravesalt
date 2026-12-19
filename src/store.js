// Small, forgiving persistence. Private windows may refuse storage, and what comes back may be
// from an older version, so nothing is trusted to have the right shape.
import { MAX_DARK } from './engine.js';

export const KEY = 'gravesalt.2';
const blank = () => ({
  best: 0, bestNight: 0, runs: 0, wins: 0, who: 'keeper', dark: 0, darkest: 0, banished: 0, muted: false, learned: [], laurels: {}, // laurels: for each keeper, one more than the deepest darkness they have won in
  seen: [], deeds: [], relics: {}, rooms: {}, waves: {}, badges: [], unseen: [], deepest: 0, hat: 'topper', moons: {}, // rooms and waves: the best score and most waves cleared in each room below; deepest: the last night survived
  bonds: {}, daily: {}, pace: {}, run: null, nightly: null, grudge: null, // grudge: what ended the last run, and whose hat it has
  // nightly is the run in tonight's yard; pace is your best score at the end of each night
});

export function load() {
  const keep = blank();
  let old;
  try { old = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return keep; }
  for (const [k, v] of Object.entries(keep)) {
    const was = old[k];
    if (k === 'run' || k === 'nightly') keep[k] = was && typeof was === 'object' ? was : null;
    else if (was !== null && typeof was === typeof v && Array.isArray(was) === Array.isArray(v)) keep[k] = was;
  }
  if (old.taught === true) keep.learned = ['load', 'burst', 'soul', 'candle']; // saves from before lessons were kept one by one
  keep.deepest = Math.max(keep.deepest, keep.bestNight - 1); // saves from before it was kept
  if (keep.wins > 0) keep.darkest = Math.max(1, keep.darkest); // wins from before there was a darkness
  keep.darkest = Math.min(MAX_DARK, Math.max(0, Math.floor(keep.darkest)));
  keep.dark = Math.min(keep.darkest, Math.max(0, Math.floor(keep.dark)));
  return keep;
}

export function save(keep) {
  try { localStorage.setItem(KEY, JSON.stringify(keep)); } catch { /* nothing to keep it in */ }
}
