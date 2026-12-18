// Screenshot states (?shot=cover|puppet|alert|routes), each one a
// frozen frame reached by replaying recorded input through the same
'use strict';
var SP = window.SP || (window.SP = {});

// Director-scripted recorded input, one character per 1/60s tick,
// same codec as tools/solutions.json (bits left=1 right=2 up=4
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

// freezeAt pins the selected frame; tools/shot-selector.js re-derives
// it offline and the validator checks they agree.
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

// Callout plates chosen by tools/shot-selector.js for the pinned
// freezeAt frames; tools/validate.mjs re-derives them and checks
// they still agree, so the game itself needs no selector code.
SP.SHOT_CALLOUTS = {
  cover: [
    { bx: 317, by: 153, tx: 317.28, ty: 208, text: 'MOVING LAMP', size: 28, fg: '#ffd98a' },
    { bx: 624, by: 585, tx: 804.23, ty: 394.6, text: 'SHADOW IN CONE = ?', size: 24, fg: '#ffffff' }
  ],
  puppet: [
    { bx: 1018, by: 421, tx: 857.54, ty: 420.79, text: 'PUPPET (Q)', size: 28, fg: '#ffb35c' },
    { bx: 1096, by: 590, tx: 1155.76, ty: 440.14, text: 'DECOY = ?', size: 28, fg: '#ffb35c' }
  ],
  alert: [
    { bx: 403, by: 471, tx: 723.09, ty: 470.89, text: 'LIT BODY = !', size: 28, fg: '#ff5964' }
  ],
  routes: []
};

function shotInput(ch) {
  var v = SHOT_FRAME_ALPHABET.indexOf(ch);
  return { left: !!(v & 1), right: !!(v & 2), up: !!(v & 4), down: !!(v & 8),
    crouch: !!(v & 16), sprint: !!(v & 32), puppet: !!(v & 64) };
}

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
    var sel = SP.selectShotFrame ? SP.selectShotFrame(G, key) : null;
    if (SP.selectShotFrame && !sel)
      throw new Error('no composition-passing frame in shot recording: ' + key);
    if (sel) SP.SHOT_RECORDINGS[key].freezeAt = sel.frame;
    SP.replayShot(G, key, sel ? sel.frame : SP.SHOT_RECORDINGS[key].freezeAt);
    var pres = SP.SHOT_PRESENTATION[key];
    G.shotCamera = sel ? sel.camera : pres.cameras[0];
    G.shotBanner = pres.banner;
    G.shotCaption = key === 'puppet'
      ? 'Q PLANTS A PUPPET  ·  ' + (G.stats.fooled === 1 ? 'ONE GUARD FOOLED'
        : G.stats.fooled + ' GUARDS FOOLED')
      : pres.caption;
    G.shotCallouts = sel ? sel.callouts : SP.SHOT_CALLOUTS[key];
    G.shotSelection = sel;
    if (key === 'routes') G.showRoutes = true;
  }
  G.shotName = name;
  G.toastFor = 0;
  SP.refreshDerived(G);
};
