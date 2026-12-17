// Tier 3 planner — runs INSIDE the same VM realm as the game code
// (loaded by tools/sim.mjs after the game files), because the hot loop
// calls SP.* functions millions of times and cross-realm calls are
// ~50x slower than same-realm calls. Only plain data (the schedule
// array) crosses back out.
//
// The planner is a reachability tube over (arc-length bin, tick):
// from each reachable bin the thief may move one bin (92 px/s crouched
// = one bin per tick) or wait, keeping only bins whose position at that
// tick is exposure-free under the precomputed guard/lamp schedule.
// See tools/solve.mjs for the method note.
'use strict';
var SP = window.SP || (window.SP = {});

SP.PLANNER_DT = 1 / 60;
SP.PLANNER_CROUCH_SPEED = 92;
SP.PLANNER_STEP_LEN = SP.PLANNER_CROUCH_SPEED * SP.PLANNER_DT;
SP.PLANNER_MAX_TICKS = 60 * 180;

SP.plannerFinePath = function (level, route) {
  var pts = [{ x: level.start.x, y: level.start.y }];
  var i, seg;
  for (i = 0; i < route.points.length - 1; i++) {
    seg = SP.gridPath(level, route.points[i], route.points[i + 1]);
    if (!seg) return null;
    pts = pts.concat(i === 0 ? seg : seg.slice(1));
  }
  pts = pts.filter(function (p, j) {
    return j === 0 || SP.dist(p.x, p.y, pts[j - 1].x, pts[j - 1].y) > 0.5;
  });
  // Clamp into the thief's reachable box (bounds minus radius 15):
  // grid cell centres on the bottom row sit at y=614, but the thief's
  // centre cannot pass y=609, so it would crawl diagonally and lag.
  var b = SP.BOUNDS, x0 = b.x + 15, x1 = b.x + b.w - 15, y0 = b.y + 15, y1 = b.y + b.h - 15;
  return pts.map(function (p) {
    return { x: SP.clamp(p.x, x0, x1), y: SP.clamp(p.y, y0, y1) };
  });
};
SP.plannerArcLengths = function (pts) {
  var cum = [0], i;
  for (i = 1; i < pts.length; i++) cum.push(cum[i - 1] + SP.dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y));
  return cum;
};
SP.plannerPathPoint = function (pts, cum, s) {
  if (s <= 0) return { x: pts[0].x, y: pts[0].y, facing: 0 };
  var L = cum[cum.length - 1];
  if (s >= L) {
    var last = pts[pts.length - 1], prev = pts[pts.length - 2];
    return { x: last.x, y: last.y, facing: Math.atan2(last.y - prev.y, last.x - prev.x) };
  }
  var lo = 0, hi = cum.length - 1, mid;
  while (lo < hi - 1) { mid = (lo + hi) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid; }
  var t = (s - cum[lo]) / (cum[lo + 1] - cum[lo]);
  return {
    x: pts[lo].x + (pts[lo + 1].x - pts[lo].x) * t,
    y: pts[lo].y + (pts[lo + 1].y - pts[lo].y) * t,
    facing: Math.atan2(pts[lo + 1].y - pts[lo].y, pts[lo + 1].x - pts[lo].x)
  };
};

