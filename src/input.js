// Keys, swipes and drags become actions. Holding repeats, but never walks you into harm.
import { UP, RIGHT, DOWN, LEFT, WAIT, NEXT } from './grid.js';

const KEYS = {
  ArrowUp: UP, KeyW: UP, KeyK: UP, ArrowRight: RIGHT, KeyD: RIGHT, KeyL: RIGHT,
  ArrowDown: DOWN, KeyS: DOWN, KeyJ: DOWN, ArrowLeft: LEFT, KeyA: LEFT, KeyH: LEFT, Space: WAIT, Period: WAIT,
};
const FIRST = 190, EVERY = 105;

export function listen({ canvas, act, command, cellAt, keeper }) {
  const held = [];
  let timer = 0;
  const stop = () => { clearTimeout(timer); timer = 0; };
  const repeat = () => {
    if (held.length && act(held.at(-1), true)) timer = setTimeout(repeat, EVERY);
  };

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (command(e.code, e)) { e.preventDefault(); return; }
    const a = KEYS[e.code];
    if (a === undefined || e.target.tagName === 'BUTTON') return;
    e.preventDefault();
    if (e.repeat) return;
    if (!held.includes(a)) held.push(a);
    stop();
    act(a, false);
    timer = setTimeout(repeat, FIRST);
  });
  addEventListener('keyup', (e) => {
    const i = held.indexOf(KEYS[e.code]);
    if (i >= 0) held.splice(i, 1);
    if (!held.length) stop();
  });
  addEventListener('blur', () => { held.length = 0; stop(); });

  // Touch: swipe for one step, keep dragging to keep walking, tap a neighbour to step, tap yourself to wait.
  let from = null, moved = false;
  canvas.addEventListener('pointerdown', (e) => {
    from = [e.clientX, e.clientY];
    moved = false;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!from) return;
    const dx = e.clientX - from[0], dy = e.clientY - from[1], reach = moved ? canvas.clientWidth / 13 : 20;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < reach) return;
    act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? RIGHT : LEFT) : (dy > 0 ? DOWN : UP), moved);
    moved = true;
    from = [e.clientX, e.clientY];
  });
  canvas.addEventListener('pointerup', (e) => {
    const c = from && !moved ? cellAt(e.clientX, e.clientY) : -1;
    from = null;
    if (c < 0) return;
    const dir = NEXT[keeper()].indexOf(c);
    if (c === keeper()) act(WAIT, false);
    else if (dir >= 0) act(dir, false);
  });
  canvas.addEventListener('pointercancel', () => { from = null; });
}
