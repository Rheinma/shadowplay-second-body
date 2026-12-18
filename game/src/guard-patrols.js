// Guard state machine: patrol -> suspicious (?) -> investigate ->
// alert (!) -> search -> caution -> return to patrol. Caution is the
// wary phase after a failed investigation/search: the patrol does not
// reset to innocent — it walks faster and its meter fills 1.5x for a
// while, labelled CAUTION on the guard and in the HUD strip. Patrols are learnable circuits
// with pauses and smooth facing turns, never random spins. Noise and
// shadow sightings send guards to investigate; noise alone never
// full-alerts (noiseRaisesSuspicionNotAlarm).
'use strict';
var SP = window.SP || (window.SP = {});

SP.makeGuard = function (def, index) {
  // Sweeper: a stationary guard (no path) whose cone rotates in place:
  // facing = baseFacing + sweepAmp * sin(2*pi*t/sweepPeriod).
  var first = def.path ? def.path[0] : { x: def.x, y: def.y };
  var second = def.path ? (def.path[1] || def.path[0]) :
    { x: first.x + Math.cos(def.baseFacing || 0), y: first.y + Math.sin(def.baseFacing || 0) };
  return {
    kind: def.kind, index: index,
    x: first.x, y: first.y,
    facing: Math.atan2(second.y - first.y, second.x - first.x),
    path: def.path || [first], waypoint: def.path ? 1 % def.path.length : 0, dir: 1,
    speed: def.speed || 0, pauseFor: 0,
    baseFacing: def.baseFacing || 0, sweepAmp: def.sweepAmp || 0.9,
    sweepPeriod: def.sweepPeriod || 6, sweepT: 0,
    coneRange: def.kind === 'sweeper' ? (def.coneRange || 330) :
      def.kind === 'warden' ? 360 : def.kind === 'lamp-bearer' ? 282 : 312,
    coneHalf: def.kind === 'warden' ? 0.38 : def.kind === 'sweeper' ? 0.5 : 0.56,
    hearing: def.kind === 'warden' ? 300 : 205,
    meter: 0, cause: 'shadow', state: 'patrol',
    stimulus: null, investigateFor: 0, searchFor: 0,
    navPath: null, relightLamp: null, relightFor: 0,
    lastSeen: null, glyph: '', cautionFor: 0, decoyHoldFor: 0
  };
};
SP.guardEntersCautionAfterFailedSearch = function (guard, seconds) {
  guard.cautionFor = Math.max(guard.cautionFor || 0, seconds || 12);
  guard.state = 'return';
  guard.navPath = null;
};
SP.guardRelightsDousedLamp = function (guard, lamp) {
  guard.state = 'relight';
  guard.relightLamp = lamp;
  guard.relightFor = 0;
  guard.navPath = null;
  guard.glyph = 'lamp';
};
SP.noiseRaisesSuspicionNotAlarm = function (guard, x, y, level) {
  var d = SP.dist(guard.x, guard.y, x, y);
  var base = guard.hearing || 205;
  var radius = SP.hasLineOfSight(guard.x, guard.y, x, y, level) ? base : base * 0.47; // walls muffle; warden hears farther
  if (d > radius || guard.state === 'alert') return false;
  guard.meter = Math.max(guard.meter, 0.36);
  guard.cause = 'noise';
  guard.state = 'investigate';
  guard.stimulus = { x: x, y: y };
  guard.investigateFor = 0;
  guard.navPath = null;
  guard.glyph = 'ear';
  return true;
};
function moveGuardToward(guard, tx, ty, speed, dt, level) {
  var d = SP.dist(guard.x, guard.y, tx, ty);
  if (d < 8) return true;
  var a = Math.atan2(ty - guard.y, tx - guard.x);
  guard.facing = SP.turnToward(guard.facing, a, dt * 3.4);
  var step = Math.min(d, speed * dt);
  var nx = guard.x + Math.cos(a) * step, ny = guard.y + Math.sin(a) * step;
  if (!SP.circleHitsSolid(nx, guard.y, 15, level)) guard.x = nx;
  if (!SP.circleHitsSolid(guard.x, ny, 15, level)) guard.y = ny;
  return SP.dist(guard.x, guard.y, tx, ty) < 10;
}
// Follow a BFS nav path so investigate / relight / return never wedge on walls.
function followNavPath(guard, tx, ty, speed, dt, level) {
  guard.navFor = (guard.navFor || 0) + dt;
  var stale = guard.navTarget &&
    SP.dist(guard.navTarget.x, guard.navTarget.y, tx, ty) > 56 && guard.navFor > 0.45;
  if (!guard.navPath || !guard.navPath.length || stale) {
    guard.navPath = SP.gridPath(level, guard, { x: tx, y: ty }) || [{ x: tx, y: ty }];
    guard.navTarget = { x: tx, y: ty };
    guard.navFor = 0;
  }
  var target = guard.navPath[0];
  if (moveGuardToward(guard, target.x, target.y, speed, dt, level)) guard.navPath.shift();
  return SP.dist(guard.x, guard.y, tx, ty) < 16;
}
SP.circleHitsSolid = function (x, y, r, level) {
  var b = SP.BOUNDS;
  if (x < b.x + r || x > b.x + b.w - r || y < b.y + r || y > b.y + b.h - r) return true;
  var solids = level.walls.concat(level.crates), i, s, cx, cy;
  for (i = 0; i < solids.length; i++) {
    s = solids[i];
    cx = SP.clamp(x, s.x, s.x + s.w); cy = SP.clamp(y, s.y, s.y + s.h);
    if (SP.dist(x, y, cx, cy) < r) return true;
  }
  return false;
};
SP.updateGuardPatrols = function (guard, thief, exposure, dt, level, events) {
  // Perception first: meter, cause glyph, state from exposure.
  var wasMeter = guard.meter;
  if (guard.cautionFor > 0 && (guard.state === 'patrol' || guard.state === 'return')) {
    guard.cautionFor = Math.max(0, guard.cautionFor - dt);
  }
  var gainDt = exposure.kind !== 'none' && guard.cautionFor > 0 ? dt * 1.5 : dt;
  SP.gradualDetectionFromShadowExposure(guard, exposure, gainDt);
  // Decoy stimulus expires shortly after the bait stops being seen,
  // so a sweeper cannot stare forever at a torn/expired puppet.
  if (exposure.kind === 'decoy') guard.decoyHoldFor = 1.2;
  else guard.decoyHoldFor = Math.max(0, (guard.decoyHoldFor || 0) - dt);
  if (exposure.kind !== 'none') {
    guard.cause = exposure.kind === 'shadow' ? 'shadow' :
      exposure.kind === 'decoy' ? 'decoy' : 'body';
    guard.stimulus = { x: exposure.x, y: exposure.y };
    // A decoy must never leak the real position: lastSeen stays put.
    if (exposure.kind !== 'decoy') guard.lastSeen = { x: thief.x, y: thief.y };
    if (wasMeter < 0.25 && guard.meter >= 0.25) events.push({ type: 'suspicious', guard: guard });
    if (exposure.kind === 'body-lit' && guard.meter > 0.82 && guard.state !== 'alert') {
      guard.state = 'alert'; guard.navPath = null;
      events.push({ type: 'alert', guard: guard });
    } else if (guard.state === 'patrol' || guard.state === 'return') {
      if (guard.meter > 0.55) { guard.state = 'investigate'; guard.investigateFor = 0; guard.navPath = null; }
      else if (guard.meter > 0.22) guard.state = 'suspicious';
    }
  }
  guard.glyph = guard.state === 'alert' ? '!' :
    (guard.meter > 0.22 || guard.state === 'investigate' || guard.state === 'relight' ? '?' : '');

  // A sweeper never walks: it can only be patrol / suspicious, and its
  // cone rotates in place. It still catches you by meter (main.js), so a
  // long exposure in the sweeping cone still ends the act.
  if (guard.kind === 'sweeper' && guard.state !== 'patrol' && guard.state !== 'suspicious') {
    guard.state = 'suspicious';
  }
  switch (guard.state) {
    case 'patrol': {
      if (guard.kind === 'sweeper') {
        guard.sweepT += dt;
        // Turn toward the sweep target at a bounded rate: returning
        // from a decoy stare must never snap the cone unfairly.
        guard.facing = SP.turnToward(guard.facing, guard.baseFacing +
          guard.sweepAmp * Math.sin(2 * Math.PI * guard.sweepT / guard.sweepPeriod), dt * 1.8);
        break;
      }
      if (guard.pauseFor > 0) { guard.pauseFor -= dt; break; }
      var wp = guard.path[guard.waypoint];
      if (moveGuardToward(guard, wp.x, wp.y, guard.speed * (guard.cautionFor > 0 ? 1.3 : 1), dt, level)) {
        guard.pauseFor = guard.cautionFor > 0 ? 0.45 : 1.15;
        guard.waypoint += guard.dir;
        if (guard.waypoint >= guard.path.length) { guard.waypoint = guard.path.length - 2; guard.dir = -1; }
        if (guard.waypoint < 0) { guard.waypoint = 1; guard.dir = 1; }
      }
      break;
    }
    case 'suspicious': {
      if (guard.kind === 'sweeper') {
        // A decoy shadow turns the sweeper: it stares at the bait
        // (sweep paused) instead of walking to it, so the arc it was
        // guarding opens while the puppet lives. Real exposure still
        // wins because decoy is only evaluated when real is none.
        if (guard.stimulus && guard.cause === 'decoy' && guard.decoyHoldFor > 0) {
          guard.facing = SP.turnToward(guard.facing,
            Math.atan2(guard.stimulus.y - guard.y, guard.stimulus.x - guard.x), dt * 2.2);
        } else {
          guard.sweepT += dt;
          guard.facing = SP.turnToward(guard.facing, guard.baseFacing +
            guard.sweepAmp * Math.sin(2 * Math.PI * guard.sweepT / guard.sweepPeriod), dt * 1.8);
        }
        if (guard.meter < 0.1) guard.state = 'patrol';
        break;
      }
      if (guard.stimulus) {
        guard.facing = SP.turnToward(guard.facing,
          Math.atan2(guard.stimulus.y - guard.y, guard.stimulus.x - guard.x), dt * 2.6);
      }
      if (guard.meter < 0.1) SP.guardEntersCautionAfterFailedSearch(guard, 6);
      else if (guard.meter > 0.55) { guard.state = 'investigate'; guard.investigateFor = 0; guard.navPath = null; }
      break;
    }
    case 'investigate': {
      guard.investigateFor += dt;
      var arrived = guard.stimulus &&
        followNavPath(guard, guard.stimulus.x, guard.stimulus.y, guard.speed * 1.35, dt, level);
      if (arrived) guard.facing += dt * 1.7; // look around the stimulus
      if (guard.investigateFor > 6.5 || (arrived && guard.investigateFor > 2.6 && exposure.kind === 'none')) {
        SP.guardEntersCautionAfterFailedSearch(guard, 12); guard.glyph = '';
      }
      break;
    }
    case 'alert': {
      followNavPath(guard, thief.x, thief.y, guard.speed * 1.72, dt, level);
      if (exposure.kind === 'none' && guard.meter < 0.45) {
        guard.state = 'search'; guard.searchFor = 0; guard.navPath = null;
      }
      break;
    }
    case 'search': {
      guard.searchFor += dt;
      if (guard.lastSeen) followNavPath(guard, guard.lastSeen.x, guard.lastSeen.y, guard.speed * 1.25, dt, level);
      guard.facing += dt * 1.4;
      if (guard.searchFor > 4) SP.guardEntersCautionAfterFailedSearch(guard, 12);
      break;
    }
    case 'relight': {
      var lamp = guard.relightLamp;
      if (!lamp || lamp.lit || lamp.fuseOff) { guard.state = 'return'; guard.relightLamp = null; guard.glyph = ''; break; }
      if (followNavPath(guard, lamp.x, lamp.y, guard.speed * 1.4, dt, level)) {
        guard.facing = SP.turnToward(guard.facing, Math.atan2(lamp.y - guard.y, lamp.x - guard.x), dt * 4);
        guard.relightFor += dt;
        if (guard.relightFor > 2.4) {
          SP.relightLamp(lamp);
          guard.state = 'return'; guard.relightLamp = null; guard.navPath = null;
          events.push({ type: 'relit', guard: guard });
        }
      }
      break;
    }
    case 'return': {
      var home = guard.path[0], bestD = 1e9, i, d;
      for (i = 0; i < guard.path.length; i++) {
        d = SP.dist(guard.x, guard.y, guard.path[i].x, guard.path[i].y);
        if (d < bestD) { bestD = d; home = guard.path[i]; guard.waypoint = i; }
      }
      if (followNavPath(guard, home.x, home.y, guard.speed * 1.15, dt, level)) {
        guard.state = 'patrol'; guard.navPath = null; guard.pauseFor = 0.4;
      }
      break;
    }
  }
};
