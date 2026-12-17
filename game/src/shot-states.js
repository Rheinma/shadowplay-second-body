// Deterministic screenshot states (?shot=cover|relight|routes|alert).
// Each is a reachable moment of real play, frozen: same level geometry,
// same guards, lamps and HUD — only the instant is chosen.
'use strict';
var SP = window.SP || (window.SP = {});

SP.applyShotState = function (G, name) {
  G.frozen = true;
  G.mode = 'play';
  G.toastFor = 0;
  G.shotName = name;
  G.shotCallouts = null;
  G.shotBanner = null;
  G.shotCaption = null;
  if (name.indexOf('spawn') === 0) {
    // Playtest state: the exact first frame of an act, thief at spawn.
    SP.startAct(G, Math.min(SP.LEVELS.length - 1, Math.max(0, parseInt(name.slice(5), 10) || 0)));
    G.toastFor = 0;
  } else if (name === 'cover') {
    // Act I: body safe in darkness, long shadow deep inside the cone, ?
    SP.startAct(G, 0);
    G.time = 4.2;
    G.lamps[0].x = 280; G.lamps[0].y = 228;
    G.thief.x = 510; G.thief.y = 410; G.thief.facing = 0.5;
    var guard = G.guards[0];
    guard.x = 900; guard.y = 470;
    guard.facing = Math.atan2(585 - 470, 732 - 900);
    guard.meter = 0.68; guard.cause = 'shadow'; guard.state = 'suspicious';
    guard.stimulus = { x: 732, y: 585 }; guard.glyph = '?';
    G.actTime = 47;
    G.shotBanner = 'YOUR SHADOW IS A SECOND BODY';
    G.shotCaption = '? = SHADOW SEEN  ·  ! = BODY SEEN  ·  HIDE THE BODY, MIND THE SHADOW';
    G.shotCallouts = [
      { bx: 380, by: 190, tx: 280, ty: 228, text: 'MOVING LAMP', size: 28, fg: '#ffd98a' },
      // Plate on empty floor (x~318-632, y~562-592): clear of the guard
      // body (x870-930) and the wall above it; leader to the shadow tip.
      { bx: 475, by: 592, tx: 732, ty: 585, text: 'SHADOW IN CONE = ?', size: 24, fg: '#ffffff' }
      // YOU is drawn by drawThief itself (ring + label), not duplicated here.
    ];
  } else if (name === 'relight') {
    // Act II: doused lamp smoking, guard relighting, lamp-bearer approaching,
    // pebble noise ring pulling eyes the other way.
    SP.startAct(G, 1);
    G.time = 9.6;
    G.lamps[0].x = 400; G.lamps[0].y = 222;
    G.lamps[0].lit = false; G.lamps[0].smoke = 1; G.lamps[0].dousedFor = 1.2;
    G.lamps[1].x = 920; G.lamps[1].y = 588;
    // Standing (not crouched) in the right lamp pool: the lamp throws a
    // long shadow north-west straight into the lamp-bearer's cone.
    G.thief.x = 820; G.thief.y = 520; G.thief.facing = -2.5; G.thief.crouching = false;
    var g0 = G.guards[0];
    g0.x = 366; g0.y = 296; g0.facing = Math.atan2(222 - 296, 400 - 366);
    g0.state = 'relight'; g0.relightLamp = G.lamps[0]; g0.relightFor = 1.5;
    g0.meter = 0.36; g0.cause = 'noise'; g0.glyph = '?';
    G.lamps[0].relightBy = g0;
    var g1 = G.guards[1];
    g1.x = 952; g1.y = 428; g1.facing = Math.PI; g1.meter = 0; g1.cause = 'shadow';
    g1.cautionFor = 9; // wary patrol after a failed search (CAUTION label + HUD)
    G.pebbles = [{ x0: 820, y0: 520, x: 700, y: 452, t: 1, landed: true, ringFor: 0.45 }];
    G.masksTaken = [true, false, false];
    G.thief.pebbles = 4;
    G.actTime = 83;
    G.shotBanner = 'DOUSE THE LAMP — IT COMES BACK LIT';
    G.shotCaption = 'SMOKE MEANS DOUSED  ·  ? = GUARD IS CURIOUS  ·  NOISE NEVER ALERTS ALONE';
    G.shotCallouts = [
      // Leader targets the smoke curl (408,190), not the lamp body and
      // not the guard's ? disc (x332-400, y168-236): the horizontal leader
      // at y190 starts at x408, just clear of the disc's right edge.
      // NOTE: plate baseline must stay >=184 — the stage clip starts at
      // y150, so a higher plate's text is cut off (tried by=148: invisible).
      { bx: 560, by: 190, tx: 408, ty: 190, text: 'DOUSED LAMP', size: 28, fg: '#ffd98a' },
      { bx: 700, by: 380, tx: 700, ty: 452, text: 'PEBBLE NOISE', size: 28, fg: '#ffffff' }
      // CAUTION is already on the guard (plate) and in the HUD strip;
      // a third callout overlapped the guard's own label.
    ];
  } else if (name === 'routes') {
    // Act II stage plan: three dashed routes over the live level.
    SP.startAct(G, 1);
    G.time = 6.1;
    G.lamps[0].x = 300; G.lamps[0].y = 222;
    G.lamps[1].x = 1000; G.lamps[1].y = 588;
    // Thief at (700,540): clear of every route line, and the second
    // lamp (1000,588) throws a long shadow west across open floor into
    // the lamp-bearer's cone — the shadow is visible in this shot too.
    G.thief.x = 700; G.thief.y = 540; G.thief.facing = -0.3;
    G.shotBanner = 'THREE ROUTES — ONE EXIT';
    G.shotCaption = 'STAGE PLAN  ·  TIMING WAITS  ·  SHADOW DUMPS  ·  RISK CUTS THROUGH';
    G.guards[0].x = 400; G.guards[0].y = 246; G.guards[0].facing = 0;
    G.guards[1].x = 920; G.guards[1].y = 428; G.guards[1].facing = Math.PI;
    G.showRoutes = true;
    G.actTime = 64;
  } else if (name === 'debrief') {
    // Shot 4: CURTAIN CALL — final-act (Act IV) debrief, the run's final grade.
    // Shadow-seen vs YOU-seen counts, masks and time; a real end-of-act
    // state, not a composited image. Shadow still visible: the thief
    // stands at the exit with the third lamp's shadow behind him.
    SP.startAct(G, SP.LEVELS.length - 1);
    G.time = 14.0;
    G.lamps[2].x = 1030; G.lamps[2].y = 222;
    // Thief just short of the exit, not on it: lamp 2 (1030,222) throws
    // his shadow down-left across open floor to the floor's edge (on the
    // door itself the shadow would run off-stage east and be invisible).
    G.thief.x = 1000; G.thief.y = 340; G.thief.facing = 1.2;
    // Keep the debrief text zone clear: the final-act patrol used to sit
    // at (180,560), its head behind the SPOTTED ladder row. It now stands
    // at (820,580) — east of the ladder text (ends ~x660), clear of the
    // PLAY AGAIN button (ends ~x784), the wall (x850-878, body ends
    // x847), the crates, and the thief's shadow spine (passes x~939 at
    // y580), so the shadow stays visible.
    G.guards[0].x = 820; G.guards[0].y = 580;
    G.stats = { shadowSeen: 2, bodySeen: 0 };
    G.masksTaken = [true, true, false];
    G.actTime = 178;
    G.shotBanner = 'CURTAIN CALL — EVERY SHADOW COUNTS';
    G.shotCaption = 'GHOST: NEVER SEEN  ·  SHADOW: ONLY THE SHADOW  ·  SPOTTED: BODY SEEN';
    G.mode = 'debrief';
  } else if (name === 'alert') {
    // Act III escalated: lit body, !, meter near full, exit in reach.
    SP.startAct(G, 2);
    G.time = 12.8;
    G.lamps[0].x = 280; G.lamps[0].y = 222;
    G.lamps[1].x = 660; G.lamps[1].y = 468;
    G.lamps[2].x = 1030; G.lamps[2].y = 222;
    G.thief.x = 990; G.thief.y = 330; G.thief.facing = -0.7; G.thief.sprinting = true; G.thief.moving = true;
    var a0 = G.guards[2];
    a0.x = 1090; a0.y = 452; a0.facing = Math.atan2(330 - 452, 990 - 1090);
    a0.meter = 0.92; a0.cause = 'body'; a0.state = 'alert'; a0.glyph = '!';
    var a1 = G.guards[1];
    a1.x = 700; a1.y = 452; a1.facing = -0.4; a1.meter = 0.44; a1.cause = 'shadow'; a1.glyph = '?';
    a1.state = 'suspicious'; a1.stimulus = { x: 880, y: 380 }; a1.cautionFor = 7;
    G.guards[0].x = 250; G.guards[0].y = 380; G.guards[0].facing = 1.57;
    G.masksTaken = [true, true, false];
    G.actTime = 121;
  }
  G.toastFor = 0;
  SP.refreshDerived(G);
};
