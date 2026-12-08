// Synthesised match sounds — whistle, boot thump, crowd swell. No assets.
(function () {
  'use strict';
  var ctx = null, muted = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    if (muted || !ensure()) return;
    var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain || 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur);
  }
  function noise(dur, gain, freq) {
    if (muted || !ensure()) return;
    var n = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, n, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    var g = ctx.createGain(); g.gain.value = gain;
    src.connect(filter); filter.connect(g); g.connect(ctx.destination);
    src.start();
  }
  window.TideAudio = {
    unlock: function () { ensure(); },
    toggle: function () { muted = !muted; return muted; },
    thump: function () { tone(120, 0.14, 'sine', 0.16, 55); noise(0.08, 0.05, 700); },
    kick: function () { tone(180, 0.08, 'sine', 0.07, 90); },
    whistle: function () { tone(2350, 0.5, 'square', 0.035); setTimeout(function () { tone(2350, 0.7, 'square', 0.035); }, 260); },
    cheer: function (home) {
      noise(home ? 1.6 : 0.8, home ? 0.22 : 0.08, home ? 900 : 500);
      if (home) [523, 659, 784].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.35, 'triangle', 0.07); }, i * 130);
      });
    }
  };
})();
