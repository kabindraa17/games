// Brick breaker rules. No DOM: the game reads state and `events` to draw and play sound.
export const WIDTH = 420;
export const HEIGHT = 600;
export const STEP = 1 / 120;
export const BRICK_W = 40;
export const BRICK_H = 20;
export const BALL_R = 6;
export const PADDLE_Y = 556;
export const PADDLE_H = 13;
export const LIVES = 3;
const LEFT = 10;
const TOP = 44;
const PADDLE_W = 78;
const KEY_SPEED = 560;
const STALL_TIME = 8;

export const POWERS = {
  wide: { letter: 'W', time: 14 },
  multi: { letter: 'M' },
  laser: { letter: 'L', time: 7 },
  slow: { letter: 'S', time: 9 },
  shield: { letter: 'B' }
};
const POWER_BAG = ['wide', 'wide', 'wide', 'multi', 'multi', 'multi', 'laser', 'laser', 'slow', 'slow', 'shield', 'shield'];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Engine {
  constructor(level, index, rng = Math.random) {
    this.rng = rng;
    this.level = level;
    this.time = 0;
    this.lives = LIVES;
    this.result = null; // 'won' | 'lost'
    this.events = [];
    this.bricks = [];
    level.map.forEach((row, r) => [...row].forEach((c, col) => {
      if (c === '.') return;
      const hp = { '#': Infinity, '*': 1, '?': 1 }[c] || Number(c);
      this.bricks.push({
        x0: LEFT + col * BRICK_W, x: LEFT + col * BRICK_W, y: TOP + r * BRICK_H,
        type: c, hp, max: hp, row: r, hit: 0
      });
    }));
    this.boss = level.boss ? { x: WIDTH / 2, y: 92, w: 116, h: 58, hp: level.boss, max: level.boss, fire: 3, hit: 0 } : null;
    this.baseSpeed = 325 + index * 6;
    this.paddle = { x: WIDTH / 2, w: PADDLE_W };
    this.dir = 0; // keyboard: -1, 0, 1
    this.powers = {}; // name -> seconds left
    this.shield = false;
    this.zapped = 0;
    this.drops = [];
    this.shots = [];
    this.bolts = [];
    this.fuses = [];
    this.shotIn = 0;
    this.idle = 0;
    this.rally = 0;
    this._serve();
  }

  get left() {
    return this.bricks.filter(b => b.hp !== Infinity).length;
  }

  _serve() {
    this.balls = [{ x: this.paddle.x, y: PADDLE_Y - BALL_R, vx: 0, vy: 0, held: true }];
    this.rally = 0;
    this.idle = 0;
  }

  launchBall() {
    const b = this.balls.find(ball => ball.held);
    if (!b) return false;
    b.held = false;
    const a = (this.rng() - 0.5) * 0.7;
    b.vx = Math.sin(a);
    b.vy = -Math.cos(a);
    this.events.push({ type: 'launch' });
    return true;
  }

  movePaddle(x) {
    const half = this.paddle.w / 2;
    this.paddle.x = clamp(x, half, WIDTH - half);
  }

  _speed() {
    const ramp = Math.min(80, this.rally * 3);
    return (this.baseSpeed + ramp) * (this.powers.slow ? 0.68 : 1);
  }

  _damage(brick, amount = 1) {
    brick.hit = 1;
    if (brick.hp === Infinity) { this.events.push({ type: 'clang', x: brick.x + 20, y: brick.y + 10 }); return; }
    if (brick.hp <= 0) return;
    this.idle = 0;
    brick.hp -= amount;
    if (brick.hp > 0) { this.events.push({ type: 'crack', x: brick.x + 20, y: brick.y + 10 }); return; }
    this.bricks.splice(this.bricks.indexOf(brick), 1);
    this.events.push({ type: brick.type === '*' ? 'boom' : 'break', x: brick.x + 20, y: brick.y + 10, brick });
    if (brick.type === '*') this.fuses.push({ x: brick.x, y: brick.y, t: 0.07 });
    const chance = brick.type === '?' ? 1 : 0.13;
    if (this.drops.length < 3 && this.rng() < chance) this._drop(brick.x + 20, brick.y + 10);
  }

  _drop(x, y) {
    this.drops.push({ x, y, kind: POWER_BAG[Math.floor(this.rng() * POWER_BAG.length)] });
  }

  _hitBoss() {
    const b = this.boss;
    b.hp -= 1;
    b.hit = 1;
    this.idle = 0;
    this.events.push({ type: 'bossHit', x: b.x, y: b.y });
    if (b.hp > 0 && b.hp % 8 === 0) this._drop(b.x, b.y + b.h / 2);
    if (b.hp <= 0) {
      this.events.push({ type: 'bossDown', x: b.x, y: b.y });
      this.boss = null;
      this.bolts = [];
    }
  }

  _grant(kind) {
    this.events.push({ type: 'power', kind, x: this.paddle.x, y: PADDLE_Y });
    if (kind === 'shield') this.shield = true;
    else if (kind === 'multi') {
      const extra = [];
      for (const b of this.balls) {
        if (b.held || this.balls.length + extra.length >= 8) continue;
        const a = Math.atan2(b.vy, b.vx);
        for (const d of [-0.4, 0.4]) extra.push({ x: b.x, y: b.y, vx: Math.cos(a + d), vy: Math.sin(a + d), held: false });
      }
      this.balls.push(...extra);
    } else this.powers[kind] = POWERS[kind].time;
  }

  // Bounce a ball off a box. Returns true on contact.
  _bounce(ball, x, y, w, h) {
    const nx = ball.x - clamp(ball.x, x, x + w);
    const ny = ball.y - clamp(ball.y, y, y + h);
    const d2 = nx * nx + ny * ny;
    if (d2 >= BALL_R * BALL_R) return false;
    if (d2 > 0) {
      const d = Math.sqrt(d2);
      const [ux, uy] = [nx / d, ny / d];
      const dot = ball.vx * ux + ball.vy * uy;
      if (dot < 0) { ball.vx -= 2 * dot * ux; ball.vy -= 2 * dot * uy; }
      ball.x += ux * (BALL_R - d);
      ball.y += uy * (BALL_R - d);
    } else {
      // Centre is inside (a moving row caught it): push out of the nearest face.
      const up = ball.y - y;
      const down = y + h - ball.y;
      if (up < down) { ball.y = y - BALL_R; ball.vy = -Math.abs(ball.vy); }
      else { ball.y = y + h + BALL_R; ball.vy = Math.abs(ball.vy); }
    }
    return true;
  }

  _moveBall(ball, speed) {
    ball.x += ball.vx * speed * STEP;
    ball.y += ball.vy * speed * STEP;
    if (ball.x < BALL_R) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); this.events.push({ type: 'wall' }); }
    if (ball.x > WIDTH - BALL_R) { ball.x = WIDTH - BALL_R; ball.vx = -Math.abs(ball.vx); this.events.push({ type: 'wall' }); }
    if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); this.events.push({ type: 'wall' }); }

    // Only the closest brick counts, so seams between bricks don't deflect the ball.
    let best = null;
    let bestD = BALL_R * BALL_R;
    for (const b of this.bricks) {
      if (Math.abs(b.y + 10 - ball.y) > 20 || Math.abs(b.x + 20 - ball.x) > 30) continue;
      const dx = ball.x - clamp(ball.x, b.x, b.x + BRICK_W);
      const dy = ball.y - clamp(ball.y, b.y, b.y + BRICK_H);
      const d = dx * dx + dy * dy;
      if (d < bestD) { best = b; bestD = d; }
    }
    if (best && this._bounce(ball, best.x, best.y, BRICK_W, BRICK_H)) this._damage(best);
    const boss = this.boss;
    if (boss && this._bounce(ball, boss.x - boss.w / 2, boss.y - boss.h / 2, boss.w, boss.h)) this._hitBoss();

    const p = this.paddle;
    if (ball.vy > 0 && ball.y > PADDLE_Y - BALL_R && ball.y < PADDLE_Y + PADDLE_H && Math.abs(ball.x - p.x) < p.w / 2 + BALL_R) {
      // Where it lands on the paddle decides the angle.
      const a = clamp((ball.x - p.x) / (p.w / 2), -1, 1) * 1.05;
      ball.vx = Math.sin(a);
      ball.vy = -Math.cos(a);
      ball.y = PADDLE_Y - BALL_R;
      this.rally += 1;
      this.events.push({ type: 'paddle' });
      if (this.idle > STALL_TIME) { this.idle = 0; this._grant('laser'); }
    } else if (this.shield && ball.vy > 0 && ball.y > HEIGHT - 12) {
      this.shield = false;
      ball.vy = -Math.abs(ball.vy);
      this.events.push({ type: 'shield' });
    }
    // Never let the path get too flat, and keep the direction a unit vector.
    if (Math.abs(ball.vy) < 0.26) ball.vy = ball.vy < 0 ? -0.26 : 0.26;
    const n = Math.hypot(ball.vx, ball.vy);
    ball.vx /= n;
    ball.vy /= n;
  }

  step() {
    if (this.result) return;
    this.time += STEP;
    const p = this.paddle;
    const target = PADDLE_W * (this.powers.wide ? 1.55 : 1) * (this.zapped > 0 ? 0.6 : 1);
    p.w += (target - p.w) * 0.12;
    this.movePaddle(p.x + this.dir * KEY_SPEED * STEP);
    this.zapped = Math.max(0, this.zapped - STEP);
    for (const k of Object.keys(this.powers)) if ((this.powers[k] -= STEP) <= 0) delete this.powers[k];

    const { sway } = this.level;
    for (const b of this.bricks) {
      b.hit = Math.max(0, b.hit - STEP * 6);
      if (sway) b.x = b.x0 + Math.sin(this.time * sway.speed + (sway.alternate && b.row % 2 ? Math.PI : 0)) * sway.by;
    }

    if (this.balls.some(b => !b.held)) this.idle += STEP;
    const speed = this._speed();
    for (const ball of this.balls) {
      if (ball.held) { ball.x = p.x; ball.y = PADDLE_Y - BALL_R; } else this._moveBall(ball, speed);
    }
    this.balls = this.balls.filter(b => b.y < HEIGHT + 20);

    for (const f of this.fuses) f.t -= STEP;
    const blown = this.fuses.filter(f => f.t <= 0);
    this.fuses = this.fuses.filter(f => f.t > 0);
    for (const f of blown) {
      for (const b of [...this.bricks]) {
        if (b.hp !== Infinity && Math.abs(b.x - f.x) < BRICK_W * 1.5 && Math.abs(b.y - f.y) < BRICK_H * 1.5) this._damage(b, 3);
      }
    }

    if (this.powers.laser && (this.shotIn -= STEP) <= 0) {
      this.shotIn = 0.32;
      this.shots.push({ x: p.x - p.w / 2 + 5, y: PADDLE_Y }, { x: p.x + p.w / 2 - 5, y: PADDLE_Y });
      this.events.push({ type: 'shoot' });
    }
    this.shots = this.shots.filter(s => {
      s.y -= 520 * STEP;
      const brick = this.bricks.find(b => s.x > b.x && s.x < b.x + BRICK_W && s.y > b.y && s.y < b.y + BRICK_H);
      if (brick) { this._damage(brick); return false; }
      const o = this.boss;
      if (o && Math.abs(s.x - o.x) < o.w / 2 && Math.abs(s.y - o.y) < o.h / 2) { this._hitBoss(); return false; }
      return s.y > -10;
    });

    this.drops = this.drops.filter(d => {
      d.y += 125 * STEP;
      if (d.y > PADDLE_Y - 8 && d.y < PADDLE_Y + 20 && Math.abs(d.x - p.x) < p.w / 2 + 12) { this._grant(d.kind); return false; }
      return d.y < HEIGHT + 20;
    });

    if (this.boss) {
      const o = this.boss;
      const rage = o.hp < o.max / 2 ? 1.5 : 1;
      o.hit = Math.max(0, o.hit - STEP * 6);
      o.phase = (o.phase || 0) + STEP * 0.8 * rage;
      o.x = WIDTH / 2 + Math.sin(o.phase) * 140;
      if (this.balls.some(b => !b.held)) o.fire -= STEP * rage;
      if (o.fire <= 0) {
        o.fire = 2.4;
        const a = Math.atan2(PADDLE_Y - o.y, p.x - o.x);
        this.bolts.push({ x: o.x, y: o.y + o.h / 2, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210 });
        this.events.push({ type: 'bolt' });
      }
    }
    this.bolts = this.bolts.filter(b => {
      b.x += b.vx * STEP;
      b.y += b.vy * STEP;
      if (b.y > PADDLE_Y - 6 && b.y < PADDLE_Y + 16 && Math.abs(b.x - p.x) < p.w / 2 + 5) {
        this.zapped = 4;
        this.events.push({ type: 'zap', x: b.x, y: PADDLE_Y });
        return false;
      }
      return b.y < HEIGHT + 20;
    });

    if (!this.left && !this.boss) { this.result = 'won'; return; }
    if (!this.balls.length) {
      this.lives -= 1;
      this.powers = {};
      this.drops = [];
      this.bolts = [];
      this.zapped = 0;
      this.events.push({ type: 'miss' });
      if (this.lives <= 0) this.result = 'lost'; else this._serve();
    }
  }
}