// Guard + lamp poses as a pure function of time. Valid only while no
// guard is ever exposed (guards stay on patrol). Index 0 is the
// startAct state; index k is after k ticks. Same arithmetic and order
// as the real game, so the poses match the replay bit for bit.
SP.plannerBuildSchedules = function (actIndex, maxTicks) {
  var level = SP.LEVELS[actIndex];
  var guards = level.guards.map(function (d, i) { return SP.makeGuard(d, i); });
  var lamps = level.lamps.map(SP.makeLamp);
  SP.updateMovingStageLamps(lamps, 0, 0);
  function snapG() {
    return guards.map(function (g) {
      return { x: g.x, y: g.y, facing: g.facing, coneRange: g.coneRange, coneHalf: g.coneHalf, kind: g.kind, state: g.state };
    });
  }
  function snapL() {
    return lamps.map(function (l) { return { x: l.x, y: l.y, lit: l.lit, radius: l.radius }; });
  }
  var guardPoses = [snapG()], lampPoses = [snapL()];
  var time = 0, t, allPatrol = true;
  var dummyThief = { x: level.start.x, y: level.start.y };
  var none = { kind: 'none', x: 0, y: 0, distance: 0, visibility: 0 };
  for (t = 1; t <= maxTicks; t++) {
    time += SP.PLANNER_DT;
    SP.updateMovingStageLamps(lamps, time, SP.PLANNER_DT);
    guards.forEach(function (g) { SP.updateGuardPatrols(g, dummyThief, none, SP.PLANNER_DT, level, []); });
    guardPoses.push(snapG());
    lampPoses.push(snapL());
  }
  guardPoses.forEach(function (tick) {
    tick.forEach(function (g) { if (g.state !== 'patrol') allPatrol = false; });
  });
  return { guardPoses: guardPoses, lampPoses: lampPoses, allPatrol: allPatrol };
};

// Planner-local line of sight: same blockers and same segment/rect test
// as SP.hasLineOfSight, with a bounding-box reject first (exact: a
// segment whose bbox misses a rect cannot cross it). The strict search
// calls this millions of times; game code stays untouched.
SP.plannerLOS = function (ax, ay, bx, by, level) {
  var blockers = level._plannerBlockers ||
    (level._plannerBlockers = level.walls.concat(level.crates, level.curtains));
  var minX = Math.min(ax, bx), maxX = Math.max(ax, bx);
  var minY = Math.min(ay, by), maxY = Math.max(ay, by);
  for (var i = 0; i < blockers.length; i++) {
    var r = blockers[i];
    if (maxX < r.x || minX > r.x + r.w || maxY < r.y || minY > r.y + r.h) continue;
    if (SP.segmentCrossesRect(ax, ay, bx, by, r)) return false;
  }
  return true;
};

