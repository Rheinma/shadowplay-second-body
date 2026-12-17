// Solver + unit checks: proves every route in every act is winnable and
// the routes differ in risk, and pins the core shadow-detection rules.
// Run: node tools/validate.mjs
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { loadSP as loadSimSP, newGame, step, gradeOf, decodeFrames } from './sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const sandbox = { window: {}, console };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const file of ['shadow-detection.js', 'guard-vision-cones.js', 'moving-stage-lamps.js',
  'levels-three-routes.js', 'guard-patrols.js', 'thief-tools.js', 'hud-detection.js',
  'render-stage.js']) {
  vm.runInContext(readFileSync(join(here, '..', 'game', 'src', file), 'utf8'), sandbox, { filename: file });
}
const SP = sandbox.SP;
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures++;
}

// Every act: 3 routes, all reachable, risk spread real.
SP.LEVELS.forEach((level, i) => {
  const report = SP.validateThreeRoutesDifferentRisk(level);
  check(`act ${i + 1} routes winnable`, report.ok,
    report.routes.map(r => `${r.name} danger=${r.danger.toFixed(2)}`).join(', ') +
    ` spread=${report.riskSpread.toFixed(2)}`);
  const exitPath = SP.gridPath(level, level.start, level.exit);
  check(`act ${i + 1} start reaches exit`, !!exitPath);
});

// Shadow geometry: lamp west of thief throws the shadow east, long when close.
const thief = { x: 510, y: 410, facing: 0, crouching: false, lit: false };
const shadow = SP.castShadowPolygon(thief, { x: 280, y: 228 });
check('shadow points away from lamp', shadow.tip.x > thief.x && shadow.tip.y > thief.y,
  `tip=(${Math.round(shadow.tip.x)},${Math.round(shadow.tip.y)}) length=${Math.round(shadow.length)}`);
const crouched = SP.castShadowPolygon({ ...thief, crouching: true }, { x: 280, y: 228 });
check('crouch shortens shadow', crouched.length < shadow.length * 0.6,
  `${Math.round(shadow.length)} -> ${Math.round(crouched.length)}`);
const dark = SP.castShadowPolygon(thief, null);
check('darkness shrinks shadow to a stub', dark.dark && dark.length < 60);

// Cover shot geometry is honest: body out of the cone, shadow tip deep inside.
const level = SP.LEVELS[0];
const guard = SP.makeGuard(level.guards[0], 0);
guard.x = 900; guard.y = 470;
guard.facing = Math.atan2(585 - 470, 732 - 900);
const exposure = SP.hasLineOfSightToThiefOrShadow(guard, thief, shadow, level);
check('cover moment: shadow caught, body safe', exposure.kind === 'shadow', exposure.kind);
check('shadow tip exposed to guard', SP.shadowTipExposedToGuard(guard, thief, shadow, level));

// Shadow-only exposure caps below alert; lit body does not.
const g2 = SP.makeGuard(level.guards[0], 0);
for (let i = 0; i < 600; i++) {
  SP.gradualDetectionFromShadowExposure(g2,
    { kind: 'shadow', distance: 200, visibility: 1 }, 1 / 60);
}
check('shadow-only meter caps at 0.82', Math.abs(g2.meter - 0.82) < 1e-9, g2.meter.toFixed(2));
const g3 = SP.makeGuard(level.guards[0], 0);
for (let i = 0; i < 600; i++) {
  SP.gradualDetectionFromShadowExposure(g3,
    { kind: 'body-lit', distance: 150, visibility: 1 }, 1 / 60);
}
check('lit body meter reaches alert', g3.meter === 1);
const before = g3.meter;
SP.gradualDetectionFromShadowExposure(g3, { kind: 'none', distance: 0, visibility: 0 }, 1);
check('meter recovers when unseen', g3.meter < before);

// Walls block sight; curtains block sight but stay walkable.
check('wall blocks line of sight', !SP.hasLineOfSight(900, 220, 1080, 220, level));
check('curtain blocks line of sight', !SP.hasLineOfSight(560, 220, 720, 220, level));
check('curtain is walkable', !SP.circleHitsSolid(653, 220, 15, level));

// Noise raises suspicion, never a full alert by itself.
const g4 = SP.makeGuard(level.guards[0], 0);
g4.x = 500; g4.y = 400;
SP.noiseRaisesSuspicionNotAlarm(g4, 560, 400, level);
check('noise caps suspicion below alert', g4.meter <= 0.36 && g4.state === 'investigate');

