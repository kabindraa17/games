// Per-game level progress: best stars for each finished level, kept in localStorage.
export class Progress {
  constructor(key, total) {
    this.key = key;
    this.total = total;
    this.stars = {};
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      if (saved && typeof saved.stars === 'object' && saved.stars) this.stars = saved.stars;
    } catch {
      // Storage can be blocked or corrupted; start fresh.
    }
  }

  isDone(i) {
    return this.stars[i] !== undefined;
  }

  starsFor(i) {
    return this.stars[i] || 0;
  }

  get doneCount() {
    return Object.keys(this.stars).length;
  }

  get starTotal() {
    return Object.values(this.stars).reduce((sum, n) => sum + n, 0);
  }

  // Two unfinished levels are always open, so one hard level never blocks the player.
  isOpen(i) {
    return this.isDone(i) || i < this.doneCount + 2;
  }

  // First level not finished yet, or the first one once everything is done.
  get nextIndex() {
    for (let i = 0; i < this.total; i++) if (!this.isDone(i)) return i;
    return 0;
  }

  // Returns true when this run beat the saved result.
  record(i, stars) {
    const improved = !this.isDone(i) || stars > this.stars[i];
    if (improved) {
      this.stars[i] = stars;
      try {
        // total is stored so the hub can show "12/60" without loading the game.
        localStorage.setItem(this.key, JSON.stringify({ stars: this.stars, total: this.total }));
      } catch {
        // Progress just won't persist.
      }
    }
    return improved;
  }
}
