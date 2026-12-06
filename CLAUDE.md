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

1. **The circuit generator** — done: tracks by length, elevation and complexity, on generated land, with trees and striped
   kerbs, run-off, the racing line and its rubber, the sky, day and night by the clock.
2. **Biomes, weather, the day** — done: ten biomes (two of them seaside street circuits, asked for by the user), villages / lanes / fields / lakes / the sea,
   six kinds of weather, a track that gets wet and dries, floodlights and lit houses at night (the masts of stage 3 are here already).
3. **Trackside objects, generated** — done: pit lane and garages, the pit wall, start gantry, race control, grandstands with their crowd, marshals' posts,
   barriers / tyres / fences, bridges, arches, boards, screens, the paddock, car parks and tents. Parametric, varied by the seed; a showroom page (`models.html`).
4. **Cars** — done: seven bodies of our own (front-, mid-, rear-engined, muscle, arrow, box, and a sharp-nosed chisel the user asked for: wings level with the hood, never bulging), generated liveries (palettes, ten schemes, numbers, sponsors),
   a field of 26 on the grid, each car in parts that can come off; the showroom.
5. **Driving and cameras** — done: `RACE` drives the field (line, tow, attacks, yielding, mistakes, spins, gravel, barriers, contacts), parts come off and lie about, damage costs pace,
   is repaired in the pits or ends the race; pit stops with their crews; a full-course yellow, the safety car; headlights light the road (asked for by the user), smoke, dust, spray; start lights;
   cameras: the director, the whole track with the cars as dots, behind the player's car.
6. **The race in `SIM`** — done: tyres (S M H W, wear by km), fuel, drivers' stints and changes, a pit plan (fuel / tyres / weather / repairs / the rule / cheap under yellow), weather owned by the race, time away worked out coarsely (`SIM.ahead`), saves (`SAVE`, `GAME`). The plan was: deterministic, by sectors: pace from track, car and driver; tyres, fuel, driver changes, strategy,
   weather, incidents and damage, yellow flags and the safety car (gaps shrink, stops are cheap), retirements. The screen only
   shows it; time away runs the same model. Saves and migrations.
7. **HUD** — done: the clock, lap, flag and weather on top; the order (top ten and the player's cars with their neighbours), gaps in seconds; the mini-map; the player's two cars (position, intervals, tyres and fuel in laps, driver, laps, stops, the pit call); the radio (race control, the pit wall); the result; "while you were away".
8. **Choosing a race** — done: when a race ends the paddock (until the base of stage 10) shows what it brought and offers three events (track, length, forecast, field, purse, entry fee — one free club race always); the one picked is raced on its own track; nobody picks → the team manager does. Licences D C B A PRO ELITE widen the lengths (the sprints stay), reputation and a fee buy them; sponsors sign for a few races with a goal and a bonus. Time away runs event after event.
   Planned so: at the base a button (or a click on a building) offers N random events; the one picked starts, and the base is back when it is over.
9. **People** — done: drivers (pace, consistency, rain, night, stamina, fatigue), the pit crew (speed, care), engineers (setup, tyres, strategy), the manager (deals, scouting, logistics); who drives which car, resting; hiring from a market that gets better with reputation, training, letting go (twice to be sure), wages a day paid race by race. All of it counts in the race (`SIM.pace`, `risk`, `use`, `plan`); darkness comes from the real sun.
10. **The base** — done: the game starts at the team's base — its own short test track (the same generator, `p.base`: no stands, no rivals' paddock), the two cars testing on it, seven buildings on level plots beside the pits (workshop, offices, simulator, tyre store, wind tunnel, transport, motorhome), levels 0–3 built in real hours with scaffolding and a crane, a label over each; the grounds, redone twice at the user's word (bare boxes; then ways that sank into the land and a car park nobody could drive into): **one level site** laid out like a works (`SITE`) — the way in from the paddock, a gate, an avenue, a street across with the buildings in two rows facing it, a car park off the avenue, lawn, trees, lamps, a fence; each building a shape of its own, its roof worked (it is seen from above). The strip on top, three panels: the next race (the paddock of stage 8), the team, the base. A race ends → its result 30 s → the paddock over that track: the next event straight away; the base only when the player asks (the user).
11. **Cars and paint** — done: seven models (the seven bodies) with a character each — pace, tyres, economy, strength — and a price; a car for each seat, traded in for another; upgrades (engine, aero, chassis) bounded by the workshop and the wind tunnel; the team's own paint (ten schemes, three colours, another cut, gloss or matt) seen at once on the cars testing at the base; the sponsors signed are the names on the car, the one on the doors and the hood pays 15 % more. The three stickers the user's check found are put right (no side name on `fastback`, no board at the back of `arrow`, `chisel`'s between its lamps).
12. **Rivals and moments** — done: eighteen teams that stay (name, paint, model, strength, a character that shows in how they race), an event's field drawn from them by its strength; the series' table (25 … 1 for the first ten cars of every race), a season of ten rounds that pays by the table and starts again; the rival, the team next above in the table; moments (the lead changing hands, two cars nose to tail, rain on slicks, the player on to the podium, a finish by a nose) said in the HUD and looked at by the director.
13. **Release** — done but for the optimisation, waiting for the user's word: `project.json` (camera, graphics, the manager's part, the picture, the time, sound), the manager's three modes (`CFG.manager`: all / race / off, `CFG.wait`), sound (off by default, synthesised: `SOUND`), `README.md`, `preview.gif` (`-g "preview gif"`), soak tests (sixty days of a career, a 24-hour race, a race drawn with nothing piling up), `perfReport`, two presets (`CFG.low`: telephones and integrated graphics by themselves). **Left for the end of the plan (the user, 2026-12-06: "enough for now")**: measuring on both PCs and a further pass of optimisation:
    - **Targets**: the user's basic PC (Intel UHD 770) — the *low* preset at 30 fps; the user's PC with an RTX 5080 — the highest preset at a **steady 60**, always. Both get measured.
    - A preset sets the resolution (`PassNode.setResolutionScale`; the frame is spent on pixels, so this matters most), shadows, clouds, bloom, the crowd; a lower resolution by itself when frames run long.
    - Measure with `perfReport(60)` as in the sibling wallpapers; port `PERF`, `perfFlags`, `perfReport` and `GPU` from `../Motherbase/js/main.js` (the same renderer): frames avg / p95 / max,
      hitches, CPU split into steps and drawing, GPU time (`perfFlags({ gputime: true })` + reload), draw calls, triangles. In WE: Settings → General → "CEF devtools port", open it in Chrome, type it in the console.

### Decided with the user (2026-12-04)
- **The loop**: base → a choice of N events → the race → results → base. Back to the base only when the race is over.
- **Progress widens the choice, it does not make the game harder**: at first only short races come up; a better licence adds
  1 h / 3 h / 6 h / 12 h / 24 h — and a 10-minute sprint can still come up at the very end.
- **Long races run in real time** (24 h are 24 h); while the wallpaper is off they are worked out.
- **WebGPU + TSL** as Motherbase, the newest three.js, no build step, effects are welcome.
- Circuits are of real size (2–10 km). Never flat unless the dial says so.
- **A car's number follows its driver's rating**, and is never repeated in a race: the player's two cars begin as 98 and 99, a team at the very top has 1 and 2 (`ENTRY.numbers`).

