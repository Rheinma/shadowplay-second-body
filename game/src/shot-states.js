// Deterministic screenshot states (?shot=cover|puppet|routes|debrief).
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
    SP.startAct(G, 0);
    G.time = 4.2;
    G.lamps[0].x = 370; G.lamps[0].y = 228;
    G.thief.x = 720; G.thief.y = 350; G.thief.facing = 0.3;
    var guard = G.guards[0];
    guard.x = 935; guard.y = 290;
    guard.facing = 2.64; // between thief (through pillar) and shadow tip
    guard.meter = 0.68; guard.cause = 'shadow'; guard.state = 'suspicious';
    guard.stimulus = { x: 868, y: 402 }; guard.glyph = '?';
    G.masksTaken = [true, false, false]; // south mask taken: clear of the SHADOW plate
    G.actTime = 47;
    G.shotBanner = 'YOUR SHADOW IS A SECOND BODY';
    G.shotCaption = '? = SHADOW SEEN  ·  BODY BEHIND COVER  ·  HIDE THE BODY, MIND THE SHADOW';
    G.shotCallouts = [
      { bx: 500, by: 190, tx: 370, ty: 228, text: 'MOVING LAMP', size: 28, fg: '#ffd98a' },
      // Plate on empty floor (x~318-632, y~562-592), leader up to the
      // shadow tip in the cone, clear of the guard body (x913-957).
      { bx: 475, by: 592, tx: 868, ty: 402, text: 'SHADOW IN CONE = ?', size: 24, fg: '#ffffff' }
      // YOU is drawn by drawThief itself (ring + label), not duplicated here.
    ];
  } else if (name === 'puppet' || name === 'relight') {
    // Act II: paper puppet planted in the left lamp pool; its decoy
    // shadow falls east into the lamp-bearer's cone and earns a ?
    // while the real thief waits dark, fully visible clear of the
    // mask disc and HUD strip. Puppet (560,300) lit by lamp (400,222),
    // decoy tip ~(822,428), guard (900,428) decoy exposure, real
    // exposure none; shadow spine clears the gold mask at (634,404).
    SP.startAct(G, 1);
    G.time = 9.6;
    G.lamps[0].x = 400; G.lamps[0].y = 222;
    G.lamps[1].x = 920; G.lamps[1].y = 588;
    G.thief.x = 310; G.thief.y = 562; G.thief.facing = -0.5; G.thief.crouching = true;
    G.puppets = [{ x: 560, y: 300, facing: 0.6, age: 3, shadow: null, fooledGuards: { 1: true } }];
    G.puppetsLeft = 1;
    G.stats.fooled = 1;
    var g0 = G.guards[0];
    g0.x = 400; g0.y = 246; g0.facing = 0; g0.meter = 0; g0.cause = 'shadow';
    var g1 = G.guards[1];
    g1.x = 900; g1.y = 428;
    g1.facing = Math.atan2(428 - 428, 822 - 900);
    g1.meter = 0.58; g1.cause = 'decoy'; g1.state = 'investigate';
    g1.stimulus = { x: 822, y: 428 }; g1.glyph = '?';
    G.masksTaken = [false, false, false];
    G.actTime = 83;
    G.shotBanner = 'A SHADOW WITH NOBODY IN IT';
    G.shotCaption = 'Q PLANTS A PUPPET  ·  GUARDS WATCH SHADOWS, NOT PEOPLE';
    G.shotCallouts = [
      { bx: 610, by: 215, tx: 560, ty: 252, text: 'PUPPET (Q)', size: 28, fg: '#ffb35c' },
      { bx: 690, by: 592, tx: 822, ty: 428, text: 'DECOY SHADOW = ?', size: 28, fg: '#ffb35c' },
      // Leader ends at the cone edge, clear of the ? disc over the guard.
      { bx: 880, by: 250, tx: 840, ty: 470, text: 'GUARD TAKES THE BAIT', size: 26, fg: '#ffffff' }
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
    G.guards[1].x = 1020; G.guards[1].y = 428; G.guards[1].facing = Math.PI;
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
    G.guards[0].state = 'return'; G.guards[0].cautionFor = 5; // torn puppet price
    G.guards[1].x = 830; G.guards[1].y = 320; // sweeper clear of the stats panel
    G.guards[2].state = 'return'; // second fooling already cooled down
    G.puppetsLeft = 0; // both puppets spent: fooled 2 matches the HUD
    G.stats = { shadowSeen: 2, bodySeen: 0, fooled: 2 };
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
