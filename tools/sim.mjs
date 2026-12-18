// Shared headless simulation of SHADOWPLAY, using the same game
// functions as the browser build (game/src/*.js loaded into a VM).
// solve.mjs plans with it, validate.mjs replays recorded frames with it.
// The step() here mirrors game/src/main.js update() exactly, minus
// sound and rendering.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
export const DT = 1 / 60;

export function loadSP() {
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const file of ['shadow-detection.js', 'guard-vision-cones.js', 'moving-stage-lamps.js',
    'levels-three-routes.js', 'guard-patrols.js', 'thief-tools.js', 'guard-footsteps.js',
    'near-miss-alarm.js', 'campaign-rank.js', 'stage-lighting.js', 'hud-detection.js']) {
    vm.runInContext(readFileSync(join(here, '..', 'game', 'src', file), 'utf8'), sandbox, { filename: file });
  }
  // Planner hot loop runs in the same realm as the game code (see
  // tools/planner-vm.js): cross-realm SP.* calls are ~50x slower.
  vm.runInContext(readFileSync(join(here, 'planner-vm.js'), 'utf8'), sandbox, { filename: 'planner-vm.js' });
  const SP = sandbox.SP;
  for (const f of ['soundStep', 'soundDouse', 'soundPebble', 'soundSuspicious', 'soundAlert',
    'soundRelight', 'soundMask', 'soundCaught', 'soundWin']) SP[f] = () => {};
  return SP;
}

export function refreshDerived(SP, G) {
  G.sources = SP.unionLampLightMap(G.lamps, G.guards);
  G.thief.lit = SP.thiefIsLit(G.thief, G.sources, G.level);
  const source = SP.shadowLengthFromNearestLamp(G.thief, G.sources, G.level);
  G.shadow = SP.castShadowPolygon(G.thief, source, G.level);
  G.puppets.forEach((puppet) => { puppet.shadow = SP.puppetShadow(G, puppet); });
  G.detection = SP.shadowDetectionMeter(G.guards);
  G.dousable = SP.nearestDousableLamp(G.thief, G.lamps);
}

export function newGame(SP, actIndex) {
  const G = {
    mode: 'play', actIndex, level: SP.LEVELS[actIndex],
    thief: SP.makeThief(SP.LEVELS[actIndex].start),
    guards: [], lamps: [], fuses: [], sources: [], pebbles: [], puppets: [],
    puppetsLeft: SP.LEVELS[actIndex].puppets ?? SP.PUPPET_ALLOWANCE,
    puppetMsg: '', puppetMsgFor: 0,
    shadow: null, detection: { value: 0, cause: 'shadow', guard: null },
    masksTaken: [false, false, false], dousable: null,
    time: 0, actTime: 0, toastFor: 0, spawnGraceFor: 5, showRoutes: false, showAnnotations: false, frozen: false,
    stats: { shadowSeen: 0, bodySeen: 0, fooled: 0, nearMiss: 0 }, seenFlags: {}, footstepRipples: []
  };
  G.guards = G.level.guards.map((def, i) => SP.makeGuard(def, i));
  G.lamps = G.level.lamps.map(SP.makeLamp);
  G.fuses = (G.level.fuses || []).map(SP.makeFuse);
  SP.updateMovingStageLamps(G.lamps, G.time, 0);
  refreshDerived(SP, G);
  return G;
}

