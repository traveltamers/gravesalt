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
