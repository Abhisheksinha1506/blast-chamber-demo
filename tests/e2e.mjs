/* Ticking Crystal Arena — Playwright e2e tests.
 * Serves game/ over http://127.0.0.1, drives the real UI, asserts zero
 * console/page errors and correct mode flows. Run: node tests/e2e.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const gameDir = path.join(root, 'game');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(gameDir, p);
  if (!file.startsWith(gameDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('nf'); return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;
const URL = `http://127.0.0.1:${PORT}/index.html`;

let passed = 0, failed = 0;
const errors = [];
function test(name, cond, extra = '') {
  if (cond) { passed++; console.log(`  ok  ${name}`); }
  else { failed++; console.log(`FAIL  ${name} ${extra}`); }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));

await page.goto(URL);
await page.waitForSelector('#ui.show .panel', { timeout: 5000 });

const state = () => page.evaluate(() => window.BC.debugAPI.state());
const evl = fn => page.evaluate(fn);

/* 1. title + navigation */
test('title screen renders', await page.locator('h1').first().textContent() === 'Ticking Crystal Arena');
await page.click('button:has-text("How to Play")');
await page.waitForSelector('text=The situation');
await page.click('button:has-text("Back")');
await page.click('button:has-text("Settings")');
await page.waitForSelector('#binds .bind');
// volume slider moves and persists
evl(() => {
  const inp = document.querySelector('[data-vol="music"]');
  inp.value = '0.3'; inp.dispatchEvent(new Event('input', { bubbles: true }));
});
const vol = await evl(() => JSON.parse(localStorage.getItem('tickingcrystalarena.v1')).settings.audio.music);
test('volume slider persists', Math.abs(vol - 0.3) < 0.01, `got ${vol}`);
evl(() => { // restore
  const inp = document.querySelector('[data-vol="music"]');
  inp.value = '0.55'; inp.dispatchEvent(new Event('input', { bubbles: true }));
});
await page.click('button:has-text("Back")');

/* 2. solo campaign flow */
await page.click('button:has-text("Solo Survivor")');
await page.waitForSelector('.stage');
test('stage select shows 6 stages', await page.locator('.stage').count() === 6);
await page.click('.stage >> nth=0');
await page.waitForTimeout(300);
let st = await state();
test('solo match running', st.screen === 'play' && st.mode === 'solo' && st.players.length === 1, JSON.stringify(st));

// give crystal + stand in goal -> stage clear
await evl(() => {
  const BC = window.BC, sim = BC.sim, S = BC.S, R = BC.T.r;
  sim.debug.giveCrystal(0);
  const g = BC.goalRect(sim.stage.goalWall);
  sim.debug.teleport(0, Math.min(Math.max(g.x + g.w / 2, R), S - R),
                         Math.min(Math.max(g.y + g.h / 2, R), S - R));
  BC.debugAPI.step(0.1);
});
st = await state();
test('solo stage clears -> game over screen', st.screen === 'over' && st.result && st.result.win === true, JSON.stringify(st.result));
await page.waitForSelector('text=Stage Clear');
await page.click('button:has-text("Main menu")');

// idle timeout on stage 1
await page.click('button:has-text("Solo Survivor")');
await page.click('.stage >> nth=0');
await page.waitForTimeout(200);
await evl(() => window.BC.debugAPI.step(45));
st = await state();
test('solo timeout -> lose screen', st.screen === 'over' && st.result && st.result.win === false, JSON.stringify(st.result));
await page.click('button:has-text("Main menu")');

