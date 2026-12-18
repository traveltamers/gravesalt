// At some dawns the dead offer a dare: a nastier night, and something for coming through it uncaught.
export const DARES = {
  snuffed: { name: 'No candles', text: 'Nothing burns in the corners tonight.' },
  swarm:   { name: 'A swarm',    text: 'Twice as many dreads blow in.' },
  fleet:   { name: 'Fleet foot', text: 'The hunters run faster.' },
  thin:    { name: 'Thin salt',  text: 'It takes three more grains to make a shot.' },
  blind:   { name: 'Blind fog',  text: 'Fog, and the dead can see through it.' },
};
export const PRIZES = {
  life:  'a life',
  charm: 'two choices at dawn instead of one',
};
export const daring = (s, id) => s.omen?.id === id || Boolean(s.curses?.includes(id)); // tonight's dare, or an omen kept for good
