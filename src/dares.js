// At some dawns the dead offer a dare: a nastier night, and something for coming through it uncaught.
export const DARES = {
  snuffed: { name: 'No candles', text: 'No corner candles.' },
  swarm:   { name: 'A swarm',    text: 'Twice the dreads.' },
  fleet:   { name: 'Fleet foot', text: 'Faster hunters.' },
  thin:    { name: 'Thin salt',  text: 'Shots cost three more grains.' },
  blind:   { name: 'Blind fog',  text: 'Fog that only the dead see through.' },
};
export const PRIZES = {
  life:  'a life',
  charm: 'pick twice at dawn',
};
export const daring = (s, id) => s.omen?.id === id || Boolean(s.curses?.includes(id)); // tonight's dare, or an omen kept for good
