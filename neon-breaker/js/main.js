import { createShell } from '../../shared/shell.js';
import { HEIGHT, WIDTH } from './engine.js';
import { BreakerGame } from './game.js';
import { LEVELS } from './levels.js';

const row = (y, xs, fill) => `<g fill="${fill}">${xs.map(x => `<rect x="${x}" y="${y}" width="32" height="16" rx="5"/>`).join('')}</g>`;
const art = `<svg viewBox="0 0 220 200">
  <rect width="220" height="200" fill="#2b1a4d"/>
  ${row(26, [20, 57, 94, 131, 168], '#ff5d8f')}${row(47, [20, 57, 94, 131, 168], '#ff8a5c')}${row(68, [20, 57, 131, 168], '#ffc94d')}${row(89, [20, 168], '#3fd0c9')}
  <path d="M74 164l34-70" stroke="#ffc94d" stroke-width="7" stroke-linecap="round" opacity=".35"/>
  <circle cx="110" cy="90" r="9" fill="#fff4d6"/>
  <g fill="#ffc94d"><path d="M94 74l9 5-4 7zM126 70l-3 9 8 1zM112 66l4 8h-8z"/></g>
  <rect x="36" y="168" width="78" height="14" rx="7" fill="#f6f0ff"/><rect x="36" y="168" width="14" height="14" rx="7" fill="#a48bff"/><rect x="100" y="168" width="14" height="14" rx="7" fill="#a48bff"/>
</svg>`;

const shell = createShell({
  title: 'Neon Breaker',
  tagline: 'Smash the wall, catch the power-ups, and take down two bosses with moods.',
  storageKey: 'neon_breaker_progress_v1',
  width: WIDTH,
  height: HEIGHT,
  levels: LEVELS,
  art,
  realtime: true,
  how: [
    '<b>Slide</b> your finger or mouse to steer, or use <kbd>←</kbd> <kbd>→</kbd>. <b>Tap</b> or press <kbd>Space</kbd> to launch.',
    'You have three lives per level. Every life you keep is a <b>star</b>.',
    'Catch falling capsules: <b>W</b> wide paddle, <b>M</b> extra balls, <b>L</b> laser, <b>S</b> slow ball, <b>B</b> bottom shield.',
    'If the last brick keeps dodging you for a while, your paddle picks up a free laser.',
    'Shortcuts: <kbd>P</kbd> pause, <kbd>R</kbd> restart, <kbd>M</kbd> sound.'
  ]
});
shell.run(new BreakerGame(shell));
