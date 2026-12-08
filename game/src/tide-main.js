// Boot, fixed-step loop, screen keys (menu / pause / full time) and the
// small debug hook used to stage screenshots of real game states.
(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var input = window.TideInput, world = window.TideWorld;
  var state = world.newState();
  input.attach(canvas);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state.mode === 'play') state.paused = true;
  });

  function stageCardAt(x, y) {
    for (var i = 0; i < 3; i++) {
      var cx = 190 + i * 310;
      if (x >= cx && x <= cx + 280 && y >= 258 && y <= 426) return i;
    }
    return -1;
  }

  function screenKeys() {
    if (input.hit('KeyM')) state.muted = window.TideAudio.toggle();
    if (input.hit('KeyH')) state.help = !state.help;
    if (state.mode === 'menu') {
      for (var i = 0; i < 3; i++) {
        if (input.hit('Digit' + (i + 1)) && i <= state.unlocked) state.stage = i;
      }
      if (input.mouse.clicked) {
        var card = stageCardAt(input.mouse.x, input.mouse.y);
        if (card >= 0 && card <= state.unlocked) {
          state.stage = card;
          window.TideAudio.unlock();
          world.startMatch(state, card);
          return;
        }
      }
      if (input.hit('Enter', 'Space')) {
        window.TideAudio.unlock();
        world.startMatch(state, state.stage);
      }
      return;
    }
    if (state.mode === 'fulltime') {
      if (input.hit('Enter')) {
        var next = state.score[0] > state.score[1] && state.stage < 2
          ? state.stage + 1 : state.stage;
        world.startMatch(state, next);
      } else if (input.hit('KeyR')) world.startMatch(state, state.stage);
      else if (input.hit('Escape')) state.mode = 'menu';
      return;
    }
    if (input.hit('KeyP', 'Escape')) state.paused = !state.paused;
    if (state.paused && input.hit('KeyR')) world.startMatch(state, state.stage);
  }

  var last = performance.now(), acc = 0, STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    screenKeys();
    if (!state.paused && !state.help) {
      acc += dt;
      var guard = 0;
      while (acc >= STEP && guard < 6) {
        world.update(state, input, STEP);
        acc -= STEP; guard++;
        // Edges are consumed by the first step that sees them.
        input.endFrame();
      }
      if (guard === 0) input.endFrame();
    } else {
      input.endFrame();
    }
    window.TideRender.draw(ctx, state);
  }
  requestAnimationFrame(frame);

  // Staging hook for screenshots/tests: drives the real simulation into
  // named states instead of faking a picture.
  window.__game = {
    state: state,
    start: function (stage) { world.startMatch(state, stage || 0); },
    unlockAll: function () { state.unlocked = 2; },
    setClock: function (sec) { state.time = sec; },
    setScore: function (a, b) { state.score = [a, b]; },
    giveBall: function (team, idx) {
      var p = state.players[team * 7 + (idx || 6)];
      state.ball.owner = p; state.ball.x = p.x + 19; state.ball.y = p.y;
      if (team === 0) state.controlled = team * 7 + (idx || 6);
    },
    movePlayer: function (team, idx, x, y) {
      var p = state.players[team * 7 + idx]; p.x = x; p.y = y;
    },
    shoot: function (team, power, aimY) {
      var p = state.players[team * 7 + 6];
      state.ball.owner = p; state.ball.x = p.x + 19; state.ball.y = p.y;
      world.api.shootBall(state, p, power, aimY);
    },
    forceGoal: function (team) {
      state.ball.lastTouch = team;
      state.ball.x = team === 0 ? window.TideConfig.PITCH.right - 4 : window.TideConfig.PITCH.x + 4;
      state.ball.y = window.TideConfig.PITCH.cy;
      state.ball.vx = team === 0 ? 500 : -500; state.ball.vy = 0;
      state.ball.owner = null;
      world.goal(state, team);
    },
    finish: function () { state.time = window.TideConfig.MATCH_SECONDS; world.update(state, input, 0.001); },
    snapshot: function () {
      return {
        mode: state.mode, score: state.score.slice(), time: state.time,
        ball: { x: state.ball.x, y: state.ball.y, owner: !!state.ball.owner },
        players: state.players.length, stage: state.stage
      };
    }
  };
})();
