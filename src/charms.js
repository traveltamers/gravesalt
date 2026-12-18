// One charm between nights, three on offer. Engine code asks `count(s, id)`.
export const CHARMS = {
  rear:    { name: 'Two Barrels',     max: 1, text: 'Every shot also fires behind you.' },
  cross:   { name: 'Crossed Bones',   max: 1, text: 'Every shot also fires to both sides.' },
  pierce:  { name: 'Silver Shot',     max: 1, text: 'Shots pass through what they hit.' },
  bounce:  { name: 'Grave Robber’s Angle', max: 1, text: 'Shots turn corners instead of hitting hedges.' },
  quick:   { name: 'Quick Hands',     max: 2, text: 'You fire half again as fast.' },
  pouch:   { name: 'Deep Pouch',      max: 2, text: 'Carry six more shots. Great shots need less spare salt.' },
  coarse:  { name: 'Coarse Salt',     max: 1, text: 'Three grains make a shot instead of five.' },
  shards:  { name: 'Bone Shards',     max: 1, text: 'Hunters and bigger dreads burst into shots in four directions.' },
  boots:   { name: 'Good Boots',      max: 2, text: 'You run faster.' },
  magnet:  { name: 'Lodestone',       max: 2, text: 'Souls and salt come to you from further off.' },
  wax:     { name: 'Beeswax',         max: 3, text: 'One more life.' },
  wick:    { name: 'Long Wick',       max: 2, text: 'Corner candles burn three seconds longer.' },
  iron:    { name: 'Cold Iron',       max: 1, text: 'Hunters slow down whenever you fire.' },
  lantern: { name: 'Corpse Lantern',  max: 2, text: 'A light circles you and burns what it touches.' },
  rosary:  { name: 'Rosary',          max: 2, text: 'Your streak, which multiplies every score, fades more slowly.' },
  brine:   { name: 'Witch’s Brine',   max: 2, text: 'Strange salt loads three more shots.' },
  toll:    { name: 'Passing Bell',    max: 1, text: 'Taking a relic bursts everything on the yard.' },
};

export const count = (s, id) => s.charms[id] || 0;

// Some pairs bind when one keeper wears both, and do something neither does alone.
export const BONDS = {
  trail:      { name: 'Salt Trail',            of: ['boots', 'coarse'],   text: 'The ground burns behind you, and hunters who follow burn with it.' },
  horseshoe:  { name: 'Horseshoe',             of: ['magnet', 'iron'],    text: 'Your shots turn towards the dead.' },
  home:       { name: 'The Long Way Home',     of: ['pierce', 'bounce'],  text: 'Your shots take corner after corner, twice as far.' },
  meal:       { name: 'Bone Meal',             of: ['shards', 'brine'],   text: 'Bone shards explode, a little.' },
  procession: { name: 'Procession',            of: ['lantern', 'wick'],   text: 'Another light joins the circle, further out.' },
  angelus:    { name: 'Angelus',               of: ['rosary', 'toll'],    text: 'Once a night, the twenty-fifth of the dead in one streak rings the bell, and the yard bursts.' },
  hands:      { name: 'Both Hands',            of: ['quick', 'pouch'],    text: 'Every great shot leaves ten strange ones in the gun.' },
  window:     { name: 'Candle in the Window',  of: ['wax', 'wick'],       text: 'Once a night, when you are caught, a corner candle goes out instead of you.' },
};
export const bound = (s, id) => BONDS[id].of.every((c) => count(s, c));
export const bondsOf = (s) => Object.keys(BONDS).filter((id) => bound(s, id));
// What taking this charm would bind.
export const wouldBind = (s, charm) => Object.keys(BONDS).filter((id) => BONDS[id].of.includes(charm) && !bound(s, id) && BONDS[id].of.every((c) => c === charm || count(s, c)));
