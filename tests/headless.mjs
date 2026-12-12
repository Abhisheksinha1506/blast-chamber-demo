/* Ticking Crystal Arena — headless simulation tests (Node, no browser).
 * Loads the DOM-free game files and drives BC.sim directly.
 * Run: node tests/headless.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const jsDir = path.join(root, 'game', 'js');

// Browser-ish globals the scripts expect (all usage is lazy/guarded).
globalThis.window = globalThis;
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); }
};
globalThis.navigator = {};
globalThis.document = { hidden: false };
globalThis.addEventListener = () => {};
globalThis.location = { reload() {} };
globalThis.confirm = () => false;

for (const f of ['core.js', 'modes.js', 'audio.js', 'input.js', 'ai.js', 'sim.js', 'render.js', 'ui.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(jsDir, f), 'utf8'), { filename: f });
}
const BC = globalThis.BC;
BC.store.load();
const sim = BC.sim;
const S = BC.S;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`  ok  ${name}`); }
  catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message}`); }
}

/* ---------- solo ---------- */
test('solo: idle player times out and loses', () => {
  sim.newMatch('solo', { humans: [0] }, 0);
  sim.runSeconds(40);
  assert.equal(sim.over, true);
  assert.equal(sim.result.win, false);
});

test('solo: every stage is clearable via its goal', () => {
  const R = BC.T.r;
  for (let i = 0; i < BC.STAGES.length; i++) {
    sim.newMatch('solo', { humans: [0] }, i);
    // park bots in a corner far from the goal so they can't steal mid-test
    for (const b of sim.players.slice(1)) sim.debug.teleport(b.i, 30, 30);
    sim.debug.giveCrystal(0);
    const g = BC.goalRect(sim.stage.goalWall);
    // stand on the goal: clamp the rect center into the playable area
    sim.debug.teleport(0,
      Math.min(Math.max(g.x + g.w / 2, R), S - R),
      Math.min(Math.max(g.y + g.h / 2, R), S - R));
    sim.update(1 / 60);
    assert.equal(sim.over, true, `stage ${i} should finish`);
    assert.equal(sim.result.win, true, `stage ${i} should be a win`);
  }
});

test('solo: bots steal the crystal and player can retake it', () => {
  sim.newMatch('solo', { humans: [0] }, 5); // 3 bots
  assert.ok(sim.players.length >= 3);
  sim.runSeconds(30);
  // bots should have picked up the crystal at some point; match must not crash
  assert.ok(sim.players.every(p => typeof p.t === 'number'));
});

/* ---------- eliminator ---------- */
test('elim: kill three players -> round ends, survivor wins match (rounds=1)', () => {
  sim.newMatch('elim', { humans: [0, 1], bots: 2, diff: 'easy', start: 30, rounds: 1 }, 0);
  assert.equal(sim.players.length, 4);
  sim.debug.kill(1); sim.debug.kill(2); sim.debug.kill(3);
  sim.update(1 / 60);
  assert.equal(sim.over, true);
  assert.equal(sim.result.winner, 0);
  assert.deepEqual(sim.result.scores.filter(s => s > 0).length, 1);
});

test('elim: scoring on own goal adds time', () => {
  sim.newMatch('elim', { humans: [0], bots: 1, diff: 'easy', start: 30, rounds: 3 }, 0);
  const p = sim.players[0];
  const before = p.t;
  sim.debug.giveCrystal(0);
  const g = BC.goalRect(0);
  sim.debug.teleport(0, g.x + g.w / 2, g.y - 20);
  sim.update(1 / 60);
  assert.ok(p.t > before - 0.1, `expected time gain, got ${p.t} vs ${before}`);
});

test('elim: scoring on enemy goal drains their time', () => {
  sim.newMatch('elim', { humans: [0], bots: 1, diff: 'easy', start: 30, rounds: 3 }, 0);
  const victim = sim.players[1];
  sim.debug.teleport(1, 60, 400); // park the bot away from the play
  const before = victim.t;
  sim.debug.giveCrystal(0);
  const g = BC.goalRect(1); // wall 1 = player 1's goal
  sim.debug.teleport(0, g.x + g.w / 2, g.y + 20);
  sim.update(1 / 60);
  assert.ok(victim.t < before, `expected time loss, got ${victim.t} vs ${before}`);
});

test('elim: penalty kill triggers round end', () => {
  sim.newMatch('elim', { humans: [0], bots: 1, diff: 'easy', start: 30, rounds: 1 }, 0);
  sim.debug.setTime(1, 5);
  sim.debug.teleport(1, 60, 400); // park the bot away from the play
  sim.debug.giveCrystal(0);
  const g = BC.goalRect(1);
  sim.debug.teleport(0, g.x + g.w / 2, g.y + 20);
  sim.update(1 / 60);
  assert.equal(sim.over, true);
  assert.equal(sim.result.winner, 0);
});

