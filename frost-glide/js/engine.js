// Sliding rules and solver. No DOM.
//
// Map characters:
//   .  ice          #  rock (stops you)          *  snow (you stop on it)
//   ~  open water   B  ice block (push it)       %  cracked ice (gone once you leave it)
//   ^ v < >  current (turns you)                 O  tunnel (always a pair)
//   f  fish         S  start                     E  exit hole
//
// The board changes as you play, so a state is { cells, pos }: cells is a string with one
// character per square. Fish vanish from it when taken, cracked ice turns to water, and a
// block pushed into water fills it.
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const TURNS = { '^': 'up', v: 'down', '<': 'left', '>': 'right' };

export function parse(rows) {
  const text = rows.join('');
  const tunnels = [...text].flatMap((c, i) => (c === 'O' ? [i] : []));
  return {
    w: rows[0].length,
    h: rows.length,
    tunnels,
    start: { cells: text.replace('S', '.'), pos: text.indexOf('S') }
  };
}

const put = (cells, i, c) => cells.slice(0, i) + c + cells.slice(i + 1);

// Slide until something stops the penguin.
// result: 'stop' | 'blocked' | 'exit' | 'splash'
// path:   every square visited; `warp` marks coming out of a tunnel
// push:   { from, to, sunk } when a block was knocked away
export function slide(map, state, dirName) {
  const { w, h } = map;
  let [dx, dy] = DIRS[dirName];
  let { cells, pos } = state;
  const path = [{ i: pos }];
  const seen = new Set();
  const blocked = { path: [path[0]], state, result: 'blocked', push: null };
  const next = (i, sx, sy) => {
    const x = (i % w) + sx;
    const y = Math.floor(i / w) + sy;
    return x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x;
  };
  for (;;) {
    const i = next(pos, dx, dy);
    const ahead = i < 0 ? '#' : cells[i];
    if (ahead === 'B') {
      let to = i;
      let sunk = false;
      for (let n = next(to, dx, dy); n >= 0; n = next(to, dx, dy)) {
        if (cells[n] === '~') { to = n; sunk = true; break; }
        if (cells[n] !== '.' || n === pos) break;
        to = n;
      }
      if (to !== i) {
        cells = put(put(cells, i, '.'), to, sunk ? '.' : 'B');
        return { path, state: { cells, pos }, result: 'stop', push: { from: i, to, sunk } };
      }
    }
    if (ahead === '#' || ahead === 'B') {
      return path.length === 1 ? blocked : { path, state: { cells, pos }, result: 'stop', push: null };
    }
    const loop = `${i},${dx},${dy}`;
    if (seen.has(loop)) return blocked;
    seen.add(loop);
    if (cells[pos] === '%') cells = put(cells, pos, '~');
    pos = i;
    path.push({ i });
    if (ahead === 'f') cells = put(cells, i, '.');
    else if (ahead === '~') return { path, state, result: 'splash', push: null };
    else if (ahead === '*') return { path, state: { cells, pos }, result: 'stop', push: null };
    else if (ahead === 'E' && !cells.includes('f')) return { path, state: { cells, pos }, result: 'exit', push: null };
    else if (TURNS[ahead]) [dx, dy] = DIRS[TURNS[ahead]];
    else if (ahead === 'O') {
      pos = map.tunnels[0] === i ? map.tunnels[1] : map.tunnels[0];
      path.push({ i: pos, warp: true });
    }
  }
}

// Breadth-first search: the shortest list of moves to the exit, or null if there is none.
export function solve(map, from = map.start, limit = 60000) {
  const key = s => s.pos + s.cells;
  const back = new Map([[key(from), null]]);
  const queue = [from];
  for (let q = 0; q < queue.length && q < limit; q++) {
    const here = queue[q];
    for (const dir of Object.keys(DIRS)) {
      const s = slide(map, here, dir);
      if (s.result === 'splash' || s.result === 'blocked') continue;
      if (s.result === 'exit') {
        const moves = [dir];
        for (let b = back.get(key(here)); b; b = back.get(b.prev)) moves.unshift(b.dir);
        return moves;
      }
      const k = key(s.state);
      if (!back.has(k)) {
        back.set(k, { dir, prev: key(here) });
        queue.push(s.state);
      }
    }
  }
  return null;
}
