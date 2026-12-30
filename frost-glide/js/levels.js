// Level maps. See engine.js for what each character means.
// par is the fewest possible moves, found with solve() in engine.js.
export const LEVELS = [
  {
    name: 'First slide', par: 3,
    tip: 'Swipe or press an arrow key. You slide until something stops you.',
    map: [
      '.....',
      '.#...',
      'S...#',
      '.....',
      '.E...',
      '.#.#.'
    ]
  },
  {
    name: 'Lunch break', par: 4,
    tip: 'Collect every fish to open the exit hole.',
    map: [
      '#.....',
      '..#S..',
      '.....#',
      '..E...',
      '......',
      '#..f..'
    ]
  },
  {
    name: 'Two for one', par: 6,
    map: [
      '.f.f#.',
      '.#....',
      '......',
      '...#..',
      '.....#',
      '....S#',
      '....E.'
    ]
  },
  {
    name: 'Curling', par: 5,
    tip: 'Slide into an ice block to knock it away.',
    map: [
      '......',
      '.#.fS#',
      '...EB.',
      '......',
      '......',
      '.#....'
    ]
  },
  {
    name: 'Shove off', par: 6,
    map: [
      '...E.#',
      '......',
      '.#.f..',
      '.B...S',
      '....B.',
      '...#..',
      '...#..'
    ]
  },
  {
    name: 'Doorstop', par: 7,
    tip: 'Snow is grippy. You stop on it.',
    map: [
      '#......',
      '..*....',
      '.......',
      '..f.B..',
      '#..f...',
      '.#.BS#E',
      '.......'
    ]
  },
  {
    name: 'Three stones', par: 8,
    map: [
      '...##..',
      '..S..B.',
      '..B....',
      '...f...',
      '.BE.#..',
      '.#f#...',
      '.......'
    ]
  },
  {
    name: 'Stepping stone', par: 6,
    tip: 'Knock a block into the water to make a bridge.',
    map: [
      '......',
      'fE....',
      '.~SB..',
      '.#...~',
      '......',
      '..~.#.',
      '...#..'
    ]
  },
  {
    name: 'Causeway', par: 7,
    map: [
      '~~...f.',
      '....#..',
      '....#..',
      '.S#....',
      '....B..',
      '.B.....',
      '#~.E.#~'
    ]
  },
  {
    name: 'Ferry', par: 8,
    map: [
      '...#.S.',
      '...E..f',
      '...f.B.',
      '.#~.B..',
      '...#~..',
      '.......',
      '.#...~~',
      '.......'
    ]
  },
  {
    name: 'Land bridge', par: 9,
    map: [
      '.~....f',
      '.......',
      '...B~..',
      '#.E.S..',
      '.~.f.B.',
      '#...B..',
      '.#.....',
      '..#.~.~'
    ]
  },
  {
    name: 'Eggshells', par: 6,
    tip: 'Cracked ice holds you once, then it is gone.',
    map: [
      '..%..S',
      '......',
      '..#...',
      '......',
      '.#....',
      '......',
      '%.f%#E'
    ]
  },
  {
    name: 'No way back', par: 7,
    map: [
      '%E.....',
      '..#..%.',
      'f...%..',
      '#......',
      '....#..',
      '.#.#.#.',
      '.S.f..%'
    ]
  },
  {
    name: 'Thin margins', par: 8,
    map: [
      '....#..',
      '....%.#',
      '.f.....',
      '.....#.',
      '.....#.',
      '%.f%S#.',
      '...%.E*',
      '#......'
    ]
  },
  {
    name: 'Tiptoe', par: 9,
    map: [
      '.#..#S#',
      '....%..',
      '.#....f',
      '......%',
      '.......',
      '...E.B.',
      '...%..f',
      '...%...'
    ]
  },
  {
    name: 'Breakwater', par: 10,
    map: [
      '~.f%....',
      '....#...',
      '..%.#.S.',
      '.%....#.',
      '.Bf.....',
      '.....BE.',
      '......#.',
      '..%~....'
    ]
  },
  {
    name: 'Cross current', par: 7,
    tip: 'Currents turn you without stopping you.',
    map: [
      '..S...^',
      '....#..',
      '......f',
      '.....#.',
      '#......',
      '..B.#E.',
      '.>.....'
    ]
  },
  {
    name: 'Riptide', par: 9,
    map: [
      '......#',
      '....##.',
      '.f.....',
      '.......',
      '..f....',
      '.#<...%',
      'E.%...%',
      '#.S..v.'
    ]
  },
  {
    name: 'Lock and dam', par: 10,
    map: [
      '.....##.',
      '>...#...',
      '.S....#.',
      '.#.v..~.',
      '...B#...',
      'f....EB~',
      '........',
      '...f....'
    ]
  },
  {
    name: 'Weathervane', par: 11,
    map: [
      '......%f',
      '%....#..',
      '.E......',
      'f%#.....',
      '*...#.B.',
      '..f....<',
      '.....#..',
      '.BS...^.',
      '..#.....'
    ]
  },
  {
    name: 'Tunnel vision', par: 8,
    tip: 'Dive in one tunnel, slide out of the other.',
    map: [
      '#.#....',
      '.#.....',
      '#.f..BO',
      '.......',
      '....#..',
      '...S.#.',
      '...E...',
      '...O...'
    ]
  },
  {
    name: 'Trapdoor', par: 9,
    map: [
      '.......',
      '..f...O',
      '......f',
      '%#...#.',
      '.......',
      '...#.##',
      '......S',
      '%.%.OE.'
    ]
  },
  {
    name: 'Under the ice', par: 10,
    map: [
      'Off.....',
      '..~.....',
      '..#.....',
      '........',
      '.#..#S.#',
      '..B.....',
      '~..O..BE',
      '.......~'
    ]
  },
  {
    name: 'There and back', par: 11,
    map: [
      '.>...*..',
      '%...Of..',
      '.....#..',
      'f.E.#...',
      '...B...%',
      '#..O....',
      '#...SB..',
      '..f.#...',
      '........'
    ]
  },
  {
    name: 'Meltwater', par: 12,
    map: [
      '.......~',
      '......~.',
      'O..#....',
      'f#.##..#',
      '.B.....%',
      '.f...%B.',
      '........',
      '.....#.#',
      '~.O...SE'
    ]
  },
  {
    name: 'Spring thaw', par: 12,
    map: [
      '..S...##',
      '..fE...f',
      '<.B.%##.',
      '..~~....',
      'v..B....',
      'f~......',
      '....B...',
      '.%.....#',
      '........'
    ]
  },
  {
    name: 'Deep dive', par: 13,
    map: [
      '.~..O...',
      '.....fB%',
      '#.......',
      '.B...%..',
      'f..E..^.',
      '.....#~#',
      '..Sf~#..',
      '...%..#.',
      '.....#..',
      '...O....'
    ]
  },
  {
    name: 'Whiteout', par: 14,
    map: [
      '.%.....S',
      '#.....~*',
      'ff...~.O',
      '...~.B..',
      '.EB..O..',
      '........',
      '.#......',
      '>.%B.#..',
      '.#.#.#..',
      'f.......'
    ]
  },
  {
    name: 'North face', par: 15,
    map: [
      '.~..E...#',
      '...#.v...',
      '...O.B...',
      '....#....',
      '#B.B....%',
      '.<..%..S.',
      'O#..f....',
      '...~....f',
      '.......~%',
      '.*f.....#'
    ]
  },
  {
    name: 'Emperor', par: 18,
    map: [
      '~....#..%',
      '....E~...',
      'f..f..%..',
      '...~..O..',
      '....>B.B.',
      '#...f....',
      '......%.~',
      '...B^OS.#',
      '..#......',
      '..*..#f.#',
      '.........'
    ]
  }
];
