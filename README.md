# Blast Chamber

![Concept art: Bomb-strapped runners fight over a glowing crystal inside a rotating steel chamber.](docs/concept-art.svg)

[![CI](https://github.com/Abhisheksinha1506/BlastChambers/actions/workflows/ci.yml/badge.svg)](https://github.com/Abhisheksinha1506/BlastChambers/actions/workflows/ci.yml)

**A timebomb is strapped to your body.** Grab the glowing crystal, rotate the riveted chamber by pushing the flashing arrow pads, and score in a colored goal before the clock runs out — against bots or friends on one keyboard.

A development base and playable rebuild of Blast Chamber, built from the files in the supplied archive. Version **1.0.0** (see `VERSION`).

- `docs/CONTEXT.md`: **start here.** What the original files prove, what they don't, and every assumption the project makes.
- `game/`: **the full release build.** HTML5 Canvas + vanilla JS, zero build step. Open `game/index.html` in a browser, or serve the folder (`python3 -m http.server`).
- `prototype/index.html`: the original minimal 2D prototype the full version grew from. Kept for reference.
- `reference/screens/`: the three mode help screens as PNG (originals in `reference/original/`).
- `reference/help-txt-utf8.txt`: the original `HELP.TXT`, readable.
- `reference/original/`: every supplied file, unmodified. `reference/MANIFEST.txt` has sizes and hashes.
- `reference/generated-docs/`: machine-written summaries, kept for completeness. They contain errors; see CONTEXT.md section 6.
- `tests/`: automated test suites (see below).

## The game

You have a **timebomb strapped to your body**. A glowing crystal sits in a riveted chamber that you **rotate by pushing the flashing arrow pads** on the side walls — the crystal, players and gravity all turn with it. Carry the crystal into a **colored goal** to score.

- **Solo Survivor** — a 6-stage campaign. Reach your colored goal before the clock hits zero; bot thieves steal the crystal and run. Later stages add spikes and more thieves.
- **Eliminator** — up to 4 players (humans + bots). Your own goal adds bomb time, an enemy goal drains it. Last one standing wins the round; first to the round limit wins the match.
- **Free-For-All** — same crystal rules, but you respawn after blowing up. Fewest deaths when the clock ends wins.

## Controls

| Action | Default |
|---|---|
| Player 1 move / jump | `A` `D` / `W` or `Space` (arrow keys also work in solo) |
| Player 2 move / jump | Arrow keys / `↑` (enable "Second player" on the title screen) |
| Rotate chamber | Walk into the flashing arrow pads on the side walls |
| Pause / confirm | `Esc` / `Enter` |
| Gamepads | Left stick or d-pad to move, `A`/`B` to jump (toggle in Settings) |

All bindings are rebindable in **Settings → Keyboard bindings**.

## Features

- 90° chamber rotation with gravity reorientation, coyote time, jump buffering
- Crystal carry / steal / respawn physics; tackling stuns the carrier
- Camera shake, hit-stop, particles, synthesized Web Audio SFX + adaptive music
- Bomb ticking and rising music intensity under 10 seconds
- Solo campaign with par times and persistent best times (localStorage)
- Match customization: bot count (0–3), bot difficulty, start time, rounds / match length
- Live **Debug tools** panel (Settings → Debug): every tunable from CONTEXT.md §5 is a slider
- Save data: settings, bindings, solo progress — all in `localStorage`

## Running

Zero build. Either:

```sh
open blast-chamber/game/index.html          # macOS, works from file://
python3 -m http.server -d blast-chamber/game 8080   # or serve it
```

## Tests

```sh
cd blast-chamber/tests
npm install
node headless.mjs   # 16 simulation tests, no browser needed
node e2e.mjs        # 17 Playwright tests: UI flows, all modes, edge cases
```

The e2e suite serves `game/` locally, drives the real UI, and fails on any console/page error. `BC.debugAPI` (on `window`) exposes `state()`, `step(seconds)`, and `start(mode, cfg)` for deterministic tests; `BC.sim.debug` exposes `giveCrystal`, `teleport`, `setTime`, `kill`, `forceRotate`, `setInput`.

## Architecture

Plain scripts loaded in order (no modules, so `file://` works):

| File | Role |
|---|---|
| `js/core.js` | Namespace, utils, palette, `BC.T` tunables, `BC.DIFFS`, settings persistence |
| `js/modes.js` | Stage layouts, goal/spike geometry, match info (DOM-free) |
| `js/sim.js` | **Pure simulation** — physics, rotation, crystal, combat, mode rules. No DOM; headless-testable |
| `js/ai.js` | Bot controller (think interval, aim error, tackle aggression per difficulty) |
| `js/audio.js` | Web Audio synth: SFX + adaptive music, volume buses |
| `js/input.js` | Rebindable keyboard bindings + gamepad polling |
| `js/render.js` | Canvas renderer + particles/screen shake |
| `js/ui.js` | DOM screens: title, stages, match config, how-to, settings, pause, game over |
| `js/main.js` | Boot, screen state machine, rAF loop, event→audio/fx routing, debug API |

The simulation (`sim.js` + `modes.js` + `ai.js`) has no DOM dependencies, which is what makes the headless Node tests possible.

## Overview

Blast Chamber is an Activision arena game for MS-DOS and
Windows 95. This repository is an unofficial fan rebuild of the
demo, reconstructed from the three mode help screens and setup
guide that survive in the archive — a timebomb strapped to your
body, a chamber you rotate by pushing flashing arrow pads, and a
glowing crystal that scores in colored goals. The original
demo's rules are quoted in `docs/CONTEXT.md` and `wiki/`.

## Getting started / run

No build step is required.

```
python3 -m http.server        # inside this folder, or:
open game/index.html          # directly in a browser
```

Choose Solo Survivor, Eliminator, or Free-For-All; add bots or
a second local player as needed. Controls are listed under
"Controls" above and on the in-game help screens.

## Game content

- **Solo Survivor** — 6-stage campaign: reach your colored goal
  before the bomb timer ends; bot thieves steal the crystal and
  run; later stages add spike strips and par times.
- **Eliminator** — up to 4 seats (humans + bots); your goal adds
  bomb time, enemy goals drain it; last player standing wins
  the round, first to the round limit wins the match.
- **Free-For-All** — same crystal rules with respawning; fewest
  deaths when the clock ends wins.
- Rotating chamber: arrow pads turn the room 90°, carrying
  players, crystal, and gravity with it; tackles stun carriers
  and steal the crystal.

## Project structure

```
game/         Release build — HTML5 Canvas + vanilla JS
game/js/      sim.js, modes.js, ai.js, core.js, render.js,
              ui.js, input.js, audio.js, main.js
prototype/    Minimal 2D prototype the full version grew from
tests/        headless.mjs (Node sim tests) + e2e.mjs (Playwright)
reference/    Original supplied files, manifests, help screens,
              generated-docs audit copies
docs/         CONTEXT.md — evidence-tagged project context
wiki/         Six-page documentation wiki + index.html
VERSION       1.0.0
TITLE.txt / DESCRIPTION.txt / TOPICS.txt / LICENSE / TODO.md
BUILD_COMMANDS.txt
```

## Roadmap / known issues

See `TODO.md` and `docs/CONTEXT.md` sections 5–7. Highlights:
no original exe or game data survives, so camera, chamber shape,
AI, and tuning are documented assumptions; the generated audit
docs contain errors (corrected in CONTEXT.md §6); Playwright
e2e tests need `npm install` inside `tests/`.

## Background / history

Blast Chamber was an Activision arena title for MS-DOS and
Windows 95 (Pentium 90, 8 MB RAM, VESA SVGA, Sound Blaster 16,
Miles Sound System, Gravis MultiPort two-player support). The
retail versions on PlayStation and Saturn supported up to four
players with a Multitap. This archive preserves the demo's help
screens, setup guide, and sound-driver list — and this
repository rebuilds the documented game for the browser. See
`wiki/01-overview.md` and `wiki/02-source-and-provenance.md`.

## Credits

- Fan rebuild, tests, wiki, and documentation: prior
game-factory session and game-factory contributors.
- Source research: the supplied `BC/` help screens, `HELP.TXT`,
  `MSSDRVR.LST`, and audit docs.
- Original game: Activision (demo). Not affiliated with this
  project.

## Disclaimer / no affiliation

This is an unofficial fan project created for documentation and
educational purposes. It is not affiliated with, endorsed by, or
connected to Activision or its rights holders. All code, art,
and text in this repository are original works inspired by the
documented rules of the original demo.

## License

MIT — see `LICENSE`. The MIT license applies to the original
remake code in this repository only; it does not cover or
relicense any Activision material, none of which is redistributed
(the `reference/` folder contains only the small supplied text
and help-screen files from the source archive).
