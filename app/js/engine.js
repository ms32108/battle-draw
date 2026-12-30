/* Battle Draw – simulation engine + renderer */
(function () {
  'use strict';

  var D = window.BD_DATA, SPR = window.BD_SPRITES, SFX = window.BD_AUDIO;
  var UNITS = D.UNITS;
  var TAU = Math.PI * 2;
  var MAX_UNITS = 360, MAX_PARTICLES = 460, MAX_DECALS = 140, MAX_TERRAIN = 260;

  var TEAM_COLORS = ['#e0544b', '#4a7de0'];
  var TEAM_DARK = ['#a5302a', '#2c4fa6'];
  var TEAM_NAMES = ['RED', 'BLUE'];

  var W = 0, H = 0;
  var units = [], terrain = [], projectiles = [], particles = [], decals = [];
  var teamMode = false, time = 0, shake = 0, bg = null, bgW = 0, bgH = 0;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function addShake(v) { shake = Math.min(14, Math.max(shake, v)); }

  /* ------------------------------------------------------------------ */
  /* world helpers                                                       */
  /* ------------------------------------------------------------------ */
  function unitColor(u) { return u.tint || u.def.color; }

  function findTarget(u) {
    var best = null, bd = 1e12;
    for (var i = 0; i < units.length; i++) {
      var o = units[i];
      if (o.dead || o.faction === u.faction) continue;
      var dx = o.x - u.x, dy = o.y - u.y;
      var d2 = dx * dx + dy * dy;
      if (d2 < bd) { bd = d2; best = o; }
    }
    u.target = best;
    u.retarget = 0.22 + Math.random() * 0.18;
  }

  function rangeFor(u, t) {
    return u.def.range + (t.r - 11) * 0.7 + (u.r - 11) * 0.45;
  }

  function addUnit(id, x, y) {
    var def = UNITS[id];
    if (!def || def.kind !== 'unit') return null;
    if (units.length >= MAX_UNITS) return null;
    var team = teamMode ? (x < W / 2 ? 0 : 1) : null;
    var u = {
      def: def, id: id, x: x, y: y, r: def.r, hp: def.hp, maxHp: def.hp,
      facing: 1, phase: Math.random() * 6.28, atk: 0, cd: 0.15 + Math.random() * 0.45,
      team: team, faction: teamMode ? team : id, tint: teamMode ? TEAM_COLORS[team] : null,
      target: null, retarget: 0, flying: !!def.flying, hit: 0, dead: false,
      vx: 0, vy: 0, kx: 0, ky: 0, chargeDist: 0, hasPilum: !!def.pilumDmg,
      seed: Math.random() * 100, age: 0
    };
    units.push(u);
    return u;
  }

  function addTerrain(id, x, y) {
    var def = UNITS[id];
    if (!def || def.kind !== 'terrain') return null;
    if (terrain.length >= MAX_TERRAIN) return null;
    var t = {
      def: def, id: id, x: x, y: y, r: def.r, seed: Math.random() * 100
    };
    terrain.push(t);
    return t;
  }

  /* remove objects within radius of point; returns number removed */
  function eraseAt(x, y, rad) {
    var removed = 0, i;
    for (i = terrain.length - 1; i >= 0; i--) {
      var t = terrain[i];
      var tr = Math.max(t.r * 0.9, 18);
      if ((t.x - x) * (t.x - x) + (t.y - y) * (t.y - y) < (rad + tr) * (rad + tr)) { terrain.splice(i, 1); removed++; }
    }
    for (i = units.length - 1; i >= 0; i--) {
      var u = units[i];
      if ((u.x - x) * (u.x - x) + (u.y - y) * (u.y - y) < (rad + u.r) * (rad + u.r)) {
        units.splice(i, 1); removed++;
      }
    }
    if (removed) SFX.play('erase');
    return removed;
  }

  function clearAll() {
    units.length = 0; terrain.length = 0; projectiles.length = 0;
    particles.length = 0; decals.length = 0;
  }

  function resetWorld(w, h) {
    W = w; H = h;
    buildBg();
  }

  function resize(w, h) {
    if (!W || !H) { resetWorld(w, h); return; }
    var sx = w / W, sy = h / H, i;
    for (i = 0; i < units.length; i++) { units[i].x *= sx; units[i].y *= sy; }
    for (i = 0; i < terrain.length; i++) { terrain[i].x *= sx; terrain[i].y *= sy; }
    for (i = 0; i < projectiles.length; i++) {
      var p = projectiles[i];
      p.x *= sx; p.y *= sy;
      if (p.tx != null) { p.tx *= sx; p.ty *= sy; p.sx *= sx; p.sy *= sy; }
    }
    for (i = 0; i < particles.length; i++) { particles[i].x *= sx; particles[i].y *= sy; }
    for (i = 0; i < decals.length; i++) { decals[i].x *= sx; decals[i].y *= sy; }
    W = w; H = h;
    buildBg();
  }

  function setTeamMode(on) {
    teamMode = !!on;
    if (teamMode) {
      for (var i = 0; i < units.length; i++) {
        var u = units[i];
        u.team = u.x < W / 2 ? 0 : 1;
        u.faction = u.team;
        u.tint = TEAM_COLORS[u.team];
        u.target = null; u.retarget = 0;
      }
    } else {
      for (var j = 0; j < units.length; j++) {
        var v = units[j];
        v.team = null; v.faction = v.id; v.tint = null;
        v.target = null; v.retarget = 0;
      }
    }
    buildBg();
  }

  function counts() {
    var red = 0, blue = 0, total = 0;
    for (var i = 0; i < units.length; i++) {
      var u = units[i];
      if (u.dead) continue;
      total++;
      if (u.faction === 0) red++; else if (u.faction === 1) blue++;
    }
    return { red: red, blue: blue, total: total, terrain: terrain.length, teamMode: teamMode };
  }

  function battleStatus() {
    var facs = {}, n = 0;
    for (var i = 0; i < units.length; i++) {
      var u = units[i];
      if (u.dead) continue;
      n++;
      facs[u.faction] = (facs[u.faction] || 0) + 1;
    }
    return { alive: n, factions: Object.keys(facs), counts: facs };
  }

  /* ------------------------------------------------------------------ */
  /* particles / decals                                                  */
  /* ------------------------------------------------------------------ */
  function addParticle(p) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push(p);
  }
  function spawnHit(u, amount) {
    var col = unitColor(u);
    var n = Math.min(7, 2 + Math.round(amount / 6));
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, s = rnd(30, 110);
      addParticle({ x: u.x + rnd(-4, 4), y: u.y - u.r * rnd(0.6, 1.8), vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30,
        life: rnd(0.18, 0.38), max: 0.38, size: rnd(1.8, 3.6), color: Math.random() < 0.4 ? '#fff6e0' : col, grav: 180, drag: 2.4 });
    }
  }
  function spawnPoof(u) {
    var col = unitColor(u);
    var n = u.r > 16 ? 14 : 8;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, s = rnd(20, 95);
      addParticle({ x: u.x + rnd(-4, 4), y: u.y - u.r * rnd(0.4, 1.6), vx: Math.cos(a) * s, vy: Math.sin(a) * s - 45,
        life: rnd(0.35, 0.7), max: 0.7, size: rnd(2.2, 4.6), color: Math.random() < 0.3 ? '#f7f1e3' : col, grav: 120, drag: 2.0 });
    }
    for (var j = 0; j < 3; j++) {
      addParticle({ x: u.x + rnd(-6, 6), y: u.y - u.r * rnd(0.2, 1.2), vx: rnd(-25, 25), vy: rnd(-40, -10),
        life: 0.55, max: 0.55, size: rnd(5, 9), color: 'rgba(255,250,235,.75)', grav: -20, drag: 1.5 });
    }
    if (decals.length >= MAX_DECALS) decals.shift();
    decals.push({ x: u.x + rnd(-3, 3), y: u.y + rnd(-2, 2), r: u.r * rnd(1.0, 1.4), color: SPR.shade(col, 0.6), a: 0.3, s: Math.random() * TAU });
  }
  function spawnDust(x, y, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, s = rnd(15, 80);
      addParticle({ x: x + rnd(-5, 5), y: y + rnd(-3, 3), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5 - 15,
        life: rnd(0.3, 0.65), max: 0.65, size: rnd(3, 7), color: 'rgba(120,104,84,.5)', grav: -10, drag: 2.6 });
    }
  }
  function spawnBoom(x, y, rad) {
    addParticle({ x: x, y: y, vx: 0, vy: 0, life: 0.32, max: 0.32, size: rad * 0.35, grow: rad * 2.6, color: 'rgba(255,205,90,.9)', ring: true, drag: 0 });
    addParticle({ x: x, y: y, vx: 0, vy: 0, life: 0.45, max: 0.45, size: rad * 0.5, grow: rad * 1.6, color: 'rgba(110,95,80,.45)', ring: true, drag: 0 });
    for (var i = 0; i < 18; i++) {
      var a = Math.random() * TAU, s = rnd(40, 230);
      addParticle({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7 - 60,
        life: rnd(0.25, 0.6), max: 0.6, size: rnd(2.5, 6), color: ['#ffb02e', '#ff7a2e', '#ffe27a', '#6b5a48', '#3b332c'][(Math.random() * 5) | 0],
        grav: 260, drag: 1.6 });
    }
    for (var j = 0; j < 5; j++) {
      addParticle({ x: x + rnd(-10, 10), y: y + rnd(-8, 8), vx: rnd(-30, 30), vy: rnd(-70, -25),
        life: rnd(0.5, 0.9), max: 0.9, size: rnd(7, 13), color: 'rgba(90,80,70,.45)', grav: -30, drag: 1.8 });
    }
    if (decals.length >= MAX_DECALS) decals.shift();
    decals.push({ x: x, y: y, r: rad * 0.55, color: '#3b332c', a: 0.22 });
  }
  function spawnSlash(x, y, u) {
    var col = u.tint || '#fff6e0';
    addParticle({ x: x, y: y, vx: 0, vy: 0, life: 0.16, max: 0.16, size: 3, grow: u.r * 1.6, color: col, ring: true, drag: 0 });
  }
  function spawnFlame(x, y, ang, spread, dist, hot) {
    var a = ang + rnd(-spread, spread), d = rnd(6, dist);
    var px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.8;
    addParticle({ x: px, y: py, vx: Math.cos(a) * rnd(20, 70), vy: Math.sin(a) * rnd(20, 70) - 25,
      life: rnd(0.18, 0.36), max: 0.36, size: rnd(4, 8) * (d / dist + 0.45),
      color: hot > 0.5 ? ['#ff7a2e', '#ffb02e', '#ffe27a'][(Math.random() * 3) | 0] : ['#ff9b30', '#ffd044', '#f2542d'][(Math.random() * 3) | 0],
      grav: -90, drag: 2.2 });
  }
  function spawnMuzzle(x, y, nx, ny) {
    for (var i = 0; i < 4; i++) {
      addParticle({ x: x, y: y, vx: nx * rnd(20, 70) + rnd(-15, 15), vy: ny * rnd(20, 70) + rnd(-15, 15),
        life: rnd(0.12, 0.26), max: 0.26, size: rnd(2, 4.5), color: '#fff6de', grav: -30, drag: 3 });
    }
  }
  function spawnFlameTiny(x, y) {
    addParticle({ x: x, y: y, vx: rnd(-15, 15), vy: rnd(-55, -25), life: rnd(0.2, 0.35), max: 0.35, size: rnd(2, 4), color: '#ffb02e', grav: -50, drag: 1.5 });
  }

  /* ------------------------------------------------------------------ */
  /* combat                                                              */
  /* ------------------------------------------------------------------ */
  function killUnit(u, src) {
    if (u.dead) return;
    u.dead = true;
    spawnPoof(u);
    SFX.play('poof');
  }

  function damage(target, amount, src, opts) {
    if (target.dead) return false;
    opts = opts || {};
    if (target.def.dodge && Math.random() < target.def.dodge) {
      addParticle({ x: target.x, y: target.y - target.r * 1.8, vx: 12, vy: -34, life: 0.5, max: 0.5, size: 3, color: 'rgba(43,37,32,.55)', text: 'miss', drag: 1 });
      return false;
    }
    if (target.def.armor) amount *= (1 - target.def.armor);
    target.hp -= amount;
    target.hit = 1;
    if (opts.kx) { target.kx += opts.kx; target.ky += opts.ky; }
    spawnHit(target, amount);
    if (!opts.quiet) SFX.play('hit');
    if (target.hp <= 0) killUnit(target, src);
    return true;
  }

  function explode(x, y, radius, dmg, faction, src, small) {
    addShake(small ? 3 : 8);
    spawnBoom(x, y, radius);
    SFX.play(small ? 'magic' : 'boom');
    for (var i = 0; i < units.length; i++) {
      var o = units[i];
      if (o.dead || o.faction === faction) continue;
      var dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
      if (d < radius + o.r * 0.6) {
        var f = clamp(1.15 - d / (radius + o.r), 0.45, 1);
        var inv = 1 / (d || 1);
        var k = (small ? 90 : 240) * f;
        damage(o, dmg * f, src, { kx: dx * inv * k, ky: dy * inv * k, quiet: true });
      }
    }
  }

  function fireLinear(u, t, speed, dmg, type, targetOffset) {
    var lead = type === 'arrow' ? 0.5 : 0.15;
    var tx = t.x + t.vx * (Math.hypot(t.x - u.x, t.y - u.y) / speed) * lead;
    var ty = t.y - t.r * 0.6 + t.vy * (Math.hypot(t.x - u.x, t.y - u.y) / speed) * lead;
    var sx = u.x + Math.cos(Math.atan2(ty - u.y, tx - u.x)) * u.r * 1.0;
    var sy = u.y - u.r * 0.85;
    var dx = tx - sx, dy = ty - sy, len = Math.hypot(dx, dy) || 1;
    projectiles.push({
      type: type, x: sx, y: sy, px: sx, py: sy, vx: dx / len * speed, vy: dy / len * speed,
      speed: speed, dmg: dmg, faction: u.faction, src: u, life: 2.2, r: type === 'bullet' ? 3 : 5, dead: false,
      color: type === 'arrow' ? '#c9a36a' : (type === 'bullet' ? '#fff2b0' : '#d9c7a0'), ang: Math.atan2(dy, dx)
    });
  }

  function fireBomb(u, t) {
    var def = u.def;
    var d = Math.hypot(t.x - u.x, t.y - u.y);
    var dur = clamp(d / def.projSpeed, 0.45, 1.25);
    var tx = clamp(t.x + t.vx * dur, 10, W - 10);
    var ty = clamp(t.y + t.vy * dur, 10, H - 10);
    projectiles.push({
      type: 'bomb', x: u.x, y: u.y - u.r, sx: u.x, sy: u.y - u.r, tx: tx, ty: ty, t: 0, dur: dur,
      dmg: def.dmg, splash: def.splash, faction: u.faction, src: u, dead: false, arc: Math.min(110, 40 + d * 0.28)
    });
  }

  function fireOrb(u, t) {
    var sx = u.x + (t.x >= u.x ? 1 : -1) * u.r * 0.6, sy = u.y - u.r * 1.35;
    var dx = t.x - sx, dy = (t.y - t.r * 0.5) - sy, len = Math.hypot(dx, dy) || 1;
    projectiles.push({
      type: 'orb', x: sx, y: sy, px: sx, py: sy, vx: dx / len * u.def.projSpeed, vy: dy / len * u.def.projSpeed,
      speed: u.def.projSpeed, dmg: u.def.dmg, splash: u.def.splash, faction: u.faction, src: u, target: t,
      life: 2.4, r: 6, dead: false
    });
  }

  function throwPilum(u, t) {
    var sx = u.x + u.facing * u.r * 0.7, sy = u.y - u.r * 1.0;
    var dur = Math.hypot(t.x - sx, t.y - sy) / 320;
    var tx = t.x + t.vx * dur * 0.8, ty = t.y - t.r * 0.6 + t.vy * dur * 0.8;
    var dx = tx - sx, dy = ty - sy, len = Math.hypot(dx, dy) || 1;
    projectiles.push({
      type: 'pilum', x: sx, y: sy, px: sx, py: sy, vx: dx / len * 320, vy: dy / len * 320,
      speed: 320, dmg: u.def.pilumDmg, faction: u.faction, src: u, life: 1.6, r: 5, dead: false,
      color: '#d9b98a', ang: Math.atan2(dy, dx)
    });
    u.atk = 1;
    SFX.play('pilum');
  }

  function coneAttack(u, t, range, halfAngle, dmg, kind) {
    var dx = t.x - u.x, dy = t.y - u.y;
    var ang = Math.atan2(dy, dx);
    var ux = u.x, uy = u.y - u.r * (u.flying ? 1.5 : 1.1);
    for (var i = 0; i < units.length; i++) {
      var o = units[i];
      if (o.dead || o.faction === u.faction) continue;
      var ox = o.x - u.x, oy = o.y - u.y, od = Math.hypot(ox, oy);
      if (od > range + o.r * 0.7) continue;
      var da = Math.atan2(oy, ox) - ang;
      while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
      if (Math.abs(da) < halfAngle + 0.12) {
        damage(o, dmg, u, { quiet: true, kx: Math.cos(ang) * 18, ky: Math.sin(ang) * 18 });
      }
    }
    var count = kind === 'breath' ? 3 : 2;
    for (var j = 0; j < count; j++) {
      spawnFlame(ux, uy, ang, halfAngle * (kind === 'breath' ? 0.85 : 0.7), range * (kind === 'breath' ? 1.05 : 0.95), kind === 'breath' ? 1 : 0.4);
    }
  }

  function doAttack(u, t) {
    var def = u.def;
    var dx = t.x - u.x, dy = t.y - u.y, len = Math.hypot(dx, dy) || 1, nx = dx / len, ny = dy / len;
    u.atk = 1;
    switch (def.attack) {
      case 'slash': case 'stab': case 'claw': case 'bite': {
        var dmg = def.dmg, kx = nx * 75, ky = ny * 75, knockK = 1;
        if (def.charge && u.chargeDist > 90) {
          dmg *= def.charge; kx = nx * 260; ky = ny * 260; knockK = 2.4;
          spawnDust(t.x, t.y, 9); addShake(4);
        }
        if (def.knock) { kx = nx * def.knock; ky = ny * def.knock; spawnDust(t.x, t.y, 4); }
        spawnSlash(t.x - nx * t.r * 0.4, t.y - ny * t.r * 0.9, u);
        if (def.splash) {
          // cleave: full damage to the target, partial to neighbours
          for (var si = 0; si < units.length; si++) {
            var so = units[si];
            if (so.dead || so.faction === u.faction) continue;
            var sd = Math.hypot(so.x - t.x, so.y - t.y);
            if (so === t || sd < def.splash + so.r * 0.5) {
              var f = so === t ? 1 : 0.6;
              damage(so, dmg * f, u, { kx: kx * knockK * f, ky: ky * knockK * f, quiet: true });
            }
          }
        } else {
          damage(t, dmg, u, { kx: kx * knockK, ky: ky * knockK, quiet: def.attack === 'claw' && u.id === 'bear' });
        }
        SFX.play(def.attack === 'bite' ? 'bite' : 'slash');
        u.chargeDist = 0;
        break;
      }
      case 'sweep': {
        var cx = t.x, cy = t.y;
        SFX.play('sweep'); addShake(7); spawnDust(cx, cy, 14);
        addParticle({ x: cx, y: cy, vx: 0, vy: 0, life: 0.28, max: 0.28, size: 6, grow: def.splash * 2.2, color: 'rgba(120,104,84,.55)', ring: true, drag: 0 });
        for (var i = 0; i < units.length; i++) {
          var o = units[i];
          if (o.dead || o.faction === u.faction) continue;
          var ox = o.x - cx, oy = o.y - cy, od = Math.hypot(ox, oy);
          if (od < def.splash + o.r * 0.6) {
            var inv = 1 / (od || 1), k = def.knock * clamp(1.2 - od / (def.splash + o.r), 0.4, 1);
            damage(o, def.dmg, u, { kx: ox * inv * k, ky: oy * inv * k, quiet: true });
          }
        }
        break;
      }
      case 'arrow':
        fireLinear(u, t, def.projSpeed, def.dmg, 'arrow');
        SFX.play('arrow');
        break;
      case 'sniper':
        fireLinear(u, t, def.projSpeed, def.dmg, 'bullet');
        spawnMuzzle(u.x + u.facing * u.r * 1.5, u.y - u.r * 1.1, nx, ny);
        SFX.play('sniper'); addShake(1.4);
        break;
      case 'bomb':
        fireBomb(u, t);
        SFX.play('pilum');
        break;
      case 'orb':
        fireOrb(u, t);
        SFX.play('magic');
        break;
      case 'flame':
        coneAttack(u, t, def.range, 0.55, def.dmg, 'flame');
        SFX.play('flame');
        break;
      case 'breath':
        coneAttack(u, t, def.range, 0.5, def.dmg, 'breath');
        SFX.play('flame');
        break;
      default:
        damage(t, def.dmg, u, {});
    }
  }

  /* ------------------------------------------------------------------ */
  /* simulation                                                          */
  /* ------------------------------------------------------------------ */
  function separation() {
    var n = units.length, i, j;
    for (i = 0; i < n; i++) {
      var a = units[i];
      if (a.dead) continue;
      for (j = i + 1; j < n; j++) {
        var b = units[j];
        if (b.dead || (a.flying !== b.flying)) continue;
        var dx = b.x - a.x, dy = b.y - a.y;
        var min = (a.r + b.r) * 0.92;
        var d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.0001) {
          var d = Math.sqrt(d2), ov = (min - d) * 0.5 / d;
          var wa = b.r / (a.r + b.r), wb = a.r / (a.r + b.r);
          a.x -= dx * ov * wa * 2 * 0.5; a.y -= dy * ov * wa * 2 * 0.5;
          b.x += dx * ov * wb * 2 * 0.5; b.y += dy * ov * wb * 2 * 0.5;
        }
      }
    }
  }

  function collideTerrain(u) {
    if (u.flying || u.def.phasing) return;
    for (var i = 0; i < terrain.length; i++) {
      var t = terrain[i];
      if (!t.def.blocksMove) continue;
      var solid = t.def.type === 'water' ? t.r * 0.82 : (t.def.type === 'rock' ? t.r * 0.8 : t.r * 0.42);
      var dx = u.x - t.x, dy = u.y - t.y, min = u.r * 0.78 + solid;
      var d2 = dx * dx + dy * dy;
      if (d2 < min * min && d2 > 0.0001) {
        var d = Math.sqrt(d2), push = (min - d);
        u.x += dx / d * push; u.y += dy / d * push;
      }
    }
    // keep inside field
    u.x = clamp(u.x, u.r * 0.7, W - u.r * 0.7);
    u.y = clamp(u.y, u.r * 0.8, H - u.r * 0.6);
  }

  function updateUnit(u, dt) {
    var def = u.def;
    u.age += dt;
    u.atk = Math.max(0, u.atk - dt * (def.attack === 'flame' || def.attack === 'breath' ? 3.5 : 3.2));
    u.hit = Math.max(0, u.hit - dt * 6);
    u.cd -= dt; u.retarget -= dt;
    if (!u.target || u.target.dead || u.retarget <= 0) findTarget(u);

    var t = u.target;
    var moveX = 0, moveY = 0, moving = false, speed = def.speed;
    u.vx = 0; u.vy = 0;

    if (t) {
      var dx = t.x - u.x, dy = t.y - u.y, d = Math.hypot(dx, dy) || 0.001;
      var nx = dx / d, ny = dy / d;
      u.facing = dx >= 0 ? 1 : -1;
      var range = rangeFor(u, t);
      var keep = def.keep || 0;
      var minKeep = keep + t.r * 0.5;

      if (d > range * 0.97) {
        moveX = nx * speed; moveY = ny * speed; moving = true;
        if (def.charge) u.chargeDist = Math.min(220, u.chargeDist + speed * dt);
      } else if (keep && d < minKeep) {
        // back away from danger (still shoots), slower than a full advance
        var away = 0.55 * speed;
        moveX = -nx * away; moveY = -ny * away; moving = true;
        // slight sideways drift so ranged units don't line up perfectly
        moveX += -ny * (u.seed > 50 ? 1 : -1) * 0.12 * speed;
        moveY += nx * (u.seed > 50 ? 1 : -1) * 0.12 * speed;
        if (def.charge) u.chargeDist = 0;
      }

      // Roman's opening pilum
      if (def.pilumDmg && u.hasPilum && u.cd <= 0.25 && d < 168 && d > range * 1.08) {
        throwPilum(u, t); u.hasPilum = false; u.cd = 0.55;
      }

      // attack
      if (d <= range && u.cd <= 0) {
        doAttack(u, t);
        u.cd = def.cd * (0.9 + Math.random() * 0.2);
      }
      // otherwise walk towards range naturally
    } else {
      // idle sway
      u.cd = Math.max(u.cd, 0.2);
      u.chargeDist = Math.max(0, u.chargeDist - 40 * dt);
    }

    // avoid lava for ground units
    if (!u.flying && !u.def.phasing) {
      for (var i = 0; i < terrain.length; i++) {
        var lb = terrain[i];
        if (lb.def.type !== 'lava') continue;
        var lx = u.x - lb.x, ly = u.y - lb.y, ld = Math.hypot(lx, ly), lim = lb.r * 0.95 + u.r + 22;
        if (ld < lim && ld > 0.01) {
          var push = (lim - ld) / 22;
          moveX += lx / ld * speed * 2.2 * push;
          moveY += ly / ld * speed * 2.2 * push;
          if (ld < lb.r * 0.92 + u.r * 0.4) {
            u.hp -= lb.def.burn * dt;
            if (Math.random() < dt * 6) spawnFlameTiny(u.x + rnd(-u.r, u.r) * 0.5, u.y - u.r * 0.4);
            if (u.hp <= 0) { killUnit(u, null); return; }
          }
        }
      }
    }

    var ml = Math.hypot(moveX, moveY);
    if (ml > speed) { moveX = moveX / ml * speed; moveY = moveY / ml * speed; }
    u.vx = moveX; u.vy = moveY;
    moving = ml > 1;
    if (moving) u.phase += dt * (def.speed > 50 ? 13 : 9);
    else u.phase += dt * 1.6;

    u.x += (moveX + u.kx) * dt;
    u.y += (moveY + u.ky) * dt;
    var decay = Math.exp(-7.5 * dt);
    u.kx *= decay; u.ky *= decay;
    if (u.flying) {
      u.x = clamp(u.x, u.r, W - u.r);
      u.y = clamp(u.y, u.r * 1.5, H - u.r * 0.5);
    } else {
      collideTerrain(u);
    }
  }

  function updateProjectiles(dt) {
    for (var i = projectiles.length - 1; i >= 0; i--) {
      var p = projectiles[i];
      if (p.dead) { projectiles.splice(i, 1); continue; }

      if (p.type === 'bomb') {
        p.t += dt;
        var f = Math.min(1, p.t / p.dur);
        p.px = p.x; p.py = p.y;
        p.x = p.sx + (p.tx - p.sx) * f;
        p.y = p.sy + (p.ty - p.sy) * f;
        p.z = Math.sin(Math.PI * f) * p.arc;
        if (f >= 1) {
          p.dead = true;
          explode(p.tx, p.ty, p.splash, p.dmg, p.faction, p.src, false);
          projectiles.splice(i, 1);
        }
        continue;
      }

      p.life -= dt;
      p.px = p.x; p.py = p.y;

      if (p.type === 'orb') {
        var tg = p.target;
        if (tg && !tg.dead) {
          var tdx = tg.x - p.x, tdy = (tg.y - tg.r * 0.6) - p.y, tl = Math.hypot(tdx, tdy) || 1;
          var turn = Math.min(1, dt * 5);
          p.vx += (tdx / tl * p.speed - p.vx) * turn;
          p.vy += (tdy / tl * p.speed - p.vy) * turn;
          var sp = Math.hypot(p.vx, p.vy) || 1;
          p.vx = p.vx / sp * p.speed; p.vy = p.vy / sp * p.speed;
        }
        p.x += p.vx * dt; p.y += p.vy * dt;
        // sparkle trail
        if (Math.random() < dt * 40) {
          addParticle({ x: p.x + rnd(-3, 3), y: p.y + rnd(-3, 3), vx: rnd(-15, 15), vy: rnd(-15, 15), life: 0.25, max: 0.25, size: rnd(2, 4), color: ['#c9a6ff', '#ffd044', '#8e6be0'][(Math.random() * 3) | 0], grav: -20, drag: 1 });
        }
        var hitOrb = false;
        for (var k = 0; k < units.length; k++) {
          var ou = units[k];
          if (ou.dead || ou.faction === p.faction) continue;
          if (Math.hypot(ou.x - p.x, (ou.y - ou.r * 0.6) - p.y) < ou.r + p.r) { hitOrb = true; break; }
        }
        if (hitOrb || p.life <= 0 || p.x < 0 || p.x > W || p.y < 0 || p.y > H) {
          p.dead = true;
          explode(p.x, p.y, p.splash, p.dmg, p.faction, p.src, true);
          projectiles.splice(i, 1);
        }
        continue;
      }

      // linear projectiles: arrow / bullet / pilum
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.ang = Math.atan2(p.vy, p.vx);
      var hit = false;

      // stones block shots
      for (var ti = 0; ti < terrain.length; ti++) {
        var tr = terrain[ti];
        if (!tr.def.blocksShot) continue;
        if (Math.hypot(tr.x - p.x, tr.y - 0.5 * tr.r - p.y) < tr.r * 0.72 + p.r) {
          spawnDust(p.x, p.y, 3); hit = true; break;
        }
      }
      if (!hit) {
        for (var j = 0; j < units.length; j++) {
          var u = units[j];
          if (u.dead || u.faction === p.faction) continue;
          if (Math.hypot(u.x - p.x, (u.y - u.r * 0.9) - p.y) < u.r + p.r) {
            if (p.type === 'bullet') {
              damage(u, p.dmg, p.src, { kx: p.vx * 0.12, ky: p.vy * 0.12 });
            } else {
              damage(u, p.dmg, p.src, { kx: p.vx * 0.10, ky: p.vy * 0.10 });
            }
            hit = true; break;
          }
        }
      }
      if (hit || p.life <= 0 || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) {
        p.dead = true; projectiles.splice(i, 1);
      }
    }
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      if (p.ring) continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (p.grav || 0) * dt;
      var dr = Math.exp(-(p.drag || 0) * dt);
      p.vx *= dr; p.vy *= dr;
    }
    for (var j = decals.length - 1; j >= 0; j--) {
      decals[j].a -= dt * 0.008;
      if (decals[j].a <= 0) decals.splice(j, 1);
    }
  }

  function update(dt) {
    time += dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 26);
    var i;
    for (i = 0; i < units.length; i++) {
      var u = units[i];
      if (!u.dead) updateUnit(u, dt);
    }
    separation();
    for (i = 0; i < units.length; i++) { if (!units[i].dead) collideTerrain(units[i]); }
    // prune dead
    for (i = units.length - 1; i >= 0; i--) {
      if (units[i].dead) units.splice(i, 1);
    }
    updateProjectiles(dt);
    updateParticles(dt);
  }

  /* ------------------------------------------------------------------ */
  /* background                                                          */
  /* ------------------------------------------------------------------ */
  function buildBg() {
    if (!W || !H) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    bg = document.createElement('canvas');
    bg.width = Math.max(1, Math.round(W * dpr)); bg.height = Math.max(1, Math.round(H * dpr));
    var c = bg.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    // paper base
    var g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#f9f3e6'); g.addColorStop(0.55, '#f6efdf'); g.addColorStop(1, '#efe5d0');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // soft radial light
    var rg = c.createRadialGradient(W * 0.3, H * 0.2, 10, W * 0.3, H * 0.2, Math.max(W, H) * 0.8);
    rg.addColorStop(0, 'rgba(255,252,240,.85)'); rg.addColorStop(1, 'rgba(255,252,240,0)');
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
    // dotted grid
    c.fillStyle = 'rgba(90,72,52,.11)';
    var step = 30;
    for (var y = step * 0.5; y < H; y += step) {
      for (var x = step * 0.5; x < W; x += step) {
        c.beginPath(); c.arc(x, y, 1.15, 0, TAU); c.fill();
      }
    }
    // team washes
    if (teamMode) {
      var gr = c.createLinearGradient(0, 0, W / 2, 0);
      gr.addColorStop(0, 'rgba(224,84,75,.13)'); gr.addColorStop(1, 'rgba(224,84,75,.03)');
      c.fillStyle = gr; c.fillRect(0, 0, W / 2, H);
      var gb = c.createLinearGradient(W, 0, W / 2, 0);
      gb.addColorStop(0, 'rgba(74,125,224,.14)'); gb.addColorStop(1, 'rgba(74,125,224,.03)');
      c.fillStyle = gb; c.fillRect(W / 2, 0, W / 2, H);
      // dashed centre line
      c.save();
      c.strokeStyle = 'rgba(43,37,32,.28)'; c.lineWidth = 2.5; c.setLineDash([9, 9]); c.lineCap = 'round';
      c.beginPath(); c.moveTo(W / 2, 62); c.lineTo(W / 2, H - 12); c.stroke();
      c.restore();
      // labels
      c.save();
      c.font = '900 15px "Segoe UI",Roboto,Arial,sans-serif';
      c.textBaseline = 'top';
      c.fillStyle = 'rgba(165,48,42,.6)'; c.textAlign = 'left';
      c.fillText('RED TEAM', 12, 58);
      c.fillStyle = 'rgba(44,79,166,.62)'; c.textAlign = 'right';
      c.fillText('BLUE TEAM', W - 12, 58);
      c.restore();
    }
    // vignette edges
    var vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(60,40,20,0)'); vg.addColorStop(1, 'rgba(60,40,20,.16)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
  }

  /* ------------------------------------------------------------------ */
  /* rendering                                                           */
  /* ------------------------------------------------------------------ */
  var BAR_H = {
    dragon: 3.35, giant: 3.25, mage: 2.85, cavalry: 2.35, bear: 2.3, tree: 2.4, rock: 1.3,
    soldier: 2.3, archer: 2.45, sniper: 2.25, grenadier: 2.45, flamethrower: 2.35, roman: 2.3,
    ninja: 2.35, knight: 2.4, zombie: 2.35, wolf: 1.75, eagle: 2.1, ghost: 2.15
  };

  function drawShadow(ctx, x, y, r) {
    ctx.fillStyle = 'rgba(43,37,32,.16)';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.05, r * 0.95, r * 0.34, 0, 0, TAU); ctx.fill();
  }

  function renderEntity(ctx, e, flyingLift) {
    var def = e.def;
    // team aura
    if (e.team === 0 || e.team === 1) {
      ctx.save();
      ctx.strokeStyle = TEAM_COLORS[e.team]; ctx.globalAlpha = 0.85;
      ctx.lineWidth = Math.max(2, e.r * 0.18);
      ctx.beginPath(); ctx.ellipse(e.x, e.y + 1, e.r * 1.12, e.r * 0.42, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    if (!e.flying && e.id !== 'ghost') drawShadow(ctx, e.x, e.y, e.r);
    ctx.save();
    var lift = 0, bob = 0;
    if (e.flying) {
      lift = (e.id === 'dragon' ? 30 : 22) + Math.sin(time * 3 + e.seed) * 3;
    }
    if (e.id === 'ghost') lift = 4 + Math.sin(time * 2.4 + e.seed) * 2;
    var jx = 0, jy = 0;
    if (e.hit > 0) { jx = (Math.random() - 0.5) * 3.2 * e.hit; }
    ctx.translate(e.x + jx, e.y - lift + jy);
    ctx.scale(e.facing, 1);
    var atk = e.atk;
    // flame sputter while firing
    if ((def.attack === 'flame' || def.attack === 'breath') && atk > 0.5) {
      atk = 0.85 + Math.sin(e.seed + time * 22) * 0.12;
    }
    SPR.draw(ctx, def, e.r, e.phase, clamp(atk, 0, 1), e.tint);
    ctx.restore();

    // health bar when hurt
    if (e.hp < e.maxHp - 0.01) {
      var pct = clamp(e.hp / e.maxHp, 0, 1);
      var bw = Math.max(24, e.r * 2.5), bh = Math.max(4, e.r * 0.32);
      var bx = e.x - bw / 2, by = e.y - lift - ((BAR_H[e.id] || 2.4) * e.r) - bh - 4;
      ctx.fillStyle = 'rgba(43,37,32,.85)';
      rrPath(ctx, bx - 1.5, by - 1.5, bw + 3, bh + 3, bh); ctx.fill();
      ctx.fillStyle = pct > 0.55 ? '#59b85c' : (pct > 0.28 ? '#f0b429' : '#e0544b');
      rrPath(ctx, bx, by, Math.max(1, bw * pct), bh, bh * 0.5); ctx.fill();
    }
  }
  function rrPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }

  function render(ctx) {
    if (!W || !H) return;
    ctx.save();
    // shake
    if (shake > 0.1) {
      ctx.translate((Math.random() - 0.5) * shake * 0.9, (Math.random() - 0.5) * shake * 0.9);
    }
    // background
    if (bg) ctx.drawImage(bg, 0, 0, W, H);
    else { ctx.fillStyle = '#f7f1e3'; ctx.fillRect(0, 0, W, H); }

    // decals (ink splats left behind by fallen fighters)
    for (var di = 0; di < decals.length; di++) {
      var d = decals[di];
      ctx.globalAlpha = Math.max(0, d.a);
      ctx.fillStyle = d.color;
      if (d.s != null) {
        var sa = d.s, cr = d.r * 0.42;
        ctx.beginPath(); ctx.ellipse(d.x, d.y + 2, d.r * 1.05, d.r * 0.42, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(d.x + Math.cos(sa) * d.r * 0.95, d.y + 2 + Math.sin(sa) * d.r * 0.35, cr, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(d.x + Math.cos(sa + 2.2) * d.r * 0.8, d.y + 2 + Math.sin(sa + 2.2) * d.r * 0.38, cr * 0.7, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(d.x + Math.cos(sa - 0.9) * d.r * 1.35, d.y + 2 + Math.sin(sa - 0.9) * d.r * 0.2, cr * 0.3, 0, TAU); ctx.fill();
      } else {
        ctx.beginPath(); ctx.ellipse(d.x, d.y + 2, d.r * 1.15, d.r * 0.48, 0, 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // entities sorted by ground y
    var list = [];
    for (var ti = 0; ti < terrain.length; ti++) list.push(terrain[ti]);
    for (var ui = 0; ui < units.length; ui++) if (!units[ui].dead) list.push(units[ui]);
    list.sort(function (a, b) { return a.y - b.y; });

    // flat terrain (water/lava) first
    for (var fi = 0; fi < list.length; fi++) {
      var fe = list[fi];
      if (fe.def.kind === 'terrain' && (fe.def.type === 'water' || fe.def.type === 'lava')) {
        ctx.save(); ctx.translate(fe.x, fe.y);
        SPR.draw(ctx, fe.def, fe.r, time * 1.6 + fe.seed, 0, null);
        ctx.restore();
      }
    }
    // shadows of flying units first (so they sit under ground clutter)
    for (var fi2 = 0; fi2 < list.length; fi2++) {
      var fu = list[fi2];
      if (fu.def.kind === 'unit' && (fu.flying || fu.id === 'ghost')) {
        drawShadow(ctx, fu.x, fu.y, fu.r * (fu.id === 'dragon' ? 0.85 : 0.8));
      }
    }
    for (var li = 0; li < list.length; li++) {
      var e = list[li];
      if (e.def.kind === 'terrain') {
        if (e.def.type === 'water' || e.def.type === 'lava') continue;
        var hs = e.id === 'rock' ? 0.95 : 0.55;
        drawShadow(ctx, e.x, e.y + 1, e.r * hs);
        ctx.save(); ctx.translate(e.x, e.y);
        SPR.draw(ctx, e.def, e.r, 0, 0, null);
        ctx.restore();
      } else {
        renderEntity(ctx, e, 0);
      }
    }

    // projectiles
    for (var pi = 0; pi < projectiles.length; pi++) {
      var p = projectiles[pi];
      if (p.type === 'bomb') {
        // shadow on ground
        ctx.fillStyle = 'rgba(43,37,32,.2)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 7, 3, 0, 0, TAU); ctx.fill();
        var by = p.y - p.z - 4;
        ctx.save(); ctx.translate(p.x, by);
        ctx.rotate((p.t / p.dur) * 9);
        ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, TAU);
        ctx.fillStyle = '#33363c'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#2b2520'; ctx.stroke();
        ctx.beginPath(); ctx.arc(-2.2, -2.2, 2, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
        ctx.restore();
        // fuse spark
        ctx.fillStyle = '#ffb02e';
        ctx.beginPath(); ctx.arc(p.x + 5, by - 7, 2.6, 0, TAU); ctx.fill();
        // landing marker
        ctx.strokeStyle = 'rgba(43,37,32,.22)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.ellipse(p.tx, p.ty, p.splash * 0.9, p.splash * 0.42, 0, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
      } else if (p.type === 'orb') {
        var gr = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 14);
        gr.addColorStop(0, 'rgba(255,240,180,.95)'); gr.addColorStop(0.45, 'rgba(180,140,255,.65)'); gr.addColorStop(1, 'rgba(150,110,255,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(p.x, p.y, 4.2, 0, TAU); ctx.fill();
      } else if (p.type === 'arrow') {
        ctx.strokeStyle = '#8a5a2c'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x - Math.cos(p.ang) * 13, p.y - Math.sin(p.ang) * 13); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.fillStyle = '#e3e8ee';
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(p.ang) * 5, p.y + Math.sin(p.ang) * 5);
        ctx.lineTo(p.x - Math.cos(p.ang + 0.5) * 4, p.y - Math.sin(p.ang + 0.5) * 4);
        ctx.lineTo(p.x - Math.cos(p.ang - 0.5) * 4, p.y - Math.sin(p.ang - 0.5) * 4);
        ctx.closePath(); ctx.fill();
        // fletching
        ctx.strokeStyle = '#f4efe2'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(p.x - Math.cos(p.ang) * 13, p.y - Math.sin(p.ang) * 13);
        ctx.lineTo(p.x - Math.cos(p.ang) * 8, p.y - Math.sin(p.ang) * 8); ctx.stroke();
      } else if (p.type === 'bullet') {
        ctx.strokeStyle = 'rgba(255,238,170,.55)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.fillStyle = '#fff6c0'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, TAU); ctx.fill();
      } else if (p.type === 'pilum') {
        ctx.strokeStyle = '#8a5a2c'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x - Math.cos(p.ang) * 20, p.y - Math.sin(p.ang) * 20); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.fillStyle = '#e3e8ee';
        ctx.beginPath(); ctx.moveTo(p.x + Math.cos(p.ang) * 7, p.y + Math.sin(p.ang) * 7);
        ctx.lineTo(p.x - Math.cos(p.ang + 0.45) * 4, p.y - Math.sin(p.ang + 0.45) * 4);
        ctx.lineTo(p.x - Math.cos(p.ang - 0.45) * 4, p.y - Math.sin(p.ang - 0.45) * 4); ctx.closePath(); ctx.fill();
      }
    }

    // particles
    for (var qi = 0; qi < particles.length; qi++) {
      var pt = particles[qi];
      var lifeK = clamp(pt.life / pt.max, 0, 1);
      if (pt.text) {
        ctx.globalAlpha = Math.min(1, lifeK * 1.6);
        ctx.fillStyle = pt.color;
        ctx.font = '800 11px "Segoe UI",Roboto,Arial,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('miss', pt.x, pt.y);
        ctx.globalAlpha = 1;
        continue;
      }
      if (pt.ring) {
        var rr = pt.size + (pt.grow || 0) * (1 - lifeK);
        ctx.globalAlpha = lifeK * 0.85;
        ctx.strokeStyle = pt.color; ctx.lineWidth = Math.max(1.5, 5 * lifeK);
        ctx.beginPath(); ctx.arc(pt.x, pt.y, rr, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1;
        continue;
      }
      ctx.globalAlpha = Math.min(1, lifeK * 1.5);
      ctx.fillStyle = pt.color;
      var sz = pt.size * (0.6 + lifeK * 0.6);
      if (pt.color.charAt(0) === 'r' || (pt.color.length > 14 && pt.color.indexOf('rgba') === 0)) {
        ctx.beginPath(); ctx.arc(pt.x, pt.y, sz, 0, TAU); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(pt.x, pt.y, sz, 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* demo scene                                                          */
  /* ------------------------------------------------------------------ */
  function loadDemo() {
    clearAll();
    if (!teamMode) { teamMode = true; }
    buildBg();
    var left = W * 0.5, top = H * 0.24, span = H * 0.56;
    function put(id, fx, fy) {
      var o = addUnit(id, fx * W, fy * H);
      return o;
    }
    // red (left)
    put('archer', 0.085, 0.30);
    put('archer', 0.085, 0.70);
    put('mage', 0.075, 0.50);
    put('soldier', 0.16, 0.40);
    put('soldier', 0.16, 0.60);
    put('knight', 0.19, 0.50);
    put('knight', 0.22, 0.28);
    put('cavalry', 0.23, 0.74);
    // blue (right)
    put('zombie', 0.80, 0.30);
    put('zombie', 0.80, 0.46);
    put('zombie', 0.80, 0.62);
    put('zombie', 0.80, 0.78);
    put('wolf', 0.86, 0.38);
    put('wolf', 0.86, 0.70);
    put('bear', 0.93, 0.52);
    put('dragon', 0.90, 0.20);
    // terrain
    addTerrain('tree', 0.48 * W, 0.17 * H);
    addTerrain('tree', 0.52 * W, 0.86 * H);
    addTerrain('rock', 0.53 * W, 0.36 * H);
    addTerrain('rock', 0.43 * W, 0.64 * H);
    addTerrain('water', 0.33 * W, 0.88 * H);
  }

  window.BD_ENGINE = {
    resetWorld: resetWorld,
    resize: resize,
    clearAll: clearAll,
    loadDemo: loadDemo,
    addUnit: addUnit,
    addTerrain: addTerrain,
    eraseAt: eraseAt,
    setTeamMode: setTeamMode,
    isTeamMode: function () { return teamMode; },
    counts: counts,
    battleStatus: battleStatus,
    update: update,
    render: render,
    addShake: addShake,
    sparkAt: function (x, y, color) {
      addParticle({ x: x, y: y, vx: 0, vy: 0, life: 0.28, max: 0.28, size: 4, grow: 26, color: color || 'rgba(43,37,32,.5)', ring: true, drag: 0 });
    },
    getTeamColor: function (team) { return TEAM_COLORS[team]; },
    /* test hooks */
    _debug: function () { return { units: units, terrain: terrain, projectiles: projectiles, particles: particles, W: W, H: H }; }
  };
})();
