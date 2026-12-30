// Orbit Sling: aim, launch, and draw the flight.
import { LEVELS } from './levels.js';
import {
  FUEL, GEM_R, GOAL_R, HEIGHT, MAX_SPEED, MIN_SPEED, STEP, WIDTH, bodyAt, launch, step
} from './physics.js';

const SLOW = 0.38; // time scale while the thrusters fire
const PULL = 2.6; // launch speed per pixel of drag
const PREVIEW_TIME = 0.42;
const PLANETS = [
  ['#ffb27a', '#c8503c'], ['#8fd6c4', '#23756f'], ['#f3d38a', '#b0742b'], ['#c6b5ff', '#5f4bb6']
];
const LOST = {
  crash: 'Crashed. Aim again.',
  hole: 'Swallowed by the black hole. Aim again.',
  mine: 'Hit a mine. Aim again.',
  lost: 'Lost in deep space. Aim again.'
};

export class OrbitGame {
  constructor(shell) {
    this.shell = shell;
    this.sky = Array.from({ length: 90 }, () => ({
      x: Math.random() * WIDTH, y: Math.random() * HEIGHT, r: 0.5 + Math.random() * 1.1, p: Math.random() * 6.3
    }));
  }

  start(i) {
    this.level = LEVELS[i];
    this.flight = null;
    this.trail = [];
    this.lastTrail = [];
    this.drag = null;
    this.keyAim = null;
    this.steer = null; // pointer position while burning
    this.steerKeys = new Set();
    this.hum = 0;
    this.launches = 0;
    this.sparks = [];
    this.wonIn = 0;
    this.acc = 0;
    this._stat();
  }

  _stat() {
    const got = this.flight ? this.flight.gems.filter(Boolean).length : 0;
    this.shell.stat(`<span class="stars" role="img" aria-label="${got} of 3 gems">${[0, 1, 2].map(i =>
      `<i class="${i < got ? 'on' : ''}">◆</i>`).join('')}</span>`);
  }

  // Current launch velocity, from the drag or the keyboard, or null when not aiming.
  _aim() {
    if (this.drag) {
      const dx = this.drag.x0 - this.drag.x;
      const dy = this.drag.y0 - this.drag.y;
      const d = Math.hypot(dx, dy);
      const v = Math.min(MAX_SPEED, d * PULL);
      if (v < MIN_SPEED) return null;
      return { vx: (dx / d) * v, vy: (dy / d) * v, v };
    }
    if (this.keyAim) {
      const { angle, v } = this.keyAim;
      return { vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, v };
    }
    return null;
  }

  _fire() {
    const aim = this._aim();
    this.drag = null;
    if (!aim) return;
    this.flight = launch(this.level, aim.vx, aim.vy);
    this.trail = [];
    this.launches += 1;
    this.acc = 0;
    this.steer = null;
    this.steerKeys.clear();
    this.shell.tip(this.shell.level < 3 ? 'Hold anywhere to fire thrusters that way.' : '');
    this.shell.sound.tone(180, { to: 620, dur: 0.28, type: 'triangle', vol: 0.22 });
  }

  _endFlight(message) {
    this.lastTrail = this.trail;
    this.trail = [];
    this.flight = null;
    this.shell.tip(message);
    this._stat();
  }

  recall() {
    if (this.flight && !this.wonIn) this._endFlight('Called back. Aim again.');
  }

  // Unit vector for the thrusters, or null when they are off.
  _burn() {
    const f = this.flight;
    if (!f || f.fuel <= 0) return null;
    let dx = 0;
    let dy = 0;
    if (this.steer) {
      dx = this.steer.x - f.x;
      dy = this.steer.y - f.y;
    } else {
      dx = (this.steerKeys.has('ArrowRight') ? 1 : 0) - (this.steerKeys.has('ArrowLeft') ? 1 : 0);
      dy = (this.steerKeys.has('ArrowDown') ? 1 : 0) - (this.steerKeys.has('ArrowUp') ? 1 : 0);
    }
    const d = Math.hypot(dx, dy);
    return d > 0.5 ? [dx / d, dy / d] : null;
  }

