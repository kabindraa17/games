// Core Cipher Shift rules: alphabetical distance, thermal tiers, directional clues, and daily seeding.
import { WordBank } from './word-bank.js';

export const WORD_LENGTH = 5;
export const MAX_ATTEMPTS = 6;

// Priority order when upgrading keyboard key colors to the closest temperature found.
const TEMP_PRIORITY = {
  cold: 1,
  warm: 2,
  hot: 3,
  exact: 4
};

const TEMP_EMOJI = {
  cold: '🟦',
  warm: '🟧',
  hot: '🟥',
  exact: '🟩'
};

// Fixed local epoch for sequential Daily puzzle numbering (#1, #2, ...).
const EPOCH_YEAR = 2026;
const EPOCH_MONTH = 11; // 0-indexed: December (2026-12-01)
const EPOCH_DAY = 1;

export class CipherEngine {
  /**
   * Alphabetical distance formula:
   * Maps 'A' -> 0 through 'Z' -> 25 and computes |guessIndex - targetIndex|.
   * Thermal tiers:
   *   0      -> exact (Emerald #10B981)
   *   1 - 2  -> hot   (Crimson #F43F5E)
   *   3 - 6  -> warm  (Amber   #F59E0B)
   *   7+     -> cold  (Blue    #3B82F6)
   * Direction:
   *   targetIndex > guessIndex -> 'up'   (▲ shift forward toward Z)
   *   targetIndex < guessIndex -> 'down' (▼ shift back toward A)
   */
  static evaluateLetter(guessChar, targetChar) {
    const gIdx = guessChar.toUpperCase().charCodeAt(0) - 65;
    const tIdx = targetChar.toUpperCase().charCodeAt(0) - 65;
    const distance = Math.abs(gIdx - tIdx);

    let temp = 'cold';
    if (distance === 0) temp = 'exact';
    else if (distance <= 2) temp = 'hot';
    else if (distance <= 6) temp = 'warm';

    let direction = 'none';
    if (tIdx > gIdx) direction = 'up';
    else if (tIdx < gIdx) direction = 'down';

    return {
      letter: guessChar.toUpperCase(),
      distance,
      temp,
      direction,
      arrow: direction === 'up' ? '▲' : direction === 'down' ? '▼' : '',
      emoji: TEMP_EMOJI[temp]
    };
  }

  static evaluateGuess(guess, target) {
    const g = guess.toUpperCase();
    const t = target.toUpperCase();
    const cells = [];
    for (let i = 0; i < WORD_LENGTH; i++) {
      cells.push(CipherEngine.evaluateLetter(g[i], t[i]));
    }
    return {
      guess: g,
      cells,
      isWin: cells.every(c => c.distance === 0)
    };
  }

  static isBetterTemp(nextTemp, prevTemp) {
    if (!prevTemp) return true;
    return (TEMP_PRIORITY[nextTemp] || 0) > (TEMP_PRIORITY[prevTemp] || 0);
  }

  /**
   * Returns local date key formatted as YYYY-MM-DD so midnight resets cleanly
   * in the player's local timezone.
   */
  static getLocalDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /**
   * Sequential Daily puzzle number based on local calendar days since epoch.
   */
  static getDailyNumber(date = new Date()) {
    const startUtc = Date.UTC(EPOCH_YEAR, EPOCH_MONTH, EPOCH_DAY);
    const todayUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    const diffDays = Math.floor((todayUtc - startUtc) / 86400000);
    return Math.max(1, diffDays + 1);
  }

  /**
   * Deterministic daily word selection:
   * Hashes the YYYY-MM-DD date string with FNV-1a into a 32-bit seed, then runs
   * one step of Mulberry32 PRNG to pick a uniform index in WordBank.TARGETS.
   * Every player on the same calendar date gets the exact same secret word.
   */
  static getDailyWord(dateKey = CipherEngine.getLocalDateKey()) {
    let hash = 2166136261;
    for (let i = 0; i < dateKey.length; i++) {
      hash ^= dateKey.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    // Mulberry32 single-step mix
    let t = (hash + 0x6D2B79F5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const prng = ((t ^ (t >>> 14)) >>> 0) / 4294967296;

    const index = Math.floor(prng * WordBank.TARGETS.length);
    return WordBank.getByIndex(index);
  }

  /**
   * Builds a spoiler-free emoji thermal grid for clipboard sharing.
   */
  static buildShareText({ mode, puzzleNumber, evaluations, won }) {
    const header =
      mode === 'daily'
        ? `Cipher Shift #${puzzleNumber} — ${won ? evaluations.length : 'X'}/${MAX_ATTEMPTS}`
        : `Cipher Shift (Practice) — ${won ? evaluations.length : 'X'}/${MAX_ATTEMPTS}`;

    const rows = evaluations.map(ev => ev.cells.map(c => c.emoji).join(''));
    return `${header}\n\n${rows.join('\n')}\n\nhttps://kabindraa17.github.io/games/cipher-shift/`;
  }
}
