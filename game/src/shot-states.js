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
  if (name.indexOf('spawn') === 0) {
    // Playtest state: the exact first frame of an act, thief at spawn.
    SP.startAct(G, Math.min(2, Math.max(0, parseInt(name.slice(5), 10) || 0)));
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
    G.shotCallouts = [
      { bx: 380, by: 190, tx: 280, ty: 228, text: 'MOVING LAMP', size: 28, fg: '#ffd98a' },
      { bx: 880, by: 500, tx: 732, ty: 585, text: 'SHADOW IN CONE = ?', size: 28, fg: '#ffffff' }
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
    G.thief.x = 520; G.thief.y = 452; G.thief.facing = 0.2; G.thief.crouching = true;
    var g0 = G.guards[0];
    g0.x = 366; g0.y = 296; g0.facing = Math.atan2(222 - 296, 400 - 366);
    g0.state = 'relight'; g0.relightLamp = G.lamps[0]; g0.relightFor = 1.5;
    g0.meter = 0.36; g0.cause = 'noise'; g0.glyph = '?';
    G.lamps[0].relightBy = g0;
    var g1 = G.guards[1];
    g1.x = 952; g1.y = 428; g1.facing = Math.PI; g1.meter = 0; g1.cause = 'shadow';
    g1.cautionFor = 9; // wary patrol after a failed search (CAUTION label + HUD)
    G.pebbles = [{ x0: 520, y0: 452, x: 700, y: 452, t: 1, landed: true, ringFor: 0.45 }];
    G.masksTaken = [true, false, false];
    G.thief.pebbles = 4;
    G.actTime = 83;
    G.shotCallouts = [
      // Plate right of the lamp (was centred above it, overlapping the
      // guard's ? disc). Plate y156-204, disc x<=400: no overlap; leader
      // targets the lamp's lower edge and clears the disc by ~10px.
      // NOTE: plate baseline must stay >=184 — the stage clip starts at
      // y150, so a higher plate's text is cut off (tried by=148: invisible).
      { bx: 560, by: 190, tx: 420, ty: 232, text: 'DOUSED LAMP', size: 28, fg: '#ffd98a' },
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
    // Thief nudged east along the TIMING diagonal (was 420,440): the YOU
    // plate (x420-519) now clears the RISK route's vertical segment (x~404).
    G.thief.x = 470; G.thief.y = 432; G.thief.facing = -0.3;
    G.guards[0].x = 400; G.guards[0].y = 246; G.guards[0].facing = 0;
    G.guards[1].x = 920; G.guards[1].y = 428; G.guards[1].facing = Math.PI;
    G.showRoutes = true;
    G.actTime = 64;
  } else if (name === 'debrief') {
    // Shot 4 (replaces the crowded alert frame): Act I debrief — grade
    // SHADOW, shadow-seen vs YOU-seen counts, masks and time. A real
    // end-of-act state, not a composited image.
    SP.startAct(G, 0);
    G.time = 14.0;
    G.thief.x = 1152; G.thief.y = 216; G.thief.facing = 0.5;
    G.stats = { shadowSeen: 2, bodySeen: 0 };
    G.masksTaken = [true, true, false];
    G.actTime = 96;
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
