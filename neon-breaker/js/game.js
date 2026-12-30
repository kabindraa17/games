// Neon Breaker: input, effects and drawing around the rules in engine.js.
import { BALL_R, Engine, HEIGHT, HULL, LINE, PADDLE_H, PADDLE_Y, SPARK_R, STEP, WIDTH } from './engine.js';
import { LEVELS } from './levels.js';
import { Music } from './music.js';
import { PERKS, REPAIR, newPerkAt, unlockedPerks } from './perks.js';

const SKIN = {
  a: ['#3fd0c9', '#1c8f93'], b: ['#ff8a5c', '#c4502c'], '#': ['#8f89ad', '#5a5478'], '*': ['#ffc94d', '#d08a12'],
  s: ['#ff5d8f', '#b92a5e'], r: ['#b7e85a', '#6fa021'], p: ['#a48bff', '#6a4fd0'], m: ['#c9b8ff', '#8468e0'], h: ['#f6f0ff', '#b9a9d8']
};
const BOSS = ['#c04fd6', '#ff3f6e'];

export class BreakerGame {
  constructor(shell) {
    this.shell = shell;
    this.music = new Music(shell.sound);
    this.stars = Array.from({ length: 46 }, () => ({ x: Math.random() * WIDTH, y: Math.random() * HEIGHT, v: 14 + Math.random() * 50 }));
  }

  start(i) {
    this.engine = new Engine(LEVELS[i], i, unlockedPerks(this.shell.progress.doneCount));
    Object.assign(this, {
      bits: [], waves: [], arcs: [], pops: [], trail: [], keys: { left: false, right: false },
      grab: null, acc: 0, shake: 0, freeze: 0, flash: 0, endIn: null, banner: null, told: false, asking: false, comboPop: 0
    });
    this.music.reset();
    this._stat();
  }

  _stat() {
    const { hull } = this.engine;
    this.shell.stat(`<span role="img" aria-label="Hull ${hull} of ${HULL}">${
      [0, 1, 2].map(i => `<i class="life${i < hull ? ' on' : ''}"></i>`).join('')}</span>`);
  }

  pointer(type, p) {
    const e = this.engine;
    if (p.touch) {
      // Touch steers by how far the finger moves, so it never has to cover the paddle.
      if (type === 'down') this.grab = { from: p.x, paddle: e.paddle.x, moved: false };
      else if (type === 'move' && this.grab) {
        const dx = p.x - this.grab.from;
        if (Math.abs(dx) > 6) this.grab.moved = true;
        e.movePaddle(this.grab.paddle + dx * 1.4);
      } else if (this.grab) {
        if (type === 'up' && !this.grab.moved) e.overdrive();
        this.grab = null;
      }
      return;
    }
    if (type === 'move') e.movePaddle(p.x);
    if (type === 'down') { e.movePaddle(p.x); e.overdrive(); }
  }

  key(ev, down) {
    const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (k === 'ArrowLeft' || k === 'a') this.keys.left = down;
    else if (k === 'ArrowRight' || k === 'd') this.keys.right = down;
    else if (k === ' ' || k === 'ArrowUp' || k === 'Enter') { if (down && !ev.repeat) this.engine.overdrive(); }
    else return false;
    this.engine.dir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    return true;
  }

