// The hedge maze: mirrored left to right, no dead ends, with gates that wrap round the yard.
import { rand, randInt, shuffle } from './rng.js';

export const W = 17, H = 19, N = W * H;
export const UP = 0, RIGHT = 1, DOWN = 2, LEFT = 3;
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export const cell = (x, y) => y * W + x;
export const xOf = (c) => c % W;
export const yOf = (c) => (c / W) | 0;
export const START = cell(7, 13);
export const CANDLES = [cell(1, 3), cell(15, 3), cell(1, 15), cell(15, 15)];

// The neighbour of c in direction d, wrapping through the side gates; -1 off the top or bottom.
export const NEXT = Array.from({ length: N }, (_, c) => DX.map((dx, d) => {
  const y = yOf(c) + DY[d];
  return y < 0 || y >= H ? -1 : cell((xOf(c) + dx + W) % W, y);
}));

const COLS = 4, ROWS = (H - 1) / 2; // rooms in the left half; the right half is its reflection

export function growMaze(s) {
  const wall = new Array(N).fill(1);
  const open = (x, y) => { wall[cell(x, y)] = 0; wall[cell(W - 1 - x, y)] = 0; };
  const door = (i, j, d) => open(2 * i + 1 + DX[d], 2 * j + 1 + DY[d]);
  const inside = (i, j) => i >= 0 && j >= 0 && i < COLS && j < ROWS;

  const seen = new Set(), stack = [[randInt(s, COLS), randInt(s, ROWS)]];
  open(2 * stack[0][0] + 1, 2 * stack[0][1] + 1);
  seen.add(stack[0].join());
  while (stack.length) {
    const [i, j] = stack.at(-1);
    const d = shuffle(s, [0, 1, 2, 3]).find((k) => inside(i + DX[k], j + DY[k]) && !seen.has([i + DX[k], j + DY[k]].join()));
    if (d === undefined) { stack.pop(); continue; }
    const room = [i + DX[d], j + DY[d]];
    door(i, j, d);
    open(2 * room[0] + 1, 2 * room[1] + 1);
    seen.add(room.join());
    stack.push(room);
  }

  const rows = shuffle(s, Array.from({ length: ROWS }, (_, j) => j));
  for (const j of rows.slice(0, 4)) door(COLS - 1, j, RIGHT); // ways through the middle
  for (const j of rows.slice(4, 6)) wall[cell(0, 2 * j + 1)] = wall[cell(W - 1, 2 * j + 1)] = 0; // gates

  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) unblock(s, wall, i, j, door);
  return wall;
}

// Being cornered should be the player's doing, so dead ends are opened up, and a few extra loops cut.
function unblock(s, wall, i, j, door) {
  const c = cell(2 * i + 1, 2 * j + 1);
  const shut = [0, 1, 2, 3].filter((d) => wall[NEXT[c][d]] && (d !== UP || j > 0) && (d !== DOWN || j < ROWS - 1) && (d !== LEFT || i > 0));
  const exits = 4 - [0, 1, 2, 3].filter((d) => wall[NEXT[c][d]]).length;
  if (shut.length && (exits < 2 || (exits < 3 && rand(s) < 0.22))) door(i, j, shut[randInt(s, shut.length)]);
}

// Steps from every open cell to `goal`; -1 where it cannot be reached.
export function flood(wall, goal, blocked) {
  const d = new Int16Array(N).fill(-1), queue = [goal];
  d[goal] = 0;
  for (let i = 0; i < queue.length; i++) {
    for (const n of NEXT[queue[i]]) {
      if (n < 0 || d[n] >= 0 || wall[n] || blocked?.[n]) continue;
      d[n] = d[queue[i]] + 1;
      queue.push(n);
    }
  }
  return d;
}

// ---------------------------------------------------------------- named yards
// Some nights the yard itself is another shape, and has a name. Each is cut from the night's maze, then
// mended: no dead ends, one piece, the start and the candles open. If it cannot be mended, the plain maze stands.
export const YARDS = {
  chapel: { name: 'The Chapel', short: 'walk round it', hint: 'Walk once all the way round the chapel to be blessed.' },
  cross: { name: 'Crossroads', short: 'strike a deal', hint: 'Step on the sigil: double points till dawn, but the dead run faster.' },
  ruin: { name: 'The Ruin', short: 'strange salt', hint: 'The broken hedges hide strange salt.' },
};
export const CHAPEL = { x0: 6, x1: 10, y0: 7, y1: 11 }, CROSS = cell(8, 9);
const inChapel = (x, y) => x >= CHAPEL.x0 && x <= CHAPEL.x1 && y >= CHAPEL.y0 && y <= CHAPEL.y1;

export function shapeYard(base, kind, dice) {
  const wall = base.slice(), set = (x, y, v) => { wall[cell(x, y)] = v; wall[cell(W - 1 - x, y)] = v; };
  if (kind === 'chapel') {
    for (let y = CHAPEL.y0 - 1; y <= CHAPEL.y1 + 1; y++) for (let x = CHAPEL.x0 - 1; x <= 8; x++) set(x, y, inChapel(x, y) ? 1 : 0);
  } else if (kind === 'cross') {
    for (let x = 1; x <= 8; x++) set(x, 9, 0);
    for (let y = 1; y < H - 1; y++) set(8, y, 0);
  } else if (kind === 'ruin') {
    for (let y = 1; y < H - 1; y++) for (let x = 1; x <= 8; x++) {
      const c = cell(x, y), across = (!wall[cell(x - 1, y)] && !wall[cell(x + 1, y)]) || (!wall[cell(x, y - 1)] && !wall[cell(x, y + 1)]);
      if (wall[c] && across && rand(dice) < 0.45) set(x, y, 0);
    }
  }
  // Mend: open a way out of every dead end, never into the chapel or the yard's edge.
  for (let pass = 0; pass < 6; pass++) {
    let mended = false;
    for (let c = 0; c < N; c++) {
      if (wall[c] || NEXT[c].filter((n) => n >= 0 && !wall[n]).length >= 2) continue;
      const x = xOf(c), y = yOf(c), ways = [0, 1, 2, 3].filter((d) => {
        const nx = x + DX[d], ny = y + DY[d];
        return nx > 0 && nx < W - 1 && ny > 0 && ny < H - 1 && wall[cell(nx, ny)] && !(kind === 'chapel' && inChapel(nx, ny));
      });
      if (!ways.length) continue;
      const d = ways[0], nx = x + DX[d], ny = y + DY[d];
      set(nx <= 8 ? nx : W - 1 - nx, ny, 0);
      mended = true;
    }
    if (!mended) break;
  }
  const far = flood(wall, START);
  const whole = wall.every((w, c) => w || far[c] >= 0) && NEXT.every((ns, c) => wall[c] || ns.filter((n) => n >= 0 && !wall[n]).length >= 2);
  return whole && !wall[START] && CANDLES.every((c) => !wall[c]) ? wall : null;
}
