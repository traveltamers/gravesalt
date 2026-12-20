// Some nights have a moon over them, which changes the yard for that night only. Settled by the seed,
// so tonight's yard has the same moons for everyone. `dark` tints the shadows, `pay` multiplies points.
export const MOONS = {
  blood:   { name: 'Blood Moon',   text: 'The dead run faster. Everything pays double.', short: 'Faster dead', pay: 2, dark: '44,6,10', color: '#e0574a' },
  harvest: { name: 'Harvest Moon', text: 'Shots cost two grains fewer.', short: 'Cheaper shots', pay: 1, dark: '34,24,6', color: '#e9b64a' },
  ghost:   { name: 'Ghost Moon',   text: 'More dreads drift in. Everything pays half again.', short: 'More dreads', pay: 1.5, dark: '8,32,26', color: '#7fe0b8' },
  black:   { name: 'Black Moon',   text: 'Your lantern barely reaches. Corner candles burn longer.', short: 'Short lantern', pay: 1.25, dark: '2,3,6', color: '#8f9bb0' },
  red:     { name: 'Red Moon',     text: 'Every one of the dead wears a charm. Everything pays triple.', short: 'Charmed dead', pay: 3, dark: '58,4,4', color: '#ff3b2f', from: 21 },
  eclipse: { name: 'Eclipse',      text: 'No corner candles. Everything pays two and a half times.', short: 'No candles', pay: 2.5, dark: '0,0,0', color: '#f5d27a', from: 21 },
};
// What a moon does and pays, in a few words: "Charmed dead · ×3".
export const moonLine = (id) => { const m = MOONS[id]; return m.pay > 1 ? `${m.short} · ×${m.pay}` : m.short; };
// The moon itself, for the night banner and the corner card. An eclipse is a black disc in a ring of fire.
export function drawMoon(g, id, x, y, r) {
  const m = MOONS[id];
  g.save();
  g.shadowColor = m.color;
  g.shadowBlur = r * 0.9;
  if (id === 'eclipse') {
    g.fillStyle = m.color; g.beginPath(); g.arc(x, y, r * 1.06, 0, 7); g.fill();
    g.shadowBlur = 0; g.fillStyle = '#050505'; g.beginPath(); g.arc(x, y, r * 0.96, 0, 7); g.fill();
  } else {
    const fill = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    fill.addColorStop(0, '#fff6e6'); fill.addColorStop(0.35, m.color); fill.addColorStop(1, id === 'black' ? '#1b2230' : '#2a0d0a');
    g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.shadowBlur = 0; g.fillStyle = 'rgba(0,0,0,0.22)'; // a few craters
    for (const [a, b, c] of [[-0.3, 0.2, 0.18], [0.35, -0.15, 0.13], [0.1, 0.45, 0.1]]) { g.beginPath(); g.arc(x + a * r, y + b * r, c * r, 0, 7); g.fill(); }
  }
  g.restore();
}
// More moons the deeper the run goes, so the third ten nights are not the second over again.
export const moonOdds = (night) => (night > 20 ? 0.85 : night > 10 ? 0.6 : 0.45);
export const moonsFor = (night) => Object.keys(MOONS).filter((id) => night >= (MOONS[id].from || 2));
export const payOf = (s) => MOONS[s.moon]?.pay || 1;
