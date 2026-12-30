// Level data. Units are the 420 x 600 playfield; bodies with an orbit start moving at launch.
// Every level has a flight that stays on screen, takes all three gems and reaches the gate.
export const LEVELS = [
  {
    name: 'First flight',
    tip: 'Drag back and let go to launch. Reach the gate.',
    start: [210, 520], goal: [210, 90],
    bodies: [
      { kind: 'planet', x: 80, y: 300, r: 26 }
    ],
    gems: [[244, 394], [248, 286], [228, 190]]
  },
  {
    name: 'Lean in',
    tip: 'Planets pull you closer. Curve around this one.',
    start: [110, 520], goal: [110, 90],
    bodies: [
      { kind: 'planet', x: 110, y: 300, r: 36 }
    ],
    gems: [[46, 397], [30, 288], [64, 190]]
  },
  {
    name: 'Round the bend',
    tip: 'Your last flight stays on screen. Adjust from there.',
    start: [70, 430], goal: [350, 430],
    bodies: [
      { kind: 'planet', x: 210, y: 350, r: 40 }
    ],
    walls: [[196, 400, 28, 200]],
    gems: [[136, 331], [226, 300], [303, 342]]
  },
  {
    name: 'Two moons',
    start: [210, 540], goal: [210, 70],
    bodies: [
      { kind: 'planet', x: 140, y: 220, r: 34 },
      { kind: 'planet', x: 280, y: 380, r: 34 }
    ],
    walls: [[170, 296, 80, 14]],
    gems: [[130, 402], [95, 278], [121, 166]]
  },
  {
    name: 'The corridor',
    tip: 'Rock walls end the flight.',
    start: [70, 530], goal: [90, 90],
    bodies: [
      { kind: 'planet', x: 240, y: 310, r: 34 }
    ],
    walls: [[0, 300, 150, 16]],
    gems: [[263, 449], [331, 294], [250, 160]]
  },
  {
    name: 'Pushy star',
    tip: 'Hot stars push you away. Use that to turn.',
    start: [300, 540], goal: [70, 100],
    bodies: [
      { kind: 'star', x: 280, y: 290, r: 28 }
    ],
    walls: [[90, 330, 110, 14]],
    gems: [[268, 391], [221, 279], [142, 196]]
  },
  {
    name: 'Push and pull',
    start: [60, 520], goal: [360, 520],
    bodies: [
      { kind: 'planet', x: 210, y: 410, r: 36 },
      { kind: 'star', x: 210, y: 180, r: 24 }
    ],
    walls: [[201, 460, 18, 140]],
    gems: [[130, 403], [231, 369], [304, 436]]
  },
  {
    name: 'Bank shot',
    start: [60, 90], goal: [60, 520],
    bodies: [
      { kind: 'planet', x: 270, y: 310, r: 48 }
    ],
    walls: [[0, 298, 170, 18]],
    gems: [[287, 162], [362, 339], [250, 479]]
  },
  {
    name: 'Dark centre',
    tip: 'Black holes pull far harder, and do not let go.',
    start: [60, 520], goal: [360, 520],
    bodies: [
      { kind: 'hole', x: 210, y: 330, r: 16 }
    ],
    walls: [[200, 430, 20, 170]],
    gems: [[116, 360], [229, 295], [316, 383]]
  },
  {
    name: 'Needle eye',
    start: [210, 550], goal: [210, 60],
    bodies: [
      { kind: 'planet', x: 90, y: 300, r: 38 },
      { kind: 'planet', x: 330, y: 300, r: 38 }
    ],
    walls: [[190, 180, 40, 14], [190, 420, 40, 14]],
    gems: [[77, 422], [33, 279], [105, 162]]
  },
  {
    name: 'Moving target',
    tip: 'This planet starts moving when you launch.',
    start: [210, 540], goal: [210, 70],
    bodies: [
      { kind: 'planet', x: 300, y: 300, r: 30, orbit: { cx: 210, cy: 300, r: 90, speed: 1.2, phase: 0 } }
    ],
    gems: [[324, 431], [326, 300], [288, 184]]
  },
  {
    name: 'Escort',
    start: [60, 540], goal: [360, 70],
    bodies: [
      { kind: 'planet', x: 122, y: 381, r: 30, orbit: { cx: 210, cy: 300, r: 120, speed: -0.9, phase: 2.4 } },
      { kind: 'planet', x: 210, y: 300, r: 24 }
    ],
    gems: [[78, 367], [149, 242], [248, 157]]
  },
  {
    name: 'Shortcut',
    tip: 'Wormholes carry your speed through to the other side.',
    start: [90, 540], goal: [307, 130],
    bodies: [
      { kind: 'planet', x: 30, y: 210, r: 29 },
      { kind: 'planet', x: 364, y: 432, r: 25 }
    ],
    walls: [[196, 0, 18, 600]],
    warp: [[114, 131], [286, 417]],
    gems: [[140, 325], [282, 360], [302, 219]]
  },
  {
    name: 'Through the wall',
    start: [210, 550], goal: [210, 70],
    bodies: [
      { kind: 'planet', x: 100, y: 440, r: 30 },
      { kind: 'planet', x: 320, y: 190, r: 34 }
    ],
    walls: [[0, 300, 420, 16]],
    warp: [[330, 380], [90, 220]],
    gems: [[324, 489], [87, 231], [105, 126]]
  },
  {
    name: 'Hot and cold',
    start: [60, 520], goal: [360, 80],
    bodies: [
      { kind: 'star', x: 140, y: 320, r: 24 },
      { kind: 'planet', x: 290, y: 330, r: 36 }
    ],
    walls: [[190, 130, 18, 110]],
    gems: [[239, 463], [361, 370], [383, 230]]
  },
  {
    name: 'Double dark',
    start: [60, 540], goal: [360, 60],
    bodies: [
      { kind: 'hole', x: 130, y: 280, r: 14 },
      { kind: 'hole', x: 290, y: 320, r: 14 }
    ],
    walls: [[196, 90, 18, 110]],
    gems: [[224, 454], [335, 350], [361, 212]]
  },
  {
    name: 'Carousel',
    start: [210, 560], goal: [210, 70],
    bodies: [
      { kind: 'planet', x: 320, y: 300, r: 24, orbit: { cx: 210, cy: 300, r: 110, speed: 0.8, phase: 0 } },
      { kind: 'planet', x: 155, y: 395, r: 24, orbit: { cx: 210, cy: 300, r: 110, speed: 0.8, phase: 2.094 } },
      { kind: 'planet', x: 155, y: 205, r: 24, orbit: { cx: 210, cy: 300, r: 110, speed: 0.8, phase: 4.189 } }
    ],
    gems: [[84, 437], [50, 294], [94, 165]]
  },
  {
    name: 'Switchback',
    start: [60, 540], goal: [350, 80],
    bodies: [
      { kind: 'planet', x: 270, y: 430, r: 32 },
      { kind: 'planet', x: 150, y: 210, r: 32 }
    ],
    walls: [[0, 350, 150, 14], [290, 270, 130, 14]],
    gems: [[135, 399], [222, 300], [293, 202]]
  },
  {
    name: 'Event horizon',
    start: [60, 540], goal: [350, 330],
    bodies: [
      { kind: 'hole', x: 210, y: 300, r: 18 },
      { kind: 'planet', x: 280, y: 167, r: 22, orbit: { cx: 210, cy: 300, r: 150, speed: 0.7, phase: 5.2 } }
    ],
    walls: [[280, 390, 140, 14], [280, 250, 140, 14]],
    gems: [[85, 396], [144, 291], [246, 264]]
  },
  {
    name: 'Long way home',
    start: [60, 550], goal: [156, 108],
    bodies: [
      { kind: 'planet', x: 204, y: 456, r: 29 },
      { kind: 'hole', x: 235, y: 160, r: 12 }
    ],
    walls: [[0, 330, 420, 14]],
    warp: [[307, 385], [380, 290]],
    gems: [[183, 576], [295, 469], [335, 215]]
  }
];
