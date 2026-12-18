// Moving stage lamps: each lamp rides a rail across the set, so light —
// and therefore your shadow's direction and length — never sits still.
// The union of lit lamps is the light map: it decides silhouette-vs-colour
// and which lamp casts the detection shadow. Dousing a lamp buys a window;
// a guard investigates the smoking lamp and relights it.
'use strict';
var SP = window.SP || (window.SP = {});

SP.makeLamp = function (def) {
  return {
    x1: def.x1, y1: def.y1, x2: def.x2, y2: def.y2,
    speed: def.speed, phase: def.phase || 0, radius: def.radius || 265,
    x: def.x1, y: def.y1, lit: true, dousedFor: 0, relightBy: null, smoke: 0, fuseOff: false
  };
};
SP.updateMovingStageLamps = function (lamps, time, dt) {
  var i, lamp, span, t;
  for (i = 0; i < lamps.length; i++) {
    lamp = lamps[i];
    span = SP.dist(lamp.x1, lamp.y1, lamp.x2, lamp.y2);
    if (span > 1) {
      t = (time * lamp.speed / span + lamp.phase) % 2;
      if (t > 1) t = 2 - t;
      lamp.x = SP.lerp(lamp.x1, lamp.x2, t);
      lamp.y = SP.lerp(lamp.y1, lamp.y2, t);
    }
    if (!lamp.lit) {
      lamp.dousedFor += dt;
      lamp.smoke = Math.max(0, 1 - lamp.dousedFor / 6);
      // A stagehand relights it after a while, even if the guard who was
      // coming got distracted — a lamp never stays doused forever.
      if (lamp.dousedFor > 16 && !lamp.fuseOff) SP.relightLamp(lamp);
    }
  }
};
// All light sources right now: lit stage lamps plus lamp-bearer guards.
SP.unionLampLightMap = function (lamps, guards) {
  var sources = [], i;
  for (i = 0; i < lamps.length; i++) {
    if (lamps[i].lit) sources.push({ x: lamps[i].x, y: lamps[i].y, radius: lamps[i].radius, lamp: lamps[i] });
  }
  for (i = 0; i < guards.length; i++) {
    if (guards[i].kind === 'lamp-bearer') {
      sources.push({ x: guards[i].x, y: guards[i].y, radius: 185, guard: guards[i] });
    }
  }
  return sources;
};
// Nearest source that can actually see the thief (walls block light too).
SP.shadowLengthFromNearestLamp = function (thief, sources, level) {
  var best = null, bestD = 540, i, d;
  for (i = 0; i < sources.length; i++) {
    d = SP.dist(thief.x, thief.y, sources[i].x, sources[i].y);
    if (d < bestD && SP.hasLineOfSight(sources[i].x, sources[i].y, thief.x, thief.y, level)) {
      best = sources[i]; bestD = d;
    }
  }
  return best;
};
SP.thiefIsLit = function (thief, sources, level) {
  var i;
  for (i = 0; i < sources.length; i++) {
    if (SP.dist(thief.x, thief.y, sources[i].x, sources[i].y) < sources[i].radius &&
        SP.hasLineOfSight(sources[i].x, sources[i].y, thief.x, thief.y, level)) return true;
  }
  return false;
};
SP.douseLamp = function (lamp, guards) {
  lamp.lit = false;
  lamp.dousedFor = 0;
  lamp.smoke = 1;
  // The nearest guard notices the smoking lamp and comes to relight it.
  var best = null, bestD = 1e9, i, d;
  for (i = 0; i < guards.length; i++) {
    if (guards[i].state === 'alert') continue; // a chasing guard keeps chasing
    d = SP.dist(guards[i].x, guards[i].y, lamp.x, lamp.y);
    if (d < bestD) { bestD = d; best = guards[i]; }
  }
  lamp.relightBy = best;
  if (best) SP.guardRelightsDousedLamp(best, lamp);
};
SP.relightLamp = function (lamp) {
  // A fuse switched off is a deliberate circuit state: no guard and
  // no stagehand timer may relight its lamps until the fuse is on.
  if (lamp.fuseOff) return false;
  lamp.lit = true;
  lamp.dousedFor = 0;
  lamp.smoke = 0;
  lamp.relightBy = null;
  return true;
};
