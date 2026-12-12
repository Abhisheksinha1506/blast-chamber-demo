/* Ticking Crystal Arena — core.js
 * Namespace, utilities, tunables, palette, persistence.
 * Loaded first; every other file attaches to window.BC.
 * Plain scripts (no modules) so the game runs from file:// with zero build.
 */
window.BC = window.BC || {};
(function (BC) {
  'use strict';

  BC.U = {
    clamp: (v, a, b) => v < a ? a : v > b ? b : v,
    lerp: (a, b, t) => a + (b - a) * t,
    rand: (a, b) => a + Math.random() * (b - a),
    randi: (a, b) => Math.floor(BC.U.rand(a, b + 1)),
    pick: arr => arr[Math.floor(Math.random() * arr.length)],
    hyp: (x, y) => Math.hypot(x, y),
    TAU: Math.PI * 2,
    PI2: Math.PI / 2
  };

  // Logical chamber size (square). Canvas is 960x600, chamber centered.
  BC.S = 520;
  BC.W = 960;
  BC.H = 600;

  // Palette sampled from the original help screens [V: CONTEXT.md section 4]
  BC.PAL = {
    ink:   '#000301',
    rust:  '#311c04',
    rust2: '#5a3410',
    verd:  '#75967d',
    verd2: '#a9c7ae',
    glow:  '#8fe3d0',
    warn:  '#ff7a2b',
    white: '#e8f2ec'
  };
  BC.COLORS = ['#d2553a', '#e0a82e', '#3fa7a0', '#9a74d6']; // player colors

  /* Tunables — every value here is an assumption [A], not recovered data.
   * Editable live from the Debug menu; persisted only if the user saves. */
  BC.T = {
    // match rules
    start: 30,          // bomb seconds at match start (Eliminator/FFA rounds)
    bonus: 8,           // seconds added when you score in your own goal
    penalty: 8,         // seconds removed from a victim when scored against
    ffaStart: 20,       // FFA per-life bomb time
    ffaLen: 180,        // FFA match length (seconds)
    // physics
    grav: 1500,         // gravity px/s^2
    move: 1500,         // horizontal accel px/s^2
    maxv: 260,          // top run speed px/s
    jump: 620,          // jump impulse px/s
    r: 15,              // player radius
    cr: 10,             // crystal radius
    // rotation
    rotCool: 1.2,       // cooldown between pad pushes (s)
    rotTime: 0.45,      // seconds for a 90-degree rotation animation
    // combat / crystal
    stun: 0.6,          // carrier stun after being tackled
    noPick: 0.8,        // carrier can't be re-tackled for this long
    respawn: 1.5,       // FFA respawn delay (s)
    crRespawn: 1.2,     // crystal respawn delay after a goal (s)
    crNoGrab: 0.6,      // crystal can't be grabbed right after spawning (s)
    tackleR: 2,         // tackle reach = player radius * this
    // game feel
    coyote: 0.1,        // coyote time after leaving a ledge (s)
    jbuf: 0.12,         // jump input buffer (s)
    hitStopBoom: 0.09,
    hitStopGoal: 0.12,
    shakeBoom: 14,
    shakeGoal: 8,
    shakeRot: 5,
    // solo campaign
    soloBotsTime: 9999, // solo bots carry no real clock pressure
    tickBelow: 10       // bomb ticking starts under this many seconds
  };

  /* Bot difficulty presets [A] */
  BC.DIFFS = {
    easy:   { think: 0.38, speed: 0.82, err: 70,  tackle: 0.25 },
    normal: { think: 0.22, speed: 0.95, err: 34,  tackle: 0.55 },
    hard:   { think: 0.11, speed: 1.06, err: 12,  tackle: 0.9  }
  };

  /* Match settings (user-customizable) */
  BC.DEFAULT_SETTINGS = {
    elim: { bots: 3, diff: 'normal', start: 30, rounds: 2 },
    ffa:  { bots: 3, diff: 'normal', len: 180, ffaStart: 20 },
    audio: { master: 0.8, sfx: 0.9, music: 0.55 },
    gamepad: true
  };

  BC.store = {
    key: 'tickingcrystalarena.v1',
    data: null,
    load() {
      try { this.data = JSON.parse(localStorage.getItem(this.key)) || {}; }
      catch (e) { this.data = {}; }
      this.data.settings = Object.assign({}, BC.DEFAULT_SETTINGS,
        this.data.settings || {});
      // deep-merge per-mode
      for (const m of ['elim', 'ffa'])
        this.data.settings[m] = Object.assign({}, BC.DEFAULT_SETTINGS[m],
          (this.data.settings[m] || {}));
      this.data.settings.audio = Object.assign({}, BC.DEFAULT_SETTINGS.audio,
        (this.data.settings.audio || {}));
      this.data.bindings = this.data.bindings || null;
      this.data.solo = this.data.solo || { unlocked: 1, best: {} };
      this.data.debug = !!this.data.debug;
      return this.data;
    },
    save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) {} }
  };

  /* Default key bindings: action -> KeyboardEvent.code.
   * Players are slots 0..3; only slots flagged human read bindings. */
  BC.DEFAULT_BINDINGS = {
    p1left: 'KeyA', p1right: 'KeyD', p1jump: 'KeyW',
    p2left: 'ArrowLeft', p2right: 'ArrowRight', p2jump: 'ArrowUp',
    pause: 'Escape', confirm: 'Enter',
    p1altleft: 'KeyJ', p1altright: 'KeyL', p1altjump: 'Space'
  };
  // p1 jump accepts W or Space (alt bindings merged at read time).

  BC.VERSION = '1.0.0';
})(window.BC);
