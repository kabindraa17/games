// DOM rendering and visual feedback for Shade Odd-One-Out.
import { ROUND_DURATION } from './game-state.js';

export class UI {
  constructor() {
    this.el = {
      hudStats: document.getElementById('hud-stats'),
      hudScore: document.getElementById('hud-score'),
      hudStreakWrap: document.getElementById('hud-streak-wrap'),
      hudStreak: document.getElementById('hud-streak'),
      muteBtn: document.getElementById('mute-btn'),

      timerSection: document.getElementById('timer-section'),
      hudModeLabel: document.getElementById('hud-mode-label'),
      hudGridLabel: document.getElementById('hud-grid-label'),
      hudTimer: document.getElementById('hud-timer'),
      timerTrack: document.getElementById('timer-track'),
      timerFill: document.getElementById('timer-fill'),

      screenStart: document.getElementById('screen-start'),
      modeToggle: document.getElementById('mode-toggle'),
      modeBtns: [...document.querySelectorAll('.mode-btn')],
      startBestWrap: document.getElementById('start-best-wrap'),
      startBest: document.getElementById('start-best'),
      playBtn: document.getElementById('play-btn'),

      boardWrap: document.getElementById('board-wrap'),
      board: document.getElementById('board'),
      fxLayer: document.getElementById('fx-layer'),

      screenGameOver: document.getElementById('screen-gameover'),
      newBestPill: document.getElementById('new-best-pill'),
      rankIcon: document.getElementById('rank-icon'),
      rankTitle: document.getElementById('rank-title'),
      rankSub: document.getElementById('rank-sub'),
      finalScore: document.getElementById('final-score'),
      finalBest: document.getElementById('final-best'),
      finalAccuracy: document.getElementById('final-accuracy'),
      finalAccuracyDetail: document.getElementById('final-accuracy-detail'),
      finalStreak: document.getElementById('final-streak'),
      playAgainBtn: document.getElementById('play-again-btn'),
      changeModeBtn: document.getElementById('change-mode-btn')
    };
  }

  setMuteState(muted) {
    this.el.muteBtn.setAttribute('aria-pressed', String(muted));
    this.el.muteBtn.setAttribute('aria-label', muted ? 'Unmute sound effects' : 'Mute sound effects');
  }

  setSelectedMode(mode, bestScore) {
    this.el.modeBtns.forEach(btn => {
      btn.setAttribute('aria-checked', String(btn.dataset.mode === mode));
    });
    if (bestScore > 0) {
      this.el.startBest.textContent = String(bestScore);
      this.el.startBestWrap.hidden = false;
    } else {
      this.el.startBestWrap.hidden = true;
    }
  }

  showStart(mode, bestScore) {
    this.el.screenStart.hidden = false;
    this.el.boardWrap.hidden = true;
    this.el.screenGameOver.hidden = true;
    this.el.hudStats.hidden = true;
    this.el.timerSection.hidden = true;
    this.setSelectedMode(mode, bestScore);
  }

  showPlaying(mode) {
    this.el.screenStart.hidden = true;
    this.el.screenGameOver.hidden = true;
    this.el.boardWrap.hidden = false;
    this.el.hudStats.hidden = false;
    this.el.timerSection.hidden = false;
    this.el.fxLayer.innerHTML = '';

    const isClassic = mode === 'classic';
    this.el.hudModeLabel.textContent = isClassic ? 'CLASSIC' : 'SUDDEN DEATH';
    this.el.timerTrack.hidden = !isClassic;
    if (!isClassic) {
      this.el.hudTimer.textContent = '1 LIFE';
      this.el.hudTimer.className = 'timer-num';
    }
    this.updateScore(0, 0);
  }

  updateScore(score, streak) {
    this.el.hudScore.textContent = String(score);
    this.el.hudScore.classList.remove('pop');
    void this.el.hudScore.offsetWidth;
    this.el.hudScore.classList.add('pop');

    if (streak >= 2) {
      this.el.hudStreak.textContent = `${streak}×`;
      this.el.hudStreakWrap.hidden = false;
    } else {
      this.el.hudStreakWrap.hidden = true;
    }
  }

