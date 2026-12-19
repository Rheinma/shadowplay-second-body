// SHADOWPLAY — every stage lamp throws your shadow ahead of you: hide your
// body and your shadow still betrays you. 8 acts, 24 routes, 4 guard kinds.
'use strict';
var SP = window.SP || (window.SP = {});

var canvas = document.getElementById('game');
var ctx = canvas.getContext('2d', { alpha: false });
var statusEl = document.getElementById('status');

var G = {
  mode: 'menu', actIndex: 0, menuAct: 0, campaign: [], bestRanks: SP.loadBestRanks(), level: SP.LEVELS[0],
  thief: SP.makeThief(SP.LEVELS[0].start),
  guards: [], lamps: [], fuses: [], sources: [], pebbles: [], puppets: [], puppetsLeft: 2,
  puppetMsg: '', puppetMsgFor: 0,
  shadow: null, detection: { value: 0, cause: 'shadow', guard: null },
  masksTaken: [false, false, false], dousable: null,
  time: 0, actTime: 0, toastFor: 0, spawnGraceFor: 5, showRoutes: false, showAnnotations: false, frozen: false,
  stats: { shadowSeen: 0, bodySeen: 0, fooled: 0, nearMiss: 0 }, seenFlags: {}, footstepRipples: []
};

SP.startAct = function (G, actIndex) {
  G.actIndex = actIndex;
  G.level = SP.LEVELS[actIndex];
  G.thief = SP.makeThief(G.level.start);
  G.guards = G.level.guards.map(function (def, i) { return SP.makeGuard(def, i); });
  G.lamps = G.level.lamps.map(SP.makeLamp);
  G.fuses = (G.level.fuses || []).map(SP.makeFuse);
  G.rankSaved = false;
  G.pebbles = [];
  G.puppets = [];
  G.puppetsLeft = G.level.puppets != null ? G.level.puppets : SP.PUPPET_ALLOWANCE;
  G.puppetMsg = ''; G.puppetMsgFor = 0;
  G.masksTaken = G.level.masks.map(function () { return false; });
  G.actTime = 0;
  G.spawnGraceFor = 5;
  G.toastFor = 7;
  G.showRoutes = false;
  // Screenshot overlays never leak into normal play: starting an act
  // (menu, retry, next act after a shot debrief) clears the shot
  // camera/banner/callouts. applyShotState re-sets them after this.
  G.shotName = null;
  G.shotBanner = null;
  G.shotCaption = null;
  G.shotCallouts = null;
  G.shotCamera = null;
  G.stats = { shadowSeen: 0, bodySeen: 0, fooled: 0, nearMiss: 0 };
  G.footstepRipples = [];
  G.seenFlags = {};
  SP.updateMovingStageLamps(G.lamps, G.actTime, 0);
  SP.refreshDerived(G);
};
// Derived state, recomputed after any position change: light map, lit
// body, cast shadow, loudest detection meter, dousable lamp.
SP.refreshDerived = function (G) {
  G.sources = SP.unionLampLightMap(G.lamps, G.guards);
  G.thief.lit = SP.thiefIsLit(G.thief, G.sources, G.level);
  var source = SP.shadowLengthFromNearestLamp(G.thief, G.sources, G.level);
  G.shadow = SP.castShadowPolygon(G.thief, source, G.level);
  G.puppets.forEach(function (puppet) { puppet.shadow = SP.puppetShadow(G, puppet); });
  G.detection = SP.shadowDetectionMeter(G.guards);
  G.dousable = SP.nearestDousableLamp(G.thief, G.lamps);
};

var actions = {
  douse: function () {
    if (G.mode !== 'play') return;
    var fuse = SP.nearestFuse(G.thief, G.fuses);
    if (fuse) { SP.toggleFuse(G, fuse); SP.soundDouse(); SP.refreshDerived(G); return; }
    if (!G.dousable) return;
    SP.douseLamp(G.dousable, G.guards);
    SP.soundDouse();
    SP.refreshDerived(G);
  },
  puppet: function () {
    if (G.mode !== 'play') return;
    SP.plantPuppet(G);
    SP.refreshDerived(G);
  },
  throwAt: function (x, y) {
    if (G.mode !== 'play') return;
    var pebble = SP.throwPebble(G.thief, x, y);
    if (pebble) G.pebbles.push(pebble);
  },
  menu: function () {
    if (G.mode !== 'menu') { G.menuAct = G.actIndex; G.mode = 'menu'; }
  },
  pause: function () {
    if (G.mode === 'play') G.mode = 'pause';
    else if (G.mode === 'pause') G.mode = 'play';
  },
  restart: function () {
    if (G.mode === 'menu') return;
    SP.startAct(G, G.actIndex);
    G.mode = 'play';
  },
  selectAct: function (idx) {
    if (G.mode !== 'menu') return;
    G.menuAct = SP.clamp(idx, 0, SP.LEVELS.length - 1);
    SP.startAct(G, G.menuAct);
  },
  confirm: function () {
    SP.ensureAudio();
    if (G.mode === 'menu') { SP.startAct(G, G.menuAct || 0); G.mode = 'play'; }
    else if (G.mode === 'pause') { G.mode = 'play'; }
    else if (G.mode === 'caught') { SP.startAct(G, G.actIndex); G.mode = 'play'; }
    else if (G.mode === 'debrief') {
      SP.startAct(G, G.actIndex >= SP.LEVELS.length - 1 ? 0 : G.actIndex + 1);
      G.mode = 'play';
    }
  }
};
var input = SP.makeInput(canvas, G, actions);

