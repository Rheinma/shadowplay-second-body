// Rendering: saturated amber lamp pools on teal stage boards, plum
// backdrop, one pitch-black cast shadow as the darkest element.
// Colour stays saturated so every entity reads at a glance.
'use strict';
var SP = window.SP || (window.SP = {});

var poolStamp = null;
function makePoolStamp() {
  var c = document.createElement('canvas');
  c.width = c.height = 256;
  var g = c.getContext('2d');
  var grad = g.createRadialGradient(128, 128, 8, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,190,84,0.62)');
  grad.addColorStop(0.5, 'rgba(255,166,60,0.30)');
  grad.addColorStop(0.8, 'rgba(255,150,50,0.10)');
  grad.addColorStop(1, 'rgba(255,150,50,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return c;
}
function plate(ctx, x, y, text, size, fg, align) {
  ctx.font = '800 ' + size + 'px system-ui, sans-serif';
  var w = ctx.measureText(text).width;
  var px = align === 'center' ? x - w / 2 : x;
  ctx.fillStyle = 'rgba(6,14,20,0.82)';
  roundRect(ctx, px - 12, y - size - 6, w + 24, size + 20, 10);
  ctx.fill();
  ctx.fillStyle = fg || '#ffffff';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, px, y);
  return w + 24;
}
SP.plate = plate;
// YOU plate centre: in the alert shot it steps north-west so the
// plate never sits on the cast shadow / cone wedge behind the thief.
SP.youPlateCenter = function (G) {
  // Above the head, below the feet if the shadow reaches up; routes step east.
  if (G.shotName === 'routes') return { x: G.thief.x + 40, y: G.thief.y - 62 };
  if (G.shadow && Math.sin(G.shadow.angle) < -0.45)
    return { x: G.thief.x, y: G.thief.y + 66 };
  return { x: G.thief.x, y: G.thief.y - 62 };
};
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
SP.roundRect = roundRect;
// Screenshot-only callout: dark plate + leader line + dot. Never drawn in
// normal play (G.shotCallouts is set only by SP.applyShotState).
function callout(ctx, bx, by, tx, ty, text, size, fg) {
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(tx, ty, 5, 0, 7); ctx.fill();
  plate(ctx, bx, by, text, size || 28, fg || '#ffffff', 'center');
}
SP.callout = callout;
// Pure geometry for the validator: estimated plate rect (browser uses
// measureText; 0.62em/char is a conservative over-estimate for system-ui).
SP.plateRect = function (text, size, bx, by, align) {
  var w = text.length * size * 0.62 + 24;
  var x = align === 'center' ? bx - w / 2 : bx;
  return { x: x, y: by - size - 6, w: w, h: size + 20 };
};
SP.callout = callout;
// NEAR MISS badge: amber plate with a crimson border, sized to read
// beside the guard who was slipped, readable across the stage.
SP.nearMissBadgeCenter = function (G, guard) {
  var side = guard.x <= G.thief.x ? -118 : 118;
  var candidates = [
    { x: guard.x + side, y: guard.y + 42 },
    { x: guard.x, y: guard.y - 150 },
    { x: guard.x - side * 1.09, y: guard.y - 50 },
    { x: guard.x + side * 1.09, y: guard.y - 50 },
    { x: guard.x, y: guard.y + 66 }
  ];
  var best = null, bestCost = 1e9;
  candidates.forEach(function (c) {
    c.x = SP.clamp(c.x, 128, 1152);
    var rect = SP.plateRect('NEAR MISS', 24, c.x, c.y, 'center');
    var cost = 0;
    if (rect.y < 122 || rect.y + rect.h > 622 || rect.x < 48 || rect.x + rect.w > 1232) cost += 1000;
    if (G.shadow && G.shadow.tip &&
        G.shadow.tip.x >= rect.x - 12 && G.shadow.tip.x <= rect.x + rect.w + 12 &&
        G.shadow.tip.y >= rect.y - 12 && G.shadow.tip.y <= rect.y + rect.h + 12)
      cost += 600;
    if (Math.abs(c.x - G.thief.x) < 130 && Math.abs(c.y - G.thief.y) < 80)
      cost += 400;
    if (Math.abs(c.x - guard.x) < 110 && Math.abs(c.y - (guard.y - 94)) < 62)
      cost += 250;
    // Never sit on the guard's own body/feet.
    if (rect.x < guard.x + 34 && rect.x + rect.w > guard.x - 34 &&
        rect.y < guard.y + 40 && rect.y + rect.h > guard.y - 56)
      cost += 800;
    if (cost < bestCost) { bestCost = cost; best = c; }
  });
  return best;
};
function nearMissPlate(ctx, x, y) {
  var text = 'NEAR MISS', size = 24;
  ctx.font = '900 ' + size + 'px system-ui, sans-serif';
  var w = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(46,16,4,0.92)';
  roundRect(ctx, x - w / 2 - 14, y - size - 8, w + 28, size + 24, 10);
  ctx.fill();
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = 4;
  roundRect(ctx, x - w / 2 - 14, y - size - 8, w + 28, size + 24, 10);
  ctx.stroke();
  ctx.fillStyle = '#ffb703';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x - w / 2, y);
}
// Crimson danger vignette strength: 0 below detection 0.65, rising
// to full when any guard is alert or the meter is near full. Pure
// function of state so the validator can pin the threshold.
SP.dangerVignetteAlpha = function (G) {
  var det = G.detection ? G.detection.value : 0;
  var alert = (G.guards || []).some(function (g) { return g.state === 'alert'; });
  if (!alert && det < 0.65) return 0;
  return Math.min(1, 0.45 + Math.max(0, det - 0.65) * 1.6 + (alert ? 0.25 : 0));
};
// Micro screen-shake during an active alert chase only; frozen
// screenshot frames and calm play never shake.
SP.dangerShake = function (G) {
  if (G.frozen || G.mode !== 'play') return { x: 0, y: 0 };
  var alert = (G.guards || []).some(function (g) { return g.state === 'alert'; });
  if (!alert) return { x: 0, y: 0 };
  return { x: Math.sin(G.time * 71) * 2.5, y: Math.cos(G.time * 83) * 2 };
};
var vignetteStamp = null;
function drawDangerVignette(ctx, G) {
  var alpha = SP.dangerVignetteAlpha(G);
  if (alpha <= 0) return;
  if (!vignetteStamp) {
    vignetteStamp = document.createElement('canvas');
    vignetteStamp.width = 1280; vignetteStamp.height = 524;
    var g = vignetteStamp.getContext('2d');
    var grad = g.createRadialGradient(640, 262, 240, 640, 262, 760);
    grad.addColorStop(0, 'rgba(160,10,24,0)');
    grad.addColorStop(0.72, 'rgba(160,10,24,0.10)');
    grad.addColorStop(1, 'rgba(170,8,22,0.55)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 1280, 524);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  // Shot viewport y108-632; normal play stage floor y150-624.
  if (G.shotCamera) ctx.drawImage(vignetteStamp, 0, SP.SHOT_STAGE.y);
  else ctx.drawImage(vignetteStamp, 0, 150, 1280, 474);
  ctx.restore();
}

// Screenshot camera: shot states only. G.shotCamera
// is set by SP.applyShotState for the four frozen frames and
// cleared by SP.startAct when normal play resumes.
SP.SHOT_STAGE = { y: 108, h: 524 }; // y108..632, above the HUD strip
// Per-act set dressing: each act is a different place, not one room
// repainted. Floor palette, ambient tint and non-solid props
// (floor marks, rugs, footlights) change with the act.
SP.ACT_THEMES = [
  { name: 'rehearsal', floor: '#17384a', boards: 'rgba(6,22,34,0.55)',
    rug: 'rgba(43,96,118,0.36)', rugEdge: 'rgba(160,220,235,0.30)',
    wall: '#102733', ambient: 'rgba(90,170,200,0.05)', accent: '#9fd8e8',
    props: [{ kind: 'ladder', x: 44, y: 330, w: 26, h: 170 },
      { kind: 'tape', x: 452, y: 548, w: 54, h: 54 },
      { kind: 'tape', x: 1010, y: 548, w: 54, h: 54 }] },
  { name: 'prop-store', floor: '#3b3122', boards: 'rgba(24,17,8,0.55)',
    rug: 'rgba(96,84,44,0.38)', rugEdge: 'rgba(230,200,130,0.30)',
    wall: '#2a2115', ambient: 'rgba(220,170,90,0.06)', accent: '#e6c882',
    props: [{ kind: 'shelf', x: 56, y: 156, w: 300, h: 20 },
      { kind: 'rolls', x: 1196, y: 330, w: 34, h: 220 },
      { kind: 'shelf', x: 700, y: 156, w: 220, h: 20 }] },
  { name: 'opening-night', floor: '#33202e', boards: 'rgba(20,8,16,0.55)',
    rug: 'rgba(110,34,51,0.55)', rugEdge: 'rgba(255,199,64,0.45)',
    wall: '#24141f', ambient: 'rgba(255,120,120,0.05)', accent: '#ffc740',
    props: [{ kind: 'footlights', x: 70, y: 606, w: 180, h: 16 },
      { kind: 'footlights', x: 430, y: 606, w: 300, h: 16 },
      { kind: 'aisle', x: 180, y: 470, w: 90, h: 140 },
      { kind: 'footlights', x: 1040, y: 606, w: 180, h: 16 }] },
  { name: 'encore', floor: '#2c1d47', boards: 'rgba(14,7,30,0.55)',
    rug: 'rgba(75,42,110,0.50)', rugEdge: 'rgba(255,215,130,0.50)',
    wall: '#1d1233', ambient: 'rgba(170,120,255,0.06)', accent: '#ffd782',
    props: [{ kind: 'swag', x: 40, y: 152, w: 240, h: 30 },
      { kind: 'swag', x: 820, y: 152, w: 220, h: 30 },
      { kind: 'stars', x: 480, y: 560, w: 320, h: 44 }] },
  { name: 'catwalk', floor: '#12333a', boards: 'rgba(4,20,24,0.55)',
    rug: 'rgba(24,92,104,0.38)', rugEdge: 'rgba(140,240,220,0.35)',
    wall: '#0c242a', ambient: 'rgba(80,220,200,0.05)', accent: '#8cf0dc',
    props: [{ kind: 'ladder', x: 44, y: 330, w: 26, h: 170 },
      { kind: 'tape', x: 1010, y: 548, w: 54, h: 54 }] },
  { name: 'dressing-rooms', floor: '#3a2430', boards: 'rgba(24,10,18,0.55)',
    rug: 'rgba(118,62,88,0.42)', rugEdge: 'rgba(255,190,215,0.35)',
    wall: '#281722', ambient: 'rgba(255,150,190,0.05)', accent: '#ffbed7',
    props: [{ kind: 'shelf', x: 56, y: 156, w: 300, h: 20 },
      { kind: 'rolls', x: 1196, y: 330, w: 34, h: 220 }] },
  { name: 'orchestra-pit', floor: '#2e2a18', boards: 'rgba(18,16,6,0.55)',
    rug: 'rgba(112,96,36,0.42)', rugEdge: 'rgba(255,225,140,0.40)',
    wall: '#201d10', ambient: 'rgba(255,215,120,0.05)', accent: '#ffe18c',
    props: [{ kind: 'footlights', x: 70, y: 606, w: 180, h: 16 },
      { kind: 'aisle', x: 180, y: 470, w: 90, h: 140 },
      { kind: 'footlights', x: 1040, y: 606, w: 180, h: 16 }] },
  { name: 'grand-finale', floor: '#241436', boards: 'rgba(12,5,26,0.55)',
    rug: 'rgba(92,36,96,0.52)', rugEdge: 'rgba(255,215,130,0.55)',
    wall: '#180d28', ambient: 'rgba(210,140,255,0.06)', accent: '#ffd782',
    props: [{ kind: 'swag', x: 40, y: 152, w: 240, h: 30 },
      { kind: 'swag', x: 820, y: 152, w: 220, h: 30 },
      { kind: 'stars', x: 480, y: 560, w: 320, h: 44 }] }
];
function drawActThemeProps(ctx, theme) {
  theme.props.forEach(function (pr) {
    ctx.save();
    if (pr.kind === 'ladder') {
      ctx.strokeStyle = 'rgba(220,235,245,0.55)'; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(pr.x + 4, pr.y); ctx.lineTo(pr.x + 4, pr.y + pr.h);
      ctx.moveTo(pr.x + pr.w - 4, pr.y); ctx.lineTo(pr.x + pr.w - 4, pr.y + pr.h);
      ctx.stroke(); ctx.lineWidth = 4;
      for (var y = pr.y + 18; y < pr.y + pr.h; y += 30) {
        ctx.beginPath(); ctx.moveTo(pr.x + 4, y); ctx.lineTo(pr.x + pr.w - 4, y); ctx.stroke();
      }
    } else if (pr.kind === 'tape') {
      ctx.strokeStyle = 'rgba(255,240,180,0.65)'; ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x + pr.w, pr.y + pr.h);
      ctx.moveTo(pr.x + pr.w, pr.y); ctx.lineTo(pr.x, pr.y + pr.h);
      ctx.stroke();
    } else if (pr.kind === 'shelf') {
      ctx.fillStyle = 'rgba(122,84,44,0.85)'; ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
      ctx.fillStyle = 'rgba(240,220,180,0.75)';
      for (var x = pr.x + 14; x < pr.x + pr.w - 20; x += 44) ctx.fillRect(x, pr.y + 4, 26, 12);
    } else if (pr.kind === 'rolls') {
      for (var i = 0; i < 3; i++) {
        ctx.fillStyle = ['rgba(150,110,70,0.8)', 'rgba(110,130,120,0.8)', 'rgba(160,90,90,0.8)'][i];
        roundRect(ctx, pr.x + i * 11, pr.y, 9, pr.h, 4); ctx.fill();
      }
    } else if (pr.kind === 'footlights') {
      for (var fx = pr.x + 12; fx < pr.x + pr.w; fx += 52) {
        ctx.fillStyle = 'rgba(255,199,64,0.30)';
        ctx.beginPath(); ctx.arc(fx, pr.y + 8, 13, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffdf8a';
        ctx.beginPath(); ctx.arc(fx, pr.y + 8, 5, 0, 7); ctx.fill();
      }
    } else if (pr.kind === 'aisle') {
      ctx.fillStyle = 'rgba(140,36,54,0.45)'; ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
      ctx.strokeStyle = 'rgba(255,199,64,0.55)'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x, pr.y + pr.h);
      ctx.moveTo(pr.x + pr.w, pr.y); ctx.lineTo(pr.x + pr.w, pr.y + pr.h);
      ctx.stroke();
    } else if (pr.kind === 'swag') {
      ctx.fillStyle = 'rgba(91,33,64,0.92)';
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x + pr.w, pr.y);
      ctx.quadraticCurveTo(pr.x + pr.w / 2, pr.y + pr.h * 2.1, pr.x, pr.y);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,215,130,0.65)'; ctx.lineWidth = 4; ctx.stroke();
    } else if (pr.kind === 'stars') {
      ctx.fillStyle = 'rgba(255,215,130,0.55)';
      for (var sx = pr.x + 16; sx < pr.x + pr.w; sx += 54) {
        var sy = pr.y + 12 + ((sx * 7) % 22);
        ctx.beginPath();
        ctx.moveTo(sx, sy - 9); ctx.lineTo(sx + 3, sy - 3); ctx.lineTo(sx + 9, sy - 3);
        ctx.lineTo(sx + 4, sy + 2); ctx.lineTo(sx + 6, sy + 9); ctx.lineTo(sx, sy + 4);
        ctx.lineTo(sx - 6, sy + 9); ctx.lineTo(sx - 4, sy + 2); ctx.lineTo(sx - 9, sy - 3);
        ctx.lineTo(sx - 3, sy - 3); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  });
}
SP.worldToScreen = function (G, x, y) {
  var c = G.shotCamera;
  if (!c) return { x: x, y: y };
  return { x: (x - c.cx) * c.scale, y: SP.SHOT_STAGE.y + (y - c.cy) * c.scale };
};
SP.screenRect = function (G, r) {
  var c = G.shotCamera, p = SP.worldToScreen(G, r.x, r.y);
  var s = c ? c.scale : 1;
  return { x: p.x, y: p.y, w: r.w * s, h: r.h * s };
};
SP.applyShotCamera = function (ctx, G) {
  var c = G.shotCamera;
  var shake = SP.dangerShake(G);
  ctx.beginPath(); ctx.rect(0, SP.SHOT_STAGE.y, 1280, SP.SHOT_STAGE.h); ctx.clip();
  ctx.translate(shake.x, SP.SHOT_STAGE.y + shake.y);
  ctx.scale(c.scale, c.scale);
  ctx.translate(-c.cx, -c.cy);
};

SP.renderStage = function (ctx, G) {
  var level = G.level, b = SP.BOUNDS, i, cam = G.shotCamera;
  // Paint the full frame first: bands no layer owns (caption band
  // y115-150, HUD gap) must not keep menu-overlay residue — the menu
  // title band is repainted every frame in normal play.
  ctx.fillStyle = '#0b1c26';
  ctx.fillRect(0, 0, 1280, 720);
  if (!poolStamp) poolStamp = makePoolStamp();
  var banner = G.shotBanner || 'YOUR SHADOW IS A SECOND BODY';
  var rng = SP.seededRandom(700 + G.actIndex);
  if (cam) {
    // One-line banner: hook left, caption legend right, same baseline.
    ctx.fillStyle = '#2c1a38';
    ctx.fillRect(0, 64, 1280, 44);
    ctx.fillStyle = 'rgba(255,220,150,0.75)';
    // Decorative stars stay left of x760: the right-aligned caption
    // keeps 100% clean contrast.
    for (i = 0; i < 30; i++) {
      var csx = rng() * 740, csy = 68 + rng() * 34;
      ctx.beginPath(); ctx.arc(csx, csy, 1.6, 0, 7); ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.font = '900 ' + (banner.length > 30 ? 32 : 36) + 'px system-ui, sans-serif';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(10,6,16,0.9)';
    ctx.strokeText(banner, 24, 97);
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(banner, 24, 97);
    if (G.shotCaption) {
      ctx.textAlign = 'right';
      ctx.font = '700 20px system-ui, sans-serif';
      ctx.fillStyle = '#cfe3ee';
      ctx.fillText(G.shotCaption, 1256, 95);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = '#ffc740';
    ctx.fillRect(0, 106, 1280, 2);
  } else {
    // Thin hook strip (48px): the map, not the banner, dominates the frame.
    // Per-shot banner text; the dead band y115-150 below it carries a
    // per-shot caption/legend instead of sitting empty.
    ctx.fillStyle = '#2c1a38';
    ctx.fillRect(0, 64, 1280, 48);
    ctx.fillStyle = 'rgba(255,220,150,0.75)';
    for (i = 0; i < 30; i++) {
      var sx = rng() * 1280, sy = 70 + rng() * 36;
      ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, 7); ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.font = '900 ' + (banner.length > 30 ? 38 : 42) + 'px system-ui, sans-serif';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(10,6,16,0.9)';
    ctx.strokeText(banner, 620, 101);
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(banner, 620, 101);
    ctx.fillStyle = '#ffc740';
    ctx.fillRect(0, 112, 1280, 3);
    if (G.shotCaption) {
      ctx.fillStyle = '#14222e';
      ctx.fillRect(0, 115, 1280, 35);
      ctx.fillStyle = '#cfe3ee';
      ctx.font = '700 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(G.shotCaption, 640, 139);
      ctx.textAlign = 'left';
    }
    // Side curtains (shot camera crops inside the stage; no swags).
    drawCurtainSwag(ctx, 0); drawCurtainSwag(ctx, 1280);
  }
  // Stage floor: teal boards. Shot mode draws the same world through
  // the camera transform, clipped to the taller stage viewport.
  if (cam) { ctx.save(); SP.applyShotCamera(ctx, G); }
  else { var shake = SP.dangerShake(G); ctx.save(); ctx.translate(shake.x, shake.y); }
  var visW = cam ? 1280 / cam.scale : 1280;
  var visH = cam ? SP.SHOT_STAGE.h / cam.scale : 570;
  var floorX = cam ? cam.cx - 8 : 0;
  var floorY = cam ? cam.cy - 8 : 150;
  var theme = SP.ACT_THEMES[G.actIndex] || SP.ACT_THEMES[0];
  // Back wall above / around the stage floor, themed per act.
  ctx.fillStyle = theme.wall;
  ctx.fillRect(floorX, floorY, visW + (cam ? 16 : 0), visH + (cam ? 16 : 0));
  ctx.fillStyle = theme.floor;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = theme.ambient;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = theme.boards;
  ctx.lineWidth = 2;
  for (i = 0; i < 15; i++) {
    ctx.beginPath(); ctx.moveTo(floorX, 150 + i * 38);
    ctx.lineTo(floorX + visW + (cam ? 16 : 0), 150 + i * 38); ctx.stroke();
  }
  rng = SP.seededRandom(3100 + G.actIndex);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  for (i = 0; i < 60; i++) {
    var fx = rng() * 1280, fy = 156 + rng() * 550;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 34 + rng() * 50, fy); ctx.stroke();
  }
  // Painted stage rug + centre mark: the set reads as a theatre, not a grid.
  ctx.fillStyle = theme.rug;
  roundRect(ctx, 330, 250, 620, 300, 26); ctx.fill();
  ctx.strokeStyle = theme.rugEdge; ctx.lineWidth = 4;
  roundRect(ctx, 346, 266, 588, 268, 20); ctx.stroke();
  ctx.beginPath(); ctx.arc(640, 400, 74, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#0d2c30'; ctx.lineWidth = 6;
  ctx.strokeRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6);
  ctx.save();
  ctx.beginPath();
  // Everything stage-bound (pools, cones, shadows, routes) clips to
  // the stage floor itself: nothing leaks past the edge into the back
  // wall or HUD, in normal play or shots.
  ctx.rect(b.x, b.y, b.w, b.h);
  ctx.clip();
  drawActThemeProps(ctx, theme);
  // Wall-clipped lamp pools over a deepened floor (stage-lighting.js):
  // cover occludes light, so darkness behind a crate reads as safe.
  SP.drawStageLighting(ctx, G, poolStamp);
  // Vision cones clipped by cover, then the pitch-black cast shadow ON
  // TOP of the cone: the shadow crossing yellow is the hook, so it must
  // stay black there — only the exposed tip segment turns red.
  G.guards.forEach(function (guard) { drawVisionCone(ctx, G, guard); });
  drawPatrolPaths(ctx, G);
  SP.drawGuardFootstepRipples(ctx, G);
  drawDecoyShadows(ctx, G);
  drawCastShadow(ctx, G);
  // Route plan sits UNDER entities: dashed lines never cross the player
  // or the EXIT plate, which is drawn last (topmost).
  if (G.showRoutes) drawRouteMap(ctx, G);
  drawFuseCables(ctx, G);
  level.masks.forEach(function (mask, idx) {
    if (!G.masksTaken[idx]) drawGoldMask(ctx, mask.x, mask.y, G.time);
  });
  level.curtains.forEach(function (c) { drawCurtain(ctx, c); });
  level.crates.forEach(function (c) { drawCrate(ctx, c); });
  (G.fuses || []).forEach(function (fuse) { drawFuseSwitch(ctx, fuse); });
  level.walls.forEach(function (w) { drawWall(ctx, w); });
  G.lamps.forEach(function (lamp) { drawStageLamp(ctx, lamp, G.time); });
  // Room names (non-solid labels): each act reads as a set of rooms.
  // Drawn after curtains, crates, walls and lamp rails, so no
  // solid or rail ever strikes through a room name.
  (level.rooms || []).forEach(function (room) {
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
    ctx.strokeRect(room.x, room.y, room.w, room.h);
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    // Opaque backing so a lamp rail / patrol dotted line behind the
    // word cannot strike through the letters.
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    ctx.fillRect(room.x + 6, room.y + 8,
      ctx.measureText(room.name).width + 10, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.fillText(room.name, room.x + 10, room.y + 28);
  });
  drawPebbles(ctx, G);
  G.guards.forEach(function (guard) { drawGuard(ctx, G, guard); });
  (G.puppets || []).forEach(function (puppet) { drawPuppet(ctx, G, puppet); });
  drawThief(ctx, G);
  drawExitDoor(ctx, G);
  if (!cam) {
    if (G.showRoutes) drawRouteLabels(ctx, G);
    // The old YOUR SHADOW leader is retired: screenshot callouts
    // explain the shadow, and normal play keeps the stage uncluttered.
    if (G.shotCallouts) G.shotCallouts.forEach(function (c) {
      callout(ctx, c.bx, c.by, c.tx, c.ty, c.text, c.size, c.fg);
    });
  }
  ctx.restore(); // inner floor clip
  if (!cam) ctx.restore(); // normal-play shake translate
  // Crimson danger edge inside the stage viewport, under the
  // screen-space callouts so plates stay crisp.
  drawDangerVignette(ctx, G);
  if (cam) {
    ctx.restore(); // camera transform
    // Screen-space plates over the zoomed world: route labels and
    // shot callouts keep readable type and hand-placed positions;
    // leader targets are world points mapped through the camera.
    ctx.save();
    ctx.beginPath(); ctx.rect(0, SP.SHOT_STAGE.y, 1280, SP.SHOT_STAGE.h); ctx.clip();
    if (G.showRoutes) drawRouteLabels(ctx, G);
    if (G.shotCallouts) G.shotCallouts.forEach(function (c) {
      var t = SP.worldToScreen(G, c.tx, c.ty);
      callout(ctx, c.bx, c.by, t.x, t.y, c.text, c.size, c.fg);
    });
    ctx.restore();
  }
  // Live annotations draw after the stage clip: no plate is cut off.
  // Annotation plates are display-space (see SP.annotationPlates), so
  // in shot mode they are clipped to the stage viewport, not scaled.
  if (G.showAnnotations && G.mode === 'play') {
    if (cam) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, SP.SHOT_STAGE.y, 1280, SP.SHOT_STAGE.h); ctx.clip();
      drawAnnotations(ctx, G);
      ctx.restore();
    } else drawAnnotations(ctx, G);
  }
};
function drawCurtainSwag(ctx, edgeX) {
  var dir = edgeX === 0 ? 1 : -1, i;
  ctx.fillStyle = '#5b2140';
  ctx.beginPath();
  ctx.moveTo(edgeX, 64);
  ctx.lineTo(edgeX + dir * 92, 64);
  ctx.quadraticCurveTo(edgeX + dir * 30, 150, edgeX, 196);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 4;
  for (i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(edgeX + dir * i * 22, 64);
    ctx.quadraticCurveTo(edgeX + dir * i * 8, 140, edgeX + dir * 4, 190);
    ctx.stroke();
  }
}
function drawPatrolPaths(ctx, G) {
  // Learnable patrols are drawn: dotted circuit + waypoint dots.
  G.guards.forEach(function (guard) {
    if (!guard.path || guard.path.length < 2) return;
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3;
    ctx.setLineDash([3, 10]);
    ctx.beginPath();
    guard.path.forEach(function (p, i) { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
    ctx.stroke();
    guard.path.forEach(function (p) {
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill();
    });
  });
}
function drawCastShadow(ctx, G) {
  var shadow = G.shadow, thief = G.thief;
  ctx.beginPath();
  shadow.points.forEach(function (p, i) { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
  ctx.closePath();
  ctx.fillStyle = shadow.dark ? 'rgba(4,8,12,0.42)' : 'rgba(2,5,9,0.94)';
  ctx.fill();
  if (shadow.dark) return;
  // Head-and-shoulders silhouette at the tip: a second body.
  if (shadow.length > 75) {
    var ca = Math.cos(shadow.angle), sa = Math.sin(shadow.angle);
    ctx.fillStyle = 'rgba(2,5,9,0.94)';
    ctx.beginPath();
    ctx.ellipse(thief.x + ca * (shadow.length - 36),
      thief.y + sa * (shadow.length - 36), 15, 27, shadow.angle, 0, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(thief.x + ca * (shadow.length - 12),
      thief.y + sa * (shadow.length - 12), 13, 12, shadow.angle, 0, 7);
    ctx.fill();
  }
  // Graded red: the stretch of shadow actually inside a cone, softly
  // tinted (alpha deepens toward the tip) — no beaded worm. A small eye
  // marks the tip when a guard is catching it.
  G.guards.forEach(function (guard) {
    if (guard.cause !== 'shadow' || guard.meter <= 0.02) return;
    var steps = 40, i, t, x, y, firstHot = null, lastHot = null;
    for (i = 0; i <= steps; i++) {
      t = i / steps;
      x = thief.x + Math.cos(shadow.angle) * shadow.length * t;
      y = thief.y + Math.sin(shadow.angle) * shadow.length * t;
      if (SP.pointInVisionCone(guard, x, y, G.level)) {
        if (firstHot === null) firstHot = t;
        lastHot = t;
      }
    }
    if (firstHot === null) return;
    ctx.lineCap = 'round';
    for (i = 0; i < 24; i++) {
      var t0 = firstHot + (lastHot - firstHot) * i / 24,
          t1 = firstHot + (lastHot - firstHot) * (i + 1) / 24;
      ctx.strokeStyle = 'rgba(230,57,70,' + (0.28 + 0.38 * t1).toFixed(2) + ')';
      ctx.lineWidth = 30 - 14 * t0;
      ctx.beginPath();
      ctx.moveTo(thief.x + Math.cos(shadow.angle) * shadow.length * t0,
                 thief.y + Math.sin(shadow.angle) * shadow.length * t0);
      ctx.lineTo(thief.x + Math.cos(shadow.angle) * shadow.length * t1,
                 thief.y + Math.sin(shadow.angle) * shadow.length * t1);
      ctx.stroke();
    }
    var tip = shadow.tip;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c1121f'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#c1121f';
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 4.5, 0, 7); ctx.fill();
  });
}
function drawVisionCone(ctx, G, guard) {
  var pts = SP.castGuardVisionConeClippedByWalls(guard, G.level);
  ctx.beginPath();
  pts.forEach(function (p, i) { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
  ctx.closePath();
  var heat = guard.meter;
  var grad = ctx.createRadialGradient(guard.x, guard.y, 12,
    guard.x, guard.y, guard.coneRange || 300);
  var core = heat > 0.22 ? '255,190,70' : '255,228,94';
  grad.addColorStop(0, 'rgba(' + core + ',0.78)');
  grad.addColorStop(1, 'rgba(' + core + ',0.34)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = heat > 0.22 ? 'rgba(230,57,70,0.95)' : 'rgba(255,224,120,0.8)';
  ctx.lineWidth = 2 + heat * 7; // cone edge thickens as detection rises
  ctx.stroke();
}
function drawExitDoor(ctx, G) {
  var e = G.level.exit, pulse = 0.5 + 0.5 * Math.sin(G.time * 3);
  ctx.fillStyle = 'rgba(255,199,64,' + (0.16 + pulse * 0.12) + ')';
  ctx.beginPath(); ctx.arc(e.x, e.y, 62, 0, 7); ctx.fill();
  ctx.fillStyle = '#123a3f';
  roundRect(ctx, e.x - 34, e.y - 52, 68, 104, 8); ctx.fill();
  ctx.strokeStyle = '#ffc740'; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = '#ffc740';
  ctx.beginPath(); ctx.arc(e.x + 20, e.y + 4, 6, 0, 7); ctx.fill();
  plate(ctx, e.x, e.y + 96, 'EXIT', 48, '#ffd98a', 'center');
  // Gold objective diamond.
  ctx.save();
  ctx.translate(e.x - 62, e.y - 30 - pulse * 6);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffc740';
  ctx.fillRect(-11, -11, 22, 22);
  ctx.restore();
}
function drawGoldMask(ctx, x, y, time) {
  var bob = Math.sin(time * 2.4 + x) * 3;
  ctx.fillStyle = 'rgba(255,199,64,0.3)';
  ctx.beginPath(); ctx.arc(x, y + bob, 30, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.ellipse(x, y + bob, 23, 18, 0, Math.PI, 0);
  ctx.quadraticCurveTo(x + 12, y + 13 + bob, x, y + 9 + bob);
  ctx.quadraticCurveTo(x - 12, y + 13 + bob, x - 19, y + bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#2c1a38';
  ctx.beginPath(); ctx.ellipse(x - 7, y - 3 + bob, 4.2, 2.8, -0.3, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 7, y - 3 + bob, 4.2, 2.8, 0.3, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 19, y - 2 + bob); ctx.lineTo(x - 27, y + 6 + bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 19, y - 2 + bob); ctx.lineTo(x + 27, y + 6 + bob); ctx.stroke();
}
function drawCurtain(ctx, c) {
  ctx.fillStyle = 'rgba(91,33,64,0.94)';
  ctx.fillRect(c.x, c.y, c.w, c.h);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 3;
  var vertical = c.h > c.w, i, n = Math.floor((vertical ? c.w : c.h) / 7);
  for (i = 1; i < n; i++) {
    ctx.beginPath();
    if (vertical) { ctx.moveTo(c.x + i * 7, c.y); ctx.lineTo(c.x + i * 7, c.y + c.h); }
    else { ctx.moveTo(c.x, c.y + i * 7); ctx.lineTo(c.x + c.w, c.y + i * 7); }
    ctx.stroke();
  }
  ctx.strokeStyle = '#2c1220'; ctx.lineWidth = 3;
  ctx.strokeRect(c.x, c.y, c.w, c.h);
}
function drawCrate(ctx, c) {
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(c.x + 3, c.y + c.h, c.w, 6);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(c.x, c.y, c.w, c.h);
  ctx.fillStyle = '#a06a3c';
  ctx.fillRect(c.x, c.y, c.w, 9);
  ctx.strokeStyle = 'rgba(60,36,16,0.8)'; ctx.lineWidth = 3;
  ctx.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
  ctx.beginPath();
  ctx.moveTo(c.x + 3, c.y + 3); ctx.lineTo(c.x + c.w - 3, c.y + c.h - 3);
  ctx.moveTo(c.x + c.w - 3, c.y + 3); ctx.lineTo(c.x + 3, c.y + c.h - 3);
  ctx.stroke();
}
function drawWall(ctx, w) {
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(w.x + 3, w.y + w.h, w.w, 6);
  ctx.fillStyle = '#33506b';
  ctx.fillRect(w.x, w.y, w.w, w.h);
  ctx.fillStyle = '#4a7096';
  ctx.fillRect(w.x, w.y, w.w, 8);
  ctx.strokeStyle = 'rgba(16,32,48,0.75)'; ctx.lineWidth = 2;
  var y, x;
  for (y = w.y + 26; y < w.y + w.h; y += 26) {
    ctx.beginPath(); ctx.moveTo(w.x, y); ctx.lineTo(w.x + w.w, y); ctx.stroke();
  }
  for (x = w.x + 34; x < w.x + w.w; x += 34) {
    ctx.beginPath(); ctx.moveTo(x, w.y); ctx.lineTo(x, w.y + w.h); ctx.stroke();
  }
  ctx.strokeStyle = '#16283c'; ctx.lineWidth = 3;
  ctx.strokeRect(w.x, w.y, w.w, w.h);
}
function drawStageLamp(ctx, lamp, time) {
  ctx.strokeStyle = 'rgba(220,230,240,0.55)'; ctx.lineWidth = 4;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(lamp.x1, lamp.y1 - 34); ctx.lineTo(lamp.x2, lamp.y2 - 34); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#dfe9f2'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y - 34); ctx.lineTo(lamp.x, lamp.y - 12); ctx.stroke();
  ctx.fillStyle = '#22303e';
  roundRect(ctx, lamp.x - 17, lamp.y - 16, 34, 14, 4); ctx.fill();
  if (lamp.lit) {
    ctx.fillStyle = '#ffcf6e';
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y + 4, 15, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,207,110,0.85)'; ctx.lineWidth = 3;
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4 + time * 0.4;
      ctx.beginPath();
      ctx.moveTo(lamp.x + Math.cos(a) * 21, lamp.y + 4 + Math.sin(a) * 21);
      ctx.lineTo(lamp.x + Math.cos(a) * 29, lamp.y + 4 + Math.sin(a) * 29);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#5a6672';
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y + 4, 14, 0, 7); ctx.fill();
    ctx.strokeStyle = '#39434d'; ctx.lineWidth = 3; ctx.stroke();
    // Crossed dead filament, readable even when the smoke is faint.
    ctx.strokeStyle = '#ff9f43'; ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(lamp.x - 7, lamp.y - 3); ctx.lineTo(lamp.x + 7, lamp.y + 11);
    ctx.moveTo(lamp.x + 7, lamp.y - 3); ctx.lineTo(lamp.x - 7, lamp.y + 11);
    ctx.stroke();
    // Smoke curling from the doused lamp.
    ctx.fillStyle = 'rgba(200,212,222,0.72)';
    for (var j = 0; j < 4; j++) {
      var sy = lamp.y - 14 - j * 17 - (time * 22 + j * 9) % 12;
      ctx.beginPath();
      ctx.arc(lamp.x + Math.sin(time * 2 + j * 1.7) * 7, sy, 8 + j * 3.4, 0, 7);
      ctx.fill();
    }
  }
}
function drawPebbles(ctx, G) {
  G.pebbles.forEach(function (p) {
    if (!p.landed) {
      var x = SP.lerp(p.x0, p.x, p.t), y = SP.lerp(p.y0, p.y, p.t) - Math.sin(p.t * Math.PI) * 46;
      ctx.fillStyle = '#e8eef4';
      ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
      ctx.strokeStyle = '#5a6672'; ctx.lineWidth = 2; ctx.stroke();
    } else {
      for (var i = 0; i < 3; i++) {
        var r = 18 + p.ringFor * 130 - i * 34;
        if (r < 6) continue;
        ctx.strokeStyle = 'rgba(255,255,255,' + Math.max(0, 0.75 - p.ringFor * 0.45 - i * 0.18) + ')';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
      }
    }
  });
  var noise = SP.thiefNoiseRadius(G.thief);
  if (noise > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3;
    ctx.setLineDash([7, 9]);
    ctx.beginPath(); ctx.arc(G.thief.x, G.thief.y, noise, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
}
// Thin circuit line from each fuse switch to the lamp(s) it controls,
// under entities, so the linked circuit reads without a callout.
function drawFuseCables(ctx, G) {
  (G.fuses || []).forEach(function (fuse) {
    ctx.strokeStyle = fuse.on ? 'rgba(255,183,71,0.52)' : 'rgba(123,241,211,0.82)';
    ctx.lineWidth = fuse.on ? 3 : 4; ctx.setLineDash([7, 7]);
    fuse.lamps.forEach(function (idx) {
      var lamp = G.lamps[idx];
      if (!lamp) return;
      ctx.beginPath(); ctx.moveTo(fuse.x, fuse.y - 20);
      ctx.lineTo(lamp.x, lamp.y + 10); ctx.stroke();
    });
    ctx.setLineDash([]);
  });
}
function drawFuseSwitch(ctx, fuse) {
  ctx.fillStyle = '#17212b';
  SP.roundRect(ctx, fuse.x - 24, fuse.y - 34, 48, 58, 8); ctx.fill();
  ctx.strokeStyle = fuse.on ? '#ffc740' : '#7bf1d3'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fuse.x, fuse.y + 14);
  ctx.lineTo(fuse.x + (fuse.on ? 14 : -14), fuse.y - 18);
  ctx.stroke();
  ctx.fillStyle = fuse.on ? '#ffc740' : '#7bf1d3';
  ctx.beginPath(); ctx.arc(fuse.x + (fuse.on ? 14 : -14), fuse.y - 18, 8, 0, 7); ctx.fill();
  plate(ctx, fuse.x, fuse.y - 52, fuse.on ? 'FUSE ON' : 'FUSE OFF', 20,
    fuse.on ? '#ffd98a' : '#7bf1d3', 'center');
}
function drawGuard(ctx, G, guard) {
  var x = guard.x, y = guard.y;
  // Dotted stimulus line: what the guard is reacting to.
  if ((guard.state === 'suspicious' || guard.state === 'investigate') && guard.stimulus) {
    ctx.strokeStyle = 'rgba(255,89,100,0.85)'; ctx.lineWidth = 3.4;
    ctx.setLineDash([4, 9]);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(guard.stimulus.x, guard.stimulus.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Upright puppet figure, ~72px tall: cap brim points along facing,
  // navy uniform + gold buttons read as a guard across the stage.
  var fx = Math.cos(guard.facing), fy = Math.sin(guard.facing);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 30, 26, 9, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#101c28'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 9, y + 12); ctx.lineTo(x - 11, y + 30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 9, y + 12); ctx.lineTo(x + 11, y + 30); ctx.stroke();
  // Sweeper: plum uniform + a spotlight lens in the facing hand, so the
  // third guard kind reads as a different kind across the stage.
  ctx.fillStyle = guard.kind === 'sweeper' ? '#6d28a8' : guard.kind === 'warden' ? '#0f766e' : '#274690';
  ctx.beginPath();
  ctx.moveTo(x - 22, y + 16); ctx.lineTo(x - 17, y - 18);
  ctx.quadraticCurveTo(x, y - 28, x + 17, y - 18);
  ctx.lineTo(x + 22, y + 16); ctx.quadraticCurveTo(x, y + 24, x - 22, y + 16);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.fillStyle = '#ffc740';
  [-8, 2, 12].forEach(function (dy) { ctx.beginPath(); ctx.arc(x, y + dy, 3.2, 0, 7); ctx.fill(); });
  ctx.strokeStyle = guard.kind === 'warden' ? '#0f766e' : '#274690'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(x - 18, y - 12); ctx.lineTo(x - 27, y + 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 18, y - 12); ctx.lineTo(x + 27, y + 10); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(x + fx * 5, y - 34 + fy * 3, 15, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = '#16283c';
  ctx.beginPath(); ctx.ellipse(x + fx * 5, y - 44 + fy * 3, 16, 9, 0, Math.PI, 0); ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + fx * 17, y - 38 + fy * 10, 12, 5, guard.facing, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffc740';
  ctx.beginPath(); ctx.arc(x + fx * 5, y - 47 + fy * 3, 3.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#2c1a38';
  ctx.beginPath(); ctx.arc(x + fx * 11 - fy * 5, y - 35 + fy * 8, 2.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + fx * 11 + fy * 5, y - 35 + fy * 8, 2.2, 0, 7); ctx.fill();
  if (guard.kind === 'sweeper') {
    // Pedestal base (it never walks) + spotlight lens facing the cone.
    ctx.fillStyle = '#3b1a4d';
    ctx.beginPath(); ctx.ellipse(x, y + 32, 30, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf6e';
    ctx.beginPath(); ctx.arc(x + fx * 30, y + fy * 12, 10, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7a5210'; ctx.lineWidth = 3; ctx.stroke();
    if (!guard.glyph && guard.cautionFor <= 0) plate(ctx, x, y - 58, 'SWEEPER', 20, '#e9d5ff', 'center');
  }
  if (guard.kind === 'warden') {
    // Listener warden: emerald coat, ear ring at hearing scale, word label.
    ctx.strokeStyle = 'rgba(45,212,191,0.35)'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.arc(x, y, 74, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#99f6e4'; ctx.lineWidth = 3;
    [10, 16].forEach(function (r) {
      ctx.beginPath(); ctx.arc(x + 18, y - 34, r, -0.9, 0.9); ctx.stroke();
    });
    if (guard.glyph) plate(ctx, x, y + 60, 'WARDEN', 20, '#99f6e4', 'center');
    else if (guard.cautionFor <= 0) plate(ctx, x, y - 58, 'WARDEN', 20, '#99f6e4', 'center');
  }
  if (guard.kind === 'lamp-bearer') {
    ctx.strokeStyle = '#f2c49b'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x + 24, y + 6); ctx.lineTo(x + 36, y + 14); ctx.stroke();
    ctx.fillStyle = 'rgba(255,207,110,0.35)';
    ctx.beginPath(); ctx.arc(x + 40, y + 18, 22, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf6e';
    ctx.beginPath(); ctx.arc(x + 40, y + 18, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7a5210'; ctx.lineWidth = 3; ctx.stroke();
  }
  // ? / ! disc: shape-coded, huge, never colour alone. A cooled
  // near-miss guard shows the badge alone, not a stale ? beside it.
  var showGlyph = guard.glyph &&
    !(guard.nearMissBadgeFor > 0 && guard.state !== 'alert' && guard.meter < 0.42);
  if (showGlyph) {
    // Keep the whole disc + cause icon inside the stage floor even
    // when the guard stands near the top edge (alert shot west guard).
    var gy = Math.max(y - 94, SP.BOUNDS.y + 40);
    gy = Math.min(gy, SP.BOUNDS.y + SP.BOUNDS.h - 40);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, gy, 34, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e63946'; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = '#c1121f';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(guard.glyph === 'lamp' || guard.glyph === 'ear' ? '?' : guard.glyph, x, gy + 20);
    drawCauseGlyph(ctx, guard, Math.min(x + 58, SP.BOUNDS.x + SP.BOUNDS.w - 20), Math.max(gy - 26, SP.BOUNDS.y + 20));
  }
  // Caution ring whenever wary; only the word label yields to badge/glyph.
  if (guard.cautionFor > 0) {
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(x, y + 30, 34, 12, 0, 0, 7); ctx.stroke();
  }
  if (guard.nearMissBadgeFor > 0) {
    var badgeAt = SP.nearMissBadgeCenter(G, guard);
    nearMissPlate(ctx, badgeAt.x, badgeAt.y);
  } else if (!guard.glyph && guard.cautionFor > 0) {
    plate(ctx, x, y - 58, 'CAUTION', 24, '#ffb703', 'center');
  }
  if (guard.state === 'relight' && guard.relightFor > 0) {
    ctx.strokeStyle = '#ffc740'; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, guard.relightFor / 2.4));
    ctx.stroke();
  }
}
SP.causeGlyphKind = function (guard) {
  if (guard.cause === 'decoy') return 'decoy';
  if (guard.cause === 'shadow') return 'shadow';
  if (guard.cause === 'noise') return 'noise';
  if (guard.state === 'relight') return 'relight';
  return 'body';
};
function drawCauseGlyph(ctx, guard, x, y) {
  ctx.fillStyle = 'rgba(6,14,20,0.88)';
  ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#ffffff';
  if (guard.cause === 'decoy') {
    // Solid stick-puppet silhouette: a paper decoy, never the body eye.
    ctx.fillStyle = '#ffb35c'; ctx.strokeStyle = '#ffb35c';
    ctx.beginPath(); ctx.arc(x, y - 7, 4.5, 0, 7); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 6); ctx.lineTo(x - 3, y - 2);
    ctx.lineTo(x + 3, y - 2); ctx.lineTo(x + 6, y + 6);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x, y + 12); ctx.stroke();
  } else if (guard.cause === 'shadow') {
    // Little shadow silhouette.
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 8); ctx.lineTo(x + 9, y + 2); ctx.lineTo(x + 9, y + 9); ctx.lineTo(x - 8, y + 11);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 7, y - 3, 4.6, 0, 7); ctx.fill();
  } else if (guard.cause === 'noise') {
    ctx.lineWidth = 2.8;
    [5, 9, 13].forEach(function (r) {
      ctx.beginPath(); ctx.arc(x - 5, y, r, -0.9, 0.9); ctx.stroke();
    });
  } else if (guard.state === 'relight') {
    ctx.fillStyle = '#ffcf6e';
    ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
  } else {
    // Eye: body seen.
    ctx.beginPath(); ctx.ellipse(x, y, 10, 6, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill();
  }
}

// Decoy shadow: warm hatched outline, deliberately unlike the thief's
// pitch-black shadow — the player must tell bait from body
// across the stage. Dark stub when the puppet stands out of lamplight.
function drawDecoyShadows(ctx, G) {
  (G.puppets || []).forEach(function (puppet) {
    var shadow = puppet.shadow;
    if (!shadow) return;
    ctx.save();
    ctx.beginPath();
    shadow.points.forEach(function (pt, i) { i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y); });
    ctx.closePath();
    // Warm dark wayang silhouette: a body shape, never planks.
    ctx.fillStyle = shadow.dark ? 'rgba(255,170,80,0.14)' : 'rgba(22,12,6,0.88)';
    ctx.fill();
    ctx.clip();
    if (!shadow.dark) {
      var ca = Math.cos(shadow.angle), sa = Math.sin(shadow.angle);
      var px = -sa, py = ca;
      // Head-and-shoulders at the tip, matching the thief's shadow.
      if (shadow.length > 75) {
        ctx.fillStyle = 'rgba(22,12,6,0.9)';
        ctx.beginPath();
        ctx.ellipse(puppet.x + ca * (shadow.length - 34),
          puppet.y + sa * (shadow.length - 34), 14, 25, shadow.angle, 0, 7);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(puppet.x + ca * (shadow.length - 11),
          puppet.y + sa * (shadow.length - 11), 12, 11, shadow.angle, 0, 7);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.beginPath();
    shadow.points.forEach(function (pt, i) { i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y); });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(40,18,4,0.85)'; ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = '#ffb35c'; ctx.lineWidth = 4.5;
    ctx.stroke();
  });
}
// Paper puppet silhouette on a stick: cream cut-out, stitched edge,
// painted eyes. Nobody inside it — that is the point.
function drawPuppet(ctx, G, puppet) {
  var x = puppet.x, y = puppet.y;
  ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.lineTo(x, y + 38); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 38, 24, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f3e3c2';
  ctx.beginPath();
  ctx.moveTo(x - 22, y + 20); ctx.lineTo(x - 15, y - 18);
  ctx.quadraticCurveTo(x, y - 28, x + 15, y - 18);
  ctx.lineTo(x + 22, y + 20); ctx.quadraticCurveTo(x, y + 27, x - 22, y + 20);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 3; ctx.stroke();
  ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(138,106,59,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 17, y + 16); ctx.lineTo(x - 11, y - 14);
  ctx.quadraticCurveTo(x, y - 22, x + 11, y - 14);
  ctx.lineTo(x + 17, y + 16);
  ctx.stroke();
  ctx.fillStyle = '#f3e3c2';
  ctx.beginPath(); ctx.arc(x, y - 34, 16, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#2c1a38';
  ctx.beginPath(); ctx.arc(x - 5, y - 36, 2.6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 5, y - 36, 2.6, 0, 7); ctx.fill();
  ctx.strokeStyle = '#b3543f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 6, y - 27); ctx.quadraticCurveTo(x, y - 23, x + 6, y - 27); ctx.stroke();
}
function drawThief(ctx, G) {
  var t = G.thief;
  // "YOU" marker: a gold ring at the feet always, plus a label in
  // screenshots / when the thief is lit and full-colour (where the figure
  // could otherwise read as an NPC).
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(t.x, t.y + 30, 34, 12, 0, 0, 7); ctx.stroke();
  if ((G.shotName || t.lit) && !G.showAnnotations) { var youAt = SP.youPlateCenter(G); plate(ctx, youAt.x, youAt.y, 'YOU', 28, '#ffd98a', 'center'); };
  var fx = Math.cos(t.facing), fy = Math.sin(t.facing);
  var squash = t.crouching ? 0.8 : 1;
  // Red scarf trail — the one accent that survives darkness.
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  var back = t.facing + Math.PI;
  ctx.beginPath();
  ctx.moveTo(t.x + Math.cos(back) * 10, t.y - 22 + Math.sin(back) * 6);
  ctx.quadraticCurveTo(
    t.x + Math.cos(back) * 34 + Math.sin(G.time * 6) * 5, t.y - 16 + Math.sin(back) * 18,
    t.x + Math.cos(back) * 50 + Math.sin(G.time * 6 + 1) * 8, t.y - 8 + Math.sin(back) * 30);
  ctx.stroke();
  ctx.save();
  ctx.translate(t.x, t.y + 30);
  ctx.scale(1, squash);
  ctx.translate(-t.x, -(t.y + 30));
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(t.x, t.y + 30, 25, 9, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#0d141c'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(t.x - 8, t.y + 12); ctx.lineTo(t.x - 10, t.y + 30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(t.x + 8, t.y + 12); ctx.lineTo(t.x + 10, t.y + 30); ctx.stroke();
  // Cloak: ink silhouette in darkness, full teal colour in lamplight.
  ctx.fillStyle = t.lit ? '#2a9d8f' : '#070d13';
  ctx.beginPath();
  ctx.moveTo(t.x - 23, t.y + 18); ctx.lineTo(t.x - 16, t.y - 20);
  ctx.quadraticCurveTo(t.x, t.y - 30, t.x + 16, t.y - 20);
  ctx.lineTo(t.x + 23, t.y + 18); ctx.quadraticCurveTo(t.x, t.y + 27, t.x - 23, t.y + 18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.8; ctx.stroke();
  // Hood + face, offset toward facing so direction reads at a glance.
  ctx.fillStyle = t.lit ? '#5b2140' : '#070d13';
  ctx.beginPath(); ctx.arc(t.x + fx * 4, t.y - 36 + fy * 3, 17, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2; ctx.stroke();
  if (t.lit) {
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.arc(t.x + fx * 8, t.y - 34 + fy * 5, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#2c1a38';
    ctx.beginPath(); ctx.arc(t.x + fx * 12 - fy * 4, t.y - 36 + fy * 5, 2.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(t.x + fx * 12 + fy * 4, t.y - 36 + fy * 5, 2.2, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(t.x + fx * 10 - fy * 5, t.y - 37 + fy * 5, 3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(t.x + fx * 10 + fy * 5, t.y - 37 + fy * 5, 3, 0, 7); ctx.fill();
  }
  // Scarf band at the neck.
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(t.x - 13, t.y - 20); ctx.quadraticCurveTo(t.x, t.y - 14, t.x + 13, t.y - 20); ctx.stroke();
  ctx.restore();
}
// In-game annotation mode (H): the same callout language as screenshots,
// but live — targets are the nearest lamp / guard to the thief
// right now, placed clear of bodies and plates.
SP.annotationPlates = function (G) {
  var cam = G.shotCamera;
  var topMin = cam ? 152 : 210; // plate baseline floor, display px
  function D(x, y) { return SP.worldToScreen(G, x, y); }
  var cands = [];
  var shotTexts = (G.shotCallouts || []).map(function (c) { return c.text; });
  function add(text, bx, by, tx, ty, fg) {
    // Suppress duplicates of shot callouts, including the decoy
    // alias (shot 'DECOY = ?' already explains 'DECOY SHADOW').
    if (shotTexts.some(function (t) {
      return t.indexOf(text) === 0 ||
        (text.indexOf('DECOY') === 0 && t.indexOf('DECOY') === 0);
    })) return;
    cands.push({ text: text, bx: bx, by: by, tx: tx, ty: ty, size: 24, fg: fg });
  }
  var lamp = null, ld = 1e9;
  G.lamps.forEach(function (l) {
    var d = SP.dist(G.thief.x, G.thief.y, l.x, l.y);
    if (d < ld) { ld = d; lamp = l; }
  });
  if (lamp) {
    var lp = D(lamp.x, lamp.y), lt = D(lamp.x, lamp.y - 20);
    add(lamp.lit ? 'MOVING LAMP' : 'DOUSED LAMP',
      lp.x, Math.max(topMin, lp.y - 110), lt.x, lt.y, '#ffd98a');
  }
  var guard = null, gd = 1e9;
  G.guards.forEach(function (g) {
    var d = SP.dist(G.thief.x, G.thief.y, g.x, g.y);
    if (d < gd) { gd = d; guard = g; }
  });
  if (guard) {
    var gp = D(guard.x, guard.y), gt = D(guard.x, guard.y - 70);
    add(guard.glyph ? 'GUARD ' + guard.glyph :
        (guard.cautionFor > 0 ? 'GUARD · CAUTION' : 'GUARD'),
      gp.x, Math.max(topMin, gp.y - 150), gt.x, gt.y, '#ffffff');
  }
  var tp = D(G.thief.x, G.thief.y), tt = D(G.thief.x, G.thief.y - 40);
  add('YOU — HIDE BODY + SHADOW', tp.x, Math.max(topMin, tp.y - 110),
    tt.x, tt.y, '#ffd98a');
  (G.puppets || []).forEach(function (puppet) {
    var pp = D(puppet.x, puppet.y), pt = D(puppet.x, puppet.y - 52);
    add('PUPPET (Q)', Math.min(1120, pp.x + 180),
      Math.max(topMin, pp.y - 120), pt.x, pt.y, '#ffb35c');
    if (puppet.shadow && !puppet.shadow.dark) {
      var tip = D(puppet.shadow.tip.x, puppet.shadow.tip.y);
      add('DECOY SHADOW', tip.x, Math.max(topMin, tip.y - 90), tip.x, tip.y, '#ffb35c');
    }
  });
  var bodies = [SP.screenRect(G, { x: G.thief.x - 30, y: G.thief.y - 56, w: 60, h: 92 })];
  G.guards.forEach(function (g) {
    bodies.push(SP.screenRect(G, { x: g.x - 30, y: g.y - 84, w: 60, h: 134 }));
  });
  (G.puppets || []).forEach(function (p) {
    bodies.push(SP.screenRect(G, { x: p.x - 26, y: p.y - 54, w: 52, h: 96 }));
  });
  function hit(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  // Screenshot callouts already on screen are obstacles, not returned.
  // In the routes shot the route labels are obstacles too, so H plates
  // never land on TIMING / SHADOW / RISK.
  var placed = (G.shotCallouts || []).map(function (c) {
    return { text: c.text, rect: SP.plateRect(c.text, c.size, c.bx, c.by, 'center') };
  });
  if (cam && G.showRoutes) {
    SP.routeLabelLayout(G).forEach(function (l) {
      placed.push({ text: l.text, rect: l.rect });
    });
  }
  // Entity plates/discs annotations must never cover: EXIT plate,
  // ?/! bubbles (with cause disc), untaken gold masks. Display-space
  // rects, so this de-collides in normal play and shot mode alike.
  placed.push({ text: 'EXIT', rect: SP.screenRect(G,
    { x: G.level.exit.x - 67, y: G.level.exit.y + 42, w: 134, h: 72 }) });
  G.guards.forEach(function (g) {
    if (g.glyph) placed.push({ text: 'glyph', rect: SP.screenRect(G,
      { x: g.x - 34, y: g.y - 130, w: 94, h: 68 }) });
  });
  G.level.masks.forEach(function (mask, idx) {
    if (!G.masksTaken[idx]) placed.push({ text: 'mask', rect: SP.screenRect(G,
      { x: mask.x - 30, y: mask.y - 30, w: 60, h: 60 }) });
  });
  var shotCount = placed.length;
  cands.forEach(function (c) {
    var offsets = [[0,0],[0,-54],[0,54],[-150,0],[150,0],[-150,-54],[150,-54],
      [-150,54],[150,54],[0,-108],[0,108],[-300,0],[300,0],[-300,-54],[300,-54],
      [-300,54],[300,54],[0,-162],[0,162],[-450,0],[450,0],[-450,-54],[450,-54],
      [-450,54],[450,54],[-450,-108],[450,-108],[-450,108],[450,108],
      [0,-216],[0,216],[-600,0],[600,0]];
    for (var i = 0; i < offsets.length; i++) {
      var bx = SP.clamp(c.bx + offsets[i][0], 170, 1110);
      var by = SP.clamp(c.by + offsets[i][1], cam ? 150 : 196, cam ? 610 : 606);
      var rect = SP.plateRect(c.text, c.size, bx, by, 'center');
      if (rect.x < 8 || rect.x + rect.w > 1272) continue;
      var bad = bodies.some(function (b) { return hit(rect, b); }) ||
        placed.some(function (p) { return hit(rect, p.rect); });
      if (!bad) { c.bx = bx; c.by = by; c.rect = rect; placed.push(c); return; }
    }
    c.rect = SP.plateRect(c.text, c.size, c.bx, c.by, 'center');
    placed.push(c);
  });
  return placed.slice(shotCount);
};
function drawAnnotations(ctx, G) {
  SP.annotationPlates(G).forEach(function (c) {
    callout(ctx, c.bx, c.by, c.tx, c.ty, c.text, c.size, c.fg);
  });
}
function pointAlongRoute(points, fraction) {
  var total = 0, i, seg;
  for (i = 0; i < points.length - 1; i++) total += SP.dist(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y);
  var want = total * fraction;
  for (i = 0; i < points.length - 1; i++) {
    seg = SP.dist(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y);
    if (want <= seg) {
      var t = seg ? want / seg : 0;
      return { x: SP.lerp(points[i].x, points[i + 1].x, t), y: SP.lerp(points[i].y, points[i + 1].y, t) };
    }
    want -= seg;
  }
  return points[points.length - 1];
}
function drawRouteMap(ctx, G) {
  // Bright dashed route lines under entities, stopping at the exit
  // door. Labels are drawn separately, on top, by drawRouteLabels.
  ctx.fillStyle = 'rgba(5,12,18,0.28)';
  ctx.fillRect(0, 150, 1280, 570);
  var colors = ['#7bf1d3', '#ffffff', '#ffc740'];
  G.level.routes.forEach(function (route, idx) {
    // Lines stop at the exit door's edge, never under the door/plate.
    var pts = route.points.slice();
    var last = pts[pts.length - 1], prev = pts[pts.length - 2];
    var dl = SP.dist(prev.x, prev.y, last.x, last.y) || 1;
    var stop = Math.max(0, dl - 84);
    pts[pts.length - 1] = { x: prev.x + (last.x - prev.x) * stop / dl,
      y: prev.y + (last.y - prev.y) * stop / dl };
    // All three routes equally bright and wide, in shots too: the
    // choice between them is the content, fading two hides it.
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(2,6,10,0.9)';
    ctx.lineWidth = 13; ctx.setLineDash([16, 12]);
    ctx.beginPath();
    pts.forEach(function (p, i) { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
    ctx.stroke();
    ctx.strokeStyle = colors[idx]; ctx.lineWidth = 8;
    ctx.beginPath();
    pts.forEach(function (p, i) { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
}
// Pure route-label layout, display-space like the annotations.
// Normal play: labels offset from their own route line. The
// routes frame uses fixed display positions instead.
SP.routeLabelLayout = function (G) {
  var colors = ['#7bf1d3', '#ffffff', '#ffc740'];
  var cam = G.shotCamera;
  var labelAt = cam ? {
    TIMING: { x: 415, y: 575 }, SHADOW: { x: 105, y: 360 }, RISK: { x: 795, y: 164 }
  } : null;
  var frac = cam ?
    { TIMING: 0.45, SHADOW: 0.162, RISK: 0.575 } :
    { TIMING: 0.45, SHADOW: 0.55, RISK: 0.58 };
  return G.level.routes.map(function (route, idx) {
    var anchorW = pointAlongRoute(route.points, frac[route.name] || 0.4);
    var anchor = SP.worldToScreen(G, anchorW.x, anchorW.y);
    // Normal play: offset from its route, nudged clear of walls/crates.
    var lab = labelAt ? labelAt[route.name] : null;
    if (!lab) {
      var solids = G.level.walls.concat(G.level.crates);
      var offsets = [[0, -64], [0, 72], [-150, 0], [150, 0], [-150, -64],
        [150, -64], [-150, 72], [150, 72], [0, -128], [0, 136]];
      lab = { x: anchor.x, y: anchor.y - 64 };
      for (var oi = 0; oi < offsets.length; oi++) {
        var cand = { x: SP.clamp(anchor.x + offsets[oi][0], 110, 1170),
          y: SP.clamp(anchor.y + offsets[oi][1], 196, 606) };
        var rect = SP.plateRect(route.name, 36, cand.x, cand.y, 'center');
        if (!solids.some(function (r) {
          return rect.x < r.x + r.w && rect.x + rect.w > r.x &&
            rect.y < r.y + r.h && rect.y + rect.h > r.y;
        })) { lab = cand; break; }
      }
    }
    return {
      text: route.name, bx: lab.x, by: lab.y, tx: anchor.x, ty: anchor.y,
      size: 36, fg: colors[idx],
      rect: SP.plateRect(route.name, 36, lab.x, lab.y, 'center')
    };
  });
};
function drawRouteLabels(ctx, G) {
  SP.routeLabelLayout(G).forEach(function (l) {
    callout(ctx, l.bx, l.by, l.tx, l.ty, l.text, l.size, l.fg);
  });
}
