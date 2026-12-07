# Pit Wall

An idle manager of a GT racing team, as a live wallpaper for [Wallpaper Engine](https://www.wallpaperengine.io/) — and a page any
modern browser can open.

Most of the time the screen shows a **race**: a circuit nobody has seen before, generated from a seed, in one of ten kinds of country;
weather that changes, the day turning into night with your clock, pit stops, overtakes, crashes, a safety car. You glance at it now
and then. Between races there is the team to look after: its base and buildings, drivers, pit crew and engineers, cars, sponsors, paint
— and the next event to pick. Long races run in real time (a 24-hour race takes 24 hours); whatever you missed while the wallpaper was
off is worked out when you come back.

Everything in it is made up: no real marques, circuits, teams, drivers or logos.

## Install
- **Wallpaper Engine**: copy this folder into `…/wallpaper_engine/projects/myprojects/` (or open `project.json` with the editor) and pick
  *Pit Wall* from *Installed*.
- **A browser**: serve the folder (`python -m http.server 8771`) and open `http://localhost:8771/`. Over http(s) it can be installed
  as an app (the browser's menu, or INSTALL APP at the base): its own icon, full screen, and it opens without a connection once it
  has run. A telephone gets a layout of its own, upright or sideways.

## How it plays
1. The game starts at the team's **base**: a short test track of its own with seven buildings beside it. Each building has three levels,
   built in real hours, and each gives something (a better set-up, faster repairs, tyres that last, more events to pick from…).
2. Pick one of the **events** on offer — the circuit, the length, the forecast, the field and the purse are shown — and the race starts
   on that circuit. A licence (D … ELITE) opens longer races; the sprints stay.
3. Watch, or do not. The graphics show the order, the gaps, a map, your two cars' tyres and fuel, and what the pit wall says.
4. At the flag: prize money, sponsors, reputation, points in the series. Then the **paddock**: the next race at once, or back to the base.

By default the team waits for you: between races the paddock stays open until you pick the next event. Or let the team manager
run it — he signs sponsors, hires, trains, builds, buys and picks the next race when you do not; how much he decides is a setting.

There is no keyboard and no scrolling: everything is a click.

## Settings (Wallpaper Engine's properties)
| Property | What it does |
|---|---|
| Camera in a race | the broadcast (trackside cameras, the helicopter), the helicopter alone, behind your car, or the overview of the whole track from afar with your cars labelled |
| Cameras follow | the action, as a director would, or only your cars |
| Driver labels | place, car number, driver and team over the cars in the picture, a line down to each |
| Race graphics | the order, the map and the radio on or off |
| Race start | standing (from the grid, on the lights), rolling (two by two behind the safety car), or either as each event has it — the event's card says which (the default) |
| Team manager | off: the team waits for you (the default) · picks races only · runs everything |
| Manager waits | seconds before he decides |
| Picture | auto · high · low (for integrated graphics; no multisampling, smaller shadows) — reloads |
| Time of day | your clock, or a fixed hour |
| Sound | 0 is silent (the default); engines, wind and rain are synthesised, nothing is loaded |
| Taskbar space | pixels kept clear at the bottom for Windows' taskbar (48 by default; the picture stays full) |
| Import save code · Import save QR | a save to import: a code pasted, a QR picture picked (asked about on the wallpaper first) |

In a browser the same settings are behind the gear at the top right (kept by the browser), and more can be given in the address: `?q=low`, `?cam=tv|heli|car|over`, `?follow=mine`, `?labels=0`, `?hud=0`, `?manager=off`, `?volume=40`,
`?hour=21`, `?fresh` (ignore the save), `?seed=7` (a free race on one track, nothing saved).

## How fast it runs
The picture's resolution follows the frame rate by itself. To measure: open the developer tools (in Wallpaper Engine: *Settings →
General → CEF devtools port*, then that port in Chrome) and type `perfReport(60)` — a minute later it logs frame times (average,
95th percentile, the longest), hitches, the processor's part, draw calls and triangles.

## Saves
Kept in the browser's storage (two slots with checksums, snapshots before a migration); a save from an older version is carried over.

A career moves between screens — Wallpaper Engine, a browser, the installed app, a phone — as a code, a file or a QR code: *SAVE ·
EXPORT / IMPORT* in the paddock's SERIES panel (and in a browser's settings). In Wallpaper Engine: copy the code or show the QR code
for a phone's camera; to import there, paste a code into the *Import save code* property or pick a QR picture in *Import save QR*. An import
always asks first and keeps the career it replaces as a backup. A race under way is too big for one QR code: between races it fits.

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
