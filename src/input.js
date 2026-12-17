// Keys, touch and gamepads become { dir, fire } for the engine, read once a tick.
import { UP, RIGHT, DOWN, LEFT } from './maze.js';

const DIRS = { ArrowUp: UP, KeyW: UP, ArrowRight: RIGHT, KeyD: RIGHT, ArrowDown: DOWN, KeyS: DOWN, ArrowLeft: LEFT, KeyA: LEFT };
const FIRE = ['Space', 'KeyJ', 'KeyX', 'KeyZ', 'ShiftLeft', 'ShiftRight'];
const SWIPE = 16, TAP_MS = 150;

export function listen({ stage, trigger, command }) {
  const held = [], firing = new Set();
  let wish = -1, tapped = 0, slide = 0;
  const pull = (who) => { firing.add(who); tapped = performance.now() + TAP_MS; };
  const steer = (d) => { wish = d; };
  const drop = () => { held.length = 0; firing.clear(); wish = -1; tapped = 0; };

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey) return;
    if (command(e.code, e)) { e.preventDefault(); return; }
    const d = DIRS[e.code], shoot = FIRE.includes(e.code);
    if (d === undefined && !shoot) return;
    if (shoot && e.target.tagName === 'BUTTON') return; // let a focused button have its space bar
    e.preventDefault();
    if (e.repeat) return;
    if (shoot) pull(e.code);
    else { held.push(d); steer(d); }
  });
  addEventListener('keyup', (e) => {
    firing.delete(e.code);
    const i = held.lastIndexOf(DIRS[e.code]);
    if (i < 0) return;
    held.splice(i, 1);
    if (held.length) steer(held.at(-1));
  });
  addEventListener('blur', drop);

  // One thumb is enough: swipe to turn, keep dragging to turn again, tap to fire, hold still to keep firing.
  // A second finger anywhere, or the trigger, fires while you steer.
  const fingers = new Map();
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    const first = fingers.size === 0, f = { x: e.clientX, y: e.clientY, steered: false };
    fingers.set(e.pointerId, f);
    if (!first) { f.trigger = true; pull(e.pointerId); return; } // a second finger only ever fires
    f.timer = setTimeout(() => { if (!f.steered) pull(e.pointerId); }, 200);
  });
  addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f || f.trigger) return;
    slide += e.clientX - (f.lastX ?? f.x);
    f.lastX = e.clientX;
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? RIGHT : LEFT) : (dy > 0 ? DOWN : UP);
    if (d !== f.dir) steer(d); // one long stroke is one turn, not several
    f.dir = d;
    f.steered = true;
    f.x = e.clientX;
    f.y = e.clientY;
  });
  const lift = (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    clearTimeout(f.timer);
    if (!f.steered && e.type === 'pointerup' && !firing.has(e.pointerId)) tapped = performance.now() + TAP_MS;
    fingers.delete(e.pointerId);
    firing.delete(e.pointerId);
  };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);

  trigger.addEventListener('pointerdown', (e) => { e.preventDefault(); pull('trigger'); });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) trigger.addEventListener(type, () => firing.delete('trigger'));

  function pad() {
    let fire = false;
    for (const p of navigator.getGamepads?.() || []) if (p) fire = readPad(p) || fire;
    return fire;
  }
  const centred = new Set(); // a stick is believed only once it has been seen at rest
  function readPad(p) {
    const [x = 0, y = 0] = p.axes, push = Math.max(Math.abs(x), Math.abs(y)), on = (i) => p.buttons[i]?.pressed;
    if (push < 0.3) centred.add(p.index);
    if (push > 0.5 && centred.has(p.index)) steer(Math.abs(x) > Math.abs(y) ? (x > 0 ? RIGHT : LEFT) : (y > 0 ? DOWN : UP));
    [12, 15, 13, 14].forEach((b, d) => { if (on(b)) steer(d); });
    return [0, 1, 2, 3, 5, 7].some(on);
  }

  return {
    read() {
      const button = pad(), dir = wish;
      wish = held.length ? held.at(-1) : -1;
      const slid = slide;
      slide = 0;
      return { dir, slide: slid, touching: fingers.size > 0, fire: button || firing.size > 0 || performance.now() < tapped };
    },
    spent() { tapped = 0; }, // one tap, one shot; holding keeps firing
    drop,
    settle() { tapped = 0; wish = held.length ? held.at(-1) : -1; }, // after a panel: forget taps, keep what is still held
  };
}
