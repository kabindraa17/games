// DOM rendering, staggered 3D flip animations, keyboard coloring, toasts, and modals.
import { CipherEngine, MAX_ATTEMPTS, WORD_LENGTH } from './cipher-engine.js';

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK']
];

const FLIP_STAGGER_MS = 120;
const FLIP_MIDPOINT_MS = 230;

export class GameUI {
  constructor() {
    this.el = {
      board: document.getElementById('board'),
      keyboard: document.getElementById('keyboard'),
      puzzleTag: document.getElementById('puzzle-tag'),
      modeBtn: document.getElementById('mode-btn'),
      muteBtn: document.getElementById('mute-btn'),
      rulesBtn: document.getElementById('rules-btn'),
      legendDir: document.getElementById('legend-dir'),
      toast: document.getElementById('toast'),

      rulesModal: document.getElementById('rules-modal'),
      toggleArrows: document.getElementById('toggle-arrows'),
      toggleAnyWord: document.getElementById('toggle-anyword'),

      resultModal: document.getElementById('result-modal'),
      resultKicker: document.getElementById('result-kicker'),
      resultHeading: document.getElementById('result-heading'),
      secretLetters: document.getElementById('secret-letters'),
      statAttempts: document.getElementById('stat-attempts'),
      statStreak: document.getElementById('stat-streak'),
      statMaxStreak: document.getElementById('stat-max-streak'),
      shareBtn: document.getElementById('share-btn'),
      shareLabel: document.getElementById('share-label'),
      nextPracticeBtn: document.getElementById('next-practice-btn')
    };

    this.rows = [];
    this.tiles = [];
    this.keyEls = new Map();
    this.keyTemps = new Map();
    this.toastTimer = null;
    this.showArrows = true;

    this._buildBoard();
    this._buildKeyboard();
  }

  _buildBoard() {
    this.el.board.innerHTML = '';
    this.rows = [];
    this.tiles = [];

    for (let r = 0; r < MAX_ATTEMPTS; r++) {
      const rowEl = document.createElement('div');
      rowEl.className = 'row';
      rowEl.setAttribute('role', 'row');
      const rowTiles = [];

      for (let c = 0; c < WORD_LENGTH; c++) {
        const tileEl = document.createElement('div');
        tileEl.className = 'tile';
        tileEl.setAttribute('role', 'gridcell');
        tileEl.innerHTML = '<span class="tile-letter"></span><span class="tile-pip" hidden></span>';
        rowEl.appendChild(tileEl);
        rowTiles.push(tileEl);
      }

      this.el.board.appendChild(rowEl);
      this.rows.push(rowEl);
      this.tiles.push(rowTiles);
    }
  }

