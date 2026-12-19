// HUD: one primary threat signal. The detection cluster (label verbatim
// matching shadowDetectionMeter, huge %, thick bar, ?/! shape)
// is the one signal the player must never have to hunt for.
'use strict';
var SP = window.SP || (window.SP = {});

function fmtTime(sec) {
  var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ':' + (s < 10 ? '0' : '') + s;
}
// HUD exclusion zones are reserved first: the whole strip y>=632 is HUD
// only. Spawn, exit, routes, masks and bodies live above it;
// the stage floor ends where the HUD strip begins.
SP.HUD_PANELS = [
  { x: 20, y: 632, w: 452, h: 80 },
  { x: 488, y: 632, w: 398, h: 80 },
  { x: 902, y: 632, w: 358, h: 80 }
];

// Pure centre-HUD layout (panel x488..886): every segment stays inside
// 12px padding (x500..874) even for the longest caution string.
SP.centreHudSegments = function (G, caution) {
  // Tidy 3-row control grid, two columns, 12px padding (x500..874):
  // tools / movement / act helpers. Sprint and standard C crouch are
  // always visible (Backspace alternative in menu/help/README); active movement state highlights in place.
  var segs = [
    { text: 'CLICK=PEBBLE ' + G.thief.pebbles, x: 500, y: 656, align: 'left', fg: '#ffffff' },
    { text: 'Q=PUPPET ' + G.puppetsLeft, x: 874, y: 656, align: 'right',
      fg: G.puppetsLeft > 0 ? '#ffb35c' : '#8fa3b0' },
    { text: 'SHIFT=SPRINT', x: 500, y: 680, align: 'left',
      fg: G.thief.sprinting ? '#ffd166' : '#cfe3ee' },
    { text: 'C=CROUCH', x: 874, y: 680, align: 'right',
      fg: G.thief.crouching ? '#7bf1d3' : '#cfe3ee' }
  ];
  if (caution > 0) {
    segs.push({ text: 'CAUTION ' + fmtTime(caution) + ' · WARY', x: 500, y: 704, align: 'left', fg: '#ffb703' });
    segs.push({ text: 'E=DOUSE', x: 874, y: 704, align: 'right', fg: '#ffd98a' });
  } else {
    segs.push({ text: fmtTime(G.actTime) + ' · E=DOUSE', x: 500, y: 704, align: 'left',
      fg: G.dousable ? '#ffd98a' : '#cfe3ee' });
    segs.push({ text: 'TAB=PLAN · H=NOTES', x: 874, y: 704, align: 'right', fg: '#cfe3ee' });
  }
  return segs;
};
SP.renderHud = function (ctx, G) {
  // Top bar.
  ctx.fillStyle = '#0b1c26';
  ctx.fillRect(0, 0, 1280, 64);
  ctx.fillStyle = '#ffc740';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SHADOWPLAY', 22, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText(G.level.name, 300, 42);
  // Campaign progress strip: past acts gold, current solid, later outlined.
  var numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  ctx.textAlign = 'center';
  numerals.forEach(function (num, ai) {
    var bx = 678 + ai * 30;
    ctx.fillStyle = ai === G.actIndex ? '#ffc740' :
      ai < G.actIndex ? 'rgba(255,199,64,0.24)' : 'rgba(255,255,255,0.06)';
    SP.roundRect(ctx, bx, 17, 26, 30, 6); ctx.fill();
    ctx.strokeStyle = ai <= G.actIndex ? '#ffc740' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = ai === G.actIndex ? '#0b1c26' :
      ai < G.actIndex ? '#ffd98a' : '#8fa3b0';
    ctx.font = '900 ' + (num.length > 2 ? 13 : 16) + 'px system-ui, sans-serif';
    ctx.fillText(num, bx + 13, 38);
  });
  ctx.fillStyle = '#ffd98a';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('REACH THE EXIT UNSEEN', 1258, 42);
  ctx.textAlign = 'left';

  // Detection cluster in the reserved strip: label 24px, value 44px,
  // meter 28px thick. The ?/! itself lives on the guard (entity state);
  // this is the compact exact aggregate of the same value.
  var det = G.detection;
  var label = det.cause === 'body' ? 'BODY DETECTION' :
    det.cause === 'noise' ? 'NOISE DETECTION' :
    det.cause === 'decoy' ? 'DECOY SUSPICION' : 'SHADOW DETECTION';
  var pct = Math.round(det.value * 100);
  ctx.fillStyle = 'rgba(6,14,20,0.92)';
  SP.roundRect(ctx, 20, 632, 452, 80, 14); ctx.fill();
  ctx.strokeStyle = det.value > 0.22 ? '#e63946' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = det.value > 0.22 ? 4 : 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(label, 40, 666);
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillStyle = det.value > 0.66 ? '#ff5964' : '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(pct + '%', 452, 670);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  SP.roundRect(ctx, 40, 678, 412, 28, 8); ctx.fill();
  if (det.value > 0.01) {
    ctx.fillStyle = det.value > 0.66 ? '#e63946' : '#ffb703';
    SP.roundRect(ctx, 40, 678, Math.max(20, 412 * det.value), 28, 8); ctx.fill();
  }
  ctx.fillStyle = 'rgba(6,14,20,0.8)';
  for (var i = 1; i < 4; i++) ctx.fillRect(40 + 103 * i - 2, 678, 4, 28);

  // Centre strip: tools the player actually has, plus caution state.
  var caution = 0;
  G.guards.forEach(function (g) { caution = Math.max(caution, g.cautionFor || 0); });
  ctx.fillStyle = 'rgba(6,14,20,0.92)';
  SP.roundRect(ctx, 488, 632, 398, 80, 14); ctx.fill();
  ctx.strokeStyle = caution > 0 ? '#ffb703' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = caution > 0 ? 4 : 2;
  ctx.stroke();
  // Three tidy rows, 12px panel padding, right column right-aligned
  // to x=874 so nothing sits flush on the panel edge.
  SP.centreHudSegments(G, caution).forEach(function (seg) {
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillStyle = seg.fg;
    ctx.textAlign = seg.align;
    ctx.fillText(seg.text, seg.x, seg.y);
  });
  ctx.textAlign = 'left';
  // Right strip: masks + honest scope.
  var masks = G.masksTaken.filter(Boolean).length;
  ctx.fillStyle = 'rgba(6,14,20,0.92)';
  SP.roundRect(ctx, 902, 632, 358, 80, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffc740';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('MASKS ' + masks + '/3', 924, 668);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('8 ACTS · 24 ROUTES · 4 GUARD TYPES', 924, 698);

  // World-anchored plates below follow the shot camera when one is
  // active (clipped to the stage viewport); normal play is identity.
  if (G.shotCamera) { ctx.save(); SP.applyShotCamera(ctx, G); }
  // Puppet feedback sits near the thief and queues behind the act
  // teach toast (main.js/sim.mjs hold puppetMsgFor while toastFor > 0),
  // so the two plates never render on top of each other.
  if (!G.shotCamera && G.puppetMsgFor > 0 && G.mode === 'play' && !G.showAnnotations && G.toastFor <= 0) {
    SP.plate(ctx, SP.clamp(G.thief.x, 300, 980), Math.max(196, G.thief.y - 96),
      G.puppetMsg, 24, '#ffb35c', 'center');
  } else if (G.mode === 'play' && !G.shotName && !G.showAnnotations &&
      G.puppetsLeft > 0 && G.thief.lit && G.toastFor <= 0 &&
      (G.actIndex > 0 || G.guards.some(function (g) {
        return SP.dist(g.x, g.y, G.thief.x, G.thief.y) < 380;
      }))) {
    // Act I teaches Q in context: lit, with a guard near enough to bait.
    SP.plate(ctx, SP.clamp(G.thief.x, 340, 940), Math.max(196, G.thief.y - 96),
      '[Q] PUPPET', 24, '#ffb35c', 'center');
  }
  var nearFuse = !G.shotCamera && G.mode === 'play' ? SP.nearestFuse(G.thief, G.fuses) : null;
  if (nearFuse) {
    SP.plate(ctx, nearFuse.x, nearFuse.y - 86, 'E — FUSE SWITCH', 28, '#7bf1d3', 'center');
  } else if (!G.shotCamera && G.dousable && G.mode === 'play') {
    SP.plate(ctx, G.dousable.x, G.dousable.y - 58, 'E — DOUSE LAMP', 32, '#ffd98a', 'center');
  }
  // The teach toast hides while annotations are on: it would sit on
  // top of the live callout plates.
  if (G.toastFor > 0 && G.mode === 'play' && !G.showAnnotations) {
    SP.plate(ctx, 640, 196, G.level.teach, 28, '#ffffff', 'center');
  }
  if (G.shotCamera) ctx.restore();
};
// Compact debrief panel for the shot camera only (screen px): a card
// over empty south-west floor, level and shadow visible around it.
// Normal-play debrief keeps the full veil + panel below, unchanged.
SP.SHOT_DEBRIEF_PANEL = { x: 24, y: 468, w: 412, h: 148 };
SP.MENU_CARDS = SP.LEVELS.map(function (level, i) {
  return { x: 92 + (i % 4) * 282, y: 500 + Math.floor(i / 4) * 82, w: 252, h: 68, act: i };
});
SP.menuCardAt = function (x, y) {
  for (var i = 0; i < SP.MENU_CARDS.length; i++) {
    var c = SP.MENU_CARDS[i];
    if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return c.act;
  }
  return -1;
};
SP.renderOverlay = function (ctx, G) {
  if (G.mode === 'debrief' && G.shotCamera) {
    // Shot debrief: no veil, no modal — one compact card with the
    // same grade/stats the normal debrief reports, level visible.
    var sgrade = G.stats.bodySeen === 0 && G.stats.shadowSeen === 0 ? 'GHOST' :
      G.stats.bodySeen === 0 ? 'SHADOW' : 'SPOTTED';
    var p = SP.SHOT_DEBRIEF_PANEL;
    ctx.fillStyle = 'rgba(5,12,18,0.88)';
    SP.roundRect(ctx, p.x, p.y, p.w, p.h, 16); ctx.fill();
    ctx.strokeStyle = '#ffc740'; ctx.lineWidth = 3; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd98a';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText((G.actIndex >= SP.LEVELS.length - 1 ? 'CURTAIN CALL — ' : 'ACT CLEAR — ') + sgrade,
      p.x + 20, p.y + 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('Shadow seen ' + G.stats.shadowSeen + '  ·  YOU seen ' + G.stats.bodySeen,
      p.x + 20, p.y + 76);
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText('Fooled ' + (G.stats.fooled || 0) + '  ·  Near misses ' + (G.stats.nearMiss || 0) + '  ·  Masks ' +
      G.masksTaken.filter(Boolean).length + '/3  ·  Time ' + fmtTime(G.actTime),
      p.x + 20, p.y + 106);
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffd98a';
    ctx.fillText('▶ ' + sgrade + ' — ' + (sgrade === 'GHOST' ? 'never seen at all' :
      sgrade === 'SHADOW' ? 'only the shadow was seen' : 'your body was seen'),
      p.x + 20, p.y + 134);
    ctx.textAlign = 'left';
    return;
  }
  // Debrief is a light veil (0.45) so the stage — and the shadow that
  // earned the grade — stays visible; menu/caught stay at 0.78.
  ctx.fillStyle = 'rgba(5,12,18,' + (G.mode === 'debrief' ? '0.45' : G.mode === 'menu' ? '0.90' : '0.78') + ')';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  if (G.mode === 'menu') {
    ctx.fillStyle = '#ffd98a';
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.fillText('SHADOWPLAY', 640, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 36px system-ui, sans-serif';
    ctx.fillText('Every stage lamp throws your shadow ahead of you.', 640, 248);
    ctx.fillText('Hide your body — your shadow still betrays you.', 640, 294);
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3ee';
    ctx.fillText('WASD / arrows move · Backspace/C crouch (short shadow) · Shift sprint (loud)', 640, 348);
    ctx.fillText('E douse lamp / work fuse switch · Click throw pebble · Tab plan · H notes', 640, 386);
    ctx.fillText('Q plant a paper puppet — its shadow draws guards, never alerts them', 640, 424);
    ctx.fillText('Shadow in a cone earns a ? — a lit body earns a !. Reach the EXIT unseen.', 640, 462);
    // Act select: eight cards, best rank + masks from local storage.
    SP.MENU_CARDS.forEach(function (card, i) {
      var selected = (G.menuAct || 0) === i;
      ctx.fillStyle = selected ? 'rgba(255,199,64,0.92)' : 'rgba(10,24,34,0.88)';
      SP.roundRect(ctx, card.x, card.y, card.w, card.h, 12); ctx.fill();
      ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = selected ? 4 : 2; ctx.stroke();
      ctx.fillStyle = selected ? '#231600' : '#ffffff';
      ctx.textAlign = 'left';
      var cardTitle = SP.LEVELS[i].name.replace('ACT ', '').replace(' — THE ', ' — ');
      var titleSize = 21;
      ctx.font = '900 ' + titleSize + 'px system-ui, sans-serif';
      while (titleSize > 15 && ctx.measureText(cardTitle).width > card.w - 28) {
        titleSize--;
        ctx.font = '900 ' + titleSize + 'px system-ui, sans-serif';
      }
      ctx.fillText(cardTitle, card.x + 14, card.y + 28);
      var best = (G.bestRanks || {})[i];
      ctx.font = '700 19px system-ui, sans-serif';
      ctx.fillText(best ? 'Best ' + best.rank + ' · Masks ' + best.masks + '/3' : 'Not cleared yet',
        card.x + 14, card.y + 54);
    });
    ctx.textAlign = 'center';
    // Opaque backing so the hint never collides with the HUD strip
    // showing through behind the menu.
    ctx.fillStyle = 'rgba(5,12,18,0.94)';
    SP.roundRect(ctx, 250, 656, 780, 44, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd98a'; ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('1-8 / arrows / click card to select · click again or Enter to start', 640, 686);
  } else if (G.mode === 'pause') {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 320);
    ctx.font = '700 32px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3ee';
    ctx.fillText('Click / Enter / P / Esc resume · R restart act · B act menu · M ' + (SP.audio.muted ? 'unmute' : 'mute'), 640, 392);
  } else if (G.mode === 'caught') {
    ctx.fillStyle = '#ff5964';
    ctx.font = '900 76px system-ui, sans-serif';
    ctx.fillText('CAUGHT IN THE LIGHT', 640, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 36px system-ui, sans-serif';
    ctx.fillText('Your shadow gave you away ' + G.stats.shadowSeen +
      (G.stats.shadowSeen === 1 ? ' time' : ' times') + ' this act.', 640, 372);
    drawButton(ctx, 640, 486, 'TRY THE ACT AGAIN  (R)');
    ctx.fillStyle = '#cfe3ee'; ctx.font = '700 28px system-ui, sans-serif';
    ctx.fillText('B — back to the act menu', 640, 556);
  } else if (G.mode === 'debrief') {
    var grade = G.stats.bodySeen === 0 && G.stats.shadowSeen === 0 ? 'GHOST' :
      G.stats.bodySeen === 0 ? 'SHADOW' : 'SPOTTED';
    // Smaller, left-aligned title: clear of the exit door (x1152) and
    // of the thief standing at it.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(5,12,18,0.72)';
    SP.roundRect(ctx, 62, 150, 700, 390, 18); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText(G.actIndex >= SP.LEVELS.length - 1 ? 'CURTAIN CALL — ' + grade : 'ACT CLEAR — ' + grade, 90, 210);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 36px system-ui, sans-serif';
    ctx.fillText('Time ' + fmtTime(G.actTime) + ' · Masks ' + G.masksTaken.filter(Boolean).length + '/3', 90, 278);
    ctx.fillText('Times your shadow was seen: ' + G.stats.shadowSeen, 90, 326);
    ctx.fillText('Times YOU were seen: ' + G.stats.bodySeen, 90, 374);
    ctx.fillStyle = '#ffb35c';
    ctx.fillText('Guards fooled: ' + (G.stats.fooled || 0) + ' · Near misses: ' + (G.stats.nearMiss || 0), 90, 420);
    var result = G.actResult || SP.actRank(G);
    ctx.fillStyle = '#ffd98a';
    ctx.fillText('Act rank ' + result.rank + (G.actIndex >= SP.LEVELS.length - 1 ?
      ' · Campaign ' + SP.campaignRank(G.campaign.filter(Boolean)) : ''), 90, 462);
    // Grade ladder: what each grade means, current grade highlighted.
    ctx.font = '700 28px system-ui, sans-serif';
    var ladder = [
      ['GHOST', 'never seen at all'],
      ['SHADOW', 'only the shadow was seen'],
      ['SPOTTED', 'your body was seen']
    ];
    ladder.forEach(function (row, i) {
      var y = 492 + i * 26;
      ctx.fillStyle = row[0] === grade ? '#ffd98a' : '#cfe3ee';
      ctx.fillText((row[0] === grade ? '▶ ' : '    ') + row[0] + ' — ' + row[1], 90, y);
    });
    ctx.textAlign = 'center';
    drawButton(ctx, 640, 596, G.actIndex >= SP.LEVELS.length - 1 ? 'PLAY AGAIN' : 'NEXT ACT  (Enter)');
    ctx.fillStyle = '#cfe3ee'; ctx.font = '700 24px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('B — act menu', 1240, 608);
    ctx.textAlign = 'center';
  }
  ctx.textAlign = 'left';
};
function drawButton(ctx, cx, cy, text) {
  ctx.font = '900 36px system-ui, sans-serif';
  var w = ctx.measureText(text).width + 64;
  ctx.fillStyle = '#ffc740';
  SP.roundRect(ctx, cx - w / 2, cy - 42, w, 72, 14); ctx.fill();
  ctx.fillStyle = '#231600';
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, cy + 8);
  ctx.textAlign = 'left';
}
