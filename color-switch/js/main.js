// Bootstrap: canvas DPR sizing, DOM UI bindings, keyboard/pointer inputs, and RAF loop.
import { WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { Game } from './game.js';

const canvas = document.getElementById('game-canvas');
const hudScore = document.getElementById('hud-score');
const muteBtn = document.getElementById('mute-btn');
const screenStart = document.getElementById('screen-start');
const startBestWrap = document.getElementById('start-best-wrap');
const startBest = document.getElementById('start-best');
const playBtn = document.getElementById('play-btn');
const tapPrompt = document.getElementById('tap-prompt');
const screenGameOver = document.getElementById('screen-gameover');
const newBestBadge = document.getElementById('new-best-badge');
const finalScore = document.getElementById('final-score');
const finalBest = document.getElementById('final-best');
const retryBtn = document.getElementById('retry-btn');

let retryUnlockTimer = null;

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(WORLD_WIDTH * dpr);
  canvas.height = Math.round(WORLD_HEIGHT * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const ui = {
  setMuteState(muted) {
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.setAttribute('aria-label', muted ? 'Unmute sound effects' : 'Mute sound effects');
  },
  updateStartBest(best) {
    if (best > 0) {
      startBest.textContent = String(best);
      startBestWrap.hidden = false;
    } else {
      startBestWrap.hidden = true;
    }
  },
  showStart() {
    screenStart.hidden = false;
    screenGameOver.hidden = true;
    hudScore.hidden = true;
    tapPrompt.hidden = true;
  },
  showPlaying(score) {
    screenStart.hidden = true;
    screenGameOver.hidden = true;
    hudScore.hidden = false;
    hudScore.textContent = String(score);
  },
  setTapPrompt(visible) {
    tapPrompt.hidden = !visible;
  },
  updateScore(score) {
    hudScore.textContent = String(score);
    hudScore.classList.remove('pop');
    void hudScore.offsetWidth;
    hudScore.classList.add('pop');
  },
  showGameOver({ score, best, isNewBest, lockMs }) {
    hudScore.hidden = true;
    finalScore.textContent = String(score);
    finalBest.textContent = String(best);
    newBestBadge.hidden = !isNewBest;
    screenGameOver.hidden = false;

    clearTimeout(retryUnlockTimer);
    retryBtn.disabled = true;
    retryUnlockTimer = setTimeout(() => {
      retryBtn.disabled = false;
    }, lockMs);
  }
};

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

const game = new Game(canvas, ui);

// Controls: pointer / touch on canvas
canvas.addEventListener('pointerdown', e => {
  if (e.button !== undefined && e.button !== 0) return;
  e.preventDefault();
  game.handlePrimaryInput();
});

playBtn.addEventListener('click', e => {
  e.stopPropagation();
  game.startRun();
});

retryBtn.addEventListener('click', e => {
  e.stopPropagation();
  game.tryRetry();
});

muteBtn.addEventListener('click', e => {
  e.stopPropagation();
  game.toggleMute();
});

// Keyboard controls: Space / ArrowUp / W to bounce, Enter / Space to start or retry, M to mute
window.addEventListener('keydown', e => {
  if (e.repeat) return;

  if (e.code === 'KeyM') {
    game.toggleMute();
    return;
  }

  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    e.preventDefault();
    game.handlePrimaryInput();
    return;
  }

  if (e.code === 'Enter') {
    if (game.state === 'START') {
      e.preventDefault();
      game.startRun();
    } else if (game.state === 'GAMEOVER') {
      e.preventDefault();
      game.tryRetry();
    }
  }
});

// Main animation loop with clamped delta time inside Game.update
let lastTime = performance.now();
function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  game.update(dt);
  game.render();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
