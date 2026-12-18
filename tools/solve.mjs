// Deterministic solver for SHADOWPLAY — proves every route in
// every act is winnable by actually playing it, and records the input
// sequence so tools/validate.mjs can replay it through the same game
// functions and check the same result.
//
// How it works
// -----------
// 1. Planner (primary). The fine path of a route is the grid BFS path
//    between its route points. A guard that is never exposed stays on
//    its patrol, so with zero exposure the guards' poses and the lamps'
//    poses are a pure function of time: they are precomputed once per
//    act by stepping the real SP.updateGuardPatrols /
//    SP.updateMovingStageLamps with exposure 'none' (the "schedule").
//    The planner then runs a reachability tube over (arc-length bin,
//    tick): from each reachable bin it may move one bin (92 px/s
//    crouched = one bin per tick) or wait, keeping only bins whose
//    position at that tick is exposure-free under the schedule, checked
//    with the real SP cone / line-of-sight / shadow functions. The
//    first time the exit bin is reached, the trajectory is
//    reconstructed and executed against the real step() to produce the
//    recorded frames; the replay in validate.mjs is the proof.
//    STRICT mode forbids body AND shadow exposure (a GHOST trajectory).
//    RELAXED mode (RISK routes, and TIMING/SHADOW fallback) forbids
//    body exposure but allows shadow exposure; the replay then decides
//    whether the shadow exposure cascaded into a sighting or a catch.
//    The planner is conservative on purpose: body cones are expanded
//    by 0.06 rad / 4 px and shadow cones by 0.05 rad / 12 px, so a few px of
//    execution wobble at corners cannot turn a planned-clean tick
//    into a real exposure.
//    The 1D tube cannot leave the fine path, so it cannot detour around
//    a guard (Act II TIMING needs a north-around detour the tube cannot
//    express). A 2D time-windowed Dijkstra over the stage grid, inside a
//    corridor around the route polyline, is the fallback for those routes
//    (plannerSolveRoute2D in planner-vm.js); it also forbids body
//    exposure only, and its max deviation from the polyline is reported
//    so a win by abandoning the route stays visible.
// 2. Greedy fallback. If the planner finds no trajectory, a reactive
//    controller (crouch always, sign steering with a 1 px deadzone,
//    wait when the next step would put the body in a cone, retreat
//    when the wait spot itself leaks shadow) plays the route live.
//    Its frames are kept only if the replay reaches the exit.
//
// Criteria: reach the exit without being caught; SHADOW and TIMING
// routes need minimum grade SHADOW (bodySeen == 0). RISK routes need
// only the exit (grade may be SPOTTED).
//
// Run: node tools/solve.mjs [--act N] [--route NAME]
// Writes tools/solutions.json and prints a per-route table.
// It never submits, pays, or touches screenshots.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DT, loadSP, newGame, step, gradeOf, probeExposure, encodeFrames
} from './sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SP = loadSP();
SP.PLANNER_DEBUG = !!process.env.SOLVE_DEBUG;
const CROUCH_SPEED = 92;
const STEP_LEN = CROUCH_SPEED * DT; // one arc-length bin per tick
const MAX_PLAN_TICKS = 60 * 180;
const WAIT = { left: false, right: false, up: false, down: false, crouch: true, sprint: false };

// ---------- fine path (shared with the planner) ----------
// buildFinePath lives in solve.mjs for the greedy fallback; the planner
// has its own copy inside the sandbox (tools/planner-vm.js).
function buildFinePath(level, route) {
  let pts = [{ x: level.start.x, y: level.start.y }];
  for (let i = 0; i < route.points.length - 1; i++) {
    const seg = SP.gridPath(level, route.points[i], route.points[i + 1]);
    if (!seg) return null;
    pts = pts.concat(i === 0 ? seg : seg.slice(1));
  }
  pts = pts.filter((p, i) => i === 0 || SP.dist(p.x, p.y, pts[i - 1].x, pts[i - 1].y) > 0.5);
  // Clamp into the thief's reachable box (bounds minus radius 15) —
  // same as SP.plannerFinePath, so planner and execution agree.
  const b = SP.BOUNDS, x0 = b.x + 15, x1 = b.x + b.w - 15, y0 = b.y + 15, y1 = b.y + b.h - 15;
  return pts.map((p) => ({ x: SP.clamp(p.x, x0, x1), y: SP.clamp(p.y, y0, y1) }));
}

// ---------- planner (runs inside the sandbox; see planner-vm.js) ----------
function planRoute(level, route, schedules, strict) {
  const plan = SP.plannerSolveRoute(level, route, schedules, strict);
  if (!plan) return null;
  const pts = buildFinePath(level, route);
  const cum = SP.plannerArcLengths(pts);
  // Convert the arc-length schedule to a per-tick position list so the
  // 1D tube and the 2D search share one execution path.
  const posAt = [];
  for (let t = 0; t < plan.sAt.length; t++) {
    const p = SP.plannerPathPoint(pts, cum, plan.sAt[t]);
    posAt.push({ x: p.x, y: p.y });
  }
  return { posAt, modes: Array.from(plan.modes), ticks: plan.ticks };
}

