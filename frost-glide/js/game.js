// Frost Glide: input, move history, and drawing the ice.
import { DIRS, parse, slide, solve } from './engine.js';
import { LEVELS } from './levels.js';

export const WIDTH = 420;
export const HEIGHT = 520;
const SPEED = 15; // cells per second
const SWIPE = 26;
const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right'
};
const ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

export class FrostGame {
  constructor(shell) {
    this.shell = shell;
  }

  start(i) {
    this.level = LEVELS[i];
    this.map = parse(this.level.map);
    const { w, h } = this.map;
    this.size = Math.min((WIDTH - 24) / w, (HEIGHT - 24) / h);
    this.ox = (WIDTH - this.size * w) / 2;
    this.oy = (HEIGHT - this.size * h) / 2;
    this.state = this.map.start;
    this.cells = [...this.state.cells]; // what is drawn; catches up with state as moves animate
    this.block = null; // a block in motion: { from, to, sunk, t }
    this.moves = 0;
    this.history = [];
    this.anim = null;
    this.queued = null;
    this.swipe = null;
    this.hint = null;
    this.hinted = false;
    this.bump = 0;
    this.splash = null;
    this.wonIn = 0;
    this.face = 'down';
    this.flakes = [];
    this._stat();
  }

  _stat() {
    this.shell.stat(`${this.moves} ${this.moves === 1 ? 'move' : 'moves'}, par ${this.level.par}`);
  }

  _center(i) {
    const x = i % this.map.w;
    const y = (i - x) / this.map.w;
    return [this.ox + (x + 0.5) * this.size, this.oy + (y + 0.5) * this.size];
  }

  move(dir) {
    if (this.wonIn) return;
    if (this.anim || this.block || this.splash) { this.queued = dir; return; }
    this.hint = null;
    this.face = dir;
    const s = slide(this.map, this.state, dir);
    if (s.result === 'blocked') {
      this.bump = 1;
      this.shell.sound.tone(150, { to: 110, dur: 0.08, type: 'triangle', vol: 0.15 });
      return;
    }
    this.moves += 1;
    this._stat();
    this.history.push(this.state);
    this.anim = { s, at: 0, k: 0 };
    if (s.path.length > 1) this.shell.sound.noise({ dur: Math.min(0.5, 0.08 * s.path.length), freq: 2600, vol: 0.1 });
  }

  undo() {
    if (this.wonIn || this.anim || this.block || this.splash || !this.history.length) return;
    // Undone moves come off the count, so experimenting is free.
    this.state = this.history.pop();
    this.cells = [...this.state.cells];
    this.moves -= 1;
    this.hint = null;
    this.queued = null;
    this._stat();
    this.shell.sound.tone(420, { to: 300, dur: 0.1, vol: 0.15 });
  }

  showHint() {
    if (this.wonIn || this.anim || this.block || this.splash) return;
    const moves = solve(this.map, this.state);
    if (!moves) { this.shell.tip('No way out from here. Undo a move.'); return; }
    this.hint = moves[0];
    this.hinted = true;
    this.shell.tip(`Go ${moves[0]}. ${moves.length} ${moves.length === 1 ? 'move' : 'moves'} to go.`);
  }

  pointer(type, p) {
    if (type === 'down') this.swipe = { x: p.x, y: p.y, used: false };
    if (type === 'cancel') this.swipe = null;
    if (!this.swipe) return;
    const dx = p.x - this.swipe.x;
    const dy = p.y - this.swipe.y;
    const toDir = (a, b) => (Math.abs(a) > Math.abs(b) ? (a > 0 ? 'right' : 'left') : (b > 0 ? 'down' : 'up'));
    if (type === 'move' && !this.swipe.used && Math.hypot(dx, dy) > SWIPE) {
      this.swipe.used = true;
      this.move(toDir(dx, dy));
    }
    if (type === 'up') {
      // A tap moves toward the side of the penguin you tapped.
      if (!this.swipe.used) {
        const [px, py] = this._center(this.state.pos);
        if (Math.hypot(p.x - px, p.y - py) > this.size * 0.5) this.move(toDir(p.x - px, p.y - py));
      }
      this.swipe = null;
    }
  }

