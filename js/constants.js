// Core game constants, palette, physics, and storage keys.

export const WORLD_WIDTH = 420;
export const WORLD_HEIGHT = 740;

export const BG_COLOR = '#0F0F1A';

// High-contrast 4-color neon palette.
export const COLORS = [
  '#00E5FF', // 0: Cyan
  '#FF007F', // 1: Magenta
  '#FFC400', // 2: Amber
  '#9D4EDD'  // 3: Violet
];

export const COLOR_NAMES = ['Cyan', 'Magenta', 'Amber', 'Violet'];

export const PHYSICS = {
  gravity: 1480,        // px/s^2 downward acceleration
  jumpVelocity: -515,   // px/s fixed upward impulse per tap
  maxFallSpeed: 760,    // px/s terminal velocity
  playerRadius: 13,     // visual orb radius in logical px
  edgeForgiveness: 3.5, // px shaved off hitbox so near-misses feel fair
  maxDeltaTime: 0.05    // clamp dt to 50ms to prevent tunneling on lag spikes
};

export const CAMERA = {
  followLine: WORLD_HEIGHT * 0.48, // scroll up once player crosses above midpoint
  smoothSpeed: 8.5,                // exponential damping rate
  cullMargin: 180                  // px below viewport bottom before recycling
};

export const STORAGE_KEYS = {
  bestScore: 'color_switch_gate_matcher_best_v1',
  muted: 'color_switch_gate_matcher_muted_v1'
};

export const GAMEOVER_INPUT_LOCK_MS = 500;

export function normalizeAngle(rad) {
  const twoPi = Math.PI * 2;
  return ((rad % twoPi) + twoPi) % twoPi;
}
