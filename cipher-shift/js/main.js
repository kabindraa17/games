// Main Cipher Shift controller: 18-category Daily, unlimited Free Play, and 6-Try Guided Tutorial modes.
import { getCategory } from './categories.js';
import { CipherEngine, MAX_ATTEMPTS, WORD_LENGTH } from './cipher-engine.js';
import { SoundManager } from './sound.js';
import { StorageManager } from './storage.js';
import { TUTORIAL_STEPS, TUTORIAL_TARGET } from './tutorial.js';
import { GameUI } from './ui.js';
import { WordBank } from './word-bank.js';

const prefs = StorageManager.getPrefs();
const sound = new SoundManager(prefs.muted);
const ui = new GameUI();

const state = {
  mode: 'daily', // 'daily' | 'freeplay' | 'tutorial'
  categoryId: prefs.selectedCategory,
  dateKey: CipherEngine.getLocalDateKey(),
  puzzleNumber: CipherEngine.getDailyNumber(),
  target: '',
  guesses: [],
  evaluations: [],
  currentInput: '',
  status: 'playing', // 'playing' | 'won' | 'lost'
  isRevealing: false
};

function currentCategory() {
  return getCategory(state.categoryId);
}

function syncGuidance() {
  ui.clearInspectedTile();
  ui.updateColumnGuidance({
    activeRow: state.guesses.length,
    activeCol: state.currentInput.length,
    evaluations: state.evaluations,
    playing: state.status === 'playing'
  });

  if (state.mode === 'tutorial' && state.status === 'playing') {
    const step = TUTORIAL_STEPS[state.guesses.length] || null;
    ui.setCoachBanner(step);
  } else {
    ui.setCoachBanner(null);
  }
}

function startDaily() {
  const category = currentCategory();
  state.mode = 'daily';
  state.dateKey = CipherEngine.getLocalDateKey();
  state.puzzleNumber = CipherEngine.getDailyNumber();
  state.target = CipherEngine.getDailyWord(state.dateKey, category.id);
  state.guesses = [];
  state.evaluations = [];
  state.currentInput = '';
  state.status = 'playing';
  state.isRevealing = false;

  ui.closeAllModals();
  ui.resetVisuals();
  ui.setPreferences(prefs, false);
  ui.setModeHeader('daily', state.puzzleNumber, category);

  // Restore saved progress for today's Daily puzzle in this category if present
  const saved = StorageManager.getDailyState(state.dateKey, category.id);
  if (saved && Array.isArray(saved.guesses) && saved.guesses.length > 0) {
    saved.guesses.slice(0, MAX_ATTEMPTS).forEach((word, rowIdx) => {
      const ev = CipherEngine.evaluateGuess(word, state.target);
      state.guesses.push(word);
      state.evaluations.push(ev);
      ui.applyRowInstant(rowIdx, ev);
    });
    state.status = saved.status || 'playing';

    if (state.status !== 'playing') {
      const stats = StorageManager.getStats();
      setTimeout(() => {
        ui.showResultModal({
          mode: 'daily',
          won: state.status === 'won',
          target: state.target,
          attempts: state.guesses.length,
          stats,
          category
        });
      }, 280);
    }
  }

  syncGuidance();
}

function startFreePlay() {
  const category = currentCategory();
  const prevTarget = state.target;
  state.mode = 'freeplay';
  state.target = WordBank.getRandomWord(prevTarget, category.id);
  state.guesses = [];
  state.evaluations = [];
  state.currentInput = '';
  state.status = 'playing';
  state.isRevealing = false;

  ui.closeAllModals();
  ui.resetVisuals();
  ui.setPreferences(prefs, false);
  ui.setModeHeader('freeplay', state.puzzleNumber, category);
  syncGuidance();
}

function startTutorial() {
  state.mode = 'tutorial';
  state.target = TUTORIAL_TARGET;
  state.guesses = [];
  state.evaluations = [];
  state.currentInput = '';
  state.status = 'playing';
  state.isRevealing = false;

  ui.closeAllModals();
  ui.resetVisuals();
  // Ensure arrows & Column Radar are visible during Tutorial without altering saved preferences
  ui.setPreferences(prefs, true);
  ui.setModeHeader('tutorial', state.puzzleNumber, currentCategory());
  syncGuidance();
}

function selectCategory(categoryId) {
  const category = getCategory(categoryId);
  state.categoryId = category.id;
  prefs.selectedCategory = category.id;
  StorageManager.savePrefs(prefs);

  if (state.mode === 'freeplay') {
    startFreePlay();
  } else {
    startDaily();
  }
}

function openCategoryPicker() {
  if (state.isRevealing) return;
  const dateKey = CipherEngine.getLocalDateKey();
  const dailyCompletionMap = StorageManager.getDailyCompletionMap(dateKey);
  ui.openCategoryModal({ selectedId: state.categoryId, dailyCompletionMap });
}

