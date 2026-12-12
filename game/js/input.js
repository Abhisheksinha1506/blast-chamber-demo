/* Ticking Crystal Arena — input.js
 * Rebindable keyboard bindings + gamepad polling.
 * Human player slots read {ax:-1..1, jump:bool} each frame via read(slot).
 */
window.BC = window.BC || {};
(function (BC) {
  'use strict';
  const I = BC.input = { keys: new Set(), bindings: null, pads: [], padEnabled: true };

  const saved = BC.store.data || BC.store.load();
  I.bindings = Object.assign({}, BC.DEFAULT_BINDINGS, saved.bindings || {});

  I.resetBindings = function () { I.bindings = Object.assign({}, BC.DEFAULT_BINDINGS); };
  I.rebind = function (action, code) {
    I.bindings[action] = code;
    BC.store.data.bindings = I.bindings;
    BC.store.save();
  };
  // remove any other action using this code (one code = one action per player set is
  // too strict for shared keys, so only clear exact duplicates of the same slot prefix)
  I.clearConflicts = function (action, code) {
    for (const k of Object.keys(I.bindings))
      if (k !== action && I.bindings[k] === code) delete I.bindings[k];
  };

  const ACTIONS = ['p1left','p1right','p1jump','p1altleft','p1altright','p1altjump',
                   'p2left','p2right','p2jump','pause','confirm'];
  I.ACTIONS = ACTIONS;
  I.actionLabel = a => ({
    p1left:'P1 Left', p1right:'P1 Right', p1jump:'P1 Jump',
    p1altleft:'P1 Left (alt)', p1altright:'P1 Right (alt)', p1altjump:'P1 Jump (alt)',
    p2left:'P2 Left', p2right:'P2 Right', p2jump:'P2 Jump',
    pause:'Pause', confirm:'Confirm'
  })[a] || a;

  function down(code) { return code ? I.keys.has(code) : false; }

  function kbRead(slot) {
    const p = 'p' + (slot + 1);
    const ax = (down(I.bindings[p + 'right']) || down(I.bindings[p + 'altright']) ? 1 : 0)
             - (down(I.bindings[p + 'left']) || down(I.bindings[p + 'altleft']) ? 1 : 0);
    const jump = down(I.bindings[p + 'jump']) || down(I.bindings[p + 'altjump']);
    return { ax, jump, pad: false };
  }
  const DZ = 0.28;
  function padRead(pad) {
    let ax = pad.axes[0] || 0;
    if (Math.abs(ax) < DZ) ax = 0;
    const jump = !!(pad.buttons[0] && pad.buttons[0].pressed)
               || !!(pad.buttons[1] && pad.buttons[1].pressed);
    return { ax, jump: jump, pad: true };
  }

  I.pollPads = function () {
    if (!I.padEnabled || !navigator.getGamepads) { I.pads = []; return; }
    I.pads = Array.from(navigator.getGamepads()).filter(Boolean);
  };

  /* slot: 0..3 human slot. Keyboard always available; gamepad index = slot order
   * among connected pads (pad 0 -> slot 0, pad 1 -> slot 1). */
  I.read = function (slot) {
    I.pollPads();
    const pad = I.pads[slot];
    if (pad) {
      const r = padRead(pad);
      // merge keyboard too so either device works
      const k = kbRead(slot);
      return { ax: Math.abs(r.ax) > Math.abs(k.ax) ? r.ax : k.ax,
               jump: r.jump || k.jump, pad: r.pad || k.pad };
    }
    return kbRead(slot);
  };

  I.init = function () {
    addEventListener('keydown', e => {
      if (e.repeat) { if (I.capturing) e.preventDefault(); return; }
      I.keys.add(e.code);
      if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))
        e.preventDefault();
      if (I.capturing) { I.capturing(e.code); e.preventDefault(); }
    });
    addEventListener('keyup', e => I.keys.delete(e.code));
    addEventListener('blur', () => I.keys.clear());
  };

  /* Rebind UI helper: calls cb(code) on next keydown. */
  I.capture = function (cb) { I.capturing = cb; };
  I.cancelCapture = function () { I.capturing = null; };
})(window.BC);
