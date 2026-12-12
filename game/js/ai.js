/* Ticking Crystal Arena — ai.js
 * Bot controller. think(p, dt) writes p.input {ax, jump}.
 * Bots path greedily: seek crystal/carrier, or when carrying, rotate the
 * chamber toward the chosen goal then walk into it. Difficulty scales
 * reaction time, speed, aim error and tackle aggression.
 */
window.BC = window.BC || {};
(function (BC) {
  'use strict';
  const U = BC.U, T = BC.T, S = BC.S, PI2 = Math.PI / 2;
  const ARROWS = BC.ARROWS;
  const ai = BC.ai = {};

  /* Choose which goal a carrier heads for (same rule as prototype):
   * bank time in your own goal when the clock is low, otherwise drain the
   * most desperate opponent. */
  function goalFor(p) {
    if (p.t < 14) return p.i;
    const o = BC.sim.players.filter(q => q !== p && q.alive)
      .sort((a, b) => a.t - b.t)[0];
    return o ? o.i : p.i;
  }

  /* Pick the live arrow pad that rotates the chamber the needed direction. */
  function padToward(dirSign) {
    const sim = BC.sim;
    let best = null, bestSy = -1e9;
    for (const a of ARROWS) {
      const s = sim.padSide(a);
      if (!s.on || Math.sign(s.sx) !== dirSign) continue;
      if (s.sy > bestSy) { bestSy = s.sy; best = a; }
    }
    return best;
  }

  ai.think = function (p, dt) {
    const sim = BC.sim, d = p.diff || BC.DIFFS.normal;
    p.aiT -= dt;
    if (p.aiT > 0) return; // hold last input between "thoughts"
    p.aiT = d.think * U.rand(0.8, 1.25);

    // stuck detection (same idea as prototype)
    p.lt += dt;
    if (p.lt > 0.25) {
      const moved = Math.hypot(p.x - p.lx, p.y - p.ly);
      p.stuckT = moved < 5 ? (p.stuckT || 0) + p.lt : 0;
      p.lx = p.x; p.ly = p.y; p.lt = 0;
    }

    const cr = sim.crystal;
    let tx, ty;

    if (p.carrying && cr.carrier === p) {
      if (sim.mode === 'solo') {
        // thief behavior: flee the player, hover far away, never approach goal
        const foe = sim.players.find(q => q.human && q.alive) || sim.players[0];
        const corners = [[30, 30], [S - 30, 30], [30, S - 30], [S - 30, S - 30]];
        let best = corners[0], bd = -1;
        for (const c of corners) {
          const dd = Math.hypot(c[0] - foe.x, c[1] - foe.y);
          if (dd > bd) { bd = dd; best = c; }
        }
        // if the foe is close, also put vertical distance between us
        tx = best[0]; ty = best[1];
        if (Math.hypot(p.x - foe.x, p.y - foe.y) < 130) {
          // run toward the corner that maximizes separation, jump if needed
          p._flee = true;
        }
      } else {
        const k = goalFor(p);
        const n = sim.turnsFor(k);
        if (n > 0) {
          // need n quarter-turns; direction sign: prototype maps
          // turnsFor 3 -> push left(-1)? In prototype: d = n===3?-1:1 using
          // shortest path count. We reproduce: choose sign by n.
          const dir = n <= 2 ? 1 : -1; // clockwise vs counter
          const pad = padToward(dir);
          if (pad) { tx = pad.x + pad.w / 2; ty = pad.y + pad.h / 2; }
          else { const g = BC.goalRect(k); tx = g.x + g.w / 2; ty = g.y + g.h / 2; }
        } else {
          const g = BC.goalRect(k);
          tx = g.x + g.w / 2; ty = g.y + g.h / 2;
        }
      }
    } else if (!cr.carrier || cr.carrier === p) {
      if (cr.respawn > 0 || cr.x === undefined) { tx = S / 2; ty = S / 2; }
      else { tx = cr.x; ty = cr.y; }
    } else {
      // crystal held by someone else: hunt the carrier to tackle
      tx = cr.carrier.x; ty = cr.carrier.y;
      // bots sometimes hang back instead of diving in
      if (Math.random() > d.tackle && Math.hypot(p.x - tx, p.y - ty) > 160) {
        tx = p.x + U.rand(-120, 120); ty = p.y + U.rand(-120, 120);
      }
    }

    // aim error
    tx += U.rand(-d.err, d.err); ty += U.rand(-d.err, d.err);

    // convert target to screen axes (same math as prototype think())
    const ang = sim.ang, c = Math.cos(ang), s = Math.sin(ang);
    const dx = tx - p.x, dy = ty - p.y;
    const along = dx * c - dy * s;
    const up = -(dx * s + dy * c);

    p.ax = Math.abs(along) > 10 ? Math.sign(along) : 0;
    p.jump = p.ground && (up > 40 && Math.abs(along) < 140 || (p.stuckT || 0) > 0.4);
    // solo thieves hop while fleeing
    if (sim.mode === 'solo' && p.carrying && p._flee) p.jump = p.ground && Math.random() < 0.4;
    p._flee = false;
    p.input = { ax: p.ax, jump: p.jump };
  };
})(window.BC);