## Stack & layout
- Plain JS, `'use strict'` classic scripts sharing **global** scope (no modules: they may not load over `file://` in WE; top-level
  names unique across files), no build step. three.js **r187** (0.187.0) vendored as `js/three.min.js`: `three/webgpu`,
  `THREE.TSL` and the add-ons in `tools/three-entry.js`, rebuilt by `tools/build_three.ps1`; never edit it.
- `WebGPURenderer`, node materials only; WebGL 2 is the fallback (`?gl=webgl2`, what the tests run on).
- **Colour management is on** (unlike Motherbase): colours in sRGB hex, lit in linear light, ACES at the end of `PIPE`.
- 1 unit = 1 m, y up. Load order: `noise → biomes → trackgen → mapgen → places → city → venue → brands → bodywork → entry → race → sim → save → people → career → base → garage → rivals → moments → qr → core → sky → plants → terrain → trackmesh → town → boats → kit → pits → stands → fences → hq → livery → cars → beams → lights → fx → crew → action → cams → board → hud → labels → paddock → wipe → transfer → sound → lens → main → properties → settings → hello`.

| File | Contents |
|---|---|
| `js/noise.js` | maths, `mulberry32`, `hash2`, `vnoise` (0..1), `gnoise` (−1..1), `smoothLoop` — **pure** |
| `js/biomes.js` | `BIOMES`: a biome is a row of parameters over `BIOME0`, and nothing else — **pure** |
| `js/trackgen.js` | `TRACKGEN`: the plan of a circuit — **pure** |
| `js/mapgen.js` | `MAP`: the land, the track's heights, woods; `groundH` — **pure** |
| `js/places.js` | adds to `MAP`: the sea, lakes, lanes, villages and their houses, fields — **pure** |
| `js/city.js` | the city biome's plan, adds to `MAP`: the street grid (a formula, also in the ground's shader), blocks, towers, park walks — **pure** |
| `js/venue.js` | adds to `MAP`: where everything built round the circuit stands — pits' land, stands, barriers (the outline of the run-off), bridges, posts, boards, screens, car parks — **pure** |
| `js/brands.js` | `BRANDS`: the companies of this world, all invented (boards now, sponsors later); `SERIES` everybody races in — **pure** |
| `js/bodywork.js` | `BODY`, `CARS_OF`: the cars' bodies as formulas, and the mesher that turns them into triangles — **pure** |
| `js/entry.js` | `ENTRY`: who races — teams, drivers' ratings, the numbers on the cars, the order on the grid — **pure** |
| `js/race.js` | `RACE`: how the cars drive, step by step; flags, pits, damage — **pure** |
| `js/sim.js` | `SIM`: the race as a model — tyres, fuel, drivers, strategy, the race's own sky (`WX`); time away lap by lap (`ahead`); the race as data — **pure** |
| `js/save.js` | `SAVE`: two slots, checksums, snapshots, migrations, a code to move a save (from Motherbase) — **pure** |
| `js/core.js` | `CFG`, URL parameters, the sun, `SKY_KEYS`, generated textures `TEX`, shared uniforms `U`, `aaLine` / `aaEdge` |
| `js/sky.js` | `SKY` (`SKY.at(direction)`: background, air, what water and wet asphalt mirror; haze, mist, clouds' shadows), `WEATHER` and `WX`, the rain |
| `js/plants.js` | `PLANTS` / `PLANT`: every species in three or four grains of detail, their materials |
| `js/terrain.js` | `TERRAIN`: ground chunks and their shader, the horizon, the woods (`gather`: each tree near the camera in the grain its own distance asks for) |
| `js/trackmesh.js` | `TRACKMESH`: asphalt (rubber, lines, grid, water and what it mirrors) and kerbs |
| `js/town.js` | `WATER` (lakes, the sea), `TOWN` (all houses; windows, doors, shops, tiles are in the shader, by `FACE`; balconies and awnings by the track are geometry) |
| `js/boats.js` | `YARD`: the boats built from smooth patches, four grains of detail; `BOATS`: the harbour drawn — the quay, pontoons, boats, the mole |
| `js/kit.js` | `KIT`: the writer of geometry and the one material everything trackside is made with (`KIND`: concrete, glass, boards, screens, seats with their crowd…); `KIT.atlas` the boards |
| `js/pits.js` | `PITS`: the pit lane, garages, pit wall, race control, gantry, paddock, all in the track's own frame (`along`) |
| `js/stands.js` | `STANDS`: grandstands, people |
| `js/fences.js` | `FENCES`: barriers, fences, boards, posts, bridges, screens, visitors' cars and tents |
| `js/livery.js` | `LIVERY`: palettes, schemes, letters; draws a car's paint on one picture (`LIV`) |
| `js/cars.js` | `CARS`: what is bolted to a body, wheels, the material, a field of cars (`field`, `update`, `grid`) |
| `js/beams.js` | `BEAMS`: the headlights' light, drawn from above each frame; `BeamLight`, the one light that carries it and the floodlights |
| `js/lights.js` | `LIGHTS`: floodlight masts, street lamps, the map of their light |
| `js/fx.js` | `FX`: smoke, dust, spray, sparks; lamps' glow; the dots of the whole-track view |
| `js/crew.js` | `CREW`: the people in the pits |
| `js/action.js` | `ACTION`: runs `RACE` and puts it on the screen |
| `js/cams.js` | `CAMS`: the director's cameras, the player's car |
| `js/board.js` | `BOARD`: a plain table of the race (`?board=1`), for looking into the model |
| `js/people.js` | `PEOPLE`: the team's people — `ROLE` (their stats), `STAFF` (wages, training, fatigue, the market), line-ups for a race, the team manager's hiring and training — **pure** |
| `js/career.js` | `CAREER`: the team between races — money, reputation, `LICENCE`, sponsors, the events offered and their forecast, the result of a race not seen (`quick`); the tables `PURSE` `REP` `SPONSOR` `TEAM0` — **pure** |
| `js/base.js` | `BASE`: the buildings (`HQ`: what each level costs, how long it takes, what it gives), the test track's parameters; `SITE` the layout of the grounds, `MAP.plots` the one level site for them and the way in — **pure** |
| `js/garage.js` | `GARAGE`: the team's cars (`MODEL`, `UPGRADE`) and paint (`PAINT`), what a car adds to the kit in a race, the names on it — **pure** |
| `js/rivals.js` | `WORLD`: the other teams, an event's field from them, the series' table (`POINTS`), the season (`SEASON`), characters (`STYLE`) — **pure** |
| `js/moments.js` | `MOMENTS`: what in a race is worth a second look (reads `R`, keeps its notes in `R.mo`) — **pure** |
| `js/hq.js` | `HQV`: the buildings drawn with KIT, at their levels; scaffolding and a crane where one goes up |
| `js/paddock.js` | `PADDOCK`: what is seen and done at the base — the strip, the panels (next race, team, base), the labels over the buildings |
| `js/hud.js` | `HUD`: the television graphic over the picture — DOM, rewritten 4× a second by `morph` (only what differs); `?hud=0` hides it, the tests hide it unless they ask |
| `js/labels.js` | `LABELS`: the drivers' labels over the cars (place, car number, driver, team, a line down to the car) |
| `js/wipe.js` | `WIPE`: the television's wipe between two places — frames shut from the corners over the page that is left (the wordmark and where to; no icon: the user), the next page starts shut and opens them |
| `js/transfer.js` | `SAVEIO`: the save out and in — a file, the clipboard, a QR code (`PW3`, short), a picture of one, a scanned link (`#save=`), Wallpaper Engine's "Save code" / "Save QR image"; the question before an import |
| `js/settings.js` | the settings in a browser: a gear and a drawer of every property (`js/properties.js`), the save, the app; never in Wallpaper Engine |
| `js/hello.js` | `HELLO`: the welcome, once (`pw.hello`): what the game is; in Wallpaper Engine first a question — to play, in between, to watch — answered with what to set in the properties; there, untouched for two minutes, it goes by itself for good |
| `js/properties.js` | `WE_PROPERTIES`: project.json's properties, made by `tools/gen_properties.py` — never edit by hand |
| `js/qr.js`, `js/qrcode.js` | `QR`: a QR code made (qrcode-generator 1.4.4, MIT, vendored as it came) and read back, as in `../Motherbase` — **pure** |
| `js/sound.js` | `SOUND`: engines, wind, rain, the radio's blip — synthesised, built only when the volume is above nothing |
| `js/lens.js` | `LENS`: what lies far behind the subject is out of focus |
| `js/main.js` | scene, cameras, time of day, the loop |
| `models.html`, `js/show.js` | the showroom: every model on its own, built by the same code |
| `tracks.html`, `js/sheet.js` | many circuits at once, flat, with their height profiles and numbers |
| `favicon.svg`, `icons/` | the game's mark (the wipe's two corners, P and W of Titillium Web Black, SIL Open Font License, as outlines — no font is loaded; the user picked it from twelve after two hand-drawn sets looked badly drawn) and the app's icons drawn from it (`tools/preview.spec.js -g icons`) |
| `manifest.webmanifest`, `sw.js` | installed as an app in a browser (`appInit` in js/main.js), never in Wallpaper Engine |

