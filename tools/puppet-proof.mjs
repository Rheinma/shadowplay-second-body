// Puppet-necessity bounded search for SHADOWPLAY Act III / IV.
//
// Question: is there a route where GHOST is only possible with a Q
// puppet plant — i.e. under one bounded search, the best no-puppet
// result is SHADOW (or worse) and a puppet plant makes GHOST?
//
// Bounded search (same planner both sides):
//   Phase N (no puppet): strict 2D planner (tools/planner-vm.js,
//   32 px grid, crouch/walk/wait, body AND shadow exposure forbidden
//   with expanded cones) per Act III/IV route, corridor 100 px then
//   192 px around the route polyline, tick cap 3600. A plan counts
//   only if executing it through the real sim (tools/sim.mjs step)
//   reaches the exit with grade GHOST and zero puppets planted.
//   Phase P (puppet, only for routes phase N could not GHOST, or
//   with --force-puppet): Q plant as an action. Candidate plants are
//   thief positions every 15 ticks along the recorded route replay
//   (tools/solutions.json), restricted to the prefix before that
//   replay's first sighting, so the prefix itself is GHOST-clean.
//   For each candidate the guard/lamp schedule is recomputed with
//   the puppet in the world (decoy exposure only, real exposure
//   assumed none — the strict replan enforces that), and candidates
//   that never fool a guard are dropped. Survivors get a strict 2D
//   replan from the plant point/tick to the exit under the diverted
//   schedule (corridor 192 px, tick cap plant+3600), at most
//   MAX_PHASE2 replans per route, latest plant first. A puppet win
//   counts only if prefix + plant + replan executed through the
//   real sim exits GHOST with fooled >= 1. For a winning candidate
//   the same-point/same-tick strict replan WITHOUT the plant (under
//   the original schedule) is also run as a control.
//
// This is a bounded search, not a proof that no human route exists:
// grid, corridors, arrival/departure caps and candidate plant points
// are all finite, and other tools (pebble, douse, sprint) are outside
// the search on both sides. Claims in README/main.ts must stay
// scoped to exactly this.
//
// Run: node tools/puppet-proof.mjs [--act 3|4] [--route NAME]
//        [--force-puppet] [--no-write]
// Writes the puppetProofSearch field of tools/solutions.json
// (recorded route results and puppetDemo are left untouched).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DT, loadSP, newGame, step, gradeOf, encodeFrames, decodeFrames
} from './sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SP = loadSP();
const MAX_TICKS = 3600;
const CORRIDORS = [100, 192];
const PLANT_STEP = 15;
const MAX_PHASE2 = 12;
const WAIT = { left: false, right: false, up: false, down: false, crouch: true, sprint: false, puppet: false };

const args = process.argv.slice(2);
const onlyAct = args.includes('--act') ? +args[args.indexOf('--act') + 1] : null;
const onlyRoute = args.includes('--route') ? args[args.indexOf('--route') + 1] : null;
const forcePuppet = args.includes('--force-puppet');
const noWrite = args.includes('--no-write');

function steerInput(thief, target, walk) {
  const input = { left: false, right: false, up: false, down: false, crouch: !walk, sprint: false, puppet: false };
  const dx = target.x - thief.x, dy = target.y - thief.y;
  if (dx > 1) input.right = true; else if (dx < -1) input.left = true;
  if (dy > 1) input.down = true; else if (dy < -1) input.up = true;
  return input;
}

// Execute a planner trajectory in a live game G (already at the plan
// start). Optionally plant a puppet on the first executed tick. If
// the schedule ends a few px short of the exit radius (execution
// lag), keep steering crouched to the exit for up to 600 ticks, as
// tools/solve.mjs does; those frames are recorded too, and any
// sighting during them counts against the grade.
function executePlan(G, plan, plantFirst) {
  const frames = [];
  let maxLag = 0, outcome = 'timeout';
  for (let t = 1; t < plan.posAt.length; t++) {
    const target = plan.posAt[t], mode = plan.modes[t];
    maxLag = Math.max(maxLag, SP.dist(G.thief.x, G.thief.y, target.x, target.y));
    const input = mode === 'wait' ? { ...WAIT } : steerInput(G.thief, target, mode === 'walk');
    if (plantFirst && t === 1) input.puppet = true;
    frames.push(input);
    const res = step(SP, G, input);
    if (res !== 'play') { outcome = res; break; }
  }
  for (let t = 0; outcome === 'timeout' && t < 600; t++) {
    const input = steerInput(G.thief, G.level.exit, false);
    frames.push(input);
    const res = step(SP, G, input);
    if (res !== 'play') outcome = res;
  }
  return { frames, outcome, maxLag: +maxLag.toFixed(1) };
}
function statsOf(G, outcome) {
  return {
    outcome, grade: gradeOf(G),
    shadowSeen: G.stats.shadowSeen, bodySeen: G.stats.bodySeen,
    fooled: G.stats.fooled
  };
}

