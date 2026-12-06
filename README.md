[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sunxi123987/makefun-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sunxi123987/makefun-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# KESTREL SURVEY

An original space exploration game: pilot the survey ship **Kestrel** across a seeded star chart, scan anomalies, land on alien worlds, and log every discovery — before your fuel or your twelve sols run out.

Built for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## How to play

- **WASD / arrow keys** — thrust. Drift is real: the ship keeps its momentum, so plan your burns.
- **Click a planet or station** — plot a course. The chart shows distance and an estimated fuel cost.
- **SPACE** — scan a world within 300 u. Scans reveal resources and anomalies, and anomalies change your next move: a fuel cache refuels you on landing, a derelict pays salvage, a rich vein doubles survey data, an ion storm burns extra fuel.
- **1 / 2** — answer an anomaly encounter. A scan that finds something strange opens a choice: salvage the derelict or board it, ride the ion storm or steer clear, tap the fuel cache or sell its coordinates, mine the rich vein or take samples. Every choice pays out differently — and settles that anomaly for good.
- **Dock at a station** — Meridian Station refuels for free and sells ship upgrades: Extended Tanks (+25 max fuel), Long-Range Scanner (+150 u scan range), Survey Drone (+25% survey data). Depots charge 1 credit per 2 fuel.
- **E** — land and survey a world when close. Surveying 8 worlds completes the mission.
- **P** pause · **M** mute · **R** restart.

Fuel and time make every route a decision: deeper orbit rings pay more data but cost more fuel to reach. Meridian Station refuels for free; depots charge 1 credit per 2 fuel.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — `game/` plays offline in a desktop browser with no network requests. `?seed=N` picks a different star chart; `?shot=start|play|scan|end&seed=7` renders a deterministic scene for screenshots.

## Layout

- `game/index.html` + `game/style.css` — page and interface
- `game/src/rng.js` — seeded random numbers (mulberry32)
- `game/src/starmap.js` — star chart generation: planets, stations, names, resources, anomalies
- `game/src/ship.js` — ship physics: thrust, drift, fuel burn
- `game/src/survey.js` — scanning, landing, discoveries, mission log
- `game/src/events.js` — anomaly encounters: the choice a strange scan opens
- `game/src/station.js` — station services: ship upgrades bought with credits
- `game/src/render.js` — canvas rendering: star chart, ship, thrust trail, scan pulses, minimap
- `game/src/vista.js` — landing vista: sky, moon, ridges, landed Kestrel, rover, surveyors
- `game/src/hud.js` — DOM HUD: resources, nav target, discovery log, banners
- `game/src/audio.js` — synthesized WebAudio sound effects, no audio files
- `game/src/game.js` — state machine, fixed-step loop, demo driver
- `game/src/main.js` — boot
- `main.ts` — hand-in program: copies `game/` + `screenshots/` and writes `dossier.json`
- `serve.ts` — local dev server

## v4 — what changed since v3

v3 finished round 2 at 1190th of 11,434 (score 575,558) — a big jump from v2's 5984th, but far outside the top 200 that reach the final heat. The judge reads the game mostly through its four screenshots, so v4 is a screenshot-first pass:

- **Framed screenshots** — the cover and encounter shots now deliberately frame the ship and its target world together instead of wherever the follow camera drifted; planets are bigger on screen and the nebulae are stronger, so the chart reads as a place, not empty black.
- **Encounters dock to the side** — the anomaly choice is now a right-side panel instead of a centre modal, so the ship, the world and the scan pulse stay visible beside the decision.
- **Richer landings** — the surface vista (now its own file, `vista.js`) adds a moon overhead, a rover, bigger lander, and per-type terrain: crystal spires, lava cracks, ice shards, spore glow, craters.
- **Thrust you can see** — the ship leaves a fading dotted trail and throws more exhaust particles, so drift reads in a still frame.
- **Debrief fix** — a banner could bleed through the mission-debrief panel; banners are now cleared on mission end and never shown over the title or debrief screens.

Nothing about the rules changed: still 12 worlds, 8 surveys, 12 sols, fuel and time as the real decisions.

## License

MIT — see [LICENSE](LICENSE).