### How a circuit is made
- **Pure**: no THREE, DOM, Date or `Math.random` in the pure files (a test throws on it): a seed is the same track
  everywhere, and a race can be worked out without a screen.
- `TRACKGEN.build({ seed, len, elev, cx, vary })`. `plan` tries sub-seeds and keeps the best of the first `TG.good` that work
  (`score`: corners a km, share of slow ones, one long straight, one hard corner). One try (`attempt`): the outline of a
  cluster of honeycomb cells (never crosses itself) → simplified → some corners opened into long sweeps (`sweep`) → chicanes,
  folds, esses, kinks put into the edges (`planPoly`) → a radius for each corner (`roundPoly`) → scaled to the length → eased.
- **The width is a dial too** (`vary`, asked for by the user; rolled from the seed, one circuit in four keeps one width): `widths` opens the road from the end of a straight through the
  braking zone into a slow corner (up to 19 m) and closes it where corners follow one another (down to 8.4). Even along the garages. `T.spots` / `corner.pass`: where a race can be passed in.
- `start` puts sample 0 on the line; `dress` adds widths, the racing line (`racingLine`), speeds (`speedProfile`, `CAR`), kerbs,
  run-off. The result `T`: arrays a sample (`TRACK_DS` 2 m) `x z tx tz k w line v brk y bank runL/R trapL/R tarL/R`, and
  `corners`, `kerbs`, `straight`, `pit` (the pit lane's room, for stage 3), `L`, `lap`.
- Sides: `o` is metres to the **right** of the centre line; positive curvature turns right; x right, z down on a map.
- `MAP.build(T, p)`: hills scaled to what the lap should climb (`seat`), the track's heights eased and held to a grade
  (`profile`), the land bent towards them softly from far, then a level bed (`BED` under the asphalt). **What lies beside the track is
  a union or a weighted mean over all samples near a place, never "the nearest sample's"**: that one tore at the inside of corners.
- The ground shader reads distances from a texture (`TERRAIN.field`: m from the road's edge, the gravel, the asphalt run-off): edges stay sharp.

### What stands round the circuit
- **The pits** lie inside the loop along the start straight: `T.pit` (`side`, `a0…a1` the lane, `s0…s1` the garages, `n` of them, `D` how deep) and `PIT` (m from the track's edge).
  `TRACKGEN.pitLane(T, s)` is the lane's middle: what cars will follow. `s` is metres from the start line, negative before it (`MAP.si`, `MAP.sAt`).
- **Barriers are one contour**: the line where `MAP.wallRoom` is −1.1, traced (`MAP.trace`), so they never cut a corner's inside. `WALL` kinds a point.
- Whatever is placed takes its ground with `MAP.take` (levels it, raises `room`): woods, villages, the city and lanes then keep away by themselves. Order in `MAP.build`: land → venue → woods → car parks → villages or city.
- **A new object**: geometry through `KIT` in a frame (`KIT.frame`, `KIT.turn`, `PITS.along`), a row in `ITEMS` (`js/show.js`), so it can be looked at alone. Boards go through `KIT.poster(a, b, height, direction it is read from, company)`.
- People: `STANDS.person`. The crowd is drawn on the seats by the shader far away, as instances near the camera.

### The cars
- **A body is a function, negative inside** (`BODY.make`): heights of hood and wings, width of the sides, nose, tail, a cabin, then what is cut out. `BODY.mesh(D, h)` makes triangles of size `h` (dual contouring), so every
  grain of detail is the same shape. **A new body is a row in `CARS_OF`** and nothing else; `tests/cars.spec.js` checks its size, that it has no holes, that the wheels are free and the wings not too thin.
  `hard` makes a body with hard edges, and its wings' line is `fender`.
- Windows, lamps, grilles and panel gaps are distances kept at the corners (`mask`), so the shader draws their edges sharp. Car: +x forward, y up, z to its right, 0 between the axles.
- **Paint**: five views of the car on one 1024² picture in the car's metres (`LIVERY.draw`); all pictures of a field in one texture array, 4 MB a car. Later the player's livery editor draws here too.
  **The number plate** (the user: square, a big number, the series above, partners below, the same on every car) is a picture of its own, 256² a car (`LIVERY.board`, `SERIES` in `js/brands.js`);
  the shader lays it on the doors and the hood (`badge.hood` in a body's row). Digits are our own lines, not a font.
- A car in the field (`CARS.list`): `m` its place, `steer`, `spin`, `lights`, `brake`, `off` (bits: the parts it has lost: shell, front, rear, wing, then wheels). `CARS.update` picks the grain by size on the screen.
- No real marques: shapes, lamps and names are invented; keep them so.

### The career
- Two kinds of page (`GAME.mode`): `base` (the test track, `GAME.test()` two cars, `CFG.cam = 'base'`, the HUD off, `PADDOCK` on) and `race`. Every move between them saves and reloads (`GAME.home`, `GAME.pick`). The race's result stays `HOME_T` s, then the paddock opens over the track (`GAME.paddock`); nobody clicks → the next event, never the base.
- A building's effects: `BASE.kit` (setup, tyre care, repairs), `BASE.train`, `BASE.rest`, `BASE.slots`, `BASE.deals`, `BASE.fee`, `BASE.offers` — read where those things are worked out (PEOPLE, CAREER). One project at a time; `BASE.tick(t, now)` finishes it, also over time away.
- `?race=1`: a new career starts with a race, not at the base (the reload test).
- **Between two places a wipe, not the splash** (the user, 2026-12-05): `GAME.write` → `WIPE.close` shuts two frames from the corners, top left and bottom right (the user: two, not four; dark, a red and a white band at the edge; they meet on the diagonal), the mark, where to (`WIPE.say`), then the reload; `pw.wipe` in sessionStorage tells the next page (the lines in index.html, before anything is drawn: `html.wiping`, no splash), and `WIPE.open` (where main.js would hide the splash) opens them. The very first start keeps the splash. Frames of it: `-g wipe` (the transitions held still, `currentTime`).
- One event a page: a race ends → `GAME.over` settles it (`CAREER.settle`) and opens the paddock → `GAME.pick` saves the event with its track (`race: null`) and the page loads again on it. `PADDOCK_T` seconds untouched → `CAREER.manage` (sponsors, the licence) and `CAREER.pick`.
- Time away (`GAME.catchUp`): the race in progress to its end, then events worked out by ratings (`CAREER.quick`), the last one raced for real after a reload, `S.log` carrying what was missed to "while you were away".
- The forecast is the race's own sky: `CAREER.forecast` rolls what `SIM.setup` will roll (the same seed, the biome's `wx`).
- Money has no sinks yet (people: stage 9, cars: stage 11): 3 days away ≈ licence A, $1.7M. Tune with a Node loop over `CAREER.quick`.
- People: a car gets `dv` (its drivers, the freshest first) and `kit` (crew + its engineer) from `PEOPLE.lineup`; rivals get theirs rolled from their rating in `SIM.setup`. Both are kept in the race's save. `R.darkT`: how dark every 10 minutes, from the sun at the start (`ACTION.dark`).
- `SIM.ahead` runs ~3 % slower than the speed alone says: the screen has traffic it has not (tests: "lap by lap goes as fast").
- Three days away now: licence A, ~4 drivers, ~$0.8M, wages ~$160k a day (Node loop over `CAREER.manage` / `pick` / `quick`).
- **One language: English** (the user: no other languages).
- Free mode (`?seed ?t ?fresh`, not `?career=1`): one track, the race again and again, nothing saved — the tests and the review sheets. `?noreload`: a pick saves but does not reload.

### What the review of 2026-12-05 (the second) put right (keep it so)
- A save code from outside is cleaned of `< > " ' \`` in every string (`SAVE.clean`) and the import question writes everything as text: a link with a save could otherwise run script on the hosted page.
- An entered event keeps its field (`ev.field`: team, model, strength; `WORLD.keep` in `CAREER.enter`) and a car keeps its team (`tid` in `KEEP`): a race loaded again after the season's end is the race that was run.
- The graphics card is probed as the renderer asks for it (`powerPreference: 'high-performance'`, the context let go): a PC with a card and Intel graphics in its processor is not given the low preset.
- Level on points the stronger team first, the player's by its drivers (`PEOPLE.strength`); `WORLD.prize` is the one season-prize formula. What the series gives after the race (the rival's +2, the season's prize and reputation) is folded into the race's own sums (`CAREER.fold`).
- A race that ended in a short absence (under `AWAY_MIN`) still shows its result. `SIM.ahead`: a lap crossed in the pit lane counts (a leader who stopped there never took the flag), and past the end a stop for fuel puts in two laps' worth (it put in none and came again every lap).
- The "Save QR image" property is marked read only when a save was found in the picture.

### What the review of 2026-12-06 put right (keep it so)
- The order at the flag goes **by laps, then by the time at the line** (`RACE.order`); the race is over when everybody running has taken the flag, and whoever has not in a lap and a third is classified where he is (`RACE.flagged`) — a car on the road is never a retirement.
- What came off a car is looked for where it lies (`bits`: `p` must agree with `s`). `c.wait` runs down (it was hidden behind a comment).
- `SIM.ahead` takes over the pit lane and the safety car as the screen left them (`lost`, `SIM.home`). `rating` is in `KEEP`. Tiredness is bounded; the manager seats two or three drivers a car for long races, and only those who drove are tired by it.
- A free race is open to a team in debt; nobody is let go on credit. Time away at the base goes through `GAME.atBase`; an error in catching up or resuming is caught, not met again every frame.
- Shadows: in the director's and the car's views the near cascade every frame (cars move), all three after a cut; from above a still view once in `SHADOW_T` s.

### What the review of 2026-12-06 (the second) put right (keep it so)
- A kerb's room for the line (`T.kroom`, masked to the apex and the way out) is not the kerb: what a car stands on and when it is off is `T.kerbW`, the whole of every kerb.
- The result's rows keep the driver as a plain surname (`r.dn`; they are saved, and an imported save loses < >); `HUD.drv` draws it, classes `.dvr` / `.dv3` — `.dn` is the order's arrow "down" (`.x.dn`), which the surname's style had made 88 px wide and hidden on a telephone. The paddock's LAST RACE shows it too.
- The last garage of the row has its own pillar on the right and both ends a wall behind the pillar (a gap had opened there when the walls inside began behind the pillars).
- The HUD's start lights read `R.lights` (the gantry's); a slip turns the body, not `v.a`.
- Tests: a car hurt mid-race comes in for repairs (`tests/race.spec.js`), not left to a race's luck; the broadcast's kinds are heli, post and pit only; the HUD test asserts the green it waits for.
- Not changed, and why: the shadows' normal offset (1.5 texels) shortens a shadow at its far end where cascades are coarse (far from the camera, or the whole-track view), never lifts it off its caster; less would bring acne back at a low sun.

### Cars and paint
- A car's character goes into the kit (`GARAGE.kit`): `pace` (in `SIM.pace`, half as much as a driver's rating), `tyres`, `burn` (`SIM.burn`), `soak` (damage taken). Rivals' cars: `pace` from their rating, narrow (0.44 … 0.6).
- The team's entries get `type`, `livery` (`GARAGE.livery`), `rim`, `dark` in `ACTION.begin`; `CARS.repaint` paints them again at the base (`LIVERY.remake`: the same texture, new pixels — only for a small field). A new model needs the meshes built again: at the base the page is loaded again.
- **A shadow under every car** (`CARS.shade`, in the fog as the cars are, the user: they looked flat, at night above all): a dark quad in the car's own frame on the road (`v.m`), 0.8 m longer and 0.7 m wider than the body each way, full under it and fading from its edge (one only under the body showed nothing), 85 % by day (with the sun's), 95 % at night (the only one).
- **The sun's shadows touch what casts them** (the user's telephone, a low sun: a car's shadow stood metres off it, stripes lay across the road): every CSM cascade takes the sun's shadow camera, 9000 m deep, and multiplies the bias by its number — -0.0004 was 3.6 / 7.2 / 10.8 m along the light, so at 10° a shadow began 20 m and more past its caster and its near part was gone (the far parts of trees' and rails' shadows were the stripes). Now `SHADOW_BIAS` is ~2 cm and `SHADOW_NB` 1.5 of a cascade's texels along the surface's normal, set every frame in `placeCamera` (`normalBias` is read by reference): no acne at any height of the sun. A car facing a low sun has its back dark: no light reaches it.
- **The lamps' glow** (`ACTION.lamps`): two at the front, two at the back, at the body's own lamps (`ACTION.lampAt`: the surface inside its `head` / `rear` boxes, found once a body), in the body's matrix (`v.b`), a step towards the camera; the user saw one glow in the middle of the nose.
- `badge` (js/bodywork.js) says where a body takes names; a place off the body (`[0, -2, …]`, `tail: -2`) means none there.
- **A line comment in the middle of a long line hides the rest of the line** (it cost five bugs, and two in the tests: an `expect` and a `wp.sim`): put the note on a line of its own. `tests/repo.spec.js` looks for it in `js/` and `tests/`.

