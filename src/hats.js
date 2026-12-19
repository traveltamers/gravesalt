// Hats: worn for the look of it, on the keeper and as the lives at the top. Each but the first
// comes with a badge, so a badge is something to wear as well as to have.
export const HATS = {
  topper:  { name: 'Topper',          from: null },
  pilgrim: { name: 'Pilgrim Hat',     from: 'dawn' },
  tricorn: { name: 'Tricorn',         from: 'dare' },
  feather: { name: 'Jackdaw Feather', from: 'daw' },
  boater:  { name: 'Boater',          from: 'ferry' },
  cowl:    { name: 'Cowl',            from: 'n15' },
  mitre:   { name: 'Mitre',           from: 'king' },
  crown:   { name: 'Iron Crown',      from: 'n30' },
  bicorne: { name: 'Bicorne',         from: 'n20' },
  wreath:  { name: 'Yew Wreath',      from: 'n25' },
  veil:    { name: 'Mourning Veil',   from: 'banshee' },
  halo:    { name: 'Halo',            from: 'n50' },
};

export const hatFor = (badge) => Object.keys(HATS).find((h) => HATS[h].from === badge) || null;
export const owned = (keep) => Object.keys(HATS).filter((h) => !HATS[h].from || keep.badges.includes(HATS[h].from));

// The hat being worn. Set from the save; every drawing of the keeper reads it.
export const look = { hat: 'topper' };

const STRAW = '#d8c08a', IRON = '#6b6f78', LINEN = '#e8e0cc', INK = '#0c0b10';

// A hat with the middle of its brim at the origin, about half a unit wide.
export function hatShape(g, style, felt, band) {
  const fill = (c) => { g.fillStyle = c; g.fill(); };
  const poly = (c, ...pts) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); fill(c); };
  const brim = (c, rx, ry) => { g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 6.2832); fill(c); };
  const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  switch (style) {
    case 'pilgrim':
      brim(felt, 0.33, 0.065);
      poly(felt, [-0.12, 0], [-0.1, -0.2], [0.1, -0.2], [0.12, 0]);
      rect(band, -0.115, -0.075, 0.23, 0.05);
      rect('#e9c46a', -0.035, -0.085, 0.07, 0.07); rect(felt, -0.015, -0.065, 0.03, 0.03); // the buckle
      break;
    case 'tricorn':
      poly(felt, [-0.31, -0.03], [-0.12, -0.17], [0, -0.21], [0.12, -0.17], [0.31, -0.03], [0, 0.05]);
      g.beginPath(); g.moveTo(-0.31, -0.03); g.lineTo(0, 0.05); g.lineTo(0.31, -0.03);
      g.strokeStyle = band; g.lineWidth = 0.03; g.stroke();
      brim(band, 0.04, 0.04);
      break;
    case 'boater':
      brim(STRAW, 0.31, 0.055);
      rect(STRAW, -0.15, -0.11, 0.3, 0.11);
      rect(band, -0.15, -0.055, 0.3, 0.04);
      break;
    case 'cowl': // a hood drawn up round the face
      g.beginPath(); g.arc(0, 0.08, 0.16, Math.PI * 0.85, Math.PI * 2.15);
      g.strokeStyle = felt; g.lineWidth = 0.08; g.stroke();
      poly(felt, [-0.08, -0.06], [0.02, -0.22], [0.08, -0.06]);
      break;
    case 'mitre':
      poly(LINEN, [-0.12, 0], [-0.12, -0.17], [0, -0.32], [0.12, -0.17], [0.12, 0]);
      rect(band, -0.022, -0.28, 0.044, 0.28);
      rect(band, -0.12, -0.04, 0.24, 0.04);
      break;
    case 'crown':
      rect(IRON, -0.14, -0.08, 0.28, 0.08);
      for (const x of [-0.14, -0.03, 0.08]) poly(IRON, [x, -0.07], [x + 0.03, -0.2], [x + 0.06, -0.07]);
      brim(band, 0.035, 0.03); g.translate(0, -0.04); brim(band, 0.03, 0.025); g.translate(0, 0.04);
      break;
    case 'bicorne':
      g.beginPath(); g.moveTo(-0.34, 0.01); g.quadraticCurveTo(0, -0.34, 0.34, 0.01); g.closePath(); fill(felt);
      brim(band, 0.045, 0.045); g.translate(0, -0.09); brim(band, 0.045, 0.045); g.translate(0, 0.09);
      break;
    case 'wreath':
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; g.beginPath(); g.ellipse(Math.cos(a) * 0.15, -0.04 + Math.sin(a) * 0.05, 0.05, 0.022, a + 1.2, 0, 6.2832); fill(i % 2 ? '#4f7a3c' : '#6f9f55'); }
      break;
    case 'veil':
      poly('rgba(40,34,58,0.6)', [-0.12, -0.02], [0.12, -0.02], [0.2, 0.24], [-0.2, 0.24]);
      g.beginPath(); g.moveTo(-0.2, 0.24); g.lineTo(0.2, 0.24); g.strokeStyle = band; g.lineWidth = 0.025; g.stroke();
      rect(felt, -0.11, -0.11, 0.22, 0.11);
      rect(band, -0.11, -0.04, 0.22, 0.035);
      break;
    case 'halo':
      g.beginPath(); g.ellipse(0, -0.12, 0.17, 0.05, 0, 0, 6.2832); g.strokeStyle = '#f6e7a2'; g.lineWidth = 0.04; g.stroke();
      g.beginPath(); g.ellipse(0, -0.12, 0.2, 0.07, 0, 0, 6.2832); g.strokeStyle = 'rgba(246,231,162,0.3)'; g.lineWidth = 0.05; g.stroke();
      break;
    case 'feather':
      g.beginPath(); g.moveTo(0.08, -0.06); g.quadraticCurveTo(0.26, -0.14, 0.24, -0.36);
      g.strokeStyle = INK; g.lineWidth = 0.06; g.lineCap = 'round'; g.stroke();
      g.beginPath(); g.moveTo(0.23, -0.3); g.lineTo(0.245, -0.36); g.strokeStyle = '#56535e'; g.lineWidth = 0.05; g.stroke();
      // and the topper under it
    default:
      brim(felt, 0.25, 0.055);
      rect(felt, -0.13, -0.19, 0.26, 0.2);
      rect(band, -0.13, -0.06, 0.26, 0.05);
  }
}

