// All sound is synthesised. The music is a pulse that quickens as the yard empties.
const SCALE = [0, 3, 5, 7, 10];
const note = (i) => 196 * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12);

let ctx = null, out = null, noise = null, muted = false;

export function wake() {
  if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { ctx = new AC(); } catch { return; } // no sound is no reason to stop the game
  const limiter = ctx.createDynamicsCompressor();
  out = ctx.createGain();
  out.gain.value = muted ? 0 : 0.7;
  out.connect(limiter).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  drone();
  setInterval(music, 40);
}

document.addEventListener('visibilitychange', () => {
  if (ctx) document.hidden ? ctx.suspend() : ctx.resume();
});

export function setMuted(m) {
  muted = m;
  if (out) out.gain.setTargetAtTime(m ? 0 : 0.7, ctx.currentTime, 0.02);
}

function tone(freq, { at = 0, len = 0.3, vol = 0.15, type = 'sine', to = freq } = {}) {
  const t = Math.max(ctx.currentTime, at > 100 ? at : ctx.currentTime + at), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}

function hiss({ at = 0, len = 0.08, vol = 0.1, freq = 4000, q = 1, to = freq } = {}) {
  const t = ctx.currentTime + at, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise;
  f.type = 'bandpass';
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(to, t + len);
  f.Q.value = q;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.05, len + 0.02);
}

const bell = (f, at = 0, vol = 0.13, len = 1.3) => {
  tone(f, { at, len, vol });
  tone(f * 2.76, { at, len: len * 0.5, vol: vol * 0.35 });
  tone(f * 5.4, { at, len: len * 0.2, vol: vol * 0.15 });
};

// ---------------------------------------------------------------- music