function fillTutorialWord() {
  if (state.mode !== 'tutorial' || state.status !== 'playing' || state.isRevealing) return;
  const step = TUTORIAL_STEPS[state.guesses.length];
  if (!step) return;

  sound.unlock();
  const row = state.guesses.length;
  state.currentInput = step.word;
  for (let c = 0; c < WORD_LENGTH; c++) {
    ui.setTileLetter(row, c, step.word[c], true);
  }
  sound.playKeyClick(false);
  syncGuidance();
  ui.showToast(`Press ENTER to test ${step.word}`, 1500);
}

function handleLetter(letter) {
  if (state.status !== 'playing' || state.isRevealing) return;
  if (state.currentInput.length >= WORD_LENGTH) return;

  sound.unlock();
  const row = state.guesses.length;
  const col = state.currentInput.length;
  state.currentInput += letter;
  ui.setTileLetter(row, col, letter, true);
  sound.playKeyClick(false);
  syncGuidance();
}

function handleBackspace() {
  if (state.status !== 'playing' || state.isRevealing) return;
  if (state.currentInput.length === 0) return;

  sound.unlock();
  const row = state.guesses.length;
  state.currentInput = state.currentInput.slice(0, -1);
  ui.setTileLetter(row, state.currentInput.length, '', false);
  sound.playKeyClick(true);
  syncGuidance();
}

function handleSubmit() {
  if (state.status !== 'playing' || state.isRevealing) return;
  sound.unlock();

  const row = state.guesses.length;
  const guess = state.currentInput;

  if (guess.length < WORD_LENGTH) {
    ui.shakeRow(row);
    ui.showToast('Not enough letters');
    sound.playInvalid();
    return;
  }

  // In Guided Tutorial mode, coach the player to submit each step's progressive word
  // so they see every single thermal & directional case before cracking SLATE on Try 6.
  if (state.mode === 'tutorial') {
    const expected = TUTORIAL_STEPS[row]?.word;
    if (expected && guess !== expected) {
      ui.shakeRow(row);
      ui.showToast(
        row === MAX_ATTEMPTS - 1
          ? `Only L fits Col 2 — try ${expected}!`
          : `For this lesson, try ${expected} (or tap Fill ${expected})`,
        2200
      );
      sound.playInvalid();
      return;
    }
  } else if (!prefs.allowAnyWord && !WordBank.isValidWord(guess)) {
    ui.shakeRow(row);
    ui.showToast('Not in word list');
    sound.playInvalid();
    return;
  }

  const evaluation = CipherEngine.evaluateGuess(guess, state.target);
  const category = currentCategory();
  state.guesses.push(guess);
  state.evaluations.push(evaluation);
  state.currentInput = '';
  state.isRevealing = true;
  ui.clearInspectedTile();

  const won = evaluation.isWin;
  const lost = !won && state.guesses.length >= MAX_ATTEMPTS;
  if (won) state.status = 'won';
  else if (lost) state.status = 'lost';

  if (state.mode === 'daily') {
    StorageManager.saveDailyState({
      dateKey: state.dateKey,
      categoryId: category.id,
      guesses: state.guesses,
      status: state.status
    });
  }

  ui.revealRow(row, evaluation, {
    onCellFlip: (cell, colIdx) => sound.playTileReveal(cell.temp, colIdx),
    onComplete: () => {
      state.isRevealing = false;
      syncGuidance();

      if (state.mode === 'tutorial' && won) {
        sound.playWin();
        ui.bounceWinningRow(row);
        if (!prefs.seenTutorial) {
          prefs.seenTutorial = true;
          StorageManager.savePrefs(prefs);
        }
        setTimeout(() => {
          ui.showResultModal({
            mode: 'tutorial',
            won: true,
            target: state.target,
            attempts: state.guesses.length,
            stats: StorageManager.getStats(),
            category
          });
        }, 680);
        return;
      }

      if (won) {
        sound.playWin();
        ui.bounceWinningRow(row);
        const stats = StorageManager.recordResult({
          won: true,
          mode: state.mode,
          dateKey: state.dateKey,
          categoryId: category.id
        });
        setTimeout(() => {
          ui.showResultModal({
            mode: state.mode,
            won: true,
            target: state.target,
            attempts: state.guesses.length,
            stats,
            category
          });
        }, 650);
      } else if (lost) {
        sound.playLoss();
        const stats = StorageManager.recordResult({
          won: false,
          mode: state.mode,
          dateKey: state.dateKey,
          categoryId: category.id
        });
        setTimeout(() => {
          ui.showResultModal({
            mode: state.mode,
            won: false,
            target: state.target,
            attempts: state.guesses.length,
            stats,
            category
          });
        }, 420);
      }
    }
  });
}

async function handleShare() {
  const text = CipherEngine.buildShareText({
    mode: state.mode,
    puzzleNumber: state.puzzleNumber,
    evaluations: state.evaluations,
    won: state.status === 'won',
    category: currentCategory()
  });

  let copied = false;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    ta.remove();
  }

  if (copied) {
    ui.el.shareLabel.textContent = 'Copied!';
    ui.showToast('Thermal grid copied to clipboard');
    setTimeout(() => {
      ui.el.shareLabel.textContent = 'Share Results';
    }, 1800);
  } else {
    ui.showToast('Unable to copy automatically');
  }
}

