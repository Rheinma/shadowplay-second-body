// Screenshot states (?shot=cover|puppet|alert|routes), each one a
// frozen frame reached by replaying recorded input through the same
// step the game loop runs — no positions, meters or stats are set by
// hand. After the replay freezes, only presentation is added: banner,
// caption, callout plates and the shot-only camera. Normal play never
// sets any shot field (SP.startAct clears them).
'use strict';
var SP = window.SP || (window.SP = {});

// Director-scripted recorded input, one character per 1/60s tick,
// same codec as tools/solutions.json (bits left=1 right=2 up=4
// down=8 crouch=16 sprint=32 puppet=64). Each recording is a designed
// line of play through the real loop, one act per shot so the set
// shows four places: Act I cover sprints a noise lure south-east,
// retreats to the dark pocket west of the curtain and waits until
// its long shadow is spotted in the returning patrol's cone (cone
// wholly inside the stage);
// Act II puppet plants in the east lamp pool and the thief retreats
// to the far south-west while one guard takes the bait; Act III alert
// brushes the west patrol until its meter peaks, slips away so the
// near-miss alarm badges him CAUTION, then sprints a lit body into
// the lamp-bearer's cone until ! under the danger vignette; Act VIII
// routes walks the west TIMING leg under the plan overlay (the east
// diagonal sits in the sweeper cone, so no clean frame exists there),
// proving the finale act, the emerald warden and the fuse switch.
SP.SHOT_RECORDINGS = {
  cover: { act: 0, freezeAt: 1310, frames:
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii' +
      'iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiimkkkkkkkkFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF' +
      'FFFFFFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBFEEEEEEEEEEEEEEEEEEEEE' +
      'EEEEEEEEEEEEEEEEEEEEEEEEEGCCCCCCCCCCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAA'
},
  puppet: { act: 1, freezeAt: 658, frames:
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC' +
      'CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCGGGEEEEEEEEE' +
      'EEEEEEEEEEEEEEEEEEEGGGCCCCCCCGGGGGGE!JIJJBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBJJII' +
      'IIIIIIIIIIIIIIIIIIIIIIIIIIIIJJBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB' +
      'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' },
  alert: { act: 2, freezeAt: 896, frames:
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkkkkkkkkkkkk' +
      'kkkkkkkkkkhhhhlhlhlhlhlhllhlhlhlhlhlhllhlhlAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii' +
      'iiiiiiiiiiiiiiiqiqiqiqiqqiqiqiqiqiqiqqiqiqiqiqAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAA' },
  routes: { act: 7, freezeAt: 476, frames:
      'GGGGGGGGGGGGGGGGGGGGGGGGGGGEEEEEEEEEEEEEEEEEEGGGGGCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' }
};
var SHOT_FRAME_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_' +
  '!#$%&()*+,.:;<=>?@[]^`{|}~' + '§¶©®°±×÷øå';

// One fixed step, mirroring main.js update() minus sound and status
// text, so a replayed frame is a state real play reaches.
SP.stepReplay = function (G, input) {
  var dt = 1 / 60;
  G.time += dt;
  G.actTime += dt;
  if (G.toastFor > 0) G.toastFor -= dt;
  var events = [];
  SP.updateMovingStageLamps(G.lamps, G.time, dt);
  if (input.puppet) SP.plantPuppet(G);
  if (G.puppetMsgFor > 0 && G.toastFor <= 0) G.puppetMsgFor -= dt;
  SP.updateThiefMovement(G.thief, input, dt, G.level, events);
  SP.refreshDerived(G);
  var noise = SP.thiefNoiseRadius(G.thief);
  if (noise > 0) {
    G.guards.forEach(function (guard) {
      if (SP.dist(guard.x, guard.y, G.thief.x, G.thief.y) < noise &&
          guard.state === 'patrol') {
        SP.noiseRaisesSuspicionNotAlarm(guard, G.thief.x, G.thief.y, G.level);
      }
    });
  }
  // Spawn grace mirrors main.js: idle at spawn up to 5s registers
  // no exposure; first movement input ends it.
  if (input.left || input.right || input.up || input.down) G.spawnGraceFor = 0;
  else if (G.spawnGraceFor > 0) G.spawnGraceFor = Math.max(0, G.spawnGraceFor - dt);
  G.guards.forEach(function (guard) {
    var exposure = G.spawnGraceFor > 0 && SP.dist(G.thief.x, G.thief.y, G.level.start.x, G.level.start.y) < 2
      ? { kind: 'none', x: G.thief.x, y: G.thief.y, distance: 0, visibility: 0 }
      : SP.hasLineOfSightToThiefOrShadow(guard, G.thief, G.shadow, G.level);
    var realKind = exposure.kind;
    if (realKind === 'none') {
      exposure = SP.decoyExposure(guard, G.puppets,
        G.puppets.map(function (p) { return p.shadow; }), G.level);
      if (exposure.kind === 'decoy' && exposure.puppet &&
          !exposure.puppet.fooledGuards[guard.index]) {
        exposure.puppet.fooledGuards[guard.index] = true;
        G.stats.fooled++;
      }
    }
    var flagKey = guard.index + ':' + exposure.kind;
    if (exposure.kind === 'shadow' && !G.seenFlags[flagKey]) {
      G.stats.shadowSeen++; G.seenFlags[flagKey] = true;
    }
    if ((exposure.kind === 'body-lit' || exposure.kind === 'body-dark') && !G.seenFlags[flagKey]) {
      G.stats.bodySeen++; G.seenFlags[flagKey] = true;
    }
    if (realKind === 'none') {
      delete G.seenFlags[guard.index + ':shadow'];
      delete G.seenFlags[guard.index + ':body-lit'];
      delete G.seenFlags[guard.index + ':body-dark'];
    }
    SP.updateGuardPatrols(guard, G.thief, exposure, dt, G.level, events);
  });
  SP.updateGuardFootsteps(G, dt, events);
  SP.updateNearMissAlarm(G, dt, events);
  SP.updatePuppets(G, dt, events);
  SP.updatePebbles(G.pebbles, dt, G.guards, G.level, events);
  SP.refreshDerived(G);
  G.level.masks.forEach(function (mask, i) {
    if (!G.masksTaken[i] && SP.dist(G.thief.x, G.thief.y, mask.x, mask.y) < 34) {
      G.masksTaken[i] = true;
    }
  });
};