// 2D search (see planner-vm.js). corridorPx bounds how far the
// trajectory may stray from the route polyline, so the route keeps its
// character; 1e9 is the unconstrained fallback.
function planRoute2D(level, route, schedules, corridorPx) {
  const plan = SP.plannerSolveRoute2D(level, route, schedules, corridorPx);
  if (!plan) return null;
  return {
    posAt: Array.from(plan.posAt, (p) => ({ x: p.x, y: p.y })),
    modes: Array.from(plan.modes), ticks: plan.ticks
  };
}

// Max distance of a trajectory from the route polyline, so a 2D detour
// that wins by abandoning the route is visible in the report instead of
// silently counting as the route working.
function routeDeviation(posAt, route) {
  const poly = route.points;
  let max = 0;
  for (const p of posAt) {
    let best = 1e9;
    for (let i = 0; i < poly.length - 1; i++) {
      const ax = poly[i].x, ay = poly[i].y, bx = poly[i + 1].x, by = poly[i + 1].y;
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      const t = L2 === 0 ? 0 : SP.clamp(((p.x - ax) * dx + (p.y - ay) * dy) / L2, 0, 1);
      best = Math.min(best, SP.dist(p.x, p.y, ax + dx * t, ay + dy * t));
    }
    if (best > max) max = best;
  }
  return +max.toFixed(0);
}

// Execute a planned schedule against the real step(): each tick steer
// toward the scheduled position for that tick, crouched or walking as
// the schedule's mode says (wait ticks hold position, crouched).
function executePlan(actIndex, routeIndex, plan) {
  const G = newGame(SP, actIndex);
  const level = SP.LEVELS[actIndex];
  const frames = [];
  let maxLag = 0;
  for (let t = 1; t < plan.posAt.length; t++) {
    const target = plan.posAt[t];
    const mode = plan.modes[t];
    maxLag = Math.max(maxLag, SP.dist(G.thief.x, G.thief.y, target.x, target.y));
    const input = mode === 'wait'
      ? { ...WAIT }
      : steerInput(G.thief, target, mode === 'walk');
    frames.push(input);
    const res = step(SP, G, input);
    if (res === 'caught') return finish(G, frames, false, 'caught', maxLag);
    if (res === 'exit') return finish(G, frames, true, 'exit', maxLag);
  }
  // Schedule done but not at the exit (thief lagged): keep steering to
  // the exit for up to 60 s.
  for (let t = 0; t < 60 * 60; t++) {
    const input = steerInput(G.thief, level.exit);
    frames.push(input);
    const res = step(SP, G, input);
    if (res === 'caught') return finish(G, frames, false, 'caught', maxLag);
    if (res === 'exit') return finish(G, frames, true, 'exit', maxLag);
  }
  return finish(G, frames, false, 'timeout', maxLag);
}
function finish(G, frames, ok, reason, maxLag) {
  return {
    ok, reason, frames, ticks: frames.length, time: +(frames.length / 60).toFixed(1),
    grade: gradeOf(G), shadowSeen: G.stats.shadowSeen, bodySeen: G.stats.bodySeen,
    maxMeter: +Math.max(...G.guards.map((g) => g.meter)).toFixed(2), maxLag: +maxLag.toFixed(1)
  };
}
function steerInput(thief, target, walk = false) {
  const input = { left: false, right: false, up: false, down: false, crouch: !walk, sprint: false };
  const dx = target.x - thief.x, dy = target.y - thief.y;
  if (dx > 1) input.right = true; else if (dx < -1) input.left = true;
  if (dy > 1) input.down = true; else if (dy < -1) input.up = true;
  return input;
}

