// HSL color generation and smooth difficulty scaling curves.

const START_DELTA_L = 18; // Starting lightness difference (%) on score 0
const MIN_DELTA_L = 2.4;  // Challenging but fair minimum lightness floor (%)
const DECAY_RATE = 18;    // Controls how smoothly delta tightens with score

const MIN_SAFE_L = 15;    // Never clip into near-black
const MAX_SAFE_L = 88;    // Never clip into near-white

export class ColorGenerator {
  /**
   * Grid progression by score, capped at 8×8 so tiles remain comfortably tappable on mobile:
   * 0-1: 2×2 | 2-4: 3×3 | 5-7: 4×4 | 8-11: 5×5 | 12-16: 6×6 | 17-22: 7×7 | 23+: 8×8
   */
  static getGridSize(score) {
    if (score <= 1) return 2;
    if (score <= 4) return 3;
    if (score <= 7) return 4;
    if (score <= 11) return 5;
    if (score <= 16) return 6;
    if (score <= 22) return 7;
    return 8;
  }

  /**
   * Exponential lightness-delta decay curve:
   *   ΔL(score) = MIN_DELTA_L + (START_DELTA_L - MIN_DELTA_L) * e^(-score / DECAY_RATE)
   * Starts obvious (~18%), tightens rapidly through mid-game (~7.5% at score 20),
   * and asymptotically approaches 2.4% so late rounds stay intense yet perceivable.
   */
  static getLightnessDelta(score) {
    const raw = MIN_DELTA_L + (START_DELTA_L - MIN_DELTA_L) * Math.exp(-score / DECAY_RATE);
    return Math.round(raw * 100) / 100;
  }

  /**
   * Generates a complete board using HSL so perceived brightness shifts consistently across hues.
   * Base color stays within H:[0,360), S:[50,80]%, L:[38,68]%.
   * Odd tile shifts L by ±ΔL, flipping direction if it would exit [15%, 88%] and clamping safely.
   */
  static generateBoard(score, previousOddIndex = -1) {
    const gridSize = ColorGenerator.getGridSize(score);
    const totalTiles = gridSize * gridSize;
    const deltaL = ColorGenerator.getLightnessDelta(score);

    const h = Math.floor(Math.random() * 360);
    const s = Math.round(50 + Math.random() * 30);       // 50%–80%
    const baseL = Math.round((38 + Math.random() * 30) * 10) / 10; // 38%–68%

    // Pick lighter or darker randomly; flip direction if the shift would exit [15%, 88%]
    let dir = Math.random() < 0.5 ? 1 : -1;
    let oddL = baseL + dir * deltaL;
    if (oddL > MAX_SAFE_L || oddL < MIN_SAFE_L) {
      dir = -dir;
      oddL = baseL + dir * deltaL;
    }
    oddL = Math.max(MIN_SAFE_L, Math.min(MAX_SAFE_L, Math.round(oddL * 100) / 100));

    // Avoid placing the odd tile on the exact same cell back-to-back
    let oddIndex = Math.floor(Math.random() * totalTiles);
    if (totalTiles > 1 && oddIndex === previousOddIndex) {
      oddIndex = (oddIndex + 1 + Math.floor(Math.random() * (totalTiles - 1))) % totalTiles;
    }

    return {
      gridSize,
      totalTiles,
      oddIndex,
      deltaL,
      baseColor: `hsl(${h}, ${s}%, ${baseL}%)`,
      oddColor: `hsl(${h}, ${s}%, ${oddL}%)`,
      hsl: { h, s, baseL, oddL }
    };
  }
}
