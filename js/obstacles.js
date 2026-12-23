// Modular obstacle classes with accurate angular/capsule/AABB collision math and edge forgiveness.
import { COLORS, PHYSICS, WORLD_WIDTH, normalizeAngle } from './constants.js';
import { CollectibleStar } from './entities.js';

export class Obstacle {
  constructor(y) {
    this.y = y;
    this.passed = false;
    this.star = null;
  }

  // Returns the color indices present on this obstacle for ColorSwitcher guarantee logic.
  getAvailableColors() {
    return [0, 1, 2, 3];
  }

  getTopY() {
    return this.y - 60;
  }

  getBottomY() {
    return this.y + 60;
  }

  // Passing above scoreY awards +1 point for clearing the gate.
  getScoreY() {
    return this.getTopY() + 10;
  }

  update(dt) {
    if (this.star) this.star.update(dt);
  }

  checkCollision(_player) {
    return false;
  }

  render(_ctx, _cameraY) {}
}

// Helper: shared angular ring collision check with radial & seam forgiveness.
function checkRingHit(player, cx, cy, innerRadius, outerRadius, angle, colors) {
  const dx = player.x - cx;
  const dy = player.y - cy;
  const dist = Math.hypot(dx, dy);
  const r = Math.max(4, player.radius - PHYSICS.edgeForgiveness);

  // Fast radial band check: player must overlap the annulus [innerRadius, outerRadius].
  if (dist + r <= innerRadius || dist - r >= outerRadius) {
    return false;
  }

  // Convert player position into the ring's local angular frame [0, 2π).
  const relAngle = normalizeAngle(Math.atan2(dy, dx) - angle);
  const quarter = Math.PI / 2;
  const segIndex = Math.floor(relAngle / quarter) % 4;

  if (colors[segIndex] === player.colorIndex) {
    return false;
  }

  // Seam forgiveness: if player grazes within a tiny angular margin of an adjacent
  // segment that matches their color, forgive the near-miss so gameplay feels fair.
  const angleOffsetInSeg = relAngle - segIndex * quarter;
  const seamMargin = Math.min(0.11, (r / Math.max(dist, 20)) * 0.45);
  if (angleOffsetInSeg < seamMargin) {
    const prevIndex = (segIndex + 3) % 4;
    if (colors[prevIndex] === player.colorIndex) return false;
  } else if (quarter - angleOffsetInSeg < seamMargin) {
    const nextIndex = (segIndex + 1) % 4;
    if (colors[nextIndex] === player.colorIndex) return false;
  }

  return true;
}

