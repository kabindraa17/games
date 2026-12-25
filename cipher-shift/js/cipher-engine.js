// Core Cipher Shift rules: alphabetical distance, thermal tiers, directional clues, and daily seeding.
import { DEFAULT_CATEGORY, getCategory } from './categories.js';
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
   *   targetIndex > guessIndex -> 'right' (→ shift forward toward Z)
   *   targetIndex < guessIndex -> 'left'  (← shift back toward A)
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
    if (tIdx > gIdx) direction = 'right';
    else if (tIdx < gIdx) direction = 'left';

    return {
      letter: guessChar.toUpperCase(),
      distance,
      temp,
      direction,
      arrow: direction === 'right' ? '→' : direction === 'left' ? '←' : '',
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
   * Formats a list of candidate letter indices (0..25) into compact ranges like "L–M" or "I–J, L–M".
   */
  static formatLetterRanges(indices) {
    if (!indices.length) return '—';
    if (indices.length === 26) return 'A–Z';

    const ranges = [];
    let start = indices[0];
    let prev = indices[0];
    for (let i = 1; i <= indices.length; i++) {
      const cur = indices[i];
      if (cur === prev + 1) {
        prev = cur;
      } else {
        const a = String.fromCharCode(65 + start);
        const b = String.fromCharCode(65 + prev);
        ranges.push(start === prev ? a : `${a}–${b}`);
        start = cur;
        prev = cur;
      }
    }
    return ranges.join(', ');
  }

  /**
   * Computes the exact remaining candidate letters for a single column by intersecting
   * all previous thermal (and optional directional) clues in that column.
   */
  static getColumnDeduction(evaluations, colIndex, useArrows = true) {
    let possible = Array.from({ length: 26 }, (_, i) => i);
    let exactLetter = null;
    let bestTemp = null;

    for (const ev of evaluations) {
      const cell = ev.cells[colIndex];
      if (!cell) continue;
      if (CipherEngine.isBetterTemp(cell.temp, bestTemp)) {
        bestTemp = cell.temp;
      }
      if (cell.distance === 0) {
        exactLetter = cell.letter;
      }

      const gIdx = cell.letter.charCodeAt(0) - 65;
      possible = possible.filter(tIdx => {
        const d = Math.abs(gIdx - tIdx);
        if (cell.temp === 'exact' && d !== 0) return false;
        if (cell.temp === 'hot' && (d < 1 || d > 2)) return false;
        if (cell.temp === 'warm' && (d < 3 || d > 6)) return false;
        if (cell.temp === 'cold' && d < 7) return false;

        if (useArrows) {
          if (cell.direction === 'right' && tIdx <= gIdx) return false;
          if (cell.direction === 'left' && tIdx >= gIdx) return false;
          if (cell.direction === 'none' && tIdx !== gIdx) return false;
        }
        return true;
      });
    }

    const candidates = new Set(possible.map(i => String.fromCharCode(65 + i)));
    const rangeLabel = CipherEngine.formatLetterRanges(possible);

    let summary;
    if (exactLetter) {
      summary = `Col ${colIndex + 1} · ${exactLetter} locked ✓`;
    } else if (possible.length === 26) {
      summary = `Col ${colIndex + 1} · Any letter (A–Z)`;
    } else {
      summary = `Col ${colIndex + 1} · Possible: ${rangeLabel} (${possible.length} left)`;
    }

    return {
      colIndex,
      possibleIndices: possible,
      candidates,
      exactLetter,
      bestTemp,
      rangeLabel,
      summary
    };
  }

  /**
   * Returns a plain-English explanation for any revealed tile when tapped or hovered.
   */
  static describeCell(cell, colIndex, useArrows = true) {
    if (cell.distance === 0) {
      return `Col ${colIndex + 1} · ${cell.letter} is Exact ✓`;
    }

    const tempNames = { hot: 'Hot (1–2)', warm: 'Warm (3–6)', cold: 'Cold (7+)' };
    const singleEval = [{ cells: Array.from({ length: WORD_LENGTH }, (_, i) => (i === colIndex ? cell : null)) }];
    const range = CipherEngine.getColumnDeduction(singleEval, colIndex, useArrows).rangeLabel;
    const dirLabel =
      useArrows && cell.direction === 'left'
        ? ' ← toward A'
        : useArrows && cell.direction === 'right'
          ? ' → toward Z'
          : '';
    return `Col ${colIndex + 1} · ${cell.letter} is ${tempNames[cell.temp]}${dirLabel} · ${range}`;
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
   * Deterministic per-category daily word selection:
   * Hashes `${dateKey}:${categoryId}` with FNV-1a into a 32-bit seed, then runs
   * one step of Mulberry32 PRNG to pick a uniform index in that category's word list.
   * Every player on the same calendar date and category gets the exact same secret word.
   */
  static getDailyWord(dateKey = CipherEngine.getLocalDateKey(), categoryId = DEFAULT_CATEGORY) {
    const category = getCategory(categoryId);
    const seedStr = `${dateKey}:${category.id}`;
    let hash = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      hash ^= seedStr.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    // Mulberry32 single-step mix
    let t = (hash + 0x6D2B79F5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const prng = ((t ^ (t >>> 14)) >>> 0) / 4294967296;

    const index = Math.floor(prng * category.words.length);
    return WordBank.getByIndex(index, category.id);
  }

  /**
   * Builds a spoiler-free emoji thermal grid for clipboard sharing.
   */
  static buildShareText({ mode, puzzleNumber, evaluations, won, category }) {
    const catTag = category ? ` · ${category.emoji} ${category.shortName}` : '';
    const header =
      mode === 'daily'
        ? `Cipher Shift #${puzzleNumber}${catTag} — ${won ? evaluations.length : 'X'}/${MAX_ATTEMPTS}`
        : `Cipher Shift (Free Play${catTag}) — ${won ? evaluations.length : 'X'}/${MAX_ATTEMPTS}`;

    const rows = evaluations.map(ev => ev.cells.map(c => c.emoji).join(''));
    return `${header}\n\n${rows.join('\n')}\n\nhttps://kabindraa17.github.io/games/cipher-shift/`;
  }
}
