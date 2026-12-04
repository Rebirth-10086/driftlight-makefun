# DRIFTLIGHT

An original 2D space exploration game for the make.fun "best space exploration
game" bounty. One ship, one uncharted sector, three relics sleeping in the
dark — chart them, bank 300 DATA, and come home before the tank runs dry.

## Play

Open `game/index.html` in a desktop browser (any static server will do; the
game loads nothing from the network). Or serve it the way the kit does:

```
node main.ts            # hands the game in to ./out via MAKEFUN_OUTPUT_DIR
```

- **WASD / arrows** — thrust. The ship drifts on inertia; every burn costs fuel.
- **SPACE / click** — fire a scan pulse. Planets it washes over reveal their
  traits, hazards and survey yield.
- **F** — context action: survey a scanned planet in range, dock at Halcyon
  Starbase, hold to scoop fuel inside a gas giant's ring, or call a rescue tow
  when drifting dry.
- **R** — a fresh sector (new seed).

Survey planets to earn **DATA**. Spend it at Halcyon Starbase on fuel and hull
patches, or bank it toward the 300 DATA goal. Gas giants give free fuel to
pilots willing to skim their gravity wells. Asteroid belts and planetary
hazards tax the hull. Three buried artifacts — the Lens of Vey, the Ion Sails
and the Aegis Lattice — permanently change how the ship flies, scans and
survives. Every find is written, dated by the ship's day counter, into the
discovery log.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the make.fun dossier library, vendored unchanged.
- `game/index.html` — the page: canvas, HUD, scan panel, discovery log.
- `game/css/driftlight.css` — the screen styling.
- `game/js/galaxy.js` — seeded sector generation (systems, planets, belt, nebula).
- `game/js/ship.js` — flight physics, fuel burn, engine particles.
- `game/js/scanner.js` — the scan pulse and its reveals.
- `game/js/discoveries.js` — survey outcomes and the catalog of finds.
- `game/js/render.js` — all canvas drawing.
- `game/js/hud.js` — gauges, scan panel, log, toasts, starbase exchange.
- `game/js/audio.js` — WebAudio-synthesised engine, scan and discovery sounds.
- `game/js/main.js` — boot, the game loop, interactions, and the staged
  screenshot scenes (`?scene=cover|orbit|discovery|base&seed=7`).
- `screenshots/` — four shots of the game itself; the first by name is the cover.
- `shots.mjs` — retakes the screenshots with headless Chrome.

Everything is original: names, art, sounds and code were written for this
entry. No assets, no libraries in the game, no network.

MIT licensed — see `LICENSE`.
