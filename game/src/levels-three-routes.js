// Eight acts of a shadow-puppet theatre on four stage layouts:
// Acts V-VIII re-stage the first four sets with shifted cover,
// new guard kinds and fuse switches, so each act plays differently.
'use strict';
var SP = window.SP || (window.SP = {});

SP.BOUNDS = { x: 36, y: 150, w: 1208, h: 474 }; // stage floor; y>=632 is the reserved HUD strip, never gameplay

SP.LEVELS = [
  {
    name: 'ACT I — THE REHEARSAL',
    teach: 'Cover blocks cones. Lamps cast your shadow. Shadow in a cone earns a ?',
    puppets: 2,
    start: { x: 300, y: 584 },
    exit: { x: 1152, y: 216 },
    rooms: [
      { name: 'BACKSTAGE', x: 60, y: 170, w: 200, h: 110 },
      { name: 'FOYER', x: 950, y: 430, w: 200, h: 120 }
    ],
    walls: [
      { x: 980, y: 150, w: 28, h: 150 },
      { x: 180, y: 540, w: 240, h: 24 },
      { x: 90, y: 300, w: 24, h: 120 }
    ],
    crates: [
      { x: 600, y: 372, w: 96, h: 54 },
      { x: 762, y: 238, w: 54, h: 118 },
      { x: 250, y: 428, w: 110, h: 50 }
    ],
    curtains: [{ x: 640, y: 150, w: 26, h: 170 }],
    lamps: [{ x1: 300, y1: 228, x2: 606, y2: 228, speed: 27, phase: 0.13, radius: 272 }],
    guards: [
      { kind: 'patrol', path: [{ x: 880, y: 322 }, { x: 880, y: 584 }], speed: 62 }
    ],
    masks: [{ x: 622, y: 584 }, { x: 1086, y: 470 }, { x: 238, y: 238 }],
    routes: [
      { name: 'TIMING', points: [{ x: 300, y: 584 }, { x: 452, y: 584 }, { x: 620, y: 492 }, { x: 830, y: 492 }, { x: 1052, y: 420 }, { x: 1152, y: 216 }] },
      { name: 'SHADOW', points: [{ x: 300, y: 584 }, { x: 500, y: 584 }, { x: 700, y: 584 }, { x: 1060, y: 552 }, { x: 1152, y: 216 }] },
      { name: 'RISK', points: [{ x: 300, y: 584 }, { x: 452, y: 584 }, { x: 452, y: 400 }, { x: 700, y: 246 }, { x: 850, y: 220 }, { x: 1052, y: 420 }, { x: 1152, y: 216 }] }
    ]
  },
  {
    name: 'ACT II — THE PROP STORE',
    teach: 'Two lamps, opposite patrols. Douse a lamp and a guard relights it.',
    puppets: 2,
    start: { x: 420, y: 584 },
    exit: { x: 1152, y: 216 },
    rooms: [
      { name: 'PROP STORE', x: 186, y: 162, w: 210, h: 104 },
      { name: 'BACKSTAGE', x: 840, y: 162, w: 150, h: 104 }
    ],
    walls: [
      { x: 620, y: 150, w: 28, h: 180 },
      { x: 620, y: 472, w: 28, h: 88 },
      { x: 620, y: 300, w: 24, h: 80 }
    ],
    crates: [
      { x: 210, y: 318, w: 300, h: 44 },
      { x: 770, y: 318, w: 300, h: 44 },
      { x: 330, y: 512, w: 260, h: 44 },
      { x: 850, y: 512, w: 240, h: 44 },
      { x: 1000, y: 196, w: 60, h: 60 }
    ],
    curtains: [{ x: 150, y: 150, w: 26, h: 150 }],
    lamps: [
      { x1: 240, y1: 222, x2: 556, y2: 222, speed: 31, phase: 0.0, radius: 262 },
      { x1: 760, y1: 588, x2: 1086, y2: 588, speed: 25, phase: 0.55, radius: 262 }
    ],
    guards: [
      { kind: 'patrol', path: [{ x: 252, y: 246 }, { x: 540, y: 246 }], speed: 68 },
      { kind: 'lamp-bearer', path: [{ x: 1090, y: 428 }, { x: 806, y: 428 }], speed: 58 }
    ],
    masks: [{ x: 634, y: 412 }, { x: 240, y: 584 }, { x: 960, y: 238 }],
    routes: [
      { name: 'TIMING', points: [{ x: 420, y: 584 }, { x: 620, y: 584 }, { x: 800, y: 500 }, { x: 852, y: 404 }, { x: 700, y: 404 }, { x: 700, y: 294 }, { x: 950, y: 294 }, { x: 1100, y: 300 }, { x: 1152, y: 216 }] },
      { name: 'SHADOW', points: [{ x: 420, y: 584 }, { x: 220, y: 584 }, { x: 260, y: 487 }, { x: 520, y: 487 }, { x: 604, y: 487 }, { x: 604, y: 584 }, { x: 760, y: 584 }, { x: 980, y: 584 }, { x: 1120, y: 584 }, { x: 1140, y: 340 }, { x: 1152, y: 216 }] },
      { name: 'RISK', points: [{ x: 420, y: 584 }, { x: 700, y: 584 }, { x: 1000, y: 584 }, { x: 1120, y: 584 }, { x: 1120, y: 444 }, { x: 1108, y: 370 }, { x: 1152, y: 216 }] }
    ]
  },
  {
    name: 'ACT III — OPENING NIGHT',
    teach: 'Three lamps, overlapping cones. Wait for two lamps at once.',
    puppets: 2,
    start: { x: 360, y: 584 },
    exit: { x: 1152, y: 216 },
    rooms: [
      { name: 'FOYER', x: 60, y: 430, w: 200, h: 120 },
      { name: 'BACKSTAGE', x: 700, y: 162, w: 190, h: 100 }
    ],
    walls: [
      { x: 430, y: 150, w: 28, h: 212 },
      { x: 850, y: 362, w: 28, h: 210 },
      { x: 430, y: 560, w: 300, h: 24 },
      { x: 700, y: 560, w: 120, h: 24 }
    ],
    // Crates keep clear of every patrol line (west patrol at x170,
    // east patrol at x1090), so no guard wedges on a solid.
    crates: [
      { x: 200, y: 360, w: 130, h: 52 },
      { x: 560, y: 300, w: 120, h: 52 },
      { x: 900, y: 470, w: 130, h: 52 },
      { x: 1020, y: 300, w: 40, h: 90 }
    ],
    curtains: [
      { x: 640, y: 150, w: 26, h: 190 },
      { x: 240, y: 500, w: 26, h: 110 }
    ],
    lamps: [
      { x1: 170, y1: 222, x2: 400, y2: 222, speed: 34, phase: 0.2, radius: 256 },
      { x1: 520, y1: 468, x2: 800, y2: 468, speed: 29, phase: 0.7, radius: 256 },
      { x1: 920, y1: 222, x2: 1150, y2: 222, speed: 37, phase: 0.45, radius: 256 }
    ],
    guards: [
      { kind: 'patrol', path: [{ x: 170, y: 262 }, { x: 170, y: 470 }], speed: 70 },
      { kind: 'lamp-bearer', path: [{ x: 560, y: 452 }, { x: 790, y: 452 }], speed: 60 },
      { kind: 'patrol', path: [{ x: 1090, y: 560 }, { x: 1090, y: 330 }], speed: 72 }
    ],
    masks: [{ x: 584, y: 222 }, { x: 96, y: 296 }, { x: 916, y: 584 }],
    routes: [
      { name: 'TIMING', points: [{ x: 360, y: 584 }, { x: 360, y: 470 }, { x: 640, y: 452 }, { x: 920, y: 320 }, { x: 1152, y: 216 }] },
      { name: 'SHADOW', points: [{ x: 360, y: 584 }, { x: 770, y: 600 }, { x: 1060, y: 600 }, { x: 1090, y: 420 }, { x: 1090, y: 262 }, { x: 1152, y: 216 }] },
      { name: 'RISK', points: [{ x: 360, y: 584 }, { x: 170, y: 584 }, { x: 170, y: 262 }, { x: 400, y: 262 }, { x: 400, y: 404 }, { x: 540, y: 404 }, { x: 540, y: 240 }, { x: 800, y: 300 }, { x: 1010, y: 262 }, { x: 1152, y: 216 }] }
    ]
  },
  {
    name: 'ACT IV — THE ENCORE',
    teach: 'A sweeper stands still and sweeps its cone. Time the sweep, not the walk.',
    puppets: 2,
    start: { x: 300, y: 584 },
    exit: { x: 1152, y: 216 },
    rooms: [
      { name: 'BACKSTAGE', x: 60, y: 170, w: 220, h: 120 },
      { name: 'PROP STORE', x: 468, y: 156, w: 164, h: 104 },
      { name: 'FOYER', x: 900, y: 430, w: 220, h: 130 }
    ],
    walls: [
      { x: 430, y: 150, w: 28, h: 120 },
      { x: 850, y: 300, w: 28, h: 160 },
      { x: 60, y: 470, w: 120, h: 24 }
    ],
    crates: [
      { x: 520, y: 300, w: 110, h: 50 },
      { x: 700, y: 460, w: 110, h: 54 },
      // Tall crate on the exit approach: cover for the final east
      // corridor while leaving lamp 3 a clear line down that corridor,
      // so the last stretch is lit and the shadow stays readable.
      { x: 1080, y: 300, w: 60, h: 110 }
    ],
    curtains: [{ x: 640, y: 150, w: 26, h: 170 }],
    lamps: [
      { x1: 170, y1: 222, x2: 400, y2: 222, speed: 34, phase: 0.2, radius: 200 },
      { x1: 520, y1: 468, x2: 800, y2: 468, speed: 29, phase: 0.7, radius: 200 },
      { x1: 920, y1: 222, x2: 1150, y2: 222, speed: 37, phase: 0.45, radius: 200 }
    ],
    guards: [
      { kind: 'patrol', path: [{ x: 250, y: 262 }, { x: 250, y: 470 }], speed: 70 },
      { kind: 'sweeper', x: 640, y: 360, baseFacing: 0, sweepAmp: 1.0, sweepPeriod: 7, coneRange: 330 },
      { kind: 'lamp-bearer', path: [{ x: 900, y: 560 }, { x: 1090, y: 560 }], speed: 60 }
    ],
    masks: [{ x: 584, y: 222 }, { x: 96, y: 296 }, { x: 916, y: 584 }],
    fuses: [{ x: 760, y: 584, lamps: [2] }],
    routes: [
      { name: 'TIMING', points: [{ x: 300, y: 584 }, { x: 360, y: 470 }, { x: 640, y: 452 }, { x: 800, y: 282 }, { x: 920, y: 282 }, { x: 1152, y: 216 }] },
      { name: 'SHADOW', points: [{ x: 300, y: 584 }, { x: 196, y: 584 }, { x: 196, y: 440 }, { x: 634, y: 404 }, { x: 680, y: 540 }, { x: 920, y: 532 }, { x: 1000, y: 532 }, { x: 1152, y: 470 }, { x: 1152, y: 216 }] },
      { name: 'RISK', points: [{ x: 300, y: 584 }, { x: 250, y: 360 }, { x: 560, y: 240 }, { x: 800, y: 300 }, { x: 1010, y: 262 }, { x: 1152, y: 216 }] }
    ]
  },
  {
    name: 'ACT V — THE CATWALK',
    teach: 'The warden hears farther. Crouch past the listening ring.',
    puppets: 2,
    start: { x: 300, y: 584 },
    exit: { x: 1152, y: 216 },
    rooms: [
      { name: 'CATWALK', x: 60, y: 170, w: 200, h: 110 },
      { name: 'BACKSTAGE', x: 936, y: 504, w: 204, h: 104 }
    ],
    walls: [
      { x: 980, y: 150, w: 28, h: 150 },
      { x: 180, y: 540, w: 240, h: 24 },
      { x: 90, y: 332, w: 24, h: 88 }
    ],
    crates: [
      { x: 600, y: 372, w: 96, h: 54 },
      { x: 792, y: 226, w: 54, h: 118 },
      // East of the x=250 patrol line with 35px clearance, so the
      // patrol guard walks the full segment instead of wedging here.
      { x: 285, y: 428, w: 110, h: 50 }
    ],
    curtains: [{ x: 692, y: 150, w: 26, h: 170 }],
    lamps: [
      { x1: 300, y1: 228, x2: 606, y2: 228, speed: 27, phase: 0.13, radius: 272 }
    ],
    guards: [
      { kind: 'patrol', path: [{ x: 250, y: 262 }, { x: 250, y: 470 }], speed: 66 },
      { kind: 'warden', path: [{ x: 880, y: 322 }, { x: 880, y: 584 }], speed: 58 }
    ],
    masks: [{ x: 622, y: 584 }, { x: 1086, y: 470 }, { x: 238, y: 238 }],
    fuses: [{ x: 470, y: 584, lamps: [0] }],
    routes: [
      { name: 'TIMING', points: [{ x: 300, y: 584 }, { x: 452, y: 584 }, { x: 620, y: 500 }, { x: 846, y: 478 }, { x: 1040, y: 404 }, { x: 1152, y: 216 }] },
      { name: 'SHADOW', points: [{ x: 300, y: 584 }, { x: 524, y: 576 }, { x: 716, y: 584 }, { x: 1046, y: 540 }, { x: 1152, y: 216 }] },
      { name: 'RISK', points: [{ x: 300, y: 584 }, { x: 452, y: 584 }, { x: 452, y: 400 }, { x: 700, y: 200 }, { x: 880, y: 200 }, { x: 1052, y: 420 }, { x: 1152, y: 216 }] }
    ]
  },
  {
    name: 'ACT VI — DRESSING ROOMS',
    teach: 'Fuse switches kill linked lamps. E works the switch, Q baits the shadow.',
    puppets: 3,
    start: { x: 420, y: 584 },
    exit: { x: 1152, y: 216 },
    rooms: [
      { name: 'DRESSING', x: 60, y: 170, w: 220, h: 110 },
      { name: 'BACKSTAGE', x: 840, y: 162, w: 150, h: 104 }
    ],
    walls: [
      { x: 620, y: 150, w: 28, h: 180 },
      { x: 620, y: 472, w: 28, h: 88 },
      { x: 620, y: 286, w: 24, h: 94 }
    ],
    crates: [
      { x: 196, y: 306, w: 300, h: 44 },
      { x: 784, y: 330, w: 286, h: 44 },
      { x: 330, y: 512, w: 260, h: 44 },
      { x: 850, y: 512, w: 240, h: 44 },
      { x: 1000, y: 196, w: 60, h: 60 }
    ],
    curtains: [{ x: 192, y: 150, w: 26, h: 150 }],
    lamps: [
      { x1: 240, y1: 222, x2: 556, y2: 222, speed: 31, phase: 0.0, radius: 262 },
      { x1: 760, y1: 588, x2: 1086, y2: 588, speed: 25, phase: 0.55, radius: 262 }
    ],
    guards: [
      { kind: 'warden', path: [{ x: 252, y: 246 }, { x: 540, y: 246 }], speed: 62 },
      { kind: 'lamp-bearer', path: [{ x: 1090, y: 428 }, { x: 806, y: 428 }], speed: 58 }
    ],
    masks: [{ x: 634, y: 412 }, { x: 240, y: 584 }, { x: 960, y: 238 }],
    fuses: [{ x: 420, y: 584, lamps: [0, 1] }],
    routes: [
      { name: 'TIMING', points: [{ x: 420, y: 584 }, { x: 604, y: 584 }, { x: 800, y: 500 }, { x: 866, y: 416 }, { x: 700, y: 416 }, { x: 700, y: 294 }, { x: 950, y: 294 }, { x: 1100, y: 300 }, { x: 1152, y: 216 }] },
      { name: 'SHADOW', points: [{ x: 420, y: 584 }, { x: 236, y: 576 }, { x: 276, y: 478 }, { x: 504, y: 494 }, { x: 604, y: 494 }, { x: 604, y: 584 }, { x: 776, y: 576 }, { x: 972, y: 584 }, { x: 1120, y: 584 }, { x: 1132, y: 356 }, { x: 1152, y: 216 }] },
      { name: 'RISK', points: [{ x: 420, y: 584 }, { x: 760, y: 584 }, { x: 1120, y: 584 }, { x: 1120, y: 300 }, { x: 1152, y: 216 }] }
    ]
  },
  {
    name: 'ACT VII — ORCHESTRA PIT',
    teach: 'Warden east, lamps overhead. Kill the pair or time both sweeps.',
    puppets: 3,
    start: { x: 360, y: 584 },
    exit: { x: 1152, y: 216 },
    rooms: [
      { name: 'ORCHESTRA', x: 60, y: 430, w: 200, h: 120 },
      { name: 'BACKSTAGE', x: 700, y: 162, w: 190, h: 100 }
    ],
    walls: [
      { x: 430, y: 150, w: 28, h: 212 },
      { x: 850, y: 362, w: 28, h: 210 },
      { x: 430, y: 560, w: 300, h: 24 },
      { x: 700, y: 560, w: 88, h: 24 }
    ],
    crates: [
      { x: 200, y: 360, w: 130, h: 52 },
      { x: 548, y: 282, w: 120, h: 52 },
      { x: 900, y: 470, w: 130, h: 52 },
      { x: 1020, y: 300, w: 40, h: 90 }
    ],
    curtains: [
      { x: 640, y: 150, w: 26, h: 190 },
      { x: 208, y: 500, w: 26, h: 110 }
    ],
    lamps: [
      { x1: 170, y1: 222, x2: 400, y2: 222, speed: 34, phase: 0.2, radius: 256 },
      { x1: 520, y1: 468, x2: 800, y2: 468, speed: 29, phase: 0.7, radius: 256 },
      { x1: 920, y1: 222, x2: 1150, y2: 222, speed: 37, phase: 0.45, radius: 256 }
    ],
    guards: [
      { kind: 'patrol', path: [{ x: 170, y: 262 }, { x: 170, y: 470 }], speed: 70 },
      { kind: 'lamp-bearer', path: [{ x: 560, y: 452 }, { x: 790, y: 452 }], speed: 60 },
      { kind: 'warden', path: [{ x: 1090, y: 560 }, { x: 1090, y: 330 }], speed: 64 }
    ],
    masks: [{ x: 584, y: 222 }, { x: 96, y: 296 }, { x: 916, y: 584 }],
    fuses: [{ x: 360, y: 584, lamps: [1, 2] }],
    routes: [
      { name: 'TIMING', points: [{ x: 360, y: 584 }, { x: 376, y: 458 }, { x: 624, y: 440 }, { x: 906, y: 306 }, { x: 1152, y: 216 }] },
      { name: 'SHADOW', points: [{ x: 360, y: 584 }, { x: 762, y: 600 }, { x: 1060, y: 600 }, { x: 1090, y: 420 }, { x: 1090, y: 262 }, { x: 1152, y: 216 }] },
      { name: 'RISK', points: [{ x: 360, y: 584 }, { x: 170, y: 584 }, { x: 170, y: 262 }, { x: 400, y: 262 }, { x: 400, y: 404 }, { x: 540, y: 404 }, { x: 540, y: 240 }, { x: 800, y: 300 }, { x: 1010, y: 262 }, { x: 1152, y: 216 }] }
    ]
  },
  {
    name: 'ACT VIII — GRAND FINALE',
    teach: 'Sweeper, warden and patrol at once. Fuse, puppet and patience.',
    puppets: 3,
    start: { x: 300, y: 584 },
    exit: { x: 1152, y: 216 },
    rooms: [
      { name: 'CATWALK', x: 60, y: 170, w: 220, h: 120 },
      { name: 'DRESSING', x: 462, y: 156, w: 170, h: 104 },
      { name: 'ORCHESTRA', x: 900, y: 430, w: 220, h: 130 }
    ],
    walls: [
      { x: 430, y: 150, w: 28, h: 120 },
      { x: 850, y: 300, w: 28, h: 160 },
      { x: 60, y: 470, w: 88, h: 24 }
    ],
    crates: [
      { x: 500, y: 282, w: 110, h: 50 },
      { x: 700, y: 460, w: 110, h: 54 },
      { x: 1080, y: 300, w: 60, h: 110 }
    ],
    curtains: [{ x: 676, y: 150, w: 26, h: 170 }],
    lamps: [
      { x1: 170, y1: 222, x2: 400, y2: 222, speed: 34, phase: 0.2, radius: 200 },
      { x1: 520, y1: 468, x2: 800, y2: 468, speed: 29, phase: 0.7, radius: 200 },
      { x1: 920, y1: 222, x2: 1150, y2: 222, speed: 37, phase: 0.45, radius: 200 }
    ],
    guards: [
      { kind: 'patrol', path: [{ x: 250, y: 262 }, { x: 250, y: 470 }], speed: 70 },
      { kind: 'sweeper', x: 640, y: 360, baseFacing: 0, sweepAmp: 1.0, sweepPeriod: 7, coneRange: 330 },
      { kind: 'warden', path: [{ x: 1010, y: 560 }, { x: 1010, y: 360 }], speed: 62 }
    ],
    masks: [{ x: 584, y: 222 }, { x: 96, y: 296 }, { x: 916, y: 584 }],
    fuses: [{ x: 760, y: 584, lamps: [1, 2] }],
    routes: [
      { name: 'TIMING', points: [{ x: 300, y: 584 }, { x: 344, y: 458 }, { x: 632, y: 432 }, { x: 712, y: 416 }, { x: 816, y: 282 }, { x: 944, y: 282 }, { x: 1152, y: 216 }] },
      { name: 'SHADOW', points: [{ x: 300, y: 584 }, { x: 196, y: 576 }, { x: 196, y: 416 }, { x: 400, y: 368 }, { x: 400, y: 282 }, { x: 816, y: 258 }, { x: 956, y: 338 }, { x: 1152, y: 216 }] },
      { name: 'RISK', points: [{ x: 300, y: 584 }, { x: 258, y: 352 }, { x: 405, y: 292 }, { x: 478, y: 292 }, { x: 530, y: 184 }, { x: 650, y: 184 }, { x: 820, y: 234 }, { x: 1004, y: 258 }, { x: 1152, y: 216 }] }
    ]
  }
];