// Automatic frame selection: the full recording is replayed through
// SP.stepReplay, composition is scored every second frame, and the
// best frame that passes every hard rule below is frozen. Only the
// choice of frame, camera and callout placement is automatic — the
// state itself is always a real replay state. freezeAt in each
// recording pins the selected frame so the result is deterministic;
// SP.selectShotFrame re-derives it and the validator checks they agree.
function shotRectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function shotBodyRect(kind, e) {
  if (kind === 'thief') return { x: e.x - 30, y: e.y - 56, w: 60, h: 92 };
  if (kind === 'puppet') return { x: e.x - 26, y: e.y - 54, w: 52, h: 96 };
  return { x: e.x - 30, y: e.y - 84, w: 60, h: 134 };
}
function shotGlyphRect(g) { return { x: g.x - 34, y: g.y - 128, w: 94, h: 68 }; }
function shotExitRect(level) {
  return { x: level.exit.x - 67, y: level.exit.y - 52, w: 134, h: 166 };
}
function shotConeEdge(guard, x, y) {
  var d = SP.dist(guard.x, guard.y, x, y);
  var diff = Math.abs(SP.angleDiff(Math.atan2(y - guard.y, x - guard.x), guard.facing));
  return { distance: d, edge: Math.min((guard.coneHalf - diff) * d, guard.coneRange - d) };
}
function shotPointSegDist(px, py, a, b) {
  var dx = b.x - a.x, dy = b.y - a.y;
  var t = dx || dy ? SP.clamp(((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy), 0, 1) : 0;
  return SP.dist(px, py, a.x + dx * t, a.y + dy * t);
}
// Leader segment (screen px) must not pass through a body interior.
// The final approach to its own target point is exempt: a leader that
// ends on a body edge necessarily touches that body's rect.
function shotLeaderCrossesBody(ax, ay, bx, by, rect) {
  var inset = { x: rect.x + 4, y: rect.y + 4, w: rect.w - 8, h: rect.h - 8 };
  if (!SP.segmentCrossesRect(ax, ay, bx, by, inset)) return false;
  // Exempt only a short final approach ending inside/near the rect.
  var mx = ax + (bx - ax) * 0.82, my = ay + (by - ay) * 0.82;
  return SP.segmentCrossesRect(ax, ay, mx, my, inset);
}

function shotSegSegIntersect(a, b, c, d) {
  function orient(p, q, r) {
    return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  }
  var o1 = orient(a, b, c), o2 = orient(a, b, d);
  var o3 = orient(c, d, a), o4 = orient(c, d, b);
  return ((o1 > 0) !== (o2 > 0)) && ((o3 > 0) !== (o4 > 0));
}
function shotSegRectIntersect(a, b, r) {
  if (a.x >= r.x && a.x <= r.x + r.w && a.y >= r.y && a.y <= r.y + r.h) return true;
  if (b.x >= r.x && b.x <= r.x + r.w && b.y >= r.y && b.y <= r.y + r.h) return true;
  var corners = [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }];
  return corners.some(function (c, i) {
    return shotSegSegIntersect(a, b, c, corners[(i + 1) % 4]);
  });
}
function shotRouteDist(route, x, y) {
  var best = 1e9;
  for (var i = 0; i < route.points.length - 1; i++)
    best = Math.min(best, shotPointSegDist(x, y, route.points[i], route.points[i + 1]));
  return best;
}

SP.SHOT_PRESENTATION = {
  cover: {
    banner: 'YOUR SHADOW IS A SECOND BODY',
    caption: '? = SHADOW SEEN  ·  BODY IN DARKNESS',
    cameras: [{ scale: 1, cx: 0, cy: 108 }]
  },
  puppet: {
    banner: 'A SHADOW WITH NOBODY IN IT',
    caption: 'Q PLANTS A PUPPET  ·  ONE GUARD FOOLED',
    cameras: [{ scale: 1, cx: 0, cy: 108 }]
  },
  alert: {
    banner: 'BODY IN THE LIGHT = !',
    caption: '! = BODY SEEN  ·  BREAK LINE OF SIGHT',
    cameras: [{ scale: 1, cx: 0, cy: 108 }]
  },
  routes: {
    banner: 'THREE ROUTES — ONE EXIT',
    caption: 'TIMING WAITS  ·  SHADOW DUMPS  ·  RISK CUTS THROUGH',
    cameras: [{ scale: 1, cx: 0, cy: 108 }]
  }
};