// ---------- greedy fallback (reactive controller) ----------
function probeBodyRisk(G, x, y) {
  for (const guard of G.guards) {
    const d = SP.dist(guard.x, guard.y, x, y);
    if (d > guard.coneRange + 36) continue;
    if (d > 34) {
      const a = Math.atan2(y - guard.y, x - guard.x);
      if (Math.abs(SP.angleDiff(a, guard.facing)) > guard.coneHalf + 0.22) continue;
    }
    if (SP.hasLineOfSight(guard.x, guard.y, x, y, G.level)) return true;
  }
  return false;
}
function probeExposureAt(G, x, y) {
  const saved = { x: G.thief.x, y: G.thief.y, crouching: G.thief.crouching };
  G.thief.x = x; G.thief.y = y; G.thief.crouching = true;
  const sources = SP.unionLampLightMap(G.lamps, G.guards);
  const lit = SP.thiefIsLit(G.thief, sources, G.level);
  const src = SP.shadowLengthFromNearestLamp(G.thief, sources, G.level);
  const shadow = SP.castShadowPolygon({ ...G.thief, lit }, src, G.level);
  let worst = 'none';
  for (const guard of G.guards) {
    const e = SP.hasLineOfSightToThiefOrShadow(guard, { ...G.thief, lit }, shadow, G.level);
    if (e.kind === 'body-lit') { worst = 'body-lit'; break; }
    if (e.kind === 'body-dark' && worst !== 'body-lit') worst = 'body-dark';
    if (e.kind === 'shadow' && worst === 'none') worst = 'shadow';
  }
  G.thief.x = saved.x; G.thief.y = saved.y; G.thief.crouching = saved.crouching;
  return worst;
}
function greedyRoute(actIndex, routeIndex) {
  const level = SP.LEVELS[actIndex];
  const route = level.routes[routeIndex];
  const pts = buildFinePath(level, route);
  if (!pts) return { ok: false, reason: 'no grid path' };
  // Greedy follows the fine path waypoint by waypoint.
  const G = newGame(SP, actIndex);
  const frames = [];
  let wp = 1, ticks = 0, waits = 0, waitStreak = 0, maxMeter = 0, forceMoveUntil = -1;
  const maxTicks = 60 * 300;
  while (ticks < maxTicks) {
    ticks++;
    while (wp < pts.length && SP.dist(G.thief.x, G.thief.y, pts[wp].x, pts[wp].y) < 10) wp++;
    if (wp >= pts.length) break;
    const target = pts[wp];
    const dx = target.x - G.thief.x, dy = target.y - G.thief.y;
    const d = Math.hypot(dx, dy) || 1;
    const px = G.thief.x + (dx / d) * STEP_LEN, py = G.thief.y + (dy / d) * STEP_LEN;
    const curExp = probeExposure(SP, G);
    const probe = probeExposureAt(G, px, py);
    const risk = probeBodyRisk(G, px, py);
    const meter = Math.max(...G.guards.map((g) => g.meter));
    maxMeter = Math.max(maxMeter, meter);
    let wait = false, retreat = false;
    if (curExp === 'body-lit' || curExp === 'body-dark') wait = false;
    else if (risk || probe === 'body-lit' || probe === 'body-dark') wait = true;
    else if (probe === 'shadow' && meter > 0.40) wait = true;
    if (wait && curExp === 'shadow') retreat = true;
    if (wait) {
      waitStreak++;
      if (waitStreak > 60 * 20) { wait = false; retreat = false; if (waitStreak > 60 * 22) waitStreak = 0; }
    } else waitStreak = 0;
    let input;
    if (retreat) input = steerInput(G.thief, pts[Math.max(0, wp - 3)]);
    else if (!wait || ticks < forceMoveUntil) input = steerInput(G.thief, target);
    else { waits++; input = { ...WAIT }; }
    frames.push(input);
    const res = step(SP, G, input);
    if (res === 'caught') return { ...finish(G, frames, false, 'caught', 0), waits };
    if (res === 'exit') return { ...finish(G, frames, true, 'exit', 0), waits };
  }
  return { ...finish(G, frames, false, 'timeout', 0), waits };
}