// One fixed step. Returns 'play' | 'caught' | 'exit'.
export function step(SP, G, input) {
  G.time += DT;
  G.actTime += DT;
  if (G.toastFor > 0) G.toastFor -= DT;
  const events = [];
  SP.updateMovingStageLamps(G.lamps, G.time, DT);
  if (input.puppet) SP.plantPuppet(G);
  if (G.puppetMsgFor > 0 && G.toastFor <= 0) G.puppetMsgFor -= DT;
  SP.updateThiefMovement(G.thief, input, DT, G.level, events);
  refreshDerived(SP, G);
  const noise = SP.thiefNoiseRadius(G.thief);
  if (noise > 0) {
    G.guards.forEach((guard) => {
      if (SP.dist(guard.x, guard.y, G.thief.x, G.thief.y) < noise && guard.state === 'patrol') {
        SP.noiseRaisesSuspicionNotAlarm(guard, G.thief.x, G.thief.y, G.level);
      }
    });
  }
  // Mirror of main.js spawn grace: idle at spawn up to 5s registers
  // no exposure; first movement input ends it.
  if (input.left || input.right || input.up || input.down) G.spawnGraceFor = 0;
  else if (G.spawnGraceFor > 0) G.spawnGraceFor = Math.max(0, G.spawnGraceFor - DT);
  G.guards.forEach((guard) => {
    let exposure = G.spawnGraceFor > 0 && SP.dist(G.thief.x, G.thief.y, G.level.start.x, G.level.start.y) < 2
      ? { kind: 'none', x: G.thief.x, y: G.thief.y, distance: 0, visibility: 0 }
      : SP.hasLineOfSightToThiefOrShadow(guard, G.thief, G.shadow, G.level);
    const realKind = exposure.kind;
    if (realKind === 'none') {
      exposure = SP.decoyExposure(guard, G.puppets, G.puppets.map((p) => p.shadow), G.level);
      if (exposure.kind === 'decoy' && exposure.puppet && !exposure.puppet.fooledGuards[guard.index]) {
        exposure.puppet.fooledGuards[guard.index] = true;
        G.stats.fooled++;
      }
    }
    const flagKey = guard.index + ':' + exposure.kind;
    if (exposure.kind === 'shadow' && !G.seenFlags[flagKey]) { G.stats.shadowSeen++; G.seenFlags[flagKey] = true; }
    if ((exposure.kind === 'body-lit' || exposure.kind === 'body-dark') && !G.seenFlags[flagKey]) { G.stats.bodySeen++; G.seenFlags[flagKey] = true; }
    if (realKind === 'none') {
      delete G.seenFlags[guard.index + ':shadow'];
      delete G.seenFlags[guard.index + ':body-lit'];
      delete G.seenFlags[guard.index + ':body-dark'];
    }
    SP.updateGuardPatrols(guard, G.thief, exposure, DT, G.level, events);
  });
  SP.updateGuardFootsteps(G, DT, events);
  SP.updateNearMissAlarm(G, DT, events);
  SP.updatePuppets(G, DT, events);
  SP.updatePebbles(G.pebbles, DT, G.guards, G.level, events);
  refreshDerived(SP, G);
  G.level.masks.forEach((mask, i) => {
    if (!G.masksTaken[i] && SP.dist(G.thief.x, G.thief.y, mask.x, mask.y) < 34) G.masksTaken[i] = true;
  });
  const caught = G.guards.some((g) => g.meter >= 1 ||
    (g.state === 'alert' && SP.dist(g.x, g.y, G.thief.x, G.thief.y) < 30));
  if (caught) { G.mode = 'caught'; return 'caught'; }
  if (SP.dist(G.thief.x, G.thief.y, G.level.exit.x, G.level.exit.y) < 46) { G.mode = 'debrief'; return 'exit'; }
  return 'play';
}

export function gradeOf(G) {
  return G.stats.bodySeen === 0 && G.stats.shadowSeen === 0 ? 'GHOST'
    : G.stats.bodySeen === 0 ? 'SHADOW' : 'SPOTTED';
}

export function probeExposure(SP, G) {
  let worst = 'none';
  for (const guard of G.guards) {
    const e = SP.hasLineOfSightToThiefOrShadow(guard, G.thief, G.shadow, G.level);
    if (e.kind === 'body-lit') return 'body-lit';
    if (e.kind === 'body-dark') worst = 'body-dark';
    if (e.kind === 'shadow' && worst === 'none') worst = 'shadow';
  }
  return worst;
}

// Frame codec: one character per tick, bits left=1 right=2 up=4 down=8
// crouch=16 sprint=32 puppet=64. The solver always crouches and never sprints,
// so frames are mostly 'Q' (right+crouch) and friends.
export const FRAME_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_' +
  '!#$%&()*+,.:;<=>?@[]^`{|}~' + '§¶©®°±×÷øå'; // index >= 64 carries the puppet bit
export function encodeFrames(frames) {
  return frames.map((f) => FRAME_ALPHABET[
    (f.left ? 1 : 0) | (f.right ? 2 : 0) | (f.up ? 4 : 0) | (f.down ? 8 : 0) |
    (f.crouch ? 16 : 0) | (f.sprint ? 32 : 0) | (f.puppet ? 64 : 0)]).join('');
}
export function decodeFrames(str) {
  return [...str].map((ch) => {
    const v = FRAME_ALPHABET.indexOf(ch);
    if (v < 0) throw new Error('bad frame char ' + JSON.stringify(ch));
    return {
      left: !!(v & 1), right: !!(v & 2), up: !!(v & 4), down: !!(v & 8),
      crouch: !!(v & 16), sprint: !!(v & 32), puppet: !!(v & 64)
    };
  });
}
