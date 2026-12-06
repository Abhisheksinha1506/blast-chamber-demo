# AI & Behavior

## What survives

Nothing — no executable or AI data in the package. The docs
confirm no behavior was observed.

## Rebuild bot AI (invented)

Simple target-chasers, tuned per mode:

- Seek the crystal when free; escort/contest when carrying.
- Path toward goals when carrying; avoid hazards on higher
  stages via simple ledge checks.
- In Eliminator, bots contest enemy carriers and contest goals.
- Difficulty scales mildly with stage in Solo Survivor.

Verified headlessly: bot-only matches complete in every mode
without softlocks (16/16 tests), including crystal handoffs
mid-rotation and spike deaths.