  pointer(type, p) {
    if (this.wonIn) return;
    if (this.flight) {
      if (type === 'down') this.steer = { x: p.x, y: p.y };
      else if (type === 'move' && this.steer) this.steer = { x: p.x, y: p.y };
      else if (type !== 'move') this.steer = null;
      return;
    }
    if (type === 'down') {
      this.keyAim = null;
      this.drag = { x0: p.x, y0: p.y, x: p.x, y: p.y };
    } else if (type === 'move' && this.drag) {
      this.drag.x = p.x;
      this.drag.y = p.y;
    } else if (type === 'up' && this.drag) {
      this._fire();
    } else if (type === 'cancel') {
      this.drag = null;
    }
  }

  key(e, down) {
    const k = e.key;
    if (!down) { this.steerKeys.delete(k); return false; }
    if (this.wonIn) return false;
    if (this.flight && k.startsWith('Arrow')) { this.steerKeys.add(k); return true; }
    if (k === ' ' || k === 'Enter') {
      if (e.repeat) return true;
      if (this.flight) this.recall();
      else if (this.keyAim) this._fire();
      else this.keyAim = { angle: -Math.PI / 2, v: 200 };
      return true;
    }
    const turn = { ArrowLeft: -1, ArrowRight: 1 }[k];
    const power = { ArrowUp: 1, ArrowDown: -1 }[k];
    if ((!turn && !power) || this.flight) return false;
    this.keyAim ||= { angle: -Math.PI / 2, v: 200 };
    const fine = e.shiftKey ? 0.25 : 1;
    if (turn) this.keyAim.angle += turn * 0.035 * fine;
    if (power) this.keyAim.v = Math.max(MIN_SPEED, Math.min(MAX_SPEED, this.keyAim.v + power * 8 * fine));
    return true;
  }

