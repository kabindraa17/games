// Main Game controller: state machine, procedural spawner, one-way camera, juice, and rendering.
import {
  BG_COLOR,
  CAMERA,
  COLORS,
  GAMEOVER_INPUT_LOCK_MS,
  PHYSICS,
  STORAGE_KEYS,
  WORLD_HEIGHT,
  WORLD_WIDTH
} from './constants.js';
import { ColorSwitcher, FloatingScore, Particle, PulseRing } from './entities.js';
import {
  CrossGateObstacle,
  DoubleConcentricRingObstacle,
  RotatingRingObstacle,
  SlidingBarObstacle
} from './obstacles.js';
import { Player } from './player.js';
import { SoundManager } from './sound.js';

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ui = ui;
    this.sound = new SoundManager();

    this.state = 'START'; // 'START' | 'PLAYING' | 'GAMEOVER'
    this.score = 0;
    this.bestScore = this._loadBestScore();
    this.isNewBest = false;

    this.cameraY = 0;
    this.targetCameraY = 0;
    this.awaitingFirstJump = false;
    this.gameOverTimestamp = 0;

    // Brief 4-5 frame screen shake on death
    this.shakeFrames = 0;
    this.shakeMagnitude = 0;

    this.player = new Player();
    this.obstacles = [];
    this.switchers = [];
    this.particles = [];
    this.pulses = [];
    this.floatingScores = [];

    this.spawnCount = 0;
    this.lastType = null;
    this.sameTypeStreak = 0;

    // Ambient subtle background stars (purely procedural)
    this.bgDots = Array.from({ length: 34 }, () => ({
      x: Math.random() * WORLD_WIDTH,
      y: Math.random() * WORLD_HEIGHT,
      r: 0.9 + Math.random() * 1.4,
      alpha: 0.08 + Math.random() * 0.22,
      phase: Math.random() * Math.PI * 2,
      speed: 1 + Math.random() * 1.6
    }));

    // Preview obstacle rendered behind the Start Screen
    this.previewRing = new RotatingRingObstacle(WORLD_HEIGHT * 0.44, {
      speed: 0.95,
      direction: 1,
      radius: 96,
      thickness: 15,
      withStar: false
    });
    this.previewTime = 0;

    this._syncUI();
  }

  _loadBestScore() {
    try {
      const v = Number.parseInt(localStorage.getItem(STORAGE_KEYS.bestScore) || '0', 10);
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch {
      return 0;
    }
  }

  _saveBestScore(val) {
    try {
      localStorage.setItem(STORAGE_KEYS.bestScore, String(val));
    } catch {
      // Ignore storage errors
    }
  }

  _syncUI() {
    this.ui.setMuteState(this.sound.muted);
    this.ui.updateStartBest(this.bestScore);
    this.ui.showStart();
  }

  toggleMute() {
    const muted = this.sound.toggleMute();
    this.ui.setMuteState(muted);
  }

  startRun() {
    this.sound.unlock();
    this.state = 'PLAYING';
    this.score = 0;
    this.isNewBest = false;
    this.cameraY = 0;
    this.targetCameraY = 0;
    this.awaitingFirstJump = true;
    this.shakeFrames = 0;
    this.shakeMagnitude = 0;

    this.obstacles = [];
    this.switchers = [];
    this.particles = [];
    this.pulses = [];
    this.floatingScores = [];
    this.spawnCount = 0;
    this.lastType = null;
    this.sameTypeStreak = 0;

    // Spawn the initial set of obstacles above the player
    const firstObs = this._spawnInitialObstacles();
    const validStartColors = firstObs.getAvailableColors();
    const startColor = validStartColors[Math.floor(Math.random() * validStartColors.length)];

    this.playerStartY = WORLD_HEIGHT * 0.77;
    this.player = new Player(WORLD_WIDTH / 2, this.playerStartY, startColor);

    this.ui.showPlaying(0);
    this.ui.setTapPrompt(true);
  }

  handlePrimaryInput() {
    this.sound.unlock();

    if (this.state === 'START') {
      this.startRun();
      return;
    }

    if (this.state === 'PLAYING' && this.player.alive) {
      if (this.awaitingFirstJump) {
        this.awaitingFirstJump = false;
        this.ui.setTapPrompt(false);
      }
      this.player.jump();
      this.sound.playBounce();

      // Tiny upward jump dust particles
      for (let i = 0; i < 5; i++) {
        this.particles.push(
          new Particle(this.player.x, this.player.y + this.player.radius * 0.6, this.player.color, {
            speedMin: 25,
            speedMax: 95,
            sizeMin: 1.8,
            sizeMax: 3.4,
            life: 0.28,
            gravity: 160
          })
        );
      }
      return;
    }

    if (this.state === 'GAMEOVER') {
      this.tryRetry();
    }
  }

  tryRetry() {
    if (this.state !== 'GAMEOVER') return;
    if (performance.now() - this.gameOverTimestamp < GAMEOVER_INPUT_LOCK_MS) {
      return;
    }
    this.startRun();
  }

  // Difficulty curve: gently ramps speed (capped at 1.85x) and narrows open gaps slightly.
  _getDifficulty() {
    const level = Math.max(this.score, this.spawnCount);
    return {
      speedScale: Math.min(1 + level * 0.032, 1.85),
      openGap: Math.max(128, 170 - level * 1.45)
    };
  }

  _pickNextObstacleType() {
    // First obstacle is always the iconic Rotating Ring.
    if (this.spawnCount === 0) return 'ring';

    // Double Concentric Ring unlocks after score 5 (or 5th spawned gate once progressing).
    const pool = ['ring', 'bar', 'cross'];
    if (this.score >= 5 || this.spawnCount >= 6) {
      pool.push('doubleRing');
    }

    // Prevent the same pattern appearing more than twice in a row.
    const candidates =
      this.sameTypeStreak >= 2 ? pool.filter(t => t !== this.lastType) : pool;

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    if (chosen === this.lastType) {
      this.sameTypeStreak += 1;
    } else {
      this.lastType = chosen;
      this.sameTypeStreak = 1;
    }
    return chosen;
  }

  _createObstacle(type, centerY) {
    const { speedScale } = this._getDifficulty();
    const dir = Math.random() < 0.5 ? 1 : -1;

    switch (type) {
      case 'doubleRing':
        return new DoubleConcentricRingObstacle(centerY, {
          speed: 1.08 * speedScale,
          direction: dir,
          withStar: true
        });
      case 'bar':
        return new SlidingBarObstacle(centerY, {
          speed: 122 * speedScale,
          direction: dir
        });
      case 'cross':
        return new CrossGateObstacle(centerY, {
          speed: 1.32 * speedScale,
          direction: dir,
          side: Math.random() < 0.5 ? -1 : 1
        });
      case 'ring':
      default:
        return new RotatingRingObstacle(centerY, {
          speed: 1.32 * speedScale,
          direction: dir,
          withStar: true
        });
    }
  }

  _estimateHalfHeight(type) {
    switch (type) {
      case 'doubleRing': return 112;
      case 'cross': return 104;
      case 'bar': return 10;
      case 'ring':
      default: return 88;
    }
  }

  _spawnInitialObstacles() {
    const first = this._createObstacle('ring', WORLD_HEIGHT * 0.43);
    this.obstacles.push(first);
    this.spawnCount = 1;
    this.lastType = 'ring';
    this.sameTypeStreak = 1;

    this._spawnAhead();
    return first;
  }

  _spawnAhead() {
    // Keep spawning obstacles well above the top of the current camera viewport
    const spawnHorizon = this.cameraY - WORLD_HEIGHT * 0.85;

    while (this.obstacles.length === 0 || this.obstacles[this.obstacles.length - 1].getTopY() > spawnHorizon) {
      const prev = this.obstacles[this.obstacles.length - 1];
      const { openGap } = this._getDifficulty();
      const nextType = this._pickNextObstacleType();
      const halfH = this._estimateHalfHeight(nextType);

      // Position next obstacle cleanly above prev with guaranteed open airspace
      const nextCenterY = prev.getTopY() - openGap - halfH;
      const nextObs = this._createObstacle(nextType, nextCenterY);
      this.obstacles.push(nextObs);
      this.spawnCount += 1;

      // Place a Color Switcher right in the midpoint of the safe gap, linked to nextObs
      const switcherY = (prev.getTopY() + nextObs.getBottomY()) / 2;
      this.switchers.push(new ColorSwitcher(WORLD_WIDTH / 2, switcherY, nextObs));
    }
  }

  _addPoint(x, y, { isStar = false } = {}) {
    this.score += 1;
    this.ui.updateScore(this.score);

    if (isStar) {
      this.sound.playStar();
      this.pulses.push(new PulseRing(x, y, '#FFF4B8', 54, 0.4, 3));
      this.floatingScores.push(new FloatingScore(x, y - 10, '★ +1', '#FFC400'));
      for (let i = 0; i < 16; i++) {
        this.particles.push(
          new Particle(x, y, i % 2 === 0 ? '#FFC400' : '#FFFFFF', {
            speedMin: 60,
            speedMax: 220,
            sizeMin: 2,
            sizeMax: 4.5,
            life: 0.5,
            gravity: 200
          })
        );
      }
    } else {
      this.sound.playPoint(this.score);
      this.pulses.push(new PulseRing(x, y, this.player.color, 68, 0.42, 3));
      this.floatingScores.push(new FloatingScore(x + 26, y - 8, '+1', '#FFFFFF'));
    }
  }

  _triggerGameOver() {
    if (this.state !== 'PLAYING') return;

    this.player.alive = false;
    this.state = 'GAMEOVER';
    this.gameOverTimestamp = performance.now();
    this.sound.playShatter();
    this.ui.setTapPrompt(false);

    // 4-frame screen shake
    this.shakeFrames = 5;
    this.shakeMagnitude = 9;

    // Shatter burst in the player's color + neon palette accents
    const burstY = Math.min(this.player.y, this.cameraY + WORLD_HEIGHT - 12);
    for (let i = 0; i < 48; i++) {
      const color = i < 32 ? this.player.color : COLORS[i % COLORS.length];
      this.particles.push(
        new Particle(this.player.x, burstY, color, {
          speedMin: 70,
          speedMax: 400,
          sizeMin: 2.5,
          sizeMax: 7,
          life: 0.85,
          gravity: 520
        })
      );
    }
    this.pulses.push(new PulseRing(this.player.x, burstY, this.player.color, 110, 0.45, 4));

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.isNewBest = true;
      this._saveBestScore(this.bestScore);
    }

    this.ui.showGameOver({
      score: this.score,
      best: this.bestScore,
      isNewBest: this.isNewBest,
      lockMs: GAMEOVER_INPUT_LOCK_MS
    });
  }

  update(rawDt) {
    // Clamp delta time so tab switches or frame drops never break physics
    const dt = Math.min(rawDt, PHYSICS.maxDeltaTime);

    for (const dot of this.bgDots) {
      dot.phase += dt * dot.speed;
    }

    if (this.shakeFrames > 0) {
      this.shakeFrames -= 1;
      this.shakeMagnitude *= 0.78;
    }

    if (this.state === 'START') {
      this.previewTime += dt;
      this.previewRing.update(dt);
      return;
    }

    // Always animate juice even after death so the shatter burst plays out cleanly
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update(dt);
      if (this.particles[i].dead) this.particles.splice(i, 1);
    }
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      this.pulses[i].update(dt);
      if (this.pulses[i].dead) this.pulses.splice(i, 1);
    }
    for (let i = this.floatingScores.length - 1; i >= 0; i--) {
      this.floatingScores[i].update(dt);
      if (this.floatingScores[i].dead) this.floatingScores.splice(i, 1);
    }

    if (this.state === 'GAMEOVER') {
      // Gently keep obstacles turning in the background
      for (const obs of this.obstacles) obs.update(dt * 0.35);
      return;
    }

    // PLAYING state
    if (this.awaitingFirstJump) {
      this.player.updateHover(dt, this.playerStartY);
    } else {
      this.player.update(dt);
    }

    // One-way smooth camera: scrolls upward when player climbs above midpoint
    const playerScreenY = this.player.y - this.cameraY;
    if (playerScreenY < CAMERA.followLine) {
      const desired = this.player.y - CAMERA.followLine;
      if (desired < this.targetCameraY) {
        this.targetCameraY = desired;
      }
    }
    if (this.targetCameraY < this.cameraY) {
      this.cameraY += (this.targetCameraY - this.cameraY) * Math.min(1, dt * CAMERA.smoothSpeed);
    }

    // Falling below the bottom edge ends the run
    if (this.player.y - this.cameraY > WORLD_HEIGHT + this.player.radius + 12) {
      this._triggerGameOver();
      return;
    }

    // Update obstacles, check collisions, bonus stars, and gate-clear scoring
    for (const obs of this.obstacles) {
      obs.update(dt);

      if (obs.star && obs.star.checkCollect(this.player)) {
        this._addPoint(obs.star.x, obs.star.y, { isStar: true });
      }

      if (obs.checkCollision(this.player)) {
        this._triggerGameOver();
        return;
      }

      if (!obs.passed && this.player.y < obs.getScoreY()) {
        obs.passed = true;
        this._addPoint(this.player.x, obs.getScoreY(), { isStar: false });
      }
    }

    // Update color switchers and apply guaranteed valid color on pickup
    for (const sw of this.switchers) {
      sw.update(dt);
      if (sw.checkCollect(this.player)) {
        const nextColor = sw.pickGuaranteedColor(this.player.colorIndex);
        this.player.setColor(nextColor);
        this.sound.playSwitch();
        this.pulses.push(new PulseRing(sw.x, sw.y, COLORS[nextColor], 72, 0.42, 3.5));

        for (let i = 0; i < 14; i++) {
          this.particles.push(
            new Particle(sw.x, sw.y, COLORS[i % COLORS.length], {
              speedMin: 55,
              speedMax: 190,
              sizeMin: 2,
              sizeMax: 4.2,
              life: 0.45,
              gravity: 120
            })
          );
        }
      }
    }

    // Spawn upcoming gates and recycle objects that have fallen below the camera
    this._spawnAhead();
    const cullY = this.cameraY + WORLD_HEIGHT + CAMERA.cullMargin;
    this.obstacles = this.obstacles.filter(obs => obs.getTopY() < cullY);
    this.switchers = this.switchers.filter(sw => !sw.collected && sw.y < cullY);
  }

  _renderBackground(ctx) {
    // Deep neon-arcade dark backdrop
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Soft central vertical aura
    const grad = ctx.createRadialGradient(
      WORLD_WIDTH / 2,
      WORLD_HEIGHT * 0.45,
      20,
      WORLD_WIDTH / 2,
      WORLD_HEIGHT * 0.45,
      WORLD_WIDTH * 0.9
    );
    grad.addColorStop(0, 'rgba(157, 78, 221, 0.08)');
    grad.addColorStop(0.55, 'rgba(0, 229, 255, 0.03)');
    grad.addColorStop(1, 'rgba(15, 15, 26, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle parallax dust motes
    for (const dot of this.bgDots) {
      const py = ((dot.y - this.cameraY * 0.2) % WORLD_HEIGHT + WORLD_HEIGHT) % WORLD_HEIGHT;
      const alpha = dot.alpha * (0.65 + 0.35 * Math.sin(dot.phase));
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(dot.x, py, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.save();

    // Apply brief decaying screen shake on impact
    if (this.shakeFrames > 0) {
      const ox = (Math.random() * 2 - 1) * this.shakeMagnitude;
      const oy = (Math.random() * 2 - 1) * this.shakeMagnitude;
      ctx.translate(ox, oy);
    }

    this._renderBackground(ctx);

    if (this.state === 'START') {
      this.previewRing.render(ctx, 0);

      // Gentle bobbing preview orb inside the start ring
      const bobY = this.previewRing.y + Math.sin(this.previewTime * 3.2) * 14;
      const colorIdx = Math.floor(this.previewTime * 0.9) % COLORS.length;
      const col = COLORS[colorIdx];
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 18;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(WORLD_WIDTH / 2, bobY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
      return;
    }

    // Render world entities
    for (const pulse of this.pulses) {
      pulse.render(ctx, this.cameraY);
    }
    for (const obs of this.obstacles) {
      obs.render(ctx, this.cameraY);
    }
    for (const sw of this.switchers) {
      sw.render(ctx, this.cameraY);
    }

    this.player.render(ctx, this.cameraY);

    for (const p of this.particles) {
      p.render(ctx, this.cameraY);
    }
    for (const fs of this.floatingScores) {
      fs.render(ctx, this.cameraY);
    }

    ctx.restore();
  }
}