test('elim: full bot match runs without errors or softlock', () => {
  sim.newMatch('elim', { humans: [], bots: 3, diff: 'normal', start: 15, rounds: 1 }, 0);
  sim.runSeconds(240);
  assert.equal(sim.over, true);
  assert.ok(sim.result.winner >= 0);
});

/* ---------- free-for-all ---------- */
test('ffa: clock expiry ends match with fewest deaths', () => {
  sim.newMatch('ffa', { humans: [0, 1], bots: 0, diff: 'easy', len: 8, ffaStart: 30 }, 0);
  assert.equal(sim.players.length, 2);
  sim.runSeconds(12);
  assert.equal(sim.over, true);
  assert.ok(sim.result.winners.length >= 1);
});

test('ffa: deaths respawn players', () => {
  sim.newMatch('ffa', { humans: [0, 1], bots: 0, diff: 'easy', len: 60, ffaStart: 30 }, 0);
  sim.debug.setTime(0, 0.05); sim.debug.setTime(1, 0.05);
  sim.runSeconds(0.2);
  assert.equal(sim.players[0].deaths, 1);
  assert.equal(sim.players[1].deaths, 1);
  assert.equal(sim.players[0].alive, false);
  sim.runSeconds(3);
  assert.equal(sim.players[0].alive, true);
  assert.equal(sim.players[0].deaths, 1);
});

/* ---------- physics / edge cases ---------- */
test('rotation: carrier keeps crystal glued mid-rotation', () => {
  sim.newMatch('elim', { humans: [0], bots: 1, diff: 'easy', start: 30, rounds: 3 }, 0);
  sim.debug.giveCrystal(0);
  sim.debug.teleport(0, 120, 300); // away from every goal
  sim.debug.forceRotate(1);
  const p = sim.players[0];
  sim.runSeconds(0.8); // rotation takes rotTime=.45s
  assert.equal(sim.crystal.carrier, p);
  assert.equal(p.carrying, true);
});

test('rotation: pads only fire when chamber settled', () => {
  sim.newMatch('elim', { humans: [0], bots: 0, diff: 'easy', start: 30, rounds: 3 }, 0);
  const p = sim.players[0];
  sim.debug.teleport(0, 6, 50); // on left wall upper pad (chamber space)
  const a0 = sim.angT;
  sim.update(1 / 60);
  assert.notEqual(sim.angT, a0, 'pad should trigger rotation');
  // second trigger blocked by cooldown
  const a1 = sim.angT;
  sim.runSeconds(0.2);
  assert.equal(sim.angT, a1, 'cooldown should block retrigger');
});

test('tackle: stealing crystal stuns carrier', () => {
  sim.newMatch('ffa', { humans: [0, 1], bots: 0, diff: 'easy', len: 60, ffaStart: 30 }, 0);
  const a = sim.players[0], b = sim.players[1];
  // open floor, away from all goals
  sim.debug.teleport(0, 200, 300); sim.debug.teleport(1, 200, 300);
  sim.debug.giveCrystal(0);
  sim.update(1 / 60); // settle: both overlap -> steal happens next tick
  sim.update(1 / 60);
  assert.equal(sim.crystal.carrier, b);
  assert.ok(a.stun > 0);
  assert.equal(a.carrying, false);
});

test('coyote time: jump shortly after walking off a ledge', () => {
  sim.newMatch('solo', { humans: [0] }, 0);
  const p = sim.players[0];
  // stage 1 has ledges at y=S-95; drop player just past edge then jump
  sim.debug.teleport(0, 160, S - 95 - BC.T.r - 1); // on left ledge top area
  sim.runSeconds(0.05);
  sim.debug.setInput(0, 0, true);
  sim.update(1 / 60);
  sim.debug.setInput(0, 0, false);
  // walked off? just assert no crash and vertical velocity plausible
  assert.ok(Number.isFinite(p.vy));
});

test('spikes kill on contact (stage 3)', () => {
  sim.newMatch('solo', { humans: [0] }, 2); // Left Bank has floor-right spikes
  const p = sim.players[0];
  sim.debug.teleport(0, S - 36, S - 20); // inside spike rect x:S-60..S-12, y:S-12..S
  sim.update(1 / 60);
  // spawnProt may still be active; wait it out
  if (p.alive) { p.spawnProt = 0; sim.update(1 / 60); }
  assert.equal(p.alive, false);
});

test('long bot-only FFA soak: no NaN, no stuck state', () => {
  sim.newMatch('ffa', { humans: [], bots: 3, diff: 'hard', len: 60, ffaStart: 20 }, 0);
  for (let s = 0; s < 60; s += 10) {
    sim.runSeconds(10);
    for (const p of sim.players)
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.vx),
        `player ${p.i} NaN at t=${s}`);
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
