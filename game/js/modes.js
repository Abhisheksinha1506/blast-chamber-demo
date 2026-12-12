/* Ticking Crystal Arena — modes.js
 * Stage layouts, goal/spike geometry, match configuration.
 * DOM-free. Layouts are chamber-space (S x S, origin top-left of the square).
 */
window.BC = window.BC || {};
(function (BC) {
  'use strict';
  const S = BC.S;

  /* Goal wall indices: 0=floor(bottom), 1=ceiling(top), 2=left, 3=right.
   * Matches the original prototype's G[] ordering. */
  BC.goalRect = function (wall) {
    switch (wall) {
      case 0: return { x: S / 2 - 45, y: S - 12, w: 90, h: 12 };
      case 1: return { x: S / 2 - 45, y: 0,    w: 90, h: 12 };
      case 2: return { x: 0,      y: S / 2 - 45, w: 12, h: 90 };
      case 3: return { x: S - 12, y: S / 2 - 45, w: 12, h: 90 };
    }
  };
  BC.WALL_NAMES = ['floor', 'ceiling', 'left wall', 'right wall'];

  /* Spawn points per seat (chamber space), same as prototype SP[]. */
  BC.SP = [[S / 2, S - 40], [S / 2, 40], [45, S / 2], [S - 45, S / 2]];

  /* Arrow pads: both ends of every wall (8 pads). Only pads on walls that are
   * currently screen-left/right are live; see sim.padSide. */
  BC.ARROWS = [];
  for (const [x, y, w, h] of [
    [0, 20, 12, 60], [0, S - 80, 12, 60],
    [S - 12, 20, 12, 60], [S - 12, S - 80, 12, 60],
    [20, 0, 60, 12], [S - 80, 0, 60, 12],
    [20, S - 12, 60, 12], [S - 80, S - 12, 60, 12]
  ]) BC.ARROWS.push({ x, y, w, h });

  /* Solo Survivor campaign [A: stage design is ours; rules from help screen V].
   * goalWall: which wall the player's goal sits on.
   * bots: number of AI thieves competing for the crystal (they have no clock).
   * par: target clear time for medal display. time: starting bomb seconds. */
  BC.STAGES = [
    { name: 'First Light',   goalWall: 0, bots: 0, par: 18, time: 30,
      ledges: [[100, S - 95, 110, 14], [S - 210, S - 95, 110, 14]], spikes: [] },
    { name: 'High Ground',   goalWall: 1, bots: 1, par: 26, time: 32,
      ledges: [[S / 2 - 55, S - 150, 110, 14]], spikes: [] },
    { name: 'Left Bank',     goalWall: 2, bots: 1, par: 28, time: 32,
      ledges: [[S / 2 - 55, S / 2 - 7, 110, 14]],
      spikes: [[S - 60, S - 12, 48, 12]] },
    { name: 'Right Bank',    goalWall: 3, bots: 2, par: 30, time: 34,
      ledges: [[60, 120, 14, 110], [S - 74, S - 230, 14, 110]],
      spikes: [[40, 0, 60, 12], [S - 100, S - 12, 60, 12]] },
    { name: 'The Gauntlet',  goalWall: 0, bots: 2, par: 36, time: 36,
      ledges: [[S / 2 - 60, 90, 120, 14], [S / 2 - 60, S - 104, 120, 14],
               [S / 2 - 7, S / 2 - 7, 14, 120]],
      spikes: [[0, S / 2 - 40, 12, 80]] },
    { name: 'Ticking Crystal Arena', goalWall: 1, bots: 3, par: 42, time: 40,
      ledges: [[S / 2 - 55, 110, 110, 14], [S / 2 - 55, S - 124, 110, 14],
               [40, S / 2 - 60, 110, 14], [S - 150, S / 2 - 60, 110, 14]],
      spikes: [[0, 60, 12, 90], [S - 12, S - 150, 12, 90],
               [80, S - 12, 70, 12]] }
  ];

  BC.MATCH_INFO = {
    solo: { title: 'Solo Survivor', blurb: 'Escape before the clock runs out. Carry the crystal into your colored goal to stop your bomb.' },
    elim: { title: 'Eliminator',    blurb: 'Score in your own goal to gain time; score in an enemy goal to drain theirs. Last one standing wins the round.' },
    ffa:  { title: 'Free-For-All',  blurb: 'You can die and come back. Score, brawl, survive — fewest deaths when the clock ends wins.' }
  };

  /* Default match configs from settings. */
  BC.matchConfig = function (mode) {
    const s = BC.store.data.settings;
    if (mode === 'elim') return { mode, bots: s.elim.bots, diff: s.elim.diff, start: s.elim.start, rounds: s.elim.rounds };
    if (mode === 'ffa')  return { mode, bots: s.ffa.bots,  diff: s.ffa.diff,  len: s.ffa.len,  ffaStart: s.ffa.ffaStart };
    return { mode };
  };
})(window.BC);
