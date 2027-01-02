/* Battle Draw v2 – original procedural sprites for every unit and terrain tool */
(function () {
  'use strict';

  var INK = '#1f2024';
  var CELL = 128, GROUND = 104;
  var TAU = Math.PI * 2;

  /* ------------------------------ helpers ------------------------------ */
  function fs(ctx, fill, lw) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw !== 0) { ctx.lineWidth = (lw === undefined ? 3.6 : lw); ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
  }
  function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); }
  function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r === undefined ? 8 : r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function poly(ctx, pts) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }
  function line(ctx, x1, y1, x2, y2, w, col) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.lineWidth = w || 3; ctx.strokeStyle = col || INK; ctx.lineCap = 'round'; ctx.stroke();
  }
  function glow(ctx, x, y, r, col1, col2) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col1 || 'rgba(255,255,255,.9)'); g.addColorStop(1, col2 || 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  /* a classic bean body, centred at x=64, spanning top..bottom */
  function bean(ctx, color, top, bottom, hw, lw) {
    var r = hw;
    ctx.beginPath();
    ctx.moveTo(64 - hw, top + r * 1.15);
    ctx.bezierCurveTo(64 - hw, top - 4, 64 + hw, top - 4, 64 + hw, top + r * 1.15);
    ctx.lineTo(64 + hw, bottom - r * 0.9);
    ctx.bezierCurveTo(64 + hw, bottom + 4, 64 - hw, bottom + 4, 64 - hw, bottom - r * 0.9);
    ctx.closePath();
    fs(ctx, color, lw);
  }
  function face(ctx, y, gap, rad, look) {
    // two white eyes with pupils, look = -1..1 (pupil offset)
    var lx = look === undefined ? 0.6 : look;
    [-1, 1].forEach(function (s) {
      circ(ctx, 64 + s * gap, y, rad); fs(ctx, '#fff', 2.6);
      circ(ctx, 64 + s * gap + lx, y + 0.5, rad * 0.48); ctx.fillStyle = INK; ctx.fill();
    });
  }

  /* ------------------------------ drawing table ------------------------------ */
  var DRAW = {};

  /* ============ ARMY ============ */
  DRAW.soldier = function (ctx) {
    // legs
    rr(ctx, 52, 92, 9, 14, 4); fs(ctx, '#37506b', 3);
    rr(ctx, 67, 92, 9, 14, 4); fs(ctx, '#37506b', 3);
    // rifle behind arm
    line(ctx, 78, 72, 114, 58, 5, INK); line(ctx, 78, 72, 114, 58, 2.2, '#8a929c');
    poly(ctx, [[72, 74], [86, 68], [88, 74], [76, 80]]); fs(ctx, '#6b4a2d', 3);
    bean(ctx, '#3a6ed8', 36, 98, 21);
    // helmet
    ctx.beginPath(); ctx.arc(64, 47, 24, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(88, 47); ctx.lineTo(40, 47); ctx.closePath();
    fs(ctx, '#4c5a3c', 3.6);
    ell(ctx, 64, 46, 26, 5); fs(ctx, '#3d4931', 3.2);
    // face
    face(ctx, 57, 8.5, 5.2);
    line(ctx, 60, 68, 68, 68, 2.6, INK);
    // arm holding rifle
    circ(ctx, 82, 74, 6); fs(ctx, '#3a6ed8', 3);
    rr(ctx, 42, 66, 9, 16, 4); fs(ctx, '#33549c', 3);
  };

  DRAW.flamethrower = function (ctx) {
    // fuel tanks on the back
    rr(ctx, 26, 56, 18, 36, 8); fs(ctx, '#d8a226', 3.6);
    rr(ctx, 30, 52, 16, 12, 5); fs(ctx, '#b98217', 3.2);
    rr(ctx, 32, 66, 12, 6, 2); ctx.fillStyle = '#f4e6b0'; ctx.fill();
    // hose
    ctx.beginPath(); ctx.moveTo(36, 88); ctx.quadraticCurveTo(42, 104, 70, 82); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(36, 88); ctx.quadraticCurveTo(42, 104, 70, 82); ctx.lineWidth = 2; ctx.strokeStyle = '#d8a226'; ctx.stroke();
    bean(ctx, '#34363f', 38, 98, 21);
    // mask
    rr(ctx, 44, 50, 40, 18, 8); fs(ctx, '#8f96a3', 3.2);
    circ(ctx, 54, 57, 6); fs(ctx, '#e0483e', 2.8); circ(ctx, 74, 57, 6); fs(ctx, '#e0483e', 2.8);
    circ(ctx, 52.5, 55.5, 1.8); ctx.fillStyle = '#ffd9c9'; ctx.fill();
    circ(ctx, 72.5, 55.5, 1.8); ctx.fillStyle = '#ffd9c9'; ctx.fill();
    rr(ctx, 56, 67, 16, 9, 3); fs(ctx, '#5c626d', 2.8);
    circ(ctx, 56, 72, 3); ctx.fillStyle = INK; ctx.fill(); circ(ctx, 72, 72, 3); ctx.fillStyle = INK; ctx.fill();
    // nozzle gun
    rr(ctx, 74, 74, 36, 9, 4); fs(ctx, '#4a4f5a', 3.4);
    rr(ctx, 106, 70, 9, 17, 3); fs(ctx, '#e58a2b', 3.2);
    rg: {
      // ignite spark
      circ(ctx, 120, 79, 4.5); ctx.fillStyle = '#ffb02e'; ctx.fill();
      circ(ctx, 121, 78, 2.2); ctx.fillStyle = '#fff3b0'; ctx.fill();
    }
    circ(ctx, 82, 83, 6); fs(ctx, '#34363f', 3);
  };

  DRAW.sniper = function (ctx) {
    rr(ctx, 52, 92, 9, 14, 4); fs(ctx, '#5f6b46', 3);
    rr(ctx, 67, 92, 9, 14, 4); fs(ctx, '#5f6b46', 3);
    // long rifle
    line(ctx, 62, 74, 122, 62, 6, INK); line(ctx, 62, 74, 122, 62, 3, '#5a5f68');
    rr(ctx, 82, 58, 20, 7, 3); fs(ctx, '#2e3239', 2.8); // scope
    rr(ctx, 60, 74, 18, 9, 3); fs(ctx, '#6b4a2d', 3);  // stock
    bean(ctx, '#b8a06c', 38, 98, 21);
    // boonie hat
    ell(ctx, 64, 44, 34, 7); fs(ctx, '#8c7a4c', 3.4);
    ctx.beginPath(); ctx.moveTo(44, 45); ctx.quadraticCurveTo(48, 24, 64, 24); ctx.quadraticCurveTo(80, 24, 84, 45); ctx.closePath();
    fs(ctx, '#9c8957', 3.6);
    line(ctx, 46, 41, 82, 41, 3.2, '#6b5c37');
    face(ctx, 57, 8.5, 5, 0.9);
    circ(ctx, 82, 76, 6); fs(ctx, '#b8a06c', 3);
    rr(ctx, 42, 66, 9, 16, 4); fs(ctx, '#8f7a4d', 3);
  };

  DRAW.roman = function (ctx) {
    rr(ctx, 52, 92, 9, 14, 4); fs(ctx, '#8a3a2a', 3);
    rr(ctx, 67, 92, 9, 14, 4); fs(ctx, '#8a3a2a', 3);
    // sword
    line(ctx, 84, 76, 116, 48, 5, INK); line(ctx, 84, 76, 116, 48, 2.2, '#cfd6de');
    line(ctx, 82, 70, 92, 80, 5, '#c99b2e');
    bean(ctx, '#bd282d', 36, 98, 21);
    // tunic skirt
    poly(ctx, [[46, 84], [82, 84], [86, 98], [64, 94], [42, 98]]); fs(ctx, '#a11f25', 3);
    // helmet
    ctx.beginPath(); ctx.arc(64, 46, 23, Math.PI, TAU); ctx.closePath(); fs(ctx, '#d0a131', 3.6);
    rr(ctx, 40, 44, 48, 7, 3); fs(ctx, '#b8871f', 3.2);
    // plume
    ctx.beginPath(); ctx.moveTo(48, 28); ctx.quadraticCurveTo(62, 4, 86, 26); ctx.quadraticCurveTo(66, 18, 48, 28); fs(ctx, '#e0483e', 3.2);
    // shield (left)
    ell(ctx, 38, 78, 16, 19); fs(ctx, '#c99b2e', 4);
    ell(ctx, 38, 78, 10, 12); fs(ctx, '#e3bd55', 2.6);
    circ(ctx, 38, 78, 4.5); fs(ctx, '#a67c1f', 2.4);
    // face
    face(ctx, 58, 8.5, 5, 0.5);
    line(ctx, 60, 69, 68, 69, 2.6, INK);
    circ(ctx, 84, 76, 6); fs(ctx, '#bd282d', 3);
  };

  DRAW.grenadier = function (ctx) {
    rr(ctx, 52, 92, 9, 14, 4); fs(ctx, '#2f4f44', 3);
    rr(ctx, 67, 92, 9, 14, 4); fs(ctx, '#2f4f44', 3);
    bean(ctx, '#60acb2', 38, 98, 21);
    // helmet
    ctx.beginPath(); ctx.arc(64, 48, 24, Math.PI * 0.98, Math.PI * 2.02); ctx.closePath(); fs(ctx, '#3f6b57', 3.6);
    rr(ctx, 40, 46, 48, 6, 3); fs(ctx, '#325746', 3.2);
    face(ctx, 58, 8.5, 5.2);
    // bandolier
    line(ctx, 46, 64, 82, 90, 8, INK); line(ctx, 46, 64, 82, 90, 4, '#7a4b2a');
    [0.2, 0.45, 0.7].forEach(function (t) { circ(ctx, 46 + 36 * t, 64 + 26 * t, 3.2); fs(ctx, '#4f5a3a', 2.2); });
    // arm + grenade
    line(ctx, 80, 70, 96, 54, 9, INK); line(ctx, 80, 70, 96, 54, 4.6, '#60acb2');
    ell(ctx, 100, 46, 8, 9); fs(ctx, '#4e5a3c', 3.2);
    line(ctx, 100, 37, 100, 30, 3, INK); circ(ctx, 100, 29, 2.6); ctx.fillStyle = '#ffb02e'; ctx.fill();
    // pouch
    rr(ctx, 44, 80, 12, 12, 3); fs(ctx, '#3f6b57', 3);
  };

  DRAW.archer = function (ctx) {
    // quiver on back
    rr(ctx, 26, 48, 13, 34, 5); fs(ctx, '#7a5230', 3.2);
    line(ctx, 30, 50, 26, 34, 3, '#e8e2cf'); line(ctx, 36, 50, 38, 34, 3, '#e0483e');
    rr(ctx, 52, 92, 9, 14, 4); fs(ctx, '#4e3b22', 3);
    rr(ctx, 67, 92, 9, 14, 4); fs(ctx, '#4e3b22', 3);
    bean(ctx, '#ab87c4', 38, 98, 21);
    // hood
    ctx.beginPath(); ctx.moveTo(40, 52); ctx.quadraticCurveTo(40, 26, 68, 24); ctx.quadraticCurveTo(74, 34, 86, 42); ctx.quadraticCurveTo(80, 48, 86, 52); ctx.closePath();
    fs(ctx, '#4f8a4b', 3.6);
    face(ctx, 58, 8.5, 5.2, 0.8);
    // bow
    ctx.beginPath(); ctx.moveTo(100, 36); ctx.quadraticCurveTo(124, 72, 100, 104); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(100, 36); ctx.quadraticCurveTo(124, 72, 100, 104); ctx.lineWidth = 3.2; ctx.strokeStyle = '#8a5a2b'; ctx.stroke();
    line(ctx, 100, 37, 100, 103, 1.8, '#d8d2c0');
    line(ctx, 58, 73, 110, 73, 3.2, INK); line(ctx, 58, 73, 110, 73, 1.4, '#c9a56a');
    poly(ctx, [[110, 67], [120, 73], [110, 79]]); fs(ctx, '#cfd6de', 2.4);
    circ(ctx, 86, 76, 6); fs(ctx, '#ab87c4', 3);
  };

  DRAW.cavalry = function (ctx) {
    // horse tail
    ctx.beginPath(); ctx.moveTo(28, 68); ctx.quadraticCurveTo(10, 62, 8, 84); ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(28, 68); ctx.quadraticCurveTo(10, 62, 8, 84); ctx.lineWidth = 4.6; ctx.strokeStyle = '#6b4a8a'; ctx.stroke();
    // horse legs
    [[34, 88], [46, 88], [76, 88], [88, 88]].forEach(function (p) {
      rr(ctx, p[0], p[1], 8, 18, 4); fs(ctx, '#e9e4ee', 3.2);
      rr(ctx, p[0], p[1] + 13, 8, 5, 2); ctx.fillStyle = '#5a4a66'; ctx.fill();
    });
    // horse body
    ell(ctx, 58, 76, 34, 20); fs(ctx, '#f4f0f8', 3.8);
    // neck & head
    poly(ctx, [[76, 66], [94, 44], [106, 50], [92, 80]]); fs(ctx, '#f4f0f8', 3.8);
    ell(ctx, 102, 44, 14, 10, -0.25); fs(ctx, '#f4f0f8', 3.6);
    poly(ctx, [[94, 34], [97, 24], [102, 34]]); fs(ctx, '#f4f0f8', 3);
    // mane
    ctx.beginPath(); ctx.moveTo(80, 62); ctx.quadraticCurveTo(86, 42, 98, 32); ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(80, 62); ctx.quadraticCurveTo(86, 42, 98, 32); ctx.lineWidth = 4.4; ctx.strokeStyle = '#7a5aa0'; ctx.stroke();
    circ(ctx, 106, 42, 2.4); ctx.fillStyle = INK; ctx.fill();
    line(ctx, 112, 47, 116, 47, 2, INK);
    // saddle
    ell(ctx, 58, 60, 22, 8); fs(ctx, '#7a4b9a', 3.4);
    // rider
    rr(ctx, 52, 44, 12, 20, 7); fs(ctx, '#6f4a9a', 3.4);
    circ(ctx, 58, 32, 13); fs(ctx, '#7f57ad', 3.6);
    // rider helmet & plume
    ctx.beginPath(); ctx.arc(58, 29, 13.5, Math.PI, TAU); ctx.closePath(); fs(ctx, '#d0a131', 3.2);
    line(ctx, 44, 29, 72, 29, 5, '#d0a131');
    ctx.beginPath(); ctx.moveTo(52, 16); ctx.quadraticCurveTo(40, 6, 34, 18); ctx.lineWidth = 6; ctx.strokeStyle = '#e0483e'; ctx.stroke();
    // rider face
    circ(ctx, 55, 33, 1.9); ctx.fillStyle = INK; ctx.fill(); circ(ctx, 62, 33, 1.9); ctx.fillStyle = INK; ctx.fill();
    // lance
    line(ctx, 80, 72, 122, 20, 4.6, INK); line(ctx, 80, 72, 122, 20, 2, '#c9a56a');
    poly(ctx, [[118, 14], [126, 16], [123, 25]]); fs(ctx, '#cfd6de', 2.4);
  };

  DRAW.ninja = function (ctx) {
    rr(ctx, 52, 92, 9, 14, 4); fs(ctx, '#22242e', 3);
    rr(ctx, 67, 92, 9, 14, 4); fs(ctx, '#22242e', 3);
    // katana on back
    line(ctx, 34, 82, 92, 28, 5.4, INK); line(ctx, 34, 82, 92, 28, 2.2, '#cfd6de');
    line(ctx, 34, 82, 42, 75, 5, '#8a2b2b');
    bean(ctx, '#363848', 36, 98, 21);
    // eye slit (skin band)
    rr(ctx, 43, 46, 42, 13, 6); fs(ctx, '#f0c49c', 3);
    [-1, 1].forEach(function (s) {
      circ(ctx, 64 + s * 9, 52.5, 4.4); fs(ctx, '#fff', 2.2);
      circ(ctx, 64 + s * 9 + 1, 52.5, 1.8); ctx.fillStyle = INK; ctx.fill();
    });
    // headband
    rr(ctx, 42, 42, 44, 6, 3); fs(ctx, '#dc3b34', 2.6);
    ctx.beginPath(); ctx.moveTo(86, 45); ctx.lineTo(100, 38); ctx.lineTo(96, 46); ctx.lineTo(104, 48); ctx.lineTo(86, 50); ctx.closePath(); fs(ctx, '#dc3b34', 2.6);
    // shuriken
    ctx.save(); ctx.translate(98, 68); ctx.rotate(0.5);
    for (var i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); poly(ctx, [[0, -10], [3, -3], [10, 0], [3, 3], [0, 10], [-3, 3], [-10, 0], [-3, -3]]); ctx.fillStyle = '#b8c0cc'; ctx.fill(); }
    ctx.restore();
  };

  /* ============ ANIMALS ============ */
  DRAW.boar = function (ctx) {
    // legs
    [[34, 86], [48, 86], [72, 86], [84, 86]].forEach(function (p) { rr(ctx, p[0], p[1], 9, 18, 4); fs(ctx, '#5f3f28', 3.2); });
    // tail
    ctx.beginPath(); ctx.moveTo(24, 68); ctx.quadraticCurveTo(12, 58, 18, 50); ctx.lineWidth = 4.4; ctx.strokeStyle = INK; ctx.stroke();
    // body
    ell(ctx, 58, 74, 36, 22); fs(ctx, '#906241', 3.8);
    // bristle mane
    for (var i = 0; i < 7; i++) {
      var x = 36 + i * 7;
      poly(ctx, [[x, 56 - (i > 2 && i < 5 ? 4 : 0)], [x + 3, 44 - (i > 1 && i < 6 ? 5 : 0)], [x + 7, 55]]); fs(ctx, '#6f4526', 2.4);
    }
    // head
    ell(ctx, 98, 66, 20, 17); fs(ctx, '#7d5434', 3.8);
    ell(ctx, 114, 70, 10, 9); fs(ctx, '#b9837a', 3.4);
    circ(ctx, 112, 69, 1.8); ctx.fillStyle = INK; ctx.fill(); circ(ctx, 116, 73, 1.8); ctx.fillStyle = INK; ctx.fill();
    // tusk
    ctx.beginPath(); ctx.moveTo(108, 78); ctx.quadraticCurveTo(114, 88, 106, 90); ctx.quadraticCurveTo(104, 84, 103, 79); ctx.closePath(); fs(ctx, '#f6f0dc', 2.6);
    // ear
    poly(ctx, [[84, 50], [90, 38], [97, 50]]); fs(ctx, '#7d5434', 3);
    // eye
    circ(ctx, 98, 60, 4.4); fs(ctx, '#fff', 2.2); circ(ctx, 99.5, 60, 1.9); ctx.fillStyle = INK; ctx.fill();
    // fur strokes
    line(ctx, 42, 74, 52, 70, 2.2, '#6f4526'); line(ctx, 62, 84, 72, 80, 2.2, '#6f4526');
  };

  DRAW.rat = function (ctx) {
    // tail
    ctx.beginPath(); ctx.moveTo(34, 88); ctx.quadraticCurveTo(6, 92, 12, 70); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(34, 88); ctx.quadraticCurveTo(6, 92, 12, 70); ctx.lineWidth = 2.8; ctx.strokeStyle = '#e8a0a8'; ctx.stroke();
    // feet
    ell(ctx, 46, 99, 8, 4); fs(ctx, '#d98f98', 2.6); ell(ctx, 74, 99, 8, 4); fs(ctx, '#d98f98', 2.6);
    // body
    ell(ctx, 56, 82, 28, 19); fs(ctx, '#8a7d74', 3.8);
    // belly
    ell(ctx, 56, 90, 18, 8); ctx.fillStyle = '#b5a79c'; ctx.fill();
    // head
    ell(ctx, 92, 74, 20, 16, -0.1); fs(ctx, '#8a7d74', 3.8);
    ell(ctx, 108, 80, 8, 6.5); fs(ctx, '#b5a79c', 3);
    circ(ctx, 112, 79, 2.4); ctx.fillStyle = '#e88a94'; ctx.fill();
    // teeth
    rr(ctx, 103, 87, 5, 6, 1.5); fs(ctx, '#fff', 2);
    // ear
    circ(ctx, 82, 56, 9); fs(ctx, '#8a7d74', 3.2); circ(ctx, 82, 57, 4.6); ctx.fillStyle = '#e8a0a8'; ctx.fill();
    // eye
    circ(ctx, 96, 69, 4.2); fs(ctx, '#fff', 2.2); circ(ctx, 97, 69, 1.9); ctx.fillStyle = INK; ctx.fill();
    // whiskers
    line(ctx, 106, 82, 120, 78, 1.6, INK); line(ctx, 106, 85, 120, 88, 1.6, INK);
  };

  DRAW.ant = function (ctx) {
    // legs
    [[66, 80], [62, 84], [58, 88]].forEach(function (p, i) {
      line(ctx, p[0], p[1], p[0] - 18, p[1] + 16 + i * 2, 4.4, INK);
      line(ctx, p[0], p[1], p[0] + 20, p[1] + 16 + i * 2, 4.4, INK);
    });
    // abdomen
    ell(ctx, 40, 72, 22, 17); fs(ctx, '#963a28', 3.8);
    ell(ctx, 34, 68, 12, 7, -0.3); ctx.fillStyle = '#b8543e'; ctx.fill();
    // thorax
    ell(ctx, 70, 76, 14, 12); fs(ctx, '#8a3322', 3.6);
    // head
    ell(ctx, 98, 70, 16, 14); fs(ctx, '#963a28', 3.8);
    // mandibles
    poly(ctx, [[110, 74], [122, 70], [112, 82]]); fs(ctx, '#5f2418', 2.6);
    poly(ctx, [[110, 82], [121, 86], [111, 90]]); fs(ctx, '#5f2418', 2.6);
    // antennae
    ctx.beginPath(); ctx.moveTo(98, 58); ctx.quadraticCurveTo(104, 40, 118, 34); ctx.lineWidth = 3.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(92, 57); ctx.quadraticCurveTo(92, 42, 106, 28); ctx.lineWidth = 3.6; ctx.strokeStyle = INK; ctx.stroke();
    // eye
    circ(ctx, 104, 66, 3.8); fs(ctx, '#fff', 2.2); circ(ctx, 105, 66, 1.7); ctx.fillStyle = INK; ctx.fill();
  };

  DRAW.ape = function (ctx) {
    // legs/feet
    ell(ctx, 42, 100, 14, 6); fs(ctx, '#6f6e7c', 3.2); ell(ctx, 86, 100, 14, 6); fs(ctx, '#6f6e7c', 3.2);
    // arms (long, knuckles on ground)
    rr(ctx, 20, 58, 18, 46, 9); fs(ctx, '#7d7c8a', 3.8);
    rr(ctx, 90, 58, 18, 46, 9); fs(ctx, '#7d7c8a', 3.8);
    ell(ctx, 29, 100, 12, 6); fs(ctx, '#6f6e7c', 3);
    ell(ctx, 99, 100, 12, 6); fs(ctx, '#6f6e7c', 3);
    // body
    ell(ctx, 64, 76, 31, 28); fs(ctx, '#8b8a96', 3.8);
    // chest
    ell(ctx, 64, 82, 16, 15); ctx.fillStyle = '#a9a8b4'; ctx.fill();
    // head
    circ(ctx, 64, 44, 22); fs(ctx, '#8b8a96', 3.8);
    // face mask
    ell(ctx, 64, 50, 15, 13); ctx.fillStyle = '#c9b6ac'; ctx.fill();
    // brow
    rr(ctx, 46, 34, 36, 9, 4); fs(ctx, '#6f6e7c', 3);
    [-1, 1].forEach(function (s) { circ(ctx, 64 + s * 7.5, 44, 3); ctx.fillStyle = INK; ctx.fill(); });
    // nose & mouth
    circ(ctx, 62, 52, 1.8); ctx.fillStyle = INK; ctx.fill(); circ(ctx, 67, 52, 1.8); ctx.fillStyle = INK; ctx.fill();
    line(ctx, 56, 59, 72, 59, 2.8, INK);
    // ears
    circ(ctx, 42, 44, 6.5); fs(ctx, '#7d7c8a', 3); circ(ctx, 86, 44, 6.5); fs(ctx, '#7d7c8a', 3);
  };

  DRAW.alligator = function (ctx) {
    // tail
    ctx.beginPath(); ctx.moveTo(26, 82); ctx.quadraticCurveTo(8, 80, 4, 66); ctx.quadraticCurveTo(16, 74, 30, 72); ctx.closePath(); fs(ctx, '#5c743e', 3.8);
    // legs
    [[32, 88], [52, 90], [74, 88]].forEach(function (p) { rr(ctx, p[0], p[1], 14, 12, 5); fs(ctx, '#4c6233', 3.2); });
    // body
    rr(ctx, 20, 68, 80, 24, 12); fs(ctx, '#5c743e', 3.8);
    // belly
    rr(ctx, 26, 82, 66, 8, 4); ctx.fillStyle = '#9aa86a'; ctx.fill();
    // back ridges
    for (var i = 0; i < 7; i++) { poly(ctx, [[26 + i * 10, 68], [30 + i * 10, 57], [35 + i * 10, 68]]); fs(ctx, '#465a2f', 2.6); }
    // head & snout
    rr(ctx, 88, 66, 34, 20, 8); fs(ctx, '#5c743e', 3.8);
    ell(ctx, 104, 60, 10, 6); fs(ctx, '#5c743e', 3.2);
    // eye
    circ(ctx, 108, 58, 4.6); fs(ctx, '#fff', 2.2); circ(ctx, 109.5, 58, 2); ctx.fillStyle = INK; ctx.fill();
    // teeth
    for (var t = 0; t < 4; t++) { poly(ctx, [[94 + t * 7, 84], [97 + t * 7, 92], [100 + t * 7, 84]]); fs(ctx, '#f6f0dc', 2); }
    line(ctx, 92, 84, 120, 84, 2.4, INK);
    circ(ctx, 118, 72, 1.8); ctx.fillStyle = INK; ctx.fill();
  };

  DRAW.piranha = function (ctx) {
    // tail
    poly(ctx, [[34, 76], [10, 56], [16, 76], [10, 96]]); fs(ctx, '#6b7684', 3.8);
    // fins
    poly(ctx, [[52, 52], [64, 36], [76, 52]]); fs(ctx, '#6b7684', 3.6);
    poly(ctx, [[56, 92], [66, 102], [76, 92]]); fs(ctx, '#6b7684', 3.2);
    // body
    ell(ctx, 66, 74, 34, 24); fs(ctx, '#808a96', 3.8);
    // red belly
    ctx.save(); ell(ctx, 66, 74, 34, 24); ctx.clip(); ctx.beginPath(); ctx.ellipse(66, 88, 36, 16, 0, 0, TAU); ctx.fillStyle = '#d85a3a'; ctx.fill(); ctx.restore();
    // eye
    circ(ctx, 82, 66, 7); fs(ctx, '#fff', 2.6); circ(ctx, 84, 66, 3.2); ctx.fillStyle = INK; ctx.fill();
    // mouth with teeth
    ctx.beginPath(); ctx.moveTo(88, 76); ctx.lineTo(112, 72); ctx.quadraticCurveTo(108, 88, 86, 86); ctx.closePath(); ctx.fillStyle = '#7a1f1f'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    for (var i = 0; i < 3; i++) { poly(ctx, [[92 + i * 6, 75], [95 + i * 6, 81], [98 + i * 6, 74]]); ctx.fillStyle = '#fff'; ctx.fill(); }
    poly(ctx, [[94, 85], [97, 79], [100, 85]]); ctx.fillStyle = '#fff'; ctx.fill();
    poly(ctx, [[100, 84], [102, 79], [105, 83]]); ctx.fillStyle = '#fff'; ctx.fill();
  };

  DRAW.snake = function (ctx) {
    // coils
    ell(ctx, 56, 92, 34, 13); fs(ctx, '#8fa25f', 4);
    ell(ctx, 66, 82, 26, 12); fs(ctx, '#8fa25f', 4);
    ctx.beginPath(); ctx.ellipse(56, 91, 26, 7, 0, 0.15, Math.PI - 0.15); ctx.lineWidth = 3.2; ctx.strokeStyle = '#c9d291'; ctx.stroke();
    // neck & head
    ctx.beginPath(); ctx.moveTo(80, 80); ctx.quadraticCurveTo(100, 76, 96, 54); ctx.lineTo(82, 54); ctx.quadraticCurveTo(84, 66, 68, 72); ctx.closePath(); fs(ctx, '#8fa25f', 4);
    ell(ctx, 96, 48, 16, 11); fs(ctx, '#8fa25f', 3.8);
    circ(ctx, 100, 44, 4); fs(ctx, '#fff', 2.2); circ(ctx, 101, 44, 1.8); ctx.fillStyle = INK; ctx.fill();
    // tongue
    ctx.beginPath(); ctx.moveTo(111, 51); ctx.lineTo(122, 54); ctx.moveTo(122, 54); ctx.lineTo(126, 50); ctx.moveTo(122, 54); ctx.lineTo(126, 58); ctx.lineWidth = 2.4; ctx.strokeStyle = '#e0483e'; ctx.stroke();
    // blotches
    [[700, 0]].forEach(function () {});
    circ(ctx, 44, 90, 4); ctx.fillStyle = '#6f8245'; ctx.fill(); circ(ctx, 66, 84, 3.6); ctx.fillStyle = '#6f8245'; ctx.fill(); circ(ctx, 90, 60, 3.2); ctx.fillStyle = '#6f8245'; ctx.fill();
  };

  DRAW.cheetah = function (ctx) {
    // tail
    ctx.beginPath(); ctx.moveTo(28, 72); ctx.quadraticCurveTo(8, 68, 12, 44); ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(28, 72); ctx.quadraticCurveTo(8, 68, 12, 44); ctx.lineWidth = 4; ctx.strokeStyle = '#e2ac4a'; ctx.stroke();
    circ(ctx, 12, 44, 3.4); ctx.fillStyle = '#3a2f28'; ctx.fill();
    // legs
    [[34, 86], [48, 86], [74, 86], [86, 86]].forEach(function (p) { rr(ctx, p[0], p[1], 8, 18, 4); fs(ctx, '#e2ac4a', 3.2); rr(ctx, p[0], p[1] + 13, 8, 5, 2); ctx.fillStyle = '#8a5f2e'; ctx.fill(); });
    // body
    ell(ctx, 58, 76, 34, 20); fs(ctx, '#e2ac4a', 3.8);
    // belly
    ell(ctx, 58, 86, 22, 7); ctx.fillStyle = '#f6e2b8'; ctx.fill();
    // head
    circ(ctx, 98, 60, 17); fs(ctx, '#e2ac4a', 3.8);
    ell(ctx, 108, 66, 9, 7); ctx.fillStyle = '#f6e8c8'; ctx.fill();
    // ears
    circ(ctx, 86, 44, 6.5); fs(ctx, '#e2ac4a', 3.2); circ(ctx, 102, 42, 6.5); fs(ctx, '#e2ac4a', 3.2);
    // eye & tear line
    circ(ctx, 102, 58, 4.4); fs(ctx, '#fff', 2.2); circ(ctx, 103, 58, 1.9); ctx.fillStyle = INK; ctx.fill();
    line(ctx, 100, 62, 106, 72, 2.4, INK);
    circ(ctx, 114, 63, 2.2); ctx.fillStyle = INK; ctx.fill();
    // spots
    [[38, 70], [50, 64], [62, 68], [74, 64], [44, 80], [58, 78], [70, 80], [84, 72], [32, 80]].forEach(function (p) { circ(ctx, p[0], p[1], 3); ctx.fillStyle = '#3a2f28'; ctx.fill(); });
  };

  /* ============ MYTHICAL ============ */
  DRAW.zombie = function (ctx) {
    // torn trousers
    rr(ctx, 46, 84, 17, 22, 4); fs(ctx, '#3f3f52', 3.4);
    rr(ctx, 65, 84, 17, 22, 4); fs(ctx, '#3f3f52', 3.4);
    poly(ctx, [[58, 102], [62, 94], [66, 102]]); ctx.fillStyle = '#fff'; ctx.fill();
    // back arm
    line(ctx, 80, 66, 104, 62, 10, INK); line(ctx, 80, 66, 104, 62, 5.4, '#6a9658');
    // body
    bean(ctx, '#6a9658', 38, 92, 21);
    // shirt scraps
    poly(ctx, [[44, 78], [58, 72], [60, 86], [48, 92]]); fs(ctx, '#7a5a94', 3);
    poly(ctx, [[70, 90], [84, 84], [86, 94]]); fs(ctx, '#7a5a94', 3);
    // front arm reaching
    line(ctx, 76, 72, 108, 70, 10, INK); line(ctx, 76, 72, 108, 70, 5.4, '#6a9658');
    circ(ctx, 112, 70, 6.5); fs(ctx, '#7fae6a', 3);
    // hair patches
    ctx.beginPath(); ctx.moveTo(44, 44); ctx.quadraticCurveTo(50, 28, 64, 32); ctx.quadraticCurveTo(72, 24, 82, 40); ctx.quadraticCurveTo(70, 36, 62, 40); ctx.quadraticCurveTo(54, 34, 44, 44); fs(ctx, '#2f3a33', 3);
    // uneven eyes
    circ(ctx, 55, 54, 5.6); fs(ctx, '#fff', 2.6); circ(ctx, 56, 55, 2.2); ctx.fillStyle = INK; ctx.fill();
    circ(ctx, 73, 55, 4.2); fs(ctx, '#fff', 2.4); circ(ctx, 72, 55, 2); ctx.fillStyle = INK; ctx.fill();
    // stitched mouth
    line(ctx, 56, 69, 74, 69, 2.8, INK);
    line(ctx, 60, 65, 60, 73, 2, INK); line(ctx, 66, 65, 66, 73, 2, INK); line(ctx, 71, 65, 71, 73, 2, INK);
  };

  DRAW.slime = function (ctx) {
    // blob with wavy bottom
    ctx.beginPath();
    ctx.moveTo(26, 98); ctx.bezierCurveTo(14, 70, 34, 46, 64, 46); ctx.bezierCurveTo(94, 46, 114, 70, 102, 98);
    ctx.quadraticCurveTo(94, 108, 86, 98); ctx.quadraticCurveTo(78, 108, 70, 98); ctx.quadraticCurveTo(62, 108, 54, 98); ctx.quadraticCurveTo(46, 108, 38, 98); ctx.quadraticCurveTo(31, 106, 26, 98);
    ctx.closePath(); fs(ctx, '#ec68a8', 4);
    // highlight
    ctx.beginPath(); ctx.ellipse(46, 64, 12, 7, -0.6, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
    circ(ctx, 88, 60, 3.6); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fill();
    // eyes
    [-1, 1].forEach(function (s) { circ(ctx, 64 + s * 13, 74, 5.6); ctx.fillStyle = INK; ctx.fill(); circ(ctx, 64 + s * 13 - 1.8, 72, 1.8); ctx.fillStyle = '#fff'; ctx.fill(); });
    // mouth
    ctx.beginPath(); ctx.arc(64, 82, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
    // drips
    ell(ctx, 24, 90, 5, 7); fs(ctx, '#f58cc0', 3); ell(ctx, 106, 88, 4.5, 6.5); fs(ctx, '#f58cc0', 3);
  };

  DRAW.mage = function (ctx) {
    // robe / bean
    poly(ctx, [[44, 60], [84, 60], [94, 102], [34, 102]]); fs(ctx, '#9642b0', 3.8);
    // robe trim
    line(ctx, 38, 94, 90, 94, 4, '#f2c84b');
    // arms
    line(ctx, 42, 72, 30, 84, 9, INK); line(ctx, 42, 72, 30, 84, 5, '#9642b0');
    line(ctx, 86, 72, 104, 80, 9, INK); line(ctx, 86, 72, 104, 80, 5, '#9642b0');
    // beard
    poly(ctx, [[50, 56], [78, 56], [72, 80], [64, 88], [56, 80]]); fs(ctx, '#f2f0ea', 3.2);
    // face
    rr(ctx, 52, 40, 24, 20, 9); fs(ctx, '#f0c8a0', 3.2);
    circ(ctx, 59, 50, 2.4); ctx.fillStyle = INK; ctx.fill(); circ(ctx, 69, 50, 2.4); ctx.fillStyle = INK; ctx.fill();
    // wizard hat
    poly(ctx, [[32, 44], [96, 44], [74, 14], [62, 26]]); fs(ctx, '#7c34a0', 3.8);
    rr(ctx, 42, 38, 44, 8, 3); fs(ctx, '#f2c84b', 3);
    circ(ctx, 72, 22, 3.4); ctx.fillStyle = '#f2c84b'; ctx.fill();
    // staff
    line(ctx, 106, 102, 100, 40, 5.4, INK); line(ctx, 106, 102, 100, 40, 2.4, '#8a5a2b');
    glow(ctx, 100, 32, 16, 'rgba(120,220,255,.95)', 'rgba(120,220,255,0)');
    circ(ctx, 100, 32, 8); fs(ctx, '#7fe0ff', 3);
    circ(ctx, 97.5, 29.5, 2.2); ctx.fillStyle = '#fff'; ctx.fill();
  };

  DRAW.giant = function (ctx) {
    // legs
    rr(ctx, 40, 86, 20, 20, 7); fs(ctx, '#b87f6b', 3.8); rr(ctx, 68, 86, 20, 20, 7); fs(ctx, '#b87f6b', 3.8);
    ell(ctx, 46, 104, 14, 6); fs(ctx, '#8a6a4a', 3.2); ell(ctx, 78, 104, 14, 6); fs(ctx, '#8a6a4a', 3.2);
    // fur skirt
    poly(ctx, [[36, 78], [92, 78], [98, 98], [86, 92], [76, 102], [64, 94], [52, 102], [42, 92], [30, 98]]); fs(ctx, '#7a5a3e', 3.8);
    // body
    ell(ctx, 64, 54, 30, 30); fs(ctx, '#d69884', 4);
    // belly
    ell(ctx, 64, 62, 18, 15); ctx.fillStyle = '#e6b6a4'; ctx.fill();
    // club arm (right)
    line(ctx, 88, 54, 104, 46, 12, INK); line(ctx, 88, 54, 104, 46, 7, '#d69884');
    poly(ctx, [[98, 42], [118, 14], [126, 22], [108, 50]]); fs(ctx, '#8a5a2b', 3.8);
    circ(ctx, 114, 28, 3); ctx.fillStyle = '#b8a080'; ctx.fill();
    // left arm
    line(ctx, 40, 54, 24, 70, 12, INK); line(ctx, 40, 54, 24, 70, 7, '#d69884');
    circ(ctx, 22, 74, 8); fs(ctx, '#c98c78', 3.6);
    // face
    [-1, 1].forEach(function (s) { circ(ctx, 64 + s * 10, 44, 5); fs(ctx, '#fff', 2.6); circ(ctx, 64 + s * 10 + 0.8, 45, 2.1); ctx.fillStyle = INK; ctx.fill(); });
    // heavy brow
    line(ctx, 46, 35, 60, 38, 4.4, '#5a3c2c'); line(ctx, 68, 38, 82, 35, 4.4, '#5a3c2c');
    // underbite mouth
    rr(ctx, 52, 56, 24, 8, 4); fs(ctx, '#5a2c2c', 3);
    poly(ctx, [[55, 56], [59, 50], [63, 56]]); fs(ctx, '#f6f0dc', 2);
    poly(ctx, [[65, 56], [69, 50], [73, 56]]); fs(ctx, '#f6f0dc', 2);
    // hair tuft
    ctx.beginPath(); ctx.moveTo(52, 26); ctx.quadraticCurveTo(60, 16, 68, 24); ctx.quadraticCurveTo(74, 16, 80, 28); ctx.lineWidth = 4; ctx.strokeStyle = '#7a5a3e'; ctx.stroke();
  };

  DRAW.dragon = function (ctx) {
    // tail
    ctx.beginPath(); ctx.moveTo(30, 82); ctx.quadraticCurveTo(8, 88, 6, 62); ctx.quadraticCurveTo(16, 78, 34, 72); ctx.closePath(); fs(ctx, '#a8342e', 3.8);
    poly(ctx, [[2, 56], [12, 60], [6, 66]]); fs(ctx, '#f2b23a', 3);
    // wing
    ctx.beginPath(); ctx.moveTo(40, 60); ctx.quadraticCurveTo(14, 20, 10, 44); ctx.quadraticCurveTo(16, 42, 18, 52); ctx.quadraticCurveTo(24, 46, 28, 58); ctx.quadraticCurveTo(34, 54, 38, 64); ctx.closePath();
    fs(ctx, '#e0742e', 3.6);
    line(ctx, 40, 60, 12, 42, 3, '#a8342e');
    // legs
    rr(ctx, 36, 86, 12, 18, 5); fs(ctx, '#a8342e', 3.4); rr(ctx, 64, 86, 12, 18, 5); fs(ctx, '#a8342e', 3.4);
    poly(ctx, [[34, 102], [42, 96], [46, 104]]); fs(ctx, '#f2b23a', 2.6);
    poly(ctx, [[62, 102], [70, 96], [74, 104]]); fs(ctx, '#f2b23a', 2.6);
    // body
    ell(ctx, 58, 76, 28, 20); fs(ctx, '#a8342e', 4);
    // belly plates
    ell(ctx, 60, 86, 18, 8); ctx.fillStyle = '#f2c15a'; ctx.fill();
    line(ctx, 50, 84, 70, 84, 2, '#c9962e'); line(ctx, 52, 89, 68, 89, 2, '#c9962e');
    // back spikes
    [[34, 60], [46, 55], [58, 54]].forEach(function (p) { poly(ctx, [[p[0] - 5, p[1] + 4], [p[0], p[1] - 10], [p[0] + 5, p[1] + 4]]); fs(ctx, '#f2b23a', 2.6); });
    // neck
    ctx.beginPath(); ctx.moveTo(74, 66); ctx.quadraticCurveTo(92, 64, 94, 42); ctx.lineTo(112, 44); ctx.quadraticCurveTo(108, 76, 80, 86); ctx.closePath(); fs(ctx, '#a8342e', 4);
    // head
    ell(ctx, 100, 42, 18, 13, -0.1); fs(ctx, '#b23a32', 4);
    rr(ctx, 108, 42, 18, 12, 5); fs(ctx, '#b23a32', 3.6);
    // horns
    ctx.beginPath(); ctx.moveTo(92, 30); ctx.quadraticCurveTo(86, 14, 102, 12); ctx.quadraticCurveTo(96, 20, 100, 30); ctx.closePath(); fs(ctx, '#f2c15a', 3);
    // eye
    circ(ctx, 102, 38, 4.2); fs(ctx, '#ffe36a', 2.2); circ(ctx, 103.5, 38, 1.8); ctx.fillStyle = INK; ctx.fill();
    // nostril & teeth
    circ(ctx, 120, 45, 1.6); ctx.fillStyle = INK; ctx.fill();
    poly(ctx, [[112, 54], [115, 60], [118, 54]]); fs(ctx, '#fff', 1.8);
    poly(ctx, [[120, 54], [122, 59], [124, 54]]); fs(ctx, '#fff', 1.8);
    // smoke puff
    glow(ctx, 124, 34, 12, 'rgba(255,170,80,.75)', 'rgba(255,170,80,0)');
  };

  DRAW.necromancer = function (ctx) {
    // robe
    ctx.beginPath(); ctx.moveTo(64, 22); ctx.quadraticCurveTo(92, 44, 96, 102); ctx.lineTo(32, 102); ctx.quadraticCurveTo(36, 44, 64, 22); ctx.closePath(); fs(ctx, '#3a284e', 4);
    // hood opening
    ell(ctx, 64, 48, 17, 18); fs(ctx, '#17121f', 3.4);
    // glowing eyes
    [-1, 1].forEach(function (s) { glow(ctx, 64 + s * 7, 48, 7, 'rgba(140,255,106,.9)', 'rgba(140,255,106,0)'); circ(ctx, 64 + s * 7, 48, 3); ctx.fillStyle = '#8cff6a'; ctx.fill(); });
    // robe trim
    line(ctx, 42, 96, 86, 96, 4, '#6f57a0');
    // skull staff
    line(ctx, 104, 104, 100, 42, 5.4, INK); line(ctx, 104, 104, 100, 42, 2.4, '#6b5a45');
    ell(ctx, 100, 34, 11, 10); fs(ctx, '#efe9d8', 3.2);
    circ(ctx, 96, 33, 2.4); ctx.fillStyle = INK; ctx.fill(); circ(ctx, 104, 33, 2.4); ctx.fillStyle = INK; ctx.fill();
    line(ctx, 97, 40, 103, 40, 2.2, INK);
    // bony hand
    circ(ctx, 94, 72, 6); fs(ctx, '#efe9d8', 3);
  };

  DRAW.yeti = function (ctx) {
    // feet
    ell(ctx, 44, 100, 15, 7); fs(ctx, '#dfe7f3', 3.6); ell(ctx, 84, 100, 15, 7); fs(ctx, '#dfe7f3', 3.6);
    // arms
    ctx.beginPath(); ctx.moveTo(38, 52); ctx.quadraticCurveTo(16, 70, 22, 96); ctx.quadraticCurveTo(34, 100, 40, 84); ctx.closePath(); fs(ctx, '#eef2f9', 4);
    ctx.beginPath(); ctx.moveTo(90, 52); ctx.quadraticCurveTo(112, 70, 106, 96); ctx.quadraticCurveTo(94, 100, 88, 84); ctx.closePath(); fs(ctx, '#eef2f9', 4);
    // shaggy body
    ctx.beginPath();
    ctx.moveTo(40, 40); ctx.lineTo(34, 52); ctx.lineTo(30, 72); ctx.lineTo(38, 86); ctx.lineTo(48, 98); ctx.lineTo(58, 92); ctx.lineTo(64, 100); ctx.lineTo(70, 92); ctx.lineTo(80, 98); ctx.lineTo(90, 86); ctx.lineTo(98, 72); ctx.lineTo(94, 52); ctx.lineTo(88, 40);
    ctx.quadraticCurveTo(64, 22, 40, 40); ctx.closePath(); fs(ctx, '#eef2f9', 4);
    // horns
    ctx.beginPath(); ctx.moveTo(46, 34); ctx.quadraticCurveTo(36, 18, 50, 14); ctx.quadraticCurveTo(48, 22, 54, 30); ctx.closePath(); fs(ctx, '#d8b88a', 3);
    ctx.beginPath(); ctx.moveTo(82, 34); ctx.quadraticCurveTo(92, 18, 78, 14); ctx.quadraticCurveTo(80, 22, 74, 30); ctx.closePath(); fs(ctx, '#d8b88a', 3);
    // face
    ell(ctx, 64, 46, 17, 15); ctx.fillStyle = '#a9c6e8'; ctx.fill();
    [-1, 1].forEach(function (s) { circ(ctx, 64 + s * 7, 43, 3.4); fs(ctx, '#fff', 2); circ(ctx, 64 + s * 7 + 0.5, 43.5, 1.6); ctx.fillStyle = INK; ctx.fill(); });
    line(ctx, 46, 36, 58, 38, 3.4, '#9fb8d8'); line(ctx, 70, 38, 82, 36, 3.4, '#9fb8d8');
    // mouth with teeth
    rr(ctx, 55, 51, 18, 7, 3); fs(ctx, '#3f4a5c', 2.6);
    poly(ctx, [[57, 51], [60, 56], [63, 51]]); ctx.fillStyle = '#fff'; ctx.fill();
    poly(ctx, [[65, 51], [68, 56], [71, 51]]); ctx.fillStyle = '#fff'; ctx.fill();
    // fur tufts
    line(ctx, 50, 70, 54, 76, 2.4, '#c9d6e8'); line(ctx, 78, 70, 74, 76, 2.4, '#c9d6e8'); line(ctx, 62, 78, 66, 82, 2.4, '#c9d6e8');
  };

  /* ============ TERRAIN ============ */
  DRAW.wall = function (ctx) {
    // stacked stone blocks
    rr(ctx, 18, 60, 42, 30, 6); fs(ctx, '#8f8c87', 4);
    rr(ctx, 62, 56, 46, 32, 6); fs(ctx, '#75726d', 4);
    rr(ctx, 38, 34, 46, 30, 6); fs(ctx, '#9c9993', 4);
    rr(ctx, 76, 82, 34, 20, 5); fs(ctx, '#8f8c87', 4);
    rr(ctx, 22, 86, 40, 16, 5); fs(ctx, '#75726d', 4);
    // cracks & highlights
    line(ctx, 48, 42, 58, 52, 2.4, '#66635e'); line(ctx, 74, 64, 84, 74, 2.4, '#55524e');
    line(ctx, 28, 66, 44, 66, 2.6, 'rgba(255,255,255,.35)'); line(ctx, 68, 62, 90, 62, 2.6, 'rgba(255,255,255,.25)');
  };
  DRAW.water = function (ctx) {
    ctx.beginPath();
    ctx.moveTo(14, 78); ctx.bezierCurveTo(14, 48, 48, 40, 64, 46); ctx.bezierCurveTo(88, 36, 116, 54, 110, 80); ctx.bezierCurveTo(100, 100, 76, 92, 64, 96); ctx.bezierCurveTo(48, 104, 16, 98, 14, 78); ctx.closePath();
    fs(ctx, '#4a96d6', 4);
    ctx.beginPath(); ctx.moveTo(28, 66); ctx.quadraticCurveTo(40, 56, 52, 66); ctx.quadraticCurveTo(64, 76, 76, 66); ctx.quadraticCurveTo(88, 56, 100, 66);
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(36, 82); ctx.quadraticCurveTo(46, 74, 56, 82); ctx.quadraticCurveTo(66, 90, 78, 82); ctx.lineWidth = 3.4; ctx.stroke();
    circ(ctx, 88, 50, 4); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill();
  };
  DRAW.ice = function (ctx) {
    poly(ctx, [[22, 92], [34, 46], [58, 34], [78, 48], [104, 40], [108, 92], [64, 100]]); fs(ctx, '#a8dcf6', 4);
    poly(ctx, [[34, 46], [58, 34], [62, 72], [42, 90]]); fs(ctx, '#cfeefc', 3.2);
    poly(ctx, [[78, 48], [104, 40], [100, 76], [62, 72]]); fs(ctx, '#8ccdec', 3.2);
    line(ctx, 50, 44, 46, 66, 3, 'rgba(255,255,255,.85)'); line(ctx, 90, 48, 86, 66, 3, 'rgba(255,255,255,.7)');
    line(ctx, 62, 72, 58, 94, 3, '#6aafd4'); line(ctx, 42, 90, 64, 100, 3, '#6aafd4');
  };
  DRAW.lava = function (ctx) {
    ctx.beginPath();
    ctx.moveTo(14, 82); ctx.bezierCurveTo(12, 52, 44, 38, 64, 46); ctx.bezierCurveTo(88, 34, 118, 54, 110, 82); ctx.bezierCurveTo(102, 102, 72, 94, 56, 98); ctx.bezierCurveTo(36, 104, 18, 98, 14, 82); ctx.closePath();
    fs(ctx, '#e85a1c', 4);
    ctx.beginPath(); ctx.moveTo(32, 72); ctx.quadraticCurveTo(44, 58, 60, 68); ctx.quadraticCurveTo(76, 78, 94, 64); ctx.lineWidth = 7; ctx.strokeStyle = '#ffb02e'; ctx.lineCap = 'round'; ctx.stroke();
    circ(ctx, 48, 82, 6); ctx.fillStyle = '#ffd84a'; ctx.fill();
    circ(ctx, 82, 78, 4.6); ctx.fillStyle = '#ffd84a'; ctx.fill();
    circ(ctx, 66, 52, 4); ctx.fillStyle = '#7a2a14'; ctx.fill(); circ(ctx, 36, 88, 3.6); ctx.fillStyle = '#7a2a14'; ctx.fill();
  };
  DRAW.mines = function (ctx) {
    ell(ctx, 64, 88, 38, 16); fs(ctx, '#59613f', 4);
    ell(ctx, 64, 76, 38, 18); fs(ctx, '#6f7850', 4);
    ell(ctx, 64, 76, 22, 10); fs(ctx, '#8a9466', 3.2);
    glow(ctx, 64, 70, 16, 'rgba(235,64,40,.6)', 'rgba(235,64,40,0)');
    circ(ctx, 64, 72, 6); fs(ctx, '#eb4028', 3);
    circ(ctx, 62, 70, 2); ctx.fillStyle = '#ffd0c4'; ctx.fill();
    // prongs
    line(ctx, 46, 88, 42, 96, 3.4, INK); line(ctx, 82, 88, 86, 96, 3.4, INK);
  };
  DRAW.peel = function (ctx) {
    // three yellow flaps
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.quadraticCurveTo(26, 44, 16, 74); ctx.quadraticCurveTo(26, 94, 52, 84); ctx.closePath(); fs(ctx, '#fadb1a', 3.8);
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.quadraticCurveTo(100, 42, 114, 70); ctx.quadraticCurveTo(104, 92, 76, 82); ctx.closePath(); fs(ctx, '#fadb1a', 3.8);
    ctx.beginPath(); ctx.moveTo(64, 66); ctx.quadraticCurveTo(86, 88, 66, 104); ctx.quadraticCurveTo(44, 94, 52, 74); ctx.closePath(); fs(ctx, '#f2cf12', 3.8);
    // inner cream
    line(ctx, 32, 70, 48, 74, 3.4, '#f9eebc'); line(ctx, 96, 68, 82, 74, 3.4, '#f9eebc');
    // stem
    line(ctx, 64, 64, 60, 34, 7, INK); line(ctx, 64, 64, 60, 34, 3.4, '#6f9a3e');
    circ(ctx, 60, 30, 5); fs(ctx, '#5a4420', 3);
    circ(ctx, 44, 80, 2.4); ctx.fillStyle = '#b89a10'; ctx.fill();
  };
  DRAW.barrel = function (ctx) {
    rr(ctx, 34, 42, 60, 62, 14); fs(ctx, '#c8342a', 4);
    ell(ctx, 64, 42, 30, 9); fs(ctx, '#d94a3e', 3.6);
    ell(ctx, 64, 42, 19, 5); fs(ctx, '#a62a22', 2.6);
    // metal bands
    rr(ctx, 34, 56, 60, 8, 2); ctx.fillStyle = '#8f96a0'; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
    rr(ctx, 34, 84, 60, 8, 2); ctx.fillStyle = '#8f96a0'; ctx.fill(); ctx.stroke();
    // hazard mark
    poly(ctx, [[64, 64], [76, 82], [52, 82]]); fs(ctx, '#ffd84a', 2.6);
    circ(ctx, 64, 73, 2.6); ctx.fillStyle = INK; ctx.fill(); line(ctx, 64, 74, 64, 79, 2.4, INK);
  };
  DRAW.tree = function (ctx) {
    // trunk
    rr(ctx, 55, 72, 18, 32, 6); fs(ctx, '#8a5a2b', 4);
    line(ctx, 62, 80, 62, 94, 2.4, '#6b431e');
    // canopy
    circ(ctx, 42, 54, 22); fs(ctx, '#4f9a48', 4);
    circ(ctx, 86, 54, 22); fs(ctx, '#4f9a48', 4);
    circ(ctx, 64, 40, 28); fs(ctx, '#5aad52', 4);
    circ(ctx, 64, 62, 24); fs(ctx, '#5aad52', 4);
    // highlights & leaves
    circ(ctx, 54, 34, 8); ctx.fillStyle = '#7cc76c'; ctx.fill();
    circ(ctx, 84, 50, 5); ctx.fillStyle = '#7cc76c'; ctx.fill();
    circ(ctx, 40, 52, 5); ctx.fillStyle = '#3f8440'; ctx.fill();
    circ(ctx, 72, 68, 4); ctx.fillStyle = '#3f8440'; ctx.fill();
  };

  /* anthill (not in toolbar but useful in counts/debug) */
  DRAW.anthill = function (ctx) {
    ell(ctx, 64, 88, 38, 17); fs(ctx, '#a87c54', 4);
    ell(ctx, 64, 76, 24, 13); fs(ctx, '#b98d63', 3.4);
    ell(ctx, 64, 68, 10, 5); ctx.fillStyle = '#4a3423'; ctx.fill();
    circ(ctx, 46, 90, 2.6); ctx.fillStyle = '#7a5838'; ctx.fill(); circ(ctx, 82, 86, 2.2); ctx.fillStyle = '#7a5838'; ctx.fill();
  };

  var ICON_ZOOM = { rat: 1.28, piranha: 1.42, ant: 1.22, mines: 1.08, peel: 1.05, wall: 1.1, water: 1.05, ice: 1.05, lava: 1.05, snake: 0.95, alligator: 1.02 };
  var SPR_K = { tree: 9.5, giant: 6.8, dragon: 6.8, cavalry: 6.4, boar: 6.2, ape: 6.0, alligator: 6.0, anthill: 6.4, wall: 6, water: 6, ice: 6, lava: 6, mines: 6, peel: 6 };

  /* ------------------------------ rendering & caching ------------------------------ */
  var cache = {};

  function baseId(id) {
    return id.indexOf('z_') === 0 ? id.slice(2) : id;
  }

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function renderSprite(id, scale) {
    var isZombieVariant = id.indexOf('z_') === 0;
    var bid = baseId(id);
    var fn = DRAW[bid] || DRAW.soldier;
    var cv = makeCanvas(CELL * scale, CELL * scale);
    var ctx = cv.getContext('2d');
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    fn(ctx);
    if (isZombieVariant) {
      // sickly green tint over the whole sprite, keeping the ink lines dark
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(86,150,84,.46)';
      ctx.fillRect(0, 0, CELL, CELL);
      ctx.fillStyle = 'rgba(40,92,70,.16)';
      ctx.fillRect(0, 0, CELL, CELL);
      ctx.globalCompositeOperation = 'source-over';
    }
    return cv;
  }

  function getSprite(id) {
    if (!cache[id]) cache[id] = renderSprite(id, 2);
    return cache[id];
  }

  function drawIcon(cv, id) {
    var ctx = cv.getContext('2d');
    var W = cv.width, H = cv.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var sp = getSprite(id);
    if (!sp) return;
    // art region inside the 128 cell
    var ax = 8, ay = 22, aw = 112, ah = 92;
    var zoom = ICON_ZOOM[baseId(id)] || 1;
    var sc = Math.min(W / aw, H / ah) * zoom;
    var dw = sp.width * sc, dh = sp.height * sc;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sp, W / 2 - (ax + aw / 2) * sc, H - (ay + ah) * sc + (1 - zoom) * H * 0.18, dw, dh);
  }

  window.BD_SPRITES = {
    getSprite: getSprite,
    drawIcon: drawIcon,
    spriteK: function (id) { return SPR_K[baseId(id)] || 6.0; },
    CELL: CELL, GROUND: GROUND
  };
})();