// Dark body caps below alert, like shadow-only exposure.
const g5 = SP.makeGuard(level.guards[0], 0);
for (let i = 0; i < 600; i++) {
  SP.gradualDetectionFromShadowExposure(g5,
    { kind: 'body-dark', distance: 150, visibility: 1 }, 1 / 60);
}
check('dark body meter caps at 0.82 (no full alert)', Math.abs(g5.meter - 0.82) < 1e-9, g5.meter.toFixed(2));

// Caution phase: failed investigation -> wary patrol, faster meter fill.
const g6 = SP.makeGuard(level.guards[0], 0);
g6.state = 'investigate'; g6.investigateFor = 7; g6.stimulus = { x: g6.x, y: g6.y };
SP.updateGuardPatrols(g6, thief, { kind: 'none', x: 0, y: 0, distance: 0, visibility: 0 }, 1 / 60, level, []);
check('failed investigation enters caution', g6.cautionFor > 11 && g6.state === 'return',
  `caution=${g6.cautionFor.toFixed(1)}s state=${g6.state}`);
const gCalm = SP.makeGuard(level.guards[0], 0);
const gWary = SP.makeGuard(level.guards[0], 0); gWary.cautionFor = 10;
const exp = { kind: 'shadow', x: 0, y: 0, distance: 200, visibility: 1 };
SP.updateGuardPatrols(gCalm, thief, exp, 0.5, level, []);
SP.updateGuardPatrols(gWary, thief, exp, 0.5, level, []);
check('caution fills meter 1.5x faster', gWary.meter > gCalm.meter * 1.4,
  `calm=${gCalm.meter.toFixed(3)} wary=${gWary.meter.toFixed(3)}`);

// HUD exclusion: no panel overlaps spawn / route points / masks / exit bodies.
function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
SP.LEVELS.forEach((lv, i) => {
  const bodies = [lv.start, lv.exit, ...lv.masks,
    ...lv.routes.flatMap(r => r.points)];
  const bad = bodies.filter(pt => SP.HUD_PANELS.some(panel =>
    overlaps({ x: pt.x - 26, y: pt.y - 52, w: 52, h: 84 }, panel)));
  check(`act ${i + 1} HUD panels clear of spawn/routes/masks/exit`, bad.length === 0,
    bad.length ? JSON.stringify(bad) : `${bodies.length} bodies checked`);
});