// Exposure of a thief at pos during tick t: guards at their t-1 poses
// (the real game checks exposure before moving the guards), lamps at
// their t poses. Body cones are expanded by 0.06 rad / 4 px and shadow
// cones by 0.05 rad / 12 px, so a few px of execution wobble at corners
// cannot turn a planned-clean tick into a real exposure. (The shadow
// range margin matters: without it a strict Act III plan executed with
// a shadow sighting on the exit tick, a sample point ~311 px from a
// 312 px cone. The body range margin is only 4 px because Act IV's
// south strip runs ~315 px from a 312 px patrol cone: a 12 px margin
// makes the spawn itself planner-dirty from tick 3 and no strict
// trajectory can leave it, which would fake puppet necessity.) Results are memoised per schedule object: the 2D
// search rescans the same (tick, position) from many arrivals, and the
// cache is exact (same inputs, same answer), so it changes speed only.
SP.plannerExposureAt = function (level, schedules, t, pos, crouching, strict) {
  var cache = schedules._expCache || (schedules._expCache = new Map());
  var key = t + '|' + pos.x + '|' + pos.y + '|' + (crouching ? 1 : 0) + '|' + (strict ? 1 : 0);
  var hit = cache.get(key);
  if (hit !== undefined) return hit;
  var result = SP.plannerExposureAtUncached(level, schedules, t, pos, crouching, strict);
  if (cache.size > 1500000) cache.clear();
  cache.set(key, result);
  return result;
};
SP.plannerExposureAtUncached = function (level, schedules, t, pos, crouching, strict) {
  var gp = schedules.guardPoses[t - 1], lp = schedules.lampPoses[t];
  var i, g;
  // Body check first. The planner does not distinguish body-lit from
  // body-dark (both break the grade), so it never computes lit status.
  // The cone test is inlined (no per-guard object spreads): range,
  // then angle, then line of sight only when the angle passes.
  for (i = 0; i < gp.length; i++) {
    g = gp[i];
    var bdx = pos.x - g.x, bdy = pos.y - g.y;
    var bd2 = bdx * bdx + bdy * bdy;
    var brange = g.coneRange + 4;
    if (bd2 <= brange * brange) {
      var inCone = bd2 <= 34 * 34;
      if (!inCone) {
        var a = Math.atan2(bdy, bdx);
        inCone = Math.abs(SP.angleDiff(a, g.facing)) <= g.coneHalf + 0.06;
      }
      if (inCone && SP.plannerLOS(g.x, g.y, pos.x, pos.y, level)) return 'body';
    }
  }
  if (!strict) return 'none';
  // Shadow check only when some guard is close enough for the shadow
  // (at most ~300 px long) to reach its cone; otherwise the shadow
  // cannot be seen from anywhere on this tick.
  var near = false;
  for (i = 0; i < gp.length; i++) {
    var ndx = pos.x - gp[i].x, ndy = pos.y - gp[i].y;
    var nrange = gp[i].coneRange + 310;
    if (ndx * ndx + ndy * ndy < nrange * nrange) { near = true; break; }
  }
  if (!near) return 'none';
  // Nearest visible source, same choice as
  // SP.shadowLengthFromNearestLamp (min distance among sources with
  // line of sight, < 540 px): sorting by distance first means the
  // first visible candidate is that minimum, usually after one LOS
  // test instead of one per source. Candidate order (lamps, then
  // lamp-bearers) matches the game, so exact ties break the same way.
  var candidates = [], j;
  for (j = 0; j < lp.length; j++) if (lp[j].lit) candidates.push({ x: lp[j].x, y: lp[j].y, radius: lp[j].radius });
  for (j = 0; j < gp.length; j++) if (gp[j].kind === 'lamp-bearer') candidates.push({ x: gp[j].x, y: gp[j].y, radius: 185 });
  for (j = 0; j < candidates.length; j++) {
    var cdx = pos.x - candidates[j].x, cdy = pos.y - candidates[j].y;
    candidates[j].d2 = cdx * cdx + cdy * cdy;
  }
  candidates.sort(function (u, v) { return u.d2 - v.d2; });
  var thief = { x: pos.x, y: pos.y, facing: pos.facing || 0, crouching: !!crouching, lit: false };
  var source = null;
  for (j = 0; j < candidates.length; j++) {
    if (candidates[j].d2 >= 540 * 540) break;
    if (SP.plannerLOS(candidates[j].x, candidates[j].y, pos.x, pos.y, level)) { source = candidates[j]; break; }
  }
  var shadow = SP.castShadowPolygon(thief, source, level);
  if (shadow.dark) return 'none';
  var pts = SP.shadowSamplePoints(thief, shadow);
  for (i = 0; i < gp.length; i++) {
    g = gp[i];
    var sdx = pos.x - g.x, sdy = pos.y - g.y;
    var srange = g.coneRange + 12 + shadow.length;
    if (sdx * sdx + sdy * sdy > srange * srange) continue;
    var prange = g.coneRange + 12;
    for (j = pts.length - 1; j >= 0; j--) {
      var pdx = pts[j].x - g.x, pdy = pts[j].y - g.y;
      var pd2 = pdx * pdx + pdy * pdy;
      if (pd2 > prange * prange) continue;
      var pin = pd2 <= 34 * 34;
      if (!pin) {
        var pa = Math.atan2(pdy, pdx);
        pin = Math.abs(SP.angleDiff(pa, g.facing)) <= g.coneHalf + 0.05;
      }
      if (pin && SP.plannerLOS(g.x, g.y, pts[j].x, pts[j].y, level)) return 'shadow';
    }
  }
  return 'none';
};
SP.plannerNoiseRisk = function (schedules, t, pos) {
  var gp = schedules.guardPoses[t - 1], i;
  for (i = 0; i < gp.length; i++) {
    if (SP.dist(gp[i].x, gp[i].y, pos.x, pos.y) < 74) return true;
  }
  return false;
};