/* 3. eliminator */
await page.click('button:has-text("Eliminator")');
await page.waitForSelector('#cfgBots');
await page.click('button:has-text("Start Match")');
await page.waitForTimeout(300);
st = await state();
test('elim match running with bots', st.mode === 'elim' && st.players.length === 4, JSON.stringify(st.players.map(p => p.i)));
// rotate chamber via debug, run bots for a while — no errors/softlock
await evl(() => { window.BC.sim.debug.forceRotate(1); window.BC.debugAPI.step(20); });
st = await state();
test('elim sim advanced without crash', st.players.length === 4 && Number.isFinite(st.players[0].x));
// deterministic resolution: 2 humans, no bots, first to 1 round
await evl(() => window.BC.debugAPI.start('elim', { humans: [0, 1], bots: 0, diff: 'easy', start: 30, rounds: 1 }, 0));
await page.waitForTimeout(200);
await evl(() => { const d = window.BC.sim.debug; d.kill(1); });
await page.waitForTimeout(300);
st = await state();
test('elim match resolves to winner screen', st.screen === 'over' && st.result && st.result.winner === 0, JSON.stringify(st.result));
await page.click('button:has-text("Main menu")');

/* 4. free-for-all */
await evl(() => window.BC.debugAPI.start('ffa', { bots: 1, diff: 'easy', len: 10, ffaStart: 20 }, 0));
await page.waitForTimeout(200);
st = await state();
test('ffa match running', st.mode === 'ffa' && st.players.length === 2, JSON.stringify(st.players.length));
await evl(() => window.BC.debugAPI.step(15));
st = await state();
test('ffa clock ends match', st.screen === 'over' && st.result && Array.isArray(st.result.winners), JSON.stringify(st.result));
await page.click('button:has-text("Main menu")');

/* 5. pause */
await page.click('button:has-text("Free-For-All")');
await page.waitForSelector('#cfgBots');
await page.click('button:has-text("Start Match")');
await page.waitForTimeout(200);
await page.keyboard.press('Escape');
await page.waitForSelector('text=Paused');
test('pause overlay', await page.locator('text=Paused').count() === 1);
await page.click('button:has-text("Resume")');
await page.waitForTimeout(200);
st = await state();
test('resume works', st.screen === 'play');
await page.keyboard.press('Escape');
await page.click('button:has-text("Quit to title")');
await page.waitForSelector('text=Solo Survivor');

/* 6. edge cases via debug API */
await evl(() => window.BC.debugAPI.start('ffa', { bots: 1, diff: 'easy', len: 60, ffaStart: 30 }, 0));
await page.waitForTimeout(150);
// mid-rotation crystal carry
const rot = await evl(() => {
  const BC = window.BC, sim = BC.sim;
  if (sim.players[1]) sim.debug.teleport(1, 480, 480); // park the bot far away
  sim.debug.giveCrystal(0);
  sim.debug.teleport(0, 120, 300);
  sim.debug.forceRotate(1);
  BC.debugAPI.step(0.35); // mid-rotation (rotTime = 0.45s)
  return { carrier: sim.crystal.carrier && sim.crystal.carrier.i, carrying: sim.players[0].carrying,
           rotating: Math.abs(sim.angT - sim.ang) > 0.01 };
});
test('crystal stays glued mid-rotation', rot.rotating && rot.carrier === 0 && rot.carrying === true, JSON.stringify(rot));
// simultaneous bomb expiry -> two deaths, both respawn
const simDeaths = await evl(() => {
  const BC = window.BC, sim = BC.sim;
  sim.debug.setTime(0, 0.05); sim.debug.setTime(1, 0.05);
  BC.debugAPI.step(3);
  return sim.players.map(p => ({ alive: p.alive, deaths: p.deaths }));
});
test('timer expiry kills and respawns (ffa)',
  simDeaths[0].deaths === 1 && simDeaths[1].deaths === 1 && simDeaths[0].alive === true,
  JSON.stringify(simDeaths));
// keyboard input moves P1
const moved = await evl(async () => {
  const BC = window.BC, sim = BC.sim;
  const p = sim.players[0], x0 = p.x, y0 = p.y;
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }));
  await new Promise(r => setTimeout(r, 80)); // let real frames feed p.input
  BC.debugAPI.step(0.5);
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD' }));
  return Math.hypot(p.x - x0, p.y - y0);
});
test('P1 keyboard movement works', moved > 30, `moved ${moved}`);

/* 7. zero console errors overall */
test('zero console/page errors', errors.length === 0, errors.slice(0, 5).join(' | '));

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
