// First-10-seconds playtest (Rhein's rule): spawn visible in every act,
// thief moves, bottom route never slides behind the HUD strip.
// Serve first: node serve.ts --port 8741   Then: node tools/playtest.mjs
import { createRequire } from 'node:module';
// Playwright lives in the shared screenshot tooling, not in this repo:
// override with PLAYWRIGHT_PACKAGE_JSON, otherwise use the default
// location under $HOME. No absolute user path is hardcoded here.
const playwrightPkg = process.env.PLAYWRIGHT_PACKAGE_JSON ||
  (process.env.HOME ? process.env.HOME + '/workspace/tools/screenshot/package.json' : '');
if (!playwrightPkg) throw new Error('Set PLAYWRIGHT_PACKAGE_JSON to the package.json of a folder with playwright-core installed.');
const require = createRequire(playwrightPkg);
const { chromium } = require('playwright-core');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push(String(e)));
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures++;
};
for (let act = 0; act < 4; act++) { // SP.LEVELS.length acts
  await page.goto(`http://localhost:8741/?shot=spawn${act}`);
  await page.waitForTimeout(500);
  const st = JSON.parse(await page.evaluate(() => window.gameState()));
  await page.screenshot({ path: `/tmp/shadowplay-spawn-act${act + 1}.jpg`, type: 'jpeg', quality: 88 });
  check(`act ${act + 1} spawn above HUD strip`, st.thief.y + 32 < 632,
    `thief=(${Math.round(st.thief.x)},${Math.round(st.thief.y)}) shadow=${st.shadowLength}px`);
}
// Real play: menu -> act I, walk the bottom SHADOW route east.
await page.goto('http://localhost:8741/');
await page.waitForTimeout(400);
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
const start = JSON.parse(await page.evaluate(() => window.gameState()));
await page.screenshot({ path: '/tmp/shadowplay-play-start.jpg', type: 'jpeg', quality: 88 });
await page.keyboard.down('KeyD');
await page.waitForTimeout(3000);
await page.keyboard.up('KeyD');
const moved = JSON.parse(await page.evaluate(() => window.gameState()));
await page.screenshot({ path: '/tmp/shadowplay-play-bottom-route.jpg', type: 'jpeg', quality: 88 });
check('thief moves east along bottom route', moved.thief.x > start.thief.x + 200,
  `x ${Math.round(start.thief.x)} -> ${Math.round(moved.thief.x)}, y=${Math.round(moved.thief.y)}`);
check('bottom route stays above HUD strip', moved.thief.y + 32 < 632, `y=${Math.round(moved.thief.y)}`);
await page.keyboard.down('KeyW');
await page.waitForTimeout(900);
await page.keyboard.up('KeyW');
const north = JSON.parse(await page.evaluate(() => window.gameState()));
check('thief moves north, objective reachable', north.thief.y < moved.thief.y - 60,
  `y ${Math.round(moved.thief.y)} -> ${Math.round(north.thief.y)} mode=${north.mode}`);
// Ergonomic crouch: D + Backspace (C kept), then Shift sprint.
await page.keyboard.press('KeyR');
await page.waitForTimeout(300);
const crouchStart = JSON.parse(await page.evaluate(() => window.gameState()));
await page.keyboard.down('KeyD');
await page.keyboard.down('Backspace');
await page.waitForTimeout(700);
const crouched = JSON.parse(await page.evaluate(() => window.gameState()));
await page.keyboard.up('Backspace');
await page.keyboard.up('KeyD');
check('D+Backspace crouches and moves slowly', crouched.thief.crouching === true &&
  crouched.thief.x > crouchStart.thief.x + 25 && crouched.thief.x < crouchStart.thief.x + 110,
  `x ${Math.round(crouchStart.thief.x)} -> ${Math.round(crouched.thief.x)} crouching=${crouched.thief.crouching}`);
await page.keyboard.down('ShiftLeft');
await page.keyboard.down('KeyD');
await page.waitForTimeout(700);
const sprinted = JSON.parse(await page.evaluate(() => window.gameState()));
await page.keyboard.up('KeyD');
await page.keyboard.up('ShiftLeft');
check('Shift+D sprints faster than crouch', sprinted.thief.sprinting === true &&
  sprinted.thief.x > crouched.thief.x + 110,
  `x ${Math.round(crouched.thief.x)} -> ${Math.round(sprinted.thief.x)} sprinting=${sprinted.thief.sprinting}`);
await page.screenshot({ path: '/tmp/shadowplay-hud-controls.jpg', type: 'jpeg', quality: 88 });
check('no console/page errors', errors.length === 0, errors.join('; '));
await browser.close();
console.log(failures ? `\n${failures} FAILURE(S)` : '\nPLAYTEST ALL PASS');
process.exit(failures ? 1 : 0);
