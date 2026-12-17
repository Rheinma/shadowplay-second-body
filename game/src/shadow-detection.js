// SHADOWPLAY core rule: your cast shadow is a second body.
// Stage lamps throw one long, pitch-black shadow; guards detect the thief
// OR that shadow crossing their vision cone. Detection is graded, with
// recovery when line of sight breaks. Shadow-only exposure makes a guard
// suspicious (?) and sends him to the shadow tip; a lit body in the cone
// drives the meter to alert (!). Crouching physically shortens the shadow.
'use strict';
var SP = window.SP || (window.SP = {});

SP.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
SP.lerp = function (a, b, t) { return a + (b - a) * t; };
SP.dist = function (ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); };
SP.angleDiff = function (a, b) {
  var d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
SP.turnToward = function (angle, target, maxStep) {
  var d = SP.angleDiff(target, angle);
  return angle + SP.clamp(d, -maxStep, maxStep);
};
// Deterministic RNG stream per system (seed + label), no Math.random in play.
SP.seededRandom = function (seed) {
  var s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    var t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

SP.pointInRect = function (x, y, r, pad) {
  pad = pad || 0;
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
};
// Segment vs rect: true when the open segment crosses the rect interior.
SP.segmentCrossesRect = function (ax, ay, bx, by, r) {
  var tmin = 0, tmax = 1, dx = bx - ax, dy = by - ay, p, q, t, i;
  var ps = [-dx, dx, -dy, dy];
  var qs = [ax - r.x, (r.x + r.w) - ax, ay - r.y, (r.y + r.h) - ay];
  for (i = 0; i < 4; i++) {
    p = ps[i]; q = qs[i];
    if (p === 0) { if (q < 0) return false; }
    else {
      t = q / p;
      if (p < 0) { if (t > tmax) return false; if (t > tmin) tmin = t; }
      else { if (t < tmin) return false; if (t < tmax) tmax = t; }
    }
  }
  return tmax > tmin && tmin < 1 && tmax > 0;
};
// Distance along a ray to the nearest rect, or Infinity.
SP.raycastRects = function (ox, oy, angle, rects, maxDist) {
  var dx = Math.cos(angle), dy = Math.sin(angle), best = maxDist, i, r, tmin, tmax, t1, t2;
  for (i = 0; i < rects.length; i++) {
    r = rects[i]; tmin = 0; tmax = best;
    if (Math.abs(dx) < 1e-9) { if (ox < r.x || ox > r.x + r.w) continue; }
    else {
      t1 = (r.x - ox) / dx; t2 = (r.x + r.w - ox) / dx;
      if (t1 > t2) { var tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    if (Math.abs(dy) < 1e-9) { if (oy < r.y || oy > r.y + r.h) continue; }
    else {
      t1 = (r.y - oy) / dy; t2 = (r.y + r.h - oy) / dy;
      if (t1 > t2) { var tmp2 = t1; t1 = t2; t2 = tmp2; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    if (tmin > 1 && tmin < best) best = tmin;
  }
  return best;
};

// The one detection shadow: cast away from the nearest lit lamp (or a
// lamp-bearer's lantern). Closer to the lamp = longer shadow. In darkness
// the shadow shrinks to a faint stub and stops betraying you.
//
// Occlusion: a shadow is floor geometry, so walls/crates/curtains stop
// it. Each lateral ray of the tapered quad is raycast against the same
// sight blockers that clip vision cones and terminates at the first
// solid face. That keeps rendering and detection one geometry: the
// spine length below is the centre ray, shadowSamplePoints walk that
// occluded spine, and no part of the polygon reappears on the far side
// of a wall. A ray that slips past a pillar edge keeps its full length,
// so cover can notch the shadow without shortening the exposed spine.
SP.castShadowPolygon = function (thief, source, level) {
  var angle, length, halfBase, halfTip, dark;
  if (!source) {
    angle = thief.facing + Math.PI;
    length = 44; halfBase = 15; halfTip = 6; dark = true;
  } else {
    var dx = thief.x - source.x, dy = thief.y - source.y;
    var d = Math.max(24, Math.sqrt(dx * dx + dy * dy));
    angle = Math.atan2(dy, dx);
    length = SP.clamp(380 - d * 0.5, 130, 300);
    // Beyond the lamp pool the shadow fades shorter: a distant lamp does
    // not throw a full-length shadow across the whole stage (or off it).
    if (source.radius && d > source.radius) {
      length *= Math.pow(source.radius / d, 0.7);
    }
    if (thief.crouching) length *= 0.54; // crouchShortensShadow, geometrically
    halfBase = 26; halfTip = 12; dark = false;
  }
  var blockers = level ? SP.sightBlockers(level) : [];
  var px = -Math.sin(angle), py = Math.cos(angle);
  var fractions = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
  var tips = [], centreLength = length, occluded = false, i, f;
  for (i = 0; i < fractions.length; i++) {
    f = fractions[i];
    var bx = thief.x + px * halfBase * f;
    var by = thief.y + py * halfBase * f;
    var intendedX = thief.x + Math.cos(angle) * length + px * halfTip * f;
    var intendedY = thief.y + Math.sin(angle) * length + py * halfTip * f;
    var edgeAngle = Math.atan2(intendedY - by, intendedX - bx);
    var edgeLength = SP.dist(bx, by, intendedX, intendedY);
    var hit = blockers.length ?
      SP.raycastRects(bx, by, edgeAngle, blockers, edgeLength) : edgeLength;
    // Stop a hair before the solid face so the polygon edge never
    // paints over the wall/crate it terminated against.
    var rayLength = hit < edgeLength ? Math.max(0, hit - 2) : edgeLength;
    if (rayLength < edgeLength) occluded = true;
    var t = edgeLength ? rayLength / edgeLength : 0;
    if (f === 0) centreLength = length * t;
    tips.push({ x: bx + (intendedX - bx) * t, y: by + (intendedY - by) * t });
  }
  var points = [{ x: thief.x - px * halfBase, y: thief.y - py * halfBase }]
    .concat(tips)
    .concat([{ x: thief.x + px * halfBase, y: thief.y + py * halfBase }]);
  // Boundary between a terminated ray and a ray that slips past a
  // corner must walk around that corner, not cut through the solid.
  // Insert the blocker corner with the shortest detour until no
  // polygon edge crosses a blocker interior.
  for (var guardPass = 0; guardPass < 24; guardPass++) {
    var inserted = false;
    for (i = 0; i < points.length && !inserted; i++) {
      var a = points[i], b = points[(i + 1) % points.length];
      for (var j = 0; j < blockers.length; j++) {
        var r = blockers[j];
        if (!SP.segmentCrossesRect(a.x, a.y, b.x, b.y, r)) continue;
        var corners = [
          { x: r.x, y: r.y }, { x: r.x + r.w, y: r.y },
          { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }
        ];
        var bestCorner = null, bestDetour = Infinity;
        corners.forEach(function (c) {
          if (SP.segmentCrossesRect(a.x, a.y, c.x, c.y, r) ||
              SP.segmentCrossesRect(c.x, c.y, b.x, b.y, r)) return;
          var detour = SP.dist(a.x, a.y, c.x, c.y) + SP.dist(c.x, c.y, b.x, b.y);
          if (detour < bestDetour) { bestDetour = detour; bestCorner = c; }
        });
        if (bestCorner) {
          points.splice(i + 1, 0, bestCorner);
          inserted = true;
        }
        break;
      }
    }
    if (!inserted) break;
  }
  return {
    points: points,
    tip: {
      x: thief.x + Math.cos(angle) * centreLength,
      y: thief.y + Math.sin(angle) * centreLength
    },
    angle: angle, length: centreLength, rawLength: length,
    occluded: occluded, dark: dark, source: source || null
  };
};
// Sample points along the shadow spine: middle and tip are what guards catch.
SP.shadowSamplePoints = function (thief, shadow) {
  var pts = [], ts = [0.3, 0.55, 0.8, 1.0], i;
  for (i = 0; i < ts.length; i++) {
    pts.push({
      x: thief.x + Math.cos(shadow.angle) * shadow.length * ts[i],
      y: thief.y + Math.sin(shadow.angle) * shadow.length * ts[i],
      t: ts[i]
    });
  }
  return pts;
};
// One visibility number per target, scaling detection gain by distance/light.
SP.shadowVisibility = function (thief, shadow) {
  if (shadow.dark) return 0.12;
  var v = SP.clamp(shadow.length / 300, 0.25, 1);
  if (thief.crouching) v *= 0.55;
  return v;
};
SP.detectionGainFromExposure = function (kind, distance, coneRange, visibility) {
  var near = SP.clamp(1.25 - distance / coneRange, 0.35, 1.25);
  if (kind === 'body-lit') return 0.62 * near;
  if (kind === 'body-dark') return 0.26 * near;
  return 0.34 * near * visibility; // shadow and decoy-shadow exposure
};
// Graded meter with recovery. Shadow-only exposure caps below alert:
// it earns a ?, an investigation, and danger — never an instant catch.
SP.gradualDetectionFromShadowExposure = function (guard, exposure, dt) {
  if (exposure.kind === 'none') {
    guard.meter = Math.max(0, guard.meter - dt * (guard.meter > 0.55 ? 0.055 : 0.11));
    return guard.meter;
  }
  var gain = SP.detectionGainFromExposure(exposure.kind, exposure.distance, guard.coneRange, exposure.visibility);
  guard.meter += gain * dt;
  // Shadow-only and dark-body exposure cap below alert: they earn a ?
  // and an investigation, never an instant catch. Only a lit body alerts.
  if (exposure.kind === 'shadow' || exposure.kind === 'body-dark' || exposure.kind === 'decoy') {
    guard.meter = Math.min(guard.meter, 0.82);
  }
  guard.meter = SP.clamp(guard.meter, 0, 1);
  return guard.meter;
};
// The HUD meter: loudest guard wins; label names the cause verbatim.
SP.shadowDetectionMeter = function (guards) {
  var best = null, i;
  for (i = 0; i < guards.length; i++) {
    if (!best || guards[i].meter > best.meter) best = guards[i];
  }
  if (!best) return { value: 0, cause: 'shadow', guard: null };
  return { value: best.meter, cause: best.cause || 'shadow', guard: best };
};

// Puppet decoy shadow: same light, same geometry as the thief's shadow,
// cast by a paper silhouette with nobody in it. In darkness (or when the
// only lamp that lit it is doused) it shrinks to a harmless stub: a
// puppet only betrays in a lamp pool, so it needs light to work.
SP.puppetShadow = function (G, puppet) {
  var pseudo = { x: puppet.x, y: puppet.y, facing: puppet.facing, crouching: false };
  if (!SP.thiefIsLit(pseudo, G.sources, G.level)) {
    return SP.castShadowPolygon(pseudo, null, G.level);
  }
  var source = SP.shadowLengthFromNearestLamp(pseudo, G.sources, G.level);
  return SP.castShadowPolygon(pseudo, source, G.level);
};
SP.puppetVisibility = function (puppet, shadow) {
  return SP.shadowVisibility({ crouching: false }, shadow);
};
