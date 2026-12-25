// Persistence via localStorage for Daily progress, streaks, and user preferences.

const KEYS = {
  stats: 'cipher_shift_stats_v1',
  dailyState: 'cipher_shift_daily_v1',
  prefs: 'cipher_shift_prefs_v1'
};

const DEFAULT_STATS = {
  currentStreak: 0,
  maxStreak: 0,
  gamesPlayed: 0,
  gamesWon: 0,
  lastCompletedDate: null
};

const DEFAULT_PREFS = {
  muted: false,
  showArrows: true,
  allowAnyWord: false,
  columnRadar: true,
  seenTutorial: false,
  practiceCategory: 'all'
};

export class StorageManager {
  static _readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return { ...fallback };
      return { ...fallback, ...JSON.parse(raw) };
    } catch {
      return { ...fallback };
    }
  }

  static _writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage errors in private browsing
    }
  }

  static getPrefs() {
    return StorageManager._readJson(KEYS.prefs, DEFAULT_PREFS);
  }

  static savePrefs(prefs) {
    StorageManager._writeJson(KEYS.prefs, prefs);
  }

  static getStats() {
    return StorageManager._readJson(KEYS.stats, DEFAULT_STATS);
  }

  static recordResult({ won, mode, dateKey }) {
    const stats = StorageManager.getStats();

    // Prevent double-counting the same Daily puzzle if reloaded
    if (mode === 'daily' && stats.lastCompletedDate === dateKey) {
      return stats;
    }

    stats.gamesPlayed += 1;
    if (won) {
      stats.gamesWon += 1;
      stats.currentStreak += 1;
      if (stats.currentStreak > stats.maxStreak) {
        stats.maxStreak = stats.currentStreak;
      }
    } else {
      stats.currentStreak = 0;
    }

    if (mode === 'daily') {
      stats.lastCompletedDate = dateKey;
    }

    StorageManager._writeJson(KEYS.stats, stats);
    return stats;
  }

  static getDailyState(dateKey) {
    const saved = StorageManager._readJson(KEYS.dailyState, { dateKey: null, guesses: [], status: 'playing' });
    if (saved.dateKey !== dateKey) return null;
    return saved;
  }

  static saveDailyState({ dateKey, guesses, status }) {
    StorageManager._writeJson(KEYS.dailyState, { dateKey, guesses, status });
  }
}
