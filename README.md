# Mini Arcade — Kabindra Karki

Browser arcade games built with plain HTML5, CSS, vanilla ES modules, and procedural Web Audio — zero external assets and zero build step.

Live at https://kabindraa17.github.io/games/ · Portfolio at https://kabindraa17.github.io.

## Games

1. **[Color Switch — Gate Matcher](https://kabindraa17.github.io/games/color-switch/)** (`color-switch/`)
   - HTML5 Canvas arcade game with 4 procedural obstacle patterns (rotating rings, opposite-spinning double concentric rings, sliding bars, off-center cross gates), color-guarantee switchers, bonus stars, particle bursts, and Web Audio sound effects.
2. **[Shade Odd-One-Out](https://kabindraa17.github.io/games/shade-odd-one-out/)** (`shade-odd-one-out/`)
   - Kuku Kube-style HSL color-perception challenge with Classic (60s countdown + `-3s` wrong-tap penalty) and Sudden Death modes, smooth grid (`2×2` → `8×8`) and lightness delta scaling, end-of-round reveal, accuracy & Vision Rank stats, and Web Audio marimba chimes.

## Run locally

ES modules don't load from `file://`, so serve the folder:

```bash
python3 -m http.server 8001
```

Then open http://localhost:8001.
