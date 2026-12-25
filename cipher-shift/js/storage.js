// Persistence via localStorage for per-category Daily progress, streaks, and user preferences.
import { DEFAULT_CATEGORY, getCategory } from './categories.js';

const KEYS = {
  stats: 'cipher_shift_stats_v1',
  dailyMap: 'cipher_shift_daily_v2',
  prefs: 'cipher_shift_prefs_v1'
};

const DEFAULT_STATS = {
  currentStreak: 0,
  maxStreak: 0,
  gamesPlayed: 0,
  gamesWon: 0,
  lastCompletedDate: null,
  completedKeys: []
};

const DEFAULT_PREFS = {
  muted: false,
  showArrows: true,
  allowAnyWord: false,
  columnRadar: true,
  seenTutorial: false,
  selectedCategory: DEFAULT_CATEGORY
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
    const prefs = StorageManager._readJson(KEYS.prefs, DEFAULT_PREFS);
    // Migrate legacy practiceCategory if selectedCategory wasn't explicitly set
    if (!prefs.selectedCategory && prefs.practiceCategory && prefs.practiceCategory !== 'all') {
      prefs.selectedCategory = getCategory(prefs.practiceCategory).id;
    } else {
      prefs.selectedCategory = getCategory(prefs.selectedCategory).id;
    }
    return prefs;
  }

  static savePrefs(prefs) {
    StorageManager._writeJson(KEYS.prefs, prefs);
  }

  static getStats() {
    const stats = StorageManager._readJson(KEYS.stats, DEFAULT_STATS);
    if (!Array.isArray(stats.completedKeys)) stats.completedKeys = [];
    return stats;
  }

  static recordResult({ won, mode, dateKey, categoryId = DEFAULT_CATEGORY }) {
    const stats = StorageManager.getStats();
    const completionKey = `${dateKey}:${categoryId}`;

    // Prevent double-counting the same Daily category puzzle if reloaded
    if (mode === 'daily' && stats.completedKeys.includes(completionKey)) {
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
      stats.completedKeys = [...stats.completedKeys.filter(k => k.startsWith(`${dateKey}:`)), completionKey];
    }

    StorageManager._writeJson(KEYS.stats, stats);
    return stats;
  }

  static _getDailyBucket(dateKey) {
    const saved = StorageManager._readJson(KEYS.dailyMap, { dateKey: null, categories: {} });
    if (saved.dateKey !== dateKey || !saved.categories || typeof saved.categories !== 'object') {
      return { dateKey, categories: {} };
    }
    return saved;
  }

  static getDailyState(dateKey, categoryId = DEFAULT_CATEGORY) {
    const bucket = StorageManager._getDailyBucket(dateKey);
    return bucket.categories[categoryId] || null;
  }

  static saveDailyState({ dateKey, categoryId = DEFAULT_CATEGORY, guesses, status }) {
    const bucket = StorageManager._getDailyBucket(dateKey);
    bucket.categories[categoryId] = { guesses, status };
    StorageManager._writeJson(KEYS.dailyMap, bucket);
  }

  static getDailyCompletionMap(dateKey) {
    const bucket = StorageManager._getDailyBucket(dateKey);
    const map = {};
    for (const [catId, entry] of Object.entries(bucket.categories)) {
      if (entry && (entry.status === 'won' || entry.status === 'lost')) {
        map[catId] = entry.status;
      }
    }
    return map;
  }
}
