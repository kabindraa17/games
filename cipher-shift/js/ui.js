// DOM rendering, staggered 3D flip animations, live A-Z column radar, interactive tutorial, and modals.
import { CipherEngine, MAX_ATTEMPTS, WORD_LENGTH } from './cipher-engine.js';

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK']
];

const FLIP_STAGGER_MS = 120;
const FLIP_MIDPOINT_MS = 230;
const TUTORIAL_STEPS = 3;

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

      radarBar: document.getElementById('radar-bar'),
      radarText: document.getElementById('radar-text'),
      alphaStrip: document.getElementById('alpha-strip'),

      rulesModal: document.getElementById('rules-modal'),
      tutStepKicker: document.getElementById('tut-step-kicker'),
      tutDots: [...document.querySelectorAll('#tut-dots i')],
      tutPanes: [...document.querySelectorAll('.tut-pane')],
      tutPrevBtn: document.getElementById('tut-prev-btn'),
      tutNextBtn: document.getElementById('tut-next-btn'),
      tutChoices: document.getElementById('tut-choices'),
      tutFeedback: document.getElementById('tut-feedback'),

      toggleRadar: document.getElementById('toggle-radar'),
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
    this.alphaEls = new Map();
    this.keyTemps = new Map();
    this.toastTimer = null;
    this.showArrows = true;
    this.columnRadar = true;
    this.tutStep = 0;
    this.inspectedTile = null;

    this._buildBoard();
    this._buildAlphaStrip();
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
        tileEl.dataset.row = String(r);
        tileEl.dataset.col = String(c);
        tileEl.setAttribute('role', 'gridcell');
        tileEl.innerHTML =
          '<span class="tile-ghost" aria-hidden="true"></span><span class="tile-letter"></span><span class="tile-pip" hidden></span>';
        rowEl.appendChild(tileEl);
        rowTiles.push(tileEl);
      }

      this.el.board.appendChild(rowEl);
      this.rows.push(rowEl);
      this.tiles.push(rowTiles);
    }
  }

  _buildAlphaStrip() {
    this.el.alphaStrip.innerHTML = '';
    this.alphaEls.clear();

    for (let i = 0; i < 26; i++) {
      const letter = String.fromCharCode(65 + i);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'alpha-cell';
      btn.dataset.letter = letter;
      btn.textContent = letter;
      btn.setAttribute('aria-label', `Type ${letter}`);
      this.el.alphaStrip.appendChild(btn);
      this.alphaEls.set(letter, btn);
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
    this.clearInspectedTile();
    for (const [code, btn] of this.keyEls.entries()) {
      btn.className = code === 'ENTER' || code === 'BACK' ? 'key key-wide' : 'key';
    }
    for (let r = 0; r < MAX_ATTEMPTS; r++) {
      this.rows[r].classList.remove('shake');
      for (let c = 0; c < WORD_LENGTH; c++) {
        const tile = this.tiles[r][c];
        tile.className = 'tile';
        tile.querySelector('.tile-ghost').textContent = '';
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

  setPreferences({ showArrows, allowAnyWord, columnRadar }) {
    this.showArrows = showArrows;
    this.columnRadar = columnRadar;
    this.el.toggleRadar.checked = columnRadar;
    this.el.toggleArrows.checked = showArrows;
    this.el.toggleAnyWord.checked = allowAnyWord;
    this.el.legendDir.classList.toggle('is-hidden', !showArrows);
    this.el.radarBar.hidden = !columnRadar;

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

  /**
   * Updates the active tile cursor, locked-in exact ghost letters, the A-Z radar strip,
   * and active-column keyboard highlighting so players always see valid candidates for the current slot.
   */
  updateColumnGuidance({ activeRow, activeCol, evaluations, playing }) {
    // Clear previous active slot markers and ghosts on all unsubmitted rows
    for (let r = 0; r < MAX_ATTEMPTS; r++) {
      for (let c = 0; c < WORD_LENGTH; c++) {
        this.tiles[r][c].classList.remove('is-active-slot');
        if (r >= evaluations.length) {
          this.tiles[r][c].querySelector('.tile-ghost').textContent = '';
        }
      }
    }

    // Highlight active input slot and draw faint ghost watermarks for already-cracked columns
    if (playing && activeRow < MAX_ATTEMPTS) {
      const clampedCol = Math.min(activeCol, WORD_LENGTH - 1);
      if (activeCol < WORD_LENGTH) {
        this.tiles[activeRow][activeCol].classList.add('is-active-slot');
      }

      if (this.columnRadar && evaluations.length > 0) {
        for (let c = 0; c < WORD_LENGTH; c++) {
          const ded = CipherEngine.getColumnDeduction(evaluations, c, this.showArrows);
          if (ded.exactLetter) {
            this.tiles[activeRow][c].querySelector('.tile-ghost').textContent = ded.exactLetter;
          }
        }
      }

      const deduction = CipherEngine.getColumnDeduction(evaluations, clampedCol, this.showArrows);
      this._renderRadar(deduction, evaluations.length > 0);
      this._renderKeyboardGuidance(deduction, evaluations.length > 0);
    } else {
      // Round over: clear active-column dimming and show classic best-temperature keys
      this._renderClassicKeyboard();
      this.el.radarText.textContent = 'Round complete — tap any tile to inspect';
      this.el.radarText.classList.remove('is-exact');
      for (const el of this.alphaEls.values()) {
        el.className = 'alpha-cell';
      }
    }
  }

  _renderRadar(deduction, hasClues) {
    this.el.radarText.textContent = deduction.summary;
    this.el.radarText.classList.toggle('is-exact', Boolean(deduction.exactLetter));

    for (const [letter, el] of this.alphaEls.entries()) {
      el.className = 'alpha-cell';
      if (!hasClues) continue;
      if (deduction.exactLetter === letter) {
        el.classList.add('is-locked');
      } else if (deduction.candidates.has(letter)) {
        el.classList.add('is-possible');
      } else {
        el.classList.add('is-ruled-out');
      }
    }
  }

  _renderKeyboardGuidance(deduction, hasClues) {
    if (!this.columnRadar) {
      this._renderClassicKeyboard();
      return;
    }

    for (const [code, btn] of this.keyEls.entries()) {
      if (code === 'ENTER' || code === 'BACK') continue;
      btn.className = 'key';
      if (!hasClues) continue;

      if (deduction.exactLetter === code) {
        btn.classList.add('t-exact');
      } else if (deduction.candidates.has(code)) {
        btn.classList.add('key-candidate');
      } else {
        btn.classList.add('key-dim');
      }
    }
  }

  _renderClassicKeyboard() {
    for (const [code, btn] of this.keyEls.entries()) {
      if (code === 'ENTER' || code === 'BACK') continue;
      const best = this.keyTemps.get(code);
      btn.className = best ? `key t-${best}` : 'key';
    }
  }

  showInspectedClue(tileEl, text) {
    this.clearInspectedTile();
    this.inspectedTile = tileEl;
    tileEl.classList.add('is-inspected');
    if (this.columnRadar) {
      this.el.radarText.textContent = text;
      this.el.radarText.classList.toggle('is-exact', text.includes('Exact'));
    } else {
      this.showToast(text, 2200);
    }
  }

  clearInspectedTile() {
    if (this.inspectedTile) {
      this.inspectedTile.classList.remove('is-inspected');
      this.inspectedTile = null;
    }
  }

  shakeRow(row) {
    const rowEl = this.rows[row];
    rowEl.classList.remove('shake');
    void rowEl.offsetWidth;
    rowEl.classList.add('shake');
  }

  _applyCellResult(tile, cell) {
    tile.classList.remove('filled', 'is-active-slot', 't-exact', 't-hot', 't-warm', 't-cold');
    tile.classList.add('is-revealed', `t-${cell.temp}`);
    tile.querySelector('.tile-ghost').textContent = '';
    tile.querySelector('.tile-letter').textContent = cell.letter;
    const pip = tile.querySelector('.tile-pip');
    pip.textContent = cell.arrow;
    pip.hidden = !cell.arrow || !this.showArrows;
  }

  _upgradeKeyTemp(letter, temp) {
    const prev = this.keyTemps.get(letter);
    if (CipherEngine.isBetterTemp(temp, prev)) {
      this.keyTemps.set(letter, temp);
    }
  }

  // Instant restore for previously completed rows (e.g., reloading today's Daily puzzle).
  applyRowInstant(row, evaluation) {
    evaluation.cells.forEach((cell, c) => {
      this._applyCellResult(this.tiles[row][c], cell);
      this._upgradeKeyTemp(cell.letter, cell.temp);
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
      evaluation.cells.forEach(cell => this._upgradeKeyTemp(cell.letter, cell.temp));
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

  // Interactive 3-step tutorial state
  setTutorialStep(step) {
    this.tutStep = Math.max(0, Math.min(TUTORIAL_STEPS - 1, step));
    this.el.tutStepKicker.textContent = `TUTORIAL · ${this.tutStep + 1} OF ${TUTORIAL_STEPS}`;
    this.el.tutDots.forEach((dot, i) => dot.classList.toggle('on', i === this.tutStep));
    this.el.tutPanes.forEach((pane, i) => {
      pane.hidden = i !== this.tutStep;
    });
    this.el.tutPrevBtn.disabled = this.tutStep === 0;
    this.el.tutNextBtn.textContent =
      this.tutStep === TUTORIAL_STEPS - 1 ? 'Start Playing' : 'Next →';
  }

  resetTutorialPractice() {
    this.el.tutChoices.querySelectorAll('.tut-choice').forEach(btn => {
      btn.classList.remove('is-correct', 'is-wrong');
    });
    this.el.tutFeedback.textContent = 'Pick a letter above to test the clue.';
    this.el.tutFeedback.className = 'tut-feedback';
  }

  openTutorial(startStep = 0) {
    this.setTutorialStep(startStep);
    this.resetTutorialPractice();
    this.openModal(this.el.rulesModal);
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
