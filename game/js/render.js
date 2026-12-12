/* Ticking Crystal Arena — render.js
 * Canvas renderer + particle effects. DOM-free except the canvas context
 * passed in. Reads BC.sim state; never mutates it.
 */
window.BC = window.BC || {};
(function (BC) {
  'use strict';
  const U = BC.U, T = BC.T, S = BC.S, W = BC.W, H = BC.H, PI2 = Math.PI / 2;
  const PAL = BC.PAL, COL = BC.COLORS;

  /* ---------- particles / screen shake ---------- */
  const fx = BC.fx = { parts: [], shake: 0, flash: 0 };
  fx.reset = function () { fx.parts.length = 0; fx.shake = 0; fx.flash = 0; };
  fx.add = function (type, x, y, c) {
    const n = type === 'boom' ? 26 : type === 'goal' ? 30 : type === 'rotate' ? 10 : 8;
    for (let i = 0; i < n; i++) {
      const a = U.rand(0, U.TAU), sp = U.rand(40, type === 'boom' ? 320 : 200);
      fx.parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (type === 'goal' ? 60 : 0),
        t: 0, life: U.rand(0.35, type === 'boom' ? 0.9 : 0.6),
        c: c || PAL.verd2, size: U.rand(2, type === 'boom' ? 6 : 4),
        grav: type === 'boom' ? 500 : 200
      });
    }
  };
  fx.update = function (dt) {
    fx.shake = Math.max(0, fx.shake - dt * 40);
    fx.flash = Math.max(0, fx.flash - dt * 3);
    for (const p of fx.parts) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt;
    }
    fx.parts = fx.parts.filter(p => p.t < p.life);
  };
  fx.draw = function (ctx) {
    for (const p of fx.parts) {
      ctx.globalAlpha = 1 - p.t / p.life;
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  };

  /* ---------- chamber-space helpers ---------- */
  function padSide(a, ang) {
    const dx = a.x + a.w / 2 - S / 2, dy = a.y + a.h / 2 - S / 2;
    const c = Math.cos(ang), s = Math.sin(ang);
    const sx = dx * c - dy * s, sy = dx * s + dy * c;
    return { sx, sy, on: Math.abs(sx) > Math.abs(sy) };
  }

  function drawChamber(ctx, sim, now) {
    const ang = sim.ang;
    // metal backplate with subtle vertical gradient
    const gr = ctx.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, '#241505'); gr.addColorStop(0.5, PAL.rust); gr.addColorStop(1, '#1c1004');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, S, S);
    // plate seams
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * S / 4, 0); ctx.lineTo(i * S / 4, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * S / 4); ctx.lineTo(S, i * S / 4); ctx.stroke();
    }
    // rivets
    ctx.fillStyle = 'rgba(169,199,174,0.25)';
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
      if ((i + j) % 2) continue;
      ctx.beginPath(); ctx.arc(i * S / 4 + 8, j * S / 4 + 8, 2.5, 0, 7); ctx.fill();
    }

    // ledges
    ctx.fillStyle = PAL.rust2;
    for (const l of sim.layout.ledges) {
      ctx.fillRect(l[0], l[1], l[2], l[3]);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(l[0], l[1] + l[3] - 4, l[2], 4);
      ctx.fillStyle = PAL.rust2;
    }
    // spikes
    for (const sp of sim.layout.spikes) {
      ctx.fillStyle = '#c8d6c9';
      const horizontal = sp[3] <= 14; // thin dimension -> wall-mounted strip
      const len = horizontal ? sp[2] : sp[3];
      const thick = horizontal ? sp[3] : sp[2];
      const n = Math.floor(len / 14);
      for (let i = 0; i < n; i++) {
        const o = i * 14;
        ctx.beginPath();
        if (horizontal) {
          const dir = sp[1] + sp[3] / 2 > S / 2 ? -1 : 1; // point toward chamber center
          ctx.moveTo(sp[0] + o, sp[1] + (dir < 0 ? sp[3] : 0));
          ctx.lineTo(sp[0] + o + 7, sp[1] + sp[3] / 2 + dir * 8);
          ctx.lineTo(sp[0] + o + 14, sp[1] + (dir < 0 ? sp[3] : 0));
        } else {
          const dir = sp[0] + sp[2] / 2 > S / 2 ? -1 : 1;
          ctx.moveTo(sp[0] + (dir < 0 ? sp[2] : 0), sp[1] + o);
          ctx.lineTo(sp[0] + sp[2] / 2 + dir * 8, sp[1] + o + 7);
          ctx.lineTo(sp[0] + (dir < 0 ? sp[2] : 0), sp[1] + o + 14);
        }
        ctx.fill();
      }
    }

    // walls
    ctx.lineWidth = 8; ctx.strokeStyle = PAL.verd;
    ctx.strokeRect(4, 4, S - 8, S - 8);
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.strokeRect(10, 10, S - 20, S - 20);

    // goals
    sim.layout.goals.forEach((w, gi) => {
      const pl = sim.players[w];
      if (!pl || (sim.mode === 'elim' && !pl.alive)) return;
      const g = BC.goalRect(w);
      const col = sim.mode === 'solo' ? COL[0] : COL[w];
      const pulse = 0.6 + 0.4 * Math.sin(now / 300 + w);
      ctx.save();
      ctx.shadowColor = col; ctx.shadowBlur = 16 * pulse;
      ctx.fillStyle = col; ctx.globalAlpha = 0.85;
      ctx.fillRect(g.x, g.y, g.w, g.h);
      ctx.globalAlpha = 1;
      // inner glow slit
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      if (g.w > g.h) ctx.fillRect(g.x + 8, g.y + g.h / 2 - 2, g.w - 16, 4);
      else ctx.fillRect(g.x + g.w / 2 - 2, g.y + 8, 4, g.h - 16);
      ctx.restore();
    });

    // arrow pads (flashing chevrons on live side walls)
    const fl = Math.floor(now / 250) % 2;
    for (const a of BC.ARROWS) {
      const s = padSide(a, ang);
      const live = s.on && sim.rotCool <= 0 && !sim.over;
      ctx.fillStyle = !s.on || sim.rotCool > 0 ? '#3b4a3c'
        : fl ? PAL.verd2 : PAL.verd;
      ctx.fillRect(a.x, a.y, a.w, a.h);
      if (s.on) {
        ctx.save();
        ctx.translate(a.x + a.w / 2, a.y + a.h / 2);
        ctx.rotate(-ang);
        ctx.fillStyle = PAL.verd2;
        ctx.font = 'bold 22px Georgia';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(s.sx > 0 ? '↻' : '↺', -Math.sign(s.sx) * 22, 0);
        ctx.restore();
      }
    }
  }

  function drawCrystal(ctx, sim, now) {
    const cr = sim.crystal;
    if (cr.respawn > 0 || cr.x === undefined || cr.x < -100) return;
    ctx.save();
    ctx.translate(cr.x, cr.y);
    ctx.rotate(now / 600 + cr.x * 0.01);
    ctx.shadowColor = PAL.glow; ctx.shadowBlur = 14 + 6 * Math.sin(now / 200);
    ctx.fillStyle = '#bff5e8';
    const r = T.cr + 3;
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r, 0); ctx.lineTo(0, r); ctx.lineTo(-r, 0);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer(ctx, sim, p, now) {
    if (!p.alive) return;
    const flicker = p.spawnProt > 0 && Math.floor(now / 90) % 2 === 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-sim.ang);
    ctx.globalAlpha = (p.stun > 0 ? 0.5 : 1) * (flicker ? 0.4 : 1);
    ctx.fillStyle = COL[p.i];
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, T.r, 0, 7); ctx.fill(); ctx.stroke();
    // visor toward screen-right (direction of travel)
    const vx = Math.cos(sim.ang), vy = -Math.sin(sim.ang);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.arc(vx * 6, vy * 6, 5, 0, 7); ctx.fill();
    // bomb timer
    ctx.fillStyle = p.t < T.tickBelow ? PAL.warn : '#000301';
    ctx.fillRect(-6, -3, 12, 9);
    ctx.fillStyle = PAL.verd2;
    ctx.font = 'bold 14px Georgia';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(Math.max(0, p.t).toFixed(1), 0, 0);
    // stun stars
    if (p.stun > 0) {
      ctx.fillStyle = PAL.warn;
      for (let i = 0; i < 3; i++) {
        const a = now / 200 + i * 2.1;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (T.r + 8), Math.sin(a) * (T.r + 8) - 6, 2.5, 0, 7);
        ctx.fill();
      }
    }
    // player number
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.font = 'bold 11px Georgia';
    ctx.fillText(String(p.i + 1), -T.r + 6, -T.r - 4);
    ctx.restore();
    // name tag above (screen space would need transform; keep in chamber space rotated -ang is fine)
  }

  /* ---------- frame ---------- */
  BC.render = function (ctx, sim, now, opts) {
    opts = opts || {};
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(0, 0, W, H);

    // screen shake (screen space)
    const sh = fx.shake;
    const ox = sh ? U.rand(-sh, sh) : 0, oy = sh ? U.rand(-sh, sh) : 0;

    ctx.save();
    ctx.translate(W / 2 + ox, H / 2 + oy);
    ctx.rotate(sim.ang);
    ctx.translate(-S / 2, -S / 2);

    drawChamber(ctx, sim, now);
    drawCrystal(ctx, sim, now);
    for (const p of sim.players) drawPlayer(ctx, sim, p, now);
    fx.draw(ctx);
    ctx.restore();

    drawHUD(ctx, sim, now, opts);
  };

  function drawHUD(ctx, sim, now, opts) {
    // player plates
    sim.players.forEach((p, i) => {
      const y = 46 + i * 58;
      ctx.fillStyle = COL[i];
      ctx.fillRect(22, y - 20, 10, 36);
      ctx.fillStyle = PAL.verd2;
      ctx.font = 'bold 19px Georgia';
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      const tag = sim.mode === 'solo' ? 'You'
        : `P${i + 1}${p.human ? '' : ' (bot)'}`;
      ctx.fillText(tag, 42, y - 2);
      ctx.fillStyle = p.alive ? PAL.verd : '#5a3410';
      ctx.font = '16px Georgia';
      const extra = sim.mode === 'ffa' ? `   deaths ${p.deaths}` : '';
      const carrying = p.carrying ? '  ◆' : '';
      ctx.fillText(p.alive ? `${Math.max(0, p.t).toFixed(1)}s${extra}${carrying}` : 'blown up', 42, y + 16);
    });

    ctx.textAlign = 'right';
    const label = { solo: 'Solo Survivor', elim: 'Eliminator', ffa: 'Free-For-All' }[sim.mode] || '';
    ctx.fillStyle = PAL.verd; ctx.font = '16px Georgia';
    ctx.fillText(label, W - 24, 46);
    if (sim.mode === 'solo' && sim.stage)
      ctx.fillText(`${sim.stage.name} — par ${sim.stage.par}s`, W - 24, 68);
    if (sim.mode === 'elim')
      ctx.fillText(`round ${sim.round} · first to ${sim.roundsToWin}`, W - 24, 68);
    if (sim.mode === 'ffa')
      ctx.fillText(`${Math.max(0, sim.clock).toFixed(0)}s left`, W - 24, 68);
    ctx.fillStyle = 'rgba(117,150,125,0.6)';
    ctx.fillText('Esc: pause', W - 24, H - 20);
  }
})(window.BC);
