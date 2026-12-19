// Some nights have a moon over them, which changes the yard for that night only. Settled by the seed,
// so tonight's yard has the same moons for everyone. `dark` tints the shadows, `pay` multiplies points.
export const MOONS = {
  blood:   { name: 'Blood Moon',   text: 'The dead run faster. Everything pays double.', pay: 2, dark: '44,6,10' },
  harvest: { name: 'Harvest Moon', text: 'Shots cost two grains fewer.', pay: 1, dark: '34,24,6' },
  ghost:   { name: 'Ghost Moon',   text: 'More dreads drift in. Everything pays half again.', pay: 1.5, dark: '8,32,26' },
  black:   { name: 'Black Moon',   text: 'Your lantern barely reaches. Corner candles burn longer.', pay: 1.25, dark: '2,3,6' },
  red:     { name: 'Red Moon',     text: 'Every one of the dead wears a charm. Everything pays triple.', pay: 3, dark: '58,4,4', from: 21 },
  eclipse: { name: 'Eclipse',      text: 'No corner candles. Everything pays two and a half times.', pay: 2.5, dark: '0,0,0', from: 21 },
};
// More moons the deeper the run goes, so the third ten nights are not the second over again.
export const moonOdds = (night) => (night > 20 ? 0.85 : night > 10 ? 0.6 : 0.45);
export const moonsFor = (night) => Object.keys(MOONS).filter((id) => night >= (MOONS[id].from || 2));
export const payOf = (s) => MOONS[s.moon]?.pay || 1;
