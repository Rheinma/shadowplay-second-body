// Full-loop browser playtest: menu -> play -> pause resume
// (Enter, click, Esc) -> Act I exit -> debrief -> Act II -> caught ->
// retry -> Act II exit -> debrief, with no console/page errors.
// Serves game/ itself on port 8741, then shuts the server down.
// Run: node tools/full-loop-playtest.mjs
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Playwright lives in the shared screenshot tooling, not in this repo:
// override with PLAYWRIGHT_PACKAGE_JSON, otherwise use the default
// location under $HOME. No absolute user path is hardcoded here.
const playwrightPkg = process.env.PLAYWRIGHT_PACKAGE_JSON ||
  (process.env.HOME ? process.env.HOME + '/workspace/tools/screenshot/package.json' : '');
if (!playwrightPkg) throw new Error('Set PLAYWRIGHT_PACKAGE_JSON to the package.json of a folder with playwright-core installed.');
const require = createRequire(playwrightPkg);
const { chromium } = require('playwright-core');

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const PORT = 8741;
const BASE = `http://localhost:${PORT}/`;

let failures = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures++;
};

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: root, stdio: 'ignore' });
async function waitForServer() {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    try { const r = await fetch(BASE); if (r.ok) return true; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 200));
  }
  return false;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push(String(e)));
const state = async () => JSON.parse(await page.evaluate(() => window.gameState()));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function waitForMode(mode, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if ((await state()).mode === mode) return true;
    await sleep(200);
  }
  return false;
}

// Closed-loop steering along the game's own BFS grid path (SP.gridPath
// routes around walls/crates), so straight-line wedging is impossible.
const held = new Set();
async function setKeys(want) {
  for (const k of [...held]) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
  for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
}
async function releaseAll() { await setKeys(new Set()); }

async function steerTo(tx, ty, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  let path = null, pi = 0, lastPos = null, lastMove = Date.now();
  while (Date.now() < deadline) {
    const st = await state();
    if (st.mode !== 'play') { await releaseAll(); return st.mode; }
    if (!path || Date.now() - lastMove > 2000) {
      path = await page.evaluate(([sx, sy, gx, gy, act]) =>
        window.SP.gridPath(window.SP.LEVELS[act], { x: sx, y: sy }, { x: gx, y: gy }),
        [st.thief.x, st.thief.y, tx, ty, st.act]);
      pi = 0; lastMove = Date.now();
      if (!path || !path.length) return 'no-path';
    }
    const target = path[Math.min(pi, path.length - 1)];
    const dx = target.x - st.thief.x, dy = target.y - st.thief.y;
    if (Math.hypot(dx, dy) < 24) {
      pi++;
      if (pi >= path.length) { await releaseAll(); return 'arrived'; }
      continue;
    }
    if (lastPos && Math.hypot(st.thief.x - lastPos.x, st.thief.y - lastPos.y) > 4) lastMove = Date.now();
    lastPos = { x: st.thief.x, y: st.thief.y };
    const want = new Set();
    if (dx > 14) want.add('KeyD'); else if (dx < -14) want.add('KeyA');
    if (dy > 14) want.add('KeyS'); else if (dy < -14) want.add('KeyW');
    if (st.detection > 0.7) want.add('ShiftLeft'); // sprint clear while hot
    await setKeys(want);
    await sleep(150);
  }
  await releaseAll();
  return 'timeout';
}

async function runToExit(waypoints, maxAttempts = 3) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let ok = true;
    for (const [x, y] of waypoints) {
      const r = await steerTo(x, y, 45000);
      if (r === 'caught') { ok = false; break; }
      if (r !== 'arrived') { ok = false; break; }
    }
    if (ok && await waitForMode('debrief', 8000)) return true;
    const st = await state();
    if (st.mode === 'caught') {
      console.log(`  (caught on attempt ${attempt}, retrying with R)`);
      await page.keyboard.press('KeyR');
      if (!await waitForMode('play', 5000)) return false;
    } else if (st.mode !== 'debrief') {
      console.log(`  (attempt ${attempt} ended mode=${st.mode}, retrying with R)`);
      await page.keyboard.press('KeyR');
      if (!await waitForMode('play', 5000)) return false;
    } else return true;
  }
  return false;
}

