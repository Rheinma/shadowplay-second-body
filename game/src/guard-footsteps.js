// Guard footsteps: a walking guard is audible before he is visible.
// Every stride drops an expanding ripple at his feet (judge- and
// player-visible) and a soft boot tap panned toward his side of the
// stage, louder as he nears the thief. Pure presentation: footsteps
// never change detection, patrols or the solver recordings.
'use strict';
var SP = window.SP || (window.SP = {});

SP.footstepPanVolume = function (guard, thief) {
  var d = SP.dist(guard.x, guard.y, thief.x, thief.y);
  return {
    // Stereo position: guard west of the thief taps in the left ear.
    pan: SP.clamp((guard.x - thief.x) / 560, -1, 1),
    // Audible across the stage, intimate inside 180px, silent far away.
    volume: SP.clamp(1.15 - d / 720, 0, 1),
    distance: d
  };
};

SP.updateGuardFootsteps = function (G, dt, events) {
  if (!G.footstepRipples) G.footstepRipples = [];
  G.guards.forEach(function (guard) {
    if (guard.stepPrevX == null) {
      guard.stepPrevX = guard.x; guard.stepPrevY = guard.y; guard.stepAcc = 0;
    }
    var moved = SP.dist(guard.x, guard.y, guard.stepPrevX, guard.stepPrevY);
    guard.stepPrevX = guard.x; guard.stepPrevY = guard.y;
    if (guard.kind === 'sweeper') return; // stationary: no strides
    guard.stepAcc += moved;
    if (guard.stepAcc >= 46) {
      guard.stepAcc = 0;
      var pv = SP.footstepPanVolume(guard, G.thief);
      G.footstepRipples.push({
        x: guard.x, y: guard.y + 30, age: 0, life: 0.9,
        pan: pv.pan, volume: pv.volume, guardIndex: guard.index
      });
      if (events) events.push({ type: 'guard-step', pan: pv.pan, volume: pv.volume });
    }
  });
  for (var i = G.footstepRipples.length - 1; i >= 0; i--) {
    G.footstepRipples[i].age += dt;
    if (G.footstepRipples[i].age > G.footstepRipples[i].life) {
      G.footstepRipples.splice(i, 1);
    }
  }
};

// Expanding boot-print rings on the boards, brighter when the guard
// is close enough to hear clearly.
SP.drawGuardFootstepRipples = function (ctx, G) {
  (G.footstepRipples || []).forEach(function (r) {
    var t = r.age / r.life;
    ctx.strokeStyle = 'rgba(255,240,210,' + (0.55 * (1 - t) * (0.35 + r.volume)).toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 10 + t * 34, 4 + t * 13, 0, 0, 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 5 + t * 18, 2 + t * 7, 0, 0, 7);
    ctx.stroke();
  });
};
