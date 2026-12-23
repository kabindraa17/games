// Glowing player orb with gravity, fixed-impulse jump, trail, and squash-and-stretch.
import { COLORS, PHYSICS, WORLD_WIDTH } from './constants.js';

export class Player {
  constructor(x = WORLD_WIDTH / 2, y = 590, colorIndex = 0) {
    this.x = x;
    this.y = y;
    this.vy = 0;
    this.radius = PHYSICS.playerRadius;
    this.colorIndex = colorIndex;
    this.alive = true;

    this.scaleX = 1;
    this.scaleY = 1;
    this.flash = 0;
    this.hoverTime = 0;
    this.trail = [];
  }

  get color() {
    return COLORS[this.colorIndex];
  }

  jump() {
    this.vy = PHYSICS.jumpVelocity;
    // Brief vertical stretch on upward impulse
    this.scaleX = 0.82;
    this.scaleY = 1.22;
  }

  setColor(colorIndex) {
    this.colorIndex = colorIndex;
    this.flash = 1;
  }

  updateHover(dt, baseY) {
    this.hoverTime += dt;
    this.y = baseY + Math.sin(this.hoverTime * 4.5) * 6;
    this.vy = 0;
  }

  update(dt) {
    if (!this.alive) return;

    // Record trail point before integrating position
    this.trail.push({ x: this.x, y: this.y, color: this.color });
    if (this.trail.length > 12) {
      this.trail.shift();
    }

    // Semi-implicit Euler integration with clamped terminal velocity
    this.vy = Math.min(this.vy + PHYSICS.gravity * dt, PHYSICS.maxFallSpeed);
    this.y += this.vy * dt;

    // Smoothly relax squash/stretch back to (1, 1)
    const relax = Math.min(1, dt * 14);
    this.scaleX += (1 - this.scaleX) * relax;
    this.scaleY += (1 - this.scaleY) * relax;

    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 4);
    }
  }

  render(ctx, cameraY) {
    if (!this.alive) return;

    const screenY = this.y - cameraY;

    // Fading neon motion trail
    for (let i = 0; i < this.trail.length; i++) {
      const pt = this.trail[i];
      const t = (i + 1) / (this.trail.length + 1);
      const r = this.radius * t * 0.78;
      ctx.save();
      ctx.globalAlpha = t * 0.28;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - cameraY, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.x, screenY);
    ctx.scale(this.scaleX, this.scaleY);

    // Outer ambient glow
    const glowR = this.radius * (2.25 + this.flash * 0.8);
    const glow = ctx.createRadialGradient(0, 0, this.radius * 0.2, 0, 0, glowR);
    glow.addColorStop(0, this.color);
    glow.addColorStop(0.45, `${this.color}55`);
    glow.addColorStop(1, `${this.color}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Solid glowing core
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Crisp bright center highlight
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(-this.radius * 0.28, -this.radius * 0.28, this.radius * 0.34, 0, Math.PI * 2);
    ctx.fill();

    // Flash ring on color switch
    if (this.flash > 0) {
      ctx.globalAlpha = this.flash * 0.8;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + (1 - this.flash) * 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
