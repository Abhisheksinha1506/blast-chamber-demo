/* Ticking Crystal Arena — sim.js
 * Pure game simulation. No DOM, no canvas, no timers — update(dt) only.
 * Runs in the browser (main.js drives it) and headless (tests drive it).
 *
 * Coordinate model: entities live in chamber-local space [0,S]x[0,S].
 * The chamber is drawn rotated by `ang`; `angT` is the target angle.
 * Gravity always points screen-down; gx/gy below is that vector expressed
 * in chamber coordinates. Players can only accelerate along screen-horizontal.
 */
window.BC = window.BC || {};
(function (BC) {
  'use strict';
  const U = BC.U, T = BC.T, S = BC.S, PI2 = BC.PI2 || Math.PI / 2;
  const ARROWS = BC.ARROWS, SP = BC.SP, DIFFS = BC.DIFFS;

  const sim = BC.sim = {
    mode: null, stage: null, layout: null,
    players: [], crystal: null,
    ang: 0, angT: 0, rotCool: 0, rotAnim: false,
    clock: 0, round: 1, scores: [0, 0, 0, 0],
    over: false, result: null, events: [],
    humans: [0], twoP: false
  };

  /* ---------- geometry helpers ---------- */

  // Screen-space position of a chamber point, used to tell which side of the
  // screen a wall/pad currently faces.
  function padSide(a) {
    const dx = a.x + a.w / 2 - S / 2, dy = a.y + a.h / 2 - S / 2;
    const c = Math.cos(sim.ang), s = Math.sin(sim.ang);
    const sx = dx * c - dy * s, sy = dx * s + dy * c;
    return { sx, sy, on: Math.abs(sx) > Math.abs(sy) };
  }
  sim.padSide = padSide;

  // How many 90-degree pushes to rotate goal wall k to the floor.
  // TH[k] = chamber angle at which wall k is "down".
  const TH = [0, Math.PI, -PI2, PI2];
  function turnsFor(k) {
    let n = Math.round((TH[k] - sim.angT) / PI2) % 4;
    return n < 0 ? n + 4 : n;
  }
  sim.turnsFor = turnsFor;

  function rectHit(cx, cy, r, rc) {
    const px = Math.max(rc.x, Math.min(cx, rc.x + rc.w));
    const py = Math.max(rc.y, Math.min(cy, rc.y + rc.h));
    return Math.hypot(cx - px, cy - py) < r;
  }
  sim.rectHit = rectHit;

  /* ---------- match setup ---------- */

  sim.newMatch = function (mode, cfg, stageIdx) {
    cfg = cfg || {};
    sim.mode = mode;
    sim.stage = mode === 'solo' ? BC.STAGES[stageIdx || 0] : null;
    sim.stageIdx = stageIdx || 0;
    sim.players = [];
    sim.events = [];
    sim.ang = sim.angT = 0; sim.rotCool = 0; sim.rotAnim = false;
    sim.round = 1; sim.scores = [0, 0, 0, 0];
    sim.over = false; sim.result = null;
    sim.humans = cfg.humans || [0];

    const layout = sim.layout = {
      ledges: mode === 'solo' ? sim.stage.ledges.slice()
             : [[100, S - 95, 110, 14], [S - 210, S - 95, 110, 14]],
      spikes: mode === 'solo' ? sim.stage.spikes.slice() : [],
      // active goal walls: solo -> only player's wall; elim -> alive seats;
      // ffa -> all four walls always count.
      goals: mode === 'solo' ? [sim.stage.goalWall] : [0, 1, 2, 3]
    };

    const botCount = mode === 'solo' ? sim.stage.bots : (cfg.bots != null ? cfg.bots : 3);
    const diff = DIFFS[cfg.diff] || DIFFS.normal;
    // Seats: solo = 1 player + stage bots; elim/ffa = humans + bots, max 4.
    const seats = mode === 'solo' ? 1 + botCount
      : Math.min(4, sim.humans.length + botCount);

    // Solo: the player spawns in the corner farthest from their goal wall,
    // so they can't idle in the goal. Bots keep their seat spawns.
    const CORNERS = [[40, 40], [S - 40, 40], [40, S - 40], [S - 40, S - 40]];
    let soloSpawn = SP[0];
    if (mode === 'solo') {
      const g = BC.goalRect(sim.stage.goalWall);
      const gc = { x: g.x + g.w / 2, y: g.y + g.h / 2 };
      soloSpawn = CORNERS.reduce((best, c) =>
        Math.hypot(c[0] - gc.x, c[1] - gc.y) > Math.hypot(best[0] - gc.x, best[1] - gc.y) ? c : best);
    }
    for (let i = 0; i < seats; i++) {
      const isHuman = sim.humans.includes(i);
      const bot = !isHuman;
      if (mode === 'solo' && i > botCount) break;
      const [sx, sy] = (mode === 'solo' && i === 0) ? soloSpawn : SP[i];
      sim.players.push({
        i, x: sx, y: sy, vx: 0, vy: 0,
        r: T.r, human: isHuman, bot,
        diff: bot ? diff : null,
        alive: true, deaths: 0,
        t: mode === 'ffa' ? (cfg.ffaStart || T.ffaStart)
           : mode === 'solo' ? (i === 0 ? sim.stage.time : T.soloBotsTime)
           : (cfg.start || T.start),
        t0: 0,
        stun: 0, noPick: 0, tkl: 0, respawn: 0, spawnProt: 0.8,
        coyote: 0, jbuf: 0, ground: false, wasGround: false,
        ax: 0, jump: false, input: { ax: 0, jump: false },
        aiT: 0, stuckT: 0, lx: sx, ly: sy, lt: 0,
        tickSec: -1, carrying: false
      });
    }

    for (const p of sim.players) p.t0 = p.t;
    sim.clock = mode === 'ffa' ? (cfg.len || T.ffaLen) : 0;
    sim.roundsToWin = cfg.rounds || 2;
    sim.cfgStart = cfg.start || T.start;
    sim.ffaStart = cfg.ffaStart || T.ffaStart;
    sim.spawnCrystal();
    return sim;
  };

  sim.spawnCrystal = function () {
    sim.crystal = {
      x: S / 2 + U.rand(-40, 40), y: S / 2 - 40,
      vx: U.rand(-80, 80), vy: -120,
      carrier: null, noGrab: T.crNoGrab, respawn: 0, ground: false
    };
  };

  /* ---------- physics ---------- */

  function contact(e, nx, ny, pen, b) {
    e.x += nx * pen; e.y += ny * pen;
    const vn = e.vx * nx + e.vy * ny;
    if (vn < 0) { const k = 1 + b; e.vx -= k * vn * nx; e.vy -= k * vn * ny; }
    // "down" in screen space = (sin a, cos a); if contact normal opposes it,
    // we landed on something.
    const g = sim._g || { x: 0, y: 1 };
    if (-(nx * g.x + ny * g.y) > 0.7) e.ground = true;
  }

  function integrate(e, r, b, dt) {
    e.ground = false;
    e.x += e.vx * dt; e.y += e.vy * dt;
    const ledges = sim.layout.ledges;
    if (e.x < r) contact(e, 1, 0, r - e.x, b);
    if (e.x > S - r) contact(e, -1, 0, e.x - (S - r), b);
    if (e.y < r) contact(e, 0, 1, r - e.y, b);
    if (e.y > S - r) contact(e, 0, -1, e.y - (S - r), b);
    for (const l of ledges) {
      const px = Math.max(l[0], Math.min(e.x, l[0] + l[2]));
      const py = Math.max(l[1], Math.min(e.y, l[1] + l[3]));
      let dx = e.x - px, dy = e.y - py, d = Math.hypot(dx, dy);
      if (d < r) {
        if (d < 1e-6) { dx = 0; dy = -1; d = 0; } else { dx /= d; dy /= d; }
        contact(e, dx, dy, r - d, b);
      }
    }
  }
  sim.integrate = integrate;

  /* ---------- combat / crystal ---------- */

  function boom(p) {
    if (!p.alive) return;
    p.alive = false; p.deaths++;
    p.carrying = false;
    if (sim.crystal && sim.crystal.carrier === p) sim.crystal.carrier = null;
    sim.events.push({ type: 'boom', p });
    if (sim.mode === 'solo') {
      if (p.bot) { p.respawn = T.respawn; return; }
      return finish({ win: false, reason: 'boom', stage: sim.stageIdx });
    }
    if (sim.mode === 'ffa') { p.respawn = T.respawn; return; }
    const live = sim.players.filter(q => q.alive);
    if (live.length <= 1) roundEnd(live[0] ? live[0].i : -1);
  }

  /* Eliminator round resolution: winner banks a round point; first to
   * roundsToWin takes the match. Draw (everyone blew) replays the round. */
  function roundEnd(winner) {
    sim.events.push({ type: 'roundEnd', winner, round: sim.round });
    if (winner >= 0) sim.scores[winner]++;
    if (winner >= 0 && sim.scores[winner] >= sim.roundsToWin) {
      finish({ win: true, winner, scores: sim.scores.slice(), mode: 'elim' });
      return;
    }
    sim.round++;
    for (const p of sim.players) {
      Object.assign(p, {
        alive: true, t: sim.cfgStart, t0: sim.cfgStart, x: SP[p.i][0], y: SP[p.i][1],
        vx: 0, vy: 0, stun: 0, noPick: 0, tkl: 0, respawn: 0,
        coyote: 0, jbuf: 0, ground: false, carrying: false,
        input: { ax: 0, jump: false }, inputOverride: null,
        aiT: 0, stuckT: 0, lx: SP[p.i][0], ly: SP[p.i][1], lt: 0,
        tickSec: -1, spawnProt: 0.8
      });
    }
    sim.spawnCrystal();
  }

  function finish(result) {
    if (sim.over) return;
    sim.over = true; sim.result = result;
    sim.events.push({ type: 'finish', result });
  }

  function score(c, k) {
    const cr = sim.crystal;
    sim.events.push({ type: 'goal', scorer: c.i, wall: k, own: k === c.i, x: c.x, y: c.y });
    if (sim.mode === 'solo') {
      // only the player's own goal ends the stage; a bot scoring just
      // respawns the crystal (bots have no clock and no goal of their own).
      if (c.i === 0)
        return finish({ win: true, timeLeft: c.t, stage: sim.stageIdx, par: sim.stage.par });
      cr.carrier = null; c.carrying = false;
      cr.respawn = T.crRespawn; cr.x = cr.y = -999;
      return;
    }
    const g = sim.players[k];
    if (!g) return; // wall with no seated player (variable player counts)
    if (k === c.i) { c.t += T.bonus; sim.events.push({ type: 'timeGain', p: c }); }
    else {
      g.t -= T.penalty;
      sim.events.push({ type: 'timeLoss', p: g });
      if (g.t <= 0 && g.alive) boom(g);
    }
    // If the penalty blast ended the round, sim.crystal is already a fresh
    // object — don't park it. Only recycle the crystal we actually scored with.
    if (sim.crystal === cr) {
      cr.carrier = null; c.carrying = false;
      cr.respawn = T.crRespawn; cr.x = cr.y = -999;
    }
  }

  /* pickGoal: own goal when clock is low (bank time), else the most
   * desperate opponent's goal (deny them). Same heuristic as the prototype. */
  function pickGoal(p) {
    if (p.t < 14) return p.i;
    const o = sim.players.filter(q => q !== p && q.alive)
      .sort((a, b) => a.t - b.t)[0];
    return o ? o.i : p.i;
  }
  sim.pickGoal = pickGoal;

  /* ---------- per-player update ---------- */

  function updatePlayer(p, dt) {
    if (!p.alive) {
      if (p.respawn > 0 && (p.respawn -= dt) <= 0) {
        Object.assign(p, { alive: true, t: sim.mode === 'ffa' ? sim.ffaStart : sim.mode === 'solo' ? T.soloBotsTime : sim.cfgStart,
          x: SP[p.i][0], y: SP[p.i][1], vx: 0, vy: 0, stun: 0, spawnProt: 0.8 });
        p.t0 = p.t;
        sim.events.push({ type: 'respawn', p });
      }
      return;
    }
    p.spawnProt = Math.max(0, p.spawnProt - dt);
    p.stun = Math.max(0, p.stun - dt);
    p.noPick = Math.max(0, p.noPick - dt);
    p.tkl = Math.max(0, p.tkl - dt);
    p.coyote = Math.max(0, p.coyote - dt);
    p.jbuf = Math.max(0, p.jbuf - dt);

    // input
    if (p.human) {
      const inp = p.inputOverride || p.input || { ax: 0, jump: false };
      p.ax = BC.U.clamp(inp.ax, -1, 1);
      const j = !!inp.jump;
      if (j && !p.jumpHeld) p.jbuf = T.jbuf; // rising edge only: no auto-bhop
      p.jumpHeld = j;
    } else if (p.bot) {
      BC.ai.think(p, dt);
    }

    // bomb clock (every mode; solo bots carry a dummy huge clock)
    const prev = p.t;
    p.t -= dt;
    if (p.t < T.tickBelow && Math.floor(prev) !== Math.floor(p.t))
      sim.events.push({ type: 'tick', p });
    if (p.t <= 0) { p.t = 0; boom(p); return; }

    // physics in screen-aligned axes projected into chamber space
    const g = sim._g, r = sim._r;
    const ax = p.stun > 0 ? 0 : p.ax;
    const spMul = p.bot && p.diff ? p.diff.speed : 1;
    p.vx += (g.x * T.grav + r.x * ax * T.move * spMul) * dt;
    p.vy += (g.y * T.grav + r.y * ax * T.move * spMul) * dt;
    let vr = p.vx * r.x + p.vy * r.y;
    if (!ax) vr *= Math.pow(0.002, dt);
    vr = BC.U.clamp(vr, -T.maxv * spMul, T.maxv * spMul);
    const vg = p.vx * g.x + p.vy * g.y;
    p.vx = r.x * vr + g.x * vg;
    p.vy = r.y * vr + g.y * vg;

    // jumping: buffer + coyote time
    if (p.jbuf > 0 && (p.ground || p.coyote > 0) && p.stun <= 0) {
      const vAlong = p.vx * g.x + p.vy * g.y;
      p.vx -= g.x * (T.jump + vAlong);
      p.vy -= g.y * (T.jump + vAlong);
      p.ground = false; p.coyote = 0; p.jbuf = 0;
      sim.events.push({ type: 'jump', p });
    }
    const wasGround = p.ground;
    integrate(p, T.r, 0, dt);
    if (!wasGround && p.ground) sim.events.push({ type: 'land', p });
    if (p.ground) p.coyote = T.coyote;

    // rotation pads: only while chamber is settled
    if (sim.rotCool <= 0 && !sim.rotAnim)
      for (const a of ARROWS) {
        const s = padSide(a);
        if (s.on && rectHit(p.x, p.y, T.r, a)) {
          sim.angT += Math.sign(s.sx) * PI2;
          sim.rotCool = T.rotCool; sim.rotAnim = true;
          sim.events.push({ type: 'rotate' });
          break;
        }
      }

    // spikes
    if (p.spawnProt <= 0)
      for (const sp of sim.layout.spikes)
        if (rectHit(p.x, p.y, T.r * 0.8, { x: sp[0], y: sp[1], w: sp[2], h: sp[3] })) { boom(p); return; }
  }

  /* ---------- crystal ---------- */

  function updateCrystal(dt) {
    const cr = sim.crystal;
    if (cr.respawn > 0) {
      cr.respawn -= dt;
      if (cr.respawn <= 0) sim.spawnCrystal();
      return;
    }
    if (cr.carrier) {
      const c = cr.carrier, g = sim._g;
      cr.x = c.x - g.x * (T.r + T.cr + 2);
      cr.y = c.y - g.y * (T.r + T.cr + 2);
      cr.vx = cr.vy = 0;
      return;
    }
    cr.noGrab = Math.max(0, cr.noGrab - dt);
    const g = sim._g;
    cr.vx += g.x * T.grav * dt;
    cr.vy += g.y * T.grav * dt;
    integrate(cr, T.cr, 0.5, dt);
  }

  function crystalCombat() {
    const cr = sim.crystal;
    if (cr.respawn > 0 || !cr.x) return;
    for (const p of sim.players) {
      if (!p.alive || p.stun > 0) continue;
      if (!cr.carrier && cr.noGrab <= 0 && p.noPick <= 0 &&
          Math.hypot(p.x - cr.x, p.y - cr.y) < T.r + T.cr) {
        cr.carrier = p; p.carrying = true;
        sim.events.push({ type: 'pickup', p });
        break;
      } else if (cr.carrier && cr.carrier !== p && p.tkl <= 0 &&
                 Math.hypot(p.x - cr.carrier.x, p.y - cr.carrier.y) < T.r * 2) {
        const o = cr.carrier;
        o.stun = T.stun; o.noPick = T.noPick; o.carrying = false;
        p.tkl = 0.5; cr.carrier = p; p.carrying = true;
        sim.events.push({ type: 'steal', p, from: o });
        break;
      }
    }
    // goal check
    const c = cr.carrier;
    if (c) {
      for (const k of sim.layout.goals) {
        const active = sim.mode === 'solo' ? true
          : !!sim.players[k] && (sim.mode === 'ffa' || sim.players[k].alive);
        if (!active) continue;
        if (rectHit(c.x, c.y, T.r, BC.goalRect(k))) { score(c, k); break; }
      }
    }
  }

  /* ---------- main update ---------- */

  sim.update = function (dt) {
    if (sim.over) return;
    // rotation animation
    const sa = Math.sign(sim.angT - sim.ang);
    if (sa) {
      const st = PI2 / T.rotTime * dt;
      sim.ang = Math.abs(sim.angT - sim.ang) < st ? sim.angT : sim.ang + sa * st;
      if (sim.ang === sim.angT) sim.rotAnim = false;
    } else sim.rotAnim = false;
    sim.rotCool = Math.max(0, sim.rotCool - dt);

    const s = Math.sin(sim.ang), c = Math.cos(sim.ang);
    sim._g = { x: s, y: c };          // screen-down in chamber coords
    sim._r = { x: c, y: -s };         // screen-right in chamber coords

    for (const p of sim.players) updatePlayer(p, dt);
    if (sim.over) return;
    updateCrystal(dt);
    if (!sim.over) crystalCombat();

    if (sim.mode === 'ffa' && !sim.over) {
      sim.clock -= dt;
      if (sim.clock <= 0) {
        sim.clock = 0;
        const m = Math.min(...sim.players.map(p => p.deaths));
        const w = sim.players.filter(p => p.deaths === m);
        finish({ win: true, winners: w.map(p => p.i), deaths: m, draw: w.length > 1 });
      }
    }
    // eliminator round resolution is inside boom(); nothing else needed.
  };

  /* Headless fast-forward for tests: run n seconds of sim at fixed step. */
  sim.runSeconds = function (secs, dt) {
    dt = dt || 1 / 60;
    const steps = Math.round(secs / dt);
    for (let i = 0; i < steps && !sim.over; i++) {
      sim.update(dt);
      if (sim.events.length > 4000) sim.events.length = 0;
    }
    sim.events.length = 0;
  };

  /* ---------- debug / test API ---------- */
  sim.debug = {
    get p0() { return sim.players[0]; },
    get cr() { return sim.crystal; },
    giveCrystal(i) {
      const p = sim.players[i];
      if (!p || !p.alive) return false;
      if (sim.crystal.carrier) sim.crystal.carrier.carrying = false;
      sim.crystal.carrier = p; p.carrying = true; p.noPick = 0;
      return true;
    },
    teleport(i, x, y) { const p = sim.players[i]; if (p) { p.x = x; p.y = y; p.vx = p.vy = 0; } },
    setTime(i, t) { const p = sim.players[i]; if (p) p.t = t; },
    forceRotate(dir) { sim.angT += (dir || 1) * PI2; sim.rotAnim = true; },
    kill(i) { const p = sim.players[i]; if (p && p.alive) boom(p); },
    setInput(i, ax, jump) {
      const p = sim.players[i];
      if (!p) return;
      p.inputOverride = { ax, jump: !!jump };
    },
    clearInput(i) { const p = sim.players[i]; if (p) p.inputOverride = null; }
  };
})(window.BC);
