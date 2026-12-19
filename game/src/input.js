// Keyboard + mouse. Click throws a pebble at the cursor; Backspace is
// the ergonomic crouch key while holding D (C/Ctrl kept). Buttons and the
// menu answer to click and Enter alike.
'use strict';
var SP = window.SP || (window.SP = {});

SP.makeInput = function (canvas, G, actions) {
  var input = { left: false, right: false, up: false, down: false, crouch: false, sprint: false };
  var keyMap = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    KeyC: 'crouch', Backspace: 'crouch', ControlLeft: 'crouch', ControlRight: 'crouch',
    ShiftLeft: 'sprint', ShiftRight: 'sprint'
  };
  window.addEventListener('keydown', function (e) {
    SP.ensureAudio();
    if (keyMap[e.code]) { input[keyMap[e.code]] = true; e.preventDefault(); }
    if (e.code === 'Tab') { G.showRoutes = true; e.preventDefault(); }
    if (e.repeat) return;
    if (e.code === 'KeyE') actions.douse();
    if (e.code === 'KeyQ') { actions.puppet(); e.preventDefault(); }
    if (e.code === 'KeyP' || e.code === 'Escape') actions.pause();
    if (e.code === 'KeyR') actions.restart();
    if (e.code === 'KeyB') actions.menu();
    if (e.code === 'KeyM') { SP.audio.muted = !SP.audio.muted; }
    if (e.code === 'KeyH' && G.mode === 'play') { G.showAnnotations = !G.showAnnotations; }
    if (G.mode === 'menu' && /^Digit[1-8]$/.test(e.code)) actions.selectAct(+e.code.slice(5) - 1);
    if (G.mode === 'menu' && e.code === 'ArrowRight') actions.selectAct((G.menuAct || 0) + 1);
    if (G.mode === 'menu' && e.code === 'ArrowLeft') actions.selectAct((G.menuAct || 0) - 1);
    if (e.code === 'Enter' || e.code === 'Space') actions.confirm();
  });
  window.addEventListener('keyup', function (e) {
    if (keyMap[e.code]) input[keyMap[e.code]] = false;
    if (e.code === 'Tab') G.showRoutes = false;
  });
  function toGame(e) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width * 1280,
      y: (e.clientY - rect.top) / rect.height * 720
    };
  }
  canvas.addEventListener('pointerdown', function (e) {
    SP.ensureAudio();
    var p = toGame(e);
    if (G.mode === 'menu' && SP.menuCardAt) {
      var card = SP.menuCardAt(p.x, p.y);
      if (card >= 0) {
        if (card === (G.menuAct || 0)) actions.confirm();
        else actions.selectAct(card);
        return;
      }
    }
    if (G.mode !== 'play') { actions.confirm(); return; }
    actions.throwAt(p.x, p.y);
  });
  return input;
};
