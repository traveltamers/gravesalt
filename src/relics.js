// Relics wander the maze, one a night. Catch one and it is yours for good. Catch one you already own
// and it wakes: `wakes` names what it does, below.
export const RELICS = {
  button:   { name: 'Bone Button',       from: 1, wakes: 'fill', text: 'From a coat nobody came back for.' },
  thimble:  { name: 'Thimble',           from: 1, wakes: 'swift', text: 'Still warm. You try not to think about it.' },
  penny:    { name: 'Ferryman’s Penny', from: 1, wakes: 'double', text: 'He was one short.' },
  key:      { name: 'Rusted Key',        from: 1, wakes: 'great', text: 'It opens something. Something would like it to.' },
  spoon:    { name: 'Christening Spoon', from: 1, wakes: 'fill', text: 'Tiny teeth marks.' },
  feather:  { name: 'Crow’s Feather', from: 2, wakes: 'swift', text: 'The crow wants it back.' },
  die:      { name: 'Loaded Die',        from: 2, wakes: 'strange', text: 'Always rolls a four. He always bet on six.' },
  pipe:     { name: 'Clay Pipe',         from: 2, wakes: 'hide', text: 'Lit, when you found it.' },
  ring:     { name: 'Widow’s Ring',  from: 3, wakes: 'streak', text: 'Four husbands, one ring.' },
  bottle:   { name: 'Blue Bottle',       from: 3, wakes: 'lamp', text: 'Do not shake it. It is asleep.' },
  bell:     { name: 'Coffin Bell',       from: 4, wakes: 'toll', text: 'For ringing if you wake up in there. Somebody had.' },
  eye:      { name: 'Glass Eye',         from: 4, wakes: 'freeze', text: 'It has been watching the door.' },
  locket:   { name: 'Locket',            from: 5, wakes: 'safe', text: 'The portrait inside is you.' },
  hand:     { name: 'Hand of Glory',     from: 6, wakes: 'freeze', text: 'Points north. Occasionally at people.' },
  mask:     { name: 'Death Mask',        from: 7, wakes: 'hide', text: 'It was smiling when they took the cast, too.' },
  crown:    { name: 'Hollow Crown',      from: 9, wakes: 'double', text: 'Fits everybody.' },
};

export const WAKES = {
  fill:    'Your pouch is full',
  great:   'A great shot is ready',
  strange: 'Ten shots of strange salt',
  streak:  'Your streak leaps up',
  toll:    'Everything on the yard bursts',
  freeze:  'The dead stand still',
  hide:    'The dead lose sight of you',
  safe:    'Nothing can touch you',
  swift:   'You run like the wind until dawn',
  double:  'Every burst pays double until dawn',
  lamp:    'A light circles you until dawn',
};
