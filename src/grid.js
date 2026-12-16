// The graveyard is a fixed grid; a cell is a single integer, y * W + x.
export const W = 11, H = 11, N = W * H;
export const UP = 0, RIGHT = 1, DOWN = 2, LEFT = 3, WAIT = 4;

export const xOf = (c) => c % W;
export const yOf = (c) => (c / W) | 0;
export const cell = (x, y) => y * W + x;

// NEXT[c][d] is the neighbour of c in direction d, or -1 beyond the fence.
export const NEXT = Array.from({ length: N }, (_, c) => {
  const x = xOf(c), y = yOf(c);
  return [y > 0 ? c - W : -1, x < W - 1 ? c + 1 : -1, y < H - 1 ? c + W : -1, x > 0 ? c - 1 : -1];
});

export const FENCE = Array.from({ length: N }, (_, c) => c).filter((c) => NEXT[c].includes(-1));

export const dist = (a, b) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b));
export const around = (c) => {
  const out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = xOf(c) + dx, y = yOf(c) + dy;
    if ((dx || dy) && x >= 0 && y >= 0 && x < W && y < H) out.push(cell(x, y));
  }
  return out;
};

// RING[c] is the eight cells around c in clockwise order, -1 beyond the fence.
const TURN = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
export const RING = Array.from({ length: N }, (_, c) => TURN.map(([dx, dy]) => {
  const x = xOf(c) + dx, y = yOf(c) + dy;
  return x < 0 || y < 0 || x >= W || y >= H ? -1 : cell(x, y);
}));