// The same hats as small pictures for the lives at the top: 30 by 24, brim at the bottom.
export function hatSvg(style, felt, band) {
  const body = {
    pilgrim: `<path d="M8 18l1-12h12l1 12z" fill="${felt}"/><path d="M8 13h14v3H8z" fill="${band}"/><path d="M13 12.5h4v4h-4z" fill="#e9c46a"/><ellipse cx="15" cy="18.5" rx="15" ry="3.5" fill="${felt}"/>`,
    tricorn: `<path d="M0 16L8 8l7-2 7 2 8 8-15 5z" fill="${felt}"/><path d="M0 16l15 5 15-5" stroke="${band}" stroke-width="1.5" fill="none"/>`,
    boater: `<path d="M7 18v-7h16v7z" fill="${STRAW}"/><path d="M7 14h16v3H7z" fill="${band}"/><ellipse cx="15" cy="18.5" rx="14" ry="3" fill="${STRAW}"/>`,
    cowl: `<path d="M5 22Q4 8 15 4q11 4 10 18h-4q1-10-6-12-7 2-6 12z" fill="${felt}"/>`,
    mitre: `<path d="M9 20V9l6-7 6 7v11z" fill="${LINEN}"/><path d="M14 3h2v17h-2z" fill="${band}"/><path d="M9 18h12v2H9z" fill="${band}"/>`,
    bicorne: `<path d="M1 19Q15 1 29 19z" fill="${felt}"/><circle cx="15" cy="12" r="2.2" fill="${band}"/>`,
    wreath: `<ellipse cx="15" cy="15" rx="11" ry="4" fill="none" stroke="#5f8f4a" stroke-width="3.5" stroke-dasharray="3 1.5"/>`,
    veil: `<path d="M8 13h14l5 11H3z" fill="#4a4066" fill-opacity=".7"/><path d="M3 23.5h24" stroke="${band}" stroke-width="1"/><path d="M9 14V7h12v7z" fill="${felt}"/><path d="M9 11h12v2H9z" fill="${band}"/>`,
    halo: `<ellipse cx="15" cy="12" rx="11" ry="3.5" fill="none" stroke="#f6e7a2" stroke-width="2.5"/>`,
    crown: `<path d="M7 20v-5l1-7 3 7 4-8 4 8 3-7 1 7v5z" fill="${IRON}"/><circle cx="15" cy="17" r="1.6" fill="${band}"/>`,
  }[style] || `<path d="M8 18V5q7-4 14 0v13z" fill="${felt}"/><path d="M8 12h14v4H8z" fill="${band}"/><ellipse cx="15" cy="18.5" rx="14" ry="3.5" fill="${felt}"/>${style === 'feather' ? `<path d="M20 12q6-3 5-11" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>` : ''}`;
  return `<svg viewBox="0 0 30 24" aria-hidden="true">${body}</svg>`;
}
