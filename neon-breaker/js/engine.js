// Rules for Neon Breaker. No DOM: the game reads state and `events` to draw and play sound.
//
// Waves of critters descend toward the line. Balls, sparks, lightning and turret shots destroy
// them; they drop shards; enough shards means picking an upgrade (`pending` is set and the
// game calls choose()). A dropped ball only costs time. A critter crossing the line costs hull.
import { PERKS } from './perks.js';

export const WIDTH = 420;
export const HEIGHT = 600;
export const STEP = 1 / 120;
export const BALL_R = 6.5;
export const PADDLE_Y = 552;
export const PADDLE_H = 13;
export const LINE = 508;
export const HULL = 3;
export const SPARK_R = 27;
const PITCH_X = 38;
const PITCH_Y = 26;
const BLOCK_W = 34;
const BLOCK_H = 22;
const LEFT = 21;
const PADDLE_W = 84;
const KEY_SPEED = 680;
const PUNCH = 2; // kills a ball goes straight through after each paddle hit

// hp scales with the level; xp is how many shards drop.
export const KINDS = {
  a: { name: 'grunt', hp: 1, xp: 1 },
  b: { name: 'brute', hp: 3, xp: 2 },
  '#': { name: 'tank', hp: 7, xp: 4 },
  '*': { name: 'bomb', hp: 1, xp: 1 },
  s: { name: 'shooter', hp: 2, xp: 2 },
  r: { name: 'runner', hp: 1, xp: 1 },
  p: { name: 'splitter', hp: 2, xp: 1 },
  m: { name: 'mini', hp: 1, xp: 1 },
  h: { name: 'healer', hp: 2, xp: 2 }
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Engine {
  constructor(level, index, pool, rng = Math.random) {
    Object.assign(this, { level, index, pool, rng });
    this.time = 0;
    this.hull = HULL;
    this.result = null; // 'won' | 'lost'
    this.events = [];
    this.perks = {};
    this.pending = null; // upgrade choices waiting for the player
    this.xp = 0;
    this.need = 6;
    this.picks = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.kills = 0;
    this.charge = 0;
    this.drive = 0;
    this.paddle = { x: WIDTH / 2, w: PADDLE_W };
    this.dir = 0;
    this.zapped = 0;
    this.blocks = [];
    this.bosses = [];
    this.balls = [];
    this.serveIn = [0.4, 0.9];
    this.shards = [];
    this.shots = [];
    this.bolts = [];
    this.blasts = [];
    this.wave = 0;
    this.waveAge = 0;
    this.waveSize = 0;
    this.hits = 0;
    this.turretIn = 1;
    this.netIn = 0;
    // Later levels open with a few picks, so there is a build from the first wave.
    this.bonus = level.picks || 0;
    if (this.bonus) this._offer();
    this._nextWave();
  }

  has(k) { return this.perks[k] || 0; }
  get waves() { return this.level.waves.length; }
  get driveTime() { return 5 + this.has('drive') * 1.5; }

  _emit(type, x, y, extra) { this.events.push({ type, x, y, ...extra }); }

  _spawn(kind, x, y, extra = {}) {
    // Later waves are tougher, to keep pace with the player's upgrades.
    const hp = Math.max(1, Math.round(KINDS[kind].hp * this.level.hp * (1 + this.wave * 0.07)));
    const w = kind === 'm' ? 17 : BLOCK_W;
    const b = { kind, x, x0: x, y, w, h: kind === 'm' ? 17 : BLOCK_H, hp, max: hp, hit: 0, enter: 0, cool: 0, timer: 2 + this.rng() * 4, seed: this.rng() * 6, ...extra };
    this.blocks.push(b);
    return b;
  }

  _nextWave() {
    const w = this.level.waves[this.wave];
    this.wave += 1;
    this.waveAge = 0;
    if (w.boss) {
      w.boss.forEach((spec, i) => this.bosses.push({
        ...spec, max: spec.hp, w: spec.w || 116, h: spec.h || 58, x: WIDTH / 2, y: -60, home: 96 + i * 82,
        phase: i * Math.PI, fire: 2.5 + i, summonIn: 5 + i * 3, hit: 0
      }));
      this.waveSize = 0;
      this._emit('boss', WIDTH / 2, 100, { name: this.level.name });
      return;
    }
    const drop = w.length * PITCH_Y + 26;
    w.forEach((row, r) => [...row].forEach((c, col) => {
      if (c !== '.') this._spawn(c, LEFT + col * PITCH_X, r * PITCH_Y - w.length * PITCH_Y, { enter: drop, row: r });
    }));
    this.waveSize = this.blocks.length;
    this._emit('wave', WIDTH / 2, 60);
  }

  movePaddle(x) {
    const half = this.paddle.w / 2;
    this.paddle.x = clamp(x, half, WIDTH - half);
  }

  overdrive() {
    if (this.charge < 100 || this.drive > 0 || this.result) return false;
    this.charge = 0;
    this.drive = this.driveTime;
    this._emit('drive', this.paddle.x, PADDLE_Y);
    return true;
  }

  choose(i) {
    const k = this.pending[i];
    this.pending = null;
    if (k === 'repair') this.hull = Math.min(HULL, this.hull + 1);
    else this.perks[k] = this.has(k) + 1;
    if (k === 'ball') this.serveIn.push(0.2);
    if (this.bonus > 0 && (this.bonus -= 1) > 0) this._offer();
  }

  _offer() {
    const open = this.pool.filter(k => this.has(k) < PERKS[k].max);
    const picks = [];
    // Bias toward deepening what the player already has, so builds come together.
    while (picks.length < 3 && open.length) {
      const weights = open.map(k => (this.has(k) ? 1.6 : 1));
      let roll = this.rng() * weights.reduce((a, b) => a + b, 0);
      let i = 0;
      while ((roll -= weights[i]) > 0 && i < open.length - 1) i++;
      picks.push(open.splice(i, 1)[0]);
    }
    if (this.hull < HULL && (picks.length < 3 || this.rng() < 0.45)) picks[Math.min(2, picks.length)] = 'repair';
    if (picks.length) this.pending = picks;
  }

  // ---- Damage -------------------------------------------------------------
  _hurt(b, amount, crit = false) {
    if (b.hp <= 0) return;
    b.hp -= amount;
    b.hit = 1;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    if (b.hp > 0) { this._emit('hit', cx, cy, { amount, crit }); return; }
    this.blocks.splice(this.blocks.indexOf(b), 1);
    this.kills += 1;
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (!this.drive) this.charge = Math.min(100, this.charge + 2.4 + this.has('drive') * 0.9);
    this._emit('kill', cx, cy, { kind: b.kind, crit });
    for (let i = 0; i < KINDS[b.kind].xp; i++) {
      this.shards.push({ x: cx, y: cy, vx: (this.rng() - 0.5) * 90, vy: -40 - this.rng() * 60 });
    }
    if (b.kind === '*') this._blast(cx, cy, 74, 3 + this.has('power'));
    else if (this.rng() < this.has('blast') * 0.2) this._blast(cx, cy, 56, 1 + this.has('power'));
    if (b.kind === 'p') {
      for (const d of [-10, 10]) this._spawn('m', clamp(cx + d - 8, 6, WIDTH - 23), b.y + 3, { enter: b.enter });
    }
  }

  _hurtBoss(o, amount, crit = false) {
    if (o.hp <= 0) return;
    o.hp -= amount;
    o.hit = 1;
    this.charge = this.drive ? 0 : Math.min(100, this.charge + 1.4);
    this._emit('bossHit', o.x, o.y, { amount, crit });
    if (this.rng() < 0.3) this.shards.push({ x: o.x, y: o.y + 20, vx: (this.rng() - 0.5) * 160, vy: -60 });
    if (o.hp <= 0) {
      this.bosses.splice(this.bosses.indexOf(o), 1);
      this._emit('bossDown', o.x, o.y);
      if (!this.bosses.length) this.bolts = [];
    }
  }

  _blast(x, y, r, dmg) { this.blasts.push({ x, y, r, dmg, t: 0.07 }); }

  _lightning(x, y, n) {
    const path = [[x, y]];
    const done = new Set();
    let [cx, cy] = [x, y];
    for (let i = 0; i < n; i++) {
      let best = null;
      let bd = 135 * 135;
      for (const b of this.blocks) {
        if (done.has(b) || b.y < -10) continue;
        const d = (b.x + b.w / 2 - cx) ** 2 + (b.y + b.h / 2 - cy) ** 2;
        if (d < bd && d > 1) { best = b; bd = d; }
      }
      if (!best) break;
      done.add(best);
      cx = best.x + best.w / 2;
      cy = best.y + best.h / 2;
      path.push([cx, cy]);
    }
    if (path.length < 2) return;
    this._emit('arc', x, y, { path });
    for (const b of done) this._hurt(b, 1 + this.has('power'));
  }

  _ballDamage() {
    const crit = this.rng() < this.has('crit') * 0.15;
    return [(1 + this.has('power')) * (crit ? 3 : 1) * (this.drive ? 3 : 1), crit];
  }

  // ---- Movement -----------------------------------------------------------
  // Contact between a ball and a box: returns the surface normal and overlap, or null.
  _touch(ball, x, y, w, h) {
    const dx = ball.x - clamp(ball.x, x, x + w);
    const dy = ball.y - clamp(ball.y, y, y + h);
    const d2 = dx * dx + dy * dy;
    if (d2 >= BALL_R * BALL_R) return null;
    if (d2 === 0) return ball.y < y + h / 2 ? { nx: 0, ny: -1, over: ball.y - y + BALL_R } : { nx: 0, ny: 1, over: y + h - ball.y + BALL_R };
    const d = Math.sqrt(d2);
    return { nx: dx / d, ny: dy / d, over: BALL_R - d };
  }

  _reflect(ball, c) {
    const dot = ball.vx * c.nx + ball.vy * c.ny;
    if (dot < 0) { ball.vx -= 2 * dot * c.nx; ball.vy -= 2 * dot * c.ny; }
    ball.x += c.nx * c.over;
    ball.y += c.ny * c.over;
  }

  _countHit(x, y) {
    this.hits += 1;
    if (this.has('bolt') && this.hits % 4 === 0) this._lightning(x, y, this.has('bolt') + 1);
  }

  _moveBall(ball, speed) {
    ball.x += ball.vx * speed * STEP;
    ball.y += ball.vy * speed * STEP;
    if (ball.x < BALL_R) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); }
    if (ball.x > WIDTH - BALL_R) { ball.x = WIDTH - BALL_R; ball.vx = -Math.abs(ball.vx); }
    if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); }

    let best = null;
    let contact = null;
    for (const b of this.blocks) {
      if (Math.abs(b.y + 11 - ball.y) > 22 || Math.abs(b.x + 17 - ball.x) > 30 || ball.last === b) continue;
      const c = this._touch(ball, b.x, b.y, b.w, b.h);
      if (c && (!contact || c.over > contact.over)) { best = b; contact = c; }
    }
    if (ball.last && !this._touch(ball, ball.last.x, ball.last.y, ball.last.w, ball.last.h)) ball.last = null;
    if (best) {
      const [dmg, crit] = this._ballDamage();
      this._hurt(best, dmg, crit);
      this._countHit(ball.x, ball.y);
      const through = this.drive > 0 || (best.hp <= 0 && (this.has('pierce') || ball.punch-- > 0));
      if (through) ball.last = best; else this._reflect(ball, contact);
    }
    for (const o of [...this.bosses]) {
      const c = this._touch(ball, o.x - o.w / 2, o.y - o.h / 2, o.w, o.h);
      if (!c) continue;
      this._reflect(ball, c);
      const [dmg, crit] = this._ballDamage();
      this._hurtBoss(o, dmg, crit);
      this._countHit(ball.x, ball.y);
    }

    const p = this.paddle;
    if (ball.vy > 0 && ball.y > PADDLE_Y - BALL_R && ball.y < PADDLE_Y + PADDLE_H && Math.abs(ball.x - p.x) < p.w / 2 + BALL_R) {
      const a = clamp((ball.x - p.x) / (p.w / 2), -1, 1) * 1.02;
      ball.vx = Math.sin(a);
      ball.vy = -Math.cos(a);
      ball.y = PADDLE_Y - BALL_R;
      ball.last = null;
      ball.punch = PUNCH;
      this._emit('paddle', ball.x, ball.y);
    } else if (ball.vy > 0 && ball.y > HEIGHT - 12 && this.has('net') && this.netIn <= 0) {
      this.netIn = [14, 9, 5][this.has('net') - 1];
      ball.vy = -Math.abs(ball.vy);
      this._emit('net', ball.x, HEIGHT - 10);
    }
    if (Math.abs(ball.vy) < 0.3) ball.vy = ball.vy < 0 ? -0.3 : 0.3;
    const n = Math.hypot(ball.vx, ball.vy);
    ball.vx /= n;
    ball.vy /= n;
  }

  _breach() {
    this.hull -= 1;
    this.combo = 0;
    this._emit('breach', WIDTH / 2, LINE);
    // The shockwave clears whatever else is about to cross.
    this.blocks = this.blocks.filter(b => b.y < LINE - 130);
    if (this.hull <= 0) this.result = 'lost';
  }

  step() {
    if (this.result || this.pending) return;
    this.time += STEP;
    this.waveAge += STEP;
    this.drive = Math.max(0, this.drive - STEP);
    this.netIn = Math.max(0, this.netIn - STEP);
    this.zapped = Math.max(0, this.zapped - STEP);
    const p = this.paddle;
    p.w += (PADDLE_W * (1 + this.has('wide') * 0.25) * (this.zapped ? 0.6 : 1) - p.w) * 0.1;
    this.movePaddle(p.x + this.dir * KEY_SPEED * STEP);

    // Balls serve themselves; there is never a dead moment waiting for a tap.
    this.serveIn = this.serveIn.map(t => t - STEP).filter(t => {
      if (t > 0) return true;
      const a = (this.rng() - 0.5) * 0.9;
      this.balls.push({ x: p.x, y: PADDLE_Y - BALL_R, vx: Math.sin(a), vy: -Math.cos(a), last: null, punch: PUNCH });
      this._emit('launch', p.x, PADDLE_Y);
      return false;
    });
    const speed = (430 + this.index * 3 + Math.min(60, this.combo * 1.2)) * (this.drive ? 1.3 : 1);
    for (const ball of this.balls) this._moveBall(ball, speed);
    this.balls = this.balls.filter(b => {
      if (b.y < HEIGHT + 14) return true;
      this.serveIn.push(1);
      if (!this.balls.some(o => o !== b && o.y < HEIGHT)) this.combo = 0;
      this._emit('drop', b.x, HEIGHT);
      return false;
    });

    // Critters
    const last = this.wave >= this.waves && !this.bosses.length;
    const panic = last && this.blocks.length <= 3;
    const pace = this.level.pace * (1 - this.has('drag') * 0.14);
    for (const b of [...this.blocks]) {
      b.hit = Math.max(0, b.hit - STEP * 6);
      b.cool -= STEP;
      if (b.enter > 0) {
        const d = Math.min(b.enter, 230 * STEP);
        b.enter -= d;
        b.y += d;
        continue;
      }
      b.y += pace * STEP * (b.kind === 'r' ? 2.8 : 1) * (panic ? 5 : 1);
      if (b.kind === 'r') b.x = clamp(b.x0 + Math.sin(this.time * 2.4 + b.seed) * 16, 4, WIDTH - 38);
      if (b.kind === 's' && (b.timer -= STEP) <= 0) {
        b.timer = 4.5 + this.rng() * 3;
        this._bolt(b.x + b.w / 2, b.y + b.h, p.x, 190);
      }
      if (b.kind === 'h' && (b.timer -= STEP) <= 0) {
        b.timer = 3.5;
        const near = this.blocks.filter(o => o !== b && o.hp < o.max && Math.hypot(o.x - b.x, o.y - b.y) < 82);
        near.forEach(o => { o.hp += 1; });
        if (near.length) this._emit('heal', b.x + b.w / 2, b.y + b.h / 2);
      }
      if (b.y + b.h > LINE) { this._breach(); break; }
    }
    if (this.result) return;

    // Sparks around each ball
    const n = this.has('sparks') ? this.has('sparks') + 1 : 0;
    if (n) {
      for (const ball of this.balls) {
        for (let i = 0; i < n; i++) {
          const a = this.time * 7 + (i / n) * Math.PI * 2;
          const x = ball.x + Math.cos(a) * SPARK_R;
          const y = ball.y + Math.sin(a) * SPARK_R;
          const b = this.blocks.find(o => o.cool <= 0 && x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h);
          if (b) { b.cool = 0.3; this._hurt(b, 1); }
          const o = this.bosses.find(v => (v.cool || 0) < this.time && Math.abs(x - v.x) < v.w / 2 && Math.abs(y - v.y) < v.h / 2);
          if (o) { o.cool = this.time + 0.3; this._hurtBoss(o, 1); }
        }
      }
    }

    for (const b of this.blasts) b.t -= STEP;
    const due = this.blasts.filter(b => b.t <= 0);
    this.blasts = this.blasts.filter(b => b.t > 0);
    for (const e of due) {
      this._emit('boom', e.x, e.y, { r: e.r });
      for (const b of [...this.blocks]) {
        if (Math.hypot(b.x + b.w / 2 - e.x, b.y + b.h / 2 - e.y) < e.r) this._hurt(b, e.dmg);
      }
    }

    if (this.has('turret') && (this.turretIn -= STEP) <= 0) {
      this.turretIn = [0.85, 0.5, 0.28][this.has('turret') - 1];
      this.shots.push({ x: p.x, y: PADDLE_Y - 4 });
      this._emit('shoot', p.x, PADDLE_Y);
    }
    this.shots = this.shots.filter(s => {
      s.y -= 560 * STEP;
      const b = this.blocks.find(o => s.x > o.x - 2 && s.x < o.x + o.w + 2 && s.y > o.y && s.y < o.y + o.h);
      if (b) { this._hurt(b, 1); return false; }
      const o = this.bosses.find(v => Math.abs(s.x - v.x) < v.w / 2 && Math.abs(s.y - v.y) < v.h / 2);
      if (o) { this._hurtBoss(o, 1); return false; }
      return s.y > -10;
    });

    const pull = [0, 170, 900][this.has('magnet')];
    this.shards = this.shards.filter(s => {
      const dx = p.x - s.x;
      const dy = PADDLE_Y - s.y;
      const d = Math.hypot(dx, dy);
      if (d < pull) { s.vx += (dx / d) * 1500 * STEP; s.vy += (dy / d) * 1500 * STEP; s.vx *= 0.985; s.vy *= 0.985; } else { s.vy = Math.min(150, s.vy + 260 * STEP); s.vx *= 0.99; }
      s.x = clamp(s.x + s.vx * STEP, 4, WIDTH - 4);
      s.y += s.vy * STEP;
      if (s.y > PADDLE_Y - 12 && s.y < PADDLE_Y + 22 && Math.abs(s.x - p.x) < p.w / 2 + 14) {
        this.xp += 1;
        this._emit('shard', s.x, PADDLE_Y);
        return false;
      }
      return s.y < HEIGHT + 10;
    });

    this._moveBosses(p);
    this.bolts = this.bolts.filter(b => {
      b.x += b.vx * STEP;
      b.y += b.vy * STEP;
      if (b.y > PADDLE_Y - 6 && b.y < PADDLE_Y + 16 && Math.abs(b.x - p.x) < p.w / 2 + 5) {
        this.zapped = 3;
        this._emit('zap', b.x, PADDLE_Y);
        return false;
      }
      return b.y < HEIGHT + 20 && b.x > -20 && b.x < WIDTH + 20;
    });

    if (this.wave < this.waves) {
      const thin = this.blocks.length <= this.waveSize * 0.3;
      if (!this.bosses.length && ((thin && this.waveAge > 2) || this.waveAge > 24)) this._nextWave();
    } else if (!this.blocks.length && !this.bosses.length) {
      this.result = 'won';
      return;
    }
    if (this.xp >= this.need) {
      this.xp -= this.need;
      this.picks += 1;
      this.need = 6 + this.picks * 6;
      this._emit('levelUp', p.x, PADDLE_Y);
      this._offer();
    }
  }

  _bolt(x, y, tx, v) {
    const a = Math.atan2(PADDLE_Y - y, tx - x);
    this.bolts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v });
    this._emit('bolt', x, y);
  }

  _moveBosses(p) {
    for (const o of this.bosses) {
      const rage = o.hp < o.max / 2 ? 1.45 : 1;
      o.hit = Math.max(0, o.hit - STEP * 6);
      o.y += (o.home - o.y) * 0.02;
      o.phase += STEP * 0.85 * rage;
      o.x = WIDTH / 2 + Math.sin(o.phase) * (WIDTH / 2 - o.w / 2 - 12);
      if ((o.fire -= STEP * rage) <= 0) {
        o.fire = 2.6;
        const spread = o.spread || 1;
        for (let i = 0; i < spread; i++) this._bolt(o.x, o.y + o.h / 2, p.x + (i - (spread - 1) / 2) * 130, 215);
      }
      if ((o.summonIn -= STEP * rage) <= 0) {
        o.summonIn = 9;
        [...o.summon].forEach((c, col) => {
          if (c !== '.') this._spawn(c, LEFT + col * PITCH_X, o.y + 44, { enter: 60 });
        });
        this._emit('summon', o.x, o.y);
      }
    }
  }
}