### The base's grounds
- Everything stands on one rectangle made level (`MAP.site`, `take`): draw on it at a fixed height in the site's frame (`HQV.site`, `HQV.slab`) and nothing can sink. Only the way in (`HQV.wayIn`) leaves it: the land is levelled under it bit by bit and it has skirts.
- Never drape a road over land that was not levelled for it (the user saw the first ways dive under the grass), and a place cars use needs a way in that can be seen.
- A frame is never a mirror: on the far side of the track u is turned too (`MAP.plots`), or every face would look inwards.
- `?dist=` the base camera's distance.
- **Two faces in one plane flicker** (the user saw the offices' wall: the stairs' core stood flush with the glass): stand one part out of the other by a few cm, and on the ground 2 cm, not 2 mm — the base is seen from 250 m. The same was put right on the offices' fins, the trucks' wheels and their yard's lines, the coach's door and awning posts, the hospitality unit's terrace, and in the pit garages (the user: their walls inside flickered — each side wall lay in the plane of the pillar between two garages for its first 0.6 m, the ceiling in the plane of the fascia's underside: they begin behind them now).
- **The forecast on an event's card is small cards** (the user: the bar of colours told nothing): an icon of the sky drawn here (`PADDOCK.icon`, no emoji, no font) and when it comes (`PADDOCK.sky`); the same sky twice in a row is one card; over six changes (a long race: up to ~30 in 24 h) the race in six equal parts, each with its main sky, rain when it has 15 % of the part. The line under them says only dry or wet: tyres and strategy hang on rain alone.
- A trained person waits `STAFF.train.cool` races before the next training: the button says TRAIN AGAIN / AFTER n RACES (it said AGAIN IN n: the user could not tell what).