  // ---- Effects ------------------------------------------------------------
  _burst(x, y, color, n, v = 150) {
    if (this.shell.reduced || this.bits.length > 420) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3;
      const s = v * (0.3 + Math.random());
      this.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.6, size: 2 + Math.random() * 3.5, color });
    }
  }

  _pop(x, y, text, color, size = 15) {
    if (this.pops.length < 40) this.pops.push({ x, y, text, color, size, life: 0.7 });
  }

  _events() {
    const { sound } = this.shell;
    const e = this.engine;
    let notes = 0;
    for (const ev of e.events) {
      switch (ev.type) {
        case 'launch': sound.tone(300, { to: 640, dur: 0.1, type: 'triangle', vol: 0.14 }); break;
        case 'paddle': sound.tone(330, { to: 420, dur: 0.06, type: 'triangle', vol: 0.15 }); break;
        case 'hit':
          sound.tone(400, { dur: 0.04, type: 'square', vol: 0.05 });
          if (ev.amount >= 3) this._pop(ev.x, ev.y, ev.amount, ev.crit ? '#ffc94d' : '#fff', ev.crit ? 20 : 15);
          this._burst(ev.x, ev.y, '#fff', 2, 90);
          break;
        case 'kill':
          // Kills climb a pentatonic scale with the combo.
          if (notes++ < 4) sound.tone(392 * 2 ** (([0, 2, 4, 7, 9][e.combo % 5] + 12 * Math.min(2, Math.floor(e.combo / 12))) / 12), { dur: 0.11, type: 'triangle', vol: 0.17, delay: notes * 0.025 });
          this._burst(ev.x, ev.y, SKIN[ev.kind][0], 9, ev.crit ? 240 : 160);
          if (ev.crit) this._pop(ev.x, ev.y, 'Lucky', '#ffc94d', 17);
          this.comboPop = 1;
          if (e.combo && e.combo % 25 === 0) this._pop(WIDTH / 2, 300, `${e.combo} combo`, '#ffc94d', 34);
          break;
        case 'boom':
          sound.noise({ dur: 0.3, freq: 800, vol: 0.26 });
          this._burst(ev.x, ev.y, '#ffc94d', 14, 240);
          this.waves.push({ x: ev.x, y: ev.y, t: 0, r: ev.r });
          this.shake = Math.min(9, this.shake + 3.5);
          this.freeze = 0.025;
          break;
        case 'arc':
          this.arcs.push({ path: ev.path, t: 0.16 });
          sound.tone(1500, { to: 300, dur: 0.1, type: 'sawtooth', vol: 0.06 });
          break;
        case 'shard': sound.tone(900 + (e.xp / e.need) * 700, { dur: 0.05, vol: 0.09 }); break;
        case 'levelUp': [523, 784, 1047].forEach((f, i) => sound.tone(f, { dur: 0.16, vol: 0.18, delay: i * 0.06 })); break;
        case 'shoot': sound.tone(1100, { to: 500, dur: 0.04, type: 'square', vol: 0.022 }); break;
        case 'net': sound.tone(500, { to: 900, dur: 0.18, vol: 0.2 }); this._pop(ev.x, 560, 'Saved', '#7ddc84', 17); break;
        case 'heal': this.waves.push({ x: ev.x, y: ev.y, t: 0, r: 60, color: '#7ddc84' }); break;
        case 'bolt': sound.tone(700, { to: 300, dur: 0.15, type: 'sawtooth', vol: 0.05 }); break;
        case 'zap':
          sound.noise({ dur: 0.2, freq: 3000, vol: 0.2 });
          this.shake = 6;
          this._pop(ev.x, 530, 'Zapped', '#ff8aa8', 18);
          break;
        case 'drop': sound.tone(240, { to: 110, dur: 0.22, type: 'triangle', vol: 0.15 }); break;
        case 'drive':
          sound.tone(120, { to: 960, dur: 0.5, type: 'sawtooth', vol: 0.14 });
          this._pop(WIDTH / 2, 330, 'Overdrive', '#ffc94d', 42);
          this.waves.push({ x: ev.x, y: ev.y, t: 0, r: 420 });
          this.told = true;
          this.shell.tip('');
          break;
        case 'wave': this.banner = { text: `Wave ${e.wave} of ${e.waves}`, t: 1.6 }; break;
        case 'boss':
          this.banner = { text: ev.name, t: 2.4, big: true };
          sound.tone(90, { to: 60, dur: 1.1, type: 'sawtooth', vol: 0.2 });
          this.shake = 7;
          break;
        case 'bossHit':
          sound.tone(170, { to: 120, dur: 0.08, type: 'square', vol: 0.1 });
          this._pop(ev.x + (Math.random() - 0.5) * 70, ev.y + 20, ev.amount, ev.crit ? '#ffc94d' : '#fff', ev.crit ? 24 : 16);
          break;
        case 'summon': sound.tone(200, { to: 380, dur: 0.3, type: 'sawtooth', vol: 0.08 }); break;
        case 'bossDown':
          sound.noise({ dur: 0.9, freq: 600, vol: 0.45 });
          this._burst(ev.x, ev.y, '#ff5d8f', 70, 320);
          this.waves.push({ x: ev.x, y: ev.y, t: 0, r: 300 });
          this.shake = 14;
          this.freeze = 0.18;
          break;
        case 'breach':
          sound.noise({ dur: 0.6, freq: 500, vol: 0.45 });
          this.flash = 1;
          this.shake = 12;
          this.freeze = 0.12;
          this.waves.push({ x: ev.x, y: ev.y, t: 0, r: 300, color: '#ff3f6e' });
          this._stat();
          if (e.hull > 0) this.shell.tip(`They got through. Hull ${e.hull} of ${HULL}.`);
          break;
      }
    }
    e.events.length = 0;
    if (e.charge >= 100 && !this.told) this.shell.tip('Overdrive ready: tap or press Space.');
  }

  _ask() {
    const e = this.engine;
    const options = e.pending.map(k => {
      if (k === 'repair') return { name: REPAIR.name, text: REPAIR.text(), icon: REPAIR.icon };
      const next = e.has(k) + 1;
      return { name: PERKS[k].name, text: PERKS[k].text(next), icon: PERKS[k].icon, tag: next > 1 ? `Level ${next}` : 'New' };
    });
    const opening = e.time === 0;
    this.asking = true;
    this.shell.choose({
      title: opening ? 'Pick a head start' : 'Upgrade',
      text: opening && e.bonus > 1 ? `${e.bonus} picks before the first wave.` : 'Choose one. It lasts until the level ends.',
      options,
      done: i => { this.asking = false; e.choose(i); this._stat(); }
    });
  }

  update(dt) {
    const e = this.engine;
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 380 * dt; b.life -= dt; }
    this.bits = this.bits.filter(b => b.life > 0);
    for (const w of this.waves) w.t += dt * 2.6;
    this.waves = this.waves.filter(w => w.t < 1);
    for (const a of this.arcs) a.t -= dt;
    this.arcs = this.arcs.filter(a => a.t > 0);
    for (const p of this.pops) { p.y -= dt * 42; p.life -= dt; }
    this.pops = this.pops.filter(p => p.life > 0);
    for (const s of this.stars) { s.y += s.v * dt * (e.drive ? 9 : 1); if (s.y > HEIGHT) { s.y = 0; s.x = Math.random() * WIDTH; } }
    this.shake = Math.max(0, this.shake - dt * 26);
    this.flash = Math.max(0, this.flash - dt * 2);
    this.comboPop = Math.max(0, this.comboPop - dt * 5);
    if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;

    if (this.endIn !== null) {
      this.endIn -= dt;
      if (this.endIn <= 0) { this.endIn = null; this._finish(); }
      return;
    }
    if (e.result) return;
    if (e.pending) { if (!this.asking) this._ask(); return; }
    if (this.freeze > 0) { this.freeze -= dt; return; }

    this.danger = e.blocks.some(b => b.y > LINE - 90);
    this.music.update(dt, { combo: e.combo, drive: e.drive > 0, danger: this.danger });
    this.acc += dt;
    while (this.acc >= STEP && !e.result && !e.pending) { this.acc -= STEP; e.step(); }
    this._events();
    this.trail.push(e.balls.map(b => [b.x, b.y]));
    if (this.trail.length > (e.drive ? 16 : 9)) this.trail.shift();
    if (e.result) this.endIn = e.result === 'won' ? 1 : 0.8;
  }

  _finish() {
    const e = this.engine;
    if (e.result === 'won') {
      const { progress, level } = this.shell;
      const perk = progress.isDone(level) ? null : newPerkAt(progress.doneCount + 1);
      this.shell.win({
        stars: e.hull,
        text: `${e.kills} destroyed, best combo ${e.bestCombo}.${perk ? ` New upgrade unlocked: ${perk.name}.` : ''}`
      });
    } else {
      this.shell.lose({
        title: 'Overrun',
        text: e.bosses.length ? `So close. ${e.bosses.reduce((n, o) => n + Math.max(0, o.hp), 0)} boss health left.` : `You reached wave ${e.wave} of ${e.waves}, best combo ${e.bestCombo}.`
      });
    }
  }

  // ---- Drawing ------------------------------------------------------------
  _critter(ctx, b, t) {
    const [light, dark] = SKIN[b.kind];
    const still = this.shell.reduced;
    const hop = still || b.kind === '#' ? 0 : Math.sin(t * 5 + b.seed) * 1.2;
    const { w, h } = b;
    ctx.save();
    ctx.translate(b.x + w / 2, b.y + h / 2 + hop);
    if (b.hit > 0) ctx.scale(1 + b.hit * 0.12, 1 - b.hit * 0.1);
    // Body with a darker foot, so rows read as separate creatures.
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 7); ctx.fill();
    ctx.fillStyle = b.hit > 0.4 ? '#fff' : light;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h - 4, 7); ctx.fill();
    ctx.fillStyle = dark;
    if (b.kind === 'r') { ctx.beginPath(); ctx.moveTo(-13, -11); ctx.lineTo(-7, -17); ctx.lineTo(-3, -11); ctx.moveTo(13, -11); ctx.lineTo(7, -17); ctx.lineTo(3, -11); ctx.fill(); }
    if (b.kind === 's') ctx.fillRect(-4, h / 2 - 6, 8, 8);
    if (b.kind === 'p') ctx.fillRect(-1, -h / 2, 2, h - 4);
    if (b.kind === '#') for (const x of [-12, 12]) { ctx.beginPath(); ctx.arc(x, -5, 1.6, 0, 7); ctx.arc(x, 3, 1.6, 0, 7); ctx.fill(); }
    if (b.kind === '*') {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.quadraticCurveTo(3, -h / 2 - 7, 8, -h / 2 - 6); ctx.stroke();
      ctx.fillStyle = Math.sin(t * 12 + b.seed) > 0 ? '#fff' : '#ff5d8f';
      ctx.beginPath(); ctx.arc(9, -h / 2 - 6, 2.5, 0, 7); ctx.fill();
    }
    if (b.kind === 'h') {
      ctx.fillStyle = '#2fae5f';
      ctx.fillRect(-2, -10, 4, 7); ctx.fillRect(-3.5, -8.5, 7, 4);
    }
    // Eyes follow the paddle.
    const gap = b.kind === 'm' ? 3.8 : 6.5;
    const eye = b.kind === 'm' ? 2.8 : 3.9;
    const look = Math.max(-1.5, Math.min(1.5, (this.engine.paddle.x - b.x) / 80));
    const ey = b.kind === 'h' ? 2 : -1;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-gap, ey, eye, 0, 7); ctx.arc(gap, ey, eye, 0, 7); ctx.fill();
    ctx.fillStyle = '#1c0d2b';
    ctx.beginPath(); ctx.arc(-gap + look, ey + 1.2, eye * 0.52, 0, 7); ctx.arc(gap + look, ey + 1.2, eye * 0.52, 0, 7); ctx.fill();
    if ('b#sr'.includes(b.kind)) {
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-gap - 4, ey - 5); ctx.lineTo(-gap + 3, ey - 2.5); ctx.moveTo(gap + 4, ey - 5); ctx.lineTo(gap - 3, ey - 2.5); ctx.stroke();
    }
    if (b.max > 1) {
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.fillRect(-w / 2 + 5, h / 2 - 5, w - 10, 2.5);
      ctx.fillStyle = '#fff';
      ctx.fillRect(-w / 2 + 5, h / 2 - 5, (w - 10) * Math.max(0, b.hp / b.max), 2.5);
    }
    ctx.restore();
  }

  _boss(ctx, o, i) {
    const x = o.x - o.w / 2;
    const y = o.y - o.h / 2;
    const angry = o.hp < o.max / 2;
    const { paddle } = this.engine;
    ctx.fillStyle = BOSS[angry ? 1 : 0];
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 14); ctx.lineTo(x - 6, y - 12); ctx.lineTo(x + 32, y + 4);
    ctx.moveTo(x + o.w - 8, y + 14); ctx.lineTo(x + o.w + 6, y - 12); ctx.lineTo(x + o.w - 32, y + 4);
    ctx.fill();
    ctx.beginPath(); ctx.roundRect(x, y, o.w, o.h, 18); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.roundRect(x + 10, y + 10, o.w - 20, 28, 12); ctx.fill();
    for (const s of [-1, 1]) {
      const ex = o.x + s * 22;
      const ey = y + 24;
      const a = Math.atan2(PADDLE_Y - ey, paddle.x - ex);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(ex, ey, 10, 0, 7); ctx.fill();
      ctx.fillStyle = '#1c0d2b';
      ctx.beginPath(); ctx.arc(ex + Math.cos(a) * 4.5, ey + Math.sin(a) * 4.5, 4.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#1c0d2b';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(ex - 11, ey - 12 + s * (angry ? -5 : -2)); ctx.lineTo(ex + 11, ey - 12 + s * (angry ? 5 : 2) * -1); ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    const my = y + o.h - 15;
    for (let k = 0; k < 6; k++) { const tx = o.x - 24 + k * 8; ctx.beginPath(); ctx.moveTo(tx, my); ctx.lineTo(tx + 8, my); ctx.lineTo(tx + 4, my + 8); ctx.fill(); }
    if (o.hit > 0) { ctx.globalAlpha = o.hit * 0.55; ctx.beginPath(); ctx.roundRect(x, y, o.w, o.h, 18); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath(); ctx.roundRect(60, 16 + i * 13, WIDTH - 120, 8, 4); ctx.fill();
    ctx.fillStyle = BOSS[angry ? 1 : 0];
    ctx.beginPath(); ctx.roundRect(60, 16 + i * 13, Math.max(8, (WIDTH - 120) * Math.max(0, o.hp / o.max)), 8, 4); ctx.fill();
  }

  render(ctx, t) {
    const e = this.engine;
    const p = e.paddle;
    const still = this.shell.reduced;
    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, e.drive ? '#5a1f55' : '#2b1a4d');
    bg.addColorStop(1, e.drive ? '#341238' : '#1d1236');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (this.shake > 0 && !still) ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    if (!still) {
      ctx.fillStyle = 'rgba(255,255,255,.2)';
      for (const s of this.stars) ctx.fillRect(s.x, s.y, 1.5, e.drive ? 26 : 2);
    }
    // Combo, big and quiet behind the action.
    if (e.combo > 4) {
      ctx.fillStyle = '#fff';
      ctx.globalAlpha = 0.09 + this.comboPop * 0.1;
      ctx.font = `800 ${96 + this.comboPop * 14}px system-ui, sans-serif`;
      ctx.fillText(e.combo, WIDTH / 2, 380);
      ctx.globalAlpha = 1;
    }
    // The line
    ctx.strokeStyle = this.danger ? '#ff3f6e' : 'rgba(255,255,255,.22)';
    ctx.lineWidth = this.danger ? 3 : 1.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(0, LINE); ctx.lineTo(WIDTH, LINE); ctx.stroke();
    ctx.setLineDash([]);

    for (const b of e.blocks) if (b.y > -30) this._critter(ctx, b, t);
    e.bosses.forEach((o, i) => this._boss(ctx, o, i));

    if (e.has('net') && e.netIn <= 0) {
      ctx.fillStyle = '#7ddc84';
      ctx.beginPath(); ctx.roundRect(6, HEIGHT - 14, WIDTH - 12, 3, 1.5); ctx.fill();
    }
    ctx.fillStyle = '#7df0ff';
    for (const s of e.shards) { ctx.beginPath(); ctx.moveTo(s.x, s.y - 5); ctx.lineTo(s.x + 4, s.y); ctx.lineTo(s.x, s.y + 5); ctx.lineTo(s.x - 4, s.y); ctx.fill(); }
    ctx.fillStyle = '#ff9fbd';
    for (const s of e.shots) ctx.fillRect(s.x - 1.5, s.y - 8, 3, 12);
    for (const b of e.bolts) {
      ctx.fillStyle = '#ff3f6e';
      ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe3ec';
      ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, 7); ctx.fill();
    }

    // Paddle
    const px = p.x - p.w / 2;
    ctx.fillStyle = e.zapped ? '#ff8aa8' : '#f6f0ff';
    ctx.beginPath(); ctx.roundRect(px, PADDLE_Y, p.w, PADDLE_H, 6.5); ctx.fill();
    ctx.fillStyle = e.drive ? '#ffc94d' : '#a48bff';
    ctx.beginPath(); ctx.roundRect(px, PADDLE_Y, 12, PADDLE_H, 6.5); ctx.roundRect(px + p.w - 12, PADDLE_Y, 12, PADDLE_H, 6.5); ctx.fill();
    if (e.has('turret')) { ctx.fillStyle = '#ff5d8f'; ctx.beginPath(); ctx.roundRect(p.x - 4, PADDLE_Y - 7, 8, 11, 3); ctx.fill(); }
    // Overdrive gauge under the paddle
    const g = e.drive ? e.drive / e.driveTime : e.charge / 100;
    const ready = !e.drive && e.charge >= 100;
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.roundRect(px, PADDLE_Y + 18, p.w, 5, 2.5); ctx.fill();
    if (g > 0.04) {
      ctx.fillStyle = ready && !still && Math.sin(t * 12) > 0 ? '#fff' : '#ffc94d';
      ctx.beginPath(); ctx.roundRect(px, PADDLE_Y + 18, p.w * g, 5, 2.5); ctx.fill();
    }

    const hot = e.drive ? '#ff8a5c' : '#ffc94d';
    this.trail.forEach((balls, i) => {
      const f = i / this.trail.length;
      ctx.globalAlpha = f * (e.drive ? 0.6 : 0.35);
      ctx.fillStyle = hot;
      for (const [x, y] of balls) { ctx.beginPath(); ctx.arc(x, y, BALL_R * (0.4 + (e.drive ? 1 : 0.6) * f), 0, 7); ctx.fill(); }
    });
    ctx.globalAlpha = 1;
    const n = e.has('sparks') ? e.has('sparks') + 1 : 0;
    const size = BALL_R + (e.has('power') ? e.has('power') * 0.8 : 0);
    for (const b of e.balls) {
      ctx.fillStyle = e.drive ? '#fff' : '#fff4d6';
      ctx.beginPath(); ctx.arc(b.x, b.y, size, 0, 7); ctx.fill();
      ctx.fillStyle = '#7df0ff';
      for (let i = 0; i < n; i++) {
        const a = e.time * 7 + (i / n) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * SPARK_R, b.y + Math.sin(a) * SPARK_R, 3.5, 0, 7); ctx.fill();
      }
    }
    for (const a of this.arcs) {
      ctx.globalAlpha = Math.min(1, a.t / 0.1);
      for (const [color, width] of [['#7df0ff', 5], ['#fff', 2]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        a.path.forEach(([x, y], i) => {
          if (!i) { ctx.moveTo(x, y); return; }
          const [qx, qy] = a.path[i - 1];
          ctx.lineTo((x + qx) / 2 + Math.sin(i * 9 + a.path.length) * 11, (y + qy) / 2 + Math.cos(i * 7) * 11);
          ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
    }
    for (const w of this.waves) {
      ctx.globalAlpha = 1 - w.t;
      ctx.strokeStyle = w.color || '#ffe2a0';
      ctx.lineWidth = 5 * (1 - w.t) + 1;
      ctx.beginPath(); ctx.arc(w.x, w.y, w.r * w.t, 0, 7); ctx.stroke();
    }
    for (const b of this.bits) {
      ctx.globalAlpha = Math.max(0, b.life / 0.6);
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
    }
    for (const q of this.pops) {
      ctx.globalAlpha = Math.min(1, q.life / 0.3);
      ctx.font = `800 ${q.size}px system-ui, sans-serif`;
      ctx.fillStyle = q.color;
      ctx.fillText(q.text, q.x, q.y);
    }
    if (this.banner) {
      ctx.globalAlpha = Math.min(1, this.banner.t / 0.4);
      ctx.fillStyle = '#fff';
      ctx.font = `800 ${this.banner.big ? 38 : 24}px system-ui, sans-serif`;
      ctx.fillText(this.banner.text, WIDTH / 2, 240);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // Shard bar along the top
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fillRect(0, 0, WIDTH, 6);
    ctx.fillStyle = '#7df0ff';
    ctx.fillRect(0, 0, WIDTH * Math.min(1, e.xp / e.need), 6);
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,63,110,${this.flash * 0.45})`; ctx.fillRect(0, 0, WIDTH, HEIGHT); }
  }
}
