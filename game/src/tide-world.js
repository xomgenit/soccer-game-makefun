// Match simulation: possession, ball flight, restarts, goals, the clock.
// Rendering never mutates this state; AI only sets targets and asks for actions.
(function () {
  'use strict';
  var C = window.TideConfig, P = C.PITCH, G = C.GOAL, T = C.TUNING;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function len(x, y) { return Math.hypot(x, y) || 1; }
  function pick(arr, seed) { return arr[Math.abs(seed) % arr.length]; }

  function makePlayers(stage) {
    var players = [];
    for (var team = 0; team < 2; team++) {
      for (var i = 0; i < C.FORMATION.length; i++) {
        var f = C.FORMATION[i];
        var fx = team === 0 ? f.fx : 1 - f.fx;
        players.push({
          team: team, role: f.role, num: f.num,
          name: team === 0 ? C.NAMES_HOME[i] : C.NAMES_AWAY[stage][i],
          fx: fx, fy: f.fy, x: P.x + fx * P.w, y: P.y + f.fy * P.h,
          vx: 0, vy: 0, tx: 0, ty: 0, speedFactor: 0.8,
          face: team === 0 ? 0 : Math.PI, cooldown: 0, decide: 0,
          dive: 0, lunge: 0, kickAnim: 0
        });
      }
    }
    return players;
  }

  function newState() {
    return {
      mode: 'menu', stage: 0, unlocked: 0, paused: false, help: false,
      time: 0, score: [0, 0], players: makePlayers(0),
      ball: { x: P.cx, y: P.cy, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 0, receiver: null, shooter: null, trail: [] },
      controlled: 6, stamina: 100, charge: 0, charging: false,
      momentum: 0, commentary: 'Welcome to the Tidewind Cup.',
      banner: '', bannerSub: '', freeze: 0, pendingKickoff: 0,
      particles: [], flash: 0, shake: 0, tick: 0,
      stats: { shots: [0, 0], passes: 0, tackles: 0, saves: 0 },
      scorer: '', result: '', muted: false
    };
  }

  function say(s, key) {
    s.commentary = pick(C.COMMENTARY[key], (s.tick * 7 + s.score[0] * 13 + s.score[1] * 29) | 0);
  }

  function resetPositions(s, kickoffTeam) {
    s.players.forEach(function (p) {
      p.x = P.x + p.fx * P.w; p.y = P.y + p.fy * P.h;
      p.vx = p.vy = 0; p.cooldown = 0; p.dive = 0; p.lunge = 0;
      p.face = p.team === 0 ? 0 : Math.PI;
    });
    var taker = s.players[kickoffTeam * 7 + 6];
    taker.x = P.cx + (kickoffTeam === 0 ? -14 : 14); taker.y = P.cy;
    var pivot = s.players[kickoffTeam * 7 + 3];
    pivot.x = P.cx + (kickoffTeam === 0 ? -70 : 70); pivot.y = P.cy + 40;
    s.ball.x = P.cx; s.ball.y = P.cy; s.ball.vx = s.ball.vy = 0;
    s.ball.z = s.ball.vz = 0; s.ball.owner = taker; s.ball.receiver = null;
    s.ball.lastTouch = kickoffTeam; s.ball.trail.length = 0;
    s.controlled = kickoffTeam === 0 ? 6 : nearestHome(s);
    s.charge = 0; s.charging = false;
  }

  function startMatch(s, stage) {
    s.stage = stage; s.time = 0; s.score = [0, 0]; s.momentum = 0;
    s.stamina = 100; s.paused = false; s.help = false; s.result = '';
    s.stats = { shots: [0, 0], passes: 0, tackles: 0, saves: 0 };
    s.players = makePlayers(stage);
    resetPositions(s, 0);
    s.mode = 'play'; s.banner = ''; s.freeze = 0;
    say(s, 'kickoff');
  }

  function nearestHome(s) {
    var best = 6, bd = 1e9;
    s.players.forEach(function (p, i) {
      if (p.team !== 0 || p.role === 'GK') return;
      var d = dist(p, s.ball);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  function moveToward(p, tx, ty, speed, dt) {
    var dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d < 4) { p.vx *= 0.7; p.vy *= 0.7; return; }
    var step = Math.min(d, speed * dt);
    p.vx = dx / d * speed; p.vy = dy / d * speed;
    p.x += dx / d * step; p.y += dy / d * step;
    p.face = Math.atan2(dy, dx);
  }

  function releaseBall(s, owner, tx, ty, speed, vz) {
    var dx = tx - s.ball.x, dy = ty - s.ball.y, d = len(dx, dy);
    s.ball.vx = dx / d * speed; s.ball.vy = dy / d * speed;
    s.ball.vz = vz || 0; s.ball.owner = null; s.ball.lastTouch = owner.team;
    owner.kickAnim = 0.28;
  }

  function passBall(s, owner, through, aim) {
    var mates = s.players.filter(function (p) { return p.team === owner.team && p !== owner && p.role !== 'GK'; });
    var dirx = owner.team === 0 ? 1 : -1, best = null, bs = -1e9;
    mates.forEach(function (m) {
      var dx = m.x - owner.x, dy = m.y - owner.y, d = len(dx, dy);
      var score = (dx / d) * (aim && aim.active ? aim.x : dirx) +
                  (dy / d) * (aim && aim.active ? aim.y : 0);
      score -= d / 1400;
      if (through) score += ((m.x - P.cx) * dirx) / P.w;
      if (score > bs) { bs = score; best = m; }
    });
    if (!best) return;
    var lead = through ? 120 : 26;
    var tx = clamp(best.x + dirx * lead + best.vx * 0.25, P.x + 16, P.right - 16);
    var ty = clamp(best.y + best.vy * 0.25, P.y + 16, P.bottom - 16);
    s.ball.receiver = best;
    releaseBall(s, owner, tx, ty, through ? T.throughSpeed : T.passSpeed, 0);
    if (owner.team === 0) {
      s.stats.passes++; s.momentum = clamp(s.momentum + 3, -100, 100);
      if (window.TideAudio) window.TideAudio.kick();
    }
    say(s, through ? 'through' : 'pass');
  }

  function shootBall(s, owner, power, aimY) {
    var gx = owner.team === 0 ? P.right + 10 : P.x - 10;
    var gy = clamp(aimY, G.top + 8, G.bottom - 8);
    var speed = T.shotMin + (T.shotMax - T.shotMin) * clamp(power, 0, 1);
    s.ball.receiver = null; s.ball.shooter = owner;
    releaseBall(s, owner, gx, gy, speed, 90 + power * 230);
    s.stats.shots[owner.team]++;
    s.momentum = clamp(s.momentum + (owner.team === 0 ? 9 : -9), -100, 100);
    say(s, 'shot');
  }

  function tackle(s, p) {
    if (p.cooldown > 0) return;
    p.cooldown = T.tackleCooldown; p.lunge = 0.32;
    var owner = s.ball.owner;
    if (owner && owner.team !== p.team && dist(p, owner) < T.tackleRange + 14) {
      s.ball.owner = p; s.ball.receiver = null; s.ball.lastTouch = p.team;
      s.ball.vx = s.ball.vy = 0;
      if (p.team === 0) { s.stats.tackles++; s.controlled = s.players.indexOf(p); }
      s.momentum = clamp(s.momentum + (p.team === 0 ? 8 : -8), -100, 100);
      say(s, 'tackle');
    }
  }

  function burst(s, x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 260;
      s.particles.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90,
        life: 0.9 + Math.random() * 1.1, max: 2, color: color,
        size: 3 + Math.random() * 5, spin: Math.random() * 9
      });
    }
  }

  function goal(s, team) {
    s.score[team]++;
    var scorer = s.ball.lastTouch === team ? lastKickerName(s, team) : 'Own goal';
    s.scorer = scorer;
    s.mode = 'goal'; s.freeze = 2.8; s.pendingKickoff = 1 - team;
    s.banner = team === 0 ? 'GOAL — TIDEWIND!' : 'GOAL — ' + C.STAGES[s.stage].name;
    s.bannerSub = scorer + '  ·  ' + s.score[0] + ' – ' + s.score[1];
    s.flash = 0.5; s.shake = 7;
    s.momentum = clamp(s.momentum + (team === 0 ? 34 : -34), -100, 100);
    burst(s, s.ball.x, s.ball.y, team === 0 ? '#0fb5a8' : '#ffd166', 90);
    burst(s, P.cx, P.y + 30, '#ffffff', 50);
    say(s, team === 0 ? 'goalHome' : 'goalAway');
    if (window.TideAudio) window.TideAudio.cheer(team === 0);
  }
  function lastKickerName(s, team) {
    var p = (s.ball.shooter && s.ball.shooter.team === team)
      ? s.ball.shooter : s.players[team * 7 + 6];
    return p.name + ' #' + p.num;
  }

  function restart(s, kind, team, x, y) {
    // Simplified but real restarts: throw-in, corner, goal kick.
    s.mode = 'restart'; s.freeze = 1.15;
    s.banner = kind; s.bannerSub = (team === 0 ? 'Tidewind' : C.STAGES[s.stage].name) + ' ball';
    var taker = null, bd = 1e9;
    s.players.forEach(function (p) {
      if (p.team !== team || p.role === 'GK') return;
      var d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) { bd = d; taker = p; }
    });
    if (kind === 'GOAL KICK') taker = s.players[team * 7];
    taker.x = clamp(x, P.x + 18, P.right - 18);
    taker.y = clamp(y, P.y + 18, P.bottom - 18);
    s.ball.x = taker.x + (team === 0 ? 16 : -16); s.ball.y = taker.y;
    s.ball.vx = s.ball.vy = s.ball.z = s.ball.vz = 0;
    s.ball.owner = taker; s.ball.receiver = null; s.ball.lastTouch = team;
    if (team === 0) s.controlled = s.players.indexOf(taker);
    say(s, 'restart');
  }

  function ballPhysics(s, dt) {
    var b = s.ball;
    if (b.owner) {
      var o = b.owner, ahead = o.role === 'GK' ? 20 : 19;
      b.x = o.x + Math.cos(o.face) * ahead;
      b.y = o.y + Math.sin(o.face) * ahead;
      b.z = 0; b.vx = o.vx; b.vy = o.vy;
      return;
    }
    b.trail.push({ x: b.x, y: b.y, z: b.z });
    if (b.trail.length > 14) b.trail.shift();
    b.x += b.vx * dt; b.y += b.vy * dt;
    var f = Math.exp(-T.ballFriction * dt);
    b.vx *= f; b.vy *= f;
    if (b.z > 0 || b.vz > 0) {
      b.z += b.vz * dt; b.vz -= 620 * dt;
      if (b.z < 0) { b.z = 0; b.vz = Math.abs(b.vz) > 70 ? -b.vz * 0.42 : 0; }
    }
    var speed = Math.hypot(b.vx, b.vy);

    // Goalkeepers: track in AI, dive here when a shot arrives.
    for (var team = 0; team < 2; team++) {
      var gk = s.players[team * 7];
      var toward = team === 0 ? b.vx < -160 : b.vx > 160;
      if (toward && dist(gk, b) < T.keeperRange && b.z < 46) {
        gk.dive = 0.55;
        var reach = team === 1 ? C.STAGES[s.stage].reaction : 0.95;
        if (Math.random() < 0.42 + reach * 0.34) {
          b.vx = -b.vx * 0.34; b.vy = (b.y < P.cy ? -1 : 1) * (190 + Math.random() * 130);
          b.vz = 120; b.lastTouch = team; b.receiver = null;
          if (team === 0) s.stats.saves++;
          s.momentum = clamp(s.momentum + (team === 0 ? 10 : 6), -100, 100);
          say(s, 'save');
          if (window.TideAudio) window.TideAudio.thump();
          return;
        }
      }
    }

    // Pickups and interceptions.
    var best = null, bd = 1e9;
    s.players.forEach(function (p) {
      var range = p === b.receiver ? 34 : T.pickupRange;
      if (p.role === 'GK') range = 30;
      var d = dist(p, b);
      if (d < range && d < bd && b.z < 30) { bd = d; best = p; }
    });
    if (best && (speed < 640 || best === b.receiver || best.role === 'GK')) {
      b.owner = best; b.receiver = null; b.lastTouch = best.team;
      b.vx = b.vy = 0; b.trail.length = 0;
      if (best.team === 0 && best.role !== 'GK') s.controlled = s.players.indexOf(best);
      if (best.role === 'GK') best.decide = 0.7; // keeper looks up, then distributes
      return;
    }

    // Posts: a near miss clangs away instead of vanishing.
    [P.x, P.right].forEach(function (gx) {
      [G.top, G.bottom].forEach(function (gy) {
        if (Math.hypot(b.x - gx, b.y - gy) < 13 && speed > 200) {
          b.vx = -b.vx * 0.55; b.vy = (b.y < gy ? -1 : 1) * 170;
          s.commentary = 'Off the woodwork! Inches away.';
        }
      });
    });

    if (b.x < P.x - 6 || b.x > P.right + 6) {
      var inMouth = b.y > G.top && b.y < G.bottom;
      if (inMouth) { goal(s, b.x < P.cx ? 1 : 0); return; }
      var defending = b.x < P.cx ? 0 : 1;
      if (b.lastTouch === defending) {
        restart(s, 'CORNER', 1 - defending,
          b.x < P.cx ? P.x + 24 : P.right - 24, b.y < P.cy ? P.y + 24 : P.bottom - 24);
      } else {
        say(s, 'wide');
        restart(s, 'GOAL KICK', defending, defending === 0 ? P.x + 90 : P.right - 90, P.cy);
      }
      return;
    }
    if (b.y < P.y - 6 || b.y > P.bottom + 6) {
      restart(s, 'THROW-IN', 1 - b.lastTouch, clamp(b.x, P.x + 30, P.right - 30),
        b.y < P.cy ? P.y + 22 : P.bottom - 22);
    }
  }

  function humanControl(s, input, dt) {
    var owner = s.ball.owner;
    if (owner && owner.team === 0 && owner.role !== 'GK') {
      s.controlled = s.players.indexOf(owner);
    }
    if (input.hit('KeyQ', 'Tab')) {
      var sorted = s.players.map(function (p, i) { return { p: p, i: i, d: dist(p, s.ball) }; })
        .filter(function (e) { return e.p.team === 0 && e.p.role !== 'GK'; })
        .sort(function (a, b) { return a.d - b.d; });
      var cur = sorted.findIndex(function (e) { return e.i === s.controlled; });
      s.controlled = sorted[(cur + 1) % sorted.length].i;
    }
    var me = s.players[s.controlled];
    var axis = input.axis();
    var sprinting = input.down('ShiftLeft', 'ShiftRight') && s.stamina > 2 && axis.active;
    if (sprinting) s.stamina = clamp(s.stamina - T.staminaDrain * dt, 0, 100);
    else s.stamina = clamp(s.stamina + T.staminaRegen * dt, 0, 100);
    var speed = T.playerSpeed * (sprinting ? T.sprintBonus : 1);
    if (owner === me) speed *= sprinting ? 0.94 : 0.9;
    if (s.charging) speed *= 0.45;
    if (me.lunge > 0) speed *= 0.55;
    if (axis.active) {
      me.x += axis.x * speed * dt; me.y += axis.y * speed * dt;
      me.vx = axis.x * speed; me.vy = axis.y * speed;
      me.face = Math.atan2(axis.y, axis.x);
    } else { me.vx *= 0.7; me.vy *= 0.7; }
    me.x = clamp(me.x, P.x + 12, P.right - 12);
    me.y = clamp(me.y, P.y + 12, P.bottom - 12);

    if (owner === me) {
      if (input.hit('KeyX', 'KeyJ') || input.mouse.clicked) passBall(s, me, false, axis);
      else if (input.hit('KeyC', 'KeyK')) passBall(s, me, true, axis);
      if (input.down('Space', 'KeyL')) {
        s.charging = true;
        s.charge = clamp(s.charge + dt / 0.85, 0, 1);
      } else if (s.charging) {
        var aimY = P.cy + axis.y * 130;
        if (input.mouse.inside) aimY = P.cy + (input.mouse.y - P.cy) * 0.55 + axis.y * 60;
        shootBall(s, me, 0.25 + s.charge * 0.75, aimY);
        s.charging = false; s.charge = 0;
        if (window.TideAudio) window.TideAudio.thump();
      }
    } else {
      s.charging = false; s.charge = 0;
      if (input.hit('KeyX', 'KeyJ', 'KeyZ')) tackle(s, me);
    }
  }

  function update(s, input, dt) {
    s.tick++;
    s.flash = Math.max(0, s.flash - dt);
    s.shake = Math.max(0, s.shake - dt * 16);
    s.particles = s.particles.filter(function (pt) {
      pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vy += 330 * dt; pt.spin += dt * 7;
      return pt.life > 0;
    });
    s.players.forEach(function (p) {
      p.cooldown = Math.max(0, p.cooldown - dt);
      p.dive = Math.max(0, p.dive - dt);
      p.lunge = Math.max(0, p.lunge - dt);
      p.kickAnim = Math.max(0, p.kickAnim - dt);
    });

    if (s.mode === 'goal' || s.mode === 'restart') {
      s.freeze -= dt;
      if (s.mode === 'goal') { s.ball.x += s.ball.vx * dt * 0.25; s.ball.y += s.ball.vy * dt * 0.25; }
      if (s.freeze <= 0) {
        if (s.mode === 'goal') resetPositions(s, s.pendingKickoff);
        s.mode = 'play'; s.banner = '';
        if (s.time >= C.MATCH_SECONDS) finish(s);
      }
      return;
    }
    if (s.mode !== 'play') return;

    s.time += dt;
    if (s.time >= C.MATCH_SECONDS) { finish(s); return; }
    s.momentum *= Math.exp(-0.05 * dt);
    if (s.ball.owner) s.momentum = clamp(s.momentum + (s.ball.owner.team === 0 ? 1.6 : -1.6) * dt, -100, 100);

    humanControl(s, input, dt);
    if (window.TideAI) window.TideAI.update(s, dt, api);
    // Apply AI targets to everyone the human is not driving.
    s.players.forEach(function (p, i) {
      if (i === s.controlled && !(s.ball.owner && s.ball.owner.team === 1 && false)) {
        if (i === s.controlled) return;
      }
      var base = T.aiSpeed * (p.team === 1 ? C.STAGES[s.stage].speed : 1);
      moveToward(p, p.tx, p.ty, base * p.speedFactor, dt);
      p.x = clamp(p.x, P.x + 10, P.right - 10);
      p.y = clamp(p.y, P.y + 10, P.bottom - 10);
    });
    ballPhysics(s, dt);
  }

  function finish(s) {
    s.mode = 'fulltime'; s.banner = '';
    var won = s.score[0] > s.score[1], drew = s.score[0] === s.score[1];
    s.result = won ? 'CUP TIE WON' : drew ? 'HONOURS EVEN' : 'CUP TIE LOST';
    if (won && s.stage === s.unlocked && s.unlocked < 2) s.unlocked++;
    if (won && s.stage === 2) s.result = 'TIDEWIND LIFT THE CUP';
    say(s, 'fulltime');
    if (won) burst(s, P.cx, P.cy, '#ffd166', 130);
    if (window.TideAudio) window.TideAudio.whistle();
  }

  var api = {
    passBall: passBall, shootBall: shootBall, tackle: tackle,
    clamp: clamp, dist: dist, moveToward: moveToward, say: say
  };

  window.TideWorld = {
    newState: newState, startMatch: startMatch, update: update,
    resetPositions: resetPositions, goal: goal, api: api, clamp: clamp
  };
})();