  key(e, down) {
    const dir = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!dir) return false;
    if (down && !e.repeat) this.move(dir);
    return true;
  }

  _puff(i, color, n) {
    if (this.shell.reduced) return;
    const [x, y] = this._center(i);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.3;
      const v = 20 + Math.random() * 90;
      this.flakes.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5, color });
    }
  }

  update(dt) {
    const { sound } = this.shell;
    this.bump = Math.max(0, this.bump - dt * 6);
    for (const f of this.flakes) { f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt; }
    this.flakes = this.flakes.filter(f => f.life > 0);

    if (this.wonIn) {
      this.wonIn -= dt;
      if (this.wonIn <= 0) {
        this.wonIn = 0;
        const { par } = this.level;
        let count = this.moves <= par ? 3 : this.moves <= par + 3 ? 2 : 1;
        if (this.hinted) count = Math.min(count, 2);
        this.shell.win({
          stars: count,
          text: `${this.moves} moves, par ${par}${this.hinted ? ', with a hint' : ''}.`
        });
      }
      return;
    }
    if (this.splash) {
      this.splash.t += dt;
      if (this.splash.t > 0.6) { this.splash = null; this._runQueue(); }
      return;
    }
    if (this.block) {
      const b = this.block;
      b.t += (dt * SPEED) / Math.max(1, b.steps);
      if (b.t < 1) return;
      this.block = null;
      this.cells = [...this.state.cells];
      if (b.sunk) {
        sound.noise({ dur: 0.4, freq: 900, vol: 0.3 });
        sound.tone(500, { to: 750, dur: 0.18, vol: 0.16, delay: 0.08 });
        this._puff(b.to, '#ffffff', 18);
      } else sound.tone(170, { to: 120, dur: 0.08, type: 'triangle', vol: 0.2 });
      this._runQueue();
      return;
    }
    if (!this.anim) return;

    const a = this.anim;
    const { path } = a.s;
    a.at += dt * SPEED;
    while (a.k < a.at && a.k < path.length - 1) {
      // Coming out of a tunnel takes no travel time.
      if (path[a.k + 1].warp) a.at += 1;
      a.k += 1;
      const { i } = path[a.k];
      const left = path[a.k - 1].i;
      if (this.cells[left] === '%') {
        this.cells[left] = '~';
        sound.noise({ dur: 0.12, freq: 5000, vol: 0.16 });
        this._puff(left, '#ffffff', 5);
      }
      const c = this.cells[i];
      if (c === 'f') {
        this.cells[i] = '.';
        sound.tone(760, { to: 1140, dur: 0.12, vol: 0.22 });
        this._puff(i, '#ff8a4c', 10);
        if (!this.cells.includes('f')) sound.tone(980, { to: 1480, dur: 0.22, vol: 0.18, delay: 0.1 });
      } else if (c === 'O' && !path[a.k].warp) sound.tone(700, { to: 260, dur: 0.18, vol: 0.18 });
    }
    if (a.at < path.length - 1) return;

    this.anim = null;
    if (a.s.result === 'splash') {
      const cell = path[path.length - 1].i;
      sound.noise({ dur: 0.45, freq: 1300, vol: 0.35 });
      this._puff(cell, '#ffffff', 22);
      this.splash = { t: 0, i: cell };
      this.history.pop();
      this.cells = [...this.state.cells];
      this.queued = null;
      this.shell.tip('Splash! Back to where you were.');
      return;
    }
    this.state = a.s.state;
    if (a.s.push) {
      const { from, to, sunk } = a.s.push;
      this.cells[from] = '.';
      const gap = Math.abs(to - from);
      this.block = { from, to, sunk, t: 0, steps: gap >= this.map.w ? gap / this.map.w : gap };
      sound.tone(260, { to: 160, dur: 0.1, type: 'square', vol: 0.1 });
      this._puff(from, '#ffffff', 8);
      return;
    }
    this.cells = [...this.state.cells];
    if (a.s.result === 'exit') {
      this.wonIn = 0.55;
      this._puff(this.state.pos, '#ffffff', 26);
      return;
    }
    this._puff(this.state.pos, '#ffffff', 8);
    sound.tone(210, { to: 150, dur: 0.07, type: 'triangle', vol: 0.16 });
    this._runQueue();
  }

  _runQueue() {
    const next = this.queued;
    this.queued = null;
    if (next) this.move(next);
  }

  // ---- Drawing ------------------------------------------------------------
  _tile(ctx, c, i, t, at = this._center(i)) {
    const z = this.size;
    const [x, y] = at;
    const still = this.shell.reduced;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(z / 48, z / 48); // tiles are drawn on a 48-unit cell
    if (c === '#') {
      ctx.fillStyle = 'rgba(40,90,120,.22)';
      ctx.beginPath(); ctx.ellipse(1, 15, 21, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#6b8aa3';
      ctx.beginPath(); ctx.moveTo(-20, 16); ctx.lineTo(-17, -6); ctx.lineTo(-4, -18); ctx.lineTo(12, -15); ctx.lineTo(21, 2); ctx.lineTo(19, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4f6f8a';
      ctx.beginPath(); ctx.moveTo(4, 16); ctx.lineTo(8, -4); ctx.lineTo(21, 2); ctx.lineTo(19, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(-17, -6); ctx.lineTo(-4, -18); ctx.lineTo(12, -15); ctx.lineTo(18, -4); ctx.quadraticCurveTo(12, -8, 8, -3); ctx.quadraticCurveTo(2, -9, -3, -3); ctx.quadraticCurveTo(-10, -8, -17, -6); ctx.fill();
    } else if (c === '~') {
      ctx.fillStyle = '#2b86b5';
      ctx.beginPath(); ctx.roundRect(-22, -22, 44, 44, 15); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.65)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      const o = still ? 0 : Math.sin(t * 2 + i) * 3;
      for (const [wy, s] of [[-7, 1], [7, -1]]) {
        ctx.beginPath(); ctx.moveTo(-11 + o * s, wy); ctx.quadraticCurveTo(-5 + o * s, wy - 5, o * s, wy); ctx.quadraticCurveTo(5 + o * s, wy + 5, 11 + o * s, wy); ctx.stroke();
      }
    } else if (c === 'B') {
      ctx.fillStyle = 'rgba(30,80,110,.25)';
      ctx.beginPath(); ctx.roundRect(-20, -14, 42, 36, 8); ctx.fill();
      ctx.fillStyle = '#4aa3cf';
      ctx.beginPath(); ctx.roundRect(-21, -20, 42, 39, 7); ctx.fill();
      ctx.fillStyle = '#a5e0f7';
      ctx.beginPath(); ctx.roundRect(-21, -21, 42, 32, 7); ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-13, 2); ctx.lineTo(-3, -13); ctx.moveTo(-4, 3); ctx.lineTo(1, -4); ctx.stroke();
    } else if (c === '%') {
      ctx.fillStyle = '#b4dcec';
      ctx.beginPath(); ctx.roundRect(-22, -22, 44, 44, 7); ctx.fill();
      ctx.strokeStyle = '#3f8fb5';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-20, -9); ctx.lineTo(-7, -4); ctx.lineTo(-1, -15); ctx.lineTo(4, -21);
      ctx.moveTo(-7, -4); ctx.lineTo(-3, 8); ctx.lineTo(-12, 20);
      ctx.moveTo(-3, 8); ctx.lineTo(9, 4); ctx.lineTo(20, 11);
      ctx.moveTo(9, 4); ctx.lineTo(13, -8); ctx.lineTo(20, -11);
      ctx.stroke();
    } else if (c === '*') {
      ctx.fillStyle = 'rgba(70,120,150,.2)';
      ctx.beginPath(); ctx.roundRect(-21, -19, 42, 42, 16); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.roundRect(-21, -22, 42, 42, 16); ctx.fill();
      ctx.fillStyle = '#c9dde8';
      for (const [a, b] of [[-9, -8], [7, -10], [-2, 3], [11, 7], [-12, 9]]) { ctx.beginPath(); ctx.arc(a, b, 2, 0, 7); ctx.fill(); }
    } else if ('^v<>'.includes(c)) {
      ctx.rotate(ANGLE[{ '^': 'up', v: 'down', '<': 'left', '>': 'right' }[c]]);
      ctx.fillStyle = '#8fd0ea';
      ctx.beginPath(); ctx.roundRect(-21, -21, 42, 42, 10); ctx.fill();
      ctx.strokeStyle = '#17638a';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const o = still ? 0 : ((t * 12) % 6) - 3;
      for (const k of [-7, 5]) { ctx.beginPath(); ctx.moveTo(k - 4 + o, -9); ctx.lineTo(k + 5 + o, 0); ctx.lineTo(k - 4 + o, 9); ctx.stroke(); }
    } else if (c === 'O') {
      ctx.fillStyle = '#7a5cc4';
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill();
      ctx.fillStyle = '#2f2160';
      ctx.beginPath(); ctx.arc(0, 1, 14, 0, 7); ctx.fill();
      ctx.strokeStyle = '#c9b6ff';
      ctx.lineWidth = 2.5;
      const a = still ? 0 : t * 2;
      ctx.beginPath(); ctx.arc(0, 1, 8, a, a + 3.8); ctx.stroke();
    } else if (c === 'E') {
      const open = !this.cells.includes('f');
      ctx.fillStyle = open ? '#0f9b76' : '#9db8c7';
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, 7); ctx.fill();
      ctx.fillStyle = open ? '#063b34' : '#dbe8ef';
      ctx.beginPath(); ctx.arc(0, 1, 15.5, 0, 7); ctx.fill();
      if (open) {
        ctx.strokeStyle = '#0f9b76';
        ctx.lineWidth = 3;
        ctx.globalAlpha = still ? 0.4 : 0.6 - ((t * 0.8) % 1) * 0.6;
        ctx.beginPath(); ctx.arc(0, 0, 21 + (still ? 3 : ((t * 0.8) % 1) * 9), 0, 7); ctx.stroke();
      } else {
        ctx.fillStyle = '#55788d';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(this.cells.filter(x => x === 'f').length), 0, 2);
      }
    } else if (c === 'f') {
      ctx.translate(0, still ? 0 : Math.sin(t * 3 + i) * 2);
      ctx.fillStyle = '#f0672f';
      ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(17, -8); ctx.lineTo(17, 8); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-2, 0, 13, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffc29b';
      ctx.beginPath(); ctx.ellipse(-3, 3, 9, 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#23140c';
      ctx.beginPath(); ctx.arc(-9, -2, 1.8, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  _penguin(ctx, x, y, dir, sliding, grow = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale((this.size / 48) * grow, (this.size / 48) * grow);
    ctx.fillStyle = 'rgba(30,80,110,.25)';
    ctx.beginPath(); ctx.ellipse(0, 16, 14, 5, 0, 0, 7); ctx.fill();
    if (sliding) {
      // On its belly, head first.
      ctx.rotate(ANGLE[dir]);
      if (dir === 'left') ctx.scale(1, -1);
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath(); ctx.ellipse(-18, -6, 6, 3, 0, 0, 7); ctx.ellipse(-18, 6, 6, 3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#1d2b4a';
      ctx.beginPath(); ctx.ellipse(-2, 0, 18, 13, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-5, -13, 9, 3.5, 0.45, 0, 7); ctx.ellipse(-5, 13, 9, 3.5, -0.45, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(12, 0, 9.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath(); ctx.moveTo(20, -4); ctx.lineTo(28, 0); ctx.lineTo(20, 4); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(14, -4.5, 2.6, 0, 7); ctx.arc(14, 4.5, 2.6, 0, 7); ctx.fill();
    } else {
      const look = { left: -3, right: 3 }[dir] || 0;
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath(); ctx.ellipse(-6, 17, 6, 3, 0, 0, 7); ctx.ellipse(6, 17, 6, 3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#1d2b4a';
      ctx.beginPath(); ctx.ellipse(-13, 4, 4, 9, 0.35, 0, 7); ctx.ellipse(13, 4, 4, 9, -0.35, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 18, 0, 0, 7); ctx.fill();
      if (dir !== 'up') {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.ellipse(look * 0.6, 6, 9.5, 11, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(-4 + look, -7, 4.4, 0, 7); ctx.arc(4 + look, -7, 4.4, 0, 7); ctx.fill();
        ctx.fillStyle = '#1d2b4a';
        ctx.beginPath(); ctx.arc(-3.5 + look * 1.3, -7, 2, 0, 7); ctx.arc(3.5 + look * 1.3, -7, 2, 0, 7); ctx.fill();
        ctx.fillStyle = '#ff9a2e';
        ctx.beginPath(); ctx.moveTo(-3.5 + look, -4); ctx.lineTo(3.5 + look, -4); ctx.lineTo(look * 1.6, 1.5); ctx.fill();
      }
    }
    ctx.restore();
  }

  render(ctx, t) {
    const { w, h } = this.map;
    const { cells } = this;
    const z = this.size;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    // The ice sheet, with a thick edge underneath.
    ctx.fillStyle = '#8dbdd3';
    ctx.beginPath(); ctx.roundRect(this.ox - 8, this.oy - 2, w * z + 16, h * z + 14, 20); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.roundRect(this.ox - 8, this.oy - 8, w * z + 16, h * z + 14, 20); ctx.fill();
    cells.forEach((c, i) => {
      const x = i % w;
      const y = (i - x) / w;
      ctx.fillStyle = (x + y) % 2 ? '#cfe8f2' : '#dcf0f7';
      ctx.beginPath(); ctx.roundRect(this.ox + x * z + 0.75, this.oy + y * z + 0.75, z - 1.5, z - 1.5, 7); ctx.fill();
    });
    cells.forEach((c, i) => this._tile(ctx, c, i, t));
    if (this.block) {
      const [ax, ay] = this._center(this.block.from);
      const [bx, by] = this._center(this.block.to);
      const f = Math.min(1, this.block.t);
      this._tile(ctx, 'B', this.block.from, t, [ax + (bx - ax) * f, ay + (by - ay) * f]);
    }

    let [px, py] = this._center(this.state.pos);
    if (this.anim) {
      const { path } = this.anim.s;
      const k = Math.min(this.anim.k, path.length - 1);
      const from = path[Math.max(0, k - 1)].i;
      const to = path[k].i;
      const f = path[k].warp ? 1 : Math.min(1, Math.max(0, this.anim.at - (k - 1)));
      const [ax, ay] = this._center(from);
      const [bx, by] = this._center(to);
      px = ax + (bx - ax) * f;
      py = ay + (by - ay) * f;
      const heading = from === to || path[k].warp ? this.face
        : Math.abs(bx - ax) > Math.abs(by - ay) ? (bx > ax ? 'right' : 'left') : (by > ay ? 'down' : 'up');
      this.face = heading;
      this._penguin(ctx, px, py, heading, true);
    } else if (this.splash) {
      const [sx, sy] = this._center(this.splash.i);
      const f = this.splash.t / 0.6;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 1 - f;
      ctx.beginPath(); ctx.arc(sx, sy, z * 0.7 * f, 0, 7); ctx.stroke();
      ctx.globalAlpha = f;
      this._penguin(ctx, px, py, 'down', false, 0.6 + f * 0.4);
      ctx.globalAlpha = 1;
    } else if (this.wonIn) {
      this._penguin(ctx, px, py, 'down', false, Math.max(0.05, this.wonIn / 0.55));
    } else {
      const [dx, dy] = DIRS[this.face];
      this._penguin(ctx, px + dx * this.bump * 5, py + dy * this.bump * 5, this.face, false);
      if (this.hint) {
        const o = this.shell.reduced ? 0 : Math.sin(t * 7) * 4;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ANGLE[this.hint]);
        ctx.fillStyle = '#e0483f';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(z * 0.62 + o, -11); ctx.lineTo(z * 0.62 + 18 + o, 0); ctx.lineTo(z * 0.62 + o, 11); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.restore();
      }
    }
    for (const f of this.flakes) {
      ctx.globalAlpha = Math.max(0, f.life / 0.5);
      ctx.fillStyle = f.color;
      ctx.beginPath(); ctx.arc(f.x, f.y, 2.6, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
