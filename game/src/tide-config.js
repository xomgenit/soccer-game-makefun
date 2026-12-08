// TIDEWIND CUP — pitch geometry, kits, cup stages and tuning in one place.
(function () {
  'use strict';

  var VIEW = { w: 1280, h: 720 };
  // The whole pitch is always on screen: tactics read at a glance and a
  // screenshot never hides a goal, the ball, or either team.
  var PITCH = { x: 92, y: 118, w: 1096, h: 520 };
  PITCH.right = PITCH.x + PITCH.w;
  PITCH.bottom = PITCH.y + PITCH.h;
  PITCH.cx = PITCH.x + PITCH.w / 2;
  PITCH.cy = PITCH.y + PITCH.h / 2;
  var GOAL = { mouth: 104, depth: 34, top: PITCH.cy - 52, bottom: PITCH.cy + 52 };

  var MATCH_SECONDS = 120; // two real minutes, shown as a 0:00 -> 2:00 clock

  var HOME = {
    name: 'TIDEWIND', short: 'TID', shirt: '#0fb5a8', trim: '#ffffff',
    shorts: '#073b4c', socks: '#ffffff', keeper: '#ffd166'
  };

  // Three cup ties. Difficulty is honest numbers: legs, pressing, finishing.
  var STAGES = [
    {
      label: 'QUARTER-FINAL', name: 'GULLPORT', short: 'GUL',
      shirt: '#ffb703', trim: '#3a2a00', shorts: '#222222', socks: '#ffffff',
      keeper: '#ef476f', speed: 0.92, press: 1, reaction: 0.55, shot: 0.82,
      blurb: 'Loose marking. Learn the ropes.'
    },
    {
      label: 'SEMI-FINAL', name: 'IRONWORKS', short: 'IRN',
      shirt: '#d62828', trim: '#ffffff', shorts: '#161616', socks: '#161616',
      keeper: '#8ecae6', speed: 1.0, press: 2, reaction: 0.8, shot: 0.95,
      blurb: 'Two-man press. Pass early.'
    },
    {
      label: 'THE FINAL', name: 'CROWN REEF', short: 'CRW',
      shirt: '#6a4c93', trim: '#ffd166', shorts: '#241239', socks: '#ffd166',
      keeper: '#06d6a0', speed: 1.08, press: 2, reaction: 1.05, shot: 1.08,
      blurb: 'Champions. Ruthless finishing.'
    }
  ];

  // 7-a-side shape as fractions of pitch width/height, attacking left->right.
  // GK, two defenders, a pivot, two wide mids, one striker.
  var FORMATION = [
    { role: 'GK', fx: 0.035, fy: 0.50, num: 1 },
    { role: 'DF', fx: 0.20, fy: 0.26, num: 4 },
    { role: 'DF', fx: 0.20, fy: 0.74, num: 5 },
    { role: 'MF', fx: 0.38, fy: 0.50, num: 8 },
    { role: 'MF', fx: 0.48, fy: 0.18, num: 7 },
    { role: 'MF', fx: 0.48, fy: 0.82, num: 11 },
    { role: 'FW', fx: 0.66, fy: 0.50, num: 9 }
  ];

  var NAMES_HOME = ['Marsh', 'Pell', 'Okafor', 'Renn', 'Vidal', 'Sorin', 'Kade'];
  var NAMES_AWAY = [
    ['Brine', 'Holt', 'Marek', 'Fenn', 'Loza', 'Pruitt', 'Ash'],
    ['Kovac', 'Dunn', 'Reyes', 'Stahl', 'Ivers', 'Boone', 'Varga'],
    ['Sable', 'Orin', 'Castel', 'Miro', 'Lune', 'Petrov', 'Rey']
  ];

  var TUNING = {
    playerSpeed: 238, sprintBonus: 1.42, aiSpeed: 222,
    ballFriction: 0.55, passSpeed: 520, throughSpeed: 470,
    shotMin: 560, shotMax: 980, tackleRange: 46, tackleCooldown: 0.85,
    pickupRange: 24, keeperRange: 58, staminaDrain: 26, staminaRegen: 15
  };

  var COMMENTARY = {
    kickoff: ['We are under way at the Tidewind Bowl.', 'The cup tie begins — noise rolling off the harbour stand.'],
    pass: ['Neat triangle, Tidewind keeping it moving.', 'One touch, two touch — the press is chasing shadows.'],
    through: ['Slipped through the line! The crowd rises.', 'That pass splits the defence wide open.'],
    shot: ['Struck with real venom!', 'He lets fly — the keeper is scrambling!'],
    save: ['What a stop! Strong wrists from the keeper.', 'Denied at full stretch!'],
    tackle: ['Crunching challenge, ball won cleanly.', 'Read it, stepped in, away they go.'],
    goalHome: ['GOAL! The harbour end erupts!', 'Buried! Tidewind strike and the Bowl shakes!'],
    goalAway: ['Goal against the run of play. Silence in teal.', 'They have nicked one — Tidewind must respond.'],
    wide: ['Dragged wide of the far post.', 'Off target — groans all round.'],
    restart: ['Play resets, shape restored.', 'A breather while the ball is retrieved.'],
    fulltime: ['The whistle goes — that is the cup tie decided.', 'Full time at the Tidewind Bowl.']
  };

  window.TideConfig = {
    VIEW: VIEW, PITCH: PITCH, GOAL: GOAL, MATCH_SECONDS: MATCH_SECONDS,
    HOME: HOME, STAGES: STAGES, FORMATION: FORMATION,
    NAMES_HOME: NAMES_HOME, NAMES_AWAY: NAMES_AWAY,
    TUNING: TUNING, COMMENTARY: COMMENTARY
  };
})();
