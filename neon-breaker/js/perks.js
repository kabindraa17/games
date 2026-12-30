// Upgrades offered during a level. They stack up to `max` and last until the level ends.
// from: number of cleared levels needed before the upgrade joins the pool.
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

export const PERKS = {
  ball: { name: 'Extra ball', max: 3, from: 0, text: n => `${n + 2} balls in play at once.`, icon: svg('<circle cx="8" cy="15" r="4"/><circle cx="16" cy="8" r="4"/>') },
  power: { name: 'Heavy ball', max: 3, from: 0, text: n => `Balls deal ${n + 1} damage.`, icon: svg('<path d="M5 12l7-8 7 8h-4v8H9v-8z"/>') },
  wide: { name: 'Wide paddle', max: 3, from: 0, text: n => `Paddle is ${n * 25}% wider.`, icon: svg('<path d="M3 12h18M6 8l-4 4 4 4M18 8l4 4-4 4"/>') },
  bolt: { name: 'Chain lightning', max: 3, from: 0, text: n => `Every 4th hit arcs to ${n + 1} more targets.`, icon: svg('<path d="M13 2L5 14h6l-1 8 9-12h-6z"/>') },
  turret: { name: 'Turret', max: 3, from: 0, text: n => ['Your paddle fires on its own.', 'The turret fires faster.', 'The turret fires faster still.'][n - 1], icon: svg('<path d="M12 3v10M8 7l4-4 4 4M5 20h14v-5H5z"/>') },
  blast: { name: 'Volatile', max: 3, from: 0, text: n => `${n * 20}% of kills explode.`, icon: svg('<path d="M12 2l2.5 6L21 6l-3 6 4 4-6.5.5L14 22l-3-5-6 2 2-6-5-4 6.5-1z"/>') },
  magnet: { name: 'Magnet', max: 2, from: 1, text: n => (n === 1 ? 'Shards drift toward your paddle.' : 'Shards fly to you from anywhere.'), icon: svg('<path d="M5 4v8a7 7 0 0 0 14 0V4h-5v8a2 2 0 0 1-4 0V4z"/>') },
  net: { name: 'Safety net', max: 3, from: 2, text: n => `Saves a dropped ball, then recharges in ${[14, 9, 5][n - 1]} seconds.`, icon: svg('<path d="M3 17h18M5 17l3-5M12 17v-6M19 17l-3-5"/>') },
  sparks: { name: 'Orbiting sparks', max: 3, from: 4, text: n => `${n + 1} sparks circle every ball.`, icon: svg('<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="5"/>') },
  crit: { name: 'Lucky hits', max: 3, from: 6, text: n => `${n * 15}% of ball hits do triple damage.`, icon: svg('<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.2 6L12 16.7 6.5 19.6l1.2-6L3.2 9.4l6.1-.8z"/>') },
  pierce: { name: 'Piercing', max: 1, from: 8, text: () => 'Balls never bounce off anything they destroy.', icon: svg('<path d="M12 21V3M7 8l5-5 5 5M4 13h5M15 13h5"/>') },
  drag: { name: 'Time drag', max: 3, from: 10, text: n => `Waves descend ${n * 14}% slower.`, icon: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>') },
  drive: { name: 'Overcharge', max: 2, from: 12, text: n => `Overdrive charges faster and lasts ${5 + n * 1.5} seconds.`, icon: svg('<path d="M4 18a9 9 0 1 1 16 0M12 14l4-6"/>') }
};

// Always useful, so it only shows up when the hull is damaged.
export const REPAIR = { name: 'Repair', text: () => 'Restore one hull point.', icon: svg('<path d="M12 5v14M5 12h14"/>') };

export const unlockedPerks = cleared => Object.keys(PERKS).filter(k => PERKS[k].from <= cleared);
export const newPerkAt = cleared => Object.values(PERKS).find(p => p.from === cleared && cleared > 0) || null;
