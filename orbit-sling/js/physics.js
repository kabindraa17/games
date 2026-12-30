// Deterministic flight physics. No DOM, fixed timestep: the same aim always gives
// the same flight, which is what makes the last-attempt trail useful.
export const WIDTH = 420;
export const HEIGHT = 600;
export const STEP = 1 / 120;
export const MAX_SPEED = 430;
export const MIN_SPEED = 70;
export const SHIP_R = 6;
export const GEM_R = 13;
export const GOAL_R = 22;
const MARGIN = 90;
const MAX_TIME = 14;

// Thrusters: seconds of burn per flight, and how hard they push.
export const FUEL = 1;
const THRUST = 560;

// Body kinds: planet (pulls), hole (pulls hard, swallows), star (pushes away), mine (no pull).
const DENSITY = { planet: 2600, hole: 11000, star: -2200, mine: 0 };

// Where a body is at flight time t. Moving bodies wait at t = 0 until launch.
export function bodyAt(b, t) {
  if (!b.orbit) return b;
  const { cx, cy, r, speed, phase = 0 } = b.orbit;
  const a = phase + speed * t;
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
}

export function launch(level, vx, vy) {
  return {
    x: level.start[0], y: level.start[1], vx, vy, t: 0, fuel: FUEL,
    gems: level.gems.map(() => false), warped: false, result: null, event: null
  };
}

const hitsWall = (s, [x, y, w, h]) => {
  const dx = s.x - Math.max(x, Math.min(s.x, x + w));
  const dy = s.y - Math.max(y, Math.min(s.y, y + h));
  return dx * dx + dy * dy < SHIP_R * SHIP_R;
};

// Advance one STEP. burn is an optional unit vector [x, y] for the thrusters. Sets s.result to 'goal' | 'crash' | 'hole' | 'mine' | 'lost' when it ends.
export function step(s, level, burn = null) {
  s.event = null;
  let ax = 0;
  let ay = 0;
  if (burn && s.fuel > 0) {
    ax = burn[0] * THRUST;
    ay = burn[1] * THRUST;
    s.fuel = Math.max(0, s.fuel - STEP);
  }
  for (const b of level.bodies) {
    const p = bodyAt(b, s.t);
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2);
    if (d < b.r + SHIP_R * 0.7) {
      s.result = b.kind === 'planet' || b.kind === 'star' ? 'crash' : b.kind;
      return s;
    }
    const a = (DENSITY[b.kind] * b.r * b.r) / Math.max(d2, 400);
    ax += (dx / d) * a;
    ay += (dy / d) * a;
  }
  s.vx += ax * STEP;
  s.vy += ay * STEP;
  s.x += s.vx * STEP;
  s.y += s.vy * STEP;
  s.t += STEP;

  for (const w of level.walls || []) {
    if (hitsWall(s, w)) { s.result = 'crash'; return s; }
  }
  if (level.warp) {
    const [a, b] = level.warp;
    const nearA = Math.hypot(s.x - a[0], s.y - a[1]) < 18;
    const nearB = Math.hypot(s.x - b[0], s.y - b[1]) < 18;
    if (!nearA && !nearB) s.warped = false;
    else if (!s.warped) {
      const [from, to] = nearA ? [a, b] : [b, a];
      s.x += to[0] - from[0];
      s.y += to[1] - from[1];
      s.warped = true;
      s.event = 'warp';
    }
  }
  level.gems.forEach(([x, y], i) => {
    if (!s.gems[i] && Math.hypot(s.x - x, s.y - y) < GEM_R + SHIP_R) {
      s.gems[i] = true;
      s.event = 'gem';
    }
  });
  if (Math.hypot(s.x - level.goal[0], s.y - level.goal[1]) < GOAL_R) s.result = 'goal';
  else if (s.x < -MARGIN || s.x > WIDTH + MARGIN || s.y < -MARGIN || s.y > HEIGHT + MARGIN || s.t > MAX_TIME) s.result = 'lost';
  return s;
}
