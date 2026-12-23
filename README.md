# Color Switch — Gate Matcher

A fast-paced neon arcade game built with HTML5 Canvas, vanilla ES modules, CSS, and procedural Web Audio sound effects — zero external assets and zero build step.

Live at https://kabindraa17.github.io/games/ · Portfolio at https://kabindraa17.github.io.

## Play

- **Tap / Click / Space / Up / W**: Bounce the orb upward
- **Match colors**: Pass only through obstacle segments matching your orb's color
- **Color Switchers**: Collect spinning rainbow nodes between gates to switch to a color guaranteed to appear on the next obstacle
- **Bonus stars**: Grab stars spinning inside rings for extra points
- **M**: Toggle sound effects

## Run locally

ES modules don't load from `file://`, so serve the folder:

```bash
python3 -m http.server 8001
```

Then open http://localhost:8001.

## Architecture

```
index.html         Portrait arcade frame, HUD, Start & Game Over overlays
favicon.svg        Procedural 4-color neon ring icon
css/style.css      Responsive mobile-first portrait layout & neon styling
js/
  constants.js     Logical world dimensions, 4-color palette, physics tuning
  sound.js         SoundManager — procedural Web Audio synth effects
  player.js        Player — glowing orb, trail, gravity, squash-and-stretch
  obstacles.js     Obstacle base + RotatingRing, DoubleConcentricRing, SlidingBar, CrossGate
  entities.js      ColorSwitcher, CollectibleStar, Particle, PulseRing, FloatingScore
  game.js          Game loop (update/render), one-way camera, difficulty curve, recycling
  main.js          HiDPI canvas scaling, DOM UI bindings, input & RAF loop
```

## Deploy

Push to a `games` repository under `kabindraa17` and enable GitHub Pages on `main` (root) to serve it at `https://kabindraa17.github.io/games/`.
