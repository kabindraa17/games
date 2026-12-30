import { createShell } from '../../shared/shell.js';
import { FrostGame, HEIGHT, WIDTH } from './game.js';
import { LEVELS } from './levels.js';

const art = `<svg viewBox="0 0 220 200">
  <rect width="220" height="200" fill="#8fd0ea"/>
  <path d="M0 120l40-46 26 24 40-58 44 52 26-22 44 50v80H0z" fill="#fff"/>
  <path d="M0 138h220v62H0z" fill="#cfe8f2"/>
  <path d="M20 172h50M92 186h70M168 166h34" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
  <g transform="translate(104 138) rotate(6)">
    <path d="M-44-9h-16M-46 3h-24M-42 15h-14" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="-34" cy="14" rx="11" ry="5" fill="#ff9a2e"/>
    <ellipse rx="38" ry="21" fill="#1d2b4a"/><ellipse cx="4" cy="8" rx="30" ry="13" fill="#fff"/>
    <circle cx="33" cy="-10" r="18" fill="#1d2b4a"/><circle cx="39" cy="-12" r="6.5" fill="#fff"/><circle cx="41" cy="-12" r="3" fill="#1d2b4a"/>
    <path d="M49-9l17 5-17 6z" fill="#ff9a2e"/><path d="M-10-4q-18 0-26-16 20-2 34 8z" fill="#33456e"/>
  </g>
  <g fill="#f0672f"><ellipse cx="192" cy="136" rx="12" ry="7"/><path d="M200 136l11-7v14z"/></g>
</svg>`;

let game;
const shell = createShell({
  title: 'Frost Glide',
  tagline: 'Slide, shove and bridge your way across ice that will not hold you twice.',
  storageKey: 'frost_glide_progress_v2',
  width: WIDTH,
  height: HEIGHT,
  levels: LEVELS,
  art,
  tools: [
    { label: 'Undo', key: 'z', run: () => game.undo() },
    { label: 'Hint', key: 'h', run: () => game.showHint() }
  ],
  how: [
    '<b>Swipe</b>, tap beside the penguin, or use the <b>arrow keys</b>. The penguin slides until a rock, snow or the edge stops it.',
    'Slide into an <b>ice block</b> to knock it away. Knock it into water and it becomes a bridge. <b>Cracked ice</b> turns to water once you leave it.',
    'Collect <b>every fish</b> to open the exit hole, then slide into it.',
    'Three stars for matching <b>par</b>, the fewest moves possible. Two stars for up to three moves over.',
    'Undo as often as you like. A <b>hint</b> shows the next best move but limits the level to two stars.',
    'Shortcuts: <kbd>Z</kbd> undo, <kbd>H</kbd> hint, <kbd>R</kbd> restart.'
  ]
});
game = new FrostGame(shell);
shell.run(game);
