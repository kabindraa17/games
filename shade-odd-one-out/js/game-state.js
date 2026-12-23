// Game state, timer rules, localStorage best scores, accuracy, and Vision Ranks.

export const ROUND_DURATION = 60; // seconds in Classic mode
export const WRONG_PENALTY = 3;   // seconds subtracted on wrong tap in Classic mode
export const REVEAL_DELAY_MS = 1050;
export const ADVANCE_DELAY_MS = 115;

const BEST_KEYS = {
  classic: 'shade_odd_best_classic_v1',
  'sudden-death': 'shade_odd_best_sudden_v1'
};

const VISION_RANKS = [
  {
    min: 45,
    title: 'Robot Eye',
    sub: 'Superhuman HSL calibration.',
    icon: '<rect x="4" y="6" width="16" height="12" rx="3"/><circle cx="12" cy="12" r="3"/><path d="M2 12h2M20 12h2M12 2v4M12 18v4"/>'
  },
  {
    min: 35,
    title: 'Chameleon',
    sub: 'Master of the color spectrum.',
    icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>'
  },
  {
    min: 25,
    title: 'Lynx',
    sub: 'Uncanny eye for faint tones.',
    icon: '<path d="M4 10l3-6 4 4h2l4-4 3 6-2 7-6 3-6-3z"/><path d="M9 13h.01M15 13h.01"/>'
  },
  {
    min: 16,
    title: 'Hawk',
    sub: 'Spotting subtle shifts from afar.',
    icon: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
  },
  {
    min: 8,
    title: 'Cat',
    sub: 'Sharp contrast vision in low light.',
    icon: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><path d="M12 8.5v7"/>'
  },
  {
    min: 0,
    title: 'Mole',
    sub: 'Just warming up those eyes.',
    icon: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 10h.01M15 10h.01"/>'
  }
];

export class GameState {
  constructor() {
    this.phase = 'START'; // 'START' | 'PLAYING' | 'ADVANCING' | 'REVEALING' | 'GAMEOVER'
    this.mode = 'classic'; // 'classic' | 'sudden-death'
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.correctTaps = 0;
    this.totalTaps = 0;
    this.timeLeft = ROUND_DURATION;
    this.runElapsedSec = 0;
    this.boardElapsedSec = 0;
    this.totalSolveSec = 0;
    this.totalParSec = 0;
    this.lastTickSecond = 6;
    this.isNewBest = false;
    this.board = null;
    this.lastOddIndex = -1;
  }

  setMode(mode) {
    this.mode = mode === 'sudden-death' ? 'sudden-death' : 'classic';
  }

  getBestScore(mode = this.mode) {
    try {
      const val = Number.parseInt(localStorage.getItem(BEST_KEYS[mode]) || '0', 10);
      return Number.isFinite(val) && val > 0 ? val : 0;
    } catch {
      return 0;
    }
  }

  _saveBestScore(score, mode = this.mode) {
    try {
      localStorage.setItem(BEST_KEYS[mode], String(score));
    } catch {
      // Ignore storage errors
    }
  }

  resetForRun() {
    this.phase = 'PLAYING';
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.correctTaps = 0;
    this.totalTaps = 0;
    this.timeLeft = ROUND_DURATION;
    this.runElapsedSec = 0;
    this.boardElapsedSec = 0;
    this.totalSolveSec = 0;
    this.totalParSec = 0;
    this.lastTickSecond = 6;
    this.isNewBest = false;
    this.board = null;
    this.lastOddIndex = -1;
  }

  // Target solve time per grid size so larger grids get proportionally more scan time
  // (2x2: 1.24s -> 4x4: 1.92s -> 8x8: 3.28s).
  static getParTime(gridSize) {
    return 0.9 + (gridSize - 1) * 0.34;
  }

  onNewBoard() {
    this.boardElapsedSec = 0;
  }

  recordCorrect(gridSize = 2) {
    this.score += 1;
    this.correctTaps += 1;
    this.totalTaps += 1;
    this.streak += 1;
    this.totalSolveSec += this.boardElapsedSec;
    this.totalParSec += GameState.getParTime(gridSize);
    if (this.streak > this.bestStreak) {
      this.bestStreak = this.streak;
    }
  }

  recordWrong() {
    this.totalTaps += 1;
    this.streak = 0;
    if (this.mode === 'classic') {
      this.timeLeft = Math.max(0, this.timeLeft - WRONG_PENALTY);
      return this.timeLeft <= 0;
    }
    // Sudden Death ends immediately on any wrong tap
    return true;
  }

  // Advances active play time (both modes) and countdown timer (Classic only).
  // Returns { expired, tickSecond }.
  tickTimer(dt) {
    if (this.phase === 'PLAYING') {
      this.runElapsedSec += dt;
      this.boardElapsedSec += dt;
    }

    if (this.mode !== 'classic') {
      return { expired: false, tickSecond: null };
    }
    this.timeLeft = Math.max(0, this.timeLeft - dt);

    let tickSecond = null;
    const ceilSec = Math.ceil(this.timeLeft);
    if (ceilSec >= 1 && ceilSec <= 5 && ceilSec < this.lastTickSecond) {
      this.lastTickSecond = ceilSec;
      tickSecond = ceilSec;
    }

    return { expired: this.timeLeft <= 0, tickSecond };
  }

  finalizeRun() {
    this.phase = 'GAMEOVER';
    const prevBest = this.getBestScore();
    if (this.score > prevBest) {
      this._saveBestScore(this.score);
      this.isNewBest = true;
    } else {
      this.isNewBest = false;
    }
  }

  getTapAccuracy() {
    if (this.totalTaps === 0) return 0;
    return Math.round((this.correctTaps / this.totalTaps) * 100);
  }

  getAverageResponseSec() {
    if (this.correctTaps === 0) return null;
    return this.totalSolveSec / this.correctTaps;
  }

  // Time efficiency: ratio of cumulative grid par times to actual active play time
  // (including time spent stalled on an unsolved board), capped at 1.0.
  getTimeEfficiency() {
    if (this.correctTaps === 0 || this.runElapsedSec <= 0) return 0;
    return Math.min(1, this.totalParSec / this.runElapsedSec);
  }

  // Combined accuracy blends tap precision (P) with time efficiency (T):
  //   accuracy = P * (0.5 + 0.5 * T)
  // Fast, accurate play scores 100%; slow or stalled play lowers accuracy without
  // ever allowing fast random tapping to exceed raw tap precision.
  getAccuracy() {
    if (this.totalTaps === 0 || this.correctTaps === 0) return 0;
    const tapPrecision = this.correctTaps / this.totalTaps;
    const timeEfficiency = this.getTimeEfficiency();
    return Math.round(tapPrecision * (0.5 + 0.5 * timeEfficiency) * 100);
  }

  static getVisionRank(score) {
    return VISION_RANKS.find(rank => score >= rank.min) || VISION_RANKS[VISION_RANKS.length - 1];
  }
}