  updateTimer(timeLeft) {
    const ratio = Math.max(0, Math.min(1, timeLeft / ROUND_DURATION));
    const display = timeLeft <= 10 ? `${timeLeft.toFixed(1)}s` : `${Math.ceil(timeLeft)}s`;

    this.el.hudTimer.textContent = display;
    this.el.timerFill.style.transform = `scaleX(${ratio})`;

    const stateClass = timeLeft <= 5 ? 'danger' : timeLeft <= 15 ? 'warn' : '';
    this.el.hudTimer.className = `timer-num${stateClass ? ` ${stateClass}` : ''}`;
    this.el.timerFill.className = `timer-fill${stateClass ? ` ${stateClass}` : ''}`;
  }

  renderBoard(board) {
    const { gridSize, totalTiles, oddIndex, baseColor, oddColor } = board;
    const container = this.el.board;

    // Scale gaps and tile corner radii cleanly as N grows from 2 to 8
    const gap = gridSize <= 3 ? 12 : gridSize <= 5 ? 9 : gridSize <= 6 ? 7 : 5;
    const pad = gridSize <= 4 ? 12 : 9;
    const radius = gridSize <= 2 ? 18 : gridSize <= 4 ? 13 : gridSize <= 6 ? 10 : 7;

    container.classList.remove('is-revealing', 'board-enter');
    container.style.setProperty('--n', String(gridSize));
    container.style.setProperty('--gap', `${gap}px`);
    container.style.setProperty('--pad', `${pad}px`);
    container.style.setProperty('--tile-radius', `${radius}px`);

    const frag = document.createDocumentFragment();
    for (let i = 0; i < totalTiles; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tile';
      btn.dataset.index = String(i);
      btn.style.backgroundColor = i === oddIndex ? oddColor : baseColor;
      btn.setAttribute('aria-label', `Tile ${i + 1}`);
      frag.appendChild(btn);
    }

    container.replaceChildren(frag);
    this.el.hudGridLabel.textContent = `${gridSize} × ${gridSize}`;

    // Trigger subtle board-enter pop animation
    void container.offsetWidth;
    container.classList.add('board-enter');
  }

  markTileCorrect(index) {
    const tile = this.el.board.children[index];
    if (tile) tile.classList.add('is-correct');
  }

  markTileWrong(index, showPenalty = false) {
    const tile = this.el.board.children[index];
    if (!tile) return;

    tile.classList.remove('is-wrong');
    void tile.offsetWidth;
    tile.classList.add('is-wrong');

    if (showPenalty) {
      const wrapRect = this.el.boardWrap.getBoundingClientRect();
      const tileRect = tile.getBoundingClientRect();
      const pop = document.createElement('span');
      pop.className = 'penalty-pop';
      pop.textContent = '−3s';
      pop.style.left = `${tileRect.left - wrapRect.left + tileRect.width / 2}px`;
      pop.style.top = `${tileRect.top - wrapRect.top + tileRect.height / 2}px`;
      this.el.fxLayer.appendChild(pop);
      setTimeout(() => pop.remove(), 750);
    }
  }

  revealOddTile(oddIndex) {
    this.el.board.classList.add('is-revealing');
    const tile = this.el.board.children[oddIndex];
    if (tile) tile.classList.add('is-reveal');
  }

  showGameOver({ score, best, isNewBest, accuracy, tapAccuracy, avgResponseSec, bestStreak, rank }) {
    this.el.boardWrap.hidden = true;
    this.el.timerSection.hidden = true;
    this.el.hudStats.hidden = true;
    this.el.screenGameOver.hidden = false;

    this.el.newBestPill.hidden = !isNewBest;
    this.el.rankIcon.innerHTML = `<svg viewBox="0 0 24 24">${rank.icon}</svg>`;
    this.el.rankTitle.textContent = rank.title;
    this.el.rankSub.textContent = rank.sub;

    this.el.finalScore.textContent = String(score);
    this.el.finalBest.textContent = String(best);
    this.el.finalAccuracy.textContent = `${accuracy}%`;
    this.el.finalAccuracyDetail.textContent =
      avgResponseSec !== null
        ? `${tapAccuracy}% taps · ${avgResponseSec.toFixed(1)}s avg`
        : `${tapAccuracy}% taps`;
    this.el.finalStreak.textContent = String(bestStreak);
  }
}
