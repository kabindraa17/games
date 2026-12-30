// Each map is 10 bricks wide.
//   1-3  brick that takes that many hits     #  steel, can't be broken
//   *    explodes and damages its neighbours  ?  always drops a power-up     .  empty
// sway slides the bricks sideways; boss is the boss's health.
export const LEVELS = [
  { name: 'Warm up', tip: 'Move to steer. Tap or press Space to launch.', map: [
    '..........', '..111111..', '..1?11?1..', '..111111..'] },
  { name: 'Stairs', tip: 'Where the ball lands on the paddle sets its angle.', map: [
    '1.........', '111.......', '11?11.....', '1111111...', '1111?1111.'] },
  { name: 'Double up', tip: 'Brighter outlines need more hits.', map: [
    '..........', '.2222222..', '..1111111.', '.11?11?1..', '..2222222.'] },
  { name: 'Short fuse', tip: 'Bricks with a spark explode.', map: [
    '1111111111', '11*1111*11', '1111??1111', '11*1111*11', '1111111111'] },
  { name: 'Smile', map: [
    '..222222..', '.21111112.', '2.*1..1*.2', '2.11..11.2', '21......12', '2.1?11?1.2', '.2.1111.2.', '..222222..'] },
  { name: 'Side doors', tip: 'Steel never breaks. Go around it.', map: [
    '1111111111', '1?11**11?1', '1111111111', '..........', '..######..'] },
  { name: 'Drifting', tip: 'The whole wall is moving.', sway: { by: 38, speed: 1 }, map: [
    '..........', '.11111111.', '.12?11?21.', '.11111111.', '.22222222.'] },
  { name: 'Checkers', map: [
    '2.2.2.2.2.', '.1.1.1.1.1', '2.*.2.*.2.', '.1.?.1.?.1', '2.2.2.2.2.', '.1.1.1.1.1'] },
  { name: 'Vault', map: [
    '####..####', '#111**111#', '#13?113?1#', '#11111111#', '#22222222#', '..........', '.1.1..1.1.'] },
  { name: 'The Warden', tip: 'Boss fight. Its bolts shrink your paddle, so dodge them.', boss: 22, map: [
    '..........', '..........', '..........', '..........', '..........', '1?......?1', '22......22'] },
  { name: 'Crossing', tip: 'Rows slide in opposite directions.', sway: { by: 38, speed: 1.1, alternate: true }, map: [
    '.11111111.', '.2.2?.2.2.', '.11111111.', '.2.2.?2.2.', '.11111111.'] },
  { name: 'Hourglass', map: [
    '2222222222', '.21111112.', '..21*12...', '...2?2....', '..21*12...', '.21111112.', '2222222222'] },
  { name: 'Chain reaction', map: [
    '3333333333', '*2*2*2*2*2', '2222??2222', '2*2*2*2*2*', '3333333333'] },
  { name: 'Pillars', map: [
    '2#2#22#2#2', '1#1#11#1#1', '1#?#11#?#1', '1#1#**#1#1', '1.1.11.1.1', '2.2.22.2.2'] },
  { name: 'Invader', sway: { by: 38, speed: 1.3 }, map: [
    '..2....2..', '...2..2...', '..222222..', '.22*22*22.', '.22222222.', '.2.2??2.2.', '.2.2..2.2.', '...33.33..'] },
  { name: 'Fortress', map: [
    '3.3.33.3.3', '2222222222', '2*22??22*2', '2111**1112', '2*.1..1.*2', '##......##'] },
  { name: 'Turbine', map: [
    '222....333', '.22?..33..', '..2*..*3..', '....##....', '..3*..*2..', '..33..?22.', '333....222'] },
  { name: 'Shutters', sway: { by: 40, speed: 1.2, alternate: true }, map: [
    '.33333333.', '..........', '.2*2??2*2.', '..........', '.33333333.', '..........', '..#.##.#..'] },
  { name: 'Diamond mine', map: [
    '....33....', '...3**3...', '..32??23..', '.32*22*23.', '3222**2223', '.32*22*23.', '..32??23..', '...3**3...', '....33....'] },
  { name: 'The Overseer', tip: 'Last boss. It speeds up at half health.', boss: 40, map: [
    '..........', '..........', '..........', '..........', '..........', '2?3....3?2', '*2*....*2*', '#........#'] }
];
