// Deterministic screenshot states (?shot=cover|puppet|routes|debrief).
// Each is a reachable moment of real play, frozen: same level geometry,
// same guards, lamps and HUD — only the instant is chosen. Critique
// round 2: the four dossier shots also set G.shotCamera, a shot-only
// ~1.3x camera cropped to the action area with a one-line banner
// (hook + caption legend on one line; see render-stage.js). No level,
// spawn, solver or gameplay state changes for the zoom — staging
// positions below are recomposed inside the same reachable moments,
// callout plates are screen-space (bx/by screen px, tx/ty world
// targets), and SP.startAct clears every shot field so normal play
// always renders the full stage.
'use strict';
var SP = window.SP || (window.SP = {});

SP.applyShotState = function (G, name) {
  G.frozen = true;
  G.mode = 'play';
  G.toastFor = 0;
  G.shotCallouts = null;
  G.shotBanner = null;
  G.shotCaption = null;
  G.shotCamera = null;
  if (name.indexOf('spawn') === 0) {
    // Playtest state: the exact first frame of an act, thief at spawn.
    // No camera, no banner override: normal-play render, unchanged.
    SP.startAct(G, Math.min(SP.LEVELS.length - 1, Math.max(0, parseInt(name.slice(5), 10) || 0)));
    G.toastFor = 0;
  } else if (name === 'cover') {
    // Act I: body tucked in the pocket west of the tall pillar crate
    // (x762-816, y238-356), east of the centre crate. The guard at
    // (935,290) faces 2.64 rad, between the thief and the shadow tip:
    // the guard->thief segment crosses 56px of pillar (body angle
    // 2.87 rad, inside the cone's 2.08-3.20 span, so cover — not
    // angle — is what saves the body) and 27 of 53 sampled cone rays
    // stop at the pillar's east face, so the cone is visibly clipped
    // and the thief stands in the dark wedge behind it. The lamp at
    // (370,228) throws a 157px shadow south-east under the pillar's
    // south edge into the cone: hot from t~0.45, tip (868,402) inside
    // the cone with clear line of sight. Cover hides the body; the
    // shadow still betrays it. ?
    // Camera 1.3x at (255,155): thief screen ~(605,368) fully west of
    // the pillar (screen x660-730), ? bubble screen centre ~(884,174)
    // clear of the pillar, EXIT plate fully in frame at right, lamp
    // in frame at left. West + south masks taken (2/3): the west mask
    // would otherwise sit half-cropped on the camera's left edge.
    SP.startAct(G, 0);
    G.time = 4.2;
    G.lamps[0].x = 370; G.lamps[0].y = 228;
    G.thief.x = 720; G.thief.y = 350; G.thief.facing = 0.3;
    var guard = G.guards[0];
    guard.x = 935; guard.y = 290;
    guard.facing = 2.64; // between thief (through pillar) and shadow tip
    guard.meter = 0.68; guard.cause = 'shadow'; guard.state = 'suspicious';
    guard.stimulus = { x: 868, y: 402 }; guard.glyph = '?';
    G.masksTaken = [true, false, true]; // south + west taken, east mask visible
    G.actTime = 47;
    G.shotCamera = { scale: 1.3, cx: 255, cy: 155 };
    G.shotBanner = 'YOUR SHADOW IS A SECOND BODY';
    G.shotCaption = '? = SHADOW SEEN  ·  BODY BEHIND COVER';
    G.shotCallouts = [
      // Screen plates: MOVING LAMP on empty floor north-west, leader
      // down to the lamp; SHADOW plate on empty floor south-west,
      // leader up to the shadow tip in the cone. Neither plate nor
      // leader crosses the thief, pillar, guard, ? bubble or EXIT.
      { bx: 310, by: 168, tx: 370, ty: 228, text: 'MOVING LAMP', size: 28, fg: '#ffd98a' },
      { bx: 430, by: 590, tx: 868, ty: 402, text: 'SHADOW IN CONE = ?', size: 24, fg: '#ffffff' }
      // YOU is drawn by drawThief itself (ring + label), not duplicated here.
    ];
  } else if (name === 'puppet' || name === 'relight') {
    // Act II, restaged after Rhein spotted the old decoy shadow
    // apparently crossing the centre wall to the east guard. The
    // puppet and the guard it fools are now on the SAME (west) side
    // of that wall: puppet (480,280) in the left lamp pool, decoy
    // shadow cast south-east and occluded by the centre wall, tip
    // (618,337) on the wall's west face. Patrol guard (450,465)
    // faces that visible decoy point and earns the ?. The real thief
    // waits east at (820,470); his own black shadow is occluded by
    // the south wall and no guard has real exposure. The lamp-bearer
    // stays on its south-east patrol waypoint (1020,428) and investigates a pebble the thief
    // just threw to the empty south-east floor (1145,470): noise ring
    // + ear-cause ? facing AWAY from the thief, cone over empty floor
    // only. Moving this guard north was rejected: its lantern is the
    // thief's shadow source, and north of the east crate the lantern
    // loses line of sight and the thief's shadow collapses to a stub.
    // Centre + south-west masks taken (2/3); north-east mask visible.
    // Camera 1.3x at (241,145): EXIT plate right edge at screen
    // ~1271, puppet/thief/guards all clear of the HUD strip.
    SP.startAct(G, 1);
    G.time = 9.6;
    G.lamps[0].x = 340; G.lamps[0].y = 222;
    G.lamps[1].x = 920; G.lamps[1].y = 588;
    G.thief.x = 820; G.thief.y = 470; G.thief.facing = -0.5;
    G.puppets = [{ x: 480, y: 280, facing: 0.6, age: 3, shadow: null, fooledGuards: { 0: true } }];
    G.puppetsLeft = 1;
    G.stats.fooled = 1;
    var g0 = G.guards[0];
    g0.x = 450; g0.y = 465;
    g0.facing = Math.atan2(337 - 465, 618 - 450);
    g0.meter = 0.58; g0.cause = 'decoy'; g0.state = 'investigate';
    g0.stimulus = { x: 618, y: 337 }; g0.glyph = '?';
    var g1 = G.guards[1];
    g1.x = 1020; g1.y = 428; g1.facing = 0;
    g1.meter = 0; g1.cause = 'shadow'; g1.state = 'patrol'; g1.glyph = '';
    // Pebble noise, built through the real throw/land path (not a
    // screenshot overlay): throwPebble spends one pebble (HUD 5 -> 4,
    // throw 325px < 430 max), updatePebbles lands it and
    // noiseRaisesSuspicionNotAlarm sets the east guard investigate /
    // cause 'noise' / glyph 'ear' / meter 0.36 — below the decoy's
    // 0.58, so the HUD still reads DECOY DETECTION and the hook stays
    // dominant. The west guard is 357px away, out of noise range.
    // Frozen 0.22s after landing: two white rings (r 47/13 world)
    // clear of the plate above, the HUD below and the frame edge,
    // guard turned to the stimulus (cone south-east, thief behind it).
    var pebble = SP.throwPebble(G.thief, 1145, 470);
    pebble.t = 0.99;
    G.pebbles = [pebble];
    SP.updatePebbles(G.pebbles, 0.05, G.guards, G.level, []);
    G.pebbles[0].ringFor = 0.22;
    g1.facing = Math.atan2(470 - g1.y, 1145 - g1.x);
    G.masksTaken = [true, true, false];
    G.actTime = 83;
    G.shotCamera = { scale: 1.3, cx: 241, cy: 145 }; // cy145: EXIT door top clears banner
    G.shotBanner = 'A SHADOW WITH NOBODY IN IT';
    G.shotCaption = 'Q PLANTS A PUPPET  ·  CLICK = PEBBLE NOISE';
    G.shotCallouts = [
      // PUPPET plate north-west of the puppet; DECOY plate west of
      // the centre wall, leader to the occluded decoy tip on the
      // wall's west face. NOISE plate on the empty east edge between
      // the EXIT plate and the pebble ring, leader down to the ring
      // centre — clear of the east guard, its ? bubble and EXIT.
      { bx: 300, by: 180, tx: 480, ty: 232, text: 'PUPPET (Q)', size: 28, fg: '#ffb35c' },
      { bx: 100, by: 500, tx: 618, ty: 337, text: 'DECOY = ?', size: 28, fg: '#ffb35c' },
      { bx: 1172, by: 430, tx: 1145, ty: 470, text: 'NOISE = ?', size: 28, fg: '#ffffff' }
    ];
  } else if (name === 'routes') {
    // Act II stage plan: three dashed routes over the live level.
    // Camera 1.19x at (215,146), not 1.3x: a plan shot must keep the
    // west SHADOW leg, the EXIT plate and the bottom lamp in frame
    // together, and that span (~999px wide, ~439px tall in world
    // units) cannot fit a 1.3x viewport (985x403). 1.19x plus the
    // one-line banner still renders the plan materially larger than
    // the old full-stage shot. Thief at (700,460): clear of every
    // route line, and the second lamp (1086,588) throws a long
    // shadow west across open floor (occlusion-checked) — visible in this shot too.
    // Route labels are screen-space (SP.routeLabelLayout).
    SP.startAct(G, 1);
    G.time = 6.1;
    G.lamps[0].x = 300; G.lamps[0].y = 222;
    G.lamps[1].x = G.lamps[1].x1 = G.lamps[1].x2 = 1086;
    G.lamps[1].y = G.lamps[1].y1 = G.lamps[1].y2 = 588; // frozen rail end
    G.thief.x = 700; G.thief.y = 460; G.thief.facing = -0.3;
    G.shotCamera = { scale: 1.19, cx: 215, cy: 146 }; // cy146: EXIT door top clears banner; cx215 keeps PROP STORE out
    G.shotBanner = 'THREE ROUTES — ONE EXIT';
    G.shotCaption = 'TIMING WAITS  ·  SHADOW DUMPS  ·  RISK CUTS THROUGH';
    G.guards[0].x = 400; G.guards[0].y = 246; G.guards[0].facing = 0;
    G.guards[1].x = 1020; G.guards[1].y = 428; G.guards[1].facing = Math.PI;
    G.showRoutes = true;
    G.actTime = 64;
  } else if (name === 'debrief') {
    // Shot 4: CURTAIN CALL — final-act (Act IV) GHOST debrief as a
    // compact panel over a live action frame, not a modal covering
    // the level (panel layout in hud-detection.js, shot camera only;
    // normal-play debrief is unchanged). Honest GHOST staging: the
    // bounded puppet-necessity search found executed Act IV GHOST
    // replays with NO puppet (tools/solutions.json puppetProofSearch
    // act4-TIMING/SHADOW, shadowSeen 0, bodySeen 0, fooled 0), so
    // this frame spends no puppet (puppetsLeft 2, fooled 0), carries
    // no CAUTION, and every guard sits on its real patrol/station
    // facing away from the thief and his shadow: patrol heading
    // north at (250,340), sweeper on its pedestal (640,360) sweeping
    // south-east, lamp-bearer at its east waypoint (1090,560) facing
    // east. East mask taken (1/3, HUD agrees; centre mask visible,
    // west mask outside the crop), time 1:12 for a careful human
    // GHOST run. Thief stands short of the exit with the third
    // lamp's long shadow behind him — visible in this shot too.
    // Camera 1.22x at (210,162): EXIT plate, thief, sweeper,
    // lamp-bearer and centre mask all fully in frame; the compact
    // panel (screen x24-520, y420-616) covers only empty south-west
    // floor, clear of every body.
    SP.startAct(G, SP.LEVELS.length - 1);
    G.time = 14.0;
    G.lamps[0].x = 400; G.lamps[0].y = 222; // east end of its rail, in frame
    G.lamps[2].x = 1030; G.lamps[2].y = 222;
    G.thief.x = 1000; G.thief.y = 340; G.thief.facing = 1.2;
    G.guards[0].x = 250; G.guards[0].y = 340;
    G.guards[0].facing = -Math.PI / 2; // patrol heading north
    G.guards[1].x = 700; G.guards[1].y = 360;
    G.guards[1].facing = 0.35; // sweeper staged east of crate, label on open floor
    G.guards[2].x = 1060; G.guards[2].y = 515; // fully above HUD strip
    G.guards[2].facing = 0; // lamp-bearer at east waypoint, facing east
    G.puppetsLeft = 2; // no puppet spent: GHOST without the decoy
    G.stats = { shadowSeen: 0, bodySeen: 0, fooled: 0 };
    G.masksTaken = [true, false, true];
    G.actTime = 72;
    G.shotCamera = { scale: 1.22, cx: 210, cy: 162 };
    G.shotBanner = 'CURTAIN CALL — EVERY SHADOW COUNTS';
    G.shotCaption = 'GHOST = NEVER SEEN AT ALL';
    G.mode = 'debrief';
  } else if (name === 'alert') {
    // Act III escalated: lit body, !, meter near full, exit in reach.
    SP.startAct(G, 2);
    G.time = 12.8;
    G.lamps[0].x = 280; G.lamps[0].y = 222;
    G.lamps[1].x = 660; G.lamps[1].y = 468;
    G.lamps[0].x = 400; G.lamps[0].y = 222; // east end of its rail, in frame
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
  // Set after startAct (which clears shot fields) so the YOU plate and
  // shot-only HUD suppression key off the right name.
  G.shotName = name;
  G.toastFor = 0;
  SP.refreshDerived(G);
};
