// Sliding rules and solver. No DOM.
//
// Map characters:
//   .  ice          #  rock (stops you)      *  snow (you stop on it)
//   ~  open water   ^ v < >  ice current (turns you)
//   O  tunnel (always a pair)    f  fish    S  start    E  exit hole
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const TURNS = { '^': 'up', v: 'down', '<': 'left', '>': 'right' };

export function parse(rows) {
  const w = rows[0].length;
  const h = rows.length;
  const cells = rows.join('').split('');
  const fish = [];
  const tunnels = [];
  let start = 0;
  cells.forEach((c, i) => {
    if (c === 'S') start = i;
    if (c === 'f') fish.push(i);
    if (c === 'O') tunnels.push(i);
  });
  return { w, h, cells, fish, tunnels, start, all: (1 << fish.length) - 1 };
}

// Slide from cell `pos` until something stops the penguin.
// result: 'stop' | 'blocked' | 'exit' | 'splash'. path lists every cell visited, in order;
// a tunnel adds { warp: true } on the cell where you come out.
export function slide(map, pos, fishMask, dirName) {
  let [dx, dy] = DIRS[dirName];
  let mask = fishMask;
  let x = pos % map.w;
  let y = (pos - x) / map.w;
  const path = [{ i: pos }];
  const seen = new Set();
  for (;;) {
    const nx = x + dx;
    const ny = y + dy;
    const out = nx < 0 || ny < 0 || nx >= map.w || ny >= map.h;
    if (out || map.cells[ny * map.w + nx] === '#') {
      return { path, pos: y * map.w + x, mask, result: path.length === 1 ? 'blocked' : 'stop' };
    }
    x = nx;
    y = ny;
    let i = y * map.w + x;
    const loop = `${i},${dx},${dy}`;
    if (seen.has(loop)) return { path: [path[0]], pos, mask: fishMask, result: 'blocked' };
    seen.add(loop);
    path.push({ i });
    const c = map.cells[i];
    if (c === 'f') mask |= 1 << map.fish.indexOf(i);
    else if (c === '~') return { path, pos, mask: fishMask, result: 'splash' };
    else if (c === '*') return { path, pos: i, mask, result: 'stop' };
    else if (c === 'E' && mask === map.all) return { path, pos: i, mask, result: 'exit' };
    else if (TURNS[c]) [dx, dy] = DIRS[TURNS[c]];
    else if (c === 'O') {
      i = map.tunnels[0] === i ? map.tunnels[1] : map.tunnels[0];
      x = i % map.w;
      y = (i - x) / map.w;
      path.push({ i, warp: true });
    }
  }
}

// Breadth-first search: the shortest list of moves to the exit, or null if stuck.
export function solve(map, pos = map.start, mask = 0) {
  const key = (p, m) => p * 256 + m;
  const from = new Map([[key(pos, mask), null]]);
  const queue = [[pos, mask]];
  for (let q = 0; q < queue.length; q++) {
    const [p, m] = queue[q];
    for (const dir of Object.keys(DIRS)) {
      const s = slide(map, p, m, dir);
      if (s.result === 'splash' || s.result === 'blocked') continue;
      const k = key(s.pos, s.mask);
      if (s.result === 'exit') {
        const moves = [dir];
        let step = from.get(key(p, m));
        while (step) { moves.unshift(step.dir); step = from.get(step.prev); }
        return moves;
      }
      if (!from.has(k)) {
        from.set(k, { dir, prev: key(p, m) });
        queue.push([s.pos, s.mask]);
      }
    }
  }
  return null;
}