// Reachability tube over (arc-length bin, tick, arrival mode). This is
// the complete search for the zero-body model along the fine path: from
// each reachable bin the thief may wait (stay, crouched), crouch-move
// (+1 bin/tick, silent, short shadow) or walk-move (+2 bins/tick, loud
// within 74 px, full shadow). Every candidate bin is checked with the
// real cone / line-of-sight / shadow functions against the precomputed
// schedule, so a trajectory the tube cannot find does not exist along
// the fine path in this model (up to the 1.53 px binning). Arrival mode
// matters: a walk arrival and a crouch arrival at the same bin see
// different shadows, so reach is tracked per mode. The game itself
// checks exposure only at the post-move position each tick, so one check
// per (bin, tick, mode) is faithful. The tube cannot leave the fine
// path, so it cannot detour around a guard — that is what
// plannerSolveRoute2D (below) is for. Parents encode (transition,
// previous mode): 1 wait-from-crouch, 2 wait-from-walk,
// 3 crouch-move-from-crouch, 4 crouch-move-from-walk,
// 5 walk-move-from-crouch, 6 walk-move-from-walk.
SP.plannerSolveRoute = function (level, route, schedules, strict) {
  var pts = SP.plannerFinePath(level, route);
  if (!pts) return null;
  var cum = SP.plannerArcLengths(pts);
  var L = cum[cum.length - 1];
  var STEP = SP.PLANNER_STEP_LEN; // 1.533 px = one crouch tick
  var N = Math.ceil(L / STEP) + 1;
  var binPos = new Array(N);
  for (var bp = 0; bp < N; bp++) binPos[bp] = SP.plannerPathPoint(pts, cum, Math.min(bp * STEP, L));
  var reachC = new Uint8Array(N), reachW = new Uint8Array(N);
  reachC[0] = 1;
  var dbgT0 = Date.now(), dbgChecks = 0;
  var parents = []; // parents[t] = {pc, pw}; pc/pw[b] = parent code or 0
  var bMin = 0, bMax = 0, t, b;
  var lastAdvance = 0, bestMax = 0;
  for (t = 1; t <= SP.PLANNER_MAX_TICKS; t++) {
    var nextC = new Uint8Array(N), nextW = new Uint8Array(N);
    var parC = new Uint8Array(N), parW = new Uint8Array(N);
    var nMin = N, nMax = -1;
    var hi = Math.min(bMax + 2, N - 1);
    for (b = bMin; b <= hi; b++) {
      var pos = binPos[b];
      dbgChecks++;
      // Crouch arrival at b: crouch-move from b-1, or wait at b.
      var codeC = 0;
      if (b > 0 && reachC[b - 1] === 1) codeC = 3;
      else if (b > 0 && reachW[b - 1] === 1) codeC = 4;
      else if (reachC[b] === 1) codeC = 1;
      else if (reachW[b] === 1) codeC = 2;
      if (codeC !== 0) {
        var expC = SP.plannerExposureAt(level, schedules, t, pos, true, strict);
        if (expC !== 'body' && (!strict || expC === 'none')) {
          nextC[b] = 1; parC[b] = codeC;
          if (b < nMin) nMin = b;
          if (b > nMax) nMax = b;
        }
      }
      // Walk arrival at b: walk-move from b-2. Full shadow, noise check.
      if (b >= 2 && (reachC[b - 2] === 1 || reachW[b - 2] === 1)) {
        var expW = SP.plannerExposureAt(level, schedules, t, pos, false, strict);
        if (expW !== 'body' && (!strict || expW === 'none') &&
            !SP.plannerNoiseRisk(schedules, t, pos)) {
          nextW[b] = 1;
          parW[b] = reachC[b - 2] === 1 ? 5 : 6;
          if (b < nMin) nMin = b;
          if (b > nMax) nMax = b;
        }
      }
      if (b === N - 1 && (nextC[b] === 1 || nextW[b] === 1)) {
        parents.push({ pc: parC, pw: parW });
        return SP.plannerReconstructTube(pts, cum, L, parents, t, N - 1, nextW[N - 1] === 1 ? 1 : 0);
      }
    }
    parents.push({ pc: parC, pw: parW });
    if (SP.PLANNER_DEBUG && t % 500 === 0) console.log('  [tube t=' + t + ' bMin=' + nMin + ' bMax=' + nMax + ' N=' + N + ' checks=' + dbgChecks + ' elapsed=' + (Date.now() - dbgT0) + 'ms]');
    if (nMax < 0) return null;
    if (nMax > bestMax) { bestMax = nMax; lastAdvance = t; }
    if (t - lastAdvance > 1500) { if (SP.PLANNER_DEBUG) console.log('  [tube] abort: frontier stalled, bestMax=' + bestMax + '/' + N); return null; }
    reachC = nextC; reachW = nextW;
    bMin = nMin; bMax = nMax;
  }
  return null;
};
SP.plannerReconstructTube = function (pts, cum, L, parents, tGoal, bGoal, modeGoal) {
  var STEP = SP.PLANNER_STEP_LEN;
  var sAt = new Array(tGoal + 1);
  var modes = new Array(tGoal + 1);
  var b = bGoal, mode = modeGoal, t;
  sAt[tGoal] = Math.min(b * STEP, L);
  modes[tGoal] = mode === 1 ? 'walk' : 'crouch';
  for (t = tGoal; t >= 1; t--) {
    var par = mode === 1 ? parents[t - 1].pw[b] : parents[t - 1].pc[b];
    if (par === 1) { modes[t] = 'wait'; mode = 0; }
    else if (par === 2) { modes[t] = 'wait'; mode = 1; }
    else if (par === 3) { modes[t] = 'crouch'; b -= 1; mode = 0; }
    else if (par === 4) { modes[t] = 'crouch'; b -= 1; mode = 1; }
    else if (par === 5) { modes[t] = 'walk'; b -= 2; mode = 0; }
    else if (par === 6) { modes[t] = 'walk'; b -= 2; mode = 1; }
    else throw new Error('broken parent chain at t=' + t + ' mode=' + mode + ' par=' + par);
    sAt[t - 1] = Math.min(b * STEP, L);
    modes[t - 1] = mode === 1 ? 'walk' : 'crouch';
  }
  modes[0] = 'crouch';
  return { sAt: sAt, modes: modes, ticks: tGoal, pathLength: L };
};
// 2D time-windowed Dijkstra over the 32px stage grid, inside a corridor
// around the route polyline. The 1D tube (plannerSolveRoute) can only
// follow the fine path, so it cannot express a detour that leaves the
// path — e.g. Act II TIMING, where the thief must go north around the
// lamp-bearer at x=700, east at y=296 north of the crate, and south
// around the crate's east end at x=1090 (a hand trajectory through the
// real step() exits GHOST at t=732; the 1D tube finds nothing). This
// search finds such detours: nodes are walkable cell centres (+ the
// exact start), edges to 4- and 8-neighbours at crouch (92 px/s, silent)
// or walk (178 px/s, loud within 74 px) speed. From a node at time t
// each edge takes the earliest departure >= t whose wait at the node and
// whose whole traversal are body-clean (RELAXED mode: shadow exposure is
// allowed, the replay decides whether it cascades); up to 2 arrivals per
// cell are kept (>= 240 ticks apart) so an earliest arrival that turns
// into a dead end does not hide a later one. The game exits when the
// thief is within 46 px of the exit, so a traversal that crosses that
// radius ends the plan at that tick (exposure on the exit tick itself is
// still checked, matching main.js). Returns {posAt, modes, ticks} or
// null. The replay in validate.mjs, not this search, is the proof.
// STRICT mode (strict=true, used by tools/puppet-proof.mjs) additionally
// forbids shadow exposure on every wait and traversal tick, i.e. it
// searches for a GHOST trajectory; the same bounded search (grid,
// corridor, arrival/departure caps) runs with and without a puppet
// plant so the two sides stay comparable. Search effort of the last
// call is left in SP.PLANNER_LAST_2D for reporting.
SP.plannerSolveRoute2D = function (level, route, schedules, corridorPx, strict, opts) {
  opts = opts || {};
  var startPos = opts.startPos || level.start;
  var startTick = opts.startTick || 0;
  var t0 = Date.now();
  var cell = 32, b = SP.BOUNDS;
  var cols = Math.ceil(b.w / cell), rows = Math.ceil(b.h / cell);
  function blocked(cx, cy) {
    // Exact collision test, not gridPath's pad-13 approximation: the
    // thief's circle has radius 15, so a centre 14 px from a solid
    // (pad 13 says walkable) wedges the thief against the corner and
    // the schedule runs away from it. The traversal check below uses
    // the same radius on every interpolated position.
    var c = cellCenter(cx, cy);
    return SP.circleHitsSolid(c.x, c.y, 15, level);
  }
  function cellOf(p) {
    return {
      cx: SP.clamp(Math.floor((p.x - b.x) / cell), 0, cols - 1),
      cy: SP.clamp(Math.floor((p.y - b.y) / cell), 0, rows - 1)
    };
  }
  function cellCenter(cx, cy) {
    // Clamp into the thief's reachable box (bounds minus radius 15):
    // bottom-row cell centres sit at y=614 and right-column centres at
    // x=1236, but the thief's centre cannot pass y=609 / x=1229, so an
    // unclamped node would make the thief crawl diagonally (down/right
    // blocked) and lag the schedule by tens of px — the same clamp as
    // the 1D fine path. Walkability is tested at the clamped centre.
    var x = SP.clamp(b.x + cx * cell + cell / 2, b.x + 15, b.x + b.w - 15);
    var y = SP.clamp(b.y + cy * cell + cell / 2, b.y + 15, b.y + b.h - 15);
    return { x: x, y: y };
  }
  var poly = route.points;
  function distToPoly(x, y) {
    var best = 1e9, i;
    for (i = 0; i < poly.length - 1; i++) {
      var ax = poly[i].x, ay = poly[i].y, bx = poly[i + 1].x, by = poly[i + 1].y;
      var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      var t = L2 === 0 ? 0 : SP.clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1);
      var d = SP.dist(x, y, ax + dx * t, ay + dy * t);
      if (d < best) best = d;
    }
    return best;
  }
  var N = cols * rows;
  var START = N, GOAL = N + 1;
  var walkable = new Uint8Array(N), inCorridor = new Uint8Array(N);
  var ci, cj;
  for (cj = 0; cj < rows; cj++) for (ci = 0; ci < cols; ci++) {
    var idx = cj * cols + ci;
    if (blocked(ci, cj)) continue;
    walkable[idx] = 1;
    var c = cellCenter(ci, cj);
    if (distToPoly(c.x, c.y) <= corridorPx) inCorridor[idx] = 1;
  }
  var startCell = cellOf(startPos);
  function nodePos(idx) {
    if (idx === START) return { x: startPos.x, y: startPos.y };
    return cellCenter(idx % cols, (idx / cols) | 0);
  }
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function neighbours(idx) {
    if (idx === GOAL) return [];
    var cx, cy;
    if (idx === START) { cx = startCell.cx; cy = startCell.cy; }
    else { cx = idx % cols; cy = (idx / cols) | 0; }
    var out = [], k;
    for (k = 0; k < DIRS.length; k++) {
      var nx = cx + DIRS[k][0], ny = cy + DIRS[k][1];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      var ni = ny * cols + nx;
      if (!walkable[ni] || !inCorridor[ni]) continue;
      if (DIRS[k][0] !== 0 && DIRS[k][1] !== 0) {
        var o1 = cy * cols + nx, o2 = ny * cols + cx;
        if (!walkable[o1] || !inCorridor[o1] || !walkable[o2] || !inCorridor[o2]) continue;
      }
      out.push(ni);
    }
    if (idx === START) {
      var si = startCell.cy * cols + startCell.cx;
      if (walkable[si] && inCorridor[si]) out.push(si);
    }
    return out;
  }
  var MAX_TICKS = opts.maxTicks || SP.PLANNER_MAX_TICKS, MAX_WAIT = 1500, MAX_POPS = opts.maxPops || 30000;
  var ARR_GAP = 240, MAX_ARR = 3;
  var CROUCH_TICK = 92 / 60, WALK_TICK = 178 / 60;
  var arrivals = new Array(N + 2), a;
  for (a = 0; a <= N + 1; a++) arrivals[a] = [];
  arrivals[START].push({ t: startTick, parent: -1, parentArr: -1, dep: startTick, speed: 'crouch', T: 0, exitT: -1, to: START });
  var heap = [];
  function heapPush(time, node, arrIdx) {
    heap.push([time, node, arrIdx]);
    var j = heap.length - 1;
    while (j > 0) {
      var p = (j - 1) >> 1;
      if (heap[p][0] <= heap[j][0]) break;
      var tmp = heap[p]; heap[p] = heap[j]; heap[j] = tmp; j = p;
    }
  }
  function heapPop() {
    var top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      var j = 0;
      for (;;) {
        var l = j * 2 + 1, r = l + 1, m = j;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === j) break;
        var tmp = heap[m]; heap[m] = heap[j]; heap[j] = tmp; j = m;
      }
    }
    return top;
  }
  heapPush(startTick, START, 0);
  var pops = 0, checks = 0, goalArr = null;
  while (heap.length && pops < MAX_POPS) {
    var item = heapPop();
    var time = item[0], u = item[1], ai = item[2];
    if (ai >= arrivals[u].length || arrivals[u][ai].t !== time) continue;
    pops++;
    if (u === GOAL) { goalArr = arrivals[u][ai]; break; }
    var upos = nodePos(u);
    // Wait horizon: first tick > time where u is body-dirty (cap +1500).
    var w = time + 1, wEnd = Math.min(time + MAX_WAIT, MAX_TICKS);
    while (w <= wEnd) {
      checks++;
      var waitExp = SP.plannerExposureAt(level, schedules, w, upos, true, !!strict);
      if (strict ? waitExp !== 'none' : waitExp === 'body') break;
      w++;
    }
    var nbs = neighbours(u);
    for (var ni = 0; ni < nbs.length; ni++) {
      var v = nbs[ni];
      var vpos = nodePos(v);
      var distUV = SP.dist(upos.x, upos.y, vpos.x, vpos.y);
      var speeds = [['crouch', CROUCH_TICK], ['walk', WALK_TICK]];
      for (var si = 0; si < speeds.length; si++) {
        var speed = speeds[si][0], spt = speeds[si][1];
        var T = Math.ceil(distUV / spt);
        // Earliest departures in [time, w). The earliest departure is
        // not always the best one: guards are periodic, so a later
        // departure can arrive in a better phase (e.g. the Act IV
        // sweeper's 7 s sweep). Keep up to two departures per edge,
        // the second at least ARR_GAP ticks after the first, so the
        // arrival-time diversity the search keeps per cell is real.
        var foundDeps = [];
        for (var d = time; d < w && d <= MAX_TICKS && foundDeps.length < 2; d++) {
          var ok = true, exitTick = -1;
          for (var k = 1; k <= T; k++) {
            var tk = d + k;
            if (tk > MAX_TICKS) { ok = false; break; }
            var f = k / T;
            var px = upos.x + (vpos.x - upos.x) * f, py = upos.y + (vpos.y - upos.y) * f;
            var pos = { x: px, y: py };
            checks++;
            // The scheduled position itself must be standable: a lerp
            // that clips a solid corner would wedge the real thief and
            // the schedule would run away from it (see the Act II
            // crate corner at (770,318)). Exception: the first steps
            // out of the spawn, which sits 14 px from a wall in Act
            // III — the real thief slides along that wall per-axis
            // (x blocked, y free) for a tick or two, so the diagonal
            // lerp there is 1-2 px inside the radius-15 zone.
            if ((u !== START || k > 3) && SP.circleHitsSolid(px, py, 15, level)) { ok = false; break; }
            var travExp = SP.plannerExposureAt(level, schedules, tk, pos, speed === 'crouch', !!strict);
            if (strict ? travExp !== 'none' : travExp === 'body') { ok = false; break; }
            if (speed === 'walk' && SP.plannerNoiseRisk(schedules, tk, pos)) { ok = false; break; }
            if (SP.dist(px, py, level.exit.x, level.exit.y) < 46) { exitTick = tk; break; }
          }
          if (!ok) continue;
          foundDeps.push({ dep: d, T: T, speed: speed, arrT: exitTick > 0 ? exitTick : d + T, exitT: exitTick });
          if (exitTick > 0) break; // the plan ends at the exit; no second departure
          d += ARR_GAP - 1; // next candidate is at least ARR_GAP later
        }
        for (var fi = 0; fi < foundDeps.length; fi++) {
          var found = foundDeps[fi];
          var arrT = found.arrT;
          var dest = found.exitT > 0 ? GOAL : v;
          var list = arrivals[dest];
          var dup = false;
          for (var q = 0; q < list.length; q++) if (Math.abs(list[q].t - arrT) < ARR_GAP) { dup = true; break; }
          if (dup || list.length >= MAX_ARR) continue;
          list.push({ t: arrT, parent: u, parentArr: ai, dep: found.dep, speed: found.speed, T: found.T, exitT: found.exitT, to: v });
          heapPush(arrT, dest, list.length - 1);
        }
      }
    }
  }
  if (SP.PLANNER_DEBUG) {
    console.log('  [2d] corridor=' + corridorPx + ' pops=' + pops + ' checks=' + checks + ' elapsed=' + (Date.now() - t0) + 'ms goal=' + (goalArr ? 'yes' : 'no'));
    if (!goalArr) {
      var reached = [];
      for (var ri = 0; ri < N; ri++) {
        var al = arrivals[ri];
        if (al.length) { var rp = nodePos(ri); reached.push({ x: rp.x, y: rp.y, t: al[al.length - 1].t, n: al.length }); }
      }
      reached.sort(function (a, b) { return b.t - a.t; });
      console.log('  [2d] reached ' + reached.length + ' cells; latest: ' +
        reached.slice(0, 10).map(function (r) { return '(' + r.x + ',' + r.y + ')@' + r.t; }).join(' '));
    }
  }
  SP.PLANNER_LAST_2D = {
    corridorPx: corridorPx, strict: !!strict, startTick: startTick, pops: pops, checks: checks,
    goal: !!goalArr, elapsedMs: Date.now() - t0
  };
  if (!goalArr) return null;
  var chain = [], cur = goalArr, curNode = GOAL;
  while (cur.parent !== -1) {
    chain.unshift({ from: cur.parent, to: cur.to, dep: cur.dep, speed: cur.speed, T: cur.T, exitT: cur.exitT });
    curNode = cur.parent;
    cur = arrivals[curNode][cur.parentArr];
  }
  var posAt = [nodePos(START)], modes = ['crouch'], tick = startTick;
  for (var e = 0; e < chain.length; e++) {
    var edge = chain[e];
    var fromPos = nodePos(edge.from), toPos = nodePos(edge.to);
    while (tick < edge.dep) {
      tick++;
      posAt.push({ x: fromPos.x, y: fromPos.y });
      modes.push('wait');
    }
    var endTick = edge.exitT > 0 ? edge.exitT : edge.dep + edge.T;
    for (var kk = 1; kk <= edge.T; kk++) {
      var tk2 = edge.dep + kk;
      if (tk2 > endTick) break;
      var f2 = kk / edge.T;
      tick++;
      posAt.push({ x: fromPos.x + (toPos.x - fromPos.x) * f2, y: fromPos.y + (toPos.y - fromPos.y) * f2 });
      modes.push(edge.speed);
    }
  }
  return { posAt: posAt, modes: modes, ticks: tick - startTick, goalTick: tick, startTick: startTick };
};