function drone() {
  for (const [f, v] of [[49, 0.04], [49.4, 0.04], [73.5, 0.022], [98.3, 0.01]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.value = v;
    lfo.frequency.value = 0.04 + Math.random() * 0.07;
    depth.gain.value = v * 0.6;
    lfo.connect(depth).connect(g.gain);
    o.connect(g).connect(out);
    o.start();
    lfo.start();
  }
}

// mood: playing, rush (0 at a full yard, 1 at the last grain), fear, boss, last (one candle), mult
let mood = { playing: false }, step = 0, nextStep = 0;
export const setMood = (m) => { mood = m; };
const BASS = [0, 0, 3, 0, 5, 0, 3, 2], TUNE = [5, 8, 7, 9, 8, 10, 7, 6, 5, 7, 8, 12, 10, 8, 7, 4];

function music() {
  if (muted || !mood.playing || ctx.state !== 'running') { nextStep = 0; return; }
  if (nextStep < ctx.currentTime) nextStep = ctx.currentTime + 0.03;
  while (nextStep < ctx.currentTime + 0.1) {
    beat(step++, nextStep - ctx.currentTime);
    nextStep += mood.fear ? 0.105 : mood.boss ? 0.15 : 0.215 - 0.085 * mood.rush;
  }
}

function beat(i, at) {
  if (mood.fear) { // the yard is yours for a moment
    tone(note([5, 7, 9, 10, 12, 10, 9, 7][i % 8]), { at, len: 0.09, vol: 0.04, type: 'triangle' });
    if (i % 4 === 0) tone(98, { at, len: 0.14, vol: 0.12, type: 'triangle', to: 70 });
    return;
  }
  if (mood.hush) { if (i % 8 === 0) { tone(58, { at, len: 0.2, vol: 0.26, to: 38 }); tone(50, { at: at + 0.2, len: 0.22, vol: 0.18, to: 34 }); } return; } // one grain left: nothing but a heartbeat
  if (i % 2 === 0) tone(note(BASS[(i / 2) % 8]) / (mood.boss ? 4 : 2), { at, len: 0.17, vol: 0.11, type: 'triangle' });
  if (i % 4 === 0) tone(72, { at, len: 0.1, vol: 0.16, to: 38 });
  if (i % 4 === 2) hiss({ at, len: 0.04, vol: 0.022, freq: 6500 });
  if (mood.mult >= 2 && i % 2) tone(note(TUNE[i % 16]), { at, len: 0.12, vol: Math.min(0.045, 0.012 * mood.mult), type: 'triangle' });
  if (mood.last && i % 8 === 0) { tone(58, { at, len: 0.16, vol: 0.2, to: 40 }); tone(52, { at: at + 0.18, len: 0.2, vol: 0.14, to: 36 }); }
}

// ---------------------------------------------------------------- effects

// Ways a grain of salt can sound, to choose between by ear (tools/listen.html plays them all).
const wobble = () => 0.94 + Math.random() * 0.12;
export const GRAINS = {
  brush: { name: 'Brush', text: 'one dry stroke, forward and back', play: (e) => {
    const f = (e.n % 2 ? 2900 : 3700) * wobble();
    hiss({ len: 0.026, vol: 0.3, freq: f, q: 0.9, to: f * 1.5 });
    hiss({ at: 0.016, len: 0.014, vol: 0.13, freq: 6800, q: 0.8 });
  } },
  crunch: { name: 'Crunch', text: 'a crystal cracking underfoot', play: () => {
    let at = 0;
    for (let i = 0; i < 3; i++) { hiss({ at, len: 0.007, vol: 0.6 - i * 0.14, freq: 3200 * wobble() + i * 600, q: 2.5 }); at += 0.005 + Math.random() * 0.006; }
  } },
  tick: { name: 'Tick', text: 'a grain landing on a wooden board', play: (e) => {
    hiss({ len: 0.006, vol: 0.55, freq: 5200, q: 0.8 });
    tone((e.n % 2 ? 2300 : 2600) * wobble(), { len: 0.02, vol: 0.035, type: 'triangle' });
  } },
  tok: { name: 'Tok', text: 'a hollow knock, low and woody', play: (e) => {
    tone((e.n % 2 ? 620 : 700) * wobble(), { len: 0.04, vol: 0.09, type: 'triangle', to: 480 });
    hiss({ len: 0.012, vol: 0.12, freq: 1500, q: 6 });
  } },
  pip: { name: 'Pip', text: 'a tiny note, the same each time', play: () => {
    tone(880, { len: 0.045, vol: 0.095, to: 784 });
  } },
  pips: { name: 'Pips', text: 'a tiny note, two pitches taking turns', play: (e) => {
    tone(e.n % 2 ? 1568 : 1760, { len: 0.035, vol: 0.075, to: e.n % 2 ? 1400 : 1568 });
  } },
  drop: { name: 'Drop', text: 'a water drop, rising', play: () => {
    tone(900 * wobble(), { len: 0.03, vol: 0.075, to: 1800 });
  } },
  sand: { name: 'Sand', text: 'a soft dull shush, low and short', play: (e) => {
    hiss({ len: 0.03, vol: 0.3, freq: (e.n % 2 ? 1100 : 1300) * wobble(), q: 0.6, to: 800 });
  } },
};
let grainVoice = 'pip';
export const setGrain = (id) => { if (GRAINS[id]) grainVoice = id; };

const VOICE = {
  grain: (e) => GRAINS[grainVoice].play(e),
  load: () => { hiss({ len: 0.03, vol: 0.13, freq: 2200, q: 5 }); tone(880, { len: 0.05, vol: 0.035, type: 'square' }); },
  great: () => [3, 8, 10].forEach((n, i) => bell(note(n), i * 0.05, 0.09, 1)),
  shot: (e) => {
    if (e.kind === 'great') { hiss({ len: 0.6, vol: 0.6, freq: 1100, q: 0.4, to: 90 }); tone(120, { len: 0.6, vol: 0.5, to: 26 }); return; }
    hiss({ len: 0.2, vol: 0.42, freq: 1900, q: 0.5, to: 300 }); tone(170, { len: 0.14, vol: 0.28, to: 46 }); },
  strange: (e) => ({ ember: [3, 5, 8], moon: [12, 10, 13], storm: [8, 12, 15] })[e.kind].forEach((n, i) => bell(note(n), i * 0.06, 0.1, 0.8)),
  crystal: () => [15, 17].forEach((n, i) => bell(note(n), i * 0.06, 0.06, 0.9)),
  blast: () => { hiss({ len: 0.5, vol: 0.5, freq: 700, q: 0.4, to: 120 }); tone(90, { len: 0.5, vol: 0.4, to: 28 }); },
  leap: () => { hiss({ len: 0.16, vol: 0.28, freq: 5200, q: 2, to: 1400 }); tone(1400, { len: 0.14, vol: 0.06, type: 'sawtooth', to: 180 }); },
  dry: () => hiss({ len: 0.025, vol: 0.14, freq: 3100, q: 8 }),
  spent: () => hiss({ len: 0.05, vol: 0.04, freq: 3800 }),
  chip: () => tone(210, { len: 0.08, vol: 0.14, type: 'square', to: 120 }),
  bossHit: () => { tone(120, { len: 0.12, vol: 0.2, type: 'sawtooth', to: 60 }); hiss({ len: 0.08, vol: 0.12, freq: 900 }); },
  burst: (e) => {
    const n = Math.min(e.mult, 9) - 1 + (e.devoured ? 2 * e.devoured : 0);
    hiss({ len: 0.22, vol: 0.2, freq: 900, q: 0.6, to: 3800 });
    bell(note(n + 3), 0, 0.12, 0.7);
    bell(note(n + 5), 0.05, 0.1, 0.8);
    if (e.size === 3 || e.devoured) tone(62, { len: 0.4, vol: 0.28, to: 32 });
  },
  soul: (e) => bell(note(8 + (Math.floor(e.points / 25) + Math.floor(Math.random() * 3)) % 8), 0, 0.05, 0.4),
  candle: () => { [0, 2, 4, 5].forEach((n, i) => bell(note(n + 3), i * 0.05, 0.12, 1.2)); tone(49, { len: 0.8, vol: 0.3, to: 98 }); },
  fearOver: () => tone(330, { len: 0.3, vol: 0.06, type: 'triangle', to: 165 }),
  rise: (e) => { tone(92, { len: 0.5, vol: 0.07, type: 'triangle', to: 139 }); if (e.gild) [15, 20, 24, 20, 24].forEach((n, i) => bell(note(n), 0.05 + i * 0.07, 0.07, 1)); if (e.ghost === 'gleaner') [12, 15, 12, 15].forEach((n, i) => bell(note(n), 0.1 + i * 0.08, 0.05, 0.5)); },
  glean: (e) => { if (e.n % 2) hiss({ len: 0.04, vol: 0.05, freq: 3600, q: 4, to: 2400 }); },
  gilt: () => { [5, 8, 12, 15, 17, 20, 24].forEach((n, i) => bell(note(n), i * 0.05, 0.12, 1.6)); [12, 17, 20, 24].forEach((n, i) => bell(note(n), 0.5 + i * 0.07, 0.09, 2.2)); },
  gildGone: () => tone(196, { len: 0.5, vol: 0.06, type: 'triangle', to: 98 }),
  gleaned: () => [8, 12, 15, 17].forEach((n, i) => bell(note(n), i * 0.06, 0.1, 1.2)),
  spot: () => { tone(740, { len: 0.09, vol: 0.09, type: 'square' }); tone(988, { at: 0.08, len: 0.14, vol: 0.09, type: 'square' }); },
  last: () => [15, 12, 8, 3].forEach((n, i) => bell(note(n), i * 0.16, 0.08, 2)),
  bang: () => { hiss({ len: 0.9, vol: 0.6, freq: 900, q: 0.3, to: 70 }); tone(80, { len: 0.9, vol: 0.5, to: 24 }); [5, 8, 12, 17].forEach((n, i) => bell(note(n), 0.12 + i * 0.07, 0.12, 2)); },
  jackdaw: () => [0, 0.16].forEach((at) => { tone(720, { at, len: 0.09, vol: 0.08, type: 'sawtooth', to: 520 }); hiss({ at, len: 0.08, vol: 0.05, freq: 2600, q: 2 }); }),
  stolen: () => { tone(880, { len: 0.12, vol: 0.09, type: 'sawtooth', to: 440 }); tone(330, { at: 0.1, len: 0.3, vol: 0.08, type: 'triangle', to: 220 }); },
  recovered: () => [12, 14, 17, 19].forEach((n, i) => bell(note(n), i * 0.07, 0.1, 1)),
  dawDown: () => hiss({ len: 0.2, vol: 0.09, freq: 1200, to: 400 }),
  dawGone: () => tone(392, { len: 0.5, vol: 0.08, type: 'triangle', to: 196 }),
  keen: () => tone(330, { len: 1.1, vol: 0.06, type: 'sine', to: 880 }),
  wail: () => { tone(988, { len: 0.55, vol: 0.09, type: 'sawtooth', to: 740 }); tone(1480, { len: 0.5, vol: 0.05, type: 'triangle', to: 1175 }); hiss({ len: 0.5, vol: 0.05, freq: 3000 }); },
  relicOut: () => [12, 10, 12, 14].forEach((n, i) => bell(note(n), i * 0.09, 0.05, 0.7)),
  relic: (e) => { [5, 8, 10, 12, 15].forEach((n, i) => bell(note(n), i * 0.07, 0.12, 1.4)); if (e.wakes) [10, 12, 15, 17, 20].forEach((n, i) => bell(note(n), 0.45 + i * 0.05, 0.1, 2.2)); },
  bond: () => [0, 7, 12, 16, 19].forEach((n, i) => bell(note(n), i * 0.06, 0.11, 2)),
  spared: () => { hiss({ len: 0.35, vol: 0.2, freq: 1400, to: 300 }); [10, 7, 3].forEach((n, i) => bell(note(n), i * 0.1, 0.12, 1.4)); },
  singe: () => hiss({ len: 0.12, vol: 0.09, freq: 3200, to: 900 }),
  toll: () => bell(98, 0.05, 0.4, 3),
  chainLost: () => { [5, 1, -2].forEach((n, i) => bell(note(n), 0.32 + i * 0.14, 0.1, 1)); },
  dareLost: () => { [7, 3, 0].forEach((n, i) => bell(note(n), 0.2 + i * 0.16, 0.12, 1.2)); },
  pit: () => { hiss({ len: 0.7, vol: 0.3, freq: 420, q: 0.5, to: 110 }); tone(70, { len: 0.7, vol: 0.25, to: 34 }); },
  fall: () => { tone(620, { len: 0.6, vol: 0.14, type: 'triangle', to: 70 }); hiss({ len: 0.6, vol: 0.12, freq: 2400, to: 300 }); },
  land: () => { tone(70, { len: 0.25, vol: 0.4, to: 36 }); hiss({ len: 0.18, vol: 0.2, freq: 500 }); },
  carried: () => [10, 12, 15, 17, 20].forEach((n, i) => bell(note(n), 0.35 + i * 0.05, 0.1, 2)),
  climb: () => [0, 3, 7].forEach((n, i) => bell(note(n + 3), i * 0.07, 0.09, 0.8)),
  march: (e) => tone([98, 87.3, 77.8, 73.4][e.n % 4], { len: 0.11, vol: 0.2, type: 'square', to: 60 }),
  creep: (e) => hiss({ len: 0.05, vol: 0.07, freq: e.n % 2 ? 520 : 440, q: 3 }),
  sling: () => { hiss({ len: 0.1, vol: 0.2, freq: 2400, q: 0.6, to: 700 }); tone(520, { len: 0.1, vol: 0.06, type: 'square', to: 180 }); },
  knock: (e) => { if (e.what === 'coach') [5, 8, 10, 12].forEach((n, i) => bell(note(n), i * 0.05, 0.12, 1)); else { hiss({ len: 0.14, vol: 0.2, freq: 900, q: 0.6, to: 3000 }); bell(note(8), 0, 0.07, 0.4); } },
  lid: () => { tone(150, { len: 0.08, vol: 0.18, type: 'triangle', to: 90 }); hiss({ len: 0.04, vol: 0.12, freq: 700, q: 2 }); },
  stone: () => hiss({ len: 0.05, vol: 0.12, freq: 1200, q: 3 }),
  spit: () => hiss({ len: 0.15, vol: 0.12, freq: 900, to: 300 }),
  cracked: () => { tone(140, { len: 0.3, vol: 0.2, type: 'square', to: 60 }); hiss({ len: 0.2, vol: 0.2, freq: 2000 }); },
  eyeHit: () => tone(330, { len: 0.12, vol: 0.12, type: 'square', to: 220 }),
  eyeOut: () => { tone(90, { len: 0.8, vol: 0.3, type: 'sawtooth', to: 30 }); [12, 15, 19].forEach((n, i) => bell(note(n), 0.15 + i * 0.07, 0.1, 1.2)); },
  jawBroken: () => [7, 5, 3, 0].forEach((n, i) => bell(note(n), i * 0.06, 0.1, 1)),
  brink: () => { tone(55, { len: 1.1, vol: 0.2, type: 'sawtooth', to: 52 }); tone(58, { len: 1.1, vol: 0.12, type: 'sawtooth', to: 55 }); },
  pushed: () => hiss({ len: 0.6, vol: 0.2, freq: 300, to: 1600 }),
  struck: () => { tone(220, { len: 0.5, vol: 0.26, type: 'sawtooth', to: 50 }); hiss({ len: 0.3, vol: 0.25, freq: 600 }); },
  chiefHit: (e) => { tone(140 + 20 * e.left, { len: 0.12, vol: 0.22, type: 'square', to: 60 }); hiss({ len: 0.08, vol: 0.12, freq: 700 }); },
  volley: () => { hiss({ len: 0.35, vol: 0.18, freq: 400, q: 1.2, to: 1400 }); tone(90, { len: 0.3, vol: 0.2, type: 'sawtooth', to: 55 }); },
  chiefDown: () => { tone(70, { len: 1.4, vol: 0.4, type: 'sawtooth', to: 28 }); [0, 3, 7, 10, 12, 15].forEach((n, i) => bell(note(n), 0.25 + i * 0.1, 0.14, 2)); },
  coach: () => [0, 0.16, 0.32, 0.48].forEach((t) => hiss({ at: t, len: 0.05, vol: 0.12, freq: 1500, q: 6 })),
  slot: () => hiss({ len: 0.025, vol: 0.14, freq: 2200, q: 8 }),
  bone: (e) => { tone(note(5 + e.n), { len: 0.07, vol: 0.06, type: 'triangle' }); hiss({ len: 0.02, vol: 0.1, freq: 1700, q: 6 }); },
  turn: (e) => { hiss({ len: 0.09, vol: 0.25, freq: 900, q: 4 }); e.marks.forEach((m, i) => { if (m) bell(note(m === 2 ? 10 + i : 3), 0.15 + i * 0.14, m === 2 ? 0.1 : 0.06, 0.8); }); },
  badge: (e) => [0, 4, 7, 12, 16, 19].slice(0, 4 + e.tier).forEach((n, i) => bell(note(n + 5), 0.05 + i * 0.09, 0.13, 1.8)),
  boon: (e) => [0, 7, 12, 16].forEach((n, i) => bell(note(n + (e.kind === 'hat' ? 0 : 5)), i * 0.05, 0.1, 0.9)),
  hop: () => tone(330, { len: 0.05, vol: 0.06, type: 'triangle', to: 440 }),
  moor: () => [0, 4, 7].forEach((n, i) => bell(note(n + 7), i * 0.06, 0.1, 0.9)),
  wave: () => [3, 7, 10, 15].forEach((n, i) => bell(note(n), 0.1 + i * 0.08, 0.1, 1.2)),
  roomOver: (e) => (e.won ? [3, 5, 8, 10, 13, 15] : [7, 5, 3, 0]).forEach((n, i) => bell(note(n), 0.25 + i * 0.1, 0.12, 1.6)),
  late: () => { bell(98, 0, 0.3, 2.5); bell(98, 0.7, 0.3, 2.5); },
  hat: () => [4, 7, 9, 12, 16].forEach((n, i) => bell(note(n), i * 0.09, 0.13, 1.4)),
  extra: () => [7, 9, 12, 19].forEach((n, i) => bell(note(n), 0.1 + i * 0.1, 0.14, 1.6)),
  dig: () => { hiss({ len: 0.12, vol: 0.2, freq: 700 }); hiss({ at: 0.18, len: 0.12, vol: 0.2, freq: 600 }); },
  roundStep: (e) => bell(note(5 + e.n * 2), 0, 0.08, 1),
  roundLost: () => tone(130, { len: 0.25, vol: 0.06, type: 'triangle', to: 98 }),
  blessed: () => { [0, 4, 7, 12, 16, 19].forEach((n, i) => bell(note(n + 5), i * 0.08, 0.12, 2.4)); tone(49, { len: 1.2, vol: 0.25, to: 98 }); },
  deal: () => { tone(82, { len: 1.4, vol: 0.3, type: 'sawtooth', to: 41 }); [12, 11, 7, 6].forEach((n, i) => bell(note(n), 0.2 + i * 0.12, 0.1, 1.6)); },
  inhale: () => hiss({ len: 0.7, vol: 0.12, freq: 1800, q: 0.6, to: 500 }),
  vigilOver: (e) => { if (e.mult >= 2) tone(110, { len: 0.35, vol: 0.12, type: 'triangle', to: 70 }); },
  spare: () => [7, 12].forEach((n, i) => bell(note(n), i * 0.08, 0.08, 1)),
  stir: () => tone(70, { len: 0.4, vol: 0.05, type: 'triangle', to: 55 }),
  breath: () => hiss({ len: 0.8, vol: 0.25, freq: 600, q: 0.6, to: 1800 }),
  caught: () => { tone(260, { len: 0.9, vol: 0.28, type: 'sawtooth', to: 40 }); hiss({ len: 0.4, vol: 0.25, freq: 500 }); },
  bossDown: () => { tone(60, { len: 1.6, vol: 0.4, type: 'sawtooth', to: 24 }); [0, 3, 5, 8, 10, 13].forEach((n, i) => bell(note(n), 0.3 + i * 0.12, 0.14, 2.2)); },
  feast: () => [3, 5, 7, 10, 12, 15].forEach((n, i) => bell(note(n), i * 0.07, 0.1, 1.6)),
  feastWon: () => [7, 9, 12, 15].forEach((n, i) => bell(note(n), i * 0.09, 0.13, 1.4)),
  feastOver: () => [12, 10, 7, 3].forEach((n, i) => bell(note(n), i * 0.14, 0.1, 1.8)),
  dawn: () => [0, 2, 4, 5, 7, 10].forEach((n, i) => bell(note(n + 3), 0.1 + i * 0.09, 0.11, 1.8)),
  dead: () => [5, 3, 2, 0].forEach((n, i) => bell(note(n) / 2, 0.05 + i * 0.28, 0.2, 2.4)),
};

export function play(events) {
  if (!ctx || muted) return;
  const once = new Set();
  for (const e of events) {
    if (!VOICE[e.type] || once.has(e.type)) continue;
    once.add(e.type);
    VOICE[e.type](e);
  }
}
