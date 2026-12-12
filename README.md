# Ticking Crystal Arena

![Concept art: Bomb-strapped runners fight over a glowing crystal inside a rotating steel chamber.](docs/concept-art.svg)

A bomb is strapped to you. Rotate the chamber, grab the crystal and score before the timer ends. Solo campaign and bots.

> Unofficial, non-commercial fan project inspired by an older game. It is not affiliated with or endorsed by that game's creators or rights holders.

**Play it:** https://ticking-crystal-arena.vercel.app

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
open ticking-crystal-arena/game/index.html          # macOS, works from file://
python3 -m http.server -d ticking-crystal-arena/game 8080   # or serve it
```

## Tests

```sh
cd ticking-crystal-arena/tests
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
tests/        headless.mjs (Node sim tests) + e2e.mjs (Playwright)
wiki/         Six-page documentation wiki + index.html
VERSION       1.0.0
TITLE.txt / DESCRIPTION.txt / TOPICS.txt / LICENSE / TODO.md
BUILD_COMMANDS.txt
```

## Roadmap / known issues

See `TODO.md` and `docs/CONTEXT.md` sections 5–7.

## Credits

- Code, art and text in this repository: the project author, with AI assistance.

## License

MIT, see [LICENSE](LICENSE). It covers this project's own code, art and text.