// Guard/lamp schedule with one puppet planted at plantPos at the end
// of tick plantTick (the plant frame is plantTick+1, matching
// sim.step: plant, move, expose, guards move). Real exposure is
// assumed 'none' throughout; the strict replan is what enforces it,
// and the executed replay is the check. Returns planner schedules
// plus when/who the puppet first fooled.
function divertedSchedule(actIndex, baseSchedules, plantTick, plantPos, plantFacing, horizonTick) {
  const level = SP.LEVELS[actIndex];
  const guards = level.guards.map((def, i) => SP.makeGuard(def, i));
  const lamps = level.lamps.map(SP.makeLamp);
  SP.updateMovingStageLamps(lamps, 0, 0);
  const none = { kind: 'none', x: 0, y: 0, distance: 0, visibility: 0 };
  const dummyThief = { x: level.start.x, y: level.start.y };
  for (let t = 1; t <= plantTick; t++) {
    SP.updateMovingStageLamps(lamps, t * DT, DT);
    guards.forEach((g) => SP.updateGuardPatrols(g, dummyThief, none, DT, level, []));
  }
  const puppet = {
    x: plantPos.x, y: plantPos.y, facing: plantFacing,
    age: 0, shadow: null, fooledGuards: {}
  };
  const fakeG = { guards, puppets: [puppet], level, sources: [] };
  const guardPoses = baseSchedules.guardPoses.slice(0, plantTick + 1);
  const lampPoses = baseSchedules.lampPoses.slice(0, plantTick + 1);
  let firstFooledTick = null, firstFooledGuard = null, fooled = 0, investigated = false;
  for (let t = plantTick + 1; t <= horizonTick; t++) {
    SP.updateMovingStageLamps(lamps, t * DT, DT);
    fakeG.sources = SP.unionLampLightMap(lamps, guards);
    if (fakeG.puppets.length) {
      puppet.shadow = SP.puppetShadow(fakeG, puppet);
    }
    guards.forEach((guard) => {
      const exposure = fakeG.puppets.length
        ? SP.decoyExposure(guard, fakeG.puppets, [puppet.shadow], level)
        : none;
      if (exposure.kind === 'decoy' && !puppet.fooledGuards[guard.index]) {
        puppet.fooledGuards[guard.index] = true;
        fooled++;
        if (firstFooledTick === null) {
          firstFooledTick = t;
          firstFooledGuard = guard.kind + '#' + guard.index;
        }
      }
      SP.updateGuardPatrols(guard, dummyThief, exposure, DT, level, []);
      if (guard.state === 'investigate') investigated = true;
    });
    SP.updatePuppets(fakeG, DT, []);
    guardPoses[t] = guards.map((g) => ({
      x: g.x, y: g.y, facing: g.facing, coneRange: g.coneRange,
      coneHalf: g.coneHalf, kind: g.kind, state: g.state
    }));
    lampPoses[t] = lamps.map((l) => ({ x: l.x, y: l.y, lit: l.lit, radius: l.radius }));
  }
  return {
    schedules: { guardPoses, lampPoses, allPatrol: false },
    firstFooledTick, firstFooledGuard, fooled, investigated,
    puppetAliveAtHorizon: fakeG.puppets.length > 0
  };
}

// Replay the recorded route frames; return per-tick thief positions
// (index = tick, 0 = spawn) and the first tick a sighting was counted.
function recordedPrefix(actIndex, frames) {
  const G = newGame(SP, actIndex);
  const posAt = [{ x: G.thief.x, y: G.thief.y, facing: G.thief.facing }];
  let firstSightingTick = null;
  for (let i = 0; i < frames.length; i++) {
    const before = G.stats.shadowSeen + G.stats.bodySeen;
    const res = step(SP, G, frames[i]);
    posAt.push({ x: G.thief.x, y: G.thief.y, facing: G.thief.facing });
    if (firstSightingTick === null &&
        G.stats.shadowSeen + G.stats.bodySeen > before) firstSightingTick = i + 1;
    if (res !== 'play') break;
  }
  return { posAt, firstSightingTick };
}

