// Thief tools edit the room, never act as keys: douse a lamp (E), throw a
// pebble to pull a guard's eyes (click), crouch to shorten your shadow and
// silence your steps (C / Ctrl), sprint loud and fast (Shift).
'use strict';
var SP = window.SP || (window.SP = {});

SP.makeThief = function (start) {
  return {
    x: start.x, y: start.y, facing: -0.5, radius: 15,
    crouching: false, sprinting: false, moving: false, lit: false,
    pebbles: 5, stepFor: 0
  };
};
SP.updateThiefMovement = function (thief, input, dt, level, events) {
  var dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  var dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  thief.crouching = !!input.crouch;
  thief.sprinting = !!input.sprint && !thief.crouching;
  thief.moving = dx !== 0 || dy !== 0;
  if (!thief.moving) return;
  var len = Math.sqrt(dx * dx + dy * dy);
  dx /= len; dy /= len;
  thief.facing = Math.atan2(dy, dx);
  var speed = thief.crouching ? 92 : (thief.sprinting ? 268 : 178);
  var nx = thief.x + dx * speed * dt, ny = thief.y + dy * speed * dt;
  if (!SP.circleHitsSolid(nx, thief.y, thief.radius, level)) thief.x = nx;
  if (!SP.circleHitsSolid(thief.x, ny, thief.radius, level)) thief.y = ny;
  thief.stepFor += dt * (thief.sprinting ? 1.7 : 1);
  if (thief.stepFor > 0.34) {
    thief.stepFor = 0;
    if (!thief.crouching) events.push({ type: 'step', loud: thief.sprinting });
  }
};
// Footstep noise radius: sprinting is heard, crouching is silent.
SP.thiefNoiseRadius = function (thief) {
  if (!thief.moving || thief.crouching) return 0;
  return thief.sprinting ? 168 : 74;
};
SP.nearestDousableLamp = function (thief, lamps) {
  var best = null, bestD = 86, i, d;
  for (i = 0; i < lamps.length; i++) {
    if (!lamps[i].lit) continue;
    d = SP.dist(thief.x, thief.y, lamps[i].x, lamps[i].y);
    if (d < bestD) { bestD = d; best = lamps[i]; }
  }
  return best;
};
SP.throwPebble = function (thief, tx, ty) {
  if (thief.pebbles <= 0) return null;
  var d = SP.dist(thief.x, thief.y, tx, ty);
  var maxThrow = 430;
  if (d > maxThrow) {
    tx = thief.x + (tx - thief.x) / d * maxThrow;
    ty = thief.y + (ty - thief.y) / d * maxThrow;
  }
  thief.pebbles--;
  return { x0: thief.x, y0: thief.y, x: tx, y: ty, t: 0, landed: false, ringFor: 0 };
};
SP.updatePebbles = function (pebbles, dt, guards, level, events) {
  var i, p;
  for (i = pebbles.length - 1; i >= 0; i--) {
    p = pebbles[i];
    if (!p.landed) {
      p.t += dt * 2.1;
      if (p.t >= 1) {
        p.landed = true;
        events.push({ type: 'pebble-land', x: p.x, y: p.y });
        guards.forEach(function (g) { SP.noiseRaisesSuspicionNotAlarm(g, p.x, p.y, level); });
      }
    } else {
      p.ringFor += dt;
      if (p.ringFor > 1.5) pebbles.splice(i, 1);
    }
  }
};
