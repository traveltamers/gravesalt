// Who keeps the yard. `felt` is their hat where it has to show against the dark. Each shelf of four relics, in the order of relics.js, brings one more keeper.
import { RELICS } from './relics.js';

export const KEEPERS = {
  keeper:     { name: 'The Keeper',     text: 'A steady gun and a deep pouch.', great: 'goes through everything, hedges too', pouch: 10, hp: 3, charms: {}, coat: '#8a5230', felt: '#a57c57', hat: '#2c2018', band: '#c2452f', skin: '#eec9a0' },
  seamstress: { name: 'The Seamstress', text: 'Fires needles: quick, and they go through the dead. A small pouch.', great: 'sends needles out on all four sides, through the hedges', skips: ['pierce'], pouch: 7, hp: 3, charms: {}, coat: '#4f7f78', felt: '#7fb0a6', hat: '#23333a', band: '#e7dcc0', skin: '#e2b48c' },
  gambler:    { name: 'The Gambler',    text: 'One shot in five turns out to be strange salt.', great: 'explodes, flies over hedges and leaps between the dead', pouch: 9, hp: 3, charms: {}, coat: '#7a2f45', felt: '#b0607a', hat: '#1d1a22', band: '#e9b64a', skin: '#c98f63' },
  widow:      { name: 'The Widow',      text: 'Starts with a Corpse Lantern and a Rosary, but has only one life.', great: 'bursts everything close by, so let them come near', pouch: 10, hp: 1, charms: { lantern: 1, rosary: 1 }, coat: '#2d2a3d', felt: '#7f79a3', hat: '#15131d', band: '#7ae8aa', skin: '#f0dccb' },
  pale:       { name: 'The Pale One',   text: 'Two lives. Shots drift over hedges, and from far off the dead take them for one of their own.', great: 'goes right round the yard and comes back', skips: ['bounce'], pouch: 10, hp: 2, charms: {}, coat: '#a9bcc6', felt: '#c6d6de', hat: '#5d7078', band: '#eef6f8', skin: '#e8f0f0' },
};

const shelf = (i) => Object.keys(RELICS).slice(4 * i, 4 * i + 4);
export const shelfOf = (who) => shelf(Object.keys(KEEPERS).indexOf(who) - 1);
export const known = (who) => Object.hasOwn(KEEPERS, who);
export const hired = (who, relics) => known(who) && shelfOf(who).every((id) => relics[id]);
