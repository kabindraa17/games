// Each level is a list of waves. Wave rows are 10 critters wide; the bottom row arrives first.
//   a grunt    b brute (tough)    # tank (very tough)    * bomb       s shooter
//   r runner   p splitter         h healer               . empty
// hp multiplies toughness, pace is the descent in pixels per second, picks are free upgrades
// at the start.
const LINE = ['aaaaaaaaaa', '.aaaaaaaa.', '..aaaaaa..'];
const WALL = ['aaaaaaaaaa', 'aaaaaaaaaa', '.aaaaaaaa.'];
const VEE = ['a........a', 'aa......aa', '.aa....aa.', '..aabbaa..', '...aaaa...'];
const CHECK = ['a.a.a.a.a.', '.a.b.a.b.a', 'a.a.a.a.a.', '.a.a.a.a.a'];
const BRUTES = ['.b.b..b.b.', 'aaaaaaaaaa', 'aaaaaaaaaa'];
const FUSE = ['aaaaaaaaaa', 'a*aaaaaa*a', 'aaaa**aaaa', 'aaaaaaaaaa'];
const RUN = ['r..r..r..r', 'aaaaaaaaaa', '..r....r..'];
const RUSH = ['r.r.r.r.r.', '.aaaaaaaa.', '.aaaaaaaa.'];
const GUNS = ['..s....s..', 'aaaaaaaaaa', '.bbaaaabb.'];
const BATTERY = ['s..s..s..s', 'bbaabbaabb', 'aaaaaaaaaa'];
const SPLIT = ['.p.p.p.p..', 'a.aaaaaa.a', '..p.p.p.p.'];
const SWARM = ['pp.pppp.pp', 'aaaaaaaaaa', 'p.p.pp.p.p'];
const CLINIC = ['...h..h...', '.bbbbbbbb.', 'aabbaabbaa'];
const CONVOY = ['.#..##..#.', 'aaaaaaaaaa', 'bbbbbbbbbb'];
const MINES = ['b*b*bb*b*b', '#aaa**aaa#', 'b*baaaab*b'];
const FORT = ['s.######.s', '..#hbbh#..', '..#*bb*#..', 'aaaaaaaaaa'];
const BLITZ = ['rrrr..rrrr', '..........', 'r.r.rr.r.r'];

const boss = (hp, extra = {}) => ({ hp, summon: '.a.a..a.a.', ...extra });

export const LEVELS = [
  { name: 'First contact', tip: 'Catch the shards they drop. Fill the bar to pick an upgrade.', hp: 1, pace: 12, waves: [LINE, WALL, VEE, CHECK, WALL, FUSE, BRUTES, WALL, FUSE] },
  { name: 'Brutes', tip: 'Balls come back on their own. Just don\'t let anything cross the line.', hp: 1, pace: 13, waves: [LINE, BRUTES, CHECK, WALL, BRUTES, VEE, BRUTES, WALL, BRUTES] },
  { name: 'Short fuse', tip: 'When the gauge is full, tap or press Space for Overdrive.', hp: 1, pace: 14, waves: [FUSE, WALL, FUSE, BRUTES, FUSE, VEE, FUSE, BRUTES, CHECK, BRUTES, FUSE] },
  { name: 'Runners', tip: 'Runners sprint for the line. Cut them off.', hp: 1, pace: 12.5, waves: [RUN, CHECK, RUSH, FUSE, RUSH, BRUTES, RUN, WALL, RUSH] },
  { name: 'The Warden', tip: 'Boss at the end. Its bolts shrink your paddle, so dodge them.', hp: 1, pace: 13, waves: [LINE, BRUTES, RUSH, FUSE, BRUTES, { boss: [boss(90)] }] },
  { name: 'Under fire', tip: 'Shooters aim at your paddle.', hp: 1.1, pace: 13.5, picks: 1, waves: [LINE, GUNS, FUSE, GUNS, RUSH, GUNS, BRUTES, FUSE, GUNS, GUNS] },
  { name: 'Splitters', tip: 'Break one and two come out.', hp: 1.1, pace: 13.5, picks: 1, waves: [SPLIT, WALL, SPLIT, RUN, SWARM, FUSE, BRUTES, SPLIT, SWARM] },
  { name: 'Stampede', hp: 1.1, pace: 13, picks: 1, waves: [RUSH, BLITZ, BRUTES, RUSH, BLITZ, GUNS, FUSE, RUSH, BLITZ] },
  { name: 'Field hospital', tip: 'Healers patch up their neighbours. Hit them first.', hp: 1.2, pace: 13.5, picks: 1, waves: [FUSE, CLINIC, SPLIT, CLINIC, RUSH, FUSE, CLINIC] },
  { name: 'The Twins', tip: 'Two of them this time.', hp: 1.2, pace: 12.5, picks: 2, waves: [LINE, GUNS, SWARM, FUSE, RUSH, { boss: [boss(60, { w: 88, h: 48 }), boss(60, { w: 88, h: 48, summon: 'r........r' })] }] },
  { name: 'Convoy', tip: 'Tanks soak up a lot. Bombs and lightning help.', hp: 1.3, pace: 12.5, picks: 2, waves: [FUSE, CONVOY, FUSE, RUSH, CONVOY, SPLIT, CONVOY] },
  { name: 'Minefield', hp: 1.4, pace: 13.5, picks: 2, waves: [MINES, BLITZ, FUSE, MINES, GUNS, RUSH, MINES, SPLIT, MINES] },
  { name: 'Battery', hp: 1.4, pace: 12.5, picks: 2, waves: [FUSE, BATTERY, SWARM, BATTERY, RUSH, CLINIC, BATTERY] },
  { name: 'Flash flood', hp: 1.4, pace: 13, picks: 2, waves: [WALL, BLITZ, WALL, SWARM, BLITZ, FUSE, BLITZ, WALL, SWARM] },
  { name: 'The Hive', tip: 'It breeds. End it quickly.', hp: 1.5, pace: 12, picks: 3, waves: [SWARM, CONVOY, { boss: [boss(170, { summon: 'p.pp..pp.p', w: 130 })] }] },
  { name: 'Bulwark', hp: 1.5, pace: 12, picks: 3, waves: [FORT, RUSH, CONVOY, SPLIT, FORT, BLITZ] },
  { name: 'Triage', hp: 1.6, pace: 12, picks: 3, waves: [FUSE, CLINIC, BATTERY, CLINIC, MINES, FORT, CLINIC] },
  { name: 'Overrun', hp: 1.6, pace: 12.5, picks: 4, waves: [SWARM, BLITZ, RUSH, SWARM, BLITZ, CONVOY, SWARM] },
  { name: 'Last stand', hp: 1.7, pace: 12, picks: 4, waves: [FORT, BATTERY, MINES, BLITZ, FORT, CONVOY, FORT] },
  { name: 'The Overseer', tip: 'Everything you have, all at once.', hp: 1.7, pace: 12, picks: 4, waves: [FORT, SWARM, { boss: [boss(280, { spread: 3, summon: 'r.sr..rs.r', w: 140, h: 64 })] }] }
];
