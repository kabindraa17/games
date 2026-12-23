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

function syncGuidance() {
  ui.clearInspectedTile();
  ui.updateColumnGuidance({
    activeRow: state.guesses.length,
    activeCol: state.currentInput.length,
    evaluations: state.evaluations,
    playing: state.status === 'playing'
  });
}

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

  syncGuidance();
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
  syncGuidance();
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
  ui.clearInspectedTile();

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
      syncGuidance();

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

function markTutorialSeen() {
  if (!prefs.seenTutorial) {
    prefs.seenTutorial = true;
    StorageManager.savePrefs(prefs);
  }
}

// Initial UI setup
ui.setMuteState(prefs.muted);
ui.setPreferences(prefs);
startDaily();

// Auto-launch the 3-step interactive tutorial on a player's very first visit
if (!prefs.seenTutorial && state.guesses.length === 0) {
  ui.openTutorial(0);
}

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

  const desc = CipherEngine.describeCell(ev.cells[c], c, prefs.showArrows);
  ui.showInspectedClue(tile, desc);
});

// Physical keyboard support
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.key === 'Escape' && ui.isAnyModalOpen()) {
    if (!ui.el.rulesModal.hidden) markTutorialSeen();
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

// Header controls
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

ui.el.rulesBtn.addEventListener('click', () => ui.openTutorial(0));

// Tutorial navigation & interactive practice clue
ui.el.tutPrevBtn.addEventListener('click', () => {
  ui.setTutorialStep(ui.tutStep - 1);
});

ui.el.tutNextBtn.addEventListener('click', () => {
  if (ui.tutStep < 2) {
    ui.setTutorialStep(ui.tutStep + 1);
  } else {
    markTutorialSeen();
    ui.closeModal(ui.el.rulesModal);
  }
});

ui.el.tutChoices.addEventListener('click', e => {
  const btn = e.target.closest('.tut-choice');
  if (!btn) return;
  sound.unlock();

  const pick = btn.dataset.letter;
  ui.el.tutChoices.querySelectorAll('.tut-choice').forEach(b => b.classList.remove('is-wrong'));

  if (pick === 'I') {
    btn.classList.add('is-correct');
    sound.playTileReveal('exact', 2);
    ui.el.tutFeedback.textContent = 'Spot on! H → I is 1 letter toward Z (Hot ▲).';
    ui.el.tutFeedback.className = 'tut-feedback is-good';
  } else {
    void btn.offsetWidth;
    btn.classList.add('is-wrong');
    sound.playInvalid();
    const reasons = {
      F: 'F comes earlier than H (▼ toward A), not later (▲).',
      M: 'M is 5 letters after H — that would be Warm (3–6), not Hot (1–2).',
      B: 'B is 6 letters earlier than H (Warm ▼).'
    };
    ui.el.tutFeedback.textContent = reasons[pick] || 'Try a letter 1–2 steps after H!';
    ui.el.tutFeedback.className = 'tut-feedback is-bad';
  }
});

// Settings toggles
ui.el.toggleRadar.addEventListener('change', () => {
  prefs.columnRadar = ui.el.toggleRadar.checked;
  StorageManager.savePrefs(prefs);
  ui.setPreferences(prefs);
  syncGuidance();
});

ui.el.toggleArrows.addEventListener('change', () => {
  prefs.showArrows = ui.el.toggleArrows.checked;
  StorageManager.savePrefs(prefs);
  ui.setPreferences(prefs);
  syncGuidance();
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
    if (closeId === 'rules-modal') markTutorialSeen();
    const modal = document.getElementById(closeId);
    if (modal) ui.closeModal(modal);
    return;
  }
  if (e.target.classList.contains('modal-backdrop')) {
    if (e.target === ui.el.rulesModal) markTutorialSeen();
    ui.closeModal(e.target);
  }
});