### The HUD
- **Four cameras in a race** (the user, 2026-12-05; `CFG.cam`, the property "Camera in a race"): `tv` the broadcast (posts, the helicopter, the grid, the pits); `heli` the helicopter alone, longer shots, from car to car; `car` behind your car — a camera of its own, not one of the broadcast's (the user took it out of it again); `over` the whole track from afar through a long lens (14°: nearly isometric), the player's cars always labelled. `CFG.follow` ('all' | 'mine', "The cameras follow", shown for tv and heli): the broadcast and the helicopter look at the player's cars only while one of them runs (`CAMS.only`).
- **Drivers' labels** (`LABELS`, js/labels.js; the property "Drivers' labels", `?labels=0`): place, the car's number (`#7`) on the car's colour (the ink dark or white by its lightness; the user), the driver (rivals have names now: `WORLD.cars` from a stream of the team's own, `HUD.anon` in a free race), the team (in a free race the car's model); a line down to the car. The car the camera follows first, then the nearest that are 30 px or more, four at most (three on a telephone). **The box stands, the line follows the car** (the user): put over its car when it comes into the picture or the camera cuts, slid to a new place only when the line grows longer than a fifth of the screen or the car rises above it; boxes never on one another, never under the HUD's panels (the order, the map, the radio, the player's cars, the result: `LABELS.walls`, read four times a second; the user saw one under the timing table) — put beside the panel, or above or below it, the nearest; a car itself under a panel has none, **nor one hidden behind the land, a tree's crown or a building** (`LABELS.hidden`: along the way from the camera on a grid of 24 m made when first wanted from what stands within 400 m of the track, `occluders` — a crown an ellipsoid of its species' shape, a building a box; each car five times a second; the user saw cars behind trees and houses labelled; the overview keeps the player's always); with the HUD only. Placed at the end of `placeCamera`.
- **The team waits for the player by default** (`CFG.manager` 'off', the user 2026-12-05): the paddock stays open after a race until an event is picked; 'race' / 'all' hand it to the team manager.
- **A moment's banner is not shown on a telephone** (the user: it covered the picture; the radio says it anyway).
- **The radio's messages go**: one stands `RADIO_SHOW` 12 s, fades out over `RADIO_FADE` 18 s and is gone (the user: the faded ones stayed for good).
- **"While you were away" from ten minutes** (`AWAY_MIN`, the popup and the paddock's line): back sooner, nothing is said.
- It is laid out for a wide screen; `HUD.fit` draws all of it smaller on a narrow or low desktop window (`zoom`) and, where the top bar has no room in the middle, stands it over the order (`.narrow`: under 1360 px, the order being 322 px wide and the top bar up to ~660 with the weather; the banner and the start lights then stand right of the order, at 350 px).
- **A telephone has a layout of its own, at full size** (`HUD.layout`: narrower than 700 px or lower than 480 → `body.phone`, sideways also `.flat`; style.css's last part): the user's first look found the wide layout piled up, the second found it drawn as small as a desktop's ("desktop site" changed nothing). Upright: the top bar across, the order (six cars and the player's) on the left, the map top right, the radio (three lines) and the two cars at the bottom; sideways: the map goes under a browser's bars (lower than 400). The base's strip runs to rows (a grid), the panel starts under it (`--top`, `PADDOCK.below`) and scrolls; the paint at the base is the lower half, the picture moves up (main.js). Inside the safe area (`viewport-fit=cover`). "Desktop site" (980 px wide) gets the desktop layout. `tests/hud.spec.js` checks both at six sizes.
- On a screen held upright the cameras keep their width (`CAMS.wide`: a wider lens, at most 72°; the base: wider, further, higher).
- A car's team: `c.tid` (0 the player's, > 0 a team of `t.world`, < 0 a free race: none) → `HUD.team`, its three letters in the order.
- Gaps are times: `HUD.stamp` notes when the leader passed every 20 m, the others are timed against that; a car not timed yet (after time away) is timed from the car ahead. Nothing of it is saved.
- The radio reads `R.ev` (each event once, `HUD.seen`) and watches the player's cars (`HUD.watch`: a pit call, a stop done, a best lap, a part lost); after a jump in time it says nothing of what it missed.
- A car that has taken the flag has a chequered flag in the order where PIT stands (the user).
- **The start lights in the HUD** (the user; `HUD.lamps`, `.lights`, every frame, not at the HUD's four times a second: they go out as the cars move off): five pairs under the top bar (on a telephone in the middle of the screen, between the order and the two cars), lit one a second as the gantry's (`R.lights`), all out at the start and a second dark after it, then gone; a rolling start shows them green for 2.5 s at the green. Labels keep off them (`LABELS.walls`).
- **The driver in the order** (the user): the surname beside the team's letters (`HUD.sur`, `drv`), its three letters on a telephone; in the result too.
- `ACTION.restart` hands a finished race to `HUD.finish` (the result, 45 s); `GAME.catchUp` to `HUD.missed` ("while you were away", from a minute away).
- Text is English, the font Bahnschrift (Windows) with fallbacks; clicks by `data-act`, the HUD itself lets the pointer through.

### The race
- `RACE.step(R)` every `RACE.dt` (0.04 s), all random numbers from `R.r`: the same seed is the same race, so stage 6 can work races out without a screen (18 minutes take 2 s). The screen shows the moment between two steps.
- A car lives in the track's coordinates: `p` m driven, `o` m right of the middle, `u` how fast it crosses the road; `D` off the racing line or `to`, a place on the road, is where it wants to be. `mode`: grid race pit free back out gone — each a method. A sliding car (`free`) is a body in the world, until it stands.
- **Nothing moves a car but forces** (the user saw a car jump sideways off a kerb): across the road only `steer` does, with limited acceleration; a car that loses its grip (`loose`) goes on as it went; contacts push speeds, not places.
  To check: differentiate the cars' places twice, anything over 45 m/s² without a blow is a kink. `RACE.trip(R, c, 'spin')` makes a driver err at the next corner.
- Others see a car by its `s` and `o`: who is beside leaves room (`lo`, `hi`), who is ahead limits the speed (`vmax`). A new behaviour goes into `plan`.
- **Kerbs are run over** (the user: through a chicane they took each corner): the line is made twice — once to lay the kerbs where it comes to the edge, again with room over them (`TRACKGEN.kerbRoom`, `T.kroom`: 0.85 of a kerb, eased over 8 m; the inner wheels on it); the cars may go as far (`lo`/`hi` in `race`); off the track only past the kerb itself (`T.kerbW`, the whole of every kerb: `surf`, `ground`), and a wheel on a kerb stands on it (`ACTION.high`) — the review of 2026-12-06 (the second): with the room masked, a car pushed onto a kerb mid-bend was "on the grass". Only where a driver would put the wheels there (`kerbRoom`'s mask): round a corner's apex on the inside and on the way out on the outside — along the whole of a long bend the line rode the kerb, as on a rail (the user). A body turns a few degrees into a corner (`v.slip` in `ACTION.pose`, by the yaw rate, at the most 4°: the look only — the body's matrix and what sits on it, lamps and dust; `v.a` stays the heading of travel, which the car's camera follows, or the slip would turn with it). **The line's bending is its own curvature** (`racingLine`: how the unit tangent turns a step, each step its own length; the user, a second time: in a chicane the cars kept to the middle and turned sharply twice): second differences of points laid along the middle also counted how the points crowd on the inside of a corner, so the line kept off the inside of every tight one — at a chicane's apexes 1.4 m of 6. Now it reaches 88 % of the room at the apex of a corner under 25 m (38 % before), the laps are ~4 % shorter; a track is built in ~210 ms (126 before). Checked before that (2026-12-06): the cars follow it (1 % of passages swing less, nearly all attacking or beside); in a right–gentle left–right the line keeps left through the left, as drivers do. **Two kinds of chicane** (`planPoly`, the user, 2026-12-06; every track with one changed shape): a quick one, a step of 7–13 m over 14–26 m — about the road's width, the line goes nearly straight through it; and a tight one as at the old fast circuits, 17–23 m in 7–11 m with corners of 11–13 m — braked for from ~230 km/h to ~93 (80–102), cut from apex to apex over both kerbs but no way through (it was one kind, 13–21 m over 15–30 m: neither cut nor braked for; then 13–19 m in 9–14 m, ~100 km/h once the line could cut it). Which, from a fraction of a draw already made, so nothing else moved. Lakes keep 24 m from the run-off, not only from the road (`MAP.offRun`, the least over every sample, never the nearest one's).
- **A line cut from apex to apex has to be driven as it is** (the user, 2026-12-06, the day the new line went out: corners sharper, the cars jerky, now and then one on the grass cutting a tight corner). Measured in Node against the version before (`fa24499`): jolts over 45 m/s² (places differentiated twice) 80 → 6554 in six races, a wheel 2 m past the kerb 372 → 1254 steps, 0.71 m off the line against 0.52. What it was, and what holds now (jolts 673, 2 m past the kerb 319, 0.41 m off the line):
  - **The line** kept the road's own bend between the solver's nodes 6 m apart (the offset was interpolated along the middle, and a tight chicane has a radius of 13 m) and took the shape of its limit at an apex, a notch where a kerb's room begins: a last pass at every sample (`TG.line` `[1, 80]`), limits without steps (`soft` in `racingLine`: the least within 8 m, evened out), the offset smoothed by 1, not 2 (smoothing an offset puts the road's bend back).
  - **The speeds** saw none of it: the line's bend was taken over 6 m each way and smoothed over 5 more, so a chicane was "taken" at 96 km/h on a radius of 17 m, 41 m/s² across. Now from a sample to the next, smoothed by 1 (`speedProfile`): 20–28 m/s² at the worst; the 4 % of a lap the new line won are real now (they were not).
  - **The cars** (`RACE.race`, `steer`): how fast one may cross the road was 0.3 of its speed, and the line through a tight chicane crosses at up to 40° (slope 0.84; every track has more than 0.3 somewhere): as fast as what it follows, up to 0.8. Along the road only what of the speed is not spent across it (`al`), by the road's bend between its samples (the nearest one's was a jump of 8 % in speed every 2 m at the inside of a tight corner); the step across by the mean of the speed before and after (by the new one a car fell a metre behind the line in a chicane); two or three shorter steps where the frame turns fast under the car.
  - **Beside the line too** a car moves across the road as the line does (`tie`): it did only alone and exactly on it, and with a rival beside it in a chicane it went on as it went, over the next apex on to the grass. Tied by how much room its place has (all, none at the edge or a rival, 0.6 m between: `KNEE`), changing no faster than 20 m/s² across. **Not a car with a place of its own** (`c.to`): tied as well, those ran into one another — half as many spins again, the green flag 54 % of the time against 73 %.
  - To measure again: run races in Node as `tests/race.spec.js` does and count, for cars racing with no mistake of their own, the steps with a wheel past `T.kerbW`, the places' second differences over 45 m/s², the mean distance from the line; and `R.ev` (spins, hits, safety cars) — a change that looks smoother may crash more.