function shotCalloutSpecs(G, name) {
  if (name === 'cover') {
    var lamp = G.lamps[0];
    return [
      { text: 'MOVING LAMP', size: 28, fg: '#ffd98a', tx: lamp.x, ty: lamp.y - 20,
        prefer: [[-190, -70], [-260, 30], [60, -110], [-120, 110]] },
      { text: 'SHADOW IN CONE = ?', size: 24, fg: '#ffffff',
        tx: G.shadow.tip.x, ty: G.shadow.tip.y,
        prefer: [[-470, 80], [-430, 60], [-330, 150], [-180, 190]] }
    ];
  }
  if (name === 'puppet' && G.puppets.length) {
    var p = G.puppets[0];
    return [
      { text: 'PUPPET (Q)', size: 28, fg: '#ffb35c', tx: p.x, ty: p.y - 52,
        prefer: [[0, -120], [-220, -90], [220, -90], [0, 130]] },
      { text: 'DECOY = ?', size: 28, fg: '#ffb35c',
        tx: p.shadow.tip.x, ty: p.shadow.tip.y,
        prefer: [[-60, 150], [180, 120], [-260, 90], [60, -140]] }
    ];
  }
  if (name === 'alert') {
    return [{ text: 'LIT BODY = !', size: 28, fg: '#ff5964',
      tx: G.thief.x + 30, ty: G.thief.y - 40,
      prefer: [[180, -220], [230, -170], [230, -70], [-300, 130], [-380, 20], [240, 150]] }];
  }
  return [];
}

// Place callout plates on a screen grid around each target: a plate
// may not cover a body, glyph, YOU plate, EXIT, mask or another plate,
// and its leader may not cross a body. Returns null if unplaceable.
function shotPlaceCallouts(G, name, obstacles, bodies, leaderObstacles) {
  var specs = shotCalloutSpecs(G, name), placed = [], rects = obstacles.slice();
  for (var s = 0; s < specs.length; s++) {
    var spec = specs[s], target = SP.worldToScreen(G, spec.tx, spec.ty);
    var best = null;
    var offsets = spec.prefer.slice();
    for (var gx = -480; gx <= 480; gx += 80)
      for (var gy = -220; gy <= 220; gy += 55) offsets.push([gx, gy]);
    for (var o = 0; o < offsets.length; o++) {
      var bx = target.x + offsets[o][0], by = target.y + offsets[o][1];
      var rect = SP.plateRect(spec.text, spec.size, bx, by, 'center');
      if (rect.x < 8 || rect.x + rect.w > 1272 || rect.y < 115 || rect.y + rect.h > 625) continue;
      if (rects.some(function (r) { return shotRectsOverlap(rect, r); })) continue;
      // Plate must not sit on its own target, and the leader may not
      // cross a body, glyph bubble, YOU plate, EXIT or mask.
      if (target.x > rect.x - 24 && target.x < rect.x + rect.w + 24 &&
          target.y > rect.y - 24 && target.y < rect.y + rect.h + 24) continue;
      if (bodies.concat(leaderObstacles || []).some(function (b) {
        return shotLeaderCrossesBody(bx, by, target.x, target.y, b);
      })) continue;
      var cost = Math.abs(offsets[o][0]) + Math.abs(offsets[o][1]) + o * 2;
      if (!best || cost < best.cost) best = { bx: bx, by: by, rect: rect, cost: cost };
    }
    if (!best) return null;
    placed.push({ bx: Math.round(best.bx), by: Math.round(best.by),
      tx: spec.tx, ty: spec.ty, text: spec.text, size: spec.size, fg: spec.fg });
    rects.push(best.rect);
  }
  return placed;
}

function shotDistToSolid(G, x, y) {
  var best = 1e9;
  SP.sightBlockers(G.level).forEach(function (r) {
    var dx = Math.max(r.x - x, 0, x - (r.x + r.w));
    var dy = Math.max(r.y - y, 0, y - (r.y + r.h));
    best = Math.min(best, Math.sqrt(dx * dx + dy * dy));
  });
  return best;
}
function shotPolygonArea(pts) {
  var a = 0;
  for (var i = 0; i < pts.length; i++) {
    var p = pts[i], q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a / 2);
}