const solPath = join(here, 'solutions.json');
const sol = JSON.parse(readFileSync(solPath, 'utf8'));
const report = {
  generated: new Date().toISOString(),
  bounds: {
    acts: [3, 4], planner: 'strict 2D (32px grid, crouch/walk/wait, body+shadow forbidden, expanded cones)',
    corridorsPx: CORRIDORS, tickCap: MAX_TICKS,
    plantCandidates: `recorded-replay prefix positions every ${PLANT_STEP} ticks before first sighting`,
    maxPhase2ReplansPerRoute: MAX_PHASE2,
    excludedToolsBothSides: ['pebble', 'douse', 'sprint']
  },
  routes: {},
  necessityFound: false
};

for (const act of [3, 4]) {
  if (onlyAct !== null && act !== onlyAct) continue;
  const actIndex = act - 1;
  const level = SP.LEVELS[actIndex];
  const schedules = SP.plannerBuildSchedules(actIndex, MAX_TICKS);
  for (const route of level.routes) {
    if (onlyRoute !== null && route.name !== onlyRoute) continue;
    const key = `act${act}-${route.name}`;
    const entry = { act, route: route.name, noPuppet: null, puppet: null };
    report.routes[key] = entry;
    console.log(`\n== ${key} ==`);

    // Phase N: strict planner, no puppet.
    let ghost = null;
    const searches = [];
    for (const corridor of CORRIDORS) {
      const t0 = Date.now();
      const plan = SP.plannerSolveRoute2D(level, route, schedules, corridor, true,
        { maxTicks: MAX_TICKS });
      const meta = { ...SP.PLANNER_LAST_2D };
      let executed = null;
      if (plan) {
        const G = newGame(SP, actIndex);
        const run = executePlan(G, plan, false);
        executed = { ...statsOf(G, run.outcome), ticks: run.frames.length, maxLag: run.maxLag };
        if (executed.outcome === 'exit' && executed.grade === 'GHOST' && !ghost) {
          ghost = { corridorPx: corridor, ...executed, frames: encodeFrames(run.frames) };
        }
      }
      searches.push({ corridorPx: corridor, planTicks: plan ? plan.ticks : null, pops: meta.pops, checks: meta.checks, executed });
      console.log(`  no-puppet strict corridor=${corridor}: ` +
        (plan ? `plan ${plan.ticks} ticks -> ${executed.outcome} ${executed.grade} shadowSeen=${executed.shadowSeen} bodySeen=${executed.bodySeen}` : 'no trajectory') +
        ` pops=${meta.pops} checks=${meta.checks} (${Date.now() - t0}ms)`);
      if (ghost) break;
    }
    const recorded = sol.results[key];
    entry.noPuppet = {
      searches,
      bestGrade: ghost ? 'GHOST' : recorded.grade,
      recordedBest: {
        grade: recorded.grade, shadowSeen: recorded.shadowSeen,
        bodySeen: recorded.bodySeen, ticks: recorded.ticks, method: recorded.method
      },
      ghostReplay: ghost
    };

    // Phase P: puppet plant + diverted-schedule strict replan.
    if (ghost && !forcePuppet) {
      console.log('  puppet phase skipped: GHOST already possible without a puppet');
      continue;
    }
    const recFrames = decodeFrames(recorded.frames);
    const { posAt, firstSightingTick } = recordedPrefix(actIndex, recFrames);
    const lastCandidate = (firstSightingTick === null ? recFrames.length : firstSightingTick - 1);
    const candidates = [];
    for (let tp = 30; tp <= lastCandidate; tp += PLANT_STEP) {
      const pos = posAt[tp];
      if (!pos) break;
      const div = divertedSchedule(actIndex, schedules, tp, pos, pos.facing, tp + MAX_TICKS);
      candidates.push({ plantTick: tp, pos: { x: +pos.x.toFixed(1), y: +pos.y.toFixed(1) }, facing: pos.facing, div });
    }
    const fooling = candidates.filter((c) => c.div.fooled >= 1);
    console.log(`  puppet candidates: ${candidates.length} plant points ` +
      `(prefix before first sighting tick ${firstSightingTick}), ${fooling.length} fool a guard`);
    // Investigating diversions first (a guard actually leaves its
    // patrol), latest plant first within each class.
    fooling.sort((a, b) =>
      (b.div.investigated - a.div.investigated) || (b.plantTick - a.plantTick));
    const attempts = [];
    let puppetWin = null;
    for (const cand of fooling.slice(0, MAX_PHASE2)) {
      const t0 = Date.now();
      const plan = SP.plannerSolveRoute2D(level, route, cand.div.schedules, 192, true, {
        startPos: cand.pos, startTick: cand.plantTick, maxTicks: cand.plantTick + MAX_TICKS
      });
      const meta = { ...SP.PLANNER_LAST_2D };
      let executed = null;
      if (plan) {
        const G = newGame(SP, actIndex);
        let prefixOutcome = 'play';
        for (let i = 0; i < cand.plantTick; i++) {
          prefixOutcome = step(SP, G, recFrames[i]);
          if (prefixOutcome !== 'play') break;
        }
        const run = executePlan(G, plan, true);
        executed = {
          ...statsOf(G, run.outcome), prefixOutcome,
          ticks: cand.plantTick + run.frames.length, maxLag: run.maxLag,
          puppetsLeft: G.puppetsLeft
        };
        if (executed.outcome === 'exit' && executed.grade === 'GHOST' &&
            executed.fooled >= 1 && !puppetWin) {
          puppetWin = {
            plantTick: cand.plantTick, plantPos: cand.pos,
            firstFooledTick: cand.div.firstFooledTick,
            firstFooledGuard: cand.div.firstFooledGuard,
            corridorPx: 192, ...executed,
            frames: encodeFrames([...recFrames.slice(0, cand.plantTick), ...run.frames])
          };
        }
      }
      attempts.push({
        plantTick: cand.plantTick, plantPos: cand.pos,
        firstFooledTick: cand.div.firstFooledTick, firstFooledGuard: cand.div.firstFooledGuard,
        investigated: cand.div.investigated,
        planTicks: plan ? plan.ticks : null, pops: meta.pops, checks: meta.checks, executed
      });
      console.log(`  puppet plant@${cand.plantTick} (${cand.pos.x},${cand.pos.y}) ` +
        `fooled ${cand.div.firstFooledGuard}@${cand.div.firstFooledTick}: ` +
        (plan ? `replan ${plan.ticks} ticks -> ${executed.outcome} ${executed.grade} shadowSeen=${executed.shadowSeen} bodySeen=${executed.bodySeen} fooled=${executed.fooled}` : 'no replan trajectory') +
        ` pops=${meta.pops} checks=${meta.checks} (${Date.now() - t0}ms)`);
      if (puppetWin) break;
    }
    entry.puppet = {
      candidatePlantPoints: candidates.length,
      foolingCandidates: fooling.length,
      firstSightingTickRecorded: firstSightingTick,
      attempts, win: puppetWin, controlNoPlant: null
    };
    if (puppetWin && !ghost) {
      // Control: same plant point/tick, strict replan, no plant.
      const cand = fooling.find((c) => c.plantTick === puppetWin.plantTick);
      const plan = SP.plannerSolveRoute2D(level, route, schedules, 192, true, {
        startPos: cand.pos, startTick: cand.plantTick, maxTicks: cand.plantTick + MAX_TICKS
      });
      const meta = { ...SP.PLANNER_LAST_2D };
      let executed = null;
      if (plan) {
        const G = newGame(SP, actIndex);
        for (let i = 0; i < cand.plantTick; i++) step(SP, G, recFrames[i]);
        const run = executePlan(G, plan, false);
        executed = { ...statsOf(G, run.outcome), ticks: cand.plantTick + run.frames.length, maxLag: run.maxLag };
      }
      entry.puppet.controlNoPlant = {
        plantTick: cand.plantTick, planTicks: plan ? plan.ticks : null,
        pops: meta.pops, checks: meta.checks, executed
      };
      console.log(`  control no-plant replan@${cand.plantTick}: ` +
        (plan ? `${executed.outcome} ${executed.grade} shadowSeen=${executed.shadowSeen}` : 'no trajectory'));
      if (!executed || executed.grade !== 'GHOST') report.necessityFound = true;
    }
  }
}

console.log('\n== summary ==');
for (const [key, e] of Object.entries(report.routes)) {
  console.log(`${key}: no-puppet best=${e.noPuppet.bestGrade}` +
    (e.noPuppet.ghostReplay ? ` (strict corridor ${e.noPuppet.ghostReplay.corridorPx}, ${e.noPuppet.ghostReplay.ticks} ticks)` : '') +
    ` recorded=${e.noPuppet.recordedBest.grade} shadowSeen=${e.noPuppet.recordedBest.shadowSeen}` +
    (e.puppet ? ` | puppet win=${e.puppet.win ? `GHOST plant@${e.puppet.win.plantTick} fooled=${e.puppet.win.fooled}` : 'none'}` : ' | puppet phase skipped'));
}
console.log('necessityFound (bounded search):', report.necessityFound);

if (!noWrite && onlyAct === null && onlyRoute === null) {
  sol.puppetProofSearch = report;
  writeFileSync(solPath, JSON.stringify(sol, null, 2) + '\n');
  console.log('wrote puppetProofSearch into tools/solutions.json');
} else if (!noWrite) {
  console.log('partial run: solutions.json not written');
}
