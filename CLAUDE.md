# Pit Wall — Wallpaper Engine web wallpaper (idle game)

An idle manager of a GT racing team, seen as a live wallpaper: most of the time the screen shows a **race** on a circuit
nobody has seen before — random track, changing weather, day turning into night, pit stops, overtakes, crashes. The player
glances at it now and then; between races the team's base, people, cars, sponsors and paint are looked after. Runs 24/7
inside Wallpaper Engine (CEF/Chromium); also previewable in a normal browser. Sibling projects, same author:
`../Motherbase` (the idle game's architecture: `SIM`, saves, interface), `../Danger Close` (terrain, roads, graphics),
`../Code 3` (cars, the speed profile of a path), `../CarrierWallpaper`, `../Forward Air Base`.

**Original work in the genre**: no real marques, models, circuits, teams, series, drivers or logos, and nothing copied from
an existing game. Cars are our own "GT-class" archetypes; circuits are only ever generated.

## Plan (stages) — keep this list, it is the source of truth
**Stop rule: after each stage show the screenshots and STOP. Move to the next stage only when the user says so.**
Commits and pushes only when asked (the first commit was part of the approved plan). Update the status here when a stage is finished.

1. **The circuit generator** — **done, waiting for the user's word**: tracks by length, elevation and complexity, on
   generated land, with trees and striped kerbs (also already there: gravel and asphalt run-off, the racing line and its
   rubber, the sky, day and night by the clock, clouds' shadows).
2. **Biomes, weather, the day**: a biome is a set of parameters (temperate woods, alpine, desert, mediterranean, coast,
   northern conifers, parkland / town): relief, palettes, plants, sky. Rain, fog, a wet and a drying line, lit nights.
3. **Trackside objects, generated**: pit lane and garages, start grid and gantry, grandstands, towers, marshal posts,
   barriers / tyres / fences, bridges, boards, floodlight masts, the paddock. Parametric, varied by the seed; a showroom page.
4. **Cars**: several body archetypes of our own (front-, mid-, rear-engined…) with variations; a livery shader (schemes,
   colours, numbers, sponsors' decals); showroom.
5. **Driving and cameras**: the racing line and speed profile, a field of 20–30 cars, fights, overtakes, mistakes, pit stops
   animated, headlights, spray, smoke. **Crashes and a small damage model**: spins, gravel, contacts, barriers; bumpers, the
   rear wing and wheels come off (nodes of the model), debris lies on the track until it is cleared; damage costs pace and
   needs a repair in the pits or ends the race. **A safety car** with lights: out after a serious crash, the field bunches
   up behind it, no overtaking, a restart. Cameras (a property): the director (finds the action by itself) / the whole
   track / the player's car.
6. **The race in `SIM`**: deterministic, by sectors: pace from track, car and driver; tyres, fuel, driver changes, strategy,
   weather, incidents and damage, yellow flags and the safety car (gaps shrink, stops are cheap), retirements. The screen only
   shows it; time away runs the same model. Saves and migrations.
7. **HUD**: positions, mini-map, gaps, the car's tyres and fuel, the pit wall's radio, results, "while you were away".
8. **Choosing a race**: at the base a button (or a click on a building) offers N random events (track, length, forecast,
   prize, rivals); the one picked starts, and the base is back when it is over. Licences, prizes, reputation, sponsors.
9. **People**: drivers, pit crew, engineers, managers: hiring, training, fatigue, wages.
10. **The base**: a scene of its own, **where the game starts**: the team's headquarters on generated land, buildings with
    levels (workshop, simulator, wind tunnel, tyre store, offices, transport, motorhome).
11. **Cars and paint**: buying and developing cars, the livery editor, where sponsors go.
12. **Rivals and moments**: teams with names, colours and characters, a championship; moments worth seeing are found and shown.
13. **Release**: properties, autopilot manager, sound, README, preview.gif, soak test, performance in Wallpaper Engine.

### Decided with the user (2026-12-04)
- **The loop**: base → a choice of N events → the race → results → base. Back to the base only when the race is over.
- **Progress widens the choice, it does not make the game harder**: at first only short races come up; a better licence adds
  1 h / 3 h / 6 h / 12 h / 24 h — and a 10-minute sprint can still come up at the very end.
- **Long races run in real time** (24 h are 24 h); while the wallpaper is off they are worked out.
- **WebGPU + TSL** as Motherbase, the newest three.js, no build step, effects are welcome.
- Circuits are of real size (2–10 km). Never flat unless the dial says so.

## Stack & layout
- Plain JS, `'use strict'` classic scripts sharing **global** scope (no modules: they may not load over `file://` in WE; top-level
  names unique across files), no build step. three.js **r187** (0.187.0) vendored as `js/three.min.js`: `three/webgpu`,
  `THREE.TSL` and the add-ons in `tools/three-entry.js`, rebuilt by `tools/build_three.ps1`; never edit it.
- `WebGPURenderer`, node materials only; WebGL 2 is the fallback (`?gl=webgl2`, what the tests run on).
- **Colour management is on** (unlike Motherbase): colours in sRGB hex, lit in linear light, ACES at the end of `PIPE`.
- 1 unit = 1 m, y up. Load order: `noise → trackgen → mapgen → core → terrain → trackmesh → main`.

| File | Contents |
|---|---|
| `js/noise.js` | maths, `mulberry32`, `hash2`, `vnoise` (0..1), `gnoise` (−1..1), `smoothLoop` — **pure** |
| `js/trackgen.js` | `TRACKGEN`: the plan of a circuit — **pure** |
| `js/mapgen.js` | `MAP`: the land, the track's heights, woods; `groundH` — **pure** |
| `js/core.js` | `CFG`, URL parameters, the sun, `SKY_KEYS`, generated textures `TEX`, shared uniforms `U`, `aaLine` / `aaEdge` |
| `js/terrain.js` | `TERRAIN`: ground chunks and their shader, the horizon, the woods and their grains of detail; `PALETTE` |
| `js/trackmesh.js` | `TRACKMESH`: asphalt (rubber, lines, grid) and kerbs |
| `js/main.js` | scene, sky / haze / clouds' shadows (`skyNodes`), cameras, time of day, the loop |
| `tracks.html`, `js/sheet.js` | many circuits at once, flat, with their height profiles and numbers |

### How a circuit is made
- **Pure**: no THREE, DOM, Date or `Math.random` in the three pure files (a test throws on it): a seed is the same track
  everywhere, and a race can be worked out without a screen.
- `TRACKGEN.build({ seed, len, elev, cx })`. `plan` tries sub-seeds and keeps the best of the first `TG.good` that work
  (`score`: corners a km, share of slow ones, one long straight, one hard corner). One try (`attempt`): the outline of a
  cluster of honeycomb cells (never crosses itself) → simplified → some corners opened into long sweeps (`sweep`) → chicanes,
  folds, esses, kinks put into the edges (`planPoly`) → a radius for each corner (`roundPoly`) → scaled to the length → eased.
- `start` puts sample 0 on the line; `dress` adds widths, the racing line (`racingLine`), speeds (`speedProfile`, `CAR`), kerbs,
  run-off. The result `T`: arrays a sample (`TRACK_DS` 2 m) `x z tx tz k w line v brk y bank runL/R trapL/R tarL/R`, and
  `corners`, `kerbs`, `straight`, `pit` (the pit lane's room, for stage 3), `L`, `lap`.
- Sides: `o` is metres to the **right** of the centre line; positive curvature turns right; x right, z down on a map.
- `MAP.build(T, p)`: hills scaled to what the lap should climb (`seat`), the track's heights eased and held to a grade
  (`profile`), the land bent towards them softly from far, then a level bed (`BED` under the asphalt). **What lies beside the track is
  a union or a weighted mean over all samples near a place, never "the nearest sample's"**: that one tore at the inside of corners.
- The ground shader reads distances from a texture (`TERRAIN.field`: m from the road's edge, the gravel, the asphalt run-off): edges stay sharp.

## Running & testing
- Browser preview: `python -m http.server 8771` here → `/` and `/tracks.html` (`?set=seeds&from=1&n=16`). URL parameters:
  `?seed= ?len= ?elev= ?cx=` (what is left out is rolled from the seed), `?hour=`, `?cam=over|fly|at` (`?s=` metres along the lap, `?d=`
  distance), `?az= ?el= ?zoom=`, `?gl=webgl2`, `?exp=`.
- Tests: `powershell -ExecutionPolicy Bypass -File tools/test.ps1 [file / -g pattern]` (Playwright in Docker, SwiftShader; no local Node).
- Review sheets: `tools/test.ps1 -c tools/preview.config.js [-g "over|close|hour|sheet"]` → `review/*.jpg`; any one view:
  `$env:SHOT = '?seed=3&cam=fly&s=400'` with `-g quick`.

## Rules / conventions
- **After changing any JS/CSS file, bump the cache-buster** `?v=N` on all `<script>`/`<link>` tags in `index.html` and `tracks.html`
  (WE's CEF caches aggressively). Current: `v=1`.
- Personal git identity in this repo (`wladbelsky`, set locally). No remote yet.
- Match the sibling projects' style: dense one-liners, short comments, `const` scratch vectors at module level.
- **Generation uses its own `mulberry32`, never `Math.random`.** A new thing drawn from a stream goes into a stream of its own.
- **Measured** (2026-12-04, Intel UHD 770, WebGPU, 1920×1080): the whole track ~41 ms a frame, along the track 28 (open) to 45 ms (woods).
  There is no quality setting yet (stage 13). In a hidden Browser pane nothing animates: step and render by hand, then `queue.onSubmittedWorkDone()`.
- No geometry per spawn: pools. Shaders are warmed up under the splash. Shadow maps are redrawn only when the view moved (`SHADOW_T`).
- Later, as in Motherbase: a new field in the saved state = a new version and a migration; a cost or a duration is never a bare
  number where it is used; no scrolling and no keyboard in Wallpaper Engine.
