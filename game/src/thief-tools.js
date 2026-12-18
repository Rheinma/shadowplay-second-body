// Thief tools edit the room, never act as keys: douse a lamp (E), plant a
// paper puppet whose shadow draws guards (Q), throw a
// pebble to pull a guard's eyes (click), crouch to shorten your shadow and
// silence your steps (Backspace / C / Ctrl), sprint loud and fast (Shift).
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

// Puppet decoy (Q): a paper silhouette planted at your feet. It is not
// hiding and grants no immunity — guards watch shadows, so in lamplight
// its shadow earns a ? and an investigation at the shadow tip, capped
// below alert. Two per act; a guard who reaches it tears it and stays
// cautious, which is the price of the trick.
SP.PUPPET_ALLOWANCE = 2;
SP.PUPPET_LIFETIME = 25;
SP.plantPuppet = function (G) {
  function refuse(msg) { G.puppetMsg = msg; G.puppetMsgFor = 2.2; return null; }
  if (G.puppetsLeft <= 0) return refuse('NO PUPPETS LEFT');
  if (SP.circleHitsSolid(G.thief.x, G.thief.y, 15, G.level)) return refuse('NO ROOM FOR A PUPPET');
  for (var i = 0; i < G.puppets.length; i++) {
    if (SP.dist(G.thief.x, G.thief.y, G.puppets[i].x, G.puppets[i].y) < 60) {
      return refuse('TOO CLOSE TO A PUPPET');
    }
  }
  var puppet = {
    x: G.thief.x, y: G.thief.y, facing: G.thief.facing,
    age: 0, shadow: null, fooledGuards: {}
  };
  G.puppets.push(puppet);
  G.puppetsLeft--;
  var lit = SP.thiefIsLit(puppet, G.sources, G.level);
  G.puppetMsg = lit ? 'PUPPET PLANTED — ITS SHADOW IS LIVE' : 'PUPPET NEEDS LIGHT';
  G.puppetMsgFor = 2.2;
  return puppet;
};
SP.updatePuppets = function (G, dt, events) {
  for (var i = G.puppets.length - 1; i >= 0; i--) {
    var puppet = G.puppets[i];
    puppet.age += dt;
    var tornBy = null;
    for (var j = 0; j < G.guards.length; j++) {
      var guard = G.guards[j];
      if (guard.kind === 'sweeper') continue;
      // Only a guard actually fooled by this puppet's shadow can tear
      // it. Alert/search guards ignore it entirely (tearing must never
      // cancel a chase), and an unfooled guard walking past a dark
      // puppet has no reason to touch it or turn cautious.
      if (!puppet.fooledGuards[guard.index]) continue;
      if (['patrol', 'suspicious', 'investigate', 'return'].indexOf(guard.state) < 0) continue;
      if (SP.dist(guard.x, guard.y, puppet.x, puppet.y) < 40) { tornBy = guard; break; }
    }
    if (tornBy) {
      // fooled is counted in main.js/sim.mjs when decoy exposure
      // actually occurs, never here: a passive tear is not a fooling.
      SP.guardEntersCautionAfterFailedSearch(tornBy, 8);
      G.puppets.splice(i, 1);
      events.push({ type: 'puppet-torn', guard: tornBy, x: puppet.x, y: puppet.y });
    } else if (puppet.age > SP.PUPPET_LIFETIME) {
      G.puppets.splice(i, 1);
      events.push({ type: 'puppet-expired', x: puppet.x, y: puppet.y });
    }
  }
};

// Stage fuse switches (E, Acts IV-VIII): one switch toggles its linked
// lamp pair. Unlike dousing, a fuse is a deliberate circuit state —
// no guard relights it, and flipping it back restores the lamps.
SP.makeFuse = function (def) {
  return { x: def.x, y: def.y, lamps: def.lamps.slice(), on: true };
};
SP.nearestFuse = function (thief, fuses) {
  var best = null, bestD = 86, i, d;
  for (i = 0; i < (fuses || []).length; i++) {
    d = SP.dist(thief.x, thief.y, fuses[i].x, fuses[i].y);
    if (d < bestD) { bestD = d; best = fuses[i]; }
  }
  return best;
};
SP.toggleFuse = function (G, fuse) {
  fuse.on = !fuse.on;
  fuse.lamps.forEach(function (idx) {
    var lamp = G.lamps[idx];
    if (!lamp) return;
    lamp.lit = fuse.on;
    lamp.fuseOff = !fuse.on;
    lamp.dousedFor = 0;
    lamp.smoke = fuse.on ? 0 : 0.6;
    lamp.relightBy = null;
  });
  // Cancel any guard already travelling to relight a lamp this fuse
  // just switched off; he returns to patrol instead of defeating it.
  if (!fuse.on) (G.guards || []).forEach(function (guard) {
    if (guard.state === 'relight' && guard.relightLamp &&
        fuse.lamps.some(function (idx) { return G.lamps[idx] === guard.relightLamp; })) {
      guard.state = 'return'; guard.relightLamp = null; guard.relightFor = 0;
      guard.navPath = null; guard.glyph = '';
    }
  });
  return fuse.on;
};
