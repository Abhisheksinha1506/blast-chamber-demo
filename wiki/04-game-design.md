# Game Design

## Documented contract (help screens)

Timebomb + rotating chamber + crystal + colored goals +
three modes. Everything else is undescribed.

## Rebuild design decisions [A]

- **Camera**: 2D side view of a square chamber (original may
  have been 3D).
- **Rotation**: pushing an arrow pad rotates the chamber 90°;
  crystal, players, and gravity rotate with it. Only pads on
  the current screen-left/right walls are live.
- **Layout**: four goals at wall centers (P1 floor, P2
  ceiling, P3 left, P4 right), two low ledges; Solo Survivor
  places the player goal on a random wall.
- **Tuning**: 30 s start, ±8 s per goal, 20 s respawn,
  3-minute FFA clock.
- **Carrying**: crystal glues to carrier through rotations;
  tackling a carrier stuns them and steals it.
- **Hazards**: spike strips on later solo stages.
- **Audio**: fully synthesized Web Audio — SFX plus an
  adaptive arpeggio whose tempo rises as bomb timers drop.
- **Progression**: solo campaign persists stage/best times in
  `localStorage`.

## Modes implemented

All three, plus bot opponents (humans + bots up to 4 seats),
round/match structure for Eliminator, death-count win for FFA.
