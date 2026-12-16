// HUD: one primary threat signal. The detection cluster (label verbatim
// matching shadowDetectionMeter, huge %, thick bar, ?/! shape) is the
// loudest element; everything else is corner-anchored and de-emphasised.
// Triple-coded detection: fill proportion + glyph shape + cone thickening.
'use strict';
var SP = window.SP || (window.SP = {});

function fmtTime(sec) {
  var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ':' + (s < 10 ? '0' : '') + s;
}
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
  ctx.fillStyle = '#ffd98a';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('REACH THE EXIT UNSEEN', 1258, 42);
  ctx.textAlign = 'left';

  // Detection cluster, bottom-left: label + value bigger than label + bar.
  var det = G.detection;
  var label = det.cause === 'body' ? 'BODY DETECTION' :
    det.cause === 'noise' ? 'NOISE DETECTION' : 'SHADOW DETECTION';
  var pct = Math.round(det.value * 100);
  ctx.fillStyle = 'rgba(6,14,20,0.86)';
  SP.roundRect(ctx, 20, 596, 452, 108, 14); ctx.fill();
  ctx.strokeStyle = det.value > 0.22 ? '#e63946' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = det.value > 0.22 ? 4 : 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText(label, 40, 634);
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillStyle = det.value > 0.66 ? '#ff5964' : '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(pct + '%', 452, 640);
  ctx.textAlign = 'left';
  // Thick meter bar with segment ticks: readable as a proportion, no text.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  SP.roundRect(ctx, 40, 652, 412, 32, 8); ctx.fill();
  if (det.value > 0.01) {
    ctx.fillStyle = det.value > 0.66 ? '#e63946' : '#ffb703';
    SP.roundRect(ctx, 40, 652, Math.max(20, 412 * det.value), 32, 8); ctx.fill();
  }
  ctx.fillStyle = 'rgba(6,14,20,0.8)';
  for (var i = 1; i < 4; i++) ctx.fillRect(40 + 103 * i - 2, 652, 4, 32);
  // ? / ! shape beside the value.
  if (det.value > 0.22) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(492, 650, 30, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e63946'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#c1121f';
    ctx.font = '900 50px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(det.value > 0.82 ? '!' : '?', 492, 668);
    ctx.textAlign = 'left';
  }

  // Bottom-right: masks, pebbles, timer, scope strip, controls.
  var masks = G.masksTaken.filter(Boolean).length;
  ctx.fillStyle = 'rgba(6,14,20,0.82)';
  SP.roundRect(ctx, 902, 584, 358, 120, 14); ctx.fill();
  ctx.fillStyle = '#ffc740';
  ctx.font = '900 29px system-ui, sans-serif';
  ctx.fillText('MASKS ' + masks + '/3', 924, 624);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PEBBLES ' + G.thief.pebbles, 1104, 624);
  ctx.font = '800 23px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ee';
  ctx.fillText(fmtTime(G.actTime) + ' · 3 ACTS · 9 ROUTES', 924, 658);
  ctx.fillText('2 GUARD KINDS · TAB = PLAN', 924, 690);

  // Context prompt (douse) — one line, only when usable.
  if (G.dousable && G.mode === 'play') {
    SP.plate(ctx, G.dousable.x, G.dousable.y - 58, 'E — DOUSE LAMP', 32, '#ffd98a', 'center');
  }
  if (G.toastFor > 0 && G.mode === 'play') {
    SP.plate(ctx, 640, 196, G.level.teach, 28, '#ffffff', 'center');
  }
};
SP.renderOverlay = function (ctx, G) {
  ctx.fillStyle = 'rgba(5,12,18,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  if (G.mode === 'menu') {
    ctx.fillStyle = '#ffd98a';
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.fillText('SHADOWPLAY', 640, 210);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText('Every stage lamp throws your shadow ahead of you.', 640, 278);
    ctx.fillText('Hide your body — your shadow still betrays you.', 640, 330);
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3ee';
    ctx.fillText('WASD / arrows move · C crouch (short shadow) · Shift sprint (loud)', 640, 412);
    ctx.fillText('E douse lamp · Click throw pebble · Tab stage plan · P pause · R restart', 640, 456);
    ctx.fillText('Shadow in a cone earns a ? — a lit body earns a !. Reach the EXIT unseen.', 640, 500);
    drawButton(ctx, 640, 586, 'ENTER THE THEATRE');
  } else if (G.mode === 'pause') {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 320);
    ctx.font = '700 32px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3ee';
    ctx.fillText('P / Esc resume · R restart act · M ' + (SP.audio.muted ? 'unmute' : 'mute'), 640, 392);
  } else if (G.mode === 'caught') {
    ctx.fillStyle = '#ff5964';
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.fillText('CAUGHT IN THE LIGHT', 640, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 36px system-ui, sans-serif';
    ctx.fillText('Your shadow gave you away ' + G.stats.shadowSeen + ' times this act.', 640, 372);
    drawButton(ctx, 640, 486, 'TRY THE ACT AGAIN  (R)');
  } else if (G.mode === 'debrief') {
    var grade = G.stats.bodySeen === 0 && G.stats.shadowSeen === 0 ? 'GHOST' :
      G.stats.bodySeen === 0 ? 'SHADOW' : 'SPOTTED';
    ctx.fillStyle = '#ffd98a';
    ctx.font = '900 76px system-ui, sans-serif';
    ctx.fillText(G.actIndex >= 2 ? 'CURTAIN CALL — ' + grade : 'ACT CLEAR — ' + grade, 640, 240);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 36px system-ui, sans-serif';
    ctx.fillText('Time ' + fmtTime(G.actTime) + ' · Masks ' + G.masksTaken.filter(Boolean).length + '/3', 640, 326);
    ctx.fillText('Times your shadow was seen: ' + G.stats.shadowSeen, 640, 382);
    ctx.fillText('Times YOU were seen: ' + G.stats.bodySeen, 640, 438);
    drawButton(ctx, 640, 546, G.actIndex >= 2 ? 'PLAY AGAIN' : 'NEXT ACT  (Enter)');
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