  _buildKeyboard() {
    this.el.keyboard.innerHTML = '';
    this.keyEls.clear();

    for (const row of KEYBOARD_ROWS) {
      const rowEl = document.createElement('div');
      rowEl.className = 'kb-row';

      for (const code of row) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'key';
        btn.dataset.key = code;

        if (code === 'ENTER') {
          btn.classList.add('key-wide');
          btn.textContent = 'ENTER';
        } else if (code === 'BACK') {
          btn.classList.add('key-wide');
          btn.setAttribute('aria-label', 'Backspace');
          btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 6H9l-6 6 6 6h12a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2z"/><path d="M16 9l-4 6M12 9l4 6"/></svg>';
        } else {
          btn.textContent = code;
        }

        rowEl.appendChild(btn);
        this.keyEls.set(code, btn);
      }

      this.el.keyboard.appendChild(rowEl);
    }
  }

  resetVisuals() {
    this.keyTemps.clear();
    for (const [code, btn] of this.keyEls.entries()) {
      btn.className = code === 'ENTER' || code === 'BACK' ? 'key key-wide' : 'key';
    }
    for (let r = 0; r < MAX_ATTEMPTS; r++) {
      this.rows[r].classList.remove('shake');
      for (let c = 0; c < WORD_LENGTH; c++) {
        const tile = this.tiles[r][c];
        tile.className = 'tile';
        tile.querySelector('.tile-letter').textContent = '';
        const pip = tile.querySelector('.tile-pip');
        pip.textContent = '';
        pip.hidden = true;
      }
    }
  }

  setModeHeader(mode, puzzleNumber) {
    if (mode === 'daily') {
      this.el.puzzleTag.textContent = `DAILY #${puzzleNumber}`;
      this.el.puzzleTag.classList.remove('is-practice');
      this.el.modeBtn.textContent = 'Practice';
      this.el.modeBtn.classList.remove('active-practice');
    } else {
      this.el.puzzleTag.textContent = 'PRACTICE MODE';
      this.el.puzzleTag.classList.add('is-practice');
      this.el.modeBtn.textContent = 'Daily';
      this.el.modeBtn.classList.add('active-practice');
    }
  }

  setMuteState(muted) {
    this.el.muteBtn.setAttribute('aria-pressed', String(muted));
    this.el.muteBtn.setAttribute('aria-label', muted ? 'Unmute sound effects' : 'Mute sound effects');
  }

  setPreferences({ showArrows, allowAnyWord }) {
    this.showArrows = showArrows;
    this.el.toggleArrows.checked = showArrows;
    this.el.toggleAnyWord.checked = allowAnyWord;
    this.el.legendDir.classList.toggle('is-hidden', !showArrows);

    // Immediately show/hide directional pips on any already-revealed tiles
    for (let r = 0; r < MAX_ATTEMPTS; r++) {
      for (let c = 0; c < WORD_LENGTH; c++) {
        const pip = this.tiles[r][c].querySelector('.tile-pip');
        if (pip.textContent) {
          pip.hidden = !showArrows;
        }
      }
    }
  }

  setTileLetter(row, col, letter, animate = true) {
    const tile = this.tiles[row][col];
    tile.querySelector('.tile-letter').textContent = letter;
    tile.classList.toggle('filled', Boolean(letter));

    if (animate && letter) {
      tile.classList.remove('pop');
      void tile.offsetWidth;
      tile.classList.add('pop');
    }
  }

  shakeRow(row) {
    const rowEl = this.rows[row];
    rowEl.classList.remove('shake');
    void rowEl.offsetWidth;
    rowEl.classList.add('shake');
  }

  _applyCellResult(tile, cell) {
    tile.classList.remove('filled', 't-exact', 't-hot', 't-warm', 't-cold');
    tile.classList.add(`t-${cell.temp}`);
    tile.querySelector('.tile-letter').textContent = cell.letter;
    const pip = tile.querySelector('.tile-pip');
    pip.textContent = cell.arrow;
    pip.hidden = !cell.arrow || !this.showArrows;
  }

  _upgradeKey(letter, temp) {
    const prev = this.keyTemps.get(letter);
    if (!CipherEngine.isBetterTemp(temp, prev)) return;

    this.keyTemps.set(letter, temp);
    const btn = this.keyEls.get(letter);
    if (!btn) return;
    btn.classList.remove('t-cold', 't-warm', 't-hot', 't-exact');
    btn.classList.add(`t-${temp}`);
  }

  // Instant restore for previously completed rows (e.g., reloading today's Daily puzzle).
  applyRowInstant(row, evaluation) {
    evaluation.cells.forEach((cell, c) => {
      this._applyCellResult(this.tiles[row][c], cell);
      this._upgradeKey(cell.letter, cell.temp);
    });
  }

  // Sequential staggered flip reveal (120ms per column) with synchronized sound callback.
  revealRow(row, evaluation, { onCellFlip, onComplete } = {}) {
    evaluation.cells.forEach((cell, c) => {
      const tile = this.tiles[row][c];
      const delay = c * FLIP_STAGGER_MS;

      setTimeout(() => {
        tile.classList.remove('flip');
        void tile.offsetWidth;
        tile.classList.add('flip');
      }, delay);

      setTimeout(() => {
        this._applyCellResult(tile, cell);
        if (onCellFlip) onCellFlip(cell, c);
      }, delay + FLIP_MIDPOINT_MS);
    });

    const totalMs = (WORD_LENGTH - 1) * FLIP_STAGGER_MS + 490;
    setTimeout(() => {
      // Upgrade keyboard colors once the full row reveal completes
      evaluation.cells.forEach(cell => this._upgradeKey(cell.letter, cell.temp));
      if (onComplete) onComplete();
    }, totalMs);
  }

  bounceWinningRow(row) {
    for (let c = 0; c < WORD_LENGTH; c++) {
      setTimeout(() => {
        const tile = this.tiles[row][c];
        tile.classList.remove('win-bounce');
        void tile.offsetWidth;
        tile.classList.add('win-bounce');
      }, c * 70);
    }
  }

  showToast(message, durationMs = 1750) {
    clearTimeout(this.toastTimer);
    this.el.toast.textContent = message;
    this.el.toast.hidden = false;
    this.toastTimer = setTimeout(() => {
      this.el.toast.hidden = true;
    }, durationMs);
  }

  openModal(modalEl) {
    modalEl.hidden = false;
  }

  closeModal(modalEl) {
    modalEl.hidden = true;
  }

  closeAllModals() {
    this.el.rulesModal.hidden = true;
    this.el.resultModal.hidden = true;
  }

  isAnyModalOpen() {
    return !this.el.rulesModal.hidden || !this.el.resultModal.hidden;
  }

  showResultModal({ won, target, attempts, stats }) {
    this.el.resultKicker.textContent = won ? 'SIGNAL DECODED' : 'SIGNAL LOST';
    this.el.resultKicker.classList.toggle('is-loss', !won);
    this.el.resultHeading.textContent = won ? 'Cipher Cracked!' : 'Out of Attempts';

    this.el.secretLetters.innerHTML = target
      .split('')
      .map(ch => `<span>${ch}</span>`)
      .join('');

    this.el.statAttempts.textContent = won ? `${attempts}/${MAX_ATTEMPTS}` : `X/${MAX_ATTEMPTS}`;
    this.el.statStreak.textContent = String(stats.currentStreak);
    this.el.statMaxStreak.textContent = String(stats.maxStreak);
    this.el.shareLabel.textContent = 'Share Results';

    this.openModal(this.el.resultModal);
  }
}