  _burst(x, y, color, n) {
    if (this.shell.reduced) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * 130;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.7, color });
    }
  }

  update(dt) {
    for (const s of this.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
    this.sparks = this.sparks.filter(s => s.life > 0);

    if (this.wonIn) {
      this.wonIn -= dt;
      if (this.wonIn <= 0) {
        this.wonIn = 0;
        const got = this.flight.gems.filter(Boolean).length;
        this.shell.win({
          stars: got,
          text: `${got} of 3 gems, ${this.launches} ${this.launches === 1 ? 'launch' : 'launches'}.`
        });
      }
      return;
    }
    if (!this.flight) return;

    const f = this.flight;
    const { sound } = this.shell;
    const burn = this._burn();
    this.acc += dt * (burn ? SLOW : 1);
    if (burn) {
      if ((this.hum -= dt) <= 0) { this.hum = 0.07; sound.noise({ dur: 0.1, freq: 520, vol: 0.12 }); }
      if (!this.shell.reduced) {
        this.sparks.push({ x: f.x - burn[0] * 9, y: f.y - burn[1] * 9, vx: -burn[0] * 130 + (Math.random() - 0.5) * 60, vy: -burn[1] * 130 + (Math.random() - 0.5) * 60, life: 0.4, color: '#ffb347' });
      }
    }
    while (this.acc >= STEP && !f.result) {
      this.acc -= STEP;
      step(f, this.level, burn);
      if (f.event === 'gem') {
        const got = f.gems.filter(Boolean).length;
        sound.tone(620 + got * 160, { to: 900 + got * 160, dur: 0.16, vol: 0.25 });
        this._burst(f.x, f.y, '#ffd65c', 14);
        this._stat();
      } else if (f.event === 'warp') {
        sound.tone(900, { to: 240, dur: 0.3, vol: 0.2 });
        this.trail.push(null);
      }
      if (Math.round(f.t / STEP) % 3 === 0) this.trail.push([f.x, f.y]);
    }
    if (f.result === 'goal') {
      this._burst(f.x, f.y, '#7df0c8', 40);
      this.wonIn = 0.7;
    } else if (f.result) {
      if (f.result === 'crash' || f.result === 'mine') { sound.noise({ dur: 0.35, freq: 700 }); this._burst(f.x, f.y, '#ff9a6b', 26); }
      else if (f.result === 'hole') sound.tone(300, { to: 40, dur: 0.6, type: 'sawtooth', vol: 0.12 });
      else sound.tone(260, { to: 150, dur: 0.35, vol: 0.18 });
      this._endFlight(this.launches >= 6 && f.result === 'lost'
        ? 'Try less power: slow flights bend more.' : LOST[f.result]);
    }
  }

  // ---- Drawing ------------------------------------------------------------
  _line(ctx, pts, style, width, dash = []) {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    let pen = false;
    for (const p of pts) {
      if (!p) { pen = false; continue; }
      if (pen) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
      pen = true;
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  _mine(ctx, b, t, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(this.shell.reduced ? 0 : t);
    ctx.fillStyle = '#d6dcf5';
    for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-3, -b.r + 2); ctx.lineTo(0, -b.r - 5); ctx.lineTo(3, -b.r + 2); ctx.fill(); }
    ctx.fillStyle = '#48527e';
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 7); ctx.fill();
    ctx.fillStyle = Math.sin(t * 7) > 0 ? '#ff4d5e' : '#7d2b3d';
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.45, 0, 7); ctx.fill();
    ctx.restore();
  }

  _body(ctx, b, i, t, flightTime) {
    const p = bodyAt(b, flightTime);
    if (b.orbit) {
      ctx.strokeStyle = 'rgba(255,255,255,.13)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.orbit.cx, b.orbit.cy, b.orbit.r, 0, 7);
      ctx.stroke();
    }
    if (b.kind === 'mine') { this._mine(ctx, b, t, p); return; }
    // Rings drift inward for pull and outward for push.
    const dir = b.kind === 'star' ? 1 : -1;
    for (let k = 0; k < 3; k++) {
      let f = ((this.shell.reduced ? 0 : t * 0.25) + k / 3) % 1;
      if (dir < 0) f = 1 - f;
      ctx.strokeStyle = b.kind === 'star' ? '#ff8b4d' : b.kind === 'hole' ? '#b18cff' : '#bcd2ff';
      ctx.globalAlpha = 0.22 * Math.sin(f * Math.PI);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, b.r + 8 + f * (b.kind === 'hole' ? 62 : 42), 0, 7);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(p.x - b.r * 0.35, p.y - b.r * 0.4, b.r * 0.1, p.x, p.y, b.r);
    if (b.kind === 'hole') {
      ctx.fillStyle = 'rgba(177,140,255,.28)';
      ctx.beginPath(); ctx.arc(p.x, p.y, b.r + 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#05050d';
      ctx.strokeStyle = '#d9c7ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, b.r, 0, 7); ctx.fill(); ctx.stroke();
      return;
    }
    if (b.kind === 'star') {
      g.addColorStop(0, '#fff6d8'); g.addColorStop(0.55, '#ffb347'); g.addColorStop(1, '#f2602b');
      ctx.fillStyle = '#ffa04d';
      ctx.beginPath();
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2 + (this.shell.reduced ? 0 : t * 0.2);
        const r = b.r + (k % 2 ? 1 : 8);
        ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
      }
      ctx.fill();
    } else {
      const [light, dark] = PLANETS[i % PLANETS.length];
      g.addColorStop(0, light); g.addColorStop(1, dark);
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, b.r, 0, 7); ctx.fill();
    if (b.kind === 'planet') {
      ctx.save();
      ctx.beginPath(); ctx.arc(p.x, p.y, b.r, 0, 7); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,.13)';
      ctx.fillRect(p.x - b.r, p.y - b.r * 0.35, b.r * 2, b.r * 0.22);
      ctx.fillRect(p.x - b.r, p.y + b.r * 0.2, b.r * 2, b.r * 0.34);
      ctx.restore();
    }
  }

  _ship(ctx, x, y, angle, flame) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (flame) {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.moveTo(-7, -3); ctx.lineTo(-13 - Math.random() * 5, 0); ctx.lineTo(-7, 3); ctx.fill();
    }
    ctx.fillStyle = '#ff6b5e';
    ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(1, -3); ctx.lineTo(1, 3); ctx.lineTo(-9, 8); ctx.lineTo(-6, 0); ctx.fill();
    ctx.fillStyle = '#f7f9ff';
    ctx.beginPath(); ctx.ellipse(1, 0, 11, 5.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#2c4a8a';
    ctx.beginPath(); ctx.arc(4, 0, 2.3, 0, 7); ctx.fill();
    ctx.restore();
  }

  render(ctx, t) {
    const l = this.level;
    const f = this.flight;
    const time = f ? f.t : 0;
    const bg = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    bg.addColorStop(0, '#1b2350'); bg.addColorStop(0.6, '#10183a'); bg.addColorStop(1, '#0c122c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#fff';
    for (const s of this.sky) {
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(this.shell.reduced ? s.p : t + s.p);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const [x, y, w, h] of l.walls || []) {
      ctx.fillStyle = '#5b648f';
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.beginPath(); ctx.roundRect(x, y, w > h ? w : 5, w > h ? 5 : h, 4); ctx.fill();
    }
    (l.warp || []).forEach(([x, y]) => {
      ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = ['#5ef0ff', '#4aa8ff', '#8b7bff'][k];
        const a = (this.shell.reduced ? 0 : t * (2 - k * 0.5)) + k * 2;
        ctx.beginPath(); ctx.arc(x, y, 18 - k * 5, a, a + 4.4); ctx.stroke();
      }
    });
    l.bodies.forEach((b, i) => this._body(ctx, b, i, t, time));

    // Gate
    const [gx, gy] = l.goal;
    ctx.fillStyle = 'rgba(125,240,200,.16)';
    ctx.beginPath(); ctx.arc(gx, gy, GOAL_R, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7df0c8';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([12, 7]);
    ctx.lineDashOffset = this.shell.reduced ? 0 : -t * 14;
    ctx.beginPath(); ctx.arc(gx, gy, GOAL_R, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;

    l.gems.forEach(([x, y], i) => {
      if (f && f.gems[i]) return;
      const r = GEM_R * 0.72 + (this.shell.reduced ? 0 : Math.sin(t * 3 + i) * 0.8);
      ctx.fillStyle = '#ffd65c';
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.8, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.8, y); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x, y); ctx.lineTo(x - r * 0.8, y); ctx.fill();
    });

    if (this.lastTrail.length) this._line(ctx, this.lastTrail, 'rgba(255,255,255,.3)', 1.5, [3, 6]);
    if (this.trail.length) this._line(ctx, this.trail, 'rgba(255,190,120,.85)', 2.5);

    const [sx, sy] = l.start;
    if (f) {
      if (!f.result) {
        const burn = this._burn();
        if (burn) {
          ctx.strokeStyle = 'rgba(255,179,71,.55)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 6]);
          ctx.beginPath(); ctx.moveTo(f.x + burn[0] * 16, f.y + burn[1] * 16); ctx.lineTo(f.x + burn[0] * 62, f.y + burn[1] * 62); ctx.stroke();
          ctx.setLineDash([]);
        }
        // Fuel ring
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255,255,255,.16)';
        ctx.beginPath(); ctx.arc(f.x, f.y, 19, 0, 7); ctx.stroke();
        ctx.strokeStyle = f.fuel < 0.3 ? '#ff6b5e' : '#ffb347';
        ctx.beginPath(); ctx.arc(f.x, f.y, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (f.fuel / FUEL)); ctx.stroke();
        this._ship(ctx, f.x, f.y, Math.atan2(f.vy, f.vx), true);
      }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,.3)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(sx, sy, 20, 0, 7); ctx.stroke();
      const aim = this._aim();
      if (aim) {
        const angle = Math.atan2(aim.vy, aim.vx);
        const pull = (aim.v / MAX_SPEED) * 46;
        ctx.strokeStyle = '#ff6b5e';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - Math.cos(angle) * pull, sy - Math.sin(angle) * pull); ctx.stroke();
        // Power ring fills as you pull.
        ctx.beginPath(); ctx.arc(sx, sy, 20, angle - Math.PI * (aim.v / MAX_SPEED), angle + Math.PI * (aim.v / MAX_SPEED)); ctx.stroke();
        const ghost = launch(l, aim.vx, aim.vy);
        ctx.fillStyle = '#fff';
        for (let k = 1; k * STEP < PREVIEW_TIME && !ghost.result; k++) {
          step(ghost, l);
          if (k % 6) continue;
          ctx.globalAlpha = 1 - (k * STEP) / PREVIEW_TIME * 0.8;
          ctx.beginPath(); ctx.arc(ghost.x, ghost.y, 2.2, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
        this._ship(ctx, sx, sy, angle, false);
      } else {
        this._ship(ctx, sx, sy, -Math.PI / 2, false);
      }
    }
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / 0.7);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
  }
}
