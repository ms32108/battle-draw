/* Battle Draw – tiny synthesized sound engine (no audio files needed) */
(function () {
  'use strict';

  var ctx = null, master = null, noiseBuf = null;
  var enabled = true;
  var last = {};
  var MIN_GAP = {
    slash: 70, hit: 45, arrow: 70, sniper: 120, boom: 90, boomSm: 70, flame: 90, poof: 70,
    poofBig: 90, magic: 100, spawn: 45, erase: 70, click: 30, ui: 40, bite: 70, biteBig: 90,
    sweep: 150, swing: 60, pilum: 90, win: 1500, goo: 80, rise: 110, bone: 90, rock: 90,
    shuriken: 70, throw: 90, charge: 140, stomp: 150, crumb: 90, slip: 110, mineSet: 120,
    pour: 160, freeze: 160, lava: 160, build: 90, peel: 90, shoot: 55, snipe: 110, thud: 70,
    start: 200, step: 80, cruise: 120
  };

  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
      var len = Math.floor(ctx.sampleRate * 0.8);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; return false; }
    return true;
  }

  function resume() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    var t0 = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, ftype, f0, f1, delay) {
    var t0 = ctx.currentTime + (delay || 0);
    var s = ctx.createBufferSource(); s.buffer = noiseBuf;
    var f = ctx.createBiquadFilter(); f.type = ftype || 'lowpass';
    f.frequency.setValueAtTime(f0, t0);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t0, Math.random() * 0.3); s.stop(t0 + dur + 0.02);
  }

  var P = Math.random;

  var SFX = {
    click: function () { tone(540 + P() * 60, 0.05, 'triangle', 0.12, 760); },
    ui:    function () { tone(380, 0.07, 'triangle', 0.14, 520); },
    spawn: function () { tone(300 + P() * 80, 0.06, 'sine', 0.10, 520); },
    erase: function () { noise(0.09, 0.12, 'bandpass', 1400, 500); },
    slash: function () { noise(0.09, 0.16, 'highpass', 1800 + P() * 900, 900); tone(260 + P() * 60, 0.06, 'square', 0.05, 150); },
    pilum: function () { noise(0.14, 0.13, 'bandpass', 900, 2400); },
    arrow: function () { tone(760 + P() * 120, 0.075, 'triangle', 0.11, 300); noise(0.05, 0.06, 'highpass', 2500); },
    sniper: function () { noise(0.16, 0.30, 'lowpass', 3500, 300); tone(170, 0.13, 'sawtooth', 0.16, 55); },
    hit:   function () { tone(150 + P() * 40, 0.065, 'square', 0.11, 75); noise(0.05, 0.10, 'lowpass', 1100); },
    bite:  function () { tone(210 + P() * 40, 0.05, 'sawtooth', 0.09, 120); noise(0.04, 0.06, 'highpass', 2300); },
    sweep: function () { noise(0.22, 0.26, 'lowpass', 320, 80); tone(80, 0.22, 'sine', 0.28, 42); },
    boom:  function () {
      noise(0.5, 0.5, 'lowpass', 900, 60);
      tone(110, 0.4, 'sine', 0.42, 36);
    },
    flame: function () { noise(0.16, 0.085, 'bandpass', 700 + P() * 500, 1500); },
    magic: function () { tone(620 + P() * 140, 0.2, 'sine', 0.12, 1240); tone(930, 0.16, 'triangle', 0.06, 1500, 0.03); },
    poof:  function () { noise(0.12, 0.11, 'bandpass', 700, 260); tone(320, 0.07, 'triangle', 0.05, 180); },
    win:   function () {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) tone(notes[i], 0.22, 'triangle', 0.15, null, i * 0.11);
      noise(0.25, 0.05, 'highpass', 4000);
    },
    shoot:   function () { noise(0.07, 0.2, 'bandpass', 1900 + P() * 600, 600); tone(210 + P() * 40, 0.05, 'square', 0.06, 90); },
    snipe:   function () { noise(0.28, 0.42, 'lowpass', 5200, 260); tone(150, 0.22, 'sawtooth', 0.2, 44); },
    bone:    function () { tone(330 + P() * 80, 0.09, 'square', 0.07, 190); noise(0.05, 0.07, 'highpass', 1800); },
    rock:    function () { noise(0.09, 0.14, 'bandpass', 480, 300); },
    thud:    function () { tone(110 + P() * 30, 0.09, 'sine', 0.16, 55); noise(0.07, 0.12, 'lowpass', 700); },
    shuriken: function () { tone(1300 + P() * 300, 0.08, 'triangle', 0.08, 700); noise(0.05, 0.06, 'highpass', 3200); },
    throw:   function () { noise(0.14, 0.1, 'bandpass', 600, 1300); tone(300, 0.1, 'sine', 0.06, 520); },
    boomSm:  function () {
      noise(0.3, 0.32, 'lowpass', 1200, 90);
      tone(130, 0.24, 'sine', 0.28, 48);
    },
    poofBig: function () { noise(0.22, 0.2, 'bandpass', 520, 160); tone(200, 0.14, 'triangle', 0.1, 80); },
    goo:     function () { tone(340 + P() * 90, 0.12, 'sine', 0.12, 120); noise(0.08, 0.08, 'lowpass', 900); },
    rise:    function () { tone(150, 0.32, 'sawtooth', 0.1, 320); tone(110, 0.36, 'square', 0.05, 210, 0.04); noise(0.2, 0.07, 'bandpass', 420, 900); },
    swing:   function () { noise(0.07, 0.12, 'bandpass', 1200 + P() * 500, 500); },
    charge:  function () { noise(0.2, 0.16, 'lowpass', 500, 180); tone(90, 0.18, 'sawtooth', 0.12, 150); },
    stomp:   function () { tone(70, 0.3, 'sine', 0.42, 32); noise(0.24, 0.28, 'lowpass', 420, 70); },
    biteBig: function () { tone(150 + P() * 30, 0.1, 'sawtooth', 0.2, 70); noise(0.09, 0.14, 'highpass', 1500); },
    crumb:   function () { noise(0.1, 0.12, 'bandpass', 900, 300); },
    slip:    function () { tone(700 + P() * 200, 0.26, 'sine', 0.12, 180); tone(500, 0.2, 'triangle', 0.06, 140, 0.06); noise(0.08, 0.07, 'highpass', 2400); },
    mineSet: function () { tone(880, 0.05, 'square', 0.07, 660); tone(660, 0.05, 'square', 0.06, 880, 0.07); },
    pour:    function () { noise(0.18, 0.07, 'bandpass', 700 + P() * 300, 1500); },
    freeze:  function () { tone(1500 + P() * 300, 0.1, 'sine', 0.06, 2400); noise(0.08, 0.05, 'highpass', 3600); },
    lava:    function () { noise(0.2, 0.08, 'lowpass', 380, 160); tone(70, 0.16, 'sine', 0.07, 50); },
    build:   function () { tone(170 + P() * 30, 0.05, 'square', 0.08, 90); noise(0.05, 0.09, 'lowpass', 800); },
    peel:    function () { tone(460 + P() * 120, 0.06, 'triangle', 0.07, 900); },
    start:   function () { tone(392, 0.1, 'square', 0.1, null); tone(523.25, 0.1, 'square', 0.1, null, 0.1); tone(659.25, 0.18, 'square', 0.11, null, 0.2); }
  };

  window.BD_AUDIO = {
    unlock: resume,
    setEnabled: function (v) {
      enabled = !!v;
      if (master) master.gain.value = enabled ? 0.55 : 0;
      if (enabled && ctx) resume();
    },
    isEnabled: function () { return enabled; },
    play: function (name) {
      if (!enabled || !ctx) return;
      var now = performance.now();
      var gap = MIN_GAP[name] || 60;
      if (last[name] && now - last[name] < gap) return;
      last[name] = now;
      try { SFX[name] && SFX[name](); } catch (e) {}
    },
    /* call after setEnabled(true) when the audio context was created while muted */
    sync: function () { if (master) master.gain.value = enabled ? 0.55 : 0; }
  };
})();
