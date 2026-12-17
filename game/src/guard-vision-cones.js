// Guard vision: a cone clipped by walls, crates and curtains, so cover
// visibly cuts a dark wedge out of the yellow. Detection logic is separate
// from rendering: angle + range + grid-free line of sight, sampled at the
// thief's body, the shadow's middle and the shadow's tip.
'use strict';
var SP = window.SP || (window.SP = {});

SP.sightBlockers = function (level) {
  return level.walls.concat(level.crates, level.curtains);
};
SP.hasLineOfSight = function (ax, ay, bx, by, level) {
  var blockers = SP.sightBlockers(level), i;
  for (i = 0; i < blockers.length; i++) {
    if (SP.segmentCrossesRect(ax, ay, bx, by, blockers[i])) return false;
  }
  return true;
};
SP.pointInVisionCone = function (guard, x, y, level) {
  var d = SP.dist(guard.x, guard.y, x, y);
  if (d > guard.coneRange) return false;
  if (d > 34) {
    var a = Math.atan2(y - guard.y, x - guard.x);
    if (Math.abs(SP.angleDiff(a, guard.facing)) > guard.coneHalf) return false;
  }
  return SP.hasLineOfSight(guard.x, guard.y, x, y, level);
};
// What this guard can actually catch right now: body first, then shadow.
SP.hasLineOfSightToThiefOrShadow = function (guard, thief, shadow, level) {
  if (SP.pointInVisionCone(guard, thief.x, thief.y, level)) {
    return {
      kind: thief.lit ? 'body-lit' : 'body-dark',
      x: thief.x, y: thief.y,
      distance: SP.dist(guard.x, guard.y, thief.x, thief.y),
      visibility: 1
    };
  }
  if (!shadow.dark) {
    var pts = SP.shadowSamplePoints(thief, shadow), i;
    for (i = pts.length - 1; i >= 0; i--) {
      if (SP.pointInVisionCone(guard, pts[i].x, pts[i].y, level)) {
        return {
          kind: 'shadow', x: pts[i].x, y: pts[i].y, t: pts[i].t,
          distance: SP.dist(guard.x, guard.y, pts[i].x, pts[i].y),
          visibility: SP.shadowVisibility(thief, shadow)
        };
      }
    }
  }
  return { kind: 'none', x: thief.x, y: thief.y, distance: 0, visibility: 0 };
};
SP.shadowTipExposedToGuard = function (guard, thief, shadow, level) {
  return !shadow.dark && SP.pointInVisionCone(guard, shadow.tip.x, shadow.tip.y, level);
};
// Cone polygon for drawing: rays to wall endpoints' angles, clipped to the
// cone sector. Drawn geometry is detection geometry — one source of truth.
SP.castGuardVisionConeClippedByWalls = function (guard, level) {
  var blockers = SP.sightBlockers(level);
  var pts = [{ x: guard.x, y: guard.y }];
  var steps = 26, i, a, d;
  for (i = 0; i <= steps; i++) {
    a = guard.facing - guard.coneHalf + (2 * guard.coneHalf * i) / steps;
    d = SP.raycastRects(guard.x, guard.y, a, blockers, guard.coneRange);
    pts.push({ x: guard.x + Math.cos(a) * d, y: guard.y + Math.sin(a) * d });
  }
  return pts;
};

// Decoy exposure: a puppet's shadow inside the cone. Patrol and
// lamp-bearer guards walk to the bait; a sweeper never walks but
// turns its cone toward the decoy shadow, opening the arc it was
// guarding. An alert guard already has the real thief. The paper body itself triggers
// nothing. Callers evaluate this only when real exposure is 'none', so
// the real body/shadow always wins. The stimulus is the visible sample
// point itself, clamped to reachable floor: the geometric tip can sit
// behind a pillar or off-stage, and sending a guard there wedges him
// against a wall until the investigate timer expires.
SP.decoyExposure = function (guard, puppets, shadows, level) {
  var none = { kind: 'none', x: guard.x, y: guard.y, distance: 0, visibility: 0 };
  if (guard.state === 'alert') return none;
  for (var i = 0; i < puppets.length; i++) {
    var shadow = shadows[i];
    if (!shadow || shadow.dark) continue;
    var pts = SP.shadowSamplePoints(puppets[i], shadow);
    for (var j = pts.length - 1; j >= 0; j--) {
      if (SP.pointInVisionCone(guard, pts[j].x, pts[j].y, level)) {
        var target = SP.reachableShadowTarget(pts[j], level);
        return {
          kind: 'decoy', x: target.x, y: target.y, t: pts[j].t,
          puppet: puppets[i],
          distance: SP.dist(guard.x, guard.y, pts[j].x, pts[j].y),
          visibility: SP.puppetVisibility(puppets[i], shadow)
        };
      }
    }
  }
  return none;
};

// Clamp a shadow sample point to a reachable investigation target:
// inside stage bounds and not inside a solid (walls/crates). If the
// sample itself is blocked, walk back along the shadow spine toward
// the puppet, then fall back to a small ring search.
SP.reachableShadowTarget = function (pt, level) {
  var b = SP.BOUNDS;
  function free(x, y) {
    return x >= b.x + 16 && x <= b.x + b.w - 16 &&
      y >= b.y + 16 && y <= b.y + b.h - 16 &&
      !SP.circleHitsSolid(x, y, 15, level);
  }
  var x = SP.clamp(pt.x, b.x + 16, b.x + b.w - 16);
  var y = SP.clamp(pt.y, b.y + 16, b.y + b.h - 16);
  if (free(x, y)) return { x: x, y: y };
  for (var r = 24; r <= 120; r += 24) {
    for (var k = 0; k < 8; k++) {
      var a = k * Math.PI / 4;
      var nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
      if (free(nx, ny)) return { x: nx, y: ny };
    }
  }
  return { x: x, y: y };
};
