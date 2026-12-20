// A hand-cranked browser, so tests can play the real page: a canvas that refuses bad numbers and
// colours, and a clock, timers, frames and storage that move only when told. One object per tab.
const real = { setTimeout, Date };
const fin = (n, ...a) => { for (const v of a) if (typeof v !== 'number' || !Number.isFinite(v)) throw new TypeError(`${n}: non-finite ${a}`); };
const COLOR = /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\([\d.,\s%e-]+\)|hsl\([\d.\s%]+\))$/i;
const grad = () => ({ addColorStop(o, c) { fin('stop', o); if (o < 0 || o > 1) throw new Error('IndexSizeError'); if (!COLOR.test(c)) throw new SyntaxError('bad colour ' + c); } });
class Ctx {
  constructor() { this.shakes = []; this.t = 0; }
  createRadialGradient(...a) { fin('radial', ...a); if (a[2] < 0 || a[5] < 0) throw new Error('IndexSizeError radius'); return grad(); }
  createLinearGradient(...a) { fin('linear', ...a); return grad(); }
  arc(x, y, r, a, b) { fin('arc', x, y, r, a, b); if (r < 0) throw new Error('IndexSizeError arc'); }
  ellipse(x, y, a, b, r, s, e) { fin('ellipse', x, y, a, b, r, s, e); if (a < 0 || b < 0) throw new Error('IndexSizeError ellipse'); }
  drawImage(i) { if (!i.width || !i.height) throw new Error('InvalidStateError'); }
  measureText(t) { return { width: String(t).length * 10 }; }
  translate(x, y) { fin('tr', x, y); this.lastT = [x, y]; }
  set fillStyle(c) { if (c === undefined || (typeof c === 'string' && !COLOR.test(c))) throw new Error('bad fill ' + c); this._f = c; } get fillStyle() { return this._f; }
  set strokeStyle(c) { if (c === undefined || (typeof c === 'string' && !COLOR.test(c))) throw new Error('bad stroke ' + c); this._s = c; } get strokeStyle() { return this._s; }
}
for (const m of ['setTransform', 'save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'fill', 'fillRect', 'clearRect', 'closePath', 'scale', 'rotate', 'bezierCurveTo', 'quadraticCurveTo', 'strokeText', 'fillText']) Ctx.prototype[m] = function () {};

class Path { lineTo(x, y) { fin('path', x, y); } closePath() {} }

class El {
  constructor(tag, tab) { this.tagName = tag.toUpperCase(); this.tab = tab; this.kids = []; this.hidden = false; this.className = ''; this._t = ''; this.L = {}; this.style = { setProperty() {} }; this.attrs = {};
    const self = this; this.classList = { set: new Set(), toggle(c, on) { on ? this.set.add(c) : this.set.delete(c); }, remove(c) { this.set.delete(c); }, contains(c) { return this.set.has(c); } }; }
  append(...k) { for (const x of k) { this.kids.push(x); if (x instanceof El) x.parentElement = this; } }
  replaceChildren(...k) { this.kids = []; this.append(...k); }
  get children() { return this.kids.filter((k) => k instanceof El); }
  get firstElementChild() { return this.children[0]; } get lastElementChild() { return this.children.at(-1); }
  set textContent(t) { this._t = String(t); this.kids = []; } get textContent() { return this._t + this.kids.map((k) => (k instanceof El ? k.textContent : String(k))).join(' '); }
  set innerHTML(t) { this._t = t; } get innerHTML() { return this._t; }
  setAttribute(k, v) { this.attrs[k] = v; } getAttribute(k) { return this.attrs[k] ?? null; } blur() {} closest(t) { for (let e = this; e; e = e.parentElement) if (e.tagName === t.toUpperCase()) return e; return null; }
  getContext() { return this.ctx ||= new Ctx(); }
  getBoundingClientRect() { return { width: 600, height: 680 }; }
  addEventListener(t, f) { (this.L[t] ||= []).push(f); }
  all() { return [this, ...this.children.flatMap((c) => c.all())]; }
}
let n = 0;
export const tabs = [];
export class Tab {
  constructor({ store = {}, date = null, refuse = false, hash = '#test' } = {}) {
    this.store = store; this.date = date; this.refuse = refuse; this.now = 1000; this.timers = []; this.tid = 1; this.raf = null; this.L = {}; this.DL = {}; this.ids = {}; this.errors = []; this.pads = []; this.hash = hash; tabs.push(this);
    const mk = (id, tag, parent) => { const e = new El(tag, this); e.id = id; this.ids[id] = e; parent?.append(e); return e; };
    const app = mk('app', 'main'); const stage = mk('stage', 'div', app); mk('yard', 'canvas', stage); mk('whisper', 'p', stage);
    for (const i of ['night', 'quota', 'score', 'best', 'candles', 'shots', 'worn']) mk(i, 'div', app);
    const v = mk('vigil', 'div', app); v.append(new El('i', this), new El('b', this));
    for (const i of ['b-pause', 'b-mute', 'b-fire']) mk(i, 'button', app);
    mk('panel', 'section', app).hidden = true;
    this.document = { hidden: false, activeElement: null, fonts: { ready: Promise.resolve() }, getElementById: (id) => this.ids[id], createElement: (t) => new El(t, this), addEventListener: (t, f) => (this.DL[t] ||= []).push(f) };
  }
  use() {
    const T = this, g = globalThis, def = (k, v) => Object.defineProperty(g, k, { value: v, configurable: true, writable: true });
    def('document', this.document); def('window', g); def('location', { hash: this.hash, hostname: 'localhost' });
    def('matchMedia', () => ({ matches: Boolean(this.calm) })); def('addEventListener', (t, f) => (T.L[t] ||= []).push(f));
    def('Path2D', Path); def('ResizeObserver', class { constructor(f) { this.f = f; } observe() { this.f(); } });
    def('localStorage', { getItem: (k) => T.store[k] ?? null, setItem: (k, v) => { if (T.refuse) throw new Error('QuotaExceeded'); const same = T.store[k] === String(v); T.store[k] = String(v); if (!same) for (const o of tabs) if (o !== T && o.store === T.store) { o.fire('storage', { key: k }); } T.use(); } });
    def('requestAnimationFrame', (f) => { T.raf = f; });
    def('setTimeout', (f, ms = 0) => { T.timers.push({ id: ++T.tid, f, at: T.now + ms }); return T.tid; });
    def('clearTimeout', (id) => { T.timers = T.timers.filter((t) => t.id !== id); });
    def('navigator', { getGamepads: () => T.pads, clipboard: { writeText: async () => {} } });
    performance.now = () => T.now;
    if (this.date) { const D = real.Date; def('Date', class extends D { constructor(...a) { super(...(a.length ? a : [T.date])); } }); }
    return this;
  }
  async boot() { this.use(); await import(`../src/main.js?tab=${++n}`); this.game = globalThis.game; return this; }
  step(ms = 1000 / 60) { // one animation frame
    this.use(); this.now += ms;
    for (const t of this.timers.filter((t) => t.at <= this.now).sort((a, b) => a.at - b.at)) { if (!this.timers.includes(t)) continue; this.timers = this.timers.filter((x) => x !== t); t.f(); }
    const f = this.raf; this.raf = null;
    try { f(this.now); } catch (e) { if (this.errors.length < 3) this.errors.push(e); }
  }
  run(secs, each) { for (let i = 0; i < secs * 60; i++) { each?.(i); this.step(); } return this; }
  fire(type, e = {}) { this.use(); const ev = { type, preventDefault() { ev.stopped = true; }, target: this.document.activeElement || { tagName: 'BODY' }, ...e }; for (const f of this.L[type] || []) f(ev); return ev; }
  down(code, repeat = false) { return this.fire('keydown', { code, repeat }); }
  up(code) { return this.fire('keyup', { code }); }
  press(code) { this.down(code); this.up(code); }
  hide(h = true) { this.document.hidden = h; this.use(); for (const f of this.DL.visibilitychange || []) f(); }
  ptr(type, pointerId, x, y, on = 'yard') { this.use(); const target = this.ids[on], e = { type, pointerId, clientX: x, clientY: y, target, preventDefault() {} };
    if (type === 'pointerdown') for (let el = target; el; el = el.parentElement) for (const f of el.L[type] || []) f(e);
    else { for (const f of target.L[type] || []) f(e); for (const f of this.L[type] || []) f(e); } }
  get buttons() { return this.ids.panel.all().filter((e) => e.tagName === 'BUTTON'); }
  click(text) { this.use(); const b = this.buttons.find((x) => x.textContent.includes(text)); if (this.ids.panel.inert) throw new Error('the panel is not taking presses yet'); if (!b) throw new Error(`no button ${text} in: ${this.buttons.map((b) => b.textContent).join(' | ')}`); b.onclick({ currentTarget: b }); }
  get panel() { return this.ids.panel.hidden ? null : this.ids.panel.textContent.slice(0, 160); }
  get saved() { return JSON.parse(this.store['gravesalt.2'] || 'null'); }
}
