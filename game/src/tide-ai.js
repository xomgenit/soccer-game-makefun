// Team brains. Teammates hold a shifting shape and make runs; opponents
// press in pairs, mark runners, build attacks and finish them.
(function () {
  'use strict';
  var C = window.TideConfig, P = C.PITCH;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function homeSpot(p, ball, attacking) {
    // The whole block slides toward the ball; attackers push higher.
    var shiftX = (ball.x - P.cx) * (attacking ? 0.34 : 0.26);
    var shiftY = (ball.y - P.cy) * 0.22;
    var push = attacking ? (p.team === 0 ? 46 : -46) : 0;
    return {
      x: clamp(P.x + p.fx * P.w + shiftX + push, P.x + 24, P.right - 24),
      y: clamp(P.y + p.fy * P.h + shiftY, P.y + 24, P.bottom - 24)
    };
  }
  function nearest(list, point, skip) {
    var best = null, bd = 1e9;
    list.forEach(function (p) {
      if (p === skip) return;
      var d = Math.hypot(p.x - point.x, p.y - point.y);
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }

  function keeper(s, p) {
    var goalX = p.team === 0 ? P.x + 34 : P.right - 34;
    var depth = clamp(Math.abs(s.ball.x - goalX) / P.w, 0, 1);
    p.tx = goalX + (p.team === 0 ? 1 : -1) * (1 - depth) * 34;
    p.ty = clamp(P.cy + (s.ball.y - P.cy) * 0.62, C.GOAL.top - 18, C.GOAL.bottom + 18);
    p.speedFactor = 1.12;
    p.face = p.team === 0 ? 0 : Math.PI;
    if (s.ball.owner === p) {
      p.decide -= 1 / 60;
      if (p.decide <= 0) {
        // Distribute to the pivot: keepers start attacks here.
        var pivot = s.players[p.team * 7 + 3];
        s.ball.receiver = pivot;
        var dx = pivot.x - s.ball.x, dy = pivot.y - s.ball.y, d = Math.hypot(dx, dy) || 1;
        s.ball.vx = dx / d * 500; s.ball.vy = dy / d * 500;
        s.ball.vz = 150; s.ball.owner = null; s.ball.lastTouch = p.team;
        p.kickAnim = 0.3;
      }
    }
  }

  function opponentWithBall(s, p, api, dt) {
    var stage = C.STAGES[s.stage];
    var goal = { x: P.x, y: P.cy };
    var distGoal = Math.hypot(p.x - goal.x, p.y - goal.y);
    var pressure = nearest(s.players.filter(function (q) { return q.team === 0; }), p, null);
    var pressed = pressure && Math.hypot(pressure.x - p.x, pressure.y - p.y) < 95;
    p.decide -= dt;

    if (distGoal < 330 && Math.abs(p.y - P.cy) < 210 && p.decide <= 0) {
      var aimY = P.cy + (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 30);
      api.shootBall(s, p, clamp(0.45 + stage.shot * 0.4, 0, 1), aimY);
      p.decide = 1;
      return;
    }
    if ((pressed && Math.random() < 0.75) || p.decide <= -1.6) {
      api.passBall(s, p, Math.random() < 0.3, null);
      p.decide = 0.9;
      return;
    }
    // Dribble: attack the goal, veer away from the nearest presser.
    var tx = goal.x + 60, ty = P.cy + Math.sin(s.tick * 0.02 + p.num) * 90;
    if (pressed) ty += (p.y < pressure.y ? -1 : 1) * 120;
    p.tx = tx; p.ty = clamp(ty, P.y + 30, P.bottom - 30);
    p.speedFactor = 0.98;
  }

  function update(s, dt, api) {
    var ball = s.ball, owner = ball.owner;
    var stage = C.STAGES[s.stage];
    var home = s.players.filter(function (p) { return p.team === 0; });
    var away = s.players.filter(function (p) { return p.team === 1; });

    // Pressing assignments: the closest opponents hunt, the rest mark.
    var pressers = away.filter(function (p) { return p.role !== 'GK'; })
      .sort(function (a, b) {
        return Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y);
      }).slice(0, stage.press);
    var homePresser = nearest(home.filter(function (p) { return p.role !== 'GK'; }), ball, s.players[s.controlled]);

    s.players.forEach(function (p, idx) {
      if (p.role === 'GK') { keeper(s, p); return; }
      if (idx === s.controlled) return;
      var attacking = owner && owner.team === p.team;
      var spot = homeSpot(p, ball, attacking);
      p.tx = spot.x; p.ty = spot.y; p.speedFactor = 0.82;

      if (owner === p) {
        if (p.team === 1) opponentWithBall(s, p, api, dt);
        return;
      }
      if (!owner) {
        // Loose ball: one hunter per side, everyone else keeps shape.
        var hunter = p.team === 0 ? homePresser : pressers[0];
        if (p === hunter || p === ball.receiver) {
          p.tx = ball.x + ball.vx * 0.18; p.ty = ball.y + ball.vy * 0.18;
          p.speedFactor = 1.05;
        }
        return;
      }
      if (p.team === 0) {
        if (attacking) {
          // Supporting runs: forwards stretch, wide mids offer the switch.
          if (p.role === 'FW') { p.tx = clamp(ball.x + 190, P.x + 60, P.right - 60); p.ty = clamp(ball.y + (p.fy < 0.5 ? -70 : 70), P.y + 40, P.bottom - 40); p.speedFactor = 1.0; }
          else if (p.role === 'MF') { p.tx = clamp(spot.x + 60, P.x + 40, P.right - 40); p.speedFactor = 0.92; }
        } else if (p === homePresser) {
          p.tx = owner.x; p.ty = owner.y; p.speedFactor = 1.02;
          if (Math.hypot(p.x - owner.x, p.y - owner.y) < 44) api.tackle(s, p);
        }
      } else {
        if (attacking) {
          if (p.role === 'FW') { p.tx = clamp(ball.x - 180, P.x + 60, P.right - 60); p.ty = clamp(ball.y + 60, P.y + 40, P.bottom - 40); p.speedFactor = 1.0; }
          else if (p.role === 'MF') { p.tx = clamp(spot.x - 55, P.x + 40, P.right - 40); p.speedFactor = 0.92; }
        } else if (pressers.indexOf(p) === 0) {
          p.tx = owner.x; p.ty = owner.y; p.speedFactor = 1.04;
          if (Math.hypot(p.x - owner.x, p.y - owner.y) < 42) api.tackle(s, p);
        } else if (pressers.indexOf(p) === 1) {
          // Second presser screens the forward pass instead of doubling up.
          p.tx = clamp(owner.x - 95, P.x + 24, P.right - 24);
          p.ty = clamp(owner.y + (P.cy - owner.y) * 0.35, P.y + 24, P.bottom - 24);
          p.speedFactor = 1.0;
          if (Math.hypot(p.x - owner.x, p.y - owner.y) < 40) api.tackle(s, p);
        } else {
          // Mark the nearest Tidewind runner, goal-side.
          var mark = nearest(home.filter(function (q) { return q.role !== 'GK'; }), p, owner);
          if (mark) {
            p.tx = clamp(mark.x + 42, P.x + 24, P.right - 24);
            p.ty = clamp(mark.y + (P.cy - mark.y) * 0.18, P.y + 24, P.bottom - 24);
            p.speedFactor = 0.9;
          }
        }
      }
    });
  }

  window.TideAI = { update: update };
})();
