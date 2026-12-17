// Solver + unit checks: proves every route in every act is winnable and
// the routes differ in risk, and pins the core shadow-detection rules.
// Run: node tools/validate.mjs
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const sandbox = { window: {}, console };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const file of ['shadow-detection.js', 'guard-vision-cones.js', 'moving-stage-lamps.js',
  'levels-three-routes.js', 'guard-patrols.js', 'thief-tools.js', 'hud-detection.js']) {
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

// Tier 1 (shot recomposition): thin hook strip, screenshot-only callouts,
// YOU marker, honest HUD scope, debrief shot — checked statically here;
// pixel/thumbnail readability is checked by the screenshot run.
import { existsSync, statSync } from 'node:fs';
const renderSrc = readFileSync(join(here, '..', 'game', 'src', 'render-stage.js'), 'utf8');
const shotSrc = readFileSync(join(here, '..', 'game', 'src', 'shot-states.js'), 'utf8');
const hudSrc = readFileSync(join(here, '..', 'game', 'src', 'hud-detection.js'), 'utf8');
const mainSrc = readFileSync(join(here, '..', 'main.ts'), 'utf8');
check('hook banner is a thin 48px strip', renderSrc.includes("fillRect(0, 64, 1280, 48)"));
check('screenshot-only callout helper exists', renderSrc.includes('SP.callout = callout'));
check('callouts drawn only from shot states', renderSrc.includes('if (G.shotCallouts)'));
check('YOU ring/label drawn on thief', renderSrc.includes("plate(ctx, t.x, t.y - 62, 'YOU'"));
check('route labels use empty-space callouts', renderSrc.includes('labelAt'));
check('cover shot has MOVING LAMP / shadow callouts (YOU drawn by drawThief)',
  shotSrc.includes("'MOVING LAMP'") && shotSrc.includes("'SHADOW IN CONE = ?'"));
check('relight shot has DOUSED / PEBBLE callouts (CAUTION on guard + HUD)',
  shotSrc.includes("'DOUSED LAMP'") && shotSrc.includes("'PEBBLE NOISE'"));
// Visual-nit fixes (17 Dec): DOUSED LAMP plate sits right of the lamp so
// its bottom (y162) clears the guard ? disc (top y168); TIMING label sits
// in open space with a near-vertical leader to its route, and the routes
// thief is nudged east so the YOU plate clears the RISK vertical segment.
check('DOUSED LAMP plate clears guard ? disc (bx 560, by 190, below clip)',
  shotSrc.includes("{ bx: 560, by: 190, tx: 420, ty: 232, text: 'DOUSED LAMP'"));
check('TIMING label in open space, leader anchored mid-route (0.45)',
  renderSrc.includes("TIMING: { x: 700, y: 290 }") && renderSrc.includes('TIMING: 0.45'));
check('routes thief nudged east so YOU plate clears RISK segment',
  shotSrc.includes('G.thief.x = 470; G.thief.y = 432;'));
check('shot 4 is a real debrief state', shotSrc.includes("name === 'debrief'") && shotSrc.includes("G.mode = 'debrief'"));
check('HUD scope says 2 GUARD TYPES, not 2 GUARDS', hudSrc.includes('2 GUARD TYPES') && !hudSrc.includes('2 GUARDS'));
check('main.ts no longer claims ES modules', !mainSrc.includes('its ES') && mainSrc.includes('classic scripts'));
for (const f of ['1-shadow-in-the-cone.jpg', '2-doused-lamp-relight.jpg', '3-three-routes.jpg', '4-debrief-grade.jpg']) {
  const p = join(here, '..', 'screenshots', f);
  check(`screenshot ${f} exists and <= 262144 bytes`, existsSync(p) && statSync(p).size <= 262144,
    existsSync(p) ? `${statSync(p).size} bytes` : 'missing');
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASS');
process.exit(failures ? 1 : 0);
