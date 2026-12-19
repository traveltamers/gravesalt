// Some nights have a moon over them, which changes the yard for that night only. Settled by the seed,
// so tonight's yard has the same moons for everyone. `dark` tints the shadows, `pay` multiplies points.
export const MOONS = {
  blood:   { name: 'Blood Moon',   text: 'The dead run faster. Everything pays double.', pay: 2, dark: '44,6,10' },
  harvest: { name: 'Harvest Moon', text: 'Shots cost two grains fewer.', pay: 1, dark: '34,24,6' },
  ghost:   { name: 'Ghost Moon',   text: 'More dreads drift in. Everything pays half again.', pay: 1.5, dark: '8,32,26' },
  black:   { name: 'Black Moon',   text: 'Your lantern barely reaches. Corner candles burn longer.', pay: 1.25, dark: '2,3,6' },
};
export const MOON_ODDS = 0.45;
export const payOf = (s) => MOONS[s.moon]?.pay || 1;
