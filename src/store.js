// Small, forgiving persistence. Private windows may refuse storage; the game plays on.
const KEY = 'gravesalt.1';
const BLANK = { best: 0, bestNight: 0, runs: 0, wins: 0, banished: 0, seen: [], muted: false, daily: {}, taught: false, deeds: [], run: null };

export function load() {
  try {
    return { ...structuredClone(BLANK), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return structuredClone(BLANK);
  }
}

export function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* nothing to keep it in */ }
}