// Helper: draws a crisp 4-segment neon ring.
function drawSegmentedRing(ctx, cx, sy, innerRadius, outerRadius, angle, colors) {
  const midRadius = (innerRadius + outerRadius) / 2;
  const thickness = outerRadius - innerRadius;
  const quarter = Math.PI / 2;
  // Tiny gap between segments keeps neon edges crisp.
  const gap = 0.018;

  ctx.save();
  ctx.lineWidth = thickness;
  ctx.lineCap = 'butt';

  for (let i = 0; i < 4; i++) {
    const start = angle + i * quarter + gap;
    const end = angle + (i + 1) * quarter - gap;
    const color = COLORS[colors[i]];

    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(cx, sy, midRadius, start, end);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 1. Rotating Ring: 4 colored quadrants spinning clockwise or counter-clockwise,
 * with a bonus collectible star floating in the center.
 */
export class RotatingRingObstacle extends Obstacle {
  constructor(y, { speed = 1.35, direction = 1, radius = 88, thickness = 16, withStar = true } = {}) {
    super(y);
    this.cx = WORLD_WIDTH / 2;
    this.outerRadius = radius;
    this.thickness = thickness;
    this.innerRadius = radius - thickness;
    this.angle = Math.random() * Math.PI * 2;
    this.angularVelocity = speed * direction;
    this.colors = [0, 1, 2, 3];
    if (withStar) {
      this.star = new CollectibleStar(this.cx, y);
    }
  }

  getTopY() {
    return this.y - this.outerRadius;
  }

  getBottomY() {
    return this.y + this.outerRadius;
  }

  update(dt) {
    super.update(dt);
    this.angle = normalizeAngle(this.angle + this.angularVelocity * dt);
  }

  checkCollision(player) {
    return checkRingHit(
      player,
      this.cx,
      this.y,
      this.innerRadius,
      this.outerRadius,
      this.angle,
      this.colors
    );
  }

  render(ctx, cameraY) {
    const sy = this.y - cameraY;
    drawSegmentedRing(ctx, this.cx, sy, this.innerRadius, this.outerRadius, this.angle, this.colors);
    if (this.star) this.star.render(ctx, cameraY);
  }
}

/**
 * 2. Double Concentric Ring (introduced after score 5):
 * Two rings spinning in opposite directions.
 *
 * Phase & color-order guarantee:
 * Outer ring uses [0, 1, 2, 3] with angle = u, while inner ring uses reversed order
 * [0, 3, 2, 1] with angle = (π/2 - u) spinning at -ω. Because of this reflection symmetry,
 * every single color aligns cleanly on BOTH rings at the vertical centerline (top and bottom),
 * so no matter what color the player has, a fair pass-through window opens every revolution.
 */
export class DoubleConcentricRingObstacle extends Obstacle {
  constructor(y, { speed = 1.15, direction = 1, withStar = true } = {}) {
    super(y);
    this.cx = WORLD_WIDTH / 2;

    this.outerRadius = 112;
    this.outerInner = 97;

    this.innerOuter = 90;
    this.innerInner = 75;

    this.phase = Math.random() * Math.PI * 2;
    this.angularVelocity = speed * direction;

    this.outerColors = [0, 1, 2, 3];
    this.innerColors = [0, 3, 2, 1];

    if (withStar) {
      this.star = new CollectibleStar(this.cx, y);
    }
  }

  get outerAngle() {
    return normalizeAngle(this.phase);
  }

  get innerAngle() {
    return normalizeAngle(Math.PI / 2 - this.phase);
  }

  getTopY() {
    return this.y - this.outerRadius;
  }

  getBottomY() {
    return this.y + this.outerRadius;
  }

  update(dt) {
    super.update(dt);
    this.phase = normalizeAngle(this.phase + this.angularVelocity * dt);
  }

  checkCollision(player) {
    if (
      checkRingHit(
        player,
        this.cx,
        this.y,
        this.outerInner,
        this.outerRadius,
        this.outerAngle,
        this.outerColors
      )
    ) {
      return true;
    }

    return checkRingHit(
      player,
      this.cx,
      this.y,
      this.innerInner,
      this.innerOuter,
      this.innerAngle,
      this.innerColors
    );
  }

  render(ctx, cameraY) {
    const sy = this.y - cameraY;
    drawSegmentedRing(ctx, this.cx, sy, this.outerInner, this.outerRadius, this.outerAngle, this.outerColors);
    drawSegmentedRing(ctx, this.cx, sy, this.innerInner, this.innerOuter, this.innerAngle, this.innerColors);
    if (this.star) this.star.render(ctx, cameraY);
  }
}

/**
 * 3. Sliding Horizontal Bar:
 * Four colored blocks spanning the canvas width, gliding smoothly and wrapping seamlessly.
 */
export class SlidingBarObstacle extends Obstacle {
  constructor(y, { speed = 135, direction = 1, height = 20 } = {}) {
    super(y);
    this.height = height;
    this.halfHeight = height / 2;
    this.blockWidth = WORLD_WIDTH / 4;
    this.offset = Math.random() * WORLD_WIDTH;
    this.vx = speed * direction;
    this.colors = [0, 1, 2, 3];
  }

  getTopY() {
    return this.y - this.halfHeight;
  }

  getBottomY() {
    return this.y + this.halfHeight;
  }

  getScoreY() {
    return this.y - this.halfHeight;
  }

  update(dt) {
    super.update(dt);
    this.offset = ((this.offset + this.vx * dt) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH;
  }

  // Bounding-box check with horizontal corner forgiveness.
  checkCollision(player) {
    const r = Math.max(4, player.radius - PHYSICS.edgeForgiveness);

    // Vertical AABB overlap
    if (player.y + r <= this.y - this.halfHeight || player.y - r >= this.y + this.halfHeight) {
      return false;
    }

    // Check left/center/right sample points across the forgiven horizontal span
    const span = r * 0.55;
    const samples = [player.x - span, player.x, player.x + span];
    let hitMismatch = false;
    let touchesMatch = false;

    for (const sx of samples) {
      const wrappedX = ((sx - this.offset) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH;
      const blockIdx = Math.floor(wrappedX / this.blockWidth) % 4;
      if (this.colors[blockIdx] === player.colorIndex) {
        touchesMatch = true;
      } else {
        hitMismatch = true;
      }
    }

    // If center sample is inside the matching block, forgive minor corner grazes
    const centerWrapped = ((player.x - this.offset) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH;
    const centerIdx = Math.floor(centerWrapped / this.blockWidth) % 4;
    if (this.colors[centerIdx] === player.colorIndex && touchesMatch) {
      return false;
    }

    return hitMismatch;
  }

  render(ctx, cameraY) {
    const sy = this.y - cameraY - this.halfHeight;
    const gap = 3;

    ctx.save();
    // Draw across [-WORLD_WIDTH, WORLD_WIDTH * 2] to wrap seamlessly at screen edges
    for (let copy = -1; copy <= 1; copy++) {
      for (let i = 0; i < 4; i++) {
        const bx = this.offset + copy * WORLD_WIDTH + i * this.blockWidth;
        if (bx + this.blockWidth < -4 || bx > WORLD_WIDTH + 4) continue;

        const color = COLORS[this.colors[i]];
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 10;

        ctx.beginPath();
        ctx.roundRect(bx + gap / 2, sy, this.blockWidth - gap, this.height, 6);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

/**
 * 4. Cross / Plus Gate:
 * Four colored arms spinning around a pivot offset to the left or right of center
 * so the arms sweep cleanly across the player's vertical lane.
 */
export class CrossGateObstacle extends Obstacle {
  constructor(y, { speed = 1.4, direction = 1, side = 1 } = {}) {
    super(y);
    this.armLength = 104;
    this.armWidth = 18;
    this.armHalfWidth = this.armWidth / 2;
    // Offset pivot off-center so the orb passes through the sweeping arms, never the hub
    this.cx = WORLD_WIDTH / 2 + side * 56;
    this.angle = Math.random() * Math.PI * 2;
    this.angularVelocity = speed * direction;
    this.colors = [0, 1, 2, 3];
  }

  getTopY() {
    return this.y - this.armLength;
  }

  getBottomY() {
    return this.y + this.armLength;
  }

  getScoreY() {
    return this.y - this.armLength * 0.72;
  }

  update(dt) {
    super.update(dt);
    this.angle = normalizeAngle(this.angle + this.angularVelocity * dt);
  }

  // Oriented capsule collision math:
  // Rotate the player's offset into the cross's local frame (-angle) so all 4 arms
  // align directly with the +X, +Y, -X, -Y axes, then measure exact point-to-segment distance.
  checkCollision(player) {
    const dx = player.x - this.cx;
    const dy = player.y - this.y;
    const r = Math.max(4, player.radius - PHYSICS.edgeForgiveness);
    const maxReach = this.armLength + this.armHalfWidth + r;

    // Quick bounding circle rejection
    if (dx * dx + dy * dy > maxReach * maxReach) {
      return false;
    }

    const cos = Math.cos(-this.angle);
    const sin = Math.sin(-this.angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;

    // 4 axis-aligned arm segments in local coordinates
    const arms = [
      { dirX: 1, dirY: 0, color: this.colors[0] },
      { dirX: 0, dirY: 1, color: this.colors[1] },
      { dirX: -1, dirY: 0, color: this.colors[2] },
      { dirX: 0, dirY: -1, color: this.colors[3] }
    ];

    const hitThreshold = this.armHalfWidth + r;
    const hitSq = hitThreshold * hitThreshold;
    let hitsMismatch = false;
    let hitsMatch = false;

    for (const arm of arms) {
      // Project local point onto segment [10, armLength] (starting just outside hub center)
      const proj = Math.max(8, Math.min(this.armLength, lx * arm.dirX + ly * arm.dirY));
      const closestX = arm.dirX * proj;
      const closestY = arm.dirY * proj;
      const distSq = (lx - closestX) ** 2 + (ly - closestY) ** 2;

      if (distSq < hitSq) {
        if (arm.color === player.colorIndex) {
          hitsMatch = true;
        } else {
          hitsMismatch = true;
        }
      }
    }

    return hitsMismatch && !hitsMatch;
  }

  render(ctx, cameraY) {
    const sy = this.y - cameraY;

    ctx.save();
    ctx.translate(this.cx, sy);
    ctx.rotate(this.angle);
    ctx.lineCap = 'round';
    ctx.lineWidth = this.armWidth;

    const dirs = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1]
    ];

    for (let i = 0; i < 4; i++) {
      const color = COLORS[this.colors[i]];
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;

      ctx.beginPath();
      ctx.moveTo(dirs[i][0] * 14, dirs[i][1] * 14);
      ctx.lineTo(dirs[i][0] * this.armLength, dirs[i][1] * this.armLength);
      ctx.stroke();
    }

    // Neutral dark pivot cap with glowing rim
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#18182C';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }
}
