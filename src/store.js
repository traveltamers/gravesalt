// Small, forgiving persistence. Private windows may refuse storage, and what comes back may be
// from an older version, so nothing is trusted to have the right shape.
export const KEY = 'gravesalt.2';
const blank = () => ({
  best: 0, bestNight: 0, runs: 0, wins: 0, who: 'keeper', dark: 0, darkest: 0, banished: 0, muted: false, learned: [],
  seen: [], deeds: [], relics: {}, daily: {}, run: null, nightly: null, // nightly is the run in tonight's yard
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
  return keep;
}

export function save(keep) {
  try { localStorage.setItem(KEY, JSON.stringify(keep)); } catch { /* nothing to keep it in */ }
}