// Composition audit for one replayed frame under one camera. Hard
// failures are named; score is soft (higher is better) and only ranks
// frames that already pass every hard rule.
SP.shotComposition = function (G, name, camera) {
  var failures = [], score = 0;
  G.shotCamera = camera;
  G.shotName = name;
  var thief = G.thief;
  var dists = G.guards.map(function (g) { return SP.dist(g.x, g.y, thief.x, thief.y); });
  var nearest = Math.min.apply(null, dists);
  var bodiesW = [{ kind: 'thief', e: thief }];
  G.guards.forEach(function (g) { bodiesW.push({ kind: 'guard', e: g }); });
  (G.puppets || []).forEach(function (p) { bodiesW.push({ kind: 'puppet', e: p }); });
  var bodies = bodiesW.map(function (b) {
    return SP.screenRect(G, shotBodyRect(b.kind, b.e));
  });
  var glyphs = G.guards.filter(function (g) { return g.glyph; }).map(function (g) {
    return SP.screenRect(G, shotGlyphRect(g));
  });
  var youAt = SP.youPlateCenter(G);
  var youRect = SP.screenRect(G, SP.plateRect('YOU', 28, youAt.x, youAt.y, 'center'));
  var exitRect = SP.screenRect(G, shotExitRect(G.level));
  var maskRects = G.level.masks.filter(function (m, i) { return !G.masksTaken[i]; })
    .map(function (m) {
      return SP.screenRect(G, { x: m.x - 30, y: m.y - 30, w: 60, h: 60 });
    });

  // Hard: distances.
  if (name === 'alert') {
    var chaser = G.guards[1], cd = dists[1];
    if (cd < 70 || cd > 130) failures.push('alert chaser distance ' + Math.round(cd));
    if (shotRectsOverlap(shotBodyRect('thief', thief), shotBodyRect('guard', chaser)))
      failures.push('alert bodies overlap');
    G.guards.forEach(function (g, i) {
      if (i !== 1 && dists[i] < 130) failures.push('alert bystander guard ' + Math.round(dists[i]));
    });
  } else if (nearest < 130) {
    failures.push('thief-guard distance ' + Math.round(nearest));
  }
  // Hard: glyph bubbles fully inside the stage, clear of the banner.
  glyphs.forEach(function (r) {
    if (r.x < 0 || r.x + r.w > 1280 || r.y < 115 || r.y + r.h > 625)
      failures.push('glyph outside y115-625/x0-1280');
    score += Math.min(60, r.y - 115) * 0.4;
  });
  // Hard: YOU plate covers no glyph, guard or EXIT.
  glyphs.concat(bodies.slice(1), [exitRect]).forEach(function (r) {
    if (shotRectsOverlap(youRect, r)) failures.push('YOU plate covers glyph/guard/exit');
  });
  // Hard: NEAR MISS badge plates whole inside the stage, clear of
  // the thief body and YOU plate.
  G.guards.filter(function (g) { return g.nearMissBadgeFor > 0; })
    .forEach(function (g) {
      var at = SP.nearMissBadgeCenter(G, g);
      var rect = SP.screenRect(G, SP.plateRect('NEAR MISS', 24, at.x, at.y, 'center'));
      if (rect.x < 42 || rect.x + rect.w > 1238 || rect.y < 115 || rect.y + rect.h > 625)
        failures.push('NEAR MISS badge clipped');
      if (shotRectsOverlap(rect, bodies[0]) || shotRectsOverlap(rect, youRect))
        failures.push('NEAR MISS badge covers thief/YOU');
      var tipS = SP.worldToScreen(G, G.shadow.tip.x, G.shadow.tip.y);
      if (tipS.x >= rect.x - 12 && tipS.x <= rect.x + rect.w + 12 &&
          tipS.y >= rect.y - 12 && tipS.y <= rect.y + rect.h + 12)
        failures.push('NEAR MISS badge covers shadow tip');
    });
  // Hard: YOU plate never sits on the cast shadow polygon.
  if (G.shadow && G.shadow.points.some(function (pt, i, pts) {
    var q = pts[(i + 1) % pts.length];
    return shotSegRectIntersect(SP.worldToScreen(G, pt.x, pt.y),
      SP.worldToScreen(G, q.x, q.y), youRect);
  })) failures.push('YOU plate covers shadow');
  // Hard: required elements in frame.
  function inStage(pt) { return pt.x >= 0 && pt.x <= 1280 && pt.y >= 108 && pt.y <= 632; }
  var thiefS = SP.worldToScreen(G, thief.x, thief.y);
  var exitS = SP.worldToScreen(G, G.level.exit.x, G.level.exit.y);
  var tipS = SP.worldToScreen(G, G.shadow.tip.x, G.shadow.tip.y);
  if (!inStage(thiefS)) failures.push('thief out of frame');
  if (!inStage(exitS)) failures.push('exit out of frame');
  if (name !== 'puppet' && !inStage(tipS)) failures.push('shadow tip out of frame');
  // Bodies whole inside the stage: no feet clipped by the HUD.
  bodies.forEach(function (b) {
    if (b.x < 0 || b.y < 108 || b.x + b.w > 1280 || b.y + b.h > 632)
      failures.push('body clipped by stage/HUD');
  });
  // Room names painted on the floor must not be cropped by the
  // frame edge into half-words.
  (G.level.rooms || []).forEach(function (room) {
    var rs = SP.worldToScreen(G, room.x + 10, room.y + 28);
    if (rs.x < 8 || rs.y < 122) failures.push('room label clipped');
  });
  (G.level.rooms || []).forEach(function (room) {
    var labelRect = { x: room.x + 8, y: room.y + 6, w: room.name.length * 13, h: 26 };
    G.lamps.forEach(function (l) {
      if (l.x > labelRect.x - 22 && l.x < labelRect.x + labelRect.w + 22 &&
          l.y > labelRect.y - 22 && l.y < labelRect.y + labelRect.h + 22)
        failures.push('room label covered by lamp');
    });
  });
  if (camera.scale !== 1) failures.push('shot camera not 1x');
  score += Math.min(nearest, 200) * 0.55 +
    Math.min(G.shadow.length, 300) * 0.35;

  var callouts = null;
  if (name === 'cover') {
    var g0 = G.guards[0], edge = shotConeEdge(g0, G.shadow.tip.x, G.shadow.tip.y);
    var exp = SP.hasLineOfSightToThiefOrShadow(g0, thief, G.shadow, G.level);
    if (exp.kind !== 'shadow' || thief.lit) failures.push('cover exposure ' + exp.kind);
    if (g0.glyph !== '?' || g0.cause !== 'shadow') failures.push('cover glyph/cause');
    if (edge.edge < 25) failures.push('cover tip cone edge ' + Math.round(edge.edge));
    if (SP.dist(G.shadow.tip.x, G.shadow.tip.y, g0.x, g0.y - 34) < 60)
      failures.push('cover tip near guard head');
    if (G.shadow.length < 220) failures.push('cover shadow under 220px ' + Math.round(G.shadow.length));
    if (g0.meter <= 0.02) failures.push('cover tip not red (meter too low)');
    var conePts = SP.castGuardVisionConeClippedByWalls(g0, G.level);
    // The whole vision cone must read in one glance: no edge may be
    // cropped by the banner, the HUD strip or the frame sides, and
    // the thief must be tucked against cover, not standing in open
    // floor beside it.
    // Cone renders clipped to the stage floor (never into the wall
    // band or HUD); the composition must still show a large, readable
    // share of it, not a fragment. Score rewards more cone in stage.
    var coneSamples = 0, coneVisible = 0;
    conePts.slice(1).forEach(function (pt) {
      for (var t = 0.1; t <= 1.001; t += 0.1) {
        coneSamples++;
        var sx = g0.x + (pt.x - g0.x) * t, sy = g0.y + (pt.y - g0.y) * t;
        if (sx >= SP.BOUNDS.x && sx <= SP.BOUNDS.x + SP.BOUNDS.w &&
            sy >= SP.BOUNDS.y && sy <= SP.BOUNDS.y + SP.BOUNDS.h) coneVisible++;
      }
    });
    var coneFrac = coneSamples ? coneVisible / coneSamples : 0;
    if (coneFrac < 0.3) failures.push('cover cone mostly off-stage');
    // Hard: the whole cone polygon inside the stage floor — a cone
    // cropped by the stage edge reads as a fragment, not a threat.
    if (conePts.some(function (pt) {
      return pt.x < SP.BOUNDS.x || pt.x > SP.BOUNDS.x + SP.BOUNDS.w ||
        pt.y < SP.BOUNDS.y || pt.y > SP.BOUNDS.y + SP.BOUNDS.h;
    })) failures.push('cover cone cut by stage edge');
    score += coneFrac * 90;
    if (shotDistToSolid(G, thief.x, thief.y) > 55)
      failures.push('cover thief not against cover');
    // Footsteps proven on the cover: a live ripple at the patrolling
    // guard's feet, young enough to still read at thumbnail size.
    var coverRipples = (G.footstepRipples || []).filter(function (r) {
      return r.guardIndex === 0 && r.age / r.life < 0.85 &&
        SP.dist(r.x, r.y, g0.x, g0.y + 30) <= 72;
    });
    if (!coverRipples.length) failures.push('cover no footstep ripple at guard feet');
    // Cover is the pure hook: no stale NEAR MISS badge competing with
    // SHADOW IN CONE = ? on the cone.
    if (G.guards.some(function (g) { return g.nearMissBadgeFor > 0; }))
      failures.push('cover NEAR MISS badge present');
    score += coverRipples.length * 18;
    score += edge.edge * 1.2 - Math.abs(g0.meter - 0.4) * 160;
  } else if (name === 'puppet') {
    var p = G.puppets[0];
    if (!p) failures.push('puppet missing');
    else {
      var fooled = G.guards.filter(function (g, i) { return p.fooledGuards[i]; });
      if (p.shadow.dark || p.shadow.length < 90) failures.push('decoy shadow stub');
      if (!inStage(SP.worldToScreen(G, p.shadow.tip.x, p.shadow.tip.y)))
        failures.push('decoy tip out of frame');
      if (p.shadow.points.some(function (pt) {
        var s = SP.worldToScreen(G, pt.x, pt.y);
        return s.x < 0 || s.x > 1280 || s.y < 108 || s.y > 632;
      })) failures.push('decoy shadow clipped by stage/HUD');
      if (SP.dist(p.x, p.y, thief.x, thief.y) < 250) failures.push('thief-puppet under 250px');
      // Decoy ribbon must not touch the thief or the thief's shadow:
      // the player reads as absent from the bait, not standing in it.
      var decoyPts = SP.shadowSamplePoints(p, p.shadow);
      var thiefPts = SP.shadowSamplePoints(thief, G.shadow);
      if (decoyPts.some(function (dp) {
        return SP.dist(dp.x, dp.y, thief.x, thief.y) < 70 ||
          thiefPts.some(function (tp) { return SP.dist(dp.x, dp.y, tp.x, tp.y) < 55; });
      })) failures.push('decoy shadow touches thief/shadow');
      if (fooled.length !== 1 || G.stats.fooled !== 1) failures.push('fooled count not exactly one');
      fooled.forEach(function (g) {
        if (SP.dist(g.x, g.y, p.x, p.y) < 130) failures.push('fooled guard-puppet distance');
      });
      if (!fooled.some(function (g) { return g.glyph === '?' && g.cause === 'decoy'; }))
        failures.push('fooled guard has no ?/decoy');
      var real = G.guards.map(function (g) {
        return SP.hasLineOfSightToThiefOrShadow(g, thief, G.shadow, G.level).kind;
      });
      if (real.some(function (k) { return k !== 'none'; }))
        failures.push('puppet real exposure ' + real.join(','));
      var overlapCones = G.guards.filter(function (g) {
        return SP.shadowSamplePoints(p, p.shadow).some(function (pt) {
          return SP.pointInVisionCone(g, pt.x, pt.y, G.level);
        });
      });
      if (overlapCones.length !== 1)
        failures.push('decoy cone overlaps ' + overlapCones.length);
      overlapCones.forEach(function (g) {
        G.level.masks.forEach(function (m, i) {
          if (!G.masksTaken[i] && SP.pointInVisionCone(g, m.x, m.y, G.level))
            failures.push('decoy cone covers mask');
        });
      });
      score += Math.min(p.shadow.length, 300) * 0.5 -
        Math.abs((fooled[0] ? fooled[0].meter : 0) - 0.45) * 120;
    }
  } else if (name === 'alert') {
    var ga = G.guards[1];
    if (ga.glyph !== '!' || ga.state !== 'alert' || ga.meter <= 0.8 || !thief.lit)
      failures.push('alert state/meter/lit');
    if (SP.hasLineOfSightToThiefOrShadow(ga, thief, G.shadow, G.level).kind !== 'body-lit')
      failures.push('alert lit body not in cone');
    // The chaser's sight line itself must be unobstructed, so the
    // cone visibly covers the lit body in the frozen frame.
    if (SP.sightBlockers(G.level).some(function (r) {
      return shotLeaderCrossesBody(ga.x, ga.y, thief.x, thief.y, r);
    })) failures.push('alert sight line blocked by cover');
    // Chase in the open, not pinned against the east wall where the
    // cone collapses to a sliver.
    if (thief.x >= 820) failures.push('alert thief pinned at wall');
    // Hard: no guard body standing on/through a crate or wall, and
    // no patrol dotted line or lamp rail striking through a room name.
    var solids = G.level.walls.concat(G.level.crates);
    G.guards.forEach(function (g) {
      var body = { x: g.x - 22, y: g.y - 50, w: 44, h: 80 };
      if (solids.some(function (r) { return shotRectsOverlap(body, r); }))
        failures.push('alert guard body on solid');
    });
    (G.level.rooms || []).forEach(function (room) {
      var label = { x: room.x + 10, y: room.y + 8, w: room.name.length * 13, h: 24 };
      G.guards.forEach(function (g) {
        if (!g.path) return;
        for (var pi = 0; pi < g.path.length - 1; pi++)
          if (shotSegRectIntersect(g.path[pi], g.path[pi + 1], label))
            failures.push('alert patrol line crosses room label');
      });
    });
    // Criterion 3 on the contact sheet: a secondary guard shows the
    // near-miss alarm (badge, or CAUTION plate with no glyph covering
    // it) while the chaser is at !, and the crimson danger vignette
    // is active (detection >= 0.65).
    if (ga.nearMissBadgeFor > 0)
      failures.push('alert chaser NEAR MISS badge present');
    var secondary = G.guards.filter(function (g, i) {
      return i !== 1 && g.nearMissBadgeFor > 0;
    });
    if (!secondary.length)
      failures.push('alert no secondary NEAR MISS guard');
    if (SP.dangerVignetteAlpha(G) <= 0)
      failures.push('alert danger vignette inactive');
    score += secondary.length * 45 +
      secondary.reduce(function (sum, g) {
        return sum + (g.nearMissBadgeFor > 0 ? 30 : 0);
      }, 0);
    score += ga.meter * 80 - Math.abs(dists[1] - 105) * 0.8 +
      Math.min(shotPolygonArea(SP.castGuardVisionConeClippedByWalls(ga, G.level)), 60000) / 900;
  } else if (name === 'routes') {
    if (G.guards.some(function (g) { return g.glyph; })) failures.push('routes glyph present');
    // Every mask and lamp whole inside the stage: none clipped by
    // the HUD strip or the frame edge.
    G.level.masks.forEach(function (m, i) {
      if (G.masksTaken[i]) return;
      var ms = SP.worldToScreen(G, m.x, m.y);
      if (ms.x < 36 || ms.x > 1244 || ms.y < 144 || ms.y > 596)
        failures.push('routes mask clipped');
    });
    G.lamps.forEach(function (l) {
      var ls = SP.worldToScreen(G, l.x, l.y);
      if (ls.x < 36 || ls.x > 1244 || ls.y < 150 || ls.y > 600)
        failures.push('routes lamp clipped');
    });
    if (G.shadow.length < 90) failures.push('routes shadow short');
    var timing = G.level.routes[0].points, nearLine = 1e9;
    for (var i = 0; i < timing.length - 1; i++)
      nearLine = Math.min(nearLine, shotPointSegDist(thief.x, thief.y, timing[i], timing[i + 1]));
    if (nearLine > 22) failures.push('routes thief off TIMING line ' + Math.round(nearLine));
    // On TIMING itself, not standing on the SHADOW or RISK line.
    G.level.routes.slice(1).forEach(function (route) {
      if (shotRouteDist(route, thief.x, thief.y) < 35)
        failures.push('routes thief on ' + route.name + ' line');
    });
    // Past the shared bottom leg (spawn x300-360), on a TIMING-only
    // segment: the east diagonal is inside the sweeper cone + wall
    // shadow, so the clean honest frame is the west TIMING leg.
    if (thief.x < 430) failures.push('routes thief on shared bottom leg');
    var labels = SP.routeLabelLayout(G);
    var timingLabel = labels.filter(function (l) { return l.text === 'TIMING'; })[0];
    if (timingLabel && shotRectsOverlap(bodies[0], timingLabel.rect))
      failures.push('routes thief overlaps TIMING plate');
    labels.forEach(function (l) {
      if (l.rect.x < 8 || l.rect.x + l.rect.w > 1272 || l.rect.y < 115 || l.rect.y + l.rect.h > 625)
        failures.push('routes label outside stage');
      glyphs.concat(bodies, [youRect, exitRect]).forEach(function (r) {
        if (shotRectsOverlap(l.rect, r)) failures.push('routes label covers body/glyph/YOU/exit');
      });
      if (bodies.some(function (b) {
        return shotLeaderCrossesBody(l.bx, l.by, l.tx, l.ty, b);
      })) failures.push('routes leader crosses body');
      // Label plates sit clear of the cast shadow ribbon too.
      if (G.shadow && G.shadow.points)
        for (var si = 0; si < G.shadow.points.length; si++)
          if (shotSegRectIntersect(
              SP.worldToScreen(G, G.shadow.points[si].x, G.shadow.points[si].y),
              SP.worldToScreen(G,
                G.shadow.points[(si + 1) % G.shadow.points.length].x,
                G.shadow.points[(si + 1) % G.shadow.points.length].y), l.rect))
            failures.push('routes label covers shadow');
      // Label plates sit clear of every route line, not just bodies.
      G.level.routes.forEach(function (route) {
        for (var ri = 0; ri < route.points.length - 1; ri++)
          if (shotSegRectIntersect(route.points[ri], route.points[ri + 1], l.rect))
            failures.push('routes label covers route line');
      });
    });
    // Leaders never cross each other.
    for (var li = 0; li < labels.length; li++)
      for (var lj = li + 1; lj < labels.length; lj++)
        if (shotSegSegIntersect(
            { x: labels[li].bx, y: labels[li].by }, { x: labels[li].tx, y: labels[li].ty },
            { x: labels[lj].bx, y: labels[lj].by }, { x: labels[lj].tx, y: labels[lj].ty }))
          failures.push('routes leaders cross');
    // Act VIII proof in-frame: emerald warden + fuse switch, plates
    // clear of route lines and labels.
    if (G.actIndex !== 7) failures.push('routes not Act VIII');
    if (!G.guards.some(function (g) { return g.kind === 'warden'; }))
      failures.push('routes no warden');
    (G.fuses || []).forEach(function (fuse) {
      var plate = SP.plateRect(fuse.on ? 'FUSE ON' : 'FUSE OFF', 20, fuse.x, fuse.y - 52, 'center');
      if (plate.x < 8 || plate.x + plate.w > 1272 || plate.y < 115 || plate.y + plate.h > 625)
        failures.push('routes FUSE plate outside stage');
      G.level.routes.forEach(function (route) {
        for (var ri = 0; ri < route.points.length - 1; ri++)
          if (shotSegRectIntersect(route.points[ri], route.points[ri + 1], plate))
            failures.push('routes FUSE plate covers route line');
      });
      labels.forEach(function (l) {
        if (shotRectsOverlap(plate, l.rect))
          failures.push('routes FUSE plate covers label');
      });
      if (bodies.some(function (b) { return shotRectsOverlap(plate, b); }))
        failures.push('routes FUSE plate covers body');
    });
    if (!(G.fuses || []).length) failures.push('routes no fuse switch');
    // The SWEEPER/WARDEN name plates sit clear of every route line + label.
    G.guards.filter(function (g) {
      return g.kind === 'sweeper' || g.kind === 'warden';
    }).forEach(function (g) {
      var plate = SP.plateRect(g.kind.toUpperCase(), 20, g.x, g.y - 58, 'center');
      G.level.routes.forEach(function (route) {
        for (var ri = 0; ri < route.points.length - 1; ri++)
          if (shotSegRectIntersect(route.points[ri], route.points[ri + 1], plate))
            failures.push('routes ' + g.kind.toUpperCase() + ' plate covers route line');
      });
      labels.forEach(function (l) {
        if (shotRectsOverlap(plate, l.rect) ||
            shotSegRectIntersect({ x: l.bx, y: l.by }, { x: l.tx, y: l.ty }, plate))
          failures.push('routes ' + g.kind.toUpperCase() + ' plate covers label/leader');
      });
    });
    score -= nearLine * 0.8;
  }

  if (!failures.length) {
    var obstacles = glyphs.concat(bodies, [youRect, exitRect], maskRects);
    // Callout plates stay off the vision cone itself: sample the cone
    // on a grid and treat each hot sample as a small obstacle.
    if (name === 'cover' || name === 'alert') {
      G.guards.filter(function (g) { return g.glyph; }).forEach(function (g) {
        for (var gx = 60; gx <= 1220; gx += 40)
          for (var gy = 170; gy <= 610; gy += 40)
            if (SP.pointInVisionCone(g, gx, gy, G.level))
              obstacles.push({ x: gx - 14, y: gy - 14, w: 28, h: 28 });
      });
    }
    callouts = shotPlaceCallouts(G, name, obstacles, bodies,
      glyphs.concat([youRect, exitRect], maskRects));
    if (name !== 'routes' && !callouts) failures.push('callout unplaceable');
  }
  return {
    ok: failures.length === 0, failures: failures, score: score,
    camera: camera, callouts: callouts || [],
    metrics: {
      nearestGuard: Math.round(nearest),
      distances: dists.map(function (d) { return Math.round(d); }),
      glyphRects: glyphs.map(function (r) {
        return { x: Math.round(r.x), y: Math.round(r.y),
          w: Math.round(r.w), h: Math.round(r.h) };
      }),
      youRect: { x: Math.round(youRect.x), y: Math.round(youRect.y),
        w: Math.round(youRect.w), h: Math.round(youRect.h) },
      shadowLength: Math.round(G.shadow.length),
      decoyLength: G.puppets.length ? Math.round(G.puppets[0].shadow.length) : 0,
      fooled: G.stats.fooled,
      ripples: (G.footstepRipples || []).length,
      nearMiss: G.stats.nearMiss || 0,
      secondaryAlarm: G.guards.map(function (g, i) {
        return i !== 1 && (g.nearMissBadgeFor > 0 ||
          (g.cautionFor > 0 && !g.glyph)) ? g.index : -1;
      }).filter(function (i) { return i >= 0; })    }
  };
};

