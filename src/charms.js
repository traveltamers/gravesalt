// Charms are taken one per night, three on offer. Engine code asks `count(s, id)`.
export const CHARMS = {
  pouch:   { name: 'Deep Pouch',       max: 4, text: 'Your salt line is 4 longer.' },
  wax:     { name: 'Beeswax',          max: 3, text: 'One more candle, and relight one now.' },
  iron:    { name: 'Cold Iron',        max: 2, text: 'Closing a circle freezes every other ghost for 2 turns.' },
  rock:    { name: 'Rock Salt',        max: 1, text: 'Ghosts that bump your line are stunned for 3 turns.' },
  brine:   { name: 'Brine',            max: 1, text: 'Circles burst: ghosts touching the ring are banished too.' },
  rosary:  { name: 'Rosary',           max: 2, text: 'Your vigil lasts 6 turns longer between circles.' },
  fence:   { name: 'Blessed Fence',    max: 1, text: 'The fence counts as part of a circle.' },
  veil:    { name: 'Widow\'s Veil',    max: 2, text: 'The first ghost to touch you each night is spent for nothing.' },
  echo:    { name: 'Unbroken Line',    max: 1, text: 'Closing a circle no longer uses up your salt.' },
  tithe:   { name: 'Ferryman\'s Cut',  max: 2, text: 'Circles of 3 or more pay half again.' },
  lone:    { name: 'Last Rites',       max: 1, text: 'A circle holding exactly one ghost pays triple.' },
  tallow:  { name: 'Corpse Tallow',    max: 1, text: 'Circles of 3 relight a candle, instead of 4.' },
  bell:    { name: 'Passing Bell',     max: 1, text: 'Every 4th circle stuns the whole yard for 4 turns.' },
  wound:   { name: 'Salted Wounds',    max: 1, text: 'When a ghost touches you, salt bursts onto every tile around you.' },
  seal:    { name: 'Grave Wax',        max: 1, text: 'Salt on a stirring grave banishes what is under it.' },
  still:   { name: 'Held Breath',      max: 1, text: 'Waiting does not cost salt.' },
};

export const count = (s, id) => s.charms[id] || 0;
