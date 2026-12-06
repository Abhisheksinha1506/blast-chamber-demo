# Blast Chamber — Overview

**Blast Chamber** is an Activision arena game for MS-DOS and
Windows 95. This archive contains its **demo**: a `BC/` folder
with `HELP.TXT`, three 640×480 mode help screens (`SOLOHELP.PCX`,
`ELIMHELP.PCX`, `FREEHELP.PCX`), the Miles Sound System driver
list (`MSSDRVR.LST`), and an ASCII nfo — plus seven
auto-generated audit docs.

The demo's rules survive only on the three help screens, and
they are unambiguous:

> "You have a **timebomb strapped to your body** and the clock
> is ticking. A **glowing crystal** sits in a **chamber** that
> you **rotate by pushing against flashing arrows**. The crystal
> goes into **colored goals**."

- **Solo Survivor** — escape before time runs out; score in your
  colored goal to stop your clock and escape.
- **Eliminator** — battle for the crystal; your goal adds time
  to you, an opponent's goal removes it from them; last player
  standing wins.
- **Free-For-All** — same rules but you respawn after blowing
  up; fewest deaths wins.

Demo supports computer opponents and two players on one
machine; retail PlayStation/Saturn versions supported up to
four players with a Multitap.

## The rebuild

`game/` is a complete original HTML5 Canvas remake: all three
modes, a 6-stage solo campaign with bot thieves and spike
hazards, rotating-chamber physics, tackles, synthesized audio,
localStorage progress — driven by a DOM-free simulation with
16 passing headless tests.
