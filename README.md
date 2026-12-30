# Mini Arcade — Kabindra Karki

Browser arcade games built with plain HTML5, CSS, vanilla ES modules, and procedural Web Audio — zero external assets and zero build step.

Live at https://kabindraa17.github.io/games/ · Portfolio at https://kabindraa17.github.io.

## Games

1. **[Color Switch — Gate Matcher](https://kabindraa17.github.io/games/color-switch/)** (`color-switch/`)
   - HTML5 Canvas arcade game with 4 procedural obstacle patterns (rotating rings, opposite-spinning double concentric rings, sliding bars, off-center cross gates), color-guarantee switchers, bonus stars, particle bursts, and Web Audio sound effects.
2. **[Shade Odd-One-Out](https://kabindraa17.github.io/games/shade-odd-one-out/)** (`shade-odd-one-out/`)
   - Kuku Kube-style HSL color-perception challenge with Classic (60s countdown + `-3s` wrong-tap penalty) and Sudden Death modes, smooth grid (`2×2` → `8×8`) and lightness delta scaling, end-of-round reveal, time-weighted accuracy & Vision Rank stats, and Web Audio marimba chimes.
3. **[Cipher Shift](https://kabindraa17.github.io/games/cipher-shift/)** (`cipher-shift/`)
   - Daily and Endless 5-letter word puzzle using alphabetical distance temperature (`Cold 7+`, `Warm 3–6`, `Hot 1–2`, `Exact`), directional shift clues (`←` toward A / `→` toward Z), seeded daily word selection, themed Practice categories (Animals, Food, Nature, People, Home, Music, Tech), staggered tile flips, Web Audio pings, and spoiler-free emoji sharing.
4. **[Orbit Sling](https://kabindraa17.github.io/games/orbit-sling/)** (`orbit-sling/`)
   - Gravity slingshot game with 20 levels: planets, repelling stars, black holes, wormholes and orbiting mines. Limited-fuel thrusters steer in flight while time slows. Fixed-timestep physics, launch preview and last-flight trail. Gems collected are the level's stars.
5. **[Frost Glide](https://kabindraa17.github.io/games/frost-glide/)** (`frost-glide/`)
   - Ice-sliding puzzle with 30 levels: ice blocks that slide and bridge water, cracked ice, snow, currents and tunnels. A breadth-first solver sets each level's par and powers the hint button.
6. **[Neon Breaker](https://kabindraa17.github.io/games/neon-breaker/)** (`neon-breaker/`)
   - Breakout crossed with a wave-survival roguelite, 20 levels. Critters descend toward the line and drop shards; shards buy stacking upgrades (13 of them, unlocked by clearing levels); kills charge Overdrive. Four boss fights and a step-sequenced soundtrack. Hull left is the level's stars.

## Level-based games

Orbit Sling, Frost Glide and Neon Breaker share `shared/`: `shell.js` (level select, HUD, pause and result panels, input, frame loop), `progress.js` (stars and unlocks in localStorage), `sound.js` and `shell.css`. Each game keeps its rules in a DOM-free module and its levels in `js/levels.js`. To add a level, append it there; for Frost Glide, set `par` to `solve(parse(map)).length` from `engine.js`.

## Run locally

ES modules don't load from `file://`, so serve the folder:

```bash
python3 -m http.server 8001
```

Then open http://localhost:8001.
