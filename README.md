# Pit Wall

[![tests](https://github.com/wladbelsky/PitWall/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/wladbelsky/PitWall/actions/workflows/tests.yml)

An idle manager of a GT racing team, as a live wallpaper for [Wallpaper Engine](https://www.wallpaperengine.io/) —
**[get it on the Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3857165625)** — and a page any
modern browser can open: **[play it in the browser](https://wladbelsky.github.io/PitWall/)**.

![A race: the broadcast, the order, the map and your two cars](docs/screens/1-race.jpg)

Most of the time the screen shows a **race**: a circuit nobody has seen before, generated from a seed, in one of ten kinds of country;
weather that changes, the day turning into night with your clock, pit stops, overtakes, crashes, a safety car. You glance at it now
and then. Between races there is the team to look after: its base and buildings, drivers, pit crews, engineers and a manager, cars,
paint, sponsors — and the next event to pick. Long races run in real time (a 24-hour race takes 24 hours); whatever you missed while
the wallpaper was off is worked out when you come back.

Everything in it is made up: no real marques, circuits, teams, drivers or logos.

| | | |
|---|---|---|
| ![Rain: spray, puddles, rain tyres](docs/screens/2-weather.jpg) | ![The base, every building up](docs/screens/3-base.jpg) | ![The paint, the car before its garage](docs/screens/4-paint.jpg) |
| *The weather belongs to the race: rain comes and goes, the track dries line first, and the day follows your clock.* | *The team's base: seven buildings, each three levels, built in real hours.* | *The paint: fifteen schemes, eight variants each, the sponsors on the car by what they pay.* |

![The track generator: nine circuits, easy to hard](docs/screens/5-tracks.png)

| | | |
|---|---|---|
| ![Night: floodlights, hot brake discs, lit numbers](docs/screens/6-night.jpg) | ![A figure of eight with its bridge](docs/screens/7-eight.jpg) | ![A city circuit at sunset](docs/screens/8-city.jpg) |
| *Night races under floodlights: brake discs glow, the numbers are lit, the pit wall talks to your drivers.* | *Now and then the generator twists a circuit into a figure of eight, one road over the other.* | *City circuits: the streets meet a road round the track, towers behind it.* |
| ![A crane lifting a car out over the barrier](docs/screens/9-recovery.jpg) | ![The big wheel in the fan zone, lit at night](docs/screens/10-wheel.jpg) | ![The whole track from above, the field as dots](docs/screens/11-over.jpg) |
| *A car stopped off the track is fetched: a crane over the barrier or a truck through a gate.* | *A fan zone with a big wheel on about half the circuits, lit after dark.* | *The whole-track camera: every car on the map, yours always labelled.* |

## Install
- **Wallpaper Engine**: subscribe to it [on the Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3857165625) and pick
  *Pit Wall* from *Installed*. From this repository: copy the folder into `…/wallpaper_engine/projects/myprojects/` (or open `project.json`
  with the editor).
- **A browser**: open [the hosted page](https://wladbelsky.github.io/PitWall/), or serve the folder yourself (`python -m http.server 8771`)
  and open `http://localhost:8771/`. Over http(s) it can be installed as an app (the browser's menu, or INSTALL APP at the base): its
  own icon, full screen, and it opens without a connection once it has run. A telephone gets a layout of its own, upright or sideways.

## How it plays
1. The game starts at the team's **base**: a short test track of its own with seven buildings beside it — workshop, offices, simulator,
   tyre store, wind tunnel, transport, motorhome. Each has three levels, built in real hours, and each gives something (a better set-up,
   faster repairs, tyres that last, more training, more events to pick from, cheaper entries, quicker rest…).
2. Pick one of the **events** on offer: the circuit and its map, the length, the forecast, the field, the prize pool, the entry fee, the
   floodlights, a standing or a rolling start. A **licence** (D … ELITE) unlocks longer races, all the way up to 24 hours.
3. Watch, or do not. The **broadcast** finds the action by itself; the graphics show the order and the gaps, a map, your two cars' tyres
   and fuel, the drivers' names over the cars, and the radio: the pit wall talking to your drivers, and the moments worth a look — a fight
   for the lead, rain on slicks, a slow stop in the pits.
4. At the flag: prize money, sponsors and their bonuses, wages, the entry fee — and the total — reputation, points in the series. Then the
   **paddock**: the next race at once, or back to the base.

By default the team waits for you: between races the paddock stays open until you pick the next event. Or let the team manager
run it — it signs sponsors, hires, trains, builds, buys and picks the next race when you do not; how much it decides is a setting.

There is no keyboard and no scrolling: everything is a click (a panel too tall for the screen gets ▲ ▼).

### The team
- **Drivers** — pace, consistency, rain, night, stamina; they tire as they drive and rest between races. Races over 2 hours take two
  drivers a car, over 6 hours three.
- **Pit crews** — up to three. Over 2 hours two work in shifts, over 6 hours three; a tired crew is slower and fumbles a wheel nut more
  often. **Engineers** — one for both cars, or one each. **The manager** — one, replaced by a better one from the market.
- **Training** — pick the skill to raise. Everybody also learns a little in every race. The white mark on a skill's bar is how far that
  person can ever go.
- **Cars** — eight models of our own, each with a character (pace, tyres, fuel, toughness), upgraded in engine, aero and chassis as far
  as the workshop and the wind tunnel allow. **Paint** — fifteen schemes, eight variants of each, three colours, gloss or matt; the
  sponsors' logos go on the car by themselves, the one that pays most on the doors.
- **The series** — eighteen rival teams with names, colours, cars and a character that shows in how they race; a season of ten rounds
  and a table; your rival is the team just above you.

## Settings (Wallpaper Engine's properties)
| Property | What it does |
|---|---|
| Camera in a race | the broadcast (trackside cameras, the helicopter), the helicopter alone, behind your car, or the whole track from afar with your cars labelled |
| Cameras follow | the action, as a director would, or only your cars |
| Driver labels | place, car number, driver and team over the cars in the picture, a line down to each |
| Race graphics | the order, the map and the radio on or off |
| Race start | per event (the default; the event's card says which), standing (from the grid, on the lights), or rolling (two by two behind the safety car) |
| Team manager | off: the team waits for you (the default) · picks races and signs sponsors · runs everything |
| Manager waits, s | how long you have to pick before the manager does |
| Picture | auto · high · low (for integrated graphics; no multisampling, smaller shadows) — reloads |
| Time of day | your clock, or a fixed hour |
| Taskbar space, px | kept clear at the bottom for Windows' taskbar (48 by default; the picture stays full) |
| Import save code | a save to import: a code pasted (asked about on the wallpaper first) |

In a browser the same settings are behind the gear at the top right (kept by the browser), and more can be given in the address: `?q=low`, `?cam=tv|heli|car|over`, `?follow=mine`, `?labels=0`, `?hud=0`, `?manager=off`,
`?hour=21`, `?fresh` (ignore the save), `?seed=7` (a free race on one track, nothing saved).

## How fast it runs
Wallpaper Engine's own frame limit is kept exactly; in a browser it runs at up to 60, in even steps of the screen's refresh. The
picture's resolution follows the frame rate by itself. To measure: open the developer tools (in Wallpaper Engine: *Settings → General →
CEF devtools port*, then that port in Chrome) and type `perfReport(60)` — a minute later it logs frame times (average, 95th percentile,
the longest), hitches, the processor's part, draw calls and triangles.

## Saves
Kept in the browser's storage (two slots with checksums, snapshots before a migration); a save from an older version is carried over.

A career moves between screens — Wallpaper Engine, a browser, the installed app, a phone — as a code, a file or a QR code: *SAVE ·
EXPORT / IMPORT* in the paddock's SERIES panel (and in a browser's settings). In Wallpaper Engine: copy the code or show the QR code
for a phone's camera; to import there, paste a code into the *Import save code* property. An import
always asks first and keeps the career it replaces as a backup. A race under way is too big for one QR code: between races it fits.

To start over: *NEW CAREER* at the bottom of the SERIES panel (asked twice; the career you have is kept on that computer as a backup).

## For developers
`CLAUDE.md` is the map: the plan, the files in their load order, the rules. Plain scripts, no build step; three.js r187 (WebGPU, WebGL 2
as the fallback) is vendored. Tests: `powershell -ExecutionPolicy Bypass -File tools/test.ps1` (Playwright in Docker); GitHub Actions runs the same suite on every push (`.github/workflows/tests.yml`).

## Third-party code
- [three.js](https://threejs.org/) (MIT) — `js/three.min.js`
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT) — `js/qrcode.js`, used to draw a save as a QR code

## Licence
[PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0) (`LICENSE.md`): free to use, change and share
for any noncommercial purpose — playing it, personal projects, study, hobby, nonprofits; any commercial use needs the author's permission.
The parts by others keep their own licences: three.js and qrcode-generator (MIT,
above), and the letters of the mark (`favicon.svg`, `icons/`) drawn from Titillium Web (SIL Open Font License 1.1).
