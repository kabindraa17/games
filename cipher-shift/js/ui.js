// DOM rendering, staggered 3D flip animations, live A-Z column radar, Relay-style category modal, and modals.
import { CATEGORIES, getCategoryIconSvg } from './categories.js';
import { CipherEngine, MAX_ATTEMPTS, WORD_LENGTH } from './cipher-engine.js';

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK']
];

const FLIP_STAGGER_MS = 120;
const FLIP_MIDPOINT_MS = 230;

const ARROW_SVG = {
  left: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.5 8H3.5M7.5 4L3.5 8l4 4"/></svg>',
  right: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8h9M8.5 4l4 4-4 4"/></svg>'
};

const CHECK_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>';
const CROSS_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6l-12 12"/></svg>';

export class GameUI {
  constructor() {
    this.el = {
      app: document.querySelector('.app'),
      board: document.getElementById('board'),
      keyboard: document.getElementById('keyboard'),
      puzzleTag: document.getElementById('puzzle-tag'),
      modeTabs: [...document.querySelectorAll('.mode-seg')],
      categoryBtn: document.getElementById('category-btn'),
      categoryPillIcon: document.getElementById('category-pill-icon'),
      categoryPillName: document.getElementById('category-pill-name'),
      newWordBtn: document.getElementById('new-word-btn'),
      muteBtn: document.getElementById('mute-btn'),
      rulesBtn: document.getElementById('rules-btn'),
      legendDir: document.getElementById('legend-dir'),
      toast: document.getElementById('toast'),

      categoryModal: document.getElementById('category-modal'),
      catCompletedCount: document.getElementById('cat-completed-count'),
      catSearch: document.getElementById('cat-search'),
      catGrid: document.getElementById('cat-grid'),

      coachBanner: document.getElementById('coach-banner'),
      coachStep: document.getElementById('coach-step'),
      coachMsg: document.getElementById('coach-msg'),
      coachFillBtn: document.getElementById('coach-fill-btn'),

      radarBar: document.getElementById('radar-bar'),
      radarText: document.getElementById('radar-text'),
      alphaStrip: document.getElementById('alpha-strip'),

      rulesModal: document.getElementById('rules-modal'),
      launchTutorialBtn: document.getElementById('launch-tutorial-btn'),
      toggleRadar: document.getElementById('toggle-radar'),
      toggleArrows: document.getElementById('toggle-arrows'),
      toggleAnyWord: document.getElementById('toggle-anyword'),

      resultModal: document.getElementById('result-modal'),
      resultKicker: document.getElementById('result-kicker'),
      resultHeading: document.getElementById('result-heading'),
      resultNote: document.getElementById('result-note'),
      resultStatsRow: document.getElementById('result-stats-row'),
      secretLabel: document.getElementById('secret-label'),
      secretLetters: document.getElementById('secret-letters'),
      statAttempts: document.getElementById('stat-attempts'),
      statStreak: document.getElementById('stat-streak'),
      statMaxStreak: document.getElementById('stat-max-streak'),
      shareBtn: document.getElementById('share-btn'),
      shareLabel: document.getElementById('share-label'),
      nextActionBtn: document.getElementById('next-action-btn'),
      switchCatBtn: document.getElementById('switch-cat-btn')
    };

    this.rows = [];
    this.tiles = [];
    this.keyEls = new Map();
    this.alphaEls = new Map();
    this.keyTemps = new Map();
    this.toastTimer = null;
    this.showArrows = true;
    this.columnRadar = true;
    this.inspectedTile = null;

    this._buildBoard();
    this._buildAlphaStrip();
    this._buildKeyboard();
  }

  setCategoryPill(category) {
    this.el.categoryPillIcon.innerHTML = getCategoryIconSvg(category.icon);
    this.el.categoryPillIcon.style.color = category.accent;
    this.el.categoryPillName.textContent = category.shortName;
    this.el.categoryBtn.style.borderColor = `${category.accent}66`;
  }

  renderCategoryModal({ selectedId, dailyCompletionMap = {}, query = '' }) {
    const completedCount = Object.values(dailyCompletionMap).filter(Boolean).length;
    this.el.catCompletedCount.textContent = `${completedCount}/${CATEGORIES.length} COMPLETED TODAY`;

    const q = query.trim().toLowerCase();
    const filtered = CATEGORIES.filter(cat => {
      if (!q) return true;
      return (
        cat.name.toLowerCase().includes(q) ||
        cat.shortName.toLowerCase().includes(q) ||
        cat.description.toLowerCase().includes(q)
      );
    });

    this.el.catGrid.innerHTML = '';

    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'cat-empty';
      empty.textContent = 'No categories match your filter.';
      this.el.catGrid.appendChild(empty);
      return;
    }

