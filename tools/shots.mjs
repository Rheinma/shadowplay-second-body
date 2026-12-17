// Screenshot capture: real renders of the game's own code at 1280x720,
// one reachable frozen moment per shot (see game/src/shot-states.js).
// Serve first: node serve.ts --port 8741   Then: node tools/shots.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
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
const out = join(here, '..', 'screenshots');
mkdirSync(out, { recursive: true });
const shots = [
  ['1-shadow-in-the-cone.jpg', 'cover'],
  ['2-doused-lamp-relight.jpg', 'relight'],
  ['3-three-routes.jpg', 'routes'],
  ['4-debrief-grade.jpg', 'debrief'],
];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push(String(e)));
for (const [name, shot] of shots) {
  await page.goto(`http://localhost:8741/?shot=${shot}`);
  await page.waitForTimeout(700);
  console.log(shot, await page.evaluate(() => window.gameState()));
  await page.screenshot({ path: join(out, name), type: 'jpeg', quality: 88 });
  console.log('wrote', name);
}
// Play-test: menu -> play, move, crouch, pause, phone viewport renders.
await page.goto('http://localhost:8741/');
await page.waitForTimeout(400);
await page.keyboard.press('Enter');
await page.keyboard.down('KeyD');
await page.waitForTimeout(900);
await page.keyboard.up('KeyD');
await page.keyboard.down('KeyC');
await page.waitForTimeout(300);
await page.keyboard.up('KeyC');
console.log('play-test', await page.evaluate(() => window.gameState()));
await page.keyboard.press('KeyP');
await page.waitForTimeout(200);
console.log('paused', await page.evaluate(() => window.gameState()));
await page.setViewportSize({ width: 390, height: 700 });
await page.waitForTimeout(300);
await page.screenshot({ path: '/tmp/shadowplay-phone.jpg', type: 'jpeg', quality: 85 });
console.log('errors:', errors);
await browser.close();
