/* Ticking Crystal Arena — main.js
 * Boot, screen state machine, main loop, event -> audio/fx routing,
 * human input injection, pause/hit-stop/shake.
 */
window.BC = window.BC || {};
(function (BC) {
  'use strict';
  const U = BC.U, T = BC.T;

  const G = {
    screen: 'title',       // title | stages | matchcfg | howto | settings | pause | over | play
    mode: null, stageIdx: 0, cfg: null,
    hitStop: 0, timescale: 1, last: 0, acc: 0
  };
  BC.game = G;

  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');
  const uiRoot = document.getElementById('ui');
  const ui = BC.ui;
  const sim = BC.sim;
  BC.debugTimescale = 1;

  /* ---------- audio event routing ---------- */
  function drainEvents() {
    for (const e of sim.events) {
      switch (e.type) {
        case 'jump':    BC.audio.sfx('jump'); break;
        case 'land':    BC.audio.sfx('land'); break;
        case 'pickup':  BC.audio.sfx('pickup'); break;
        case 'steal':   BC.audio.sfx('steal'); break;
        case 'rotate':  BC.audio.sfx('rotate'); BC.fx.shake = Math.max(BC.fx.shake, T.shakeRot); break;
        case 'goal':
          BC.audio.sfx(e.own ? 'ownGoal' : 'denyGoal');
          BC.fx.add('goal', e.x != null ? e.x : BC.S / 2, e.y != null ? e.y : BC.S / 2,
                     BC.COLORS[e.scorer]);
          BC.fx.shake = Math.max(BC.fx.shake, e.own ? T.shakeGoal : T.shakeGoal * 1.4);
          G.hitStop = Math.max(G.hitStop, e.own ? T.hitStopGoal : T.hitStopBoom * 0.7);
          break;
        case 'boom':
          BC.audio.sfx('boom');
          BC.fx.add('boom', e.p.x, e.p.y, BC.COLORS[e.p.i]);
          BC.fx.shake = Math.max(BC.fx.shake, T.shakeBoom);
          G.hitStop = Math.max(G.hitStop, T.hitStopBoom);
          break;
        case 'tick':    BC.audio.sfx('tick'); break;
        case 'respawn': BC.audio.sfx('respawn'); break;
        case 'timeGain': BC.audio.sfx('ownGoal'); break;
        case 'timeLoss': BC.audio.sfx('denyGoal'); break;
        case 'roundEnd': BC.audio.sfx(e.winner >= 0 ? 'count' : 'ui'); break;
        case 'finish':  break; // handled by screen transition
      }
    }
    sim.events.length = 0;
  }

  /* ---------- match lifecycle ---------- */
  function humansFor(mode) {
    if (mode === 'solo') return [0];
    return BC.store.data.twoP ? [0, 1] : [0];
  }

  function startMatch(mode, cfg, stageIdx) {
    G.mode = mode; G.stageIdx = stageIdx || 0; G.cfg = cfg || null;
    sim.newMatch(mode, Object.assign({ humans: humansFor(mode) }, cfg || {}), stageIdx);
    BC.fx.reset();
    G.hitStop = 0;
    G.screen = 'play';
    ui.hide();
    BC.audio.musicStart();
    BC.audio.sfx('count');
  }

  function endMatch() {
    const res = sim.result;
    if (!res) return;
    res.mode = G.mode;
    if (res.mode === 'solo') {
      const sv = BC.store.data.solo;
      if (res.win) {
        sv.unlocked = Math.max(sv.unlocked, res.stage + 2);
        const prev = sv.best[res.stage];
        // lower timeLeft = faster clear
        if (prev == null || res.timeLeft > prev) sv.best[res.stage] = res.timeLeft;
        BC.store.save();
        BC.audio.sfx('win');
      } else BC.audio.sfx('lose');
    } else if (res.win) BC.audio.sfx('win'); else BC.audio.sfx('lose');
    G.screen = 'over';
    ui.show('over', res);
    BC.audio.musicStop();
  }

  function pause() {
    if (G.screen !== 'play') return;
    G.screen = 'pause';
    ui.show('pause');
    BC.audio.musicStop();
  }
  function resume() {
    if (G.screen !== 'pause') return;
    G.screen = 'play';
    ui.hide();
    BC.audio.musicStart();
  }
  function quitToTitle() {
    G.screen = 'title'; G.mode = null;
    ui.show('title');
    BC.audio.musicStop();
  }

  /* ---------- ui callbacks ---------- */
  BC.ui.init(uiRoot, {
    onStage: i => startMatch('solo', null, i),
    onMatch: (mode, cfg) => startMatch(mode, cfg),
    onResume: resume,
    onRestart: () => startMatch(G.mode, G.cfg, G.stageIdx),
    onQuit: quitToTitle,
    onAgain: () => startMatch(G.mode, G.cfg, G.stageIdx),
    onNextStage: () => startMatch('solo', null, G.stageIdx + 1)
  });

  /* ---------- input ---------- */
  addEventListener('keydown', e => {
    BC.audio.ensure();
    if (BC.input.capturing) return; // rebind capture handles it
    if (e.code === (BC.input.bindings.pause || 'Escape')) {
      if (G.screen === 'play') pause();
      else if (G.screen === 'pause') resume();
      e.preventDefault();
    }
    if (e.code === 'Enter' && G.screen === 'over') startMatch(G.mode, G.cfg, G.stageIdx);
  });
  addEventListener('pointerdown', () => BC.audio.ensure(), { once: false });
  BC.input.init();

  /* ---------- main loop ---------- */
  function feedInputs() {
    for (const p of sim.players) {
      if (!p.human) continue;
      if (p.inputOverride) continue; // debug/test override
      p.input = BC.input.read(p.i);
    }
  }

  function musicIntensity() {
    if (!sim.players.length) { BC.audio.setIntensity(0); return; }
    let m = 0;
    for (const p of sim.players) {
      if (!p.alive || !p.t0) continue;
      m = Math.max(m, 1 - BC.U.clamp(p.t / p.t0, 0, 1));
    }
    BC.audio.setIntensity(BC.U.clamp(m, 0, 1));
  }

  function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - G.last) / 1000 || 0.016);
    G.last = t;
    const now = performance.now();

    if (G.screen === 'play') {
      if (sim.over) {
        endMatch(); // covers sim ended by debug/test hooks too
      } else {
        feedInputs();
        if (G.hitStop > 0) {
          G.hitStop -= dt;
        } else {
          sim.update(dt * BC.debugTimescale);
          drainEvents();
        }
        musicIntensity();
      }
    } else if (G.screen === 'over' && sim.over) {
      // result screen already shown; keep rendering last frame behind overlay
    }

    if (sim.players.length) {
      BC.fx.update(dt);
      BC.render(ctx, sim, now, {});
    } else {
      // title backdrop: idle chamber render
      ctx.fillStyle = BC.PAL.ink; ctx.fillRect(0, 0, BC.W, BC.H);
    }
  }

  /* ---------- boot ---------- */
  BC.store.load();
  ui.show('title');
  requestAnimationFrame(loop);

  /* test/debug hooks */
  window.BC = BC;
  BC.debugAPI = {
    start: (mode, cfg, stage) => { startMatch(mode, cfg || {}, stage || 0); },
    state: () => ({
      screen: G.screen, mode: G.mode, over: sim.over,
      players: sim.players.map(p => ({ i: p.i, x: +p.x.toFixed(1), y: +p.y.toFixed(1),
        t: +p.t.toFixed(2), alive: p.alive, deaths: p.deaths, carrying: p.carrying,
        human: p.human, bot: p.bot })),
      crystal: sim.crystal ? { x: sim.crystal.x, y: sim.crystal.y, carrier: sim.crystal.carrier ? sim.crystal.carrier.i : null } : null,
      ang: sim.ang, round: sim.round, roundsToWin: sim.roundsToWin, scores: sim.scores.slice(), clock: sim.clock,
      result: sim.result
    }),
    step: secs => { // synchronous sim fast-forward (presentation skipped)
      const dt = 1 / 60, n = Math.round(secs / dt);
      for (let i = 0; i < n && !sim.over; i++) { sim.update(dt); }
      sim.events.length = 0;
      if (sim.over && G.screen === 'play') endMatch();
    },
    setTimescale: v => { BC.debugTimescale = v; }
  };
})(window.BC);
