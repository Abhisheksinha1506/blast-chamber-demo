/* Ticking Crystal Arena — audio.js
 * Synthesized Web Audio: SFX + adaptive music. No audio assets.
 * Must be resumed() from a user gesture before sound plays.
 */
window.BC = window.BC || {};
(function (BC) {
  'use strict';
  const A = BC.audio = { ctx: null, master: null, sfxG: null, musG: null, vol: null, musicTimer: null, step: 0, intensity: 0 };

  A.ensure = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    A.ctx = new AC();
    A.master = A.ctx.createGain();
    A.sfxG = A.ctx.createGain();
    A.musG = A.ctx.createGain();
    A.sfxG.connect(A.master); A.musG.connect(A.master);
    A.master.connect(A.ctx.destination);
    A.vol = BC.store.data.settings.audio;
    A.applyVolumes();
    return true;
  };
  A.applyVolumes = function () {
    if (!A.ctx) return;
    A.master.gain.value = A.vol.master;
    A.sfxG.gain.value = A.vol.sfx;
    A.musG.gain.value = A.vol.music;
  };
  A.setVolumes = function (v) { A.vol = v; A.applyVolumes(); };

  function env(g, t0, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }
  function tone(freq, type, dur, peak, slideTo, when) {
    if (!A.ctx) return;
    const t0 = A.ctx.currentTime + (when || 0);
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    env(g, t0, 0.005, peak, dur);
    o.connect(g); g.connect(A.sfxG);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(dur, peak, filterFreq, when) {
    if (!A.ctx) return;
    const t0 = A.ctx.currentTime + (when || 0);
    const len = Math.floor(A.ctx.sampleRate * dur);
    const buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = A.ctx.createBufferSource(); src.buffer = buf;
    const f = A.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq;
    const g = A.ctx.createGain(); env(g, t0, 0.005, peak, dur);
    src.connect(f); f.connect(g); g.connect(A.sfxG);
    src.start(t0);
  }

  const SFX = {
    jump:   () => tone(280, 'square', 0.12, 0.10, 520),
    land:   () => noise(0.06, 0.05, 500),
    pickup: () => { tone(520, 'sine', 0.09, 0.14); tone(780, 'sine', 0.14, 0.14, null, 0.07); },
    steal:  () => { tone(400, 'square', 0.07, 0.10, 240); tone(240, 'square', 0.07, 0.10, 160, 0.07); },
    drop:   () => tone(300, 'triangle', 0.15, 0.08, 140),
    rotate: () => { noise(0.28, 0.16, 900); tone(120, 'sawtooth', 0.3, 0.07, 70); },
    goal:   () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 'triangle', 0.22, 0.16, null, i * 0.09)),
    ownGoal:() => [392, 523, 659].forEach((f, i) => tone(f, 'triangle', 0.25, 0.15, null, i * 0.1)),
    denyGoal:() => [330, 262, 196].forEach((f, i) => tone(f, 'sawtooth', 0.25, 0.12, null, i * 0.1)),
    boom:   () => { noise(0.5, 0.4, 700); tone(90, 'sine', 0.45, 0.35, 30); },
    tick:   () => tone(1400, 'square', 0.03, 0.06),
    ui:     () => tone(660, 'sine', 0.06, 0.08),
    count:  () => tone(440, 'square', 0.09, 0.12),
    win:    () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 'triangle', 0.3, 0.14, null, i * 0.12)),
    lose:   () => [392, 330, 262, 196].forEach((f, i) => tone(f, 'sawtooth', 0.35, 0.12, null, i * 0.15)),
    respawn:() => tone(220, 'sine', 0.2, 0.1, 440)
  };
  A.sfx = function (name) { if (A.ensure()) SFX[name] && SFX[name](); };

  /* Adaptive music: slow minor arpeggio + pulse. intensity 0..1 raises tempo/filter. */
  const SCALE = [110, 130.8, 146.8, 164.8, 196, 220, 261.6]; // A minor-ish
  A.musicStart = function () {
    if (!A.ensure() || A.musicTimer) return;
    A.step = 0;
    A.musicTimer = setInterval(() => {
      if (!A.ctx || document.hidden) return;
      const t0 = A.ctx.currentTime;
      const inten = A.intensity;
      const bpm = 84 + inten * 40;
      const stepDur = 60 / bpm / 2; // eighth notes
      // bass on beat
      if (A.step % 4 === 0) mtone(SCALE[0] / 2, 'triangle', stepDur * 3.6, 0.10 + inten * 0.05, t0);
      // arpeggio
      const n = SCALE[(A.step * 2 + (inten > 0.6 ? 1 : 0)) % SCALE.length] * (A.step % 16 >= 8 ? 2 : 1);
      mtone(n, 'sine', stepDur * 0.9, 0.045 + inten * 0.04, t0);
      // pulse hat when intense
      if (inten > 0.55 && A.step % 2 === 1) mnoise(0.03, 0.03 + inten * 0.03, 6000, t0);
      A.step++;
    }, 120);
  };
  function mtone(freq, type, dur, peak, t0) {
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(A.musG); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function mnoise(dur, peak, freq, t0) {
    const len = Math.floor(A.ctx.sampleRate * dur);
    const buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = A.ctx.createBufferSource(); s.buffer = buf;
    const f = A.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = freq;
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(peak, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(A.musG); s.start(t0);
  }
  A.musicStop = function () { if (A.musicTimer) { clearInterval(A.musicTimer); A.musicTimer = null; } };
  A.setIntensity = function (v) { A.intensity = BC.U.clamp(v, 0, 1); };
})(window.BC);
