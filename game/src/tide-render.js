// Canvas rendering: striped pitch, stands, kits, HUD, menus and banners.
// Everything is drawn from state each frame — no images, no fonts to load.
(function () {
  'use strict';
  var C = window.TideConfig, P = C.PITCH, G = C.GOAL, V = C.VIEW;
  var FONT = '700 %spx "Trebuchet MS", Verdana, sans-serif';

  function font(px) { return FONT.replace('%s', px); }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(ctx, str, x, y, px, color, align) {
    ctx.font = font(px); ctx.fillStyle = color;
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  function clock(s) {
    var t = Math.min(C.MATCH_SECONDS, Math.floor(s.time));
    return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2);
  }

  function stands(ctx, s) {
    ctx.fillStyle = '#073b4c'; ctx.fillRect(0, 0, V.w, V.h);
    // Crowd dots in the bands around the pitch; they bounce on goals.
    var bounce = s.mode === 'goal' ? Math.abs(Math.sin(s.tick * 0.35)) * 5 : 0;
    for (var i = 0; i < 340; i++) {
      var seed = (i * 2654435761) % 1000 / 1000;
      var seed2 = (i * 40503) % 1000 / 1000;
      var top = i % 2 === 0;
      var x = 14 + seed * (V.w - 28);
      var y = top ? 96 + seed2 * 14 - bounce * seed : P.bottom + 8 + seed2 * 14 + bounce * seed;
      ctx.fillStyle = ['#ffd166', '#ffffff', '#0fb5a8', '#ef476f', '#8ecae6'][i % 5];
      ctx.beginPath(); ctx.arc(x, y, 3.1, 0, Math.PI * 2); ctx.fill();
    }
  }

  function pitch(ctx) {
    var stripes = 14, sw = P.w / stripes;
    for (var i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 ? '#2fa84f' : '#35bc58';
      ctx.fillRect(P.x + i * sw, P.y, sw + 1, P.h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3;
    ctx.strokeRect(P.x, P.y, P.w, P.h);
    ctx.beginPath(); ctx.moveTo(P.cx, P.y); ctx.lineTo(P.cx, P.bottom); ctx.stroke();
    ctx.beginPath(); ctx.arc(P.cx, P.cy, 78, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(P.cx, P.cy, 5, 0, Math.PI * 2); ctx.fill();
    [0, 1].forEach(function (side) {
      var dir = side === 0 ? 1 : -1;
      var gx = side === 0 ? P.x : P.right;
      ctx.strokeRect(side === 0 ? gx : gx - 150, P.cy - 150, 150, 300);
      ctx.strokeRect(side === 0 ? gx : gx - 62, P.cy - 78, 62, 156);
      ctx.beginPath(); ctx.arc(gx + dir * 104, P.cy, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.arc(gx + dir * 104, P.cy, 62, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93);
      ctx.stroke();
      // Goal frame + net.
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(side === 0 ? gx - G.depth : gx, G.top, G.depth, G.mouth);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
      ctx.strokeRect(side === 0 ? gx - G.depth : gx, G.top, G.depth, G.mouth);
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      for (var n = 1; n < 5; n++) {
        var nx = (side === 0 ? gx - G.depth : gx) + n * G.depth / 5;
        ctx.beginPath(); ctx.moveTo(nx, G.top); ctx.lineTo(nx, G.bottom); ctx.stroke();
      }
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    });
    // Corner arcs.
    [[P.x, P.y, 0], [P.right, P.y, Math.PI / 2], [P.right, P.bottom, Math.PI], [P.x, P.bottom, -Math.PI / 2]]
      .forEach(function (c) {
        ctx.beginPath(); ctx.arc(c[0], c[1], 16, c[2], c[2] + Math.PI / 2); ctx.stroke();
      });
  }

  function player(ctx, s, p, idx) {
    var kit = p.team === 0 ? C.HOME : C.STAGES[s.stage];
    var shirt = p.role === 'GK' ? kit.keeper : kit.shirt;
    var r = 16;
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 13, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
    if (idx === s.controlled && s.mode === 'play') {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 23 + Math.sin(s.tick * 0.18) * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(p.x - 8, p.y - 36); ctx.lineTo(p.x + 8, p.y - 36); ctx.lineTo(p.x, p.y - 26);
      ctx.closePath(); ctx.fill();
    }
    // Legs in stride, then shorts, then the shirt disc with its number.
    var stride = Math.sin(s.tick * 0.45 + p.num * 2) * (Math.hypot(p.vx, p.vy) > 30 ? 6 : 1.5);
    ctx.strokeStyle = kit.socks; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - 5, p.y + 8); ctx.lineTo(p.x - 6 + stride, p.y + 17); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x + 5, p.y + 8); ctx.lineTo(p.x + 6 - stride, p.y + 17); ctx.stroke();
    ctx.fillStyle = kit.shorts;
    ctx.beginPath(); ctx.arc(p.x, p.y + 6, 11, 0, Math.PI); ctx.fill();
    var lean = p.dive > 0 ? 10 : p.lunge > 0 ? 5 : 0;
    var bx = p.x + Math.cos(p.face) * lean, by = p.y - 2 + Math.sin(p.face) * lean * 0.4;
    ctx.fillStyle = shirt;
    ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = kit.trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(bx, by, r - 2, 0, Math.PI * 2); ctx.stroke();
    // Direction tick so facing reads at speed.
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx + Math.cos(p.face) * 10, by + Math.sin(p.face) * 10);
    ctx.lineTo(bx + Math.cos(p.face) * 19, by + Math.sin(p.face) * 19);
    ctx.stroke();
    text(ctx, String(p.num), bx, by + 1, 15, p.team === 0 ? '#073b4c' : '#ffffff');
    if (s.ball.owner === p) {
      ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 21, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function ball(ctx, s) {
    var b = s.ball;
    b.trail.forEach(function (t, i) {
      ctx.fillStyle = 'rgba(255,255,255,' + (i / b.trail.length * 0.35) + ')';
      ctx.beginPath(); ctx.arc(t.x, t.y - t.z * 0.35, 4 + i * 0.35, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(b.x + 2, b.y + 7, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
    var r = 9 + b.z * 0.045, by = b.y - b.z * 0.35;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(b.x, by, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#073b4c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#073b4c';
    for (var i = 0; i < 5; i++) {
      var a = s.tick * 0.06 + i * Math.PI * 2 / 5;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function hud(ctx, s) {
    var away = C.STAGES[s.stage];
    ctx.fillStyle = '#052e3d'; ctx.fillRect(0, 0, V.w, 92);
    ctx.fillStyle = '#0fb5a8'; ctx.fillRect(0, 92, V.w, 4);
    text(ctx, 'TIDEWIND CUP', 128, 30, 25, '#ffffff', 'left');
    text(ctx, away.label + ' · vs ' + away.name, 128, 62, 17, '#8ecae6', 'left');
    // Score bug: kits, score, clock — always legible.
    rr(ctx, 430, 12, 420, 68, 12); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.fillStyle = C.HOME.shirt; rr(ctx, 442, 22, 92, 48, 8); ctx.fill();
    text(ctx, 'TID', 488, 47, 24, '#073b4c');
    ctx.fillStyle = away.shirt; rr(ctx, 746, 22, 92, 48, 8); ctx.fill();
    text(ctx, away.short, 792, 47, 24, '#ffffff');
    text(ctx, s.score[0] + ' – ' + s.score[1], 640, 38, 36, '#073b4c');
    text(ctx, clock(s) + ' / 2:00', 640, 68, 17, '#d62828');
    // Momentum meter.
    text(ctx, 'MOMENTUM', 1120, 24, 14, '#8ecae6');
    rr(ctx, 980, 38, 280, 16, 8); ctx.fillStyle = '#123f52'; ctx.fill();
    var mw = Math.abs(s.momentum) / 100 * 140;
    ctx.fillStyle = s.momentum >= 0 ? '#0fb5a8' : '#ef476f';
    if (s.momentum >= 0) ctx.fillRect(1120, 38, mw, 16);
    else ctx.fillRect(1120 - mw, 38, mw, 16);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(1118, 36, 4, 20);
    // Stamina + shot charge.
    text(ctx, 'STAMINA', 980, 70, 13, '#8ecae6', 'left');
    rr(ctx, 1062, 62, 198, 13, 6); ctx.fillStyle = '#123f52'; ctx.fill();
    ctx.fillStyle = s.stamina > 28 ? '#ffd166' : '#ef476f';
    rr(ctx, 1062, 62, 198 * s.stamina / 100, 13, 6); ctx.fill();
    if (s.charging) {
      rr(ctx, 430, 84, 420, 0, 0);
      ctx.fillStyle = '#123f52'; ctx.fillRect(490, 84, 300, 7);
      ctx.fillStyle = s.charge > 0.82 ? '#ef476f' : '#ffd166';
      ctx.fillRect(490, 84, 300 * s.charge, 7);
    }
    // Commentary ticker along the bottom.
    ctx.fillStyle = '#052e3d'; ctx.fillRect(0, V.h - 46, V.w, 46);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(0, V.h - 46, 8, 46);
    text(ctx, s.commentary, 28, V.h - 23, 19, '#ffffff', 'left');
    text(ctx, 'WASD move · X pass/tackle · C through · hold SPACE shoot · SHIFT sprint · Q switch',
      V.w - 24, V.h - 23, 14, '#8ecae6', 'right');
  }

  function banner(ctx, s) {
    if (!s.banner) return;
    var pop = s.mode === 'goal' ? 1 + Math.max(0, s.freeze - 2.3) * 0.25 : 1;
    ctx.fillStyle = 'rgba(5,46,61,0.86)';
    rr(ctx, P.cx - 310 * pop, 262, 620 * pop, 112, 18); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, s.banner, P.cx, 304, 42 * pop, '#ffd166');
    text(ctx, s.bannerSub, P.cx, 344, 23, '#ffffff');
  }

  function menu(ctx, s) {
    ctx.fillStyle = 'rgba(5,46,61,0.78)'; ctx.fillRect(0, 92, V.w, V.h - 92);
    text(ctx, 'TIDEWIND CUP', P.cx, 168, 64, '#ffd166');
    text(ctx, '7-a-side cup football · 2-minute ties · win to advance', P.cx, 212, 21, '#ffffff');
    C.STAGES.forEach(function (st, i) {
      var x = 190 + i * 310, y = 258, locked = i > s.unlocked;
      rr(ctx, x, y, 280, 168, 16);
      ctx.fillStyle = locked ? 'rgba(255,255,255,0.14)' : '#ffffff'; ctx.fill();
      if (i === s.stage && !locked) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5; ctx.stroke(); }
      ctx.fillStyle = st.shirt; rr(ctx, x + 18, y + 16, 244, 44, 9); ctx.fill();
      text(ctx, st.name, x + 140, y + 39, 24, '#ffffff');
      text(ctx, st.label, x + 140, y + 82, 16, locked ? '#8ecae6' : '#d62828');
      text(ctx, locked ? 'Win the previous tie to unlock' : st.blurb, x + 140, y + 116, 14.5, locked ? '#8ecae6' : '#073b4c');
      text(ctx, locked ? 'LOCKED' : 'Press ' + (i + 1) + ' / click', x + 140, y + 146, 15, locked ? '#8ecae6' : '#0a7d74');
    });
    text(ctx, 'ENTER / click a card to kick off', P.cx, 472, 23, '#ffd166');
    text(ctx, 'WASD move · X pass or tackle · C through-ball · hold SPACE to charge a shot (mouse aims it)',
      P.cx, 510, 18, '#ffffff');
    text(ctx, 'SHIFT sprint (stamina) · Q switch player · P pause · H help · M sound',
      P.cx, 540, 18, '#ffffff');
    text(ctx, 'Shape a move: pass, sprint into space, through-ball, finish. Chasing alone gets pressed.',
      P.cx, 582, 17, '#8ecae6');
  }

  function fulltime(ctx, s) {
    ctx.fillStyle = 'rgba(5,46,61,0.80)'; ctx.fillRect(0, 92, V.w, V.h - 92);
    var away = C.STAGES[s.stage];
    text(ctx, 'FULL TIME', P.cx, 196, 58, '#ffd166');
    text(ctx, s.result, P.cx, 250, 30, '#ffffff');
    rr(ctx, 390, 292, 500, 110, 16); ctx.fillStyle = '#ffffff'; ctx.fill();
    text(ctx, 'TID  ' + s.score[0] + ' – ' + s.score[1] + '  ' + away.short, P.cx, 332, 42, '#073b4c');
    text(ctx, away.label + ' · ' + away.name, P.cx, 374, 18, '#52707d');
    text(ctx, 'Shots ' + s.stats.shots[0] + '–' + s.stats.shots[1] +
      ' · Passes ' + s.stats.passes + ' · Tackles won ' + s.stats.tackles +
      ' · Saves ' + s.stats.saves, P.cx, 442, 19, '#ffffff');
    var next = s.score[0] > s.score[1] && s.stage < 2;
    text(ctx, next ? 'ENTER: next cup tie · R: replay · ESC: menu'
      : 'ENTER / R: play again · ESC: menu', P.cx, 496, 21, '#ffd166');
  }

  function overlay(ctx, s) {
    if (s.help) {
      ctx.fillStyle = 'rgba(5,46,61,0.88)'; rr(ctx, 340, 170, 600, 360, 18); ctx.fill();
      ctx.strokeStyle = '#0fb5a8'; ctx.lineWidth = 3; ctx.stroke();
      text(ctx, 'HOW TO PLAY', P.cx, 212, 32, '#ffd166');
      var lines = [
        'WASD / arrows — move the ringed player',
        'X or click — pass to the best-placed team-mate',
        'C — through-ball into space ahead of a runner',
        'Hold SPACE — charge a shot; release to strike',
        'Mouse height aims the shot at a corner',
        'SHIFT — sprint, drains the stamina bar',
        'X without the ball — tackle / press',
        'Q — switch player · P pause · M sound',
        'Win the tie to unlock the next round.'
      ];
      lines.forEach(function (l, i) { text(ctx, l, P.cx, 262 + i * 30, 18, '#ffffff'); });
    } else if (s.paused) {
      ctx.fillStyle = 'rgba(5,46,61,0.72)'; ctx.fillRect(0, 92, V.w, V.h - 92);
      text(ctx, 'PAUSED', P.cx, 330, 54, '#ffd166');
      text(ctx, 'P to resume · R restart tie · ESC menu', P.cx, 386, 20, '#ffffff');
    }
  }

  function draw(ctx, s) {
    ctx.save();
    if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
    stands(ctx, s);
    pitch(ctx);
    // Aim arrow while charging a shot.
    if (s.charging && s.ball.owner) {
      ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 5; ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.moveTo(s.ball.x, s.ball.y);
      ctx.lineTo(P.right - 8, P.cy + (window.TideInput.mouse.y - P.cy) * 0.55); ctx.stroke();
      ctx.setLineDash([]);
    }
    var order = s.players.slice().sort(function (a, b) { return a.y - b.y; });
    order.forEach(function (p) { player(ctx, s, p, s.players.indexOf(p)); });
    ball(ctx, s);
    s.particles.forEach(function (pt) {
      ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(pt.spin);
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color; ctx.fillRect(-pt.size / 2, -pt.size / 3, pt.size, pt.size * 0.66);
      ctx.restore();
    });
    ctx.globalAlpha = 1;
    ctx.restore();
    if (s.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + (s.flash * 0.55) + ')';
      ctx.fillRect(0, 0, V.w, V.h);
    }
    hud(ctx, s);
    if (s.mode === 'menu') menu(ctx, s);
    else if (s.mode === 'fulltime') fulltime(ctx, s);
    else banner(ctx, s);
    overlay(ctx, s);
  }

  window.TideRender = { draw: draw, clock: clock };
})();
