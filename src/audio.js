// All sound is synthesised. Circles climb a minor pentatonic as the vigil grows.
const SCALE = [0, 3, 5, 7, 10];
const note = (i) => 196 * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12);

let ctx = null, out = null, noise = null, muted = false;

export function wake() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const limiter = ctx.createDynamicsCompressor();
  out = ctx.createGain();
  out.gain.value = muted ? 0 : 0.7;
  out.connect(limiter).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  drone();
}

document.addEventListener('visibilitychange', () => {
  if (ctx) document.hidden ? ctx.suspend() : ctx.resume();
});

export function setMuted(m) {
  muted = m;
  if (out) out.gain.setTargetAtTime(m ? 0 : 0.7, ctx.currentTime, 0.02);
}

// Music: a low breathing drone and the odd distant bell, livelier while a vigil lasts.
let nextBell = 0, nextBeat = 0, vigil = 0, last = false;
export const setMood = (chain, lastCandle) => { vigil = chain; last = lastCandle; };
function drone() {
  for (const [f, v] of [[49, 0.05], [49.4, 0.05], [73.5, 0.028], [98.3, 0.012]]) {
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
  setInterval(() => {
    if (muted || document.hidden) return;
    if (last && ctx.currentTime > nextBeat) { // one candle left: your own heart
      tone(58, { len: 0.16, vol: 0.2, to: 40 });
      tone(52, { at: 0.2, len: 0.2, vol: 0.14, to: 36 });
      nextBeat = ctx.currentTime + 0.95;
    }
    if (ctx.currentTime < nextBell) return;
    bell(note([0, 2, 3, 5, 7, 8, 10][Math.floor(Math.random() * 7)]) / (Math.random() < 0.5 ? 2 : 1), 0, 0.022, 3.5);
    nextBell = ctx.currentTime + (1.2 + Math.random() * 4.5) / (1 + Math.min(vigil, 6) * 0.35);
  }, 250);
}

function tone(freq, { at = 0, len = 0.3, vol = 0.15, type = 'sine', to = freq } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}

function hiss({ at = 0, len = 0.08, vol = 0.1, freq = 4000, q = 1 } = {}) {
  const t = ctx.currentTime + at, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise;
  f.type = 'bandpass';
  f.frequency.value = freq;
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

const VOICE = {
  walk: () => hiss({ len: 0.07, vol: 0.09, freq: 5200 + Math.random() * 1800 }),
  circle: (e) => {
    const n = Math.min(e.n, 8);
    hiss({ len: 0.35, vol: 0.12, freq: 7000 });
    for (let i = 0; i <= n; i++) bell(note(Math.min(e.chain, 10) - 1 + i * 2), i * 0.055, 0.13);
    tone(55, { len: 0.5, vol: 0.1 + 0.05 * n, to: 36 });
  },
  bump: () => tone(170, { len: 0.09, vol: 0.05, type: 'triangle', to: 110 }),
  gnaw: () => { hiss({ len: 0.05, vol: 0.12, freq: 1400, q: 3 }); hiss({ at: 0.06, len: 0.05, vol: 0.1, freq: 1100, q: 3 }); },
  rise: () => tone(92, { len: 0.6, vol: 0.06, type: 'triangle', to: 139 }),
  hurt: () => { tone(150, { len: 0.5, vol: 0.28, type: 'sawtooth', to: 38 }); hiss({ len: 0.3, vol: 0.2, freq: 500 }); },
  veil: () => { hiss({ len: 0.4, vol: 0.12, freq: 2400 }); bell(note(8), 0, 0.08); },
  heal: () => [7, 9, 12].forEach((n, i) => bell(note(n), 0.25 + i * 0.1, 0.09)),
  lure: () => { bell(note(10), 0, 0.05, 2); bell(note(13), 0.12, 0.04, 2); },
  snuff: () => hiss({ len: 0.25, vol: 0.05, freq: 2600 }),
  sealed: () => bell(note(9), 0, 0.09),
  bell: () => bell(131, 0.1, 0.3, 2.6),
  bossHit: () => { tone(70, { len: 0.9, vol: 0.3, type: 'sawtooth', to: 30 }); bell(note(3), 0.1, 0.2, 2); },
  breath: () => hiss({ len: 0.9, vol: 0.2, freq: 900, q: 0.6 }),
  dig: () => { hiss({ len: 0.12, vol: 0.15, freq: 700 }); hiss({ at: 0.18, len: 0.12, vol: 0.15, freq: 600 }); },
  dawn: () => [0, 2, 4, 5, 7].forEach((n, i) => bell(note(n + 3), 0.25 + i * 0.11, 0.11, 1.8)),
  dead: () => [5, 3, 2, 0].forEach((n, i) => bell(note(n) / 2, 0.35 + i * 0.28, 0.2, 2.4)),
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
