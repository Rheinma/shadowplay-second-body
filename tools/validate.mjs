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
  'render-stage.js', 'shot-states.js']) {
  vm.runInContext(readFileSync(join(here, '..', 'game', 'src', file), 'utf8'), sandbox, { filename: file });
}
const SP = sandbox.SP;
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures++;
}
// Documentation checks are reported separately from behaviour tests:
// string presence proves a claim is written down, never that it works.
function docCheck(name, ok, detail = '') {
  console.log((ok ? 'DOC PASS' : 'DOC FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures++;
}
const simSP = loadSimSP();
import { refreshDerived as simRefresh } from './sim.mjs';
console.log('-- behaviour --');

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

// Shadow occlusion geometry: no shadow polygon edge or spine may cross
// a solid wall/crate/curtain. Regression for Rhein's puppet-shot spot:
// puppet west of Act II centre wall, decoy shadow used to reappear east
// of the wall inside the east guard's cone. Now every lateral ray
// terminates at the first solid face, for thief and puppet alike.
function shadowCrossesSolid(origin, shadow, level) {
  const blockers = SP.sightBlockers(level);
  const segments = [[origin, shadow.tip]];
  shadow.points.forEach((pt, i) =>
    segments.push([pt, shadow.points[(i + 1) % shadow.points.length]]));
  return segments.some(([a, b]) =>
    blockers.some(r => SP.segmentCrossesRect(a.x, a.y, b.x, b.y, r)));
}
{
  const act2 = SP.LEVELS[1];
  const puppet = { x: 560, y: 300, facing: 0.6 };
  const decoy = SP.castShadowPolygon(puppet, { x: 340, y: 222, radius: 262 }, act2);
  check('puppet decoy shadow stops at centre wall, never crosses it',
    decoy.occluded && decoy.tip.x < 620 &&
    !shadowCrossesSolid(puppet, decoy, act2),
    `tip=${Math.round(decoy.tip.x)},${Math.round(decoy.tip.y)} length=${Math.round(decoy.length)} raw=${Math.round(decoy.rawLength)}`);
  const thiefWest = { x: 560, y: 300, facing: 0, crouching: false };
  const thiefShadow = SP.castShadowPolygon(thiefWest, { x: 340, y: 222, radius: 262 }, act2);
  check('thief shadow stops at centre wall, never crosses it',
    thiefShadow.occluded && thiefShadow.tip.x < 620 &&
    !shadowCrossesSolid(thiefWest, thiefShadow, act2),
    `tip=${Math.round(thiefShadow.tip.x)},${Math.round(thiefShadow.tip.y)}`);
  // A ray that slips past a pillar edge keeps its spine: cover shot.
  const coverThief = { x: 720, y: 350, facing: 0.3, crouching: false };
  const coverShadow = SP.castShadowPolygon(coverThief, { x: 370, y: 228, radius: 272 }, SP.LEVELS[0]);
  check('cover shadow spine slips past pillar, polygon crosses no solid',
    coverShadow.length > 140 && !shadowCrossesSolid(coverThief, coverShadow, SP.LEVELS[0]),
    `length=${Math.round(coverShadow.length)} tip=${Math.round(coverShadow.tip.x)},${Math.round(coverShadow.tip.y)} occluded=${coverShadow.occluded}`);
}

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

// Critique round 2 (shot camera) — REAL geometry checks, not string
// presence: callout plate rects (SP.plateRect, screen px in shot mode)
// must not overlap the screen-space guard / player / pillar / EXIT /
// ?-bubble boxes of their own shot. Screen boxes are the world boxes
// mapped through each shot camera (cover 1.3x cx255 cy155, puppet
// 1.3x cx241 cy145, routes 1.12x cx215 cy138, debrief 1.22x cx210
// cy162; stage viewport y108-632). Applied-state checks (exposure,
// GHOST stats, shadow in frame) run after the H-annotation stubs
// below, where SP.startAct/refreshDerived exist in this VM.
const renderSrc = readFileSync(join(here, '..', 'game', 'src', 'render-stage.js'), 'utf8');
const shotSrc = readFileSync(join(here, '..', 'game', 'src', 'shot-states.js'), 'utf8');
const hudSrc = readFileSync(join(here, '..', 'game', 'src', 'hud-detection.js'), 'utf8');
const mainSrc = readFileSync(join(here, '..', 'main.ts'), 'utf8');
check('plateRect geometry helper exists', typeof SP.plateRect === 'function');
check('shot camera helpers exist', typeof SP.worldToScreen === 'function' &&
  typeof SP.screenRect === 'function' && SP.SHOT_STAGE.y === 108);
docCheck('one-line shot banner merges hook + caption', renderSrc.includes('G.shotBanner') &&
  renderSrc.includes('G.shotCaption') && renderSrc.includes('One-line banner'));
const scales = [...shotSrc.matchAll(/shotCamera = \{ scale: ([0-9.]+)/g)].map(m => +m[1]);
check('shot cameras: cover/puppet 1.3x, routes >=1.12x, debrief >=1.19x',
  scales.length === 4 && scales[0] === 1.3 && scales[1] === 1.3 &&
  scales[2] >= 1.12 && scales[3] >= 1.19, `scales=${scales.join(',')}`);
// One-line banner fit: hook (left) + caption (right) + margins < 1280
// with conservative per-char advances (0.62em hook, 0.58em caption).
const banners = [...shotSrc.matchAll(/shotBanner = '([^']+)'/g)].map(m => m[1]);
const captions = [...shotSrc.matchAll(/shotCaption = '([^']+)'/g)].map(m => m[1]);
check('four shot banners + captions, each pair fits one line',
  banners.length === 4 && captions.length === 4 && banners.every((b, i) => {
    const hookW = b.length * (b.length > 30 ? 32 : 36) * 0.62;
    const capW = captions[i].length * 20 * 0.58;
    return hookW + capW + 48 < 1280;
  }), banners.map((b, i) => `${b} | ${captions[i]}`).join(' ;; '));
const callouts = [...shotSrc.matchAll(/\{\s*bx:\s*(\d+),\s*by:\s*(\d+),\s*tx:\s*\d+,\s*ty:\s*\d+,\s*text:\s*'([^']+)',\s*size:\s*(\d+)/g)]
  .map(m => ({ bx: +m[1], by: +m[2], text: m[3], size: +m[4], rect: SP.plateRect(m[3], +m[4], +m[1], +m[2], 'center') }));
const findCallout = t => callouts.find(c => c.text === t);
check('all shot callout plates inside stage viewport y108-632',
  callouts.length === 4 && callouts.every(c =>
    c.rect.x >= 8 && c.rect.x + c.rect.w <= 1272 &&
    c.rect.y >= 108 && c.rect.y + c.rect.h <= 632),
  callouts.map(c => `${c.text}@${Math.round(c.rect.x)},${Math.round(c.rect.y)}`).join(' | '));
// Cover screen boxes (camera 1.3x cx255 cy155).
const coverBoxes = {
  guard: { x: 845, y: 219, w: 78, h: 130 },
  exitPlate: { x: 1079, y: 242, w: 174, h: 94 },
  pillar: { x: 659, y: 216, w: 70, h: 153 },
  thief: { x: 566, y: 289, w: 78, h: 120 },
  youPlate: { x: 546, y: 237, w: 117, h: 62 },
  bubble: { x: 840, y: 117, w: 88, h: 88 }
};
for (const t of ['MOVING LAMP', 'SHADOW IN CONE = ?']) {
  const plate = findCallout(t);
  const bad = plate && Object.entries(coverBoxes)
    .filter(([, box]) => overlaps(plate.rect, box)).map(([n]) => n);
  check(`cover ${t} plate clear of guard/EXIT/pillar/thief/YOU/?`,
    !!plate && bad.length === 0, bad && bad.length ? bad.join(',') : JSON.stringify(plate && plate.rect));
}
check('cover ? bubble clear of pillar crate',
  !overlaps(coverBoxes.bubble, coverBoxes.pillar),
  `bubble x${coverBoxes.bubble.x}-${coverBoxes.bubble.x + coverBoxes.bubble.w} pillar x${coverBoxes.pillar.x}-${coverBoxes.pillar.x + coverBoxes.pillar.w}`);
check('cover thief body fully west of pillar (behind cover)',
  coverBoxes.thief.x + coverBoxes.thief.w < coverBoxes.pillar.x,
  `thief right ${coverBoxes.thief.x + coverBoxes.thief.w} pillar left ${coverBoxes.pillar.x}`);
// Puppet screen boxes (camera 1.3x cx241 cy145; EXIT door clears banner).
const puppetBoxes = {
  puppet: { x: 277, y: 214, w: 68, h: 120 },
  baitGuard: { x: 233, y: 418, w: 78, h: 130 },
  thief: { x: 714, y: 424, w: 78, h: 120 },
  exitPlate: { x: 1097, y: 258, w: 174, h: 94 },
  bubble: { x: 228, y: 341, w: 88, h: 88 },
  southCrateW: { x: 116, y: 586, w: 338, h: 57 },
  southCrateE: { x: 792, y: 586, w: 312, h: 57 },
  wallS: { x: 493, y: 534, w: 36, h: 114 },
  // Pebble-noise staging (east guard investigates the landed pebble):
  // guard body, ? disc, ear cause disc, NE mask and the outer noise
  // ring (centre screen 1175,531, r 61) — the NOISE plate must clear
  // every one, and the ring itself must clear EXIT plate + HUD strip.
  eastGuard: { x: 974, y: 367, w: 78, h: 174 },
  eastBubble: { x: 969, y: 310, w: 88, h: 88 },
  eastCauseDisc: { x: 1046, y: 307, w: 42, h: 42 },
  maskNE: { x: 896, y: 190, w: 78, h: 78 },
  pebbleRing: { x: 1115, y: 470, w: 121, h: 121 }
};
for (const t of ['PUPPET (Q)', 'DECOY = ?']) {
  const plate = findCallout(t);
  const bad = plate && Object.entries(puppetBoxes)
    .filter(([, box]) => overlaps(plate.rect, box)).map(([n]) => n);
  check(`puppet ${t} plate clear of bodies/EXIT/?/crates/wall`,
    !!plate && bad.length === 0, bad && bad.length ? bad.join(',') : JSON.stringify(plate && plate.rect));
}
check('puppet shot banner + caption explain the rule',
  shotSrc.includes('A SHADOW WITH NOBODY IN IT') &&
  shotSrc.includes('Q PLANTS A PUPPET') &&
  shotSrc.includes('METER = GUARD FOOLED') &&
  !shotSrc.includes("text: 'NOISE = ?'"));
check('puppet pebble ring clear of EXIT plate, east guard and HUD strip',
  !overlaps(puppetBoxes.pebbleRing, puppetBoxes.exitPlate) &&
  !overlaps(puppetBoxes.eastCauseDisc, puppetBoxes.exitPlate) &&
  !overlaps(puppetBoxes.eastBubble, puppetBoxes.exitPlate) &&
  !overlaps(puppetBoxes.pebbleRing, puppetBoxes.eastGuard) &&
  puppetBoxes.pebbleRing.y + puppetBoxes.pebbleRing.h <= 632 &&
  puppetBoxes.pebbleRing.x + puppetBoxes.pebbleRing.w <= 1272,
  `ring x${puppetBoxes.pebbleRing.x}-${puppetBoxes.pebbleRing.x + puppetBoxes.pebbleRing.w} y${puppetBoxes.pebbleRing.y}-${puppetBoxes.pebbleRing.y + puppetBoxes.pebbleRing.h}`);
// Routes labels (screen-space layout) vs YOU / EXIT / guards / masks.
const routeLayout = SP.routeLabelLayout(
  { level: SP.LEVELS[1], shotCamera: { scale: 1.12, cx: 215, cy: 138 } });
const routeBoxes = {
  youPlate: { x: 549, y: 416, w: 90, h: 54 },
  exitPlate: { x: 975, y: 242, w: 150, h: 81 },
  guard0: { x: 174, y: 135, w: 67, h: 150 },
  guard1: { x: 901, y: 339, w: 67, h: 150 },
  maskCentre: { x: 438, y: 373, w: 67, h: 67 },
  maskNE: { x: 801, y: 187, w: 67, h: 67 }
};
// Critique 3: bottom route legs (world y584) clear the HUD strip and
// the YOU plate clears the centre mask in the routes shot.
check('routes bottom legs clear HUD, YOU plate clear of centre mask',
  108 + (584 - 138) * 1.12 + 8 <= 632 &&
  !overlaps(routeBoxes.youPlate, routeBoxes.maskCentre),
  `leg screen y${Math.round(108 + (584 - 138) * 1.12)}`);
for (const lab of routeLayout) {
  const bad = Object.entries(routeBoxes)
    .filter(([, box]) => overlaps(lab.rect, box)).map(([n]) => n);
  const other = routeLayout.filter(o => o !== lab && overlaps(lab.rect, o.rect))
    .map(o => o.text);
  check(`routes ${lab.text} label clear of YOU/EXIT/guards/masks/labels`,
    bad.length === 0 && other.length === 0,
    [...bad, ...other].join(',') || JSON.stringify(lab.rect));
}
// Debrief compact panel vs screen bodies (camera 1.22x cx210 cy162):
// panel covers empty south-west floor only, level visible around it.
const panel = SP.SHOT_DEBRIEF_PANEL;
const debriefBoxes = {
  thief: { x: 927, y: 257, w: 73, h: 112 },
  exitDoor: { x: 1108, y: 110, w: 83, h: 127 },
  sweeper: { x: 561, y: 284, w: 73, h: 134 },
  lampBearer: { x: 1000, y: 478, w: 73, h: 122 },
  patrol: { x: 12, y: 264, w: 73, h: 122 }
};
check('debrief compact panel inside stage, clear of every body/EXIT',
  !!panel && panel.y >= 108 && panel.y + panel.h <= 632 && panel.w <= 440 && panel.h <= 160 &&
  Object.values(debriefBoxes).every(box => !overlaps(panel, box)),
  JSON.stringify(panel));
function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
check('debrief panel clear of thief shadow spine (shadow visible)',
  distToSeg(panel.x + panel.w, panel.y, 964, 325, 886, 680) > 300,
  `panel corner to spine ${Math.round(distToSeg(panel.x + panel.w, panel.y, 964, 325, 886, 680))}px`);
docCheck('HUD scope says 3 GUARD TYPES, 4 acts, 12 routes', hudSrc.includes('4 ACTS · 12 ROUTES · 3 GUARD TYPES') && !hudSrc.includes('2 GUARDS') && !hudSrc.includes('3 ACTS'));
// HUD/typography QA (2026-12-17): ?/! glyph at the 64px floor (was 58),
// MASKS value at the 40px HUD-value floor (was 29), room labels drawn
// after curtains so no curtain swallows a letter (Act II PROP STORE O).
docCheck('?/! glyph is 64px (floor)', renderSrc.includes('900 64px system-ui') && !renderSrc.includes('900 58px'));
docCheck('MASKS value is 40px (HUD-value floor)', hudSrc.includes("900 40px system-ui") && !hudSrc.includes("900 29px system-ui"));
docCheck('room labels drawn after curtains', renderSrc.indexOf('level.curtains.forEach') < renderSrc.indexOf("fillText(room.name"));

// Tier 3: pause resumes by click or Enter, not only P/Esc. Click calls
// confirm() for any non-play mode (input.js), so confirm() must handle
// pause; the overlay must say so. Playwright path must not hardcode a
// user home directory: env var or $HOME-derived default only.
const gameMainSrc = readFileSync(join(here, '..', 'game', 'src', 'main.js'), 'utf8');
const confirmSrc = gameMainSrc.slice(gameMainSrc.indexOf('confirm: function'));
const pauseResumes = (gameMainSrc.match(/\(G\.mode === 'pause'\)[^;]*G\.mode = 'play';/g) || []).length;
docCheck('confirm() resumes from pause (click / Enter)', confirmSrc.includes("mode === 'pause'") && pauseResumes >= 2,
  `pause->play branches: ${pauseResumes} (pause toggle + confirm)`);
docCheck('pause overlay advertises click / Enter resume', hudSrc.includes('Click / Enter / P / Esc resume'));
for (const f of ['shots.mjs', 'playtest.mjs']) {
  const toolSrc = readFileSync(join(here, f), 'utf8');
  docCheck(`${f} Playwright path is env var or $HOME default, no hardcoded home`,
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
// Verdict polish: decoy stare expires and sweep return is smooth, no snap.
{
  const g = SP.makeGuard(sweeperDef, 1);
  g.state = 'suspicious'; g.cause = 'decoy'; g.meter = 0.5;
  g.stimulus = { x: g.x + 200, y: g.y }; g.facing = 0;
  const ev = [], thief = { x: 0, y: 0 };
  SP.updateGuardPatrols(g, thief, { kind: 'decoy', x: g.x + 200, y: g.y }, 1 / 60, act4, ev);
  check('sweeper stares at live decoy', g.decoyHoldFor > 0);
  let maxStep = 0, prev = g.facing;
  for (let i = 0; i < 240; i++) {
    SP.updateGuardPatrols(g, thief, { kind: 'none' }, 1 / 60, act4, ev);
    let d = Math.abs(g.facing - prev); if (d > Math.PI) d = 2 * Math.PI - d;
    maxStep = Math.max(maxStep, d); prev = g.facing;
  }
  check('sweeper decoy hold expires, sweep return never snaps',
    g.decoyHoldFor === 0 && maxStep <= (1 / 60) * 2.2 + 1e-9,
    `hold=${g.decoyHoldFor} maxStep=${maxStep.toFixed(4)}rad/frame`);
}
const act4Report = SP.validateThreeRoutesDifferentRisk(act4);
check('Act IV routes reachable with real risk spread', act4Report.ok,
  act4Report.routes.map(r => `${r.name} danger=${r.danger.toFixed(2)}`).join(', ') +
  ` spread=${act4Report.riskSpread.toFixed(2)}`);
docCheck('main.ts no longer claims ES modules', !mainSrc.includes('its ES') && mainSrc.includes('classic scripts'));
docCheck('README claims reachability check, not a solver', !readFileSync(join(here, '..', 'README.md'), 'utf8').includes('route solver'));
for (const f of ['1-shadow-in-the-cone.jpg', '2-puppet-decoy.jpg', '3-three-routes.jpg', '4-debrief-grade.jpg']) {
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
  // No two routes in an act may share identical recorded frames
  // (Act II TIMING/SHADOW once did), and Act II trajectories must stay
  // within 100px of their redrawn route polylines.
  for (let act = 1; act <= 4; act++) {
    const frames = ['TIMING', 'SHADOW', 'RISK'].map(n => sol.results[`act${act}-${n}`].frames);
    check(`act ${act} route recordings are pairwise distinct`,
      new Set(frames).size === 3);
  }
  check('act 2 trajectories within 100px of route polylines',
    ['TIMING', 'SHADOW', 'RISK'].every(n => sol.results[`act2-${n}`].maxDev <= 100),
    ['TIMING', 'SHADOW', 'RISK'].map(n => `${n}=${sol.results[`act2-${n}`].maxDev}px`).join(' '));
  // Puppet replay: same frames, one puppet plant at the recorded tick.
  const demo = sol.puppetDemo;
  check('puppet demo recording exists with puppet bit', !!demo &&
    decodeFrames(demo.frames).some(f => f.puppet));
  if (demo) {
    const runDemo = (frames) => {
      const G = newGame(simSP, demo.act - 1);
      let outcome = 'timeout';
      for (const input of frames) {
        const res = step(simSP, G, input);
        if (res !== 'play') { outcome = res; break; }
      }
      return { outcome, G, grade: gradeOf(G) };
    };
    const withP = runDemo(decodeFrames(demo.frames));
    const without = runDemo(decodeFrames(demo.frames).map(f => ({ ...f, puppet: false })));
    check('puppet replay reaches exit unseen (bodySeen 0) and fools a guard',
      withP.outcome === 'exit' && withP.G.stats.bodySeen === 0 && withP.G.stats.fooled >= 1,
      `grade=${withP.grade} shadowSeen=${withP.G.stats.shadowSeen} fooled=${withP.G.stats.fooled}`);
    check('same frames without puppet fool nobody (no sighting-reduction claim)',
      without.G.stats.fooled === 0 && without.G.stats.shadowSeen === withP.G.stats.shadowSeen,
      `without: ${without.outcome} grade=${without.grade} shadowSeen=${without.G.stats.shadowSeen} fooled=${without.G.stats.fooled}`);
  }
  // Puppet-necessity bounded search (tools/puppet-proof.mjs): replay
  // its recorded frames. A no-puppet GHOST replay must reproduce
  // GHOST with no plant bit anywhere; a puppet win must reproduce
  // GHOST + fooled, and the necessity flag may only be set when a
  // puppet win exists on a route with no no-puppet GHOST replay.
  const proof = sol.puppetProofSearch;
  check('puppet-proof search report exists (run node tools/puppet-proof.mjs)',
    !!proof && !!proof.routes && typeof proof.necessityFound === 'boolean');
  if (proof) {
    const replay = (act, frames) => {
      const G = newGame(simSP, act - 1);
      let outcome = 'timeout';
      for (const input of frames) {
        const res = step(simSP, G, input);
        if (res !== 'play') { outcome = res; break; }
      }
      return { outcome, G, grade: gradeOf(G) };
    };
    for (const [key, entry] of Object.entries(proof.routes)) {
      const ghost = entry.noPuppet && entry.noPuppet.ghostReplay;
      if (ghost) {
        const frames = decodeFrames(ghost.frames);
        const run = replay(entry.act, frames);
        check(`puppet-proof ${key}: no-puppet strict replay is GHOST`,
          run.outcome === 'exit' && run.grade === 'GHOST' &&
          run.G.stats.fooled === 0 && !frames.some(f => f.puppet) &&
          frames.length === ghost.ticks,
          `${run.outcome} grade=${run.grade} shadowSeen=${run.G.stats.shadowSeen} bodySeen=${run.G.stats.bodySeen} ticks=${frames.length}`);
      }
      const win = entry.puppet && entry.puppet.win;
      if (win) {
        const frames = decodeFrames(win.frames);
        const run = replay(entry.act, frames);
        const plants = frames.filter(f => f.puppet).length;
        check(`puppet-proof ${key}: puppet replay is GHOST and fools a guard`,
          run.outcome === 'exit' && run.grade === 'GHOST' &&
          run.G.stats.fooled >= 1 && plants === 1 && frames.length === win.ticks,
          `${run.outcome} grade=${run.grade} fooled=${run.G.stats.fooled} plants=${plants} ticks=${frames.length}`);
      }
    }
    const qualifying = Object.values(proof.routes).some(e =>
      !(e.noPuppet && e.noPuppet.ghostReplay) && e.puppet && e.puppet.win &&
      e.puppet.controlNoPlant &&
      (!e.puppet.controlNoPlant.executed ||
        e.puppet.controlNoPlant.executed.grade !== 'GHOST'));
    check('puppet-proof necessity flag matches recorded replays',
      proof.necessityFound === qualifying,
      `necessityFound=${proof.necessityFound}`);
  }
}

// ---- Puppet decoy behaviour (Q) ----
{
  // 1. Allowance: two plants, third refused; too-close refused.
  const G = newGame(simSP, 0);
  G.thief.x = 500; G.thief.y = 500; simRefresh(simSP, G);
  const p1 = simSP.plantPuppet(G);
  G.thief.x = 530;
  const tooClose = simSP.plantPuppet(G);
  G.thief.x = 650;
  const p2 = simSP.plantPuppet(G);
  G.thief.x = 800;
  const third = simSP.plantPuppet(G);
  check('puppet: plant reduces allowance, third and too-close refused',
    !!p1 && !tooClose && !!p2 && !third && G.puppets.length === 2 && G.puppetsLeft === 0,
    `left=${G.puppetsLeft} planted=${G.puppets.length} msg=${G.puppetMsg}`);
}
function puppetStaging() {
  const G = newGame(simSP, 1);
  // Freeze lamp rails so step() cannot move the staging lamps away.
  G.lamps[0].x = G.lamps[0].x1 = G.lamps[0].x2 = 340;
  G.lamps[0].y = G.lamps[0].y1 = G.lamps[0].y2 = 222;
  G.lamps[1].x = G.lamps[1].x1 = G.lamps[1].x2 = 920;
  G.lamps[1].y = G.lamps[1].y1 = G.lamps[1].y2 = 588;
  G.thief.x = 820; G.thief.y = 470; G.thief.crouching = false;
  G.guards[0].x = 450; G.guards[0].y = 465;
  G.guards[1].x = 1020; G.guards[1].y = 428; G.guards[1].facing = 0;
  G.puppets = [{ x: 480, y: 280, facing: 0.6, age: 0, shadow: null, fooledGuards: {} }];
  G.puppetsLeft = 1;
  simRefresh(simSP, G);
  G.guards[0].facing = Math.atan2(G.puppets[0].shadow.tip.y - 465, G.puppets[0].shadow.tip.x - 450);
  return G;
}
{
  // 2. Light vs dark shadow.
  const G = puppetStaging();
  const litShadow = G.puppets[0].shadow;
  const darkShadow = simSP.puppetShadow(G, { x: 300, y: 598, facing: 0 });
  check('puppet: lamplight shadow is long, darkness is a stub',
    !litShadow.dark && litShadow.length > 140 && litShadow.occluded && darkShadow.dark && darkShadow.length < 60,
    `lit=${Math.round(litShadow.length)}px dark=${Math.round(darkShadow.length)}px`);
  // 3. Decoy exposure: guard investigates the tip, lastSeen untouched.
  const guard = G.guards[0];
  guard.lastSeen = { x: 111, y: 222 };
  guard.meter = 0.6;
  const exposure = simSP.decoyExposure(guard, G.puppets, [litShadow], G.level);
  const distBefore = simSP.dist(guard.x, guard.y, exposure.x, exposure.y);
  simSP.updateGuardPatrols(guard, G.thief, exposure, 1 / 60, G.level, []);
  for (let i = 0; i < 120; i++) {
    simSP.updateGuardPatrols(guard, G.thief, exposure, 1 / 60, G.level, []);
  }
  check('puppet: decoy in cone, guard heads to visible shadow point, lastSeen unchanged',
    exposure.kind === 'decoy' && (!guard.stimulus || (guard.stimulus.x === exposure.x && guard.stimulus.y === exposure.y)) &&
    !simSP.circleHitsSolid(exposure.x, exposure.y, 15, G.level) &&
    guard.lastSeen.x === 111 && guard.lastSeen.y === 222 &&
    simSP.dist(guard.x, guard.y, exposure.x, exposure.y) < distBefore,
    `stimulus=(${Math.round(exposure.x)},${Math.round(exposure.y)}) state=${guard.state}`);
  // 7. Doused lamp kills the decoy.
  G.lamps[0].lit = false;
  simRefresh(simSP, G);
  const dousedShadow = G.puppets[0].shadow;
  check('puppet: doused lamp means no decoy exposure',
    dousedShadow.dark &&
    simSP.decoyExposure(G.guards[0], G.puppets, [dousedShadow], G.level).kind === 'none');
}
{
  // 4. Meter cap: decoy alone never alerts.
  const G = puppetStaging();
  const guard = G.guards[0];
  const exposure = simSP.decoyExposure(guard, G.puppets, [G.puppets[0].shadow], G.level);
  for (let i = 0; i < 1200; i++) {
    simSP.updateGuardPatrols(guard, G.thief, exposure, 1 / 60, G.level, []);
  }
  check('puppet: decoy meter caps at 0.82, never alert',
    Math.abs(guard.meter - 0.82) < 1e-9 && guard.state !== 'alert',
    `meter=${guard.meter.toFixed(2)} state=${guard.state}`);
  // 5. Alert guard ignores decoys; a sweeper turns toward the decoy
  // shadow instead of walking (critique round 2, Option A mechanic).
  guard.state = 'alert';
  const alertExp = simSP.decoyExposure(guard, G.puppets, [G.puppets[0].shadow], G.level);
  const G4 = newGame(simSP, 3);
  const sweeper = G4.guards.find(g => g.kind === 'sweeper');
  sweeper.facing = 0;
  G4.puppets = [{ x: 840, y: 300, facing: 0.6, age: 0, shadow: null, fooledGuards: {} }];
  simRefresh(simSP, G4);
  const sweepExp = simSP.decoyExposure(sweeper, G4.puppets, [G4.puppets[0].shadow], G4.level);
  check('puppet: alert guard ignores decoy, sweeper takes the bait',
    alertExp.kind === 'none' && sweepExp.kind === 'decoy',
    `alert=${alertExp.kind} sweeper=${sweepExp.kind}`);
}
{
  // 5b. Real exposure wins over decoy in the full step.
  const G = puppetStaging();
  G.thief.x = 560; G.thief.y = 380; // lit body in the patrol guard's cone
  simRefresh(simSP, G);
  step(simSP, G, { left: false, right: false, up: false, down: false, crouch: false, sprint: false, puppet: false });
  check('puppet: real exposure overrides decoy',
    G.guards[0].cause === 'body' && G.stats.fooled === 0,
    `cause=${G.guards[0].cause} fooled=${G.stats.fooled}`);
  // 8. Decoy sightings count as fooled, never shadow/body seen.
  const G2 = puppetStaging();
  G2.thief.x = 300; G2.thief.y = 584; // thief safe in darkness: decoy only
  simRefresh(simSP, G2);
  G2.guards[0].meter = 0.58; G2.guards[0].state = 'investigate';
  G2.guards[0].stimulus = { ...G2.puppets[0].shadow.tip };
  for (let i = 0; i < 60; i++) {
    step(simSP, G2, { left: false, right: false, up: false, down: false, crouch: true, sprint: false, puppet: false });
  }
  check('puppet: decoy counts fooled, not shadowSeen/bodySeen',
    G2.stats.fooled >= 1 && G2.stats.shadowSeen === 0 && G2.stats.bodySeen === 0,
    `fooled=${G2.stats.fooled} shadowSeen=${G2.stats.shadowSeen} bodySeen=${G2.stats.bodySeen}`);
}
{
  // 6. Tear + caution, and expiry.
  const G = puppetStaging();
  G.puppets[0].fooledGuards = { 0: true };
  G.stats.fooled = 1; // counted when decoy exposure occurred
  G.guards[0].x = 505; G.guards[0].y = 300; G.guards[0].state = 'investigate';
  const events = [];
  simSP.updatePuppets(G, 1 / 60, events);
  check('puppet: fooled guard within 40px tears it and enters CAUTION 8s',
    G.puppets.length === 0 && G.guards[0].cautionFor >= 7.9 && G.stats.fooled === 1,
    `caution=${G.guards[0].cautionFor.toFixed(1)}s fooled=${G.stats.fooled}`);
  const G2 = puppetStaging();
  G2.puppets[0].age = 25.1;
  simSP.updatePuppets(G2, 1 / 60, []);
  check('puppet: expires after 25s', G2.puppets.length === 0);
}

{
  // B1: tearing never resets an alert/search guard.
  for (const state of ['alert', 'search']) {
    const G = puppetStaging();
    G.puppets[0].fooledGuards = { 0: true };
    G.stats.fooled = 1;
    const guard = G.guards[0];
    guard.x = 510; guard.y = 310; guard.state = state; guard.meter = 0.95;
    simSP.updatePuppets(G, 1 / 60, []);
    check(`puppet: ${state} guard near puppet is not reset by tearing`,
      G.puppets.length === 1 && guard.state === state && guard.meter === 0.95 &&
      !guard.cautionFor && G.stats.fooled === 1,
      `state=${guard.state} caution=${guard.cautionFor} puppets=${G.puppets.length}`);
  }
  // B2: passive contact by an unfooled guard does nothing.
  const G = puppetStaging();
  G.puppets[0].x = 300; G.puppets[0].y = 562; // dark, on nobody's bait
  simRefresh(simSP, G);
  const guard = G.guards[0];
  guard.x = 320; guard.y = 550; guard.state = 'patrol';
  simSP.updatePuppets(G, 1 / 60, []);
  check('puppet: unfooled guard passing dark puppet does not tear/caution/fool',
    G.puppets.length === 1 && !guard.cautionFor && G.stats.fooled === 0,
    `caution=${guard.cautionFor} fooled=${G.stats.fooled} puppets=${G.puppets.length}`);
  // B3: investigation target is reachable even when the tip is blocked.
  const blocked = simSP.reachableShadowTarget({ x: 634, y: 500 }, G.level);
  check('puppet: blocked shadow target clamps to reachable floor',
    !simSP.circleHitsSolid(blocked.x, blocked.y, 15, G.level) &&
    blocked.x >= 52 && blocked.x <= 1228 && blocked.y >= 166 && blocked.y <= 608,
    `target=(${Math.round(blocked.x)},${Math.round(blocked.y)})`);
  const G3 = puppetStaging();
  const shadow = G3.puppets[0].shadow;
  shadow.tip = { x: 634, y: 500 }; // geometric tip inside the wall
  const exp3 = simSP.decoyExposure(G3.guards[0], G3.puppets, [shadow], G3.level);
  check('puppet: decoy stimulus is visible sample, not blocked tip',
    exp3.kind === 'decoy' && !(exp3.x === 634 && exp3.y === 500) &&
    !simSP.circleHitsSolid(exp3.x, exp3.y, 15, G3.level),
    `stimulus=(${Math.round(exp3.x)},${Math.round(exp3.y)})`);
}
{
  // V1: centre HUD segments keep 12px padding with longest strings.
  const fake = { thief: { pebbles: 5, crouching: true, sprinting: false }, puppetsLeft: 2, actTime: 599, dousable: {} };
  for (const caution of [0, 9]) {
    const segs = SP.centreHudSegments(fake, caution).map(seg => {
      const w = seg.text.length * 18 * 0.58; // measured system-ui bold advance
      return { ...seg, rect: { x: seg.align === 'right' ? seg.x - w : seg.x, y: seg.y - 18, w, h: 24 } };
    });
    const inside = segs.every(seg => seg.rect.x >= 500 && seg.rect.x + seg.rect.w <= 874);
    const rows = [656, 680, 704].every(y => {
      const row = segs.filter(seg => seg.y === y).sort((a, b) => a.rect.x - b.rect.x);
      return row.every((seg, i) => i === 0 || seg.rect.x >= row[i - 1].rect.x + row[i - 1].rect.w + 8);
    });
    check(`centre HUD padding/no-overlap (caution=${caution})`, inside && rows,
      segs.map(seg => `${seg.text}@${Math.round(seg.rect.x)}..${Math.round(seg.rect.x + seg.rect.w)}`).join(' | '));
  }
}
{
  // V3: H-mode plates in every shot state overlap no plate/body.
  SP.startAct = function (G, actIndex) {
    G.actIndex = actIndex; G.level = SP.LEVELS[actIndex];
    G.thief = SP.makeThief(G.level.start);
    G.guards = G.level.guards.map((def, i) => SP.makeGuard(def, i));
    G.lamps = G.level.lamps.map(SP.makeLamp);
    G.pebbles = []; G.puppets = [];
    G.puppetsLeft = G.level.puppets ?? SP.PUPPET_ALLOWANCE;
    G.puppetMsg = ''; G.puppetMsgFor = 0;
    G.masksTaken = G.level.masks.map(() => false);
    G.actTime = 0; G.toastFor = 7; G.showRoutes = false;
    // Mirror main.js: starting an act clears every shot field.
    G.shotName = null; G.shotBanner = null; G.shotCaption = null;
    G.shotCallouts = null; G.shotCamera = null;
    G.stats = { shadowSeen: 0, bodySeen: 0, fooled: 0 }; G.seenFlags = {};
    SP.updateMovingStageLamps(G.lamps, G.time || 0, 0);
    SP.refreshDerived(G);
  };
  SP.refreshDerived = function (G) {
    G.sources = SP.unionLampLightMap(G.lamps, G.guards);
    G.thief.lit = SP.thiefIsLit(G.thief, G.sources, G.level);
    G.shadow = SP.castShadowPolygon(G.thief,
      SP.shadowLengthFromNearestLamp(G.thief, G.sources, G.level), G.level);
    G.puppets.forEach(p => { p.shadow = SP.puppetShadow(G, p); });
    G.detection = SP.shadowDetectionMeter(G.guards);
    G.dousable = SP.nearestDousableLamp(G.thief, G.lamps);
  };
  for (const shot of ['cover', 'puppet', 'routes', 'debrief']) {
    const G = { mode: 'menu', actIndex: 0, level: SP.LEVELS[0], time: 0,
      thief: SP.makeThief(SP.LEVELS[0].start), guards: [], lamps: [], sources: [],
      pebbles: [], puppets: [], puppetsLeft: 2, puppetMsg: '', puppetMsgFor: 0,
      shadow: null, detection: { value: 0, cause: 'shadow', guard: null },
      masksTaken: [false, false, false], dousable: null, actTime: 0,
      toastFor: 0, showRoutes: false, showAnnotations: true, frozen: false,
      stats: { shadowSeen: 0, bodySeen: 0, fooled: 0 }, seenFlags: {} };
    SP.applyShotState(G, shot);
    G.showAnnotations = true;
    const plates = SP.annotationPlates(G);
    // Display-space bodies: annotation plates are screen px under
    // the shot camera, so body boxes map through it too.
    const bodies = [SP.screenRect(G, { x: G.thief.x - 30, y: G.thief.y - 56, w: 60, h: 92 }),
      ...G.guards.map(g => SP.screenRect(G, { x: g.x - 30, y: g.y - 84, w: 60, h: 134 })),
      ...G.puppets.map(p => SP.screenRect(G, { x: p.x - 26, y: p.y - 54, w: 52, h: 96 }))];
    const bad = [];
    const shotPlates = (G.shotCallouts || []).map(c => ({
      text: c.text, rect: SP.plateRect(c.text, c.size, c.bx, c.by, 'center') }));
    if (G.showRoutes) {
      SP.routeLabelLayout(G).forEach(l => shotPlates.push({ text: l.text, rect: l.rect }));
    }
    shotPlates.push({ text: 'EXIT', rect: SP.screenRect(G,
      { x: G.level.exit.x - 67, y: G.level.exit.y + 42, w: 134, h: 72 }) });
    G.guards.forEach(g => {
      if (g.glyph) shotPlates.push({ text: 'glyph', rect: SP.screenRect(G,
        { x: g.x - 34, y: g.y - 130, w: 94, h: 68 }) });
    });
    G.level.masks.forEach((mask, idx) => {
      if (!G.masksTaken[idx]) shotPlates.push({ text: 'mask', rect: SP.screenRect(G,
        { x: mask.x - 30, y: mask.y - 30, w: 60, h: 60 }) });
    });
    plates.forEach(plate => {
      if (plate.rect.x < 8 || plate.rect.x + plate.rect.w > 1272 ||
          plate.rect.y < 108 || plate.rect.y + plate.rect.h > 632) {
        bad.push(plate.text + ' outside stage viewport');
      }
    });
    plates.forEach((plate, i) => {
      shotPlates.forEach(other => {
        if (overlaps(plate.rect, other.rect)) bad.push(plate.text + ' vs shot ' + other.text);
      });
      bodies.forEach(body => { if (overlaps(plate.rect, body)) bad.push(plate.text + ' vs body'); });
      plates.slice(i + 1).forEach(other => {
        if (overlaps(plate.rect, other.rect)) bad.push(plate.text + ' vs ' + other.text);
      });
    });
    const dupes = plates.filter((plate, i) => plates.findIndex(p => p.text === plate.text) !== i);
    check(`H annotations de-collided in ${shot} shot`, bad.length === 0 && dupes.length === 0,
      bad.join('; ') || plates.map(p => p.text).join(' | '));
  }
}

{
  // Applied shot states under the camera: exposure honesty, shadow
  // visible in frame 4/4, GHOST debrief consistency. Reuses the
  // startAct/refreshDerived stubs defined in the H block above.
  const fresh = () => ({ mode: 'menu', actIndex: 0, level: SP.LEVELS[0], time: 0,
    thief: SP.makeThief(SP.LEVELS[0].start), guards: [], lamps: [], sources: [],
    pebbles: [], puppets: [], puppetsLeft: 2, puppetMsg: '', puppetMsgFor: 0,
    shadow: null, detection: { value: 0, cause: 'shadow', guard: null },
    masksTaken: [false, false, false], dousable: null, actTime: 0,
    toastFor: 0, showRoutes: false, showAnnotations: false, frozen: false,
    stats: { shadowSeen: 0, bodySeen: 0, fooled: 0 }, seenFlags: {} });
  const inStage = pt => pt.x >= 0 && pt.x <= 1280 && pt.y >= 108 && pt.y <= 632;
  for (const shot of ['cover', 'puppet', 'routes', 'debrief']) {
    const G = fresh();
    SP.applyShotState(G, shot);
    const thiefS = SP.worldToScreen(G, G.thief.x, G.thief.y);
    const tipS = SP.worldToScreen(G, G.shadow.tip.x, G.shadow.tip.y);
    // Shadow visible: long, not a dark stub, and its spine crosses
    // the stage (thief in frame; tip in frame except debrief, where
    // the 300px shadow exits the bottom edge behind the thief).
    check(`${shot} shot: camera + one-line banner + shadow visible in frame`,
      !!G.shotCamera && !!G.shotBanner && !!G.shotCaption &&
      !G.shadow.dark && G.shadow.length >= 90 && inStage(thiefS) &&
      (shot === 'debrief' ? tipS.y > 632 : inStage(tipS)),
      `scale=${G.shotCamera && G.shotCamera.scale} shadow=${Math.round(G.shadow.length)}px tipScreen=${Math.round(tipS.x)},${Math.round(tipS.y)} masks=${G.masksTaken.filter(Boolean).length}/3`);
    const exitS = SP.worldToScreen(G, G.level.exit.x, G.level.exit.y);
    check(`${shot} shot: YOU + EXIT in frame`, inStage(thiefS) && inStage(exitS),
      `thief=${Math.round(thiefS.x)},${Math.round(thiefS.y)} exit=${Math.round(exitS.x)},${Math.round(exitS.y)}`);
  }
  { // Cover: shadow caught, body behind pillar, cone occlusion real.
    const G = fresh(); SP.applyShotState(G, 'cover');
    const exp = SP.hasLineOfSightToThiefOrShadow(G.guards[0], G.thief, G.shadow, G.level);
    check('cover shot: shadow exposure, body LOS blocked by pillar',
      exp.kind === 'shadow' &&
      !SP.hasLineOfSight(G.guards[0].x, G.guards[0].y, G.thief.x, G.thief.y, G.level) &&
      SP.shadowTipExposedToGuard(G.guards[0], G.thief, G.shadow, G.level),
      `exposure=${exp.kind} meter=${G.guards[0].meter}`);
  }
  { // Puppet: decoy bait real, real thief/shadow exposure none.
    const G = fresh(); SP.applyShotState(G, 'puppet');
    const real = G.guards.map(g =>
      SP.hasLineOfSightToThiefOrShadow(g, G.thief, G.shadow, G.level).kind);
    const decoy = SP.decoyExposure(G.guards[0], G.puppets,
      G.puppets.map(p => p.shadow), G.level);
    check('puppet shot: decoy exposure, real exposure none, counts agree',
      decoy.kind === 'decoy' && real.every(k => k === 'none') &&
      G.stats.fooled === 1 && G.puppetsLeft === 1 &&
      G.masksTaken.filter(Boolean).length === 2,
      `decoy=${decoy.kind} real=${real.join(',')} decoyTip=${Math.round(G.puppets[0].shadow.tip.x)},${Math.round(G.puppets[0].shadow.tip.y)}`);
    check('puppet shot: puppet + fooled guard same side of wall, shadows cross no solid',
      G.puppets[0].x < 620 && G.guards[0].x < 620 &&
      G.puppets[0].shadow.tip.x < 620 &&
      !shadowCrossesSolid(G.puppets[0], G.puppets[0].shadow, G.level) &&
      !shadowCrossesSolid(G.thief, G.shadow, G.level),
      `puppet=${G.puppets[0].x} guard=${G.guards[0].x} tip=${Math.round(G.puppets[0].shadow.tip.x)}`);
    // Pebble noise staging is a reachable real state: one pebble spent
    // (HUD agrees), landed ring live, east guard investigating the
    // stimulus facing away from the thief, meter below the decoy's so
    // the HUD label stays DECOY, and neither guard has real exposure.
    const east = G.guards[1], peb = G.pebbles[0];
    check('puppet shot: pebble noise landed, east guard investigates away from thief',
      G.pebbles.length === 1 && peb.landed && peb.ringFor > 0 && peb.ringFor < 1.5 &&
      G.thief.pebbles === 4 && east.state === 'investigate' &&
      east.cause === 'noise' && east.glyph === 'ear' &&
      east.stimulus && east.stimulus.x === peb.x && east.stimulus.y === peb.y &&
      east.meter < G.guards[0].meter && G.detection.cause === 'decoy' &&
      Math.abs(SP.angleDiff(east.facing,
        Math.atan2(G.thief.y - east.y, G.thief.x - east.x))) > east.coneHalf &&
      SP.dist(G.thief.x, G.thief.y, peb.x, peb.y) <= 430 &&
      !SP.circleHitsSolid(peb.x, peb.y, 15, G.level),
      `pebbles=${G.thief.pebbles} ringFor=${peb.ringFor} east=${east.state}/${east.cause}/${east.glyph} meter=${east.meter.toFixed(2)} hud=${G.detection.cause}`);
  }
  { // Routes: plan on, detection 0, masks 0/3 all on stage.
    const G = fresh(); SP.applyShotState(G, 'routes');
    check('routes shot: plan on, detection 0, masks 0/3',
      G.showRoutes && G.detection.value === 0 &&
      G.masksTaken.every(m => !m), `detection=${G.detection.value}`);
  }
  { // Debrief GHOST: solver-consistent no-puppet staging.
    const G = fresh(); SP.applyShotState(G, 'debrief');
    check('debrief shot: GHOST stats, no puppet spent, no caution, masks 2/3',
      G.mode === 'debrief' && G.stats.shadowSeen === 0 && G.stats.bodySeen === 0 &&
      G.stats.fooled === 0 && G.puppetsLeft === 2 && G.puppets.length === 0 &&
      G.masksTaken.filter(Boolean).length === 2 && G.actTime === 72 &&
      G.guards.every(g => g.meter === 0 && !g.glyph && !(g.cautionFor > 0) &&
        g.state === 'patrol'),
      `stats=${JSON.stringify(G.stats)} puppetsLeft=${G.puppetsLeft} guards=${G.guards.map(g => g.kind + ':' + g.state).join(',')}`);
    const proof = JSON.parse(readFileSync(join(here, 'solutions.json'), 'utf8'))
      .puppetProofSearch.routes;
    const ghostProof = ['act4-TIMING', 'act4-SHADOW'].every(k => {
      const gr = proof[k].noPuppet.ghostReplay;
      return gr && gr.grade === 'GHOST' && gr.shadowSeen === 0 &&
        gr.bodySeen === 0 && gr.fooled === 0;
    });
    check('debrief GHOST backed by recorded no-puppet Act IV GHOST replays',
      ghostProof, 'act4-TIMING + act4-SHADOW ghostReplay in solutions.json');
  }
  { // Shot fields never leak: startAct clears camera/banner/callouts.
    const G = fresh(); SP.applyShotState(G, 'cover');
    SP.startAct(G, 0);
    check('startAct clears shot camera/banner/callouts (normal play 1x)',
      !G.shotCamera && !G.shotBanner && !G.shotCallouts && !G.shotName);
    docCheck('main.js startAct clears shot fields',
      gameMainSrc.includes('G.shotCamera = null') &&
      gameMainSrc.includes('G.shotCallouts = null'));
  }
}

console.log('-- documentation --');
docCheck('README explains puppet rule and ?shot= states',
  readFileSync(join(here, '..', 'README.md'), 'utf8').includes('paper puppet') &&
  readFileSync(join(here, '..', 'README.md'), 'utf8').includes('?shot=cover|puppet|routes|debrief'));
docCheck('main.ts outline explains puppet rule',
  mainSrc.includes('paper puppet') && mainSrc.includes('never alerts'));
docCheck('HUD strip shows Q=PUPPET allowance', hudSrc.includes('Q=PUPPET'));
docCheck('HUD shows sprint + pebble + standard C crouch',
  hudSrc.includes('SHIFT=SPRINT') && hudSrc.includes('CLICK=PEBBLE') &&
  hudSrc.includes('C=CROUCH'));
docCheck('Backspace crouch mapped with preventDefault path',
  readFileSync(join(here, '..', 'game/src/input.js'), 'utf8').includes("Backspace: 'crouch'"));
docCheck('menu + README explain Backspace/C crouch and Shift sprint',
  hudSrc.includes('Backspace/C crouch') && hudSrc.includes('Shift sprint') &&
  readFileSync(join(here, '..', 'README.md'), 'utf8').includes('Backspace / C'));
docCheck('menu help line explains Q puppet', hudSrc.includes('Q plant a paper puppet'));
docCheck('README cites solver/solutions/tier3 evidence honestly',
  readFileSync(join(here, '..', 'README.md'), 'utf8').includes('tools/solve.mjs') &&
  readFileSync(join(here, '..', 'README.md'), 'utf8').includes('tools/solutions.json') &&
  readFileSync(join(here, '..', 'README.md'), 'utf8').includes('tools/tier3-playtest.mjs'));
docCheck('main.ts outline cites solver/solutions/tier3 evidence',
  mainSrc.includes('tools/solve.mjs') && mainSrc.includes('tools/solutions.json') &&
  mainSrc.includes('tools/tier3-playtest.mjs'));


console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASS');
process.exit(failures ? 1 : 0);