- Mistakes are rolled on the way into a corner (`dare`), so the director (`CAMS.worth`) knows of a spin before it happens. `RACE.K` makes a race livelier or calmer.
- **After the flag every car parks** (the user, 2026-12-05: the paddock may wait for the player a long while): `SIM.plan` gives a finished car a `park` call — the slow lap after the flag, then the pit lane; **a parked car is a state of its own, `c.pit` 3** (not an endless stop: no jacks, no crew, no pit shot, no PIT in the order, its lamps out; `?board=1` says PARKED). Its place (`RACE.park`) is given as it comes into the pit lane (`call.slot`, the order they came): before the garages from the far end, then in the lane itself one behind another — nobody passes a car that stands (two of a team do not fit before their own garage: the garages are 6 m apart, and a team mate behind stood in the next team's car — the review of 2026-12-05). One held in a queue past the places there are parks where it is. `SIM.settle` puts them in the same places after time away.
- **The start** (the user, 2026-12-05: the cars went every way at once): off the grid each car keeps its own lane for 60 m (`c.launch`, in `KEEP`), then comes over to the line by where the first braking begins (`T.race.brk0`), by distance, not by time. Before, the pull to the line ran out in a second at walking pace: up to 8 m aside at 23°; now 3–8° (`tests/race.spec.js`). The lanes end at most 30 m into the first braking (`RACE.lanesEnd`): with a first corner 250 m from the line they ran on to its apex, where the line is at the kerb.
- **A rolling start** (the user, 2026-12-05; the property "The start", `CFG.start` 'random' | 'standing' | 'rolling', `?start=`; 'random' is the default: each event rolls its own, `CAREER.start(ev)` — more often rolling the longer the race — and the event's card says which): `RACE.roll` puts the field two by two (`ROW` m between rows, ±2.6 m) behind the safety car some 650 m before the line, already at `FORM` m/s; the flag stays 'grid' (the HUD says FORMATION, nothing is planned or passed); each car keeps its row behind the pole (`c.launch[0]` its column), the pole runs under 0.8 of a corner's speed so the outside column can keep up (an accordion of a row at most in the corners); the safety car goes into the pits at their entry (it comes in whenever it is out and the flag is not 'sc'); the green when the leader reaches `RACE.green` and the safety car is in (`R.go` = that moment, the clock from there), then the standing start's lanes. The kind of start is the event's, fixed when it is picked (`ev.start` in `GAME.pick`: when the race's page loads, the properties may not be read yet); the base's test session always stands. `R.rolling` is saved (and a load keeps the formation: its `R.go` is only a guess); time away over a formation sends the safety car home (`SIM.home`). A safety car in its box when no 'sc' flag wants it is never out (`S.out` cleared). A wreck in the formation raises no flag: the marshals sweep it. The director has no grid shot for it.
- **The pit crew run, not slide** (the user): `CREW` speeds up and slows down for its place (`V`, `ACC`), the legs swing from the hips (`STEP` m a stride), the arms against them, the body dips at each step and leans in; one model, its legs and arms marked (`limb`) and turned in the vertex shader by each one's `walk` (instancing is done before `positionNode`). `-g "pit stop"` films one.
- **Accidents**: `hit` takes parts off (bits of `off`), `alarm` decides: marshals fetch it, a full-course yellow, or the safety car. It waits for the leader, comes in after one lap with the field behind it.
- Tune it without a screen: run races in Node as `tests/race.spec.js` does and count `R.ev`.
- **`SIM` (js/sim.js)** is the strategy over `RACE`: `TYRE`, `FUEL`, `STINT` are its tables; `SIM.pace`/`risk` feed the driving, `SIM.plan` decides a stop 300 m before the pit entry (`c.call`), `SIM.serve` does it. The weather belongs to the race (`R.w`, `SIM.weather`); `WEATHER` in sky.js only follows it.
- **Time away**: `GAME` (action.js) saves every 15 s and on hiding the page; on load it resumes and `catchUp(s)` — under 90 s fine steps, else `SIM.ahead` in 2 s steps, then `SIM.settle` puts the cars back on the road. A frame gap over 3 s is time away too. A new field in a car = a line in `KEEP`; a new version of the state = a migration in `MIGRATE`.

### The land, the weather, the night
- **A new biome is a row in `BIOMES`** (relief, woods, crops, houses, plants, weather, palette, how the whole-track view frames it). A seed
  rolls its biome (`TRACKGEN.roll`); `p.biome` names one.
- Everything on the land keeps clear of the track by `MAP.room` (m inside the run-off, negative outside). Lanes never cross the track.
- **The city** (redone at the user's word: the first one, villages of boxes on a lawn, was judged poor): a park inside the loop, dense blocks outside it to the
  horizon, towers behind the track as the camera sees it, nothing tall enough to hide the track. Traffic is painted on the streets by the shader.
- **Street circuits** (`street` in a biome): blocks round the track, **never inside it** (the user: a city inside the loop looks strange; that is park), little run-off and all of it asphalt, paved verges; with `sea` a quay, a harbour
  (`MAP.harbour`) and a land that falls to it (`tilt`). Own circuits in that spirit, never a copy of a real one.
- **Grass in tufts** (`TERRAIN.colour`, the high preset only; the user: the green looked flat): heights of tufts (~0.5–0.9 m, the noise's r) and clumps (~1–5 m, its g), each slope lit by the sun as Lambert would light it against flat ground, the hollows darker, what catches the sun warmer; each fades as a pixel grows past its size (`fwidth`). Seen along the ground grass is lighter and warmer (the blades' sides). Only on grass (`gm`: `B.tuft` — none in the desert, less in the Mediterranean — not fields, not the city, not a street circuit's paved verge); the layers over it (lanes, gravel, asphalt, rock) cover it as before.
- Fields are one grid worked out twice from the same numbers: `MAP.fieldAt` (hedges) and the ground's shader. Change both.
- `WEATHER.set(kind)`; `cur` eases to it. `wet` fills in rain and dries; `line` is how dry the racing line is. Later the race sets the weather.
- **Seen from the ground the land ends in haze** (`U.veil`; high hills rise out of it) and what is far behind the subject is out of focus (`LENS`; `?dof=0`; it must grow gently with distance, a wide view has next to none: the user): asked for by the user, so that coarse backdrops show less.
  The camera's far plane follows, so what the haze hides is not drawn. The whole-track view has neither. The blur costs under a millisecond on the UHD 770.
- **Models are seen close** (the user: boxy yachts show): nothing near the track is a bare box. Detail costs nothing far away: `TOWN.lod` swaps to a plain shader, `TERRAIN.veg` / `pools` to coarser models.
  The shaders of the other grains compile when first seen: warm them up once the camera can cut (stage 5).
- **The lamps are not lights**: `LIGHTS` bakes a map from above and one directional light straight down takes its colour from it, so
  anything lit gets it (cars too) at the cost of one texture read.

## Running & testing
- **The save out and in** (the user, 2026-12-05: as `../Motherbase`, without its Google Drive): `GAME.exportCode` (`PW1.<base64>.<sum>`), `GAME.importCode` (the present career kept as a snapshot `import.…`, the new one written with `at` = now — the time since the export is not worked out — and the page loaded on it behind the wipe, "SAVE IMPORTED"). `SAVEIO` asks first (`#ask`). The QR code holds `PW3.<digits>` (deflated, as digits) behind `SAVEIO.URL` (the hosted page): a race under way does not fit (~4.7 kB packed, a code holds ~2.9), so between races a finished race is left out (`slim`: the paddock opens over a fresh one). Where: the paddock's SERIES panel (in Wallpaper Engine the only way out: copy, QR), and the browser's settings. WE imports through the properties `savecode` / `saveqr`, each value once (`pw.prop.*`), offered when the picture is up (`SAVEIO.tick` in `step`).
- **Settings in a browser** (the user: as the other wallpapers, without the music): `js/settings.js` feeds `applyUserProperties(p, 'web')` (so `CFG.we` stays false), keeps **only what differs from the default** in `pw.settings.v2` (v1 kept everything, so a new default never reached anybody: read once without its defaults and without the old manager 'all'); what the address names wins; left out under automation unless `?cfg`. A new property: project.json, then `python tools/gen_properties.py`; `tests/transfer.spec.js` checks the two agree and that the listener handles every key.
- **Installed as an app in a browser** (the user, 2026-12-05, as `../Motherbase`): `appInit` (js/main.js) puts in the manifest, the touch icon, the theme colour and `sw.js` (the network first; a kept `?v=N` file never changes) — only over http(s), never in Wallpaper Engine, not under automation without `?app`; **`?app=0` in a developer's browser** (a kept `?v=N` would hide an edit). Chromium's install question: the strip's INSTALL APP (`APP.ask`).
- Browser preview: `python -m http.server 8771` here → `/`, `/models.html` (`?m=` `&seed=`) and `/tracks.html` (`?set=seeds&from=1&n=16`). URL parameters:
  `?seed= ?len= ?elev= ?cx= ?vary= ?cars=` (what is left out is rolled from the seed), `?rating=` (0…1, the player's drivers), `?hour=`, `?biome=` (woods autumn alpine desert med coast north city riviera marina), `?weather=` (clear fair overcast rain storm fog drying), `?cam=tv|car|over|fly|at` (`?t=` seconds into the race, `?mins=` its length; `?s=` metres along the lap, `?d=`
  distance; `?on=boat2:3` the fourth nearest great yacht to `s`, also `boat0 boat1 house block5 tree0 mast post mark screen park0 park1 span0 span1 stand0…3 tyres`), `?az= ?el= ?zoom=`, `?gl=webgl2`, `?exp=`, `?board=1` (a table of the race), `?fresh` (ignore the save; `?seed`/`?t` also start fresh). A race lasts `?mins=` (30 by default).
- Tests: `powershell -ExecutionPolicy Bypass -File tools/test.ps1 [file / -g pattern]` (Playwright in Docker, SwiftShader; no local Node). GitHub Actions runs the whole suite on every push in the same image (`.github/workflows/tests.yml`, as `../Motherbase`; 2 workers, `CI`); the report is kept 14 days when it fails.
- Review sheets: `tools/test.ps1 -c tools/preview.config.js [-g "biome|weather|night|close|model|venue|cars|sheet|film|phone|wipe|icons|start lights"]` → `review/*.jpg`; any one view:
  `$env:SHOT = '?seed=3&cam=fly&s=400'` with `-g quick`.

## Rules / conventions
- **After changing any JS/CSS file, bump the cache-buster** `?v=N` on all `<script>`/`<link>` tags in `index.html`, `models.html` and `tracks.html`
  (WE's CEF caches aggressively). Current: `v=82`.
- Personal git identity in this repo (`wladbelsky`, set locally). Remote: `origin` (github.com/wladbelsky/PitWall); push only when asked. Commits go straight to `main`, no branches (the user's word).
- Match the sibling projects' style: dense one-liners, short comments, `const` scratch vectors at module level.
- **Generation uses its own `mulberry32`, never `Math.random`.** A new thing drawn from a stream goes into a stream of its own.
- **Measured** (2026-12-04, Intel UHD 770, WebGPU, 1920×1080): the whole track 42–64 ms a frame, along it 30–48 (the start straight with its field 48, close to the grid 60), the harbour ~43.
  **The RTX 5080** (the user, 2026-12-05, `perfReport(180)`, WebGPU, high, 1662×1305, a night race, 24 cars): 158 fps with no limit, frames 6.3 ms (p95 6.2, max 24), drawing 4.9 ms, 205 draw calls, 2.2 M triangles, no hitches. Nothing to win there; so **a frame limit**: `VSYNC` (js/main.js), `fpsLimit` Wallpaper Engine's own, else 60 (`?fps=`; 0 none), on a clock of its own: a step of n of the screen's frames when that is within 5 % over the limit and 25 % under it (even: 165 Hz gives 55, 120 and 240 give 60), else the limit's own step, never over it; a frame that comes late is drawn at once (the review: skipping frames blind cost a slow card a third of its rate). `tests/boot.spec.js` runs it over seven screens.
  **What a frame costs** (the user's telephone: 1–3 frames a second with cars filling the picture through the long lens; hitches now and then on the RTX 5080. Measured 2026-12-06 with SwiftShader, each variant a page load of its own — swapping `PIPE.rp.outputNode` on a live page changes nothing and misled the first measurement):
  - **multisampling ×4 was more than half of every frame** (990 → 443 ms); shadows 9 %; the lens's blur and the bloom together 7 %; the sky nothing; the land's material a quarter of what is left, the track's a tenth. The processor's share is nothing (0.2 ms a frame).
  - So: the canvas is not multisampled and has no depth (only `PIPE.scene` is, `CFG.samples`); **`CFG.low`** (a telephone by its coarse pointer and small screen, or `?q=low`; `?q=high` forces the other): no multisampling, 1024 shadow maps, pixel ratio ≤ 1.25 — 2.2× faster on the same frame. Stage 13 makes it the player's choice.
  - `RES` (js/main.js) draws the picture smaller when the median frame of a second runs long, and brings it back (`?res=0.7` fixes it); a single long frame says nothing. `CFG.lodFov`: a lens longer than 10° asks for no finer models.
  - Hitches: the trees are gathered at most five times a second and only what changed is sent (`TERRAIN.gather`, update ranges); the paddock lays out one event's lap a frame (`PADDOCK.idle`; its outline only, `TRACKGEN.outline`: 40 ms, no racing line, against 175 for a whole track); the mini-map's lap is drawn once.
  - To measure a shot: `?q= ?aa= ?shadows=0 ?dof=0 ?bloom=0`, a page each; hide the scene's children one at a time; take the first reading after a cut as warm-up.
  **The frame is spent on pixels, not on triangles**: half the resolution halves it, everything in its coarsest model saves 4–12 ms by the track and nothing from above — more LOD is not
  worth it (asked by the user, measured). What helps: drawing the nearest first (`TERRAIN.gather`), cheaper shaders far away, a lower resolution.
  A race seen by the director (2026-12-05): 24–28 ms in the desert, 60–66 in the city; cars 8 of them, moving shadows 7.
  There is no quality setting yet (stage 13: presets and targets). In a hidden Browser pane nothing animates: step and render by hand, then `queue.onSubmittedWorkDone()`.
- No geometry per spawn: pools. Shaders are warmed up under the splash. Shadow maps are redrawn only when the view moved (`SHADOW_T`).
- Later, as in Motherbase: a new field in the saved state = a new version and a migration; a cost or a duration is never a bare
  number where it is used; no scrolling and no keyboard in Wallpaper Engine.
