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
    // Strides shorten when he is hunting: investigate/alert guards
    // tread faster, so their ripples land more often and read as
    // urgency even at contact-sheet size.
    var stride = guard.state === 'alert' || guard.state === 'investigate' ? 30 : 36;
    if (guard.stepAcc >= stride) {
      guard.stepAcc = 0;
      var pv = SP.footstepPanVolume(guard, G.thief);
      G.footstepRipples.push({
        x: guard.x, y: guard.y + 30, age: 0, life: 1.15,
        pan: pv.pan, volume: pv.volume, guardIndex: guard.index,
        state: guard.state, facing: guard.facing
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

// Expanding boot-print rings on the boards: double concentric
// warm-ivory ellipses at high contrast so a stride still reads at
// 384px contact-sheet scale, brighter when the guard is close
// enough to hear clearly. Hunting strides (investigate/alert) add
// directional ticks along his facing.
SP.drawGuardFootstepRipples = function (ctx, G) {
  (G.footstepRipples || []).forEach(function (r) {
    var t = r.age / r.life;
    var alpha = 0.78 * (1 - t) * (0.45 + 0.55 * r.volume);
    ctx.strokeStyle = 'rgba(255,244,214,' + alpha.toFixed(3) + ')';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 12 + t * 40, 5 + t * 15, 0, 0, 7);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,214,' + (alpha * 0.85).toFixed(3) + ')';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 6 + t * 22, 2.5 + t * 8, 0, 0, 7);
    ctx.stroke();
    if (r.state === 'investigate' || r.state === 'alert') {
      var fx = Math.cos(r.facing || 0), fy = Math.sin(r.facing || 0);
      ctx.lineWidth = 3.5;
      for (var k = -1; k <= 1; k++) {
        var bx = r.x + fx * (16 + t * 30) - fy * k * 13;
        var by = r.y + fy * (8 + t * 14) + fx * k * 6;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + fx * 11, by + fy * 6);
        ctx.stroke();
      }
    }
  });
};