// ---------- driver ----------
function meetsCriteria(route, res) {
  if (!res.ok) return false;
  if (route.name === 'SHADOW' || route.name === 'TIMING') return res.bodySeen === 0;
  return true;
}
function solveRoute(actIndex, routeIndex, schedules) {
  const level = SP.LEVELS[actIndex];
  const route = level.routes[routeIndex];
  const attempts = [];
  let best = null;
  // Run one planned trajectory against the real step() and keep it if it
  // meets the criteria; otherwise keep the best exit as a fallback
  // candidate. Returns the result when the criteria are met, else null.
  function tryPlan(plan, method) {
    if (!plan) { attempts.push(method + ': no trajectory'); return null; }
    const res = executePlan(actIndex, routeIndex, plan);
    const dev = routeDeviation(plan.posAt, route);
    attempts.push(method + `: plan ${plan.ticks} ticks -> ${res.ok ? 'exit' : res.reason} ` +
      `grade ${res.grade} bodySeen ${res.bodySeen} shadowSeen ${res.shadowSeen} maxLag ${res.maxLag}px maxDev ${dev}px`);
    const out = { ...res, method, attempts, maxDev: dev };
    if (meetsCriteria(route, res)) return out;
    if (res.ok && (!best || res.bodySeen < best.bodySeen)) best = out;
    return null;
  }
  // 1D tube first (strict = GHOST, relaxed = body-free); then the 2D
  // search, which can leave the fine path to detour around a guard.
  const strictFirst = route.name !== 'RISK';
  for (const strict of strictFirst ? [true, false] : [false]) {
    const hit = tryPlan(planRoute(level, route, schedules, strict), strict ? 'planner-strict' : 'planner-relaxed');
    if (hit) return hit;
  }
  const hit2d = tryPlan(planRoute2D(level, route, schedules, 100), 'planner-2d-100')
    || tryPlan(planRoute2D(level, route, schedules, 192), 'planner-2d-192')
    || tryPlan(planRoute2D(level, route, schedules, 1e9), 'planner-2d-wide');
  if (hit2d) return hit2d;
  const greedy = greedyRoute(actIndex, routeIndex);
  attempts.push(`greedy: ${greedy.ok ? 'exit' : greedy.reason} grade ${greedy.grade} bodySeen ${greedy.bodySeen} shadowSeen ${greedy.shadowSeen}`);
  if (meetsCriteria(route, greedy)) return { ...greedy, method: 'greedy', attempts };
  if (greedy.ok && (!best || greedy.bodySeen < best.bodySeen)) {
    best = { ...greedy, method: 'greedy', attempts };
  }
  if (best) return { ...best, attempts, criteriaMet: false };
  const fail = greedy.ok === false ? greedy : { ok: false, reason: 'no trajectory', frames: [], ticks: 0, time: 0, grade: '—', shadowSeen: 0, bodySeen: 0, maxMeter: 0 };
  return { ...fail, method: 'greedy', attempts, criteriaMet: false };
}

const args = process.argv.slice(2);
const onlyAct = args.includes('--act') ? +args[args.indexOf('--act') + 1] : null;
const onlyRoute = args.includes('--route') ? args[args.indexOf('--route') + 1] : null;
const results = {};
let allMet = true;
for (let a = 0; a < SP.LEVELS.length; a++) {
  if (onlyAct !== null && a !== onlyAct) continue;
  const t0 = Date.now();
  const schedules = SP.plannerBuildSchedules(a, 60 * 180);
  console.log(`Act ${a + 1}: schedule all-patrol=${schedules.allPatrol} (${Date.now() - t0}ms)`);
  for (let r = 0; r < 3; r++) {
    const route = SP.LEVELS[a].routes[r];
    if (onlyRoute !== null && route.name !== onlyRoute) continue;
    const rt0 = Date.now();
    const res = solveRoute(a, r, schedules);
    const met = meetsCriteria(route, res);
    if (!met) allMet = false;
    const key = `act${a + 1}-${route.name}`;
    results[key] = {
      act: a + 1, route: route.name, method: res.method, ok: res.ok,
      criteriaMet: met, reason: res.reason, ticks: res.ticks, timeSec: res.time,
      grade: res.grade, shadowSeen: res.shadowSeen, bodySeen: res.bodySeen,
      maxMeter: res.maxMeter, maxDev: res.maxDev ?? null,
      frames: encodeFrames(res.frames || []),
      attempts: res.attempts
    };
    console.log(`  ${key}: ${res.ok ? 'EXIT' : 'FAIL(' + res.reason + ')'} grade=${res.grade} ` +
      `bodySeen=${res.bodySeen} shadowSeen=${res.shadowSeen} maxMeter=${res.maxMeter} ` +
      `time=${res.time}s method=${res.method} criteria=${met ? 'MET' : 'NOT MET'} (${Date.now() - rt0}ms)`);
    for (const at of res.attempts) console.log(`      ${at}`);
  }
}
{
  // Full run replaces solutions.json; a partial run (--act/--route)
  // merges its routes into the existing file, preserving the rest.
  const solPath = join(here, 'solutions.json');
  let merged = results, puppetDemo = null, puppetProofSearch = null;
  if (existsSync(solPath)) {
    const prev = JSON.parse(readFileSync(solPath, 'utf8'));
    puppetDemo = prev.puppetDemo || null;
    puppetProofSearch = prev.puppetProofSearch || null;
    if (onlyAct !== null || onlyRoute !== null) merged = { ...prev.results, ...results };
  }
  writeFileSync(solPath, JSON.stringify({
    generated: new Date().toISOString(),
    note: 'Recorded solver input frames, one char per 1/60s tick (bits left=1 right=2 up=4 down=8 crouch=16 sprint=32 puppet=64). Replay with tools/validate.mjs.',
    results: merged,
    ...(puppetDemo ? { puppetDemo } : {}),
    ...(puppetProofSearch ? { puppetProofSearch } : {})
  }, null, 2) + '\n');
  console.log('wrote tools/solutions.json');
}
console.log(allMet ? 'ALL ROUTES MEET CRITERIA' : 'SOME ROUTES DO NOT MEET CRITERIA');
process.exit(allMet ? 0 : 1);
