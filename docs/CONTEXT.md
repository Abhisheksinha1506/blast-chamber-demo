# Blast Chamber: project context

Read this first. It records what the supplied files prove about the original game, what they do not, and which decisions the prototype makes on its own. Every claim is tagged with its evidence.

- **[V]** verified in a supplied file (path given)
- **[G]** stated only by the generated docs; the file it cites was not in the package
- **[A]** an assumption made by this project; change it freely

## 1. What survives

| File | What it is |
|---|---|
| `reference/original/documents/BC/BACKDROP/ELIMHELP.PCX`, `FREEHELP.PCX`, `SOLOHELP.PCX` | The three in-game mode help screens (640x480). PNG copies in `reference/screens/`. **The only description of the rules.** |
| `reference/original/documents/BC/HELP.TXT` | Setup and troubleshooting guide for the DOS/Windows 95 demo. UTF-8 copy: `reference/help-txt-utf8.txt`. |
| `reference/original/source-code/BC/MSSDRVR.LST` | Miles Sound System driver message list (794 lines). |
| `reference/original/documents/old-games.nfo` | Release-site banner only. |
| `reference/generated-docs/*.docx` | Seven machine-written summaries. See section 6 before trusting them. |

No executable, level, model, sound or video data is in the package. The game cannot be run or ripped from it.

## 2. The game as documented [V: help screens]

You have a **timebomb strapped to your body** and the clock is ticking. A **glowing crystal** sits in a **chamber** that you **rotate by pushing against flashing arrows**. The crystal goes into **colored goals**.

| Mode | Rules as written on the help screen |
|---|---|
| **Solo Survivor** | Escape before time runs out. Get the crystal and put it in your colored goal to stop your clock and escape. |
| **Eliminator** | Battle for the crystal. Your goal adds time to you; an opponent's goal removes time from them. When you blow up you are out; last player standing wins. |
| **Free-For-All** | Same crystal and goal rules. You can die and return; the player with the lowest death count wins. |

Players: the demo is vs. computer opponents or two people on one computer; no multi-machine play. The retail PlayStation and Saturn versions support up to four players with a Multitap. [V]

## 3. Technical profile of the original [V: HELP.TXT, MSSDRVR.LST]

- Targets MS-DOS 6.22 and Windows 95; Pentium 90, 8 MB RAM, 16-bit high-color SVGA with VBE 2.0, Sound Blaster 16.
- Launched with `SETUP` then `BLAST` from `C:\BCHAMBER`. Includes "Control Setup" for gamepads and supports Gravis MultiPort for two players.
- Uses the Miles Sound System. Mentions movie playback speed (FMV exists).
- [G] The generated docs also cite `bchamber.exe`, `DOS4GW.EXE` and `.TIM/.DIG/.DTA/.VRM` files. They are not in this package, and `HELP.TXT` names the program `BLAST`, so treat these as unconfirmed.

## 4. Look and feel [V: screens]

Palette sampled from the help screens: ink `#000301`, rust `#311c04`, verdigris `#75967d`. Bold serif type, riveted-metal chamber, a tight blue-green and rust industrial mood. The prototype reuses these colors.

## 5. Unknown: decisions the prototype assumes [A]

The files do not say any of this, so each is a tunable (`T` in `prototype/index.html`) or a code choice:

- Camera and perspective (the prototype is a 2D side view of a square chamber; the original may be 3D).
- Chamber shape, goal count and placement, player count per match.
- What "rotate" does physically. The prototype turns the room 90 degrees per push, which also turns gravity relative to the room. Arrow pads sit at both ends of every wall; only pads on the walls currently at screen left or right are live. Pushing the left one tips the chamber counter-clockwise, the right one clockwise. A goal on the ceiling needs two pushes to reach, a side-wall goal needs one.
- Layout: a square chamber, four goals at the wall centers (player 1 floor, 2 ceiling, 3 left, 4 right), two low ledges, and in Solo Survivor a goal on a random wall.
- Time values (30 s start, +/-8 s per goal, 20 s respawn, 3 min Free-For-All), movement, jumping, and tackling.
- How a crystal is carried, stolen and respawned.
- Opponent AI. Nothing about it survives; the prototype's bots are simple target-chasers.
- Scoring beyond win/lose, difficulty, levels, music, art, any story.

## 6. Corrections to the generated docs

- They call the game a **first-person dungeon crawler**. The help screens contradict this: it is a competitive crystal-and-goal arena game.
- They say no rules survive. The three help screens state them (section 2).
- They list filenames not present here (section 3).
- Their sections on characters, levels, AI and controls are empty or guesses.

## 7. Roadmap

1. **Now:** playable 2D prototype of all three modes (`prototype/index.html`; open in a browser).
2. Tune the numbers in `T` by feel; decide on 2D vs 3D and the chamber shape.
3. Add levels (chamber layouts, goal positions), better AI, sound and art in the verdigris/rust style.
4. Port to the engine of your choice. The rules in section 2 are the contract; everything in section 5 is yours.

## 8. Prototype checks run

Headless simulation of bot-only matches (all modes, every Solo goal wall) confirms the rules are completable: bots score, rotate and eliminate each other, and every Solo goal can be reached within the 30 s clock. This checks that the logic runs, not that it is fun. Balance is untested with real players.

## 9. Full version (`game/`)

The release build lives in `game/` — HTML5 Canvas + vanilla JS, zero build, plain `<script>` tags so it runs from `file://`. `prototype/index.html` remains as the minimal reference.

- `js/sim.js` (+ `modes.js`, `ai.js`) is a **DOM-free simulation**: `update(dt)` only, events queued on `sim.events`. This is what the headless Node tests (`tests/headless.mjs`) drive directly, and what Playwright tests (`tests/e2e.mjs`) drive through `window.BC.debugAPI` (`state`, `step`, `start`) and `BC.sim.debug` (`giveCrystal`, `teleport`, `setTime`, `kill`, `forceRotate`, `setInput`).
- Entities live in chamber-local coordinates; `sim._g`/`sim._r` project screen-down/screen-right into chamber space each tick, so a 90° pad push reorients gravity smoothly through the `rotTime` animation.
- Solo campaign (`BC.STAGES`, 6 stages): goal wall, bot thieves, hazards (spike strips), par times; progress and best times persist in `localStorage`. The player spawns in the corner farthest from their goal so they cannot idle inside it.
- Eliminator/FFA seat count = humans + bots (max 4); walls without a seated player are inactive.
- Audio is fully synthesized (Web Audio): SFX plus an adaptive arpeggio whose tempo/intensity rises as bomb timers drop.
- Every section-5 tunable remains live-editable in the Debug panel; `BC.T` is the single source of truth.