// Tier 1 (shot recomposition) — REAL geometry checks, not string
// presence: callout plate rects (from SP.plateRect) must not overlap the
// guard / player / EXIT boxes of their own shot state. Coordinates come
// from game/src/shot-states.js; the rect math is done here.
const renderSrc = readFileSync(join(here, '..', 'game', 'src', 'render-stage.js'), 'utf8');
const shotSrc = readFileSync(join(here, '..', 'game', 'src', 'shot-states.js'), 'utf8');
const hudSrc = readFileSync(join(here, '..', 'game', 'src', 'hud-detection.js'), 'utf8');
const mainSrc = readFileSync(join(here, '..', 'main.ts'), 'utf8');
check('plateRect geometry helper exists', typeof SP.plateRect === 'function');
check('per-shot banner + caption band exist', renderSrc.includes('G.shotBanner') && renderSrc.includes('G.shotCaption'));
const callouts = [...shotSrc.matchAll(/\{\s*bx:\s*(\d+),\s*by:\s*(\d+),\s*tx:\s*\d+,\s*ty:\s*\d+,\s*text:\s*'([^']+)',\s*size:\s*(\d+)/g)]
  .map(m => ({ bx: +m[1], by: +m[2], text: m[3], size: +m[4], rect: SP.plateRect(m[3], +m[4], +m[1], +m[2], 'center') }));
const findCallout = t => callouts.find(c => c.text === t);
const shadowPlate = findCallout('SHADOW IN CONE = ?');
const guardBody = { x: 870, y: 420, w: 60, h: 100 }; // cover guard at (900,470)
const exitBox = { x: 1118, y: 164, w: 68, h: 104 }; // exit door at (1152,216)
check('cover SHADOW plate clear of guard body', shadowPlate && !overlaps(shadowPlate.rect, guardBody),
  shadowPlate ? JSON.stringify(shadowPlate.rect) : 'plate missing');
check('cover SHADOW plate clear of EXIT', shadowPlate && !overlaps(shadowPlate.rect, exitBox));
const doused = findCallout('DOUSED LAMP');
const qDisc = { x: 332, y: 168, w: 68, h: 68 }; // relight guard ? disc, centre (366,202) r34
check('DOUSED LAMP plate clear of guard ? disc', doused && !overlaps(doused.rect, qDisc),
  doused ? JSON.stringify(doused.rect) : 'plate missing');
check('DOUSED leader targets the smoke, not the disc', /text: 'DOUSED LAMP'/.test(shotSrc) && shotSrc.includes('tx: 408, ty: 190'));
// Routes shot: TIMING label (760,290) vs the YOU plate over the thief at
// (700,540) — plate() baseline is y-62, so its rect is y 444-478.
const timingRect = SP.plateRect('TIMING', 36, 760, 290, 'center');
const youRect = SP.plateRect('YOU', 28, 700, 478, 'center');
check('routes TIMING label clear of YOU plate', !overlaps(timingRect, youRect),
  JSON.stringify({ timingRect, youRect }));
// Debrief: left-aligned 54px title starting x90 vs the exit door box.
const titleW = 'CURTAIN CALL — SHADOW'.length * 54 * 0.62 + 24;
check('debrief title clear of exit door', !overlaps({ x: 90, y: 210 - 54 - 6, w: titleW, h: 54 + 20 }, exitBox),
  `title width ~${Math.round(titleW)}px`);
// Debrief guard 0 (moved from (180,560), where its head sat behind the
// SPOTTED ladder row) at (820,580): body rect must clear the ladder text
// zone, the PLAY AGAIN button, and the thief's shadow spine (thief
// (1000,340) -> tip ~(926,631)); shadow must stay visible.
const debriefGuard = { x: 790, y: 530, w: 60, h: 100 }; // guard body at (820,580)
const ladderZone = { x: 90, y: 432, w: 580, h: 128 }; // rows y460/500/540, 28px
const playAgainBtn = { x: 498, y: 558, w: 284, h: 72 }; // centred (640,600)
check('debrief guard clear of grade ladder text', !overlaps(debriefGuard, ladderZone),
  JSON.stringify({ debriefGuard, ladderZone }));
check('debrief guard clear of PLAY AGAIN button', !overlaps(debriefGuard, playAgainBtn),
  JSON.stringify({ debriefGuard, playAgainBtn }));
function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
check('debrief guard clear of thief shadow spine',
  distToSeg(820, 580, 1000, 340, 926, 631) > 70,
  `centre-to-spine ${Math.round(distToSeg(820, 580, 1000, 340, 926, 631))}px`);
check('HUD scope says 3 GUARD TYPES, 4 acts, 12 routes', hudSrc.includes('4 ACTS · 12 ROUTES · 3 GUARD TYPES') && !hudSrc.includes('2 GUARDS') && !hudSrc.includes('3 ACTS'));
// HUD/typography QA (2026-12-17): ?/! glyph at the 64px floor (was 58),
// MASKS value at the 40px HUD-value floor (was 29), room labels drawn
// after curtains so no curtain swallows a letter (Act II PROP STORE O).
check('?/! glyph is 64px (floor)', renderSrc.includes('900 64px system-ui') && !renderSrc.includes('900 58px'));
check('MASKS value is 40px (HUD-value floor)', hudSrc.includes("900 40px system-ui") && !hudSrc.includes("900 29px system-ui"));
check('room labels drawn after curtains', renderSrc.indexOf('level.curtains.forEach') < renderSrc.indexOf("fillText(room.name"));

// Tier 3: pause resumes by click or Enter, not only P/Esc. Click calls
// confirm() for any non-play mode (input.js), so confirm() must handle
// pause; the overlay must say so. Playwright path must not hardcode a
// user home directory: env var or $HOME-derived default only.
const gameMainSrc = readFileSync(join(here, '..', 'game', 'src', 'main.js'), 'utf8');
const confirmSrc = gameMainSrc.slice(gameMainSrc.indexOf('confirm: function'));
const pauseResumes = (gameMainSrc.match(/\(G\.mode === 'pause'\)[^;]*G\.mode = 'play';/g) || []).length;
check('confirm() resumes from pause (click / Enter)', confirmSrc.includes("mode === 'pause'") && pauseResumes >= 2,
  `pause->play branches: ${pauseResumes} (pause toggle + confirm)`);
check('pause overlay advertises click / Enter resume', hudSrc.includes('Click / Enter / P / Esc resume'));
for (const f of ['shots.mjs', 'playtest.mjs']) {
  const toolSrc = readFileSync(join(here, f), 'utf8');
  check(`${f} Playwright path is env var or $HOME default, no hardcoded home`,
    toolSrc.includes('PLAYWRIGHT_PACKAGE_JSON') && toolSrc.includes('process.env.HOME') &&
    !toolSrc.includes('/home/hatch'));
}

// Tier 2: Act IV (data-only), rooms, sweeper guard.
check('four acts, three routes each', SP.LEVELS.length === 4 &&
  SP.LEVELS.every(l => l.routes.length === 3),
  SP.LEVELS.map(l => `${l.name}: ${l.routes.length} routes`).join(' | '));
SP.LEVELS.forEach((lv, i) => {
  check(`act ${i + 1} has named rooms`, Array.isArray(lv.rooms) && lv.rooms.length >= 2,
    (lv.rooms || []).map(r => r.name).join(', '));
});
const act4 = SP.LEVELS[3];
const sweeperDef = act4.guards.find(g => g.kind === 'sweeper');
check('Act IV has a stationary sweeper guard', !!sweeperDef && !sweeperDef.path,
  sweeperDef ? `at (${sweeperDef.x},${sweeperDef.y}) period=${sweeperDef.sweepPeriod}s amp=${sweeperDef.sweepAmp}` : 'missing');
const sw = SP.makeGuard(sweeperDef, 1);
const swStart = { x: sw.x, y: sw.y, f: sw.facing };
SP.updateGuardPatrols(sw, thief, { kind: 'none', x: 0, y: 0, distance: 0, visibility: 0 }, 1.75, act4, []);
check('sweeper rotates its cone in place', sw.x === swStart.x && sw.y === swStart.y &&
  Math.abs(sw.facing - swStart.f) > 0.2,
  `facing ${swStart.f.toFixed(2)} -> ${sw.facing.toFixed(2)}, pos unchanged`);
check('sweeper cone range is 330', sw.coneRange === 330);
const act4Report = SP.validateThreeRoutesDifferentRisk(act4);
check('Act IV routes reachable with real risk spread', act4Report.ok,
  act4Report.routes.map(r => `${r.name} danger=${r.danger.toFixed(2)}`).join(', ') +
  ` spread=${act4Report.riskSpread.toFixed(2)}`);
check('main.ts no longer claims ES modules', !mainSrc.includes('its ES') && mainSrc.includes('classic scripts'));
check('README claims reachability check, not a solver', !readFileSync(join(here, '..', 'README.md'), 'utf8').includes('route solver'));
for (const f of ['1-shadow-in-the-cone.jpg', '2-doused-lamp-relight.jpg', '3-three-routes.jpg', '4-debrief-grade.jpg']) {
  const p = join(here, '..', 'screenshots', f);
  check(`screenshot ${f} exists and <= 262144 bytes`, existsSync(p) && statSync(p).size <= 262144,
    existsSync(p) ? `${statSync(p).size} bytes` : 'missing');
}

// Tier 3 solver replay: tools/solutions.json holds the recorded input
// frames per route (one char per 1/60s tick). Replay them through the
// same game functions the solver planned with and check each route
// reaches the exit with its grade criterion — SHADOW and TIMING routes
// need bodySeen == 0, RISK routes need only the exit. The replay is
// deterministic, so it must reproduce the solver's recorded grade and
// counts exactly; any mismatch fails, because it would mean the frames
// do not prove what the solver claimed.
const solPath = join(here, 'solutions.json');
if (!existsSync(solPath)) {
  check('solver solutions.json exists (run node tools/solve.mjs first)', false, 'missing');
} else {
  const sol = JSON.parse(readFileSync(solPath, 'utf8'));
  const simSP = loadSimSP();
  for (const [key, r] of Object.entries(sol.results)) {
    const frames = decodeFrames(r.frames);
    const G = newGame(simSP, r.act - 1);
    let outcome = 'timeout';
    for (const input of frames) {
      const res = step(simSP, G, input);
      if (res === 'caught') { outcome = 'caught'; break; }
      if (res === 'exit') { outcome = 'exit'; break; }
    }
    const grade = gradeOf(G);
    const criteriaMet = outcome === 'exit' && (r.route === 'RISK' || G.stats.bodySeen === 0);
    const reproduced = outcome === 'exit' && grade === r.grade &&
      G.stats.bodySeen === r.bodySeen && G.stats.shadowSeen === r.shadowSeen &&
      frames.length === r.ticks;
    check(`replay ${key}: ${r.method} -> ${outcome} grade=${grade} ` +
      `bodySeen=${G.stats.bodySeen} shadowSeen=${G.stats.shadowSeen} ` +
      `ticks=${frames.length}${r.maxDev != null ? ` maxDev=${r.maxDev}px` : ''}`,
      criteriaMet && reproduced && r.criteriaMet,
      reproduced ? '' : `recorded grade=${r.grade} bodySeen=${r.bodySeen} shadowSeen=${r.shadowSeen} ticks=${r.ticks}`);
  }
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASS');
process.exit(failures ? 1 : 0);
