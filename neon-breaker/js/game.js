// Neon Breaker: input, effects and drawing around the rules in engine.js.
import {
  BALL_R, BRICK_H, BRICK_W, Engine, HEIGHT, LIVES, PADDLE_H, PADDLE_Y, POWERS, STEP, WIDTH
} from './engine.js';
import { LEVELS } from './levels.js';

const ROWS = ['#ff5d8f', '#ff8a5c', '#ffc94d', '#7ddc84', '#3fd0c9', '#5aa9ff', '#a48bff', '#ff7ac8', '#ffb05c'];
const POWER_COLORS = { wide: '#7ddc84', multi: '#5aa9ff', laser: '#ff5d8f', slow: '#ffc94d', shield: '#3fd0c9' };
const POWER_TIPS = {
  wide: 'Wide paddle.', multi: 'Extra balls.', laser: 'Laser: your paddle is firing.',
  slow: 'Slow ball.', shield: 'Shield: one free save at the bottom.'
};

export class BreakerGame {
  constructor(shell) {
    this.shell = shell;
  }

  start(i) {
    this.engine = new Engine(LEVELS[i], i);
    this.bits = [];
    this.waves = [];
    this.trail = [];
    this.keys = { left: false, right: false };
    this.grab = null;
    this.acc = 0;
    this.shake = 0;
    this.chain = 0;
    this.endIn = null;
    this._stat();
  }

  _stat() {
    const { lives } = this.engine;
    this.shell.stat(`<span role="img" aria-label="${lives} ${lives === 1 ? 'life' : 'lives'} left">${
      [0, 1, 2].map(i => `<i class="life${i < lives ? ' on' : ''}"></i>`).join('')}</span>`);
  }

  pointer(type, p) {
    const e = this.engine;
    if (p.touch) {
      // Touch steers by how far the finger moves, so it never has to cover the paddle.
      if (type === 'down') this.grab = { from: p.x, paddle: e.paddle.x, moved: false };
      else if (type === 'move' && this.grab) {
        const dx = p.x - this.grab.from;
        if (Math.abs(dx) > 6) this.grab.moved = true;
        e.movePaddle(this.grab.paddle + dx * 1.35);
      } else if (this.grab) {
        if (type === 'up' && !this.grab.moved) e.launchBall();
        this.grab = null;
      }
      return;
    }
    if (type === 'move') e.movePaddle(p.x);
    if (type === 'down') { e.movePaddle(p.x); e.launchBall(); }
  }

  key(ev, down) {
    const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (k === 'ArrowLeft' || k === 'a') this.keys.left = down;
    else if (k === 'ArrowRight' || k === 'd') this.keys.right = down;
    else if (k === ' ' || k === 'ArrowUp' || k === 'Enter') { if (down && !ev.repeat) this.engine.launchBall(); }
    else return false;
    this.engine.dir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    return true;
  }