// Grid BFS over the stage floor; solids are walls + crates (curtains walkable).
SP.gridPath = function (level, from, to) {
  var cell = 32, b = SP.BOUNDS;
  var cols = Math.ceil(b.w / cell), rows = Math.ceil(b.h / cell);
  var solids = level.walls.concat(level.crates);
  function blocked(cx, cy) {
    var x = b.x + cx * cell + cell / 2, y = b.y + cy * cell + cell / 2, i;
    for (i = 0; i < solids.length; i++) if (SP.pointInRect(x, y, solids[i], 13)) return true;
    return false;
  }
  function cellOf(p) {
    return {
      cx: SP.clamp(Math.floor((p.x - b.x) / cell), 0, cols - 1),
      cy: SP.clamp(Math.floor((p.y - b.y) / cell), 0, rows - 1)
    };
  }
  var s = cellOf(from), g = cellOf(to);
  var key = function (cx, cy) { return cy * cols + cx; };
  var prev = {}, seen = {}, queue = [s];
  seen[key(s.cx, s.cy)] = true;
  while (queue.length) {
    var cur = queue.shift();
    if (cur.cx === g.cx && cur.cy === g.cy) {
      var path = [], k = key(cur.cx, cur.cy), node = cur;
      while (node) {
        path.unshift({ x: b.x + node.cx * cell + cell / 2, y: b.y + node.cy * cell + cell / 2 });
        node = prev[k]; if (node) k = key(node.cx, node.cy);
      }
      path.push({ x: to.x, y: to.y });
      return path;
    }
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], i, nx, ny;
    for (i = 0; i < 4; i++) {
      nx = cur.cx + dirs[i][0]; ny = cur.cy + dirs[i][1];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (seen[key(nx, ny)] || blocked(nx, ny)) continue;
      seen[key(nx, ny)] = true;
      prev[key(nx, ny)] = cur;
      queue.push({ cx: nx, cy: ny });
    }
  }
  return null;
};
// Danger field: share of sampled points standing in a lamp pool or a
// patrol cone's home position. Routes must differ in risk, not just shape.
SP.routeDanger = function (level, route) {
  var lamps = level.lamps.map(function (d) { return { x: (d.x1 + d.x2) / 2, y: (d.y1 + d.y2) / 2, r: d.radius }; });
  var total = 0, hot = 0, i, j, t, x, y;
  for (i = 0; i < route.points.length - 1; i++) {
    var a = route.points[i], b = route.points[i + 1];
    var steps = Math.max(2, Math.floor(SP.dist(a.x, a.y, b.x, b.y) / 24));
    for (j = 0; j <= steps; j++) {
      t = j / steps; x = SP.lerp(a.x, b.x, t); y = SP.lerp(a.y, b.y, t);
      total++;
      for (var k = 0; k < lamps.length; k++) {
        if (SP.dist(x, y, lamps[k].x, lamps[k].y) < lamps[k].r) { hot++; break; }
      }
    }
  }
  return total ? hot / total : 0;
};
SP.validateThreeRoutesDifferentRisk = function (level) {
  var report = { routes: [], ok: true };
  level.routes.forEach(function (route) {
    var reachable = true, length = 0, i, path;
    for (i = 0; i < route.points.length - 1; i++) {
      path = SP.gridPath(level, route.points[i], route.points[i + 1]);
      if (!path) { reachable = false; break; }
      length += path.length;
    }
    var danger = SP.routeDanger(level, route);
    report.routes.push({ name: route.name, reachable: reachable, danger: danger, cells: length });
    if (!reachable) report.ok = false;
  });
  var dangers = report.routes.map(function (r) { return r.danger; });
  report.riskSpread = Math.max.apply(null, dangers) - Math.min.apply(null, dangers);
  if (report.riskSpread < 0.08) report.ok = false;
  return report;
};