function update(dt) {
  // A frozen shot frame is fully deterministic: time stops too, so
  // mask bob, lamp flicker and exit pulse render identically.
  if (G.frozen) return;
  // Time advances only in play: waiting in the menu or pausing must
  // not shift lamp timing away from guard timing and the recordings.
  if (G.mode !== 'play') return;
  G.time += dt;
  G.actTime += dt;
  if (G.toastFor > 0) G.toastFor -= dt;
  if (G.puppetMsgFor > 0 && G.toastFor <= 0) G.puppetMsgFor -= dt;
  var events = [];
  SP.updateMovingStageLamps(G.lamps, G.actTime, dt);
  SP.updateThiefMovement(G.thief, input, dt, G.level, events);
  SP.refreshDerived(G);
  // Footstep noise pulls nearby guards (never a full alert by itself).
  var noise = SP.thiefNoiseRadius(G.thief);
  if (noise > 0) {
    G.guards.forEach(function (guard) {
      if (SP.dist(guard.x, guard.y, G.thief.x, G.thief.y) < noise &&
          guard.state === 'patrol') {
        SP.noiseRaisesSuspicionNotAlarm(guard, G.thief.x, G.thief.y, G.level);
      }
    });
  }
  // Spawn grace: while the player is still reading the act toast
  // (no movement input yet, up to 5s) exposure does not register.
  var moving = input.left || input.right || input.up || input.down;
  if (moving) G.spawnGraceFor = 0;
  else if (G.spawnGraceFor > 0) G.spawnGraceFor = Math.max(0, G.spawnGraceFor - dt);
  G.guards.forEach(function (guard) {
    var exposure = G.spawnGraceFor > 0 && SP.dist(G.thief.x, G.thief.y, G.level.start.x, G.level.start.y) < 2
      ? { kind: 'none', x: G.thief.x, y: G.thief.y, distance: 0, visibility: 0 }
      : SP.hasLineOfSightToThiefOrShadow(guard, G.thief, G.shadow, G.level);
    var realKind = exposure.kind;
    if (realKind === 'none') {
      // Real exposure always wins; only then may a decoy shadow bait.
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
  events.forEach(function (e) {
    if (e.type === 'step') SP.soundStep(e.loud);
    else if (e.type === 'guard-step') SP.soundGuardStep(e.pan, e.volume);
    else if (e.type === 'near-miss') SP.soundNearMiss();
    else if (e.type === 'pebble-land') SP.soundPebble();
    else if (e.type === 'suspicious') SP.soundSuspicious();
    else if (e.type === 'alert') SP.soundAlert();
    else if (e.type === 'relit') SP.soundRelight();
  });
  // Masks and exit.
  G.level.masks.forEach(function (mask, i) {
    if (!G.masksTaken[i] && SP.dist(G.thief.x, G.thief.y, mask.x, mask.y) < 34) {
      G.masksTaken[i] = true;
      SP.soundMask();
    }
  });
  var caught = G.guards.some(function (guard) {
    return guard.meter >= 1 ||
      (guard.state === 'alert' && SP.dist(guard.x, guard.y, G.thief.x, G.thief.y) < 30);
  });
  if (caught) {
    G.mode = 'caught';
    SP.soundCaught();
    statusEl.textContent = 'Caught. Press R to try the act again.';
    return;
  }
  if (SP.dist(G.thief.x, G.thief.y, G.level.exit.x, G.level.exit.y) < 46) {
    if (!G.rankSaved) {
      G.rankSaved = true;
      G.actResult = SP.actRank(G);
      G.campaign[G.actIndex] = G.actResult;
      G.bestRanks = SP.saveBestRank(G.actIndex, G.actResult);
    }
    G.mode = 'debrief';
    SP.soundWin();
    statusEl.textContent = 'Act clear. Press Enter for the next act.';
  }
}
function render() {
  SP.renderStage(ctx, G);
  SP.renderHud(ctx, G);
  if (G.mode !== 'play') SP.renderOverlay(ctx, G);
}
function fitCanvas() {
  var scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = Math.floor(1280 * scale) + 'px';
  canvas.style.height = Math.floor(720 * scale) + 'px';
  canvas.style.left = Math.floor((window.innerWidth - 1280 * scale) / 2) + 'px';
  canvas.style.top = Math.floor((window.innerHeight - 720 * scale) / 2) + 'px';
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// Fixed-step accumulator with clamped long frames: stable simulation.
var last = performance.now(), accumulator = 0, STEP = 1 / 60;
function frame(now) {
  var elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    update(STEP);
    accumulator -= STEP;
  }
  render();
  requestAnimationFrame(frame);
}
SP.startAct(G, 0);
var shot = new URLSearchParams(window.location.search).get('shot');
if (shot) SP.applyShotState(G, shot);
window.gameState = function () {
  return JSON.stringify({
    mode: G.mode, act: G.actIndex, thief: { x: G.thief.x, y: G.thief.y, lit: G.thief.lit, crouching: G.thief.crouching, sprinting: G.thief.sprinting },
    shadowLength: Math.round(G.shadow.length), detection: G.detection.value,
    puppets: G.puppets.length, puppetsLeft: G.puppetsLeft, fooled: G.stats.fooled,
    shot: G.shotName || null, camera: G.shotCamera || null,
    guards: G.guards.map(function (g) { return { state: g.state, meter: g.meter }; })
  });
};
requestAnimationFrame(frame);
