/* Ticking Crystal Arena — ui.js
 * DOM overlay screens: title, stage select, match config, how-to-play,
 * settings (audio, bindings, gamepad, debug), pause, game over.
 * Canvas only renders gameplay + HUD; menus are DOM for accessibility.
 */
window.BC = window.BC || {};
(function (BC) {
  'use strict';
  const U = BC.U;
  const ui = BC.ui = { screen: 'boot', el: null, cb: {} };

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  ui.init = function (root, cb) {
    ui.el = root; ui.cb = cb || {};
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      BC.audio.ensure(); BC.audio.sfx('ui');
      ui.act(b.dataset.act, b.dataset.arg, b);
    });
  };

  ui.act = function (act, arg, btn) {
    const cb = ui.cb;
    switch (act) {
      case 'solo':      ui.show('stages'); break;
      case 'stage':     cb.onStage && cb.onStage(+arg); break;
      case 'elim':
      case 'ffa':       ui.show('matchcfg', act); break;
      case 'startmatch':cb.onMatch && cb.onMatch(arg, ui._cfg); break;
      case 'howto':     ui.show('howto'); break;
      case 'settings':
        ui._back = ui.screen === 'pause' ? 'pause' : 'title';
        ui.show('settings'); break;
      case 'debug':     ui.show('debug'); break;
      case 'back':      ui.show(ui._back || 'title'); break;
      case 'title':     ui.show('title'); break;
      case 'resume':    cb.onResume && cb.onResume(); break;
      case 'restart':   cb.onRestart && cb.onRestart(); break;
      case 'quit':      cb.onQuit && cb.onQuit(); break;
      case 'again':     cb.onAgain && cb.onAgain(); break;
      case 'nextstage': cb.onNextStage && cb.onNextStage(); break;
      case 'rebind':    ui.startRebind(btn, arg); break;
      case 'dbgToggle': ui.toggleDebug(); break;
      case 'resetSave': if (confirm('Erase all Ticking Crystal Arena save data?')) { localStorage.removeItem(BC.store.key); location.reload(); } break;
    }
  };

  ui.show = function (name, arg) {
    ui.screen = name; ui._arg = arg;
    const r = ui.el;
    r.innerHTML = '';
    r.className = 'screen show';
    const fn = SCREENS[name];
    if (fn) fn(r, arg);
    BC.audio.sfx('ui');
  };
  ui.hide = function () { ui.el.className = 'screen'; ui.el.innerHTML = ''; ui.screen = 'none'; };

  function head(html) { return `<div class="panel"><h1>Ticking Crystal Arena</h1>${html}</div>`; }
  function btn(act, arg, label, sub) {
    return `<button class="mbtn" data-act="${act}" ${arg != null ? `data-arg="${arg}"` : ''}>${label}${sub ? `<small>${sub}</small>` : ''}</button>`;
  }

  /* ---------------- screens ---------------- */

  const SCREENS = {};

  SCREENS.title = function (r) {
    const two = BC.store.data.twoP;
    r.innerHTML = head(`
      <p class="tag">A timebomb is strapped to you. Grab the crystal, rotate the chamber,
      and score in a colored goal before the clock runs out.</p>
      ${btn('solo', null, 'Solo Survivor', 'Campaign: 6 stages, escalating layouts and thieves')}
      ${btn('elim', null, 'Eliminator', 'Your goal adds time, theirs removes it. Last one standing.')}
      ${btn('ffa', null, 'Free-For-All', 'Die and return. Fewest deaths when the clock ends wins.')}
      ${btn('howto', null, 'How to Play', 'Rules, controls and chamber rotation explained')}
      ${btn('settings', null, 'Settings', 'Audio, controls, gamepad and debug tools')}
      <button class="mbtn small" data-act="twoP">Second player: ${two ? 'ON' : 'off'}<small>P1 keyboard left · P2 keyboard right / gamepads</small></button>
    `);
    r.querySelector('[data-act="twoP"]').addEventListener('click', e => {
      e.stopPropagation();
      BC.store.data.twoP = !BC.store.data.twoP; BC.store.save();
      BC.audio.sfx('ui'); ui.show('title');
    });
  };

  SCREENS.stages = function (r) {
    const sv = BC.store.data.solo;
    const cards = BC.STAGES.map((s, i) => {
      const locked = i + 1 > sv.unlocked;
      const best = sv.best[i];
      return `<button class="stage ${locked ? 'locked' : ''}" data-act="stage" data-arg="${i}" ${locked ? 'disabled' : ''}>
        <b>${i + 1}. ${esc(s.name)}</b>
        <small>${BC.WALL_NAMES[s.goalWall]} goal · ${s.bots} bot${s.bots === 1 ? '' : 's'} · par ${s.par}s${s.spikes.length ? ' · spikes' : ''}</small>
        <small class="best">${locked ? 'locked' : best != null ? `best ${best.toFixed(1)}s` : 'unplayed'}</small>
      </button>`;
    }).join('');
    r.innerHTML = head(`<p class="tag">Solo Survivor — reach your goal before the bomb detonates. Thieves will try to steal the crystal.</p><div class="grid">${cards}</div>${btn('back', null, '← Back')}`);
    ui._back = 'title';
  };

  SCREENS.matchcfg = function (r, mode) {
    const s = BC.store.data.settings[mode];
    const isElim = mode === 'elim';
    ui._cfg = isElim
      ? { bots: s.bots, diff: s.diff, start: s.start, rounds: s.rounds }
      : { bots: s.bots, diff: s.diff, len: s.len, ffaStart: s.ffaStart };
    const opts = (vals, cur, key) => vals.map(v =>
      `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${v}</option>`).join('');
    r.innerHTML = head(`
      <p class="tag">${esc(BC.MATCH_INFO[mode].blurb)}</p>
      <div class="cfg">
        <label>Bot opponents <select id="cfgBots">${opts([0,1,2,3], s.bots)}</select></label>
        <label>Bot difficulty <select id="cfgDiff">
          ${['easy','normal','hard'].map(d => `<option ${d === s.diff ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
        ${isElim ? `
          <label>Starting bomb (s) <select id="cfgStart">${opts([15,20,25,30,45,60], s.start)}</select></label>
          <label>Rounds to win <select id="cfgRounds">${opts([1,2,3], s.rounds)}</select></label>` : `
          <label>Match length (s) <select id="cfgLen">${opts([60,120,180,300], s.len)}</select></label>
          <label>Bomb per life (s) <select id="cfgFfaStart">${opts([10,15,20,30], s.ffaStart)}</select></label>`}
      </div>
      ${btn('startmatch', mode, 'Start Match')}
      ${btn('back', null, '← Back')}
    `);
    ui._back = 'title';
    const grab = () => {
      const g = id => +r.querySelector('#' + id).value;
      const diff = r.querySelector('#cfgDiff').value;
      ui._cfg = isElim
        ? { bots: g('cfgBots'), diff, start: g('cfgStart'), rounds: g('cfgRounds') }
        : { bots: g('cfgBots'), diff, len: g('cfgLen'), ffaStart: g('cfgFfaStart') };
      // persist
      Object.assign(BC.store.data.settings[mode], ui._cfg);
      BC.store.save();
    };
    r.querySelectorAll('select').forEach(s => s.addEventListener('change', grab));
    grab();
  };

  SCREENS.howto = function (r) {
    const twoP = BC.store.data.twoP;
    r.innerHTML = head(`
      <div class="scroll">
      <h2>The situation</h2>
      <p>You have a <b>timebomb strapped to your body</b>. A glowing crystal sits in a riveted
      chamber. Push the <b>flashing arrow pads</b> on the side walls to rotate the chamber —
      the crystal, you, and gravity all turn with it. Carry the crystal into a
      <b>colored goal</b> to score.</p>
      <h2>Solo Survivor</h2>
      <p>One stage at a time. Grab the crystal and put it in <b>your</b> colored goal before
      your clock hits zero. Bot thieves will steal the crystal and run — tackle them to
      take it back. Six stages, each harder than the last.</p>
      <h2>Eliminator</h2>
      <p>Up to four players, bots fill the empty seats. Scoring in <b>your own</b> goal adds
      time to your bomb; scoring in an <b>enemy's</b> goal removes time from them. When a
      bomb blows, that player is out. Last one standing wins the round; first to the
      round limit wins the match.</p>
      <h2>Free-For-All</h2>
      <p>Same crystal and goal rules, but you respawn after blowing up. The player with the
      <b>fewest deaths</b> when the clock ends wins.</p>
      <h2>Controls</h2>
      <p><b>Player 1:</b> A/D move · W or Space jump (arrow keys also work in solo)<br>
      <b>Player 2:</b> arrow keys (enable "Second player" on the title screen)<br>
      <b>Gamepads:</b> left stick / d-pad to move · A or B to jump<br>
      Rotate the chamber by walking into the flashing arrow pads on the side walls.
      <b>Esc</b> pauses · <b>Enter</b> confirms.</p>
      <h2>Tackling</h2>
      <p>Bump a crystal carrier to stun them and steal the crystal. Carriers can't be
      re-tackled for a moment — keep moving.</p>
      <p class="dim">Rules verified from the original game's help screens
      (reference/original). Everything else — layouts, timings, AI — is original to this
      prototype; see docs/CONTEXT.md.</p>
      </div>
      ${btn('back', null, '← Back')}
    `);
    ui._back = 'title';
  };

  SCREENS.settings = function (r) {
    const d = BC.store.data;
    const vol = (label, key) => `
      <label class="vol">${label}
        <input type="range" min="0" max="1" step="0.05" value="${d.settings.audio[key]}" data-vol="${key}">
        <span>${Math.round(d.settings.audio[key] * 100)}%</span></label>`;
    r.innerHTML = head(`
      <div class="scroll">
      <h2>Audio</h2>
      ${vol('Master', 'master')}${vol('Sound FX', 'sfx')}${vol('Music', 'music')}
      <label class="chk"><input type="checkbox" id="padEn" ${d.settings.gamepad ? 'checked' : ''}> Gamepad support</label>
      <h2>Keyboard bindings</h2>
      <p class="dim">Click a binding, then press the new key. P1 jump accepts two keys.</p>
      <div id="binds"></div>
      <h2>Debug</h2>
      <label class="chk"><input type="checkbox" id="dbgEn" ${d.debug ? 'checked' : ''}> Enable debug tools (live tunables, F-key assists)</label>
      <h2>Save data</h2>
      ${btn('resetSave', null, 'Erase save data', 'progress, best times, settings')}
      </div>
      ${btn('back', null, '← Back')}
    `);

    // volume sliders
    r.querySelectorAll('[data-vol]').forEach(inp => {
      inp.addEventListener('input', () => {
        d.settings.audio[inp.dataset.vol] = +inp.value;
        inp.nextElementSibling.textContent = Math.round(inp.value * 100) + '%';
        BC.audio.ensure(); BC.audio.setVolumes(d.settings.audio); BC.store.save();
      });
    });
    r.querySelector('#padEn').addEventListener('change', e => {
      d.settings.gamepad = e.target.checked; BC.input.padEnabled = e.target.checked; BC.store.save();
    });
    BC.input.padEnabled = d.settings.gamepad;
    r.querySelector('#dbgEn').addEventListener('change', e => { d.debug = e.target.checked; BC.store.save(); });

    // bindings table
    const host = r.querySelector('#binds');
    host.innerHTML = BC.input.ACTIONS.map(a => `
      <div class="bind"><span>${esc(BC.input.actionLabel(a))}</span>
      <button data-act="rebind" data-arg="${a}">${esc(BC.input.bindings[a] || '—')}</button></div>`).join('');
  };

  ui.startRebind = function (btn, action) {
    btn.textContent = 'press a key…'; btn.classList.add('capturing');
    BC.input.capture(code => {
      if (code === 'Escape') { ui.show('settings'); return; }
      BC.input.rebind(action, code);
      BC.audio.sfx('ui'); ui.show('settings');
    });
  };

  /* Pause overlay (during play) */
  SCREENS.pause = function (r) {
    const dbg = BC.store.data.debug;
    r.innerHTML = head(`
      <p class="tag">Paused</p>
      ${btn('resume', null, 'Resume')}
      ${btn('restart', null, 'Restart')}
      ${btn('settings', null, 'Settings')}
      ${dbg ? btn('debug', null, 'Debug tools') : ''}
      ${btn('quit', null, 'Quit to title')}
    `);
    ui._back = 'pause';
  };

  /* Debug panel — live tunables */
  SCREENS.debug = function (r) {
    const rows = Object.keys(BC.T).map(k => {
      const v = BC.T[k];
      if (typeof v !== 'number') return '';
      return `<label class="vol">${esc(k)} <input type="range" step="any" value="${v}" data-t="${k}"><span>${(+v).toFixed(2)}</span></label>`;
    }).join('');
    r.innerHTML = head(`
      <div class="scroll"><h2>Live tunables</h2>
      <p class="dim">Section-5 assumptions from docs/CONTEXT.md. Changes apply instantly; they are not saved.</p>
      ${rows}
      <div class="dbgbtns">
        ${btn('dbgGive', null, 'Give P1 crystal')}
        ${btn('dbgKill', null, 'Kill P1')}
        ${btn('dbgRotate', null, 'Rotate chamber')}
        ${btn('dbgTimescale', null, 'Timescale: ' + (BC.debugTimescale || 1) + '×')}
      </div>
      </div>
      ${btn('back', null, '← Back')}
    `);
    ui._back = 'pause';
    r.querySelectorAll('[data-t]').forEach(inp => {
      inp.addEventListener('input', () => {
        BC.T[inp.dataset.t] = +inp.value;
        inp.nextElementSibling.textContent = (+inp.value).toFixed(2);
      });
    });
  };
  ui.actDbg = function (act) {
    const d = BC.sim.debug;
    if (act === 'dbgGive') d.giveCrystal(0);
    if (act === 'dbgKill') d.kill(0);
    if (act === 'dbgRotate') d.forceRotate(1);
    if (act === 'dbgTimescale') {
      BC.debugTimescale = BC.debugTimescale === 1 ? 4 : BC.debugTimescale === 4 ? 8 : 1;
      BC.ui.show('debug');
    }
  };

  /* Game-over panel */
  SCREENS.over = function (r, res) {
    let title = 'Game Over', sub = '';
    if (res.mode === 'solo') {
      title = res.win ? 'Stage Clear!' : 'The Chamber Wins';
      sub = res.win
        ? `Escaped with ${res.timeLeft.toFixed(1)}s left${res.timeLeft <= res.par ? ' — under par!' : ''}`
        : 'Your bomb detonated.';
    } else if (res.mode === 'elim') {
      const names = ['P1', 'P2', 'P3', 'P4'];
      title = res.winner >= 0 ? `${names[res.winner]} wins the match!` : 'Match drawn';
      sub = `Rounds: ${res.scores.map((s, i) => `${names[i]} ${s}`).join(' · ')}`;
    } else {
      title = res.draw ? 'Dead heat!' : `P${res.winners[0] + 1} wins!`;
      sub = `Fewest deaths: ${res.deaths} — ${res.winners.map(w => 'P' + (w + 1)).join(', ')}`;
    }
    const showNext = res.mode === 'solo' && res.win && res.stage + 1 < BC.STAGES.length &&
      BC.store.data.solo.unlocked > res.stage + 1;
    r.innerHTML = head(`
      <h2 class="result">${esc(title)}</h2><p class="tag">${esc(sub)}</p>
      ${btn('again', null, res.mode === 'solo' ? 'Retry stage' : 'Rematch')}
      ${showNext ? btn('nextstage', null, 'Next stage →') : ''}
      ${btn('title', null, 'Main menu')}
    `);
    ui._back = 'title';
  };

  // route debug-button acts
  const _act = ui.act;
  ui.act = function (act, arg, btn) {
    if (act.startsWith('dbg') && act !== 'dbgToggle') { ui.actDbg(act); return; }
    _act(act, arg, btn);
  };
})(window.BC);
