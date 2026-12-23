// Main Cipher Shift controller connecting WordBank, CipherEngine, SoundManager, StorageManager, and GameUI.
import { CipherEngine, MAX_ATTEMPTS, WORD_LENGTH } from './cipher-engine.js';
import { SoundManager } from './sound.js';
import { StorageManager } from './storage.js';
import { GameUI } from './ui.js';
import { WordBank } from './word-bank.js';

const prefs = StorageManager.getPrefs();
const sound = new SoundManager(prefs.muted);
const ui = new GameUI();

const state = {
  mode: 'daily', // 'daily' | 'practice'
  dateKey: CipherEngine.getLocalDateKey(),
  puzzleNumber: CipherEngine.getDailyNumber(),
  target: '',
  guesses: [],
  evaluations: [],
  currentInput: '',
  status: 'playing', // 'playing' | 'won' | 'lost'
  isRevealing: false
};

function startDaily() {
  state.mode = 'daily';
  state.dateKey = CipherEngine.getLocalDateKey();
  state.puzzleNumber = CipherEngine.getDailyNumber();
  state.target = CipherEngine.getDailyWord(state.dateKey);
  state.guesses = [];
  state.evaluations = [];
  state.currentInput = '';
  state.status = 'playing';
  state.isRevealing = false;

  ui.closeAllModals();
  ui.resetVisuals();
  ui.setModeHeader('daily', state.puzzleNumber);

  // Restore saved progress for today's Daily word if present
  const saved = StorageManager.getDailyState(state.dateKey);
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
          won: state.status === 'won',
          target: state.target,
          attempts: state.guesses.length,
          stats
        });
      }, 280);
    }
  }
}

function startPractice() {
  const prevTarget = state.target;
  state.mode = 'practice';
  state.target = WordBank.getRandomWord(prevTarget);
  state.guesses = [];
  state.evaluations = [];
  state.currentInput = '';
  state.status = 'playing';
  state.isRevealing = false;

  ui.closeAllModals();
  ui.resetVisuals();
  ui.setModeHeader('practice', state.puzzleNumber);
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
}

function handleBackspace() {
  if (state.status !== 'playing' || state.isRevealing) return;
  if (state.currentInput.length === 0) return;

  sound.unlock();
  const row = state.guesses.length;
  state.currentInput = state.currentInput.slice(0, -1);
  ui.setTileLetter(row, state.currentInput.length, '', false);
  sound.playKeyClick(true);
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

  if (!prefs.allowAnyWord && !WordBank.isValidWord(guess)) {
    ui.shakeRow(row);
    ui.showToast('Not in word list');
    sound.playInvalid();
    return;
  }

  const evaluation = CipherEngine.evaluateGuess(guess, state.target);
  state.guesses.push(guess);
  state.evaluations.push(evaluation);
  state.currentInput = '';
  state.isRevealing = true;

  const won = evaluation.isWin;
  const lost = !won && state.guesses.length >= MAX_ATTEMPTS;
  if (won) state.status = 'won';
  else if (lost) state.status = 'lost';

  if (state.mode === 'daily') {
    StorageManager.saveDailyState({
      dateKey: state.dateKey,
      guesses: state.guesses,
      status: state.status
    });
  }

  ui.revealRow(row, evaluation, {
    onCellFlip: (cell, colIdx) => sound.playTileReveal(cell.temp, colIdx),
    onComplete: () => {
      state.isRevealing = false;

      if (won) {
        sound.playWin();
        ui.bounceWinningRow(row);
        const stats = StorageManager.recordResult({
          won: true,
          mode: state.mode,
          dateKey: state.dateKey
        });
        setTimeout(() => {
          ui.showResultModal({
            won: true,
            target: state.target,
            attempts: state.guesses.length,
            stats
          });
        }, 650);
      } else if (lost) {
        sound.playLoss();
        const stats = StorageManager.recordResult({
          won: false,
          mode: state.mode,
          dateKey: state.dateKey
        });
        setTimeout(() => {
          ui.showResultModal({
            won: false,
            target: state.target,
            attempts: state.guesses.length,
            stats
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
    won: state.status === 'won'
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
    // Fallback copy via temporary textarea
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
ui.setPreferences(prefs);
startDaily();

// On-screen keyboard interaction
ui.el.keyboard.addEventListener('click', e => {
  const btn = e.target.closest('.key');
  if (!btn) return;
  const key = btn.dataset.key;
  if (key === 'ENTER') handleSubmit();
  else if (key === 'BACK') handleBackspace();
  else if (/^[A-Z]$/.test(key)) handleLetter(key);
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

// Header & modal controls
ui.el.modeBtn.addEventListener('click', () => {
  if (state.isRevealing) return;
  if (state.mode === 'daily') startPractice();
  else startDaily();
});

ui.el.muteBtn.addEventListener('click', () => {
  prefs.muted = !prefs.muted;
  sound.setMuted(prefs.muted);
  StorageManager.savePrefs(prefs);
  ui.setMuteState(prefs.muted);
});

ui.el.rulesBtn.addEventListener('click', () => ui.openModal(ui.el.rulesModal));

ui.el.toggleArrows.addEventListener('change', () => {
  prefs.showArrows = ui.el.toggleArrows.checked;
  StorageManager.savePrefs(prefs);
  ui.setPreferences(prefs);
});

ui.el.toggleAnyWord.addEventListener('change', () => {
  prefs.allowAnyWord = ui.el.toggleAnyWord.checked;
  StorageManager.savePrefs(prefs);
  ui.setPreferences(prefs);
});

ui.el.shareBtn.addEventListener('click', handleShare);
ui.el.nextPracticeBtn.addEventListener('click', startPractice);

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