function shotInput(ch) {
  var v = SHOT_FRAME_ALPHABET.indexOf(ch);
  return { left: !!(v & 1), right: !!(v & 2), up: !!(v & 4), down: !!(v & 8),
    crouch: !!(v & 16), sprint: !!(v & 32), puppet: !!(v & 64) };
}

// Replay the whole recording, scoring every second frame under every
// candidate camera; return the best hard-passing frame. Leaves G at
// the end of the recording — callers replay again to freezeAt.
SP.selectShotFrame = function (G, name) {
  var rec = SP.SHOT_RECORDINGS[name], pres = SP.SHOT_PRESENTATION[name];
  SP.startAct(G, rec.act);
  G.time = 0;
  var best = null;
  for (var i = 0; i < rec.frames.length; i++) {
    SP.stepReplay(G, shotInput(rec.frames[i]));
    if ((i + 1) % 2 !== 0 && i !== rec.frames.length - 1) continue;
    for (var c = 0; c < pres.cameras.length; c++) {
      var comp = SP.shotComposition(G, name, pres.cameras[c]);
      if (comp.ok && (!best || comp.score > best.score))
        best = { frame: i + 1, score: comp.score, camera: comp.camera,
          callouts: comp.callouts, metrics: comp.metrics };
    }
  }
  return best;
};

