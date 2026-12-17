// Screenshot states (?shot=cover|puppet|alert|routes), each one a
// frozen frame reached by replaying recorded input through the same
// step the game loop runs — no positions, meters or stats are set by
// hand. After the replay freezes, only presentation is added: banner,
// caption, callout plates and the shot-only camera. Normal play never
// sets any shot field (SP.startAct clears them).
'use strict';
var SP = window.SP || (window.SP = {});

// Recorded input, one character per 1/60s tick, same codec as
// tools/solutions.json (bits left=1 right=2 up=4 down=8 crouch=16
// sprint=32 puppet=64). Each recording is a deliberate line of play:
// cover waits behind the pillar until its shadow is spotted; puppet
// plants in lamplight and retreats while guards take the bait; alert
// sprints a lit body into a lamp-bearer's cone until !; routes
// crouches the TIMING line to mid-stage for the plan overlay.
SP.SHOT_RECORDINGS = {
  cover: { act: 0, frames:
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG' +
      'GGGGGGGGGGGGGGGGGGGGEEEEEEEEEEEEEGGGGGGGGGGGGGGGGGGGGGGGGGGGCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC' +
      'CCCCCCCCCCCCCCCCCGGGGGGGGGGGEEEEEEEEEEEEEEEEEEEEEEEEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAA' },
  puppet: { act: 1, frames:
      'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBFEEEEEEEEEEEEEEEEEEEE' +
      'EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEGCCCCCCCCCCCCCCCCCCC' +
      'CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC!BBBBBBBBBBBBBBBBB' },
  alert: { act: 2, frames:
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEmmmm' +
      'mmmiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiAAAAAAAAA' },
  routes: { act: 1, frames:
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS' +
      'SSSSSSSSSSSSSSSSSSSSSSSSSSWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW' +
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSWWWWWWWWWWWWWWWWWWWWWWWWWW' +
      'WWWWWWWWWWWWWWWWWWWWWWWWWUUUUUUUUUUUUUUUUUUUUUUU' }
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
  G.guards.forEach(function (guard) {
    var exposure = SP.hasLineOfSightToThiefOrShadow(guard, G.thief, G.shadow, G.level);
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
  SP.updatePuppets(G, dt, events);
  SP.updatePebbles(G.pebbles, dt, G.guards, G.level, events);
  SP.refreshDerived(G);
  G.level.masks.forEach(function (mask, i) {
    if (!G.masksTaken[i] && SP.dist(G.thief.x, G.thief.y, mask.x, mask.y) < 34) {
      G.masksTaken[i] = true;
    }
  });
};

SP.replayShot = function (G, name) {
  var rec = SP.SHOT_RECORDINGS[name];
  SP.startAct(G, rec.act);
  G.time = 0;
  for (var i = 0; i < rec.frames.length; i++) {
    var v = SHOT_FRAME_ALPHABET.indexOf(rec.frames[i]);
    SP.stepReplay(G, {
      left: !!(v & 1), right: !!(v & 2), up: !!(v & 4), down: !!(v & 8),
      crouch: !!(v & 16), sprint: !!(v & 32), puppet: !!(v & 64)
    });
  }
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
  if (name.indexOf('spawn') === 0) {
    SP.startAct(G, Math.min(SP.LEVELS.length - 1, Math.max(0, parseInt(name.slice(5), 10) || 0)));
    G.toastFor = 0;
  } else if (name === 'cover') {
    // Replay ends: thief behind the pillar crate, lamp west, shadow
    // in the patrol cone, guard investigating the shadow tip with ?.
    SP.replayShot(G, 'cover');
    G.shotCamera = { scale: 1.3, cx: 255, cy: 155 };
    G.shotBanner = 'YOUR SHADOW IS A SECOND BODY';
    G.shotCaption = '? = SHADOW SEEN  ·  BODY IN DARKNESS';
    G.shotCallouts = [
      { bx: 310, by: 168, tx: 370, ty: 228, text: 'MOVING LAMP', size: 28, fg: '#ffd98a' },
      { bx: 430, by: 590, tx: 864, ty: 411, text: 'SHADOW IN CONE = ?', size: 24, fg: '#ffffff' }
    ];
  } else if (name === 'puppet' || name === 'relight') {
    // Replay ends: puppet planted in the west lamp pool, patrol guard
    // investigating its decoy shadow with ?, thief retreating west,
    // lamp-bearer east also fooled. Real exposure is none.
    SP.replayShot(G, 'puppet');
    G.shotCamera = { scale: 1.15, cx: 180, cy: 140 };
    G.shotBanner = 'A SHADOW WITH NOBODY IN IT';
    G.shotCaption = 'Q PLANTS A PUPPET  ·  METER = GUARD FOOLED';
    G.shotCallouts = [
      { bx: 560, by: 170, tx: 473, ty: 240, text: 'PUPPET (Q)', size: 28, fg: '#ffb35c' },
      { bx: 240, by: 560, tx: 712, ty: 465, text: 'DECOY = ?', size: 28, fg: '#ffb35c' }
    ];
  } else if (name === 'alert') {
    // Replay ends: lit body sprinted into the lamp-bearer's cone,
    // meter past alert, ! up, exit east still in reach.
    SP.replayShot(G, 'alert');
    G.shotCamera = { scale: 1.1, cx: 230, cy: 130 };
    G.shotBanner = 'BODY IN THE LIGHT = !';
    G.shotCaption = '! = BODY SEEN  ·  BREAK LINE OF SIGHT';
    G.shotCallouts = [
      { bx: 300, by: 560, tx: 637, ty: 455, text: 'LIT BODY = !', size: 28, fg: '#ff5964' }
    ];
  } else if (name === 'routes') {
    // Replay ends mid-TIMING-line; the plan overlay is presentation.
    SP.replayShot(G, 'routes');
    G.showRoutes = true;
    G.shotCamera = { scale: 1.12, cx: 215, cy: 138 };
    G.shotBanner = 'THREE ROUTES — ONE EXIT';
    G.shotCaption = 'TIMING WAITS  ·  SHADOW DUMPS  ·  RISK CUTS THROUGH';
  }
  G.shotName = name;
  G.toastFor = 0;
  SP.refreshDerived(G);
};