  _burst(x, y, color, n, v = 150) {
    if (this.shell.reduced) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3;
      const s = v * (0.3 + Math.random());
      this.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.6, size: 2 + Math.random() * 3, color });
    }
  }

  _color(brick) {
    return ROWS[brick.row % ROWS.length];
  }

  _events() {
    const { sound } = this.shell;
    for (const ev of this.engine.events) {
      switch (ev.type) {
        case 'launch': sound.tone(300, { to: 600, dur: 0.12, type: 'triangle', vol: 0.18 }); break;
        case 'wall': sound.tone(240, { dur: 0.04, type: 'triangle', vol: 0.09 }); break;
        case 'paddle': this.chain = 0; sound.tone(330, { to: 420, dur: 0.07, type: 'triangle', vol: 0.18 }); break;
        case 'clang': sound.tone(1300, { to: 1100, dur: 0.05, type: 'square', vol: 0.05 }); break;
        case 'crack': sound.tone(480, { dur: 0.05, type: 'square', vol: 0.07 }); this._burst(ev.x, ev.y, '#fff', 3, 80); break;
        case 'break': {
          // Consecutive breaks climb a pentatonic scale until the ball comes back.
          const note = [0, 2, 4, 7, 9][this.chain % 5] + 12 * Math.min(2, Math.floor(this.chain / 5));
          this.chain += 1;
          sound.tone(440 * 2 ** (note / 12), { dur: 0.11, type: 'triangle', vol: 0.2 });
          this._burst(ev.x, ev.y, this._color(ev.brick), 9);
          break;
        }
        case 'boom':
          sound.noise({ dur: 0.35, freq: 800, vol: 0.35 });
          this._burst(ev.x, ev.y, '#ffc94d', 20, 230);
          this.waves.push({ x: ev.x, y: ev.y, t: 0 });
          this.shake = Math.min(8, this.shake + 4);
          break;
        case 'power':
          sound.tone(520, { to: 1040, dur: 0.2, vol: 0.22 });
          this.shell.tip(POWER_TIPS[ev.kind]);
          this._burst(ev.x, ev.y, POWER_COLORS[ev.kind], 12);
          break;
        case 'shoot': sound.tone(1200, { to: 500, dur: 0.06, type: 'sawtooth', vol: 0.05 }); break;
        case 'shield': sound.tone(500, { to: 900, dur: 0.18, vol: 0.22 }); break;
        case 'bossHit': sound.tone(170, { to: 120, dur: 0.09, type: 'square', vol: 0.14 }); this._burst(ev.x, ev.y + 25, '#ff5d8f', 5); break;
        case 'bolt': sound.tone(700, { to: 300, dur: 0.2, type: 'sawtooth', vol: 0.08 }); break;
        case 'zap': sound.noise({ dur: 0.2, freq: 3000, vol: 0.2 }); this.shake = 6; this.shell.tip('Zapped! Your paddle recovers in a few seconds.'); break;
        case 'bossDown':
          sound.noise({ dur: 0.9, freq: 600, vol: 0.5 });
          this._burst(ev.x, ev.y, '#ff5d8f', 60, 300);
          this.waves.push({ x: ev.x, y: ev.y, t: 0, big: true });
          this.shake = 12;
          break;
        case 'miss':
          sound.tone(280, { to: 90, dur: 0.4, type: 'triangle', vol: 0.25 });
          this.shake = 6;
          this._stat();
          if (this.engine.lives > 0) this.shell.tip('Tap or press Space to launch again.');
          break;
      }
    }
    this.engine.events.length = 0;
  }

  update(dt) {
    const e = this.engine;
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 420 * dt; b.life -= dt; }
    this.bits = this.bits.filter(b => b.life > 0);
    for (const w of this.waves) w.t += dt * 2.4;
    this.waves = this.waves.filter(w => w.t < 1);
    this.shake = Math.max(0, this.shake - dt * 28);

    if (this.endIn !== null) {
      this.endIn -= dt;
      if (this.endIn > 0) return;
      this.endIn = null;
      if (e.result === 'won') {
        const lost = LIVES - e.lives;
        this.shell.win({
          stars: e.lives,
          text: `${Math.round(e.time)} seconds, ${lost ? `${lost} ${lost === 1 ? 'life' : 'lives'} lost` : 'no lives lost'}.`
        });
      } else {
        const n = e.left;
        this.shell.lose({
          title: 'Out of lives',
          text: e.boss ? `${LEVELS[this.shell.level].name} had ${e.boss.hp} health left.` : `${n} ${n === 1 ? 'brick' : 'bricks'} to go.`
        });
      }
      return;
    }
    if (e.result) return;
    this.acc += dt;
    while (this.acc >= STEP && !e.result) { this.acc -= STEP; e.step(); }
    this._events();
    this.trail.push(e.balls.filter(b => !b.held).map(b => [b.x, b.y]));
    if (this.trail.length > 9) this.trail.shift();
    if (e.result) this.endIn = e.result === 'won' ? 0.8 : 0.5;
  }

  // ---- Drawing ------------------------------------------------------------
  _brick(ctx, b) {
    const x = b.x + 1.5;
    const y = b.y + 1.5;
    const w = BRICK_W - 3;
    const h = BRICK_H - 3;
    if (b.type === '#') {
      ctx.fillStyle = '#5a5478';
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.fill();
      ctx.fillStyle = '#8f89ad';
      ctx.fillRect(x + 3, y + 2, w - 6, 2);
      for (const cx of [x + 5, x + w - 5]) { ctx.beginPath(); ctx.arc(cx, y + h / 2 + 1, 1.8, 0, 7); ctx.fill(); }
    } else {
      const color = this._color(b);
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.beginPath(); ctx.roundRect(x + 2, y + 2, w - 4, 4, 2); ctx.fill();
      if (b.hp > 1) {
        // One inset outline per extra hit left.
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        for (let k = 1; k < b.hp; k++) { ctx.beginPath(); ctx.roundRect(x - 2 + k * 3, y - 2 + k * 3, w + 4 - k * 6, h + 4 - k * 6, 4); ctx.stroke(); }
      }
      if (b.type === '*') {
        const [cx, cy] = [x + w / 2, y + h / 2];
        ctx.fillStyle = '#2a1238';
        ctx.beginPath();
        for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; const r = k % 2 ? 3 : 7.5; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(cx, cy, 2, 0, 7); ctx.fill();
      } else if (b.type === '?') {
        ctx.fillStyle = '#2a1238';
        ctx.font = '800 13px system-ui, sans-serif';
        ctx.fillText('?', x + w / 2, y + h / 2 + 1);
      }
    }
    if (b.hit > 0) {
      ctx.globalAlpha = b.hit * 0.7;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  _boss(ctx, o) {
    const x = o.x - o.w / 2;
    const y = o.y - o.h / 2;
    const angry = o.hp < o.max / 2;
    const { paddle } = this.engine;
    ctx.fillStyle = angry ? '#ff3f6e' : '#c04fd6';
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 14); ctx.lineTo(x - 6, y - 12); ctx.lineTo(x + 32, y + 4);
    ctx.moveTo(x + o.w - 8, y + 14); ctx.lineTo(x + o.w + 6, y - 12); ctx.lineTo(x + o.w - 32, y + 4);
    ctx.fill();
    ctx.beginPath(); ctx.roundRect(x, y, o.w, o.h, 18); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.roundRect(x + 10, y + 12, o.w - 20, 28, 12); ctx.fill();
    for (const s of [-1, 1]) {
      const ex = o.x + s * 24;
      const a = Math.atan2(PADDLE_Y - o.y, paddle.x - ex);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(ex, o.y - 3, 10, 0, 7); ctx.fill();
      ctx.fillStyle = '#1c0d2b';
      ctx.beginPath(); ctx.arc(ex + Math.cos(a) * 4.5, o.y - 3 + Math.sin(a) * 4.5, 4.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#1c0d2b';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(ex - 11, o.y - 15 - s * (angry ? 5 : 2)); ctx.lineTo(ex + 11, o.y - 15 + s * (angry ? 5 : 2)); ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    for (let k = 0; k < 6; k++) { const tx = o.x - 24 + k * 8; ctx.beginPath(); ctx.moveTo(tx, o.y + 15); ctx.lineTo(tx + 8, o.y + 15); ctx.lineTo(tx + 4, o.y + 23); ctx.fill(); }
    if (o.hit > 0) {
      ctx.globalAlpha = o.hit * 0.55;
      ctx.beginPath(); ctx.roundRect(x, y, o.w, o.h, 18); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath(); ctx.roundRect(60, 16, WIDTH - 120, 10, 5); ctx.fill();
    ctx.fillStyle = angry ? '#ff3f6e' : '#ff7ac8';
    ctx.beginPath(); ctx.roundRect(60, 16, Math.max(10, (WIDTH - 120) * (o.hp / o.max)), 10, 5); ctx.fill();
  }

  render(ctx, t) {
    const e = this.engine;
    const p = e.paddle;
    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, '#2b1a4d'); bg.addColorStop(1, '#1d1236');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (this.shake > 0 && !this.shell.reduced) ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);

    for (const b of e.bricks) this._brick(ctx, b);
    if (e.boss) this._boss(ctx, e.boss);

    if (e.shield) {
      ctx.fillStyle = '#3fd0c9';
      ctx.globalAlpha = this.shell.reduced ? 0.8 : 0.65 + Math.sin(t * 5) * 0.2;
      ctx.beginPath(); ctx.roundRect(6, HEIGHT - 9, WIDTH - 12, 4, 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (const d of e.drops) {
      ctx.fillStyle = POWER_COLORS[d.kind];
      ctx.beginPath(); ctx.roundRect(d.x - 15, d.y - 10, 30, 20, 10); ctx.fill();
      ctx.fillStyle = '#1c0d2b';
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillText(POWERS[d.kind].letter, d.x, d.y + 1);
    }
    ctx.fillStyle = '#ff9fbd';
    for (const s of e.shots) ctx.fillRect(s.x - 1.5, s.y - 8, 3, 12);
    for (const b of e.bolts) {
      ctx.fillStyle = '#ff3f6e';
      ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe3ec';
      ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, 7); ctx.fill();
    }

    // Paddle, with a bar for the time left on the longest power-up.
    const px = p.x - p.w / 2;
    ctx.fillStyle = e.zapped > 0 ? '#ff8aa8' : '#f6f0ff';
    ctx.beginPath(); ctx.roundRect(px, PADDLE_Y, p.w, PADDLE_H, 6.5); ctx.fill();
    ctx.fillStyle = e.powers.laser ? '#ff5d8f' : '#a48bff';
    ctx.beginPath(); ctx.roundRect(px, PADDLE_Y, 12, PADDLE_H, 6.5); ctx.roundRect(px + p.w - 12, PADDLE_Y, 12, PADDLE_H, 6.5); ctx.fill();
    let row = 0;
    for (const [k, left] of Object.entries(e.powers)) {
      ctx.fillStyle = POWER_COLORS[k];
      ctx.beginPath(); ctx.roundRect(px, PADDLE_Y + 17 + row * 5, Math.max(3, p.w * (left / POWERS[k].time)), 3, 1.5); ctx.fill();
      row += 1;
    }

    this.trail.forEach((balls, i) => {
      ctx.globalAlpha = (i / this.trail.length) * 0.35;
      ctx.fillStyle = '#ffc94d';
      for (const [x, y] of balls) { ctx.beginPath(); ctx.arc(x, y, BALL_R * (0.4 + 0.6 * i / this.trail.length), 0, 7); ctx.fill(); }
    });
    ctx.globalAlpha = 1;
    for (const b of e.balls) {
      ctx.fillStyle = '#fff4d6';
      ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, 7); ctx.fill();
      if (b.held) {
        const o = this.shell.reduced ? 0 : Math.sin(t * 5) * 3;
        ctx.strokeStyle = 'rgba(255,255,255,.65)';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(b.x - 6, b.y - 18 + o); ctx.lineTo(b.x, b.y - 25 + o); ctx.lineTo(b.x + 6, b.y - 18 + o); ctx.stroke();
      }
    }
    for (const w of this.waves) {
      ctx.globalAlpha = 1 - w.t;
      ctx.strokeStyle = '#ffe2a0';
      ctx.lineWidth = 4 * (1 - w.t) + 1;
      ctx.beginPath(); ctx.arc(w.x, w.y, (w.big ? 220 : 66) * w.t, 0, 7); ctx.stroke();
    }
    for (const b of this.bits) {
      ctx.globalAlpha = Math.max(0, b.life / 0.6);
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}
