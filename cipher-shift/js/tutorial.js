// Guided 6-try interactive Tutorial Mode script.
// Secret word: SLATE. Every guess obeys all prior clues, covers all thermal + directional
// cases (Cold ←/→, Warm ←/→, Hot ←/→, Exact), and forces the exact solution on Try 6.

export const TUTORIAL_TARGET = 'SLATE';

export const TUTORIAL_STEPS = [
  {
    word: 'TABBY',
    badge: 'TRY 1 OF 6 · COLD (🟦) & HOT (🟥)',
    msg: 'Type <code>TABBY</code> and press Enter. Each column is graded independently by alphabetical distance from the secret letter in that exact slot.'
  },
  {
    word: 'STAIR',
    badge: 'TRY 2 OF 6 · LOCKING EXACT (🟩) LETTERS',
    msg: '<code>T</code> (Hot ← toward A) → <strong>S</strong> and <code>B</code> (Hot ← toward A) → <strong>A</strong>! The other 3 are Cold (🟦 ←/→). Try <code>STAIR</code> to lock <strong>S</strong> &amp; <strong>A</strong> and unlock green ghost hints.'
  },
  {
    word: 'SHARK',
    badge: 'TRY 3 OF 6 · WARM (🟧) & HOT (🟥) CLUES',
    msg: '<strong>S</strong> &amp; <strong>A</strong> are Exact (🟩)! In Col 2, <code>A →</code> + <code>T ←</code> narrowed to <strong>H–M</strong> on the A–Z Radar. Try <code>SHARK</code> to see Warm (🟧 ←/→) &amp; Hot (🟥 →).'
  },
  {
    word: 'SMASH',
    badge: 'TRY 4 OF 6 · INTERSECTING CLUES',
    msg: 'Col 2 got Warm → (<strong>K–M</strong>) and Col 4 got Hot → (<strong>S–T</strong>). Try <code>SMASH</code> to narrow both columns down to 1–2 letters!'
  },
  {
    word: 'SKATE',
    badge: 'TRY 5 OF 6 · PINNING DOWN THE END',
    msg: 'Col 4 is forced to <strong>T</strong> and Col 5 narrowed to <strong>E</strong>! Try <code>SKATE</code> to lock 4 of 5 Exact (🟩) letters and leave one Hot → clue in Col 2.'
  },
  {
    word: 'SLATE',
    badge: 'TRY 6 OF 6 · FINAL TRY — CRACK IT!',
    msg: 'Col 2 had <code>M</code> Hot ← (<strong>K–L</strong>) and <code>K</code> Hot → (<strong>L–M</strong>)—only <strong>L</strong> fits! Type <code>SLATE</code> to crack the cipher on the final try.'
  }
];
