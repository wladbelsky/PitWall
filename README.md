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
- **A browser**: serve the folder (`python -m http.server 8771`) and open `http://localhost:8771/`.

## How it plays
1. The game starts at the team's **base**: a short test track of its own with seven buildings beside it. Each building has three levels,
   built in real hours, and each gives something (a better set-up, faster repairs, tyres that last, more events to pick from…).
2. Pick one of the **events** on offer — the circuit, the length, the forecast, the field and the purse are shown — and the race starts
   on that circuit. A licence (D … ELITE) opens longer races; the sprints stay.
3. Watch, or do not. The graphics show the order, the gaps, a map, your two cars' tyres and fuel, and what the pit wall says.
4. At the flag: prize money, sponsors, reputation, points in the series. Then the **paddock**: the next race at once, or back to the base.

Nobody has to click anything: the team manager signs sponsors, hires, trains, builds, buys and picks the next race when you do not.
How much he decides is a setting.

There is no keyboard and no scrolling: everything is a click.

## Settings (Wallpaper Engine's properties)
| Property | What it does |
|---|---|
| Camera in a race | the director (television), behind your car, or the whole track with the cars as dots |
| Race graphics | the order, the map and the radio on or off |
| When you are not looking | the manager runs the team · only picks the next race · the team waits for you |
| The manager waits for you | seconds before he decides |
| Picture | auto · high · low (for integrated graphics; no multisampling, smaller shadows) — reloads |
| Time of day | your clock, or a fixed hour |
| Sound | 0 is silent (the default); engines, wind and rain are synthesised, nothing is loaded |

In a browser the same and more can be given in the address: `?q=low`, `?cam=tv|car|over`, `?hud=0`, `?manager=off`, `?volume=40`,
`?hour=21`, `?fresh` (ignore the save), `?seed=7` (a free race on one track, nothing saved).

## How fast it runs
The picture's resolution follows the frame rate by itself. To measure: open the developer tools (in Wallpaper Engine: *Settings →
General → CEF devtools port*, then that port in Chrome) and type `perfReport(60)` — a minute later it logs frame times (average,
95th percentile, the longest), hitches, the processor's part, draw calls and triangles.

## Saves
Kept in the browser's storage (two slots with checksums, snapshots before a migration); a save from an older version is carried over.

## For developers
`CLAUDE.md` is the map: the plan, the files in their load order, the rules. Plain scripts, no build step; three.js r187 (WebGPU, WebGL 2
as the fallback) is vendored. Tests: `powershell -ExecutionPolicy Bypass -File tools/test.ps1` (Playwright in Docker).

## Licence
See `LICENSE.md`.
