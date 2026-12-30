import { createShell } from '../../shared/shell.js';
import { OrbitGame } from './game.js';
import { LEVELS } from './levels.js';
import { HEIGHT, WIDTH } from './physics.js';

const art = `<svg viewBox="0 0 220 200">
  <rect width="220" height="200" fill="#1b2350"/>
  <g fill="#fff" opacity=".5"><circle cx="30" cy="40" r="1.5"/><circle cx="180" cy="30" r="1.5"/><circle cx="150" cy="170" r="1.5"/><circle cx="60" cy="172" r="1.2"/><circle cx="200" cy="110" r="1.2"/></g>
  <path d="M34 168C10 90 60 34 118 44s66 74 30 104" fill="none" stroke="#ffbe78" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>
  <circle cx="104" cy="106" r="36" fill="#c8503c"/><path d="M69 98h70a36 36 0 0 1 1 14H68a36 36 0 0 1 1-14z" fill="#ffb27a" opacity=".6"/>
  <path d="M60 44l7 9-7 9-7-9zM162 82l7 9-7 9-7-9z" fill="#ffd65c"/>
  <circle cx="148" cy="152" r="17" fill="none" stroke="#7df0c8" stroke-width="4" stroke-dasharray="10 6"/>
  <g transform="translate(34 168) rotate(-105)"><path d="M-10-9L2-3v6l-12 6 3-9z" fill="#ff6b5e"/><ellipse cx="2" rx="13" ry="6" fill="#fff"/><circle cx="6" r="2.6" fill="#2c4a8a"/></g>
</svg>`;

let game;
const shell = createShell({
  title: 'Orbit Sling',
  tagline: 'Launch, ride the gravity, and burn your last drop of fuel to thread the gap.',
  storageKey: 'orbit_sling_progress_v2',
  width: WIDTH,
  height: HEIGHT,
  levels: LEVELS,
  art,
  tools: [{ label: 'Call back', key: 'x', run: () => game.recall() }],
  how: [
    '<b>Drag back and let go</b> anywhere on the screen, like a slingshot. A longer pull is a faster launch.',
    'Reach the <b>green gate</b> to clear the level. Each <b>gem</b> you collect on the way is a star.',
    'In flight, <b>hold anywhere</b> to fire your thrusters toward that point. Time slows while they burn, and the ring around the probe is your <b>fuel</b>.',
    'You have unlimited launches, and your last flight stays on screen so you can correct it.',
    'On a keyboard: <kbd>←</kbd> <kbd>→</kbd> aim, <kbd>↑</kbd> <kbd>↓</kbd> power, <kbd>Shift</kbd> for fine steps, <kbd>Space</kbd> to launch. In flight, the arrow keys steer and <kbd>X</kbd> calls the probe back.'
  ]
});
game = new OrbitGame(shell);
shell.run(game);