SP.replayShot = function (G, name, upto) {
  var rec = SP.SHOT_RECORDINGS[name];
  var n = upto || rec.freezeAt || rec.frames.length;
  SP.startAct(G, rec.act);
  G.time = 0;
  for (var i = 0; i < n; i++) SP.stepReplay(G, shotInput(rec.frames[i]));
  G.frozen = true;
  G.mode = 'play';
  G.toastFor = 0;
};

SP.applyShotState = function (G, name) {
  G.frozen = true;
  G.mode = 'play';
  G.toastFor = 0;
  G.shotCallouts = null;
  G.shotBanner = null;
  G.shotCaption = null;
  G.shotCamera = null;
  G.showRoutes = false;
  if (name.indexOf('spawn') === 0) {
    SP.startAct(G, Math.min(SP.LEVELS.length - 1, Math.max(0, parseInt(name.slice(5), 10) || 0)));
    G.toastFor = 0;
  } else {
    var key = name === 'relight' ? 'puppet' : name;
    var sel = SP.selectShotFrame(G, key);
    if (!sel) throw new Error('no composition-passing frame in shot recording: ' + key);
    SP.SHOT_RECORDINGS[key].freezeAt = sel.frame;
    SP.replayShot(G, key, sel.frame);
    var pres = SP.SHOT_PRESENTATION[key];
    G.shotCamera = sel.camera;
    G.shotBanner = pres.banner;
    G.shotCaption = key === 'puppet'
      ? 'Q PLANTS A PUPPET  ·  ' + (G.stats.fooled === 1 ? 'ONE GUARD FOOLED'
        : G.stats.fooled + ' GUARDS FOOLED')
      : pres.caption;
    G.shotCallouts = sel.callouts;
    G.shotSelection = sel;
    if (key === 'routes') G.showRoutes = true;
  }
  G.shotName = name;
  G.toastFor = 0;
  SP.refreshDerived(G);
};
