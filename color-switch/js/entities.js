// Interactive pickups and visual juice: ColorSwitcher, CollectibleStar, Particle, PulseRing, FloatingScore.
import { COLORS } from './constants.js';

export class ColorSwitcher {
  constructor(x, y, targetObstacle = null) {
    this.x = x;
    this.y = y;
    this.radius = 15;
    this.angle = 0;
    this.pulse = 0;
    this.collected = false;
    // Reference to the next upcoming obstacle so we guarantee a valid color.
    this.targetObstacle = targetObstacle;
  }

  update(dt) {
    this.angle += dt * 3.1;
    this.pulse += dt * 4.5;
  }

  checkCollect(player) {
    if (this.collected || !player.alive) return false;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const hitDist = this.radius + player.radius + 4;
    if (dx * dx + dy * dy <= hitDist * hitDist) {
      this.collected = true;
      return true;
    }
    return false;
  }

  // Color-guarantee logic:
  // Query the upcoming obstacle for the color indices it actually contains.
  // Prefer a color different from the player's current color so every pickup
  // feels meaningful, while guaranteeing the player can never receive an impossible color.
  pickGuaranteedColor(currentColorIndex) {
    const allowed = this.targetObstacle
      ? this.targetObstacle.getAvailableColors()
      : [0, 1, 2, 3];
    const alternatives = allowed.filter(c => c !== currentColorIndex);
    const pool = alternatives.length > 0 ? alternatives : allowed;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  render(ctx, cameraY) {
    if (this.collected) return;
    const sy = this.y - cameraY;
    const scale = 1 + Math.sin(this.pulse) * 0.08;

    ctx.save();
    ctx.translate(this.x, sy);
    ctx.scale(scale, scale);

    // Subtle outer halo
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 5 + Math.sin(this.pulse) * 2, 0, Math.PI * 2);
    ctx.stroke();

    // Four spinning neon quadrants
    ctx.rotate(this.angle);
    for (let i = 0; i < 4; i++) {
      const start = i * (Math.PI / 2);
      const end = start + Math.PI / 2;
      ctx.fillStyle = COLORS[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, this.radius, start, end);
      ctx.closePath();
      ctx.fill();
    }

    // Inner dark ring to keep quadrants crisp
    ctx.fillStyle = '#0F0F1A';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export class CollectibleStar {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 12;
    this.angle = 0;
    this.pulse = Math.random() * Math.PI * 2;
    this.collected = false;
  }

  update(dt) {
    this.angle += dt * 1.4;
    this.pulse += dt * 5;
  }

  checkCollect(player) {
    if (this.collected || !player.alive) return false;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const hitDist = this.radius + player.radius + 4;
    if (dx * dx + dy * dy <= hitDist * hitDist) {
      this.collected = true;
      return true;
    }
    return false;
  }

  render(ctx, cameraY) {
    if (this.collected) return;
    const sy = this.y - cameraY;
    const scale = 1 + Math.sin(this.pulse) * 0.12;

    ctx.save();
    ctx.translate(this.x, sy);
    ctx.rotate(this.angle);
    ctx.scale(scale, scale);

    ctx.shadowColor = '#FFFFFF';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#FFF8D6';

    ctx.beginPath();
    const spikes = 5;
    const outer = this.radius;
    const inner = this.radius * 0.46;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export class Particle {
  constructor(x, y, color, { speedMin = 80, speedMax = 340, sizeMin = 2.5, sizeMax = 6.5, life = 0.7, gravity = 460 } = {}) {
    const angle = Math.random() * Math.PI * 2;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.size = sizeMin + Math.random() * (sizeMax - sizeMin);
    this.color = color;
    this.life = life * (0.7 + Math.random() * 0.5);
    this.maxLife = this.life;
    this.gravity = gravity;
  }

  update(dt) {
    this.life -= dt;
    this.vx *= Math.pow(0.28, dt);
    this.vy += this.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  get dead() {
    return this.life <= 0;
  }

  render(ctx, cameraY) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(this.x, this.y - cameraY, this.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class PulseRing {
  constructor(x, y, color, maxRadius = 64, duration = 0.42, lineWidth = 3.5) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.maxRadius = maxRadius;
    this.duration = duration;
    this.lineWidth = lineWidth;
    this.elapsed = 0;
  }

  update(dt) {
    this.elapsed += dt;
  }

  get dead() {
    return this.elapsed >= this.duration;
  }

  render(ctx, cameraY) {
    const t = Math.min(1, this.elapsed / this.duration);
    const ease = 1 - Math.pow(1 - t, 3);
    const r = 10 + ease * (this.maxRadius - 10);

    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.85;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = Math.max(1, this.lineWidth * (1 - t * 0.6));
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(this.x, this.y - cameraY, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export class FloatingScore {
  constructor(x, y, text, color = '#FFFFFF') {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.elapsed = 0;
    this.duration = 0.65;
  }

  update(dt) {
    this.elapsed += dt;
    this.y -= dt * 44;
  }

  get dead() {
    return this.elapsed >= this.duration;
  }

  render(ctx, cameraY) {
    const t = Math.min(1, this.elapsed / this.duration);
    ctx.save();
    ctx.globalAlpha = 1 - Math.pow(t, 2);
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    ctx.fillText(this.text, this.x, this.y - cameraY);
    ctx.restore();
  }
}