    for (const cat of filtered) {
      const isSelected = cat.id === selectedId;
      const dailyStatus = dailyCompletionMap[cat.id];

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cat-card${isSelected ? ' is-selected' : ''}`;
      btn.dataset.category = cat.id;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(isSelected));
      if (isSelected) {
        btn.style.borderColor = cat.accent;
        btn.style.boxShadow = `0 0 0 1px ${cat.accent}55`;
      }

      const statusBadge =
        dailyStatus === 'won'
          ? `<span class="cat-badge is-won" title="Solved today">${CHECK_SVG}</span>`
          : dailyStatus === 'lost'
            ? `<span class="cat-badge is-lost" title="Played today">${CROSS_SVG}</span>`
            : '';

      btn.innerHTML = `
        <span class="cat-card-icon" style="background:${cat.accent}20;color:${cat.accent}">
          ${getCategoryIconSvg(cat.icon)}
        </span>
        <span class="cat-card-body">
          <span class="cat-card-top">
            <span class="cat-card-title">${cat.shortName}</span>
            ${statusBadge}
          </span>
          <span class="cat-card-desc">${cat.description}</span>
        </span>
      `;
      this.el.catGrid.appendChild(btn);
    }
  }

  openCategoryModal({ selectedId, dailyCompletionMap }) {
    this.el.catSearch.value = '';
    this.renderCategoryModal({ selectedId, dailyCompletionMap, query: '' });
    this.openModal(this.el.categoryModal);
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
        pip.innerHTML = '';
        pip.className = 'tile-pip';
        delete pip.dataset.dir;
        pip.hidden = true;
      }
    }
  }

  setModeHeader(mode, puzzleNumber, category) {
    this.el.modeTabs.forEach(tab => {
      tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode));
    });

    this.el.app.classList.toggle('is-tutorial', mode === 'tutorial');
    this.el.app.classList.toggle('is-freeplay', mode === 'freeplay');
    this.el.newWordBtn.hidden = mode !== 'freeplay';
    this.el.puzzleTag.classList.remove('is-freeplay', 'is-tutorial');
    this.el.puzzleTag.style.color = '';

    if (category) {
      this.setCategoryPill(category);
    }

    if (mode === 'daily') {
      this.el.puzzleTag.textContent = `DAILY #${puzzleNumber}`;
      if (category) this.el.puzzleTag.style.color = category.accent;
    } else if (mode === 'freeplay') {
      this.el.puzzleTag.textContent = category
        ? `FREE PLAY · ${category.shortName.toUpperCase()}`
        : 'FREE PLAY';
      this.el.puzzleTag.classList.add('is-freeplay');
    } else {
      this.el.puzzleTag.textContent = 'GUIDED TUTORIAL';
      this.el.puzzleTag.classList.add('is-tutorial');
    }
  }

  setCoachBanner(step) {
    if (!step) {
      this.el.coachBanner.hidden = true;
      return;
    }
    this.el.coachBanner.hidden = false;
    this.el.coachStep.textContent = step.badge;
    this.el.coachMsg.innerHTML = step.msg;
    this.el.coachFillBtn.textContent = `Fill ${step.word}`;
  }

  setMuteState(muted) {
    this.el.muteBtn.setAttribute('aria-pressed', String(muted));
    this.el.muteBtn.setAttribute('aria-label', muted ? 'Unmute sound effects' : 'Mute sound effects');
  }

  setPreferences({ showArrows, allowAnyWord, columnRadar }, forceHelpers = false) {
    const effectiveArrows = forceHelpers ? true : showArrows;
    const effectiveRadar = forceHelpers ? true : columnRadar;

    this.showArrows = effectiveArrows;
    this.columnRadar = effectiveRadar;
    this.el.toggleRadar.checked = columnRadar;
    this.el.toggleArrows.checked = showArrows;
    this.el.toggleAnyWord.checked = allowAnyWord;
    this.el.legendDir.classList.toggle('is-hidden', !effectiveArrows);
    this.el.radarBar.hidden = !effectiveRadar;

    for (let r = 0; r < MAX_ATTEMPTS; r++) {
      for (let c = 0; c < WORD_LENGTH; c++) {
        const pip = this.tiles[r][c].querySelector('.tile-pip');
        if (pip.dataset.dir) {
          pip.hidden = !effectiveArrows;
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

  updateColumnGuidance({ activeRow, activeCol, evaluations, playing }) {
    for (let r = 0; r < MAX_ATTEMPTS; r++) {
      for (let c = 0; c < WORD_LENGTH; c++) {
        this.tiles[r][c].classList.remove('is-active-slot');
        if (r >= evaluations.length) {
          this.tiles[r][c].querySelector('.tile-ghost').textContent = '';
        }
      }
    }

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
    if (cell.direction === 'left' || cell.direction === 'right') {
      pip.dataset.dir = cell.direction;
      pip.className = `tile-pip is-${cell.direction}`;
      pip.innerHTML = ARROW_SVG[cell.direction];
      pip.setAttribute('aria-label', cell.direction === 'left' ? 'Toward A' : 'Toward Z');
      pip.hidden = !this.showArrows;
    } else {
      delete pip.dataset.dir;
      pip.className = 'tile-pip';
      pip.innerHTML = '';
      pip.removeAttribute('aria-label');
      pip.hidden = true;
    }
  }

  _upgradeKeyTemp(letter, temp) {
    const prev = this.keyTemps.get(letter);
    if (CipherEngine.isBetterTemp(temp, prev)) {
      this.keyTemps.set(letter, temp);
    }
  }

  applyRowInstant(row, evaluation) {
    evaluation.cells.forEach((cell, c) => {
      this._applyCellResult(this.tiles[row][c], cell);
      this._upgradeKeyTemp(cell.letter, cell.temp);
    });
  }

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

  showToast(message, durationMs = 1900) {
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
    this.el.categoryModal.hidden = true;
    this.el.rulesModal.hidden = true;
    this.el.resultModal.hidden = true;
  }

  isAnyModalOpen() {
    return (
      !this.el.categoryModal.hidden ||
      !this.el.rulesModal.hidden ||
      !this.el.resultModal.hidden
    );
  }

  showResultModal({ mode, won, target, attempts, stats, category }) {
    this.el.secretLetters.innerHTML = target
      .split('')
      .map(ch => `<span>${ch}</span>`)
      .join('');

    if (mode === 'tutorial') {
      this.el.resultKicker.textContent = 'TRAINING COMPLETE';
      this.el.resultKicker.classList.remove('is-loss');
      this.el.resultHeading.textContent = 'You Mastered Cipher Shift!';
      this.el.resultNote.textContent =
        'You practiced every clue type: Cold (7+), Warm (3–6), Hot (1–2), Exact (0), ←/→ arrows, ghost locks, and intersecting clues on the A–Z Radar.';
      this.el.resultNote.hidden = false;
      this.el.resultStatsRow.hidden = true;
      this.el.shareBtn.hidden = true;
      this.el.secretLabel.textContent = 'SECRET WORD';
      this.el.nextActionBtn.textContent = "Play Today's Daily Puzzle →";
      this.el.switchCatBtn.hidden = true;
    } else {
      this.el.resultKicker.textContent = won ? 'SIGNAL DECODED' : 'SIGNAL LOST';
      this.el.resultKicker.classList.toggle('is-loss', !won);
      this.el.resultHeading.textContent = won ? 'Cipher Cracked!' : 'Out of Attempts';
      this.el.resultNote.hidden = true;
      this.el.resultStatsRow.hidden = false;
      this.el.shareBtn.hidden = false;
      this.el.secretLabel.textContent = category
        ? `SECRET WORD · ${category.shortName.toUpperCase()}`
        : 'SECRET WORD';
      this.el.statAttempts.textContent = won ? `${attempts}/${MAX_ATTEMPTS}` : `X/${MAX_ATTEMPTS}`;
      this.el.statStreak.textContent = String(stats.currentStreak);
      this.el.statMaxStreak.textContent = String(stats.maxStreak);
      this.el.shareLabel.textContent = 'Share Results';
      this.el.nextActionBtn.textContent =
        mode === 'daily' ? 'Play Free Play' : 'Next Free Play Word';
      this.el.switchCatBtn.hidden = false;
      this.el.switchCatBtn.textContent =
        mode === 'daily' ? 'Play Another Daily Category' : 'Switch Category';
    }

    this.openModal(this.el.resultModal);
  }
}