// Initial UI setup
ui.setMuteState(prefs.muted);
ui.setPreferences(prefs, false);
startDaily();

// Category selector pill & Relay-style modal
ui.el.categoryBtn.addEventListener('click', openCategoryPicker);

ui.el.catSearch.addEventListener('input', () => {
  const dateKey = CipherEngine.getLocalDateKey();
  ui.renderCategoryModal({
    selectedId: state.categoryId,
    dailyCompletionMap: StorageManager.getDailyCompletionMap(dateKey),
    query: ui.el.catSearch.value
  });
});

ui.el.catGrid.addEventListener('click', e => {
  const card = e.target.closest('.cat-card');
  if (!card || state.isRevealing) return;
  selectCategory(card.dataset.category);
});

// Mode switcher tabs (Daily / Free Play / Tutorial)
ui.el.modeTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    if (state.isRevealing) return;
    const mode = tab.dataset.mode;
    if (mode === 'daily') startDaily();
    else if (mode === 'freeplay') startFreePlay();
    else if (mode === 'tutorial') startTutorial();
  });
});

// New Free Play word button in header
ui.el.newWordBtn.addEventListener('click', () => {
  if (state.isRevealing) return;
  startFreePlay();
  ui.showToast(`New ${currentCategory().shortName} word`, 1300);
});

// Tutorial Coach 1-tap fill button & quick launch from Rules modal
ui.el.coachFillBtn.addEventListener('click', fillTutorialWord);
ui.el.launchTutorialBtn.addEventListener('click', startTutorial);

// On-screen keyboard & A-Z radar strip clicks
ui.el.keyboard.addEventListener('click', e => {
  const btn = e.target.closest('.key');
  if (!btn) return;
  const key = btn.dataset.key;
  if (key === 'ENTER') handleSubmit();
  else if (key === 'BACK') handleBackspace();
  else if (/^[A-Z]$/.test(key)) handleLetter(key);
});

ui.el.alphaStrip.addEventListener('click', e => {
  const cell = e.target.closest('.alpha-cell');
  if (!cell) return;
  handleLetter(cell.dataset.letter);
});

// Tap any revealed tile to inspect its plain-English alphabetical clue
ui.el.board.addEventListener('click', e => {
  const tile = e.target.closest('.tile.is-revealed');
  if (!tile) return;
  const r = Number.parseInt(tile.dataset.row, 10);
  const c = Number.parseInt(tile.dataset.col, 10);
  const ev = state.evaluations[r];
  if (!ev || !ev.cells[c]) return;

  const desc = CipherEngine.describeCell(ev.cells[c], c, ui.showArrows);
  ui.showInspectedClue(tile, desc);
});

// Physical keyboard support
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.key === 'Escape' && ui.isAnyModalOpen()) {
    ui.closeAllModals();
    return;
  }

  if (ui.isAnyModalOpen()) return;

  if (e.key === 'Enter') {
    e.preventDefault();
    handleSubmit();
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    handleBackspace();
  } else if (/^[a-zA-Z]$/.test(e.key)) {
    handleLetter(e.key.toUpperCase());
  }
});

// Header & settings controls
ui.el.muteBtn.addEventListener('click', () => {
  prefs.muted = !prefs.muted;
  sound.setMuted(prefs.muted);
  StorageManager.savePrefs(prefs);
  ui.setMuteState(prefs.muted);
});

ui.el.rulesBtn.addEventListener('click', () => ui.openModal(ui.el.rulesModal));

ui.el.toggleRadar.addEventListener('change', () => {
  prefs.columnRadar = ui.el.toggleRadar.checked;
  StorageManager.savePrefs(prefs);
  ui.setPreferences(prefs, state.mode === 'tutorial');
  syncGuidance();
});

ui.el.toggleArrows.addEventListener('change', () => {
  prefs.showArrows = ui.el.toggleArrows.checked;
  StorageManager.savePrefs(prefs);
  ui.setPreferences(prefs, state.mode === 'tutorial');
  syncGuidance();
});

ui.el.toggleAnyWord.addEventListener('change', () => {
  prefs.allowAnyWord = ui.el.toggleAnyWord.checked;
  StorageManager.savePrefs(prefs);
  ui.setPreferences(prefs, state.mode === 'tutorial');
});

ui.el.shareBtn.addEventListener('click', handleShare);
ui.el.nextActionBtn.addEventListener('click', () => {
  if (state.mode === 'tutorial') startDaily();
  else startFreePlay();
});
ui.el.switchCatBtn.addEventListener('click', () => {
  ui.closeModal(ui.el.resultModal);
  openCategoryPicker();
});

// Close buttons & backdrop click
document.addEventListener('click', e => {
  const closeId = e.target.dataset?.close;
  if (closeId) {
    const modal = document.getElementById(closeId);
    if (modal) ui.closeModal(modal);
    return;
  }
  if (e.target.classList.contains('modal-backdrop')) {
    ui.closeModal(e.target);
  }
});
