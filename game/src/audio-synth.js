// WebAudio-synthesised sound only: no audio files, no network, fully offline.
'use strict';
var SP = window.SP || (window.SP = {});

SP.audio = { ctx: null, muted: false };
SP.ensureAudio = function () {
  if (!SP.audio.ctx && window.AudioContext) {
    try { SP.audio.ctx = new window.AudioContext(); } catch (e) { SP.audio.ctx = null; }
  }
  if (SP.audio.ctx && SP.audio.ctx.state === 'suspended') SP.audio.ctx.resume();
};
function tone(freq, dur, type, gain, slideTo) {
  var ctx = SP.audio.ctx;
  if (!ctx || SP.audio.muted) return;
  var osc = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain || 0.08, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function noiseBurst(dur, gain, freq, pan) {
  var ctx = SP.audio.ctx;
  if (!ctx || SP.audio.muted) return;
  var len = Math.floor(ctx.sampleRate * dur);
  var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  var data = buffer.getChannelData(0), i;
  for (i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  var src = ctx.createBufferSource(); src.buffer = buffer;
  var filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq || 900;
  var g = ctx.createGain(); g.gain.value = gain || 0.06;
  src.connect(filter); filter.connect(g);
  if (pan != null && ctx.createStereoPanner) {
    var panner = ctx.createStereoPanner(); panner.pan.value = pan;
    g.connect(panner); panner.connect(ctx.destination);
  } else g.connect(ctx.destination);
  src.start();
}
SP.soundStep = function (loud) { noiseBurst(0.07, loud ? 0.05 : 0.018, 420); };
// Guard boot tap, panned to his side of the stage, scaled by distance.
SP.soundGuardStep = function (pan, volume) {
  if (volume > 0.03) noiseBurst(0.06, 0.035 * volume, 300, pan);
};
SP.soundNearMiss = function () { tone(740, 0.18, 'triangle', 0.06, 494); };
SP.soundPebble = function () { tone(1900, 0.09, 'triangle', 0.07, 1200); noiseBurst(0.05, 0.04, 2600); };
SP.soundDouse = function () { noiseBurst(0.45, 0.09, 3400); tone(660, 0.3, 'sine', 0.03, 220); };
SP.soundRelight = function () { tone(520, 0.16, 'triangle', 0.05, 780); };
SP.soundSuspicious = function () { tone(880, 0.14, 'triangle', 0.06, 990); };
SP.soundAlert = function () { tone(1175, 0.32, 'square', 0.055, 880); tone(587, 0.32, 'square', 0.04, 440); };
SP.soundMask = function () { tone(1319, 0.18, 'sine', 0.07); setTimeout(function () { tone(1760, 0.24, 'sine', 0.07); }, 90); };
SP.soundCaught = function () { tone(392, 0.5, 'sawtooth', 0.07, 147); };
SP.soundWin = function () {
  [523, 659, 784, 1047].forEach(function (f, i) {
    setTimeout(function () { tone(f, 0.34, 'triangle', 0.08); }, i * 130);
  });
};