try {
  check('server up', await waitForServer(), BASE);

  // 1. Menu -> play.
  await page.goto(BASE);
  await sleep(400);
  check('menu shows on load', (await state()).mode === 'menu');
  await page.screenshot({ path: '/tmp/shadowplay-full-loop-menu.jpg', type: 'jpeg', quality: 85 });
  await page.keyboard.press('Enter');
  check('Enter starts play', await waitForMode('play', 5000));

  // 2. Pause resumes by Enter, by click, and by Esc .
  await page.keyboard.press('KeyP');
  check('P pauses', await waitForMode('pause', 3000));
  await page.keyboard.press('Enter');
  check('Enter resumes from pause', await waitForMode('play', 3000));
  await page.keyboard.press('KeyP');
  check('P pauses again', await waitForMode('pause', 3000));
  await page.mouse.click(640, 360); // click anywhere: confirm() resumes
  check('click resumes from pause', await waitForMode('play', 3000));
  await page.keyboard.press('KeyP');
  check('P pauses a third time', await waitForMode('pause', 3000));
  await page.keyboard.press('Escape');
  check('Esc still resumes from pause', await waitForMode('play', 3000));

  // 3. Act I exit (SHADOW route, bottom leg) -> debrief.
  const act1 = await runToExit([[500, 598], [700, 598], [1060, 552], [1152, 216]]);
  check('Act I exit reaches debrief', act1, JSON.stringify(await state()));
  await page.screenshot({ path: '/tmp/shadowplay-full-loop-debrief-act1.jpg', type: 'jpeg', quality: 85 });

  // 4. Debrief -> Act II.
  await page.keyboard.press('Enter');
  await sleep(300);
  const act2 = await state();
  check('Enter advances to Act II play', act2.mode === 'play' && act2.act === 1,
    JSON.stringify(act2));

  // 5. Caught: stand on the lamp-bearer's patrol line (y428). The bearer
  // carries its own light, so a body in its cone is lit and the meter
  // (0.62/s) reaches 1. Stand still once the meter starts rising.
  let r = await steerTo(700, 598, 30000);
  check('reached Act II staging (700,598)', r === 'arrived', r);
  r = await steerTo(700, 440, 30000);
  check('reached Act II mid (700,440)', r === 'arrived', r);
  r = await steerTo(950, 428, 30000);
  check('reached lamp-bearer line (950,428)', r === 'arrived', r);
  let caught = false;
  const huntDeadline = Date.now() + 90000;
  let dir = 1;
  while (Date.now() < huntDeadline) {
    const st = await state();
    if (st.mode === 'caught') { caught = true; break; }
    if (st.mode !== 'play') break;
    if (st.detection > 0.3) { await releaseAll(); await sleep(400); continue; }
    // Patrol slowly along the bearer line so its cone finds us.
    const targetX = dir > 0 ? 1040 : 860;
    const res = await steerTo(targetX, 428, 12000);
    if (res === 'caught') { caught = true; break; }
    dir *= -1;
  }
  await releaseAll();
  check('caught by the lamp-bearer', caught, JSON.stringify(await state()));
  await page.screenshot({ path: '/tmp/shadowplay-full-loop-caught.jpg', type: 'jpeg', quality: 85 });

  // 6. Retry with R: same act, thief back at the spawn.
  await page.keyboard.press('KeyR');
  check('R retries the act', await waitForMode('play', 5000));
  const retry = await state();
  check('retry restarts Act II at spawn', retry.act === 1 &&
    Math.abs(retry.thief.x - 420) < 40 && Math.abs(retry.thief.y - 598) < 40,
    JSON.stringify(retry.thief));

  // 7. Act II exit -> debrief again. Northern detour, not the TIMING
  // route's (920,428) waypoint: that point sits exactly on the
  // lamp-bearer's patrol line, so a straight-line driver walks into its
  // cone every time and a human would have to time the pass. The
  // northern floor (y~280) is out of the bearer's east/west cone and
  // grid-reachable, so it proves the act is completable after retry
  // without depending on dash timing.
  const act2done = await runToExit([[420, 440], [700, 300], [1000, 280], [1152, 216]]);
  check('Act II exit reaches debrief after retry', act2done, JSON.stringify(await state()));
  await page.screenshot({ path: '/tmp/shadowplay-full-loop-debrief-act2.jpg', type: 'jpeg', quality: 85 });

  check('no console/page errors', errors.length === 0, errors.join('; '));
} finally {
  await releaseAll().catch(() => {});
  await browser.close().catch(() => {});
  server.kill();
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nFULL-LOOP PLAYTEST ALL PASS');
process.exit(failures ? 1 : 0);
