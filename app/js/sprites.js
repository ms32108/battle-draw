/* Battle Draw – hand-drawn procedural sprites (no image assets) */
(function () {
  'use strict';

  var INK = '#2b2520', TAU = Math.PI * 2;

  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.round(((n >> 16) & 255) * f);
    var g = Math.round(((n >> 8) & 255) * f);
    var b = Math.round((n & 255) * f);
    return 'rgb(' + Math.min(255, r) + ',' + Math.min(255, g) + ',' + Math.min(255, b) + ')';
  }

  function fs(ctx, fill, lw) {
    ctx.fillStyle = fill; ctx.fill();
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function circ(ctx, x, y, rad) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, rad), 0, TAU); }
  function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); }
  function rr(ctx, x, y, w, h, rad) {
    var r = Math.min(rad == null ? 2 : rad, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
  }
  function line(ctx, x1, y1, x2, y2, w, col) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke();
  }
  /* thick outlined limb */
  function limb(ctx, x1, y1, x2, y2, w, col, lw) {
    line(ctx, x1, y1, x2, y2, w + lw * 2, INK);
    line(ctx, x1, y1, x2, y2, w, col);
  }
  function eye(ctx, x, y, rad, white) {
    if (white) { circ(ctx, x, y, rad * 1.5); fs(ctx, '#fff', rad * 0.5); }
    circ(ctx, x, y, rad); fs(ctx, INK, 0);
  }
  /* sword from (x,y) at angle a (0 = pointing right, -PI/2 = up) */
  function sword(ctx, x, y, a, len, lw, bladeCol, hiltCol) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    rr(ctx, -0.12 * len, -0.075 * len, 0.3 * len, 0.15 * len, 1); fs(ctx, hiltCol || '#7a5a34', lw);
    rr(ctx, 0.16 * len, -0.055 * len, len * 0.86, 0.11 * len, 1.5); fs(ctx, bladeCol || '#e3e8ef', lw);
    line(ctx, 0.52 * len, 0.005 * len, 0.9 * len, 0.005 * len, Math.max(0.8, lw * 0.5), 'rgba(255,255,255,.7)');
    ctx.restore();
  }

  /* =====================================================================
     HUMANOIDS
     ===================================================================== */
  function drawHumanoidBase(ctx, r, phase, lw, body, legsCol, opts) {
    opts = opts || {};
    var sw = Math.sin(phase) * 0.24 * r;
    var bob = Math.abs(Math.sin(phase)) * 0.05 * r;
    limb(ctx, -0.17 * r, -0.6 * r, -0.19 * r + sw, -0.03 * r, 0.25 * r, legsCol, lw);
    limb(ctx, 0.17 * r, -0.6 * r, 0.19 * r - sw, -0.03 * r, 0.25 * r, legsCol, lw);
    // boots
    ell(ctx, -0.19 * r + sw + 0.06 * r, -0.03 * r, 0.19 * r, 0.1 * r); fs(ctx, opts.boots || '#3a3128', lw);
    ell(ctx, 0.19 * r - sw + 0.06 * r, -0.03 * r, 0.19 * r, 0.1 * r); fs(ctx, opts.boots || '#3a3128', lw);
    // torso
    rr(ctx, -0.37 * r, -1.42 * r, 0.74 * r, 0.88 * r, 0.2 * r); fs(ctx, body, lw);
    // belt
    line(ctx, -0.35 * r, -0.72 * r, 0.35 * r, -0.72 * r, Math.max(1.2, 0.09 * r), '#3a2d20');
    return bob;
  }
  function head(ctx, r, lw, skin, x, y, rad) {
    x = x || 0.03 * r; y = y == null ? -1.78 * r : y; rad = rad || 0.4 * r;
    circ(ctx, x, y, rad); fs(ctx, skin || '#f0c39a', lw);
  }

  var DRAW = {};

  DRAW.soldier = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#6f87b5';
    var sw = Math.sin(phase) * 0.24 * r;
    var swing = Math.sin(atk * Math.PI);
    // back arm + shield
    circ(ctx, -0.36 * r, -0.98 * r, 0.34 * r); fs(ctx, tint ? shade(tint, 0.8) : '#c9d2de', lw);
    circ(ctx, -0.36 * r, -0.98 * r, 0.14 * r); fs(ctx, '#f0e6c8', lw * 0.7);
    // legs + torso
    limb(ctx, -0.17 * r, -0.6 * r, -0.19 * r + sw, -0.03 * r, 0.25 * r, '#3f4f78', lw);
    limb(ctx, 0.17 * r, -0.6 * r, 0.19 * r - sw, -0.03 * r, 0.25 * r, '#3f4f78', lw);
    ell(ctx, -0.13 * r + sw, -0.03 * r, 0.18 * r, 0.1 * r); fs(ctx, '#2d2620', lw);
    ell(ctx, 0.25 * r - sw, -0.03 * r, 0.18 * r, 0.1 * r); fs(ctx, '#2d2620', lw);
    rr(ctx, -0.36 * r, -1.4 * r, 0.72 * r, 0.86 * r, 0.2 * r); fs(ctx, body, lw);
    line(ctx, -0.34 * r, -0.72 * r, 0.34 * r, -0.72 * r, Math.max(1.3, 0.1 * r), '#3a2d20');
    // head + helmet
    head(ctx, r, lw, '#f0c39a');
    ctx.beginPath(); ctx.arc(0.03 * r, -1.8 * r, 0.45 * r, Math.PI * 1.03, Math.PI * 1.97); ctx.closePath();
    fs(ctx, tint ? shade(tint, 1.15) : '#aeb9c9', lw);
    line(ctx, 0.03 * r, -2.24 * r, 0.03 * r, -1.86 * r, Math.max(1.2, 0.1 * r), '#7a8595');
    eye(ctx, 0.24 * r, -1.76 * r, 0.065 * r);
    // sword arm
    var ang = -1.25 + swing * 2.1;
    var hx = 0.44 * r + swing * 0.16 * r, hy = -1.02 * r - swing * 0.2 * r;
    limb(ctx, 0.26 * r, -1.22 * r, hx, hy, 0.2 * r, body, lw);
    sword(ctx, hx, hy, ang, 1.15 * r, lw, '#e3e8ef', '#8a5a2c');
  };

  DRAW.archer = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#4f8f58';
    var sw = Math.sin(phase) * 0.22 * r;
    var pull = Math.sin(atk * Math.PI);
    // quiver on back
    rr(ctx, -0.5 * r, -1.42 * r, 0.24 * r, 0.62 * r, 0.08 * r); fs(ctx, '#7a5230', lw);
    limb(ctx, -0.3 * r, -1.34 * r, -0.52 * r, -1.62 * r, 0.06 * r, '#e7d9a8', lw * 0.6);
    limb(ctx, -0.22 * r, -1.34 * r, -0.38 * r, -1.66 * r, 0.06 * r, '#e7d9a8', lw * 0.6);
    drawHumanoidBase(ctx, r, phase, lw, body, '#5b4630', { boots: '#4a3726' });
    // hood
    head(ctx, r, lw, '#f0c39a');
    ctx.beginPath();
    ctx.moveTo(-0.5 * r, -1.68 * r);
    ctx.quadraticCurveTo(-0.5 * r, -2.36 * r, 0.05 * r, -2.36 * r);
    ctx.quadraticCurveTo(0.56 * r, -2.36 * r, 0.5 * r, -1.72 * r);
    ctx.quadraticCurveTo(0.28 * r, -2.0 * r, 0.06 * r, -1.98 * r);
    ctx.quadraticCurveTo(-0.24 * r, -1.98 * r, -0.5 * r, -1.68 * r);
    ctx.closePath(); fs(ctx, shade(body, 0.82), lw);
    eye(ctx, 0.26 * r, -1.74 * r, 0.06 * r);
    // bow + arm
    var bx = 0.62 * r - pull * 0.1 * r, by = -1.06 * r;
    limb(ctx, 0.24 * r, -1.2 * r, bx - 0.06 * r, by, 0.19 * r, body, lw);
    ctx.beginPath();
    ctx.arc(bx, by, 0.58 * r, -1.15, 1.15);
    ctx.lineWidth = Math.max(2, 0.13 * r); ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, by, 0.58 * r, -1.15, 1.15);
    ctx.lineWidth = Math.max(1, 0.07 * r); ctx.strokeStyle = '#b5854a'; ctx.stroke();
    // string
    var tx = bx + Math.cos(-1.15) * 0.58 * r, ty = by + Math.sin(-1.15) * 0.58 * r;
    var ux = bx + Math.cos(1.15) * 0.58 * r, uy = by + Math.sin(1.15) * 0.58 * r;
    var sx = bx + 0.58 * r - pull * 0.42 * r;
    line(ctx, tx, ty, sx, by, 1.2, INK); line(ctx, sx, by, ux, uy, 1.2, INK);
    if (pull > 0.15) {
      line(ctx, sx, by, bx + 1.3 * r, by, Math.max(1.4, 0.08 * r), '#c9a36a');
      poly(ctx, [bx + 1.3 * r, by - 0.1 * r, bx + 1.5 * r, by, bx + 1.3 * r, by + 0.1 * r]); fs(ctx, '#dfe4e8', lw * 0.6);
    }
  };

  DRAW.sniper = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#3d6b64';
    var rec = Math.sin(atk * Math.PI) * 0.16 * r;
    drawHumanoidBase(ctx, r, phase, lw, body, '#4a4336', { boots: '#2a2620' });
    // cap
    head(ctx, r, lw, '#e9b98d');
    ctx.beginPath(); ctx.arc(0.03 * r, -1.86 * r, 0.44 * r, Math.PI, TAU); ctx.closePath(); fs(ctx, shade(body, 0.7), lw);
    rr(ctx, 0.1 * r, -2.0 * r, 0.6 * r, 0.12 * r, 0.06 * r); fs(ctx, shade(body, 0.7), lw);
    eye(ctx, 0.27 * r, -1.76 * r, 0.06 * r);
    // rifle
    ctx.save(); ctx.translate(-rec, 0);
    limb(ctx, -0.12 * r, -1.16 * r, 0.55 * r, -1.16 * r, 0.16 * r, '#7a5230', lw);
    var rx = 0.35 * r, ry = -1.24 * r;
    rr(ctx, rx, ry - 0.06 * r, 1.2 * r, 0.12 * r, 0.04 * r); fs(ctx, '#3b3f46', lw * 0.8);
    rr(ctx, rx + 0.28 * r, ry - 0.2 * r, 0.42 * r, 0.14 * r, 0.05 * r); fs(ctx, '#50565f', lw * 0.8);
    circ(ctx, rx + 0.7 * r, ry, 0.07 * r); fs(ctx, '#ffd044', lw * 0.5);
    // arms
    limb(ctx, 0.24 * r, -1.2 * r, 0.46 * r, -1.08 * r, 0.18 * r, body, lw);
    limb(ctx, 0.1 * r, -1.22 * r, 0.12 * r, -1.08 * r, 0.17 * r, body, lw);
    ctx.restore();
  };

  DRAW.grenadier = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#8a6a3f';
    var throwUp = Math.sin(atk * Math.PI);
    drawHumanoidBase(ctx, r, phase, lw, body, '#5e4a35', { boots: '#33291f' });
    // ammo pouch
    rr(ctx, -0.34 * r, -0.9 * r, 0.26 * r, 0.3 * r, 0.06 * r); fs(ctx, '#5e4a35', lw);
    head(ctx, r, lw, '#f0c39a');
    // helmet with bump
    ctx.beginPath(); ctx.arc(0.03 * r, -1.86 * r, 0.46 * r, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath();
    fs(ctx, tint ? shade(tint, 1.3) : '#a9a27c', lw);
    rr(ctx, -0.32 * r, -1.95 * r, 0.7 * r, 0.11 * r, 0.05 * r); fs(ctx, tint ? shade(tint, 1.3) : '#a9a27c', lw * 0.8);
    eye(ctx, 0.24 * r, -1.74 * r, 0.06 * r);
    // bomb arm
    var hx = 0.5 * r + throwUp * 0.25 * r, hy = -1.05 * r - throwUp * 0.75 * r;
    limb(ctx, 0.26 * r, -1.2 * r, hx, hy, 0.2 * r, body, lw);
    circ(ctx, hx + 0.12 * r, hy - 0.16 * r, 0.25 * r); fs(ctx, '#33363c', lw);
    line(ctx, hx + 0.26 * r, hy - 0.38 * r, hx + 0.38 * r, hy - 0.52 * r, Math.max(1.2, 0.08 * r), '#c9a36a');
    circ(ctx, hx + 0.4 * r, hy - 0.55 * r, 0.09 * r + throwUp * 0.03 * r); fs(ctx, '#ffb02e', 0);
    circ(ctx, hx + 0.4 * r, hy - 0.55 * r, 0.045 * r); fs(ctx, '#fff6c0', 0);
  };

  DRAW.flamethrower = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#7d4a34';
    drawHumanoidBase(ctx, r, phase, lw, body, '#4a3a2e', { boots: '#2c211a' });
    // fuel tanks on back
    rr(ctx, -0.78 * r, -1.42 * r, 0.38 * r, 0.74 * r, 0.16 * r); fs(ctx, '#e2b24c', lw);
    line(ctx, -0.59 * r, -1.35 * r, -0.59 * r, -0.76 * r, Math.max(1, 0.07 * r), '#b5872a');
    rr(ctx, -0.78 * r, -1.36 * r, 0.38 * r, 0.14 * r, 0.05 * r); fs(ctx, '#6b6f76', lw * 0.7);
    // helmet
    head(ctx, r, lw, '#e6b78d');
    ctx.beginPath(); ctx.arc(0.03 * r, -1.84 * r, 0.45 * r, Math.PI * 0.95, TAU + 0.05); ctx.closePath(); fs(ctx, '#d8d2bd', lw);
    rr(ctx, 0.12 * r, -1.86 * r, 0.34 * r, 0.16 * r, 0.05 * r); fs(ctx, '#3c3f45', lw * 0.7);
    // gun arm
    limb(ctx, 0.24 * r, -1.2 * r, 0.52 * r, -1.1 * r, 0.2 * r, body, lw);
    rr(ctx, 0.42 * r, -1.28 * r, 0.66 * r, 0.16 * r, 0.06 * r); fs(ctx, '#555a62', lw * 0.9);
    rr(ctx, 0.98 * r, -1.4 * r, 0.2 * r, 0.4 * r, 0.06 * r); fs(ctx, '#6b717a', lw * 0.9);
    circ(ctx, 0.72 * r, -1.06 * r, 0.13 * r); fs(ctx, '#e0544b', lw * 0.7);
    // flame cone when firing
    if (atk > 0.25) {
      var f = Math.min(1, atk * 1.3), flick = 0.85 + 0.15 * Math.sin(phase * 4 + performance.now() * 0.02);
      ctx.save(); ctx.globalAlpha = 0.9;
      poly(ctx, [1.12 * r, -1.32 * r, 1.12 * r, -1.08 * r, (1.12 + 1.5 * f * flick) * r, -1.5 * r, (1.12 + 1.1 * f * flick) * r, -1.2 * r, (1.12 + 1.5 * f * flick) * r, -0.9 * r]);
      ctx.closePath(); fs(ctx, '#f2842b', lw * 0.8);
      poly(ctx, [1.12 * r, -1.26 * r, 1.12 * r, -1.12 * r, (1.12 + 0.85 * f * flick) * r, -1.2 * r]);
      ctx.closePath(); fs(ctx, '#ffd75a', 0);
      ctx.restore();
    }
  };

  DRAW.roman = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#a83232';
    var sw = Math.sin(phase) * 0.24 * r;
    var swing = Math.sin(atk * Math.PI);
    limb(ctx, -0.17 * r, -0.6 * r, -0.19 * r + sw, -0.03 * r, 0.25 * r, '#c79a6b', lw);
    limb(ctx, 0.17 * r, -0.6 * r, 0.19 * r - sw, -0.03 * r, 0.25 * r, '#c79a6b', lw);
    ell(ctx, -0.1 * r + sw, -0.03 * r, 0.18 * r, 0.1 * r); fs(ctx, '#5a4028', lw);
    ell(ctx, 0.28 * r - sw, -0.03 * r, 0.18 * r, 0.1 * r); fs(ctx, '#5a4028', lw);
    // tunic with armor strips
    rr(ctx, -0.36 * r, -1.42 * r, 0.72 * r, 0.88 * r, 0.18 * r); fs(ctx, body, lw);
    line(ctx, -0.3 * r, -0.95 * r, 0.3 * r, -0.95 * r, Math.max(1.1, 0.07 * r), '#7a2020');
    // skirt strips
    for (var i = -2; i <= 2; i++) { line(ctx, i * 0.13 * r, -0.62 * r, i * 0.13 * r, -0.46 * r, Math.max(1.1, 0.08 * r), '#5e1d1d'); }
    // head + crested helmet
    head(ctx, r, lw, '#f0c39a');
    ctx.beginPath(); ctx.arc(0.03 * r, -1.83 * r, 0.46 * r, Math.PI * 0.98, Math.PI * 2.02); ctx.closePath();
    fs(ctx, '#d0a94a', lw);
    // transverse crest
    ctx.beginPath(); ctx.ellipse(0.03 * r, -2.34 * r, 0.26 * r, 0.14 * r, 0, Math.PI, TAU); ctx.closePath();
    fs(ctx, tint ? shade(tint, 1.2) : '#d6453a', lw * 0.8);
    rr(ctx, 0.3 * r, -1.9 * r, 0.14 * r, 0.3 * r, 0.05 * r); fs(ctx, '#d0a94a', lw * 0.8);
    eye(ctx, 0.26 * r, -1.75 * r, 0.06 * r);
    // big scutum shield
    var shx = 0.3 * r + swing * 0.2 * r;
    rr(ctx, shx, -1.36 * r, 0.34 * r, 0.94 * r, 0.12 * r); fs(ctx, tint ? shade(tint, 0.85) : '#c0392b', lw);
    rr(ctx, shx + 0.08 * r, -1.26 * r, 0.18 * r, 0.74 * r, 0.06 * r); fs(ctx, '#e3c05a', lw * 0.6);
    circ(ctx, shx + 0.17 * r, -0.9 * r, 0.08 * r); fs(ctx, '#f4e3a1', lw * 0.5);
    // gladius behind shield
    sword(ctx, 0.1 * r, -1.02 * r, -1.2 + swing * 1.7, 0.95 * r, lw, '#d9dee6', '#8a5a2c');
    limb(ctx, 0.22 * r, -1.18 * r, 0.34 * r, -1.0 * r, 0.18 * r, '#f0c39a', lw);
  };

  DRAW.knight = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#6a7fa8';
    var sw = Math.sin(phase) * 0.22 * r;
    var swing = Math.sin(atk * Math.PI);
    limb(ctx, -0.17 * r, -0.6 * r, -0.19 * r + sw, -0.03 * r, 0.25 * r, '#8d96a6', lw);
    limb(ctx, 0.17 * r, -0.6 * r, 0.19 * r - sw, -0.03 * r, 0.25 * r, '#8d96a6', lw);
    ell(ctx, -0.1 * r + sw, -0.03 * r, 0.19 * r, 0.11 * r); fs(ctx, '#4b525e', lw);
    ell(ctx, 0.28 * r - sw, -0.03 * r, 0.19 * r, 0.11 * r); fs(ctx, '#4b525e', lw);
    rr(ctx, -0.38 * r, -1.42 * r, 0.76 * r, 0.88 * r, 0.18 * r); fs(ctx, body, lw);
    // chest plate line + tabard
    rr(ctx, -0.14 * r, -1.18 * r, 0.28 * r, 0.62 * r, 0.06 * r); fs(ctx, tint ? shade(tint, 1.35) : '#e8e3d5', lw * 0.7);
    // bucket helm
    rr(ctx, -0.3 * r, -2.26 * r, 0.68 * r, 0.8 * r, 0.22 * r); fs(ctx, '#aab3c2', lw);
    line(ctx, 0.12 * r, -1.96 * r, 0.34 * r, -1.96 * r, Math.max(1.4, 0.11 * r), INK);
    line(ctx, 0.02 * r, -2.26 * r, 0.02 * r, -1.6 * r, Math.max(1.2, 0.08 * r), '#7d8797');
    // plume
    ctx.beginPath(); ctx.moveTo(-0.08 * r, -2.26 * r); ctx.quadraticCurveTo(-0.5 * r, -2.6 * r, -0.62 * r, -2.1 * r);
    ctx.quadraticCurveTo(-0.34 * r, -2.32 * r, -0.14 * r, -2.12 * r); ctx.closePath();
    fs(ctx, tint ? shade(tint, 1.3) : '#d6453a', lw);
    // shield
    var shx = 0.36 * r;
    rr(ctx, shx, -1.32 * r, 0.42 * r, 0.84 * r, 0.16 * r); fs(ctx, tint ? shade(tint, 0.78) : '#3f6fb5', lw);
    line(ctx, shx + 0.21 * r, -1.26 * r, shx + 0.21 * r, -0.56 * r, Math.max(1.3, 0.08 * r), '#f4e9c8');
    line(ctx, shx + 0.05 * r, -0.92 * r, shx + 0.37 * r, -0.92 * r, Math.max(1.3, 0.08 * r), '#f4e9c8');
    // sword arm
    var ang = -1.3 + swing * 2.2;
    var hx = 0.28 * r + swing * 0.2 * r, hy = -1.16 * r - swing * 0.26 * r;
    limb(ctx, 0.22 * r, -1.26 * r, hx, hy, 0.2 * r, '#8d96a6', lw);
    sword(ctx, hx, hy, ang, 1.18 * r, lw, '#eef2f7', '#b58e3c');
  };

  DRAW.ninja = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#2f3442';
    var sw = Math.sin(phase) * 0.24 * r;
    var swing = Math.sin(atk * Math.PI);
    // scarf tails
    var w = Math.sin(phase * 1.5) * 0.08 * r;
    ctx.beginPath(); ctx.moveTo(-0.2 * r, -1.98 * r); ctx.quadraticCurveTo(-0.7 * r, -2.1 * r + w, -1.0 * r, -1.78 * r + w);
    ctx.lineTo(-0.92 * r, -1.56 * r + w); ctx.quadraticCurveTo(-0.6 * r, -1.78 * r, -0.18 * r, -1.74 * r); ctx.closePath();
    fs(ctx, tint ? shade(tint, 1.2) : '#e0544b', lw);
    drawHumanoidBase(ctx, r, phase, lw, body, shade(body, 0.75), { boots: '#22252e', noBelt: false });
    // sash
    line(ctx, -0.34 * r, -0.74 * r, 0.34 * r, -0.86 * r, Math.max(1.5, 0.11 * r), tint ? shade(tint, 1.3) : '#e0544b');
    // head
    head(ctx, r, lw, body);
    // eye slit
    rr(ctx, 0.06 * r, -1.86 * r, 0.36 * r, 0.17 * r, 0.07 * r); fs(ctx, '#f0c39a', lw * 0.8);
    line(ctx, 0.14 * r, -1.78 * r, 0.2 * r, -1.78 * r, 1.8, INK);
    line(ctx, 0.28 * r, -1.78 * r, 0.34 * r, -1.78 * r, 1.8, INK);
    // headband
    line(ctx, -0.38 * r, -1.98 * r, 0.4 * r, -1.98 * r, Math.max(1.5, 0.11 * r), tint ? shade(tint, 1.3) : '#e0544b');
    // katana
    var ang = -1.0 + swing * 2.3;
    var hx = 0.46 * r, hy = -1.06 * r - swing * 0.12 * r;
    limb(ctx, 0.25 * r, -1.2 * r, hx, hy, 0.18 * r, body, lw);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
    rr(ctx, -0.16 * r, -0.04 * r, 0.2 * r, 0.08 * r, 2); fs(ctx, '#3a3a3a', lw * 0.7);
    ctx.beginPath(); ctx.moveTo(0.04 * r, -0.055 * r); ctx.lineTo(1.25 * r, -0.1 * r); ctx.lineTo(1.38 * r, -0.02 * r);
    ctx.lineTo(1.25 * r, 0.035 * r); ctx.lineTo(0.04 * r, 0.055 * r); ctx.closePath();
    fs(ctx, '#e9eef5', lw * 0.8);
    ctx.restore();
  };

  DRAW.zombie = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#6f7a55';
    var sw = Math.sin(phase) * 0.2 * r;
    var lean = 0.08 * r + Math.sin(atk * Math.PI) * 0.12 * r;
    ctx.save(); ctx.rotate(0);
    limb(ctx, -0.16 * r, -0.58 * r, -0.2 * r + sw, -0.03 * r, 0.23 * r, '#4f5a3c', lw);
    limb(ctx, 0.18 * r, -0.58 * r, 0.22 * r - sw, -0.03 * r, 0.23 * r, '#4f5a3c', lw);
    ell(ctx, -0.12 * r + sw, -0.03 * r, 0.18 * r, 0.09 * r); fs(ctx, '#3d3128', lw);
    ell(ctx, 0.28 * r - sw, -0.03 * r, 0.18 * r, 0.09 * r); fs(ctx, '#3d3128', lw);
    // torso (ragged shirt)
    ctx.save(); ctx.translate(lean, 0);
    rr(ctx, -0.36 * r, -1.38 * r, 0.72 * r, 0.84 * r, 0.16 * r); fs(ctx, '#5c6b7a', lw);
    // torn hem
    poly(ctx, [-0.36 * r, -0.6 * r, -0.18 * r, -0.46 * r, 0 * r, -0.62 * r, 0.18 * r, -0.48 * r, 0.36 * r, -0.6 * r]);
    fs(ctx, '#5c6b7a', 0);
    // arms reaching forward
    var reach = 0.15 * r + Math.sin(atk * Math.PI) * 0.2 * r;
    limb(ctx, 0.2 * r, -1.22 * r, 0.72 * r + reach, -1.06 * r, 0.18 * r, body, lw);
    limb(ctx, 0.08 * r, -1.04 * r, 0.62 * r + reach, -0.92 * r, 0.17 * r, body, lw);
    circ(ctx, 0.76 * r + reach, -1.06 * r, 0.13 * r); fs(ctx, body, lw);
    circ(ctx, 0.66 * r + reach, -0.92 * r, 0.12 * r); fs(ctx, body, lw);
    // head
    head(ctx, r, lw, '#86b063', 0.12 * r, -1.74 * r, 0.4 * r);
    // hair patch + eyes
    ctx.beginPath(); ctx.arc(0.12 * r, -1.84 * r, 0.4 * r, Math.PI * 1.1, Math.PI * 1.75); ctx.closePath(); fs(ctx, '#3a3a2c', lw * 0.6);
    circ(ctx, 0.28 * r, -1.78 * r, 0.075 * r); fs(ctx, '#fff', 0);
    circ(ctx, 0.3 * r, -1.78 * r, 0.035 * r); fs(ctx, INK, 0);
    line(ctx, 0.18 * r, -1.56 * r, 0.38 * r, -1.58 * r, Math.max(1.1, 0.06 * r), '#3d4a2a');
    ctx.restore(); ctx.restore();
  };

  /* =====================================================================
     ANIMALS
     ===================================================================== */
  DRAW.wolf = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#8b8580';
    var sw = Math.sin(phase) * 0.3 * r;
    var lunge = Math.sin(atk * Math.PI) * 0.2 * r;
    ctx.save(); ctx.translate(lunge, 0);
    // tail
    ctx.beginPath(); ctx.moveTo(-0.6 * r, -0.88 * r); ctx.quadraticCurveTo(-1.05 * r, -1.0 * r, -1.12 * r, -1.42 * r - sw * 0.2);
    ctx.quadraticCurveTo(-0.86 * r, -1.24 * r, -0.66 * r, -1.04 * r); ctx.closePath(); fs(ctx, shade(body, 0.85), lw);
    // legs
    limb(ctx, -0.48 * r, -0.5 * r, -0.56 * r + sw, -0.02 * r, 0.17 * r, shade(body, 0.8), lw);
    limb(ctx, -0.24 * r, -0.5 * r, -0.12 * r - sw, -0.02 * r, 0.17 * r, shade(body, 0.86), lw);
    limb(ctx, 0.22 * r, -0.5 * r, 0.1 * r + sw, -0.02 * r, 0.17 * r, shade(body, 0.8), lw);
    limb(ctx, 0.46 * r, -0.5 * r, 0.56 * r - sw, -0.02 * r, 0.17 * r, shade(body, 0.86), lw);
    // body
    ell(ctx, -0.06 * r, -0.78 * r, 0.72 * r, 0.4 * r, -0.08); fs(ctx, body, lw);
    // chest fur
    ell(ctx, 0.34 * r, -0.72 * r, 0.28 * r, 0.3 * r); fs(ctx, '#d8d3c8', lw * 0.8);
    // head
    circ(ctx, 0.66 * r, -1.04 * r, 0.34 * r); fs(ctx, body, lw);
    poly(ctx, [0.9 * r, -1.12 * r, 1.34 * r, -0.98 * r, 0.92 * r, -0.82 * r]); fs(ctx, shade(body, 1.06), lw);
    circ(ctx, 1.36 * r, -0.98 * r, 0.075 * r); fs(ctx, INK, 0);
    // ears
    poly(ctx, [0.48 * r, -1.3 * r, 0.52 * r, -1.68 * r, 0.74 * r, -1.32 * r]); fs(ctx, body, lw);
    poly(ctx, [0.7 * r, -1.34 * r, 0.86 * r, -1.64 * r, 0.94 * r, -1.26 * r]); fs(ctx, body, lw);
    eye(ctx, 0.78 * r, -1.08 * r, 0.055 * r);
    // open jaw when attacking
    if (atk > 0.3) { poly(ctx, [0.94 * r, -0.9 * r, 1.2 * r, -0.74 * r, 0.92 * r, -0.78 * r]); fs(ctx, '#8a2f2f', lw * 0.7); }
    ctx.restore();
  };

  DRAW.bear = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#8a5a36';
    var sw = Math.sin(phase) * 0.22 * r;
    var rear = Math.sin(atk * Math.PI) * 0.35 * r;
    // back legs
    limb(ctx, -0.62 * r, -0.62 * r, -0.66 * r + sw, -0.02 * r, 0.36 * r, shade(body, 0.78), lw);
    limb(ctx, 0.34 * r, -0.62 * r, 0.4 * r - sw, -0.02 * r, 0.36 * r, shade(body, 0.86), lw);
    // body
    ell(ctx, -0.08 * r, -1.04 * r, 0.98 * r, 0.7 * r, -0.05); fs(ctx, body, lw);
    // belly
    ell(ctx, 0.1 * r, -0.74 * r, 0.55 * r, 0.34 * r); fs(ctx, shade(body, 1.22), lw * 0.7);
    // front legs + paws
    limb(ctx, -0.32 * r, -0.64 * r, -0.26 * r - sw, -0.02 * r, 0.36 * r, shade(body, 0.86), lw);
    limb(ctx, 0.56 * r, -0.7 * r, 0.66 * r + sw + rear * 0.4, -0.02 * r, 0.36 * r, body, lw);
    // head
    ctx.save(); ctx.translate(rear * 0.3, -rear * 0.5);
    circ(ctx, 0.78 * r, -1.52 * r, 0.48 * r); fs(ctx, body, lw);
    // ears
    circ(ctx, 0.48 * r, -1.94 * r, 0.2 * r); fs(ctx, shade(body, 0.9), lw);
    circ(ctx, 0.98 * r, -1.94 * r, 0.2 * r); fs(ctx, shade(body, 0.9), lw);
    circ(ctx, 0.5 * r, -1.92 * r, 0.09 * r); fs(ctx, '#d9a37c', 0);
    circ(ctx, 0.96 * r, -1.92 * r, 0.09 * r); fs(ctx, '#d9a37c', 0);
    // snout
    ell(ctx, 1.14 * r, -1.42 * r, 0.3 * r, 0.24 * r); fs(ctx, '#d9b28c', lw);
    ell(ctx, 1.34 * r, -1.5 * r, 0.1 * r, 0.085 * r); fs(ctx, INK, 0);
    eye(ctx, 0.88 * r, -1.62 * r, 0.065 * r);
    // claws swipe
    if (atk > 0.3) {
      limb(ctx, 0.58 * r, -1.25 * r, 1.15 * r, -1.15 * r, 0.25 * r, body, lw);
      for (var i = 0; i < 3; i++) {
        line(ctx, 1.06 * r, (-1.3 + i * 0.15) * r, 1.32 * r, (-1.36 + i * 0.16) * r, Math.max(1.5, 0.08 * r), '#f4ead6');
      }
    }
    ctx.restore();
  };

  DRAW.eagle = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#9a6a34';
    var flap = Math.sin(phase * 1.8);
    // back wing
    ctx.beginPath();
    ctx.moveTo(-0.1 * r, -1.2 * r);
    ctx.quadraticCurveTo(-0.9 * r, (-2.1 - flap * 0.9) * r, -1.5 * r, (-1.5 - flap * 1.0) * r);
    ctx.lineTo(-1.05 * r, -1.15 * r);
    ctx.lineTo(-0.95 * r, -1.35 * r);
    ctx.lineTo(-0.55 * r, -1.05 * r);
    ctx.closePath(); fs(ctx, shade(body, 0.72), lw);
    // tail
    poly(ctx, [-0.45 * r, -1.0 * r, -0.95 * r, -0.82 * r, -0.88 * r, -1.02 * r, -0.98 * r, -1.14 * r, -0.42 * r, -1.16 * r]);
    fs(ctx, '#efe9da', lw);
    // body
    ell(ctx, 0, -1.18 * r, 0.52 * r, 0.4 * r, 0.25); fs(ctx, body, lw);
    // front wing
    ctx.beginPath();
    ctx.moveTo(0.15 * r, -1.34 * r);
    ctx.quadraticCurveTo(0.1 * r, (-2.4 + flap * 0.7) * r, -0.55 * r, (-2.45 - flap * 1.1) * r);
    ctx.lineTo(-0.45 * r, -1.95 * r);
    ctx.lineTo(-0.72 * r, -2.0 * r - flap * 0.5 * r);
    ctx.lineTo(-0.42 * r, -1.6 * r);
    ctx.lineTo(-0.66 * r, -1.55 * r - flap * 0.3 * r);
    ctx.lineTo(-0.2 * r, -1.2 * r);
    ctx.closePath(); fs(ctx, '#8a5a2c', lw);
    // white head
    circ(ctx, 0.55 * r, -1.36 * r, 0.32 * r); fs(ctx, '#f6f1e4', lw);
    // beak (open when attacking)
    var open = atk > 0.3 ? 0.14 * r : 0;
    poly(ctx, [0.8 * r, -1.44 * r, 1.24 * r, -1.3 * r, 0.82 * r, -1.24 * r]); fs(ctx, '#f2b233', lw);
    if (open) { poly(ctx, [0.8 * r, -1.26 * r, 1.12 * r, -1.16 * r + open, 0.82 * r, -1.18 * r]); fs(ctx, '#d99a1f', lw * 0.8); }
    eye(ctx, 0.64 * r, -1.42 * r, 0.055 * r);
    // talons
    limb(ctx, 0.1 * r, -0.9 * r, 0.26 * r, -0.62 * r, 0.11 * r, '#f2b233', lw);
    limb(ctx, -0.1 * r, -0.88 * r, -0.14 * r, -0.6 * r, 0.11 * r, '#f2b233', lw);
  };

  /* =====================================================================
     MYTHICAL
     ===================================================================== */
  DRAW.dragon = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#b63636';
    var flap = Math.sin(phase * 1.3);
    // tail
    ctx.beginPath();
    ctx.moveTo(-0.7 * r, -1.25 * r);
    ctx.quadraticCurveTo(-1.8 * r, -1.0 * r, -1.9 * r, -0.5 * r);
    ctx.quadraticCurveTo(-1.55 * r, -0.75 * r, -1.25 * r, -0.82 * r);
    ctx.quadraticCurveTo(-1.05 * r, -0.9 * r, -0.75 * r, -1.0 * r);
    ctx.closePath(); fs(ctx, shade(body, 0.85), lw);
    poly(ctx, [-1.9 * r, -0.5 * r, -2.15 * r, -0.35 * r, -1.8 * r, -0.75 * r]); fs(ctx, '#f2b23a', lw * 0.8);
    // back wing
    ctx.beginPath();
    ctx.moveTo(-0.3 * r, -1.6 * r);
    ctx.quadraticCurveTo(-0.6 * r, (-2.7 - flap * 0.5) * r, -1.35 * r, (-2.55 - flap * 0.5) * r);
    ctx.lineTo(-0.95 * r, -1.75 * r);
    ctx.lineTo(-1.25 * r, -1.5 * r + flap * 0.1 * r);
    ctx.lineTo(-0.5 * r, -1.25 * r);
    ctx.closePath(); fs(ctx, shade(body, 0.68), lw);
    // legs
    limb(ctx, -0.35 * r, -0.82 * r, -0.45 * r, -0.3 * r, 0.26 * r, shade(body, 0.8), lw);
    limb(ctx, 0.28 * r, -0.82 * r, 0.36 * r, -0.3 * r, 0.26 * r, shade(body, 0.9), lw);
    // body
    ell(ctx, 0, -1.2 * r, 0.95 * r, 0.58 * r, 0.05); fs(ctx, body, lw);
    // belly plates
    ell(ctx, 0.22 * r, -0.98 * r, 0.6 * r, 0.3 * r, 0.12); fs(ctx, '#f0b64a', lw * 0.7);
    for (var i = 0; i < 3; i++) line(ctx, (-0.08 + i * 0.24) * r, -1.2 * r, (-0.02 + i * 0.24) * r, -0.82 * r, Math.max(1, 0.06 * r), '#b07a22');
    // neck + head
    limb(ctx, 0.72 * r, -1.28 * r, 1.16 * r, -1.78 * r, 0.42 * r, body, lw);
    circ(ctx, 1.28 * r, -1.86 * r, 0.35 * r); fs(ctx, body, lw);
    // snout
    rr(ctx, 1.38 * r, -1.98 * r, 0.66 * r, 0.34 * r, 0.12 * r); fs(ctx, shade(body, 1.08), lw);
    // horns
    poly(ctx, [1.05 * r, -2.1 * r, 0.86 * r, -2.58 * r, 1.24 * r, -2.22 * r]); fs(ctx, '#f2e2b8', lw);
    poly(ctx, [1.28 * r, -2.14 * r, 1.24 * r, -2.56 * r, 1.52 * r, -2.2 * r]); fs(ctx, '#f2e2b8', lw);
    eye(ctx, 1.34 * r, -1.92 * r, 0.06 * r);
    // nostril + teeth
    circ(ctx, 1.95 * r, -1.86 * r, 0.035 * r); fs(ctx, INK, 0);
    line(ctx, 1.5 * r, -1.66 * r, 1.96 * r, -1.68 * r, Math.max(1, 0.05 * r), INK);
    poly(ctx, [1.6 * r, -1.66 * r, 1.68 * r, -1.52 * r, 1.75 * r, -1.66 * r]); fs(ctx, '#fff8e8', lw * 0.5);
    poly(ctx, [1.82 * r, -1.66 * r, 1.89 * r, -1.54 * r, 1.95 * r, -1.67 * r]); fs(ctx, '#fff8e8', lw * 0.5);
    // front wing
    ctx.beginPath();
    ctx.moveTo(0.15 * r, -1.66 * r);
    ctx.quadraticCurveTo(0.35 * r, (-3.1 + flap * 0.45) * r, -0.45 * r, (-3.25 - flap * 0.55) * r);
    ctx.lineTo(-0.25 * r, -2.45 * r);
    ctx.lineTo(-0.62 * r, -2.5 * r - flap * 0.2 * r);
    ctx.lineTo(-0.3 * r, -2.0 * r);
    ctx.lineTo(-0.62 * r, -1.9 * r);
    ctx.lineTo(-0.2 * r, -1.5 * r);
    ctx.closePath(); fs(ctx, '#d24a3e', lw);
    // wing bones
    line(ctx, 0.12 * r, -1.68 * r, -0.42 * r, -3.05 * r - flap * 0.5 * r, Math.max(1.2, 0.07 * r), shade(body, 0.7));
    line(ctx, -0.18 * r, -2.1 * r, -0.56 * r, -2.45 * r, Math.max(1, 0.05 * r), shade(body, 0.7));
    // fire in mouth
    if (atk > 0.3) {
      poly(ctx, [2.0 * r, -1.82 * r, 2.0 * r, -1.6 * r, 3.1 * r, -1.95 * r, 2.55 * r, -1.7 * r, 3.1 * r, -1.45 * r]);
      fs(ctx, '#ffb02e', lw * 0.8);
      poly(ctx, [2.0 * r, -1.76 * r, 2.0 * r, -1.66 * r, 2.7 * r, -1.72 * r]); fs(ctx, '#ffe27a', 0);
    }
  };

  DRAW.giant = function (ctx, r, phase, atk, tint, lw) {
    var body = tint || '#9a8b78';
    var sw = Math.sin(phase) * 0.14 * r;
    var swing = Math.sin(atk * Math.PI);
    // legs
    limb(ctx, -0.32 * r, -0.8 * r, -0.4 * r + sw, -0.04 * r, 0.44 * r, '#6b5a48', lw);
    limb(ctx, 0.32 * r, -0.8 * r, 0.4 * r - sw, -0.04 * r, 0.44 * r, '#6b5a48', lw);
    ell(ctx, -0.34 * r + sw - 0.05 * r, -0.04 * r, 0.32 * r, 0.15 * r); fs(ctx, '#4a3a2c', lw);
    ell(ctx, 0.46 * r - sw, -0.04 * r, 0.32 * r, 0.15 * r); fs(ctx, '#4a3a2c', lw);
    // ragged shorts
    rr(ctx, -0.52 * r, -1.12 * r, 1.04 * r, 0.52 * r, 0.12 * r); fs(ctx, '#5a4a3a', lw);
    // torso
    rr(ctx, -0.62 * r, -2.16 * r, 1.24 * r, 1.2 * r, 0.36 * r); fs(ctx, body, lw);
    // belly
    ell(ctx, 0.04 * r, -1.4 * r, 0.42 * r, 0.34 * r); fs(ctx, shade(body, 1.12), lw * 0.7);
    // shoulder fur
    rr(ctx, -0.72 * r, -2.2 * r, 1.44 * r, 0.36 * r, 0.16 * r); fs(ctx, '#6b5a48', lw);
    // head
    circ(ctx, 0.06 * r, -2.52 * r, 0.42 * r); fs(ctx, shade(body, 1.05), lw);
    // jaw
    rr(ctx, -0.02 * r, -2.42 * r, 0.44 * r, 0.2 * r, 0.08 * r); fs(ctx, shade(body, 0.92), lw * 0.8);
    eye(ctx, 0.24 * r, -2.6 * r, 0.055 * r); eye(ctx, -0.04 * r, -2.6 * r, 0.04 * r);
    poly(ctx, [0.08 * r, -2.48 * r, 0.16 * r, -2.34 * r, 0.22 * r, -2.48 * r]); fs(ctx, '#fff8e8', lw * 0.5);
    // back arm
    limb(ctx, -0.5 * r, -1.98 * r, -0.82 * r, -1.28 * r, 0.34 * r, shade(body, 0.9), lw);
    // club arm (swings down)
    var a = -2.05 + swing * 2.5; // radians, 0 = right
    var sx0 = 0.55 * r, sy0 = -1.95 * r;
    var hx = sx0 + Math.cos(a) * 0.72 * r, hy = sy0 + Math.sin(a) * 0.72 * r;
    limb(ctx, sx0, sy0, hx, hy, 0.36 * r, body, lw);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(a);
    rr(ctx, -0.12 * r, -0.14 * r, 0.5 * r, 0.28 * r, 0.12 * r); fs(ctx, '#a47a4a', lw); // hand
    rr(ctx, 0.36 * r, -0.2 * r, 1.1 * r, 0.4 * r, 0.2 * r); fs(ctx, '#7a5a34', lw);
    circ(ctx, 0.86 * r, -0.2 * r, 0.14 * r); fs(ctx, '#7a5a34', lw);
    circ(ctx, 0.86 * r, 0.2 * r, 0.14 * r); fs(ctx, '#7a5a34', lw);
    circ(ctx, 1.44 * r, 0, 0.24 * r); fs(ctx, '#8a6a40', lw);
    ctx.restore();
  };

  DRAW.mage = function (ctx, r, phase, atk, tint, lw) {
    var robe = tint || '#5e42a8';
    var bob = Math.sin(phase * 1.2) * 0.05 * r;
    var sw = Math.sin(phase) * 0.16 * r;
    ctx.save(); ctx.translate(0, -Math.abs(bob));
    // robe (trapezoid, wavy hem)
    ctx.beginPath();
    ctx.moveTo(-0.34 * r, -1.42 * r);
    ctx.lineTo(0.34 * r, -1.42 * r);
    ctx.lineTo(0.5 * r, -0.06 * r);
    ctx.quadraticCurveTo(0.3 * r + sw, -0.16 * r, 0.16 * r + sw, -0.04 * r);
    ctx.quadraticCurveTo(0 * r + sw, -0.16 * r, -0.16 * r + sw, -0.04 * r);
    ctx.quadraticCurveTo(-0.34 * r + sw, -0.16 * r, -0.5 * r, -0.06 * r);
    ctx.closePath(); fs(ctx, robe, lw);
    // starry trim
    circ(ctx, 0.18 * r, -0.52 * r, 0.05 * r); fs(ctx, '#ffd044', 0);
    circ(ctx, -0.2 * r, -0.32 * r, 0.04 * r); fs(ctx, '#ffd044', 0);
    line(ctx, -0.4 * r, -0.2 * r, 0.4 * r, -0.2 * r, Math.max(1.2, 0.07 * r), '#ffd044');
    // arm + staff
    var cast = Math.sin(atk * Math.PI);
    var px = 0.62 * r + cast * 0.08 * r, py = -0.04 * r - cast * 0.1 * r;
    limb(ctx, 0.26 * r, -1.18 * r, 0.48 * r, -1.02 * r, 0.18 * r, robe, lw);
    line(ctx, px, py, px + 0.06 * r, -2.2 * r, Math.max(2.2, 0.14 * r), INK);
    line(ctx, px, py, px + 0.06 * r, -2.2 * r, Math.max(1.2, 0.08 * r), '#8a5a2c');
    // orb glow
    var glow = 0.26 * r + cast * 0.1 * r;
    circ(ctx, px + 0.07 * r, -2.3 * r, glow * 1.55); fs(ctx, 'rgba(255,208,68,.3)', 0);
    circ(ctx, px + 0.07 * r, -2.3 * r, glow); fs(ctx, '#ffd044', lw * 0.8);
    circ(ctx, px - 0.01 * r, -2.36 * r, glow * 0.32); fs(ctx, '#fff7cf', 0);
    // head
    head(ctx, r, lw, '#f0c39a', 0.03 * r, -1.72 * r, 0.36 * r);
    // beard
    poly(ctx, [-0.18 * r, -1.62 * r, 0.26 * r, -1.62 * r, 0.1 * r, -1.12 * r]); fs(ctx, '#ece7dc', lw);
    eye(ctx, 0.2 * r, -1.76 * r, 0.05 * r);
    // pointed hat
    ctx.beginPath();
    ctx.moveTo(-0.5 * r, -1.9 * r);
    ctx.lineTo(0.5 * r, -1.94 * r);
    ctx.quadraticCurveTo(0.34 * r, -2.5 * r, 0.52 * r, -2.95 * r - cast * 0.05 * r);
    ctx.quadraticCurveTo(0.1 * r, -2.6 * r, -0.12 * r, -2.46 * r);
    ctx.quadraticCurveTo(-0.34 * r, -2.3 * r, -0.5 * r, -1.9 * r);
    ctx.closePath(); fs(ctx, shade(robe, 0.86), lw);
    rr(ctx, -0.5 * r, -2.02 * r, 1.0 * r, 0.2 * r, 0.1 * r); fs(ctx, shade(robe, 0.72), lw);
    circ(ctx, 0.12 * r, -2.34 * r, 0.07 * r); fs(ctx, '#ffd044', 0);
    ctx.restore();
  };

  DRAW.ghost = function (ctx, r, phase, atk, tint, lw) {
    var float = Math.sin(phase * 1.4) * 0.07 * r;
    var wave = Math.sin(phase * 2.2) * 0.1 * r;
    ctx.save(); ctx.translate(0, -0.28 * r + float);
    ctx.globalAlpha = 0.9;
    // wavy ghost body
    ctx.beginPath();
    ctx.moveTo(-0.56 * r, -1.25 * r);
    ctx.arc(0.02 * r, -1.25 * r, 0.58 * r, Math.PI, 0);
    ctx.lineTo(0.6 * r, -0.6 * r);
    ctx.quadraticCurveTo(0.46 * r, -0.36 * r - wave, 0.3 * r, -0.56 * r);
    ctx.quadraticCurveTo(0.16 * r, -0.34 * r + wave, 0 * r, -0.58 * r);
    ctx.quadraticCurveTo(-0.16 * r, -0.36 * r - wave, -0.32 * r, -0.56 * r);
    ctx.quadraticCurveTo(-0.46 * r, -0.38 * r + wave, -0.6 * r, -0.62 * r);
    ctx.closePath();
    ctx.fillStyle = tint || '#d6e9f3'; ctx.fill();
    ctx.lineWidth = lw; ctx.strokeStyle = '#4c6a7b'; ctx.lineJoin = 'round'; ctx.stroke();
    // arms
    limb(ctx, 0.5 * r, -1.1 * r, 0.86 * r, -1.25 * r - Math.sin(atk * Math.PI) * 0.25 * r, 0.2 * r, tint || '#d6e9f3', lw);
    limb(ctx, -0.42 * r, -1.08 * r, -0.72 * r, -1.0 * r, 0.18 * r, shade(tint || '#d6e9f3', 0.92), lw);
    // eyes + mouth
    ell(ctx, 0.14 * r, -1.32 * r, 0.11 * r, 0.15 * r); fs(ctx, '#2c3e4a', 0);
    ell(ctx, 0.42 * r, -1.32 * r, 0.11 * r, 0.15 * r); fs(ctx, '#2c3e4a', 0);
    circ(ctx, 0.17 * r, -1.36 * r, 0.035 * r); fs(ctx, '#fff', 0);
    circ(ctx, 0.45 * r, -1.36 * r, 0.035 * r); fs(ctx, '#fff', 0);
    ell(ctx, 0.28 * r, -1.02 * r, 0.1 * r, 0.14 * r + Math.sin(atk * Math.PI) * 0.06 * r); fs(ctx, '#2c3e4a', 0);
    ctx.restore();
  };

  /* =====================================================================
     TERRAIN
     ===================================================================== */
  DRAW.tree = function (ctx, r, phase, atk, tint, lw) {
    rr(ctx, -0.2 * r, -1.0 * r, 0.4 * r, 1.0 * r, 0.08 * r); fs(ctx, '#8a623e', lw);
    line(ctx, -0.02 * r, -0.7 * r, 0.04 * r, -0.3 * r, Math.max(1, 0.06 * r), '#6b4a2c');
    circ(ctx, -0.42 * r, -1.42 * r, 0.56 * r); fs(ctx, '#5d9a4f', lw);
    circ(ctx, 0.42 * r, -1.46 * r, 0.54 * r); fs(ctx, '#5d9a4f', lw);
    circ(ctx, 0, -1.86 * r, 0.66 * r); fs(ctx, '#66a858', lw);
    circ(ctx, -0.18 * r, -2.06 * r, 0.26 * r); fs(ctx, '#7cbd68', 0);
    circ(ctx, 0.3 * r, -1.72 * r, 0.14 * r); fs(ctx, '#7cbd68', 0);
  };

  DRAW.rock = function (ctx, r, phase, atk, tint, lw) {
    poly(ctx, [-0.9 * r, -0.02 * r, -0.82 * r, -0.66 * r, -0.42 * r, -1.08 * r, 0.12 * r, -1.16 * r, 0.62 * r, -0.86 * r, 0.9 * r, -0.36 * r, 0.84 * r, -0.02 * r]);
    fs(ctx, '#9ca2a8', lw);
    poly(ctx, [-0.42 * r, -1.04 * r, 0.12 * r, -1.12 * r, 0.3 * r, -0.84 * r, -0.28 * r, -0.7 * r]); fs(ctx, '#b7bcc2', 0);
    poly(ctx, [0.3 * r, -0.84 * r, 0.62 * r, -0.82 * r, 0.82 * r, -0.36 * r, 0.26 * r, -0.34 * r]); fs(ctx, '#868c93', 0);
    line(ctx, -0.5 * r, -0.5 * r, -0.2 * r, -0.34 * r, Math.max(1, 0.06 * r), '#6f757c');
    line(ctx, 0.5 * r, -0.56 * r, 0.34 * r, -0.26 * r, Math.max(1, 0.06 * r), '#6f757c');
  };

  DRAW.water = function (ctx, r, phase, atk, tint, lw) {
    var w = Math.sin(phase || 0) * 0.03 * r;
    ctx.globalAlpha = 0.92;
    ell(ctx, 0, -0.35 * r, 1.02 * r, 0.62 * r, 0.04); fs(ctx, '#7ec3ea', Math.max(1.5, lw * 0.8));
    ell(ctx, -0.2 * r + w, -0.46 * r, 0.5 * r, 0.22 * r); fs(ctx, '#a6dcf6', 0);
    ctx.beginPath(); ctx.moveTo(0.14 * r, -0.4 * r); ctx.quadraticCurveTo(0.38 * r, -0.32 * r, 0.6 * r, -0.42 * r);
    ctx.lineWidth = Math.max(1.4, lw * 0.75); ctx.strokeStyle = '#e8f7ff'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.5 * r, -0.22 * r); ctx.quadraticCurveTo(-0.24 * r, -0.14 * r, 0.02 * r, -0.24 * r);
    ctx.strokeStyle = 'rgba(232,247,255,.75)'; ctx.stroke();
    ctx.globalAlpha = 1;
  };

  DRAW.lava = function (ctx, r, phase, atk, tint, lw) {
    var w = Math.sin(phase || 0) * 0.04 * r;
    ell(ctx, 0, -0.35 * r, 1.0 * r, 0.6 * r, -0.03); fs(ctx, '#6e2a1e', Math.max(1.8, lw));
    ell(ctx, 0, -0.36 * r, 0.84 * r, 0.46 * r, -0.03); fs(ctx, '#f2702a', 0);
    ell(ctx, -0.26 * r + w, -0.44 * r, 0.36 * r, 0.16 * r); fs(ctx, '#ffb42e', 0);
    ell(ctx, 0.34 * r - w, -0.32 * r, 0.24 * r, 0.11 * r); fs(ctx, '#ffd75a', 0);
    line(ctx, -0.5 * r, -0.2 * r, -0.3 * r, -0.28 * r, Math.max(1.4, 0.07 * r), '#7a2a12');
    line(ctx, 0.22 * r, -0.58 * r, 0.44 * r, -0.5 * r, Math.max(1.4, 0.07 * r), '#7a2a12');
    // bubble
    circ(ctx, 0.08 * r + w, -0.42 * r, 0.09 * r); fs(ctx, '#ffe27a', Math.max(1, lw * 0.5));
  };

  /* =====================================================================
     PUBLIC API
     ===================================================================== */
  var ICON_R = {
    soldier: 12.2, archer: 11.8, sniper: 11.8, grenadier: 11.8, flamethrower: 11.2, roman: 11.8, cavalry: 9.6, ninja: 11.8, knight: 11.4, zombie: 11.8,
    wolf: 11.2, bear: 9.2, eagle: 10.4,
    dragon: 8.6, giant: 9.2, mage: 11.0, ghost: 11.4,
    tree: 11.4, rock: 11.2, water: 9.6, lava: 9.6
  };

  window.BD_SPRITES = {
    ICON_R: ICON_R,
    shade: shade,
    /* draw a sprite at current origin: feet on (0,0), facing +x */
    draw: function (ctx, def, r, phase, atk, tint) {
      var lw = Math.max(1.35, Math.min(2.6, r * 0.17));
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      (DRAW[def.id] || DRAW.soldier)(ctx, r, phase || 0, atk || 0, tint || null, lw);
      ctx.restore();
    },
    /* render a brush icon on a small canvas element */
    drawIcon: function (canvas, def) {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var size = 48;
      var px = Math.round(size * dpr);
      if (canvas.width !== px) { canvas.width = px; canvas.height = px; }
      var ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      var r = ICON_R[def.id] || 11;
      ctx.save();
      var isFlat = def.type === 'water' || def.type === 'lava';
      ctx.translate(size / 2 - (def.id === 'cavalry' || def.id === 'dragon' ? r * 0.25 : 0), isFlat ? 32 : 44);
      // little ground shadow
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = '#2b2520';
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.95, r * 0.3, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      if (def.id === 'giant') ctx.translate(r * 0.15, 0);
      if (def.id === 'dragon') ctx.translate(r * 0.5, 0);
      this.draw(ctx, def, r, 0, 0, null);
      ctx.restore();
    }
  };
})();
