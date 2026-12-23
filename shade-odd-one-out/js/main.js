// Main controller connecting ColorGenerator, SoundManager, GameState, and UI.
import { ColorGenerator } from './color-generator.js';
import { ADVANCE_DELAY_MS, GameState, REVEAL_DELAY_MS } from './game-state.js';
import { SoundManager } from './sound.js';
import { UI } from './ui.js';

const state = new GameState();
const sound = new SoundManager();
const ui = new UI();

let advanceTimer = null;
let revealTimer = null;
let lastFrameTime = 0;
let rafId = null;

function clearTimers() {
  clearTimeout(advanceTimer);
  clearTimeout(revealTimer);
  advanceTimer = null;
  revealTimer = null;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function nextBoard() {
  const board = ColorGenerator.generateBoard(state.score, state.lastOddIndex);
  state.board = board;
  state.lastOddIndex = board.oddIndex;
  state.onNewBoard();
  ui.renderBoard(board);
}

function beginRevealAndEnd() {
  if (state.phase === 'REVEALING' || state.phase === 'GAMEOVER') return;

  // Lock input during the ~1s reveal so accidental clicks or double-taps are ignored.
  state.phase = 'REVEALING';
  clearTimers();
  sound.playFinish();

  if (state.board) {
    ui.revealOddTile(state.board.oddIndex);
  }

  revealTimer = setTimeout(() => {
    state.finalizeRun();
    ui.showGameOver({
      score: state.score,
      best: state.getBestScore(),
      isNewBest: state.isNewBest,
      accuracy: state.getAccuracy(),
      tapAccuracy: state.getTapAccuracy(),
      avgResponseSec: state.getAverageResponseSec(),
      bestStreak: state.bestStreak,
      rank: GameState.getVisionRank(state.score)
    });
  }, REVEAL_DELAY_MS);
}

function timerLoop(now) {
  if (state.phase !== 'PLAYING' && state.phase !== 'ADVANCING') {
    rafId = null;
    return;
  }

  const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;

  const { expired, tickSecond } = state.tickTimer(dt);
  if (state.mode === 'classic') {
    ui.updateTimer(state.timeLeft);
  }

  if (tickSecond !== null) {
    sound.playTick(tickSecond);
  }

  if (expired) {
    beginRevealAndEnd();
    return;
  }

  rafId = requestAnimationFrame(timerLoop);
}

function startRun() {
  sound.unlock();
  clearTimers();
  state.resetForRun();
  ui.showPlaying(state.mode);
  nextBoard();

  if (state.mode === 'classic') {
    ui.updateTimer(state.timeLeft);
  }
  lastFrameTime = performance.now();
  rafId = requestAnimationFrame(timerLoop);
}

function handleTileTap(index) {
  // Strict phase guard prevents double-taps during advance ripple or end-of-round reveal.
  if (state.phase !== 'PLAYING' || !state.board) return;

  sound.unlock();

  if (index === state.board.oddIndex) {
    state.phase = 'ADVANCING';
    state.recordCorrect(state.board.gridSize);
    sound.playCorrect(state.streak);
    ui.updateScore(state.score, state.streak);
    ui.markTileCorrect(index);

    advanceTimer = setTimeout(() => {
      if (state.phase !== 'ADVANCING') return;
      state.phase = 'PLAYING';
      nextBoard();
    }, ADVANCE_DELAY_MS);
  } else {
    sound.playWrong();
    const ended = state.recordWrong();
    ui.updateScore(state.score, state.streak);
    ui.markTileWrong(index, state.mode === 'classic');

    if (state.mode === 'classic') {
      ui.updateTimer(state.timeLeft);
    }

    if (ended) {
      beginRevealAndEnd();
    }
  }
}

// Wire up UI interactions
ui.setMuteState(sound.muted);
ui.showStart(state.mode, state.getBestScore());

ui.el.modeToggle.addEventListener('click', e => {
  const btn = e.target.closest('.mode-btn');
  if (!btn) return;
  state.setMode(btn.dataset.mode);
  ui.setSelectedMode(state.mode, state.getBestScore());
});

ui.el.playBtn.addEventListener('click', () => startRun());
ui.el.playAgainBtn.addEventListener('click', () => startRun());

ui.el.changeModeBtn.addEventListener('click', () => {
  clearTimers();
  state.phase = 'START';
  ui.showStart(state.mode, state.getBestScore());
});

ui.el.muteBtn.addEventListener('click', () => {
  const muted = sound.toggleMute();
  ui.setMuteState(muted);
});

// Event delegation on board for crisp touch/click response
ui.el.board.addEventListener('pointerdown', e => {
  if (e.button !== undefined && e.button !== 0) return;
  const tile = e.target.closest('.tile');
  if (!tile) return;
  e.preventDefault();
  handleTileTap(Number.parseInt(tile.dataset.index, 10));
});

// Support keyboard activation (Enter/Space on focused tile) without double-firing pointer taps
ui.el.board.addEventListener('click', e => {
  if (e.detail !== 0) return;
  const tile = e.target.closest('.tile');
  if (!tile) return;
  handleTileTap(Number.parseInt(tile.dataset.index, 10));
});

// Keyboard accessibility: M to mute, Enter/Space on Start or Game Over
window.addEventListener('keydown', e => {
  if (e.repeat) return;
  if (e.code === 'KeyM') {
    const muted = sound.toggleMute();
    ui.setMuteState(muted);
    return;
  }
  if ((e.code === 'Enter' || e.code === 'Space') && (state.phase === 'START' || state.phase === 'GAMEOVER')) {
    // Let focused buttons handle their own native click
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
    e.preventDefault();
    startRun();
  }
});
