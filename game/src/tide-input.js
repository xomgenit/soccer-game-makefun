// Keyboard + mouse state. The world asks questions; this file only listens.
(function () {
  'use strict';

  var held = {};
  var pressed = {};
  var mouse = { x: 640, y: 360, down: false, clicked: false, inside: false };

  var GAME_KEYS = [
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyX', 'KeyC', 'KeyZ', 'KeyQ',
    'KeyJ', 'KeyK', 'KeyL', 'ShiftLeft', 'ShiftRight', 'Enter', 'KeyP', 'KeyH'
  ];

  function onKeyDown(e) {
    if (GAME_KEYS.indexOf(e.code) >= 0) e.preventDefault();
    if (!held[e.code]) pressed[e.code] = true;
    held[e.code] = true;
  }
  function onKeyUp(e) { held[e.code] = false; }
  function onBlur() { held = {}; mouse.down = false; }

  function attach(canvas) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('mousemove', function (e) {
      var r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      mouse.inside = true;
    });
    canvas.addEventListener('mousedown', function (e) {
      mouse.down = true; mouse.clicked = true; mouse.button = e.button;
    });
    window.addEventListener('mouseup', function () { mouse.down = false; });
    canvas.addEventListener('mouseleave', function () { mouse.inside = false; });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  function down() {
    for (var i = 0; i < arguments.length; i++) if (held[arguments[i]]) return true;
    return false;
  }
  function hit() {
    for (var i = 0; i < arguments.length; i++) if (pressed[arguments[i]]) return true;
    return false;
  }
  // Movement vector from WASD/arrows, normalised so diagonals are not faster.
  function axis() {
    var x = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0);
    var y = (down('KeyS', 'ArrowDown') ? 1 : 0) - (down('KeyW', 'ArrowUp') ? 1 : 0);
    var len = Math.hypot(x, y);
    if (len > 0) { x /= len; y /= len; }
    return { x: x, y: y, active: len > 0 };
  }
  // Called once per frame after the world has read its edges.
  function endFrame() { pressed = {}; mouse.clicked = false; }

  window.TideInput = {
    attach: attach, down: down, hit: hit, axis: axis,
    endFrame: endFrame, mouse: mouse
  };
})();
