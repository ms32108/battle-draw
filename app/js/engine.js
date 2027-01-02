/* Battle Draw v2 – simulation engine + canvas renderer (original implementation) */
(function () {
  'use strict';

  var D = window.BD_DATA, SPR = window.BD_SPRITES, SFX = window.BD_AUDIO;
  var UNITS = D.UNITS, TAU = Math.PI * 2;
  var MAX_UNITS = 440, MAX_PARTICLES = 520, MAX_CORPSES = 40;
  var TEAM_COLORS = D.TEAM_COLORS;
  var STEP = 1 / 60;
  var ZOMBIE_IDS = ['soldier', 'flamethrower', 'sniper', 'roman', 'grenadier', 'archer', 'cavalry', 'ninja',
    'boar', 'rat', 'ant', 'ape', 'alligator', 'piranha', 'snake', 'cheetah', 'slime', 'mage', 'giant', 'necromancer', 'yeti'];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function len(x, y) { return Math.sqrt(x * x + y * y); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function angDiff(a, b) { var d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }

  /* ------------------------------ terrain fields ------------------------------ */
  function Field(cell) { this.c = cell || 48; this.buckets = new Map(); this.list = []; }
  Field.prototype.key = function (x, y) { return ((x / this.c) | 0) + ',' + ((y / this.c) | 0); };
  Field.prototype.add = function (o) {
    this.list.push(o);
    var k = this.key(o.x, o.y), b = this.buckets.get(k);
    if (!b) { b = []; this.buckets.set(k, b); }
    b.push(o);
  };
  Field.prototype.remove = function (o) {
    var b = this.buckets.get(this.key(o.x, o.y));
    if (b) { var i = b.indexOf(o); if (i >= 0) b.splice(i, 1); }
    var j = this.list.indexOf(o); if (j >= 0) this.list.splice(j, 1);
  };
  Field.prototype.clear = function () { this.buckets.clear(); this.list.length = 0; };
  Field.prototype.reindex = function () {
    this.buckets.clear();
    for (var i = 0; i < this.list.length; i++) {
      var o = this.list[i], k = this.key(o.x, o.y), b = this.buckets.get(k);
      if (!b) { b = []; this.buckets.set(k, b); }
      b.push(o);
    }
  };
  /* depth (r - distance) of the deepest stamp covering the point, 0 if dry */
  Field.prototype.depth = function (x, y) {
    var b = this.buckets.get(this.key(x, y)); if (!b) return 0;
    var m = 0;
    for (var i = 0; i < b.length; i++) {
      var o = b[i], dx = x - o.x, dy = y - o.y, d = o.r - Math.sqrt(dx * dx + dy * dy);
      if (d > m) m = d;
    }
    return m;
  };
  Field.prototype.near = function (x, y, rad, fn) {
    var c = this.c, x0 = ((x - rad) / c) | 0, x1 = ((x + rad) / c) | 0, y0 = ((y - rad) / c) | 0, y1 = ((y + rad) / c) | 0;
    for (var gy = y0; gy <= y1; gy++) for (var gx = x0; gx <= x1; gx++) {
      var b = this.buckets.get(gx + ',' + gy); if (!b) continue;
      for (var i = 0; i < b.length; i++) if (fn(b[i]) === true) return true;
    }
    return false;
  };

  /* ------------------------------ world state ------------------------------ */
  var W = 0, H = 0, dpr = 1, canvas = null, ctx = null, fieldCanvas = null, fieldCtx = null, fieldDirty = true;
  var units = [], projectiles = [], particles = [], decals = [], corpses = [];
  var walls = new Field(48), water = new Field(64), ice = new Field(64), lava = new Field(64);
  var mines = [], peels = [];
  var grid = { c: 56, m: new Map() };
  var pausedFlag = false, teams = false, holding = false, result = null, muted = false;
  var time = 0, simTime = 0, battleOn = true, lastT = 0, frameMs = 16, acc = 0, running = false;
  var samples = [], sampleT = 0, kills = [], deployed = [{}, {}], lateCount = [0, 0];
  var lastSummary = null, uidSeq = 1, shake = 0;
  var currentTool = 'soldier', erasing = false;
  var stroke = null;

  /* count kinds */
  var COUNT_DEFS = [];
  D.ORDER.forEach(function (id) {
    var q = UNITS[id];
    if (q.kind === 'unit' && !q.hideCount) COUNT_DEFS.push({ key: id, name: q.name, icon: id });
  });
  ZOMBIE_IDS.forEach(function (id) {
    COUNT_DEFS.push({ key: 'zombie:' + id, name: 'Zombie ' + UNITS[id].name, icon: 'z_' + id });
  });

  /* ------------------------------ spatial grid ------------------------------ */
  function gkey(x, y) { return ((x / grid.c) | 0) + ',' + ((y / grid.c) | 0); }
  function gridBuild() {
    grid.m.clear();
    for (var i = 0; i < units.length; i++) {
      var u = units[i]; if (!u.alive) continue;
      var k = gkey(u.x, u.y), a = grid.m.get(k);
      if (!a) { a = []; grid.m.set(k, a); }
      a.push(u);
    }
  }
  function gridNear(x, y, rad, fn) {
    var c = grid.c, x0 = ((x - rad) / c) | 0, x1 = ((x + rad) / c) | 0, y0 = ((y - rad) / c) | 0, y1 = ((y + rad) / c) | 0;
    for (var gy = y0; gy <= y1; gy++) for (var gx = x0; gx <= x1; gx++) {
      var a = grid.m.get(gx + ',' + gy); if (!a) continue;
      for (var i = 0; i < a.length; i++) { var r = fn(a[i]); if (r === true) return true; }
    }
    return false;
  }

  /* ------------------------------ helpers ------------------------------ */
  function teamAt(x) { return x < W / 2 ? 0 : 1; }
  function inWater(o) { return water.depth(o.x, o.y) > 3; }
  function inLava(o) { return lava.depth(o.x, o.y) > 2; }
  function onIce(o) { return ice.depth(o.x, o.y) > 2; }
  function hasRanged(d) {
    return d.ai === 'rifle' || d.ai === 'sniper' || d.ai === 'arrow' || d.ai === 'grenade' || d.ai === 'mage' ||
      d.ai === 'necro' || d.ai === 'flame' || d.ai === 'dragon' || d.ai === 'ape' || d.ai === 'ninja' || d.ai === 'roman';
  }
  function isMeleeOnly(d) { return !hasRanged(d); }
  function spawnFaction(type, def, x, team) {
    if (team >= 0) return team;
    if (type.indexOf('zombie:') === 0 || def.undead || def.faction === 'undead') return 'undead';
    if (def.faction) return def.faction;
    if (def.prop) return 'prop';
    return type;
  }

  /* ------------------------------ effects ------------------------------ */
  function addParticle(p) { if (particles.length >= MAX_PARTICLES) particles.shift(); particles.push(p); }
  function spawnHit(u, amount) {
    var n = Math.min(6, 2 + Math.round(amount / 10));
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, s = rnd(30, 110);
      addParticle({ x: u.x + rnd(-3, 3), y: u.y - u.r * 0.4, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: rnd(0.15, 0.32), max: 0.32, size: rnd(1.6, 3), color: Math.random() < 0.45 ? '#fff3d6' : (u.def.color || '#ffd27a'), grav: 200, drag: 2.4 });
    }
  }
  function spawnPoof(u) {
    var col = u.def.color || '#999';
    var n = u.r > 16 ? 14 : 8;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, s = rnd(25, 105);
      addParticle({ x: u.x + rnd(-4, 4), y: u.y - u.r * 0.3, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: rnd(0.3, 0.6), max: 0.6, size: rnd(2.4, 4.8), color: Math.random() < 0.3 ? '#ffffff' : col, grav: 140, drag: 2 });
    }
    for (var j = 0; j < 3; j++) addParticle({ x: u.x + rnd(-6, 6), y: u.y - u.r * 0.3, vx: rnd(-20, 20), vy: rnd(-45, -15), life: rnd(0.4, 0.65), max: 0.65, size: rnd(6, 10), color: 'rgba(250,250,250,.85)', grav: -20, drag: 1.6 });
    if (decals.length > 90) decals.shift();
    decals.push({ x: u.x + rnd(-3, 3), y: u.y + rnd(-2, 2), r: u.r * rnd(0.9, 1.3), color: col, a: 0.16 });
  }
  function spawnDust(x, y, n, col) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, s = rnd(15, 70);
      addParticle({ x: x + rnd(-4, 4), y: y + rnd(-3, 3), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6 - 15, life: rnd(0.25, 0.55), max: 0.55, size: rnd(3, 6), color: col || 'rgba(140,128,112,.45)', grav: -10, drag: 2.6 });
    }
  }
  function spawnBoom(x, y, rad) {
    addParticle({ x: x, y: y, vx: 0, vy: 0, life: 0.3, max: 0.3, size: rad * 0.35, grow: rad * 2.4, color: 'rgba(255,200,80,.9)', ring: true, drag: 0 });
    addParticle({ x: x, y: y, vx: 0, vy: 0, life: 0.5, max: 0.5, size: rad * 0.55, grow: rad * 1.5, color: 'rgba(110,100,92,.4)', ring: true, drag: 0 });
    for (var i = 0; i < 18; i++) {
      var a = Math.random() * TAU, s = rnd(45, 240);
      addParticle({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7 - 50, life: rnd(0.25, 0.6), max: 0.6, size: rnd(2.5, 6), color: pick(['#ffb02e', '#ff7a2e', '#ffe27a', '#6b5a48', '#3b332c']), grav: 260, drag: 1.6 });
    }
    for (var j = 0; j < 4; j++) addParticle({ x: x + rnd(-10, 10), y: y + rnd(-8, 8), vx: rnd(-25, 25), vy: rnd(-70, -25), life: rnd(0.5, 0.9), max: 0.9, size: rnd(8, 14), color: 'rgba(90,84,76,.42)', grav: -30, drag: 1.8 });
    if (decals.length > 90) decals.shift();
    decals.push({ x: x, y: y, r: rad * 0.55, color: '#3b332c', a: 0.2, blast: true });
  }
  function spawnFlame(x, y, ang, spread, dist, blue) {
    var a = ang + rnd(-spread, spread), d = rnd(6, dist);
    addParticle({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * rnd(20, 70), vy: Math.sin(a) * rnd(20, 70) - 30, life: rnd(0.16, 0.34), max: 0.34, size: rnd(4, 8) * (d / dist + 0.45), color: blue ? pick(['#6fc6ff', '#b9e6ff', '#ffffff']) : pick(['#ff7a2e', '#ffb02e', '#ffe27a', '#ff5a22']), grav: -90, drag: 2.2 });
  }
  function spawnMuzzle(x, y, nx, ny) {
    for (var i = 0; i < 4; i++) addParticle({ x: x, y: y, vx: nx * rnd(20, 70) + rnd(-15, 15), vy: ny * rnd(20, 70) + rnd(-15, 15), life: rnd(0.1, 0.22), max: 0.22, size: rnd(2, 4.5), color: '#fff3c8', grav: -30, drag: 3 });
  }
  function spawnRise(x, y) {
    for (var i = 0; i < 9; i++) {
      var a = rnd(0, TAU), s = rnd(15, 60);
      addParticle({ x: x + rnd(-6, 6), y: y - rnd(0, 6), vx: Math.cos(a) * s, vy: -rnd(20, 70), life: rnd(0.4, 0.8), max: 0.8, size: rnd(3, 7), color: pick(['#7fd06a', '#4f8f4a', '#c8f0b8']), grav: -60, drag: 1.8 });
    }
  }
  function spawnGoo(x, y, r) {
    if (decals.length > 90) decals.shift();
    decals.push({ x: x, y: y, r: r * 1.3, color: '#ec68a8', a: 0.25 });
  }

  /* ------------------------------ count / report helpers ------------------------------ */
  function countKey(u) { return u.zombie ? 'zombie:' + u.type : (u.ai === 'anthill' ? null : u.type); }
  function teamCounts(team) {
    var red = 0, blue = 0;
    for (var i = 0; i < units.length; i++) {
      var u = units[i];
      if (!u.alive || u.prop) continue;
      if (u.team === 0) red++; else if (u.team === 1) blue++;
    }
    return [red, blue];
  }
  function recordKill(t, src, cause) {
    var kkey = src ? (src.zombie ? 'zombie:' + src.type : src.type) : null;
    var vkey = t.zombie ? 'zombie:' + t.type : t.type;
    kills.push({ t: simTime, kUid: src ? src.uid : -1, kType: kkey, kFaction: src ? src.faction : -1, kTeam: src && src.team >= 0 ? src.team : -1, vType: vkey, vFaction: t.faction, vTeam: t.team >= 0 ? t.team : -1, cause: cause || 'hit' });
  }

  /* ------------------------------ spawning ------------------------------ */
  function addUnit(type, x, y, team, opts) {
    opts = opts || {};
    var baseId = type.indexOf('zombie:') === 0 ? type.slice(7) : type;
    var q = UNITS[baseId]; if (!q) return null;
    if (units.length >= MAX_UNITS) return null;
    var zombie = type.indexOf('zombie:') === 0;
    x = clamp(x, 6, Math.max(6, W - 6)); y = clamp(y, 8, Math.max(8, H - 8));
    var fac = opts.faction !== undefined ? opts.faction : spawnFaction(type, q, x, team);
    var size = opts.size || 1;
    var hp = (opts.hpMul !== undefined ? opts.hpMul : 1) * q.hp + (zombie ? 30 : 0);
    var u = {
      uid: uidSeq++, type: baseId, key: type, def: q, zombie: zombie,
      ai: zombie ? 'zombie' : (baseId === 'ant' && false ? 'ant' : q.ai),
      x: x, y: y, vx: 0, vy: 0, r: q.r * size, hp: hp, maxHp: hp, alive: true,
      faction: fac, team: team, angle: rnd(-0.3, 0.3), phase: Math.random() * TAU, seed: Math.random() * 1000,
      cool: opts.cool !== undefined ? opts.cool : rnd(0.1, 0.5), retarget: rnd(0, 0.3), target: null,
      burning: 0, plague: 0, poison: 0, slow: 0, stun: 0, slip: 0, hit: 0, gen: opts.gen || 0, size: size,
      prop: !!q.prop, targetable: !q.prop || !!q.targetable, hasPilum: !!q.pilumDmg,
      starCool: 0, rockCool: 0, raiseT: 0.8, biteCool: 0, spawnCd: q.spawnCd ? 0.9 : 0,
      pilumT: 0, skittishT: 0, outT: 0, exploded: false, late: false, born: time,
      zFaction: false
    };
    if (baseId === 'anthill') { u.faction = team >= 0 ? team : 'ant'; u.prop = true; u.targetable = true; }
    if (q.prop && !q.targetable && baseId !== 'anthill' && opts.faction === undefined) { u.faction = 'prop'; u.targetable = false; }
    if (team >= 0) {
      u.angle = team === 0 ? 0 : Math.PI;
    } else if (!q.prop) {
      /* face the centroid of same-faction units already on the field */
      var cx = 0, cy = 0, n = 0;
      for (var i = 0; i < units.length; i++) {
        var o = units[i];
        if (o.alive && o.faction === fac && !o.prop) { cx += o.x; cy += o.y; n++; }
      }
      if (n > 0 && len(cx / n - x, cy / n - y) > 12) u.angle = Math.atan2(cy / n - y, cx / n - x) + rnd(-0.3, 0.3);
    } else u.angle = rnd(0, TAU);
    if (opts.face !== undefined) u.angle = opts.face;
    if (opts.gen) u.hp = u.maxHp = hp;
    units.push(u);
    if (teams && team >= 0 && battleOn && !opts.noStat && !q.prop) {
      var k = countKey(u);
      if (k) {
        deployed[team][k] = (deployed[team][k] || 0) + 1;
        if (samples.length > 0) { u.late = true; lateCount[team]++; }
      }
    }
    return u;
  }

  function addWall(x, y, r) {
    if (walls.list.length > 700) return;
    var w = { x: x, y: y, r: r, hp: 85, maxHp: 85, seed: Math.random() * 100 };
    walls.add(w); fieldDirty = true;
  }
  function addMine(x, y, fac) {
    if (mines.length > 110) return;
    mines.push({ x: x, y: y, r: 10, arm: 0.55, fac: fac, blink: Math.random() * 3 });
    SFX.play('mineSet');
  }
  function addPeel(x, y) {
    if (peels.length > 130) return;
    peels.push({ x: x, y: y, rot: rnd(0, TAU), cd: 0.15 });
  }

  /* ------------------------------ damage & death ------------------------------ */
  function damage(t, amt, src, cause, opts) {
    if (!t || !t.alive || amt <= 0) return false;
    opts = opts || {};
    var d = t.def;
    if (d.shield && (cause === 'bullet' || cause === 'arrow' || cause === 'pilum' || cause === 'rock')) amt *= 1 - Math.min(0.5, d.shield);
    if (d.waterArmor && inWater(t)) amt *= 1 - d.waterArmor;
    if (t.zombie) amt *= 0.9;
    t.hp -= amt; t.hit = 1;
    if (opts.plague && !(d.undead || t.zombie || u_isZombie(t) || d.prop || d.flying || t.ai === 'anthill')) t.plague = Math.max(t.plague, opts.plague);
    if (opts.burn && !(d.fireImmune || t.zombie || d.prop)) t.burning = Math.max(t.burning, opts.burn);
    if (opts.slow && !(d.iceImmune || t.zombie || d.prop)) t.slow = Math.max(t.slow, opts.slow);
    if (opts.poison && !(d.undead || t.zombie || d.prop)) t.poison = Math.max(t.poison, opts.poison);
    if (opts.kx || opts.ky) {
      if (!d.deepWalker && !t.prop && (d.mass || 1) < 8) {
        var m = Math.sqrt(d.mass || 1);
        t.vx += (opts.kx || 0) / m; t.vy += (opts.ky || 0) / m;
      }
    }
    if (t.hp <= 0) kill(t, src, cause || 'hit');
    return true;
  }
  function u_isZombie(t) { return t.ai === 'zombie' || t.zombie; }
  function hurtSelf(u, amt, cause) {
    if (!u.alive) return;
    u.hp -= amt; u.hit = Math.max(u.hit, 0.35);
    if (u.hp <= 0) kill(u, null, cause);
  }

  function addCorpse(t) {
    if (corpses.length >= MAX_CORPSES) corpses.shift();
    corpses.push({ x: t.x, y: t.y, type: t.type, faction: t.faction, team: t.team, r: t.r, ttl: 14, rot: rnd(0, TAU) });
  }

  function kill(t, src, cause) {
    if (!t.alive) return;
    t.alive = false; t.deadAt = time;
    var d = t.def;
    spawnPoof(t);
    SFX.play(t.r > 15 ? 'poofBig' : 'poof');
    if (teams && battleOn && t.team >= 0 && !t.prop) recordKill(t, src, cause);
    if (d.prop) {
      if (t.type === 'barrel' && !t.exploded) {
        t.exploded = true;
        explode(t.x, t.y, d.explode || 58, d.explodeDmg || 85, 'prop', src, 'blast');
      } else if (t.type === 'tree') {
        spawnDust(t.x, t.y, 10, 'rgba(90,70,40,.4)');
      } else if (t.ai === 'anthill') {
        for (var a = 0; a < 2; a++) addUnit('ant', t.x + rnd(-8, 8), t.y + rnd(-8, 8), t.team >= 0 ? t.team : -1, { faction: t.faction, cool: 0.2, noStat: true });
        SFX.play('poof');
      }
      return;
    }
    /* slime splits in two */
    if (t.ai === 'slime' && t.gen < 2) {
      for (var s = -1; s <= 1; s += 2) {
        addUnit('slime', t.x + s * t.r * 0.5, t.y + rnd(-5, 5), t.team >= 0 ? t.team : -1, {
          hpMul: 0.42, size: 0.72, gen: t.gen + 1, faction: t.faction, face: t.angle + s * 0.9, cool: 0.25, noStat: true
        });
      }
      SFX.play('goo');
    }
    /* zombie plague: the dead rise */
    var plagueDeath = t.plague > 0 || (src && (src.ai === 'zombie' || src.zombie) && src.faction !== t.faction);
    if (plagueDeath && !t.zombie && !d.undead && t.type !== 'dragon' && !d.prop) {
      var fac = t.faction;
      if (src && src.faction !== undefined) fac = src.faction;
      else if (t.team < 0) fac = 'undead';
      var zt = 'zombie:' + t.type;
      var z = addUnit(zt, t.x, t.y, fac === 'undead' ? -1 : fac, { faction: fac, face: t.angle, cool: 0.5, noStat: true });
      if (z) {
        spawnRise(t.x, t.y); SFX.play('rise');
        if (teams && z.team >= 0) {
          var k = countKey(z);
          if (k) { deployed[z.team][k] = (deployed[z.team][k] || 0) + 1; if (samples.length > 0) { z.late = true; lateCount[z.team]++; } }
        }
      }
    } else {
      addCorpse(t);
      if (t.ai === 'slime') spawnGoo(t.x, t.y, t.r);
    }
  }

  function explode(x, y, radius, dmg, faction, src, cause) {
    shake = Math.max(shake, Math.min(9, radius / 8));
    spawnBoom(x, y, radius);
    SFX.play(radius > 50 ? 'boom' : 'boomSm');
    var targets = [];
    gridNear(x, y, radius + 34, function (o) {
      if (o.alive && o.faction !== faction) targets.push(o);
    });
    for (var i = 0; i < targets.length; i++) {
      var o = targets[i]; if (!o.alive) continue;
      var dx = o.x - x, dy = o.y - y, dd = len(dx, dy) - o.r * 0.4;
      if (dd > radius) continue;
      var f = clamp(1 - Math.max(0, dd) / radius * 0.65, 0.35, 1);
      var inv = 1 / (len(dx, dy) || 1);
      var kn = (o.def.mass >= 8 ? 0 : (o.prop ? 0 : 230 * f));
      damage(o, dmg * f, src || null, cause || 'blast', { kx: dx * inv * kn, ky: dy * inv * kn });
      if (o.alive && o.def.flammable) o.burning = Math.max(o.burning, 1.2);
    }
    for (var m = mines.length - 1; m >= 0; m--) {
      var mi = mines[m];
      if (len(mi.x - x, mi.y - y) < radius) {
        var mf = mi.fac;
        mines.splice(m, 1);
        explode(mi.x, mi.y, 62, 85, mf === undefined ? 'mine' : mf, src || null, 'blast');
      }
    }
  }

  /* ------------------------------ projectiles ------------------------------ */
  function fireProjectile(u, t, kind, speed, dmg, opts) {
    opts = opts || {};
    var tx = t.x, ty = t.y - t.r * 0.25;
    var sx = u.x, sy = u.y - u.r * 0.35;
    if (kind === 'arrow' || kind === 'rock' || kind === 'bone') {
      var lead = kind === 'arrow' ? 0.55 : 0.3, tt = len(tx - sx, ty - sy) / speed;
      tx += (t.vx || 0) * tt * lead; ty += (t.vy || 0) * tt * lead;
    }
    var dx = tx - sx, dy = ty - sy, l = len(dx, dy) || 1;
    projectiles.push({
      kind: kind, x: sx, y: sy, px: sx, py: sy, vx: dx / l * speed, vy: dy / l * speed, ang: Math.atan2(dy, dx),
      dmg: dmg, faction: u.faction, src: u, splash: opts.splash || 0, splashDmg: opts.splashDmg || 0,
      burn: opts.burn || 0, plague: opts.plague || 0, slow: opts.slow || 0, poison: opts.poison || 0,
      knock: opts.knock || 0, r: kind === 'rock' ? 6 : 4, life: 2.6, dead: false, spin: 0, pierceWall: false, owner: u
    });
    SFX.play(kind === 'sniper' ? 'snipe' : kind === 'arrow' ? 'arrow' : kind === 'bone' ? 'bone' : kind === 'rock' ? 'rock' : kind === 'orb' ? 'magic' : kind === 'shuriken' ? 'shuriken' : kind === 'pilum' ? 'pilum' : 'shoot');
    if (kind === 'bullet' || kind === 'sniper') spawnMuzzle(sx + dx / l * u.r, sy + dy / l * u.r, dx / l, dy / l);
  }
  function fireBomb(u, t) {
    var d = len(t.x - u.x, t.y - u.y);
    var dur = clamp(d / 260, 0.5, 1.25);
    var tx = clamp(t.x + (t.vx || 0) * dur * 0.6, 8, W - 8), ty = clamp(t.y + (t.vy || 0) * dur * 0.6, 8, H - 8);
    projectiles.push({ kind: 'bomb', x: u.x, y: u.y - u.r * 0.3, sx: u.x, sy: u.y - u.r * 0.3, tx: tx, ty: ty, tt: 0, dur: dur, dmg: u.def.dmg || 66, splash: u.def.splash || 52, faction: u.faction, src: u, dead: false, owner: u });
    SFX.play('throw');
  }

  /* ------------------------------ unit tick helpers ------------------------------ */
  function findTarget(u) {
    var best = null, bd = 1e12, i, o, q = u.def;
    var aquatic = q.aquatic, melee = isMeleeOnly(q);
    for (i = 0; i < units.length; i++) {
      o = units[i];
      if (!o.alive || o === u || o.faction === u.faction || !o.targetable) continue;
      if (q.ai === 'barrel' || q.ai === 'tree' || q.ai === 'anthill') continue;
      if (o.def.flying && melee) continue;
      if (aquatic && !inWater(o)) continue;
      var dx = o.x - u.x, dy = o.y - u.y, d2 = dx * dx + dy * dy;
      if (d2 < bd) { bd = d2; best = o; }
    }
    u.target = best; u.retarget = 0.25 + Math.random() * 0.25;
  }

  function meleeHit(u, t) {
    var d = u.def, ai = u.ai;
    var kx = 0, ky = 0;
    if (t) { var dx = t.x - u.x, dy = t.y - u.y, l = len(dx, dy) || 1; kx = dx / l; ky = dy / l; }
    var opts = {}, dmg = d.dmg || 8;
    var cause = 'melee';
    if (u.zombie || ai === 'zombie') { opts.plague = 6; cause = 'bite'; }
    if (ai === 'rat') { if (Math.random() < 0.3) opts.plague = 4; }
    if (ai === 'snake') opts.poison = 3;
    if (ai === 'yeti') { opts.slow = 1.6; }
    if (ai === 'cavalry' || ai === 'boar' || ai === 'cheetah') {
      var sp = len(u.vx, u.vy);
      if (sp > (d.run || 150) * 0.72) { dmg *= d.chargeBonus || 1.4; SFX.play('charge'); spawnDust(u.x, u.y, 4); }
    }
    var kn = d.knock || (ai === 'yeti' ? 140 : (ai === 'giant' ? 230 : 40));
    opts.kx = kx * kn; opts.ky = ky * kn;
    if (ai === 'giant') {
      /* stomp: splash around the target */
      var gx = t ? t.x : u.x + Math.cos(u.angle) * 40, gy = t ? t.y : u.y + Math.sin(u.angle) * 40;
      var hits = [];
      gridNear(gx, gy, 86, function (o) { if (o.alive && o.faction !== u.faction) hits.push(o); });
      for (var h = 0; h < hits.length; h++) {
        var o = hits[h], ox = o.x - gx, oy = o.y - gy, ol = len(ox, oy) || 1, od = len(ox, oy);
        if (od > 80 + o.r * 0.4) continue;
        var f = clamp(1 - od / 110, 0.4, 1);
        damage(o, dmg * f, u, 'melee', { kx: ox / ol * kn * f, ky: oy / ol * kn * f });
      }
      SFX.play('stomp'); shake = Math.max(shake, 5); spawnDust(gx, gy, 10);
      u.cool = d.cd || 1.45;
      return;
    }
    if (ai === 'slime') spawnGoo(u.x, u.y, 8);
    if (t && t.alive) damage(t, dmg, u, cause, opts);
    if (ai === 'ape') { u.rockCool = Math.max(u.rockCool || 0, 0); }
    SFX.play(ai === 'piranha' || ai === 'rat' || ai === 'ant' ? 'bite' : (ai === 'ninja' ? 'slash' : 'swing'));
    u.cool = d.cd || 0.7;
  }

  function flameCone(u, range, half, dps, dt, burn, blue) {
    var hits = [];
    var fx = u.x + Math.cos(u.angle) * 10, fy = u.y + Math.sin(u.angle) * 10;
    gridNear(u.x, u.y, range + 30, function (o) {
      if (!o.alive || o.faction === u.faction) return;
      var dx = o.x - u.x, dy = o.y - u.y, dd = len(dx, dy);
      if (dd > range + o.r * 0.5) return;
      if (Math.abs(angDiff(Math.atan2(dy, dx), u.angle)) > half) return;
      hits.push([o, dx, dy, dd]);
    });
    for (var i = 0; i < hits.length; i++) {
      var o = hits[i][0];
      damage(o, dps * dt, u, 'fire', { burn: burn });
      if (o.def.flammable) o.burning = Math.max(o.burning, 2);
    }
    for (var p = 0; p < 2; p++) spawnFlame(fx, fy, u.angle, half * 0.8, range, blue);
    /* ignite barrels & trees caught in the stream */
    var ig = [];
    gridNear(u.x, u.y, range + 20, function (o) {
      if (!o.alive || !o.prop || !o.def.flammable) return;
      var dx = o.x - u.x, dy = o.y - u.y, dd = len(dx, dy);
      if (dd > range + o.r * 0.5) return;
      if (Math.abs(angDiff(Math.atan2(dy, dx), u.angle)) > half) return;
      ig.push(o);
    });
    for (var k = 0; k < ig.length; k++) ig[k].burning = Math.max(ig[k].burning, 2.2);
  }

  function raiseDead(u, dt) {
    u.raiseT -= dt;
    if (u.raiseT > 0) return;
    u.raiseT = u.def.raiseCd || 3.4;
    /* find nearest corpse within range */
    var best = -1, bd = (u.def.raiseRange || 460) + (u.def.raiseRange || 460);
    for (var i = 0; i < corpses.length; i++) {
      var c = corpses[i], dx = c.x - u.x, dy = c.y - u.y, d2 = dx * dx + dy * dy;
      if (d2 < bd) { bd = d2; best = i; }
    }
    var type = 'zombie', x = u.x + rnd(-20, 20), y = u.y + rnd(-20, 20), face = rnd(0, TAU);
    if (best >= 0) {
      var cp = corpses.splice(best, 1)[0];
      if (cp.type !== 'zombie' && cp.type !== 'slime' && UNITS[cp.type]) type = 'zombie:' + cp.type;
      x = cp.x; y = cp.y;
    } else {
      /* no corpses nearby: conjure a plain zombie every other cast */
      u.raiseAlt = !u.raiseAlt; if (u.raiseAlt) return;
      u.raiseT = (u.def.raiseCd || 3.4) * 2;
    }
    var z = addUnit(type, clamp(x, 10, W - 10), clamp(y, 10, H - 10), u.team >= 0 ? u.team : -1, { faction: u.faction, face: face, cool: 0.4, noStat: true, hpMul: 0.75 });
    if (z) { spawnRise(x, y); SFX.play('rise'); }
  }

  function tickAnthill(u, dt) {
    u.spawnCd -= dt;
    if (u.spawnCd > 0) return;
    u.spawnCd = u.def.spawnCd || 1.7;
    var count = 0;
    for (var i = 0; i < units.length; i++) {
      var o = units[i];
      if (o.alive && o.type === 'ant' && !o.zombie && o.faction === u.faction && o.team === u.team) count++;
    }
    if (count >= (u.def.maxAnts || 12)) return;
    var a = rnd(0, TAU);
    addUnit('ant', u.x + Math.cos(a) * (u.r + 8), u.y + Math.sin(a) * (u.r + 8), u.team >= 0 ? u.team : -1, { faction: u.faction, cool: 0.2, noStat: true, face: a });
  }

  function wallBlocked(x, y, r) {
    return walls.near(x, y, r + 14, function (w) {
      var dx = w.x - x, dy = w.y - y, rr = w.r + r;
      return dx * dx + dy * dy < rr * rr;
    });
  }
  function smashWalls(u, x, y, dt) {
    var gone = null;
    walls.near(x, y, u.r + 16, function (w) {
      var dx = w.x - x, dy = w.y - y, rr = w.r + u.r;
      if (dx * dx + dy * dy < rr * rr) {
        w.hp -= 900 * dt;
        if (w.hp <= 0) { (gone || (gone = [])).push(w); }
        if (Math.random() < dt * 20) spawnDust(w.x, w.y, 2, 'rgba(130,128,122,.5)');
      }
      return false;
    });
    if (gone) {
      for (var i = 0; i < gone.length; i++) { walls.remove(gone[i]); spawnDust(gone[i].x, gone[i].y, 4, 'rgba(130,128,122,.55)'); }
      fieldDirty = true;
      if (Math.random() < 0.3) SFX.play('crumb');
    }
  }

  function tickUnits(dt) {
    for (var i = 0; i < units.length; i++) {
      var u = units[i]; if (!u.alive) continue;
      var d = u.def;
      if (u.hit > 0) u.hit = Math.max(0, u.hit - dt * 4);
      if (u.cool > 0) u.cool -= dt;
      if (u.starCool > 0) u.starCool -= dt;
      if (u.rockCool > 0) u.rockCool -= dt;
      if (u.pilumT > 0) u.pilumT -= dt;
      if (u.biteCool > 0) u.biteCool -= dt;
      if (u.skittishT > 0) u.skittishT -= dt;

      if (u.prop) {
        if (u.ai === 'anthill') { tickAnthill(u, dt); continue; }
        if (u.burning > 0) {
          u.burning -= dt; hurtSelf(u, 26 * dt, 'fire');
          if (u.type === 'barrel' && u.alive && u.burning <= 0) { u.burning = 0.5; }
        }
        continue;
      }
      if (u.burning > 0) {
        if (d.fireImmune) u.burning = 0;
        else {
          u.burning -= dt; hurtSelf(u, 24 * dt, 'fire');
          if (u.alive && Math.random() < dt * 14) addParticle({ x: u.x + rnd(-u.r, u.r) * 0.6, y: u.y - u.r * rnd(0.2, 0.9), vx: rnd(-12, 12), vy: -rnd(30, 70), life: rnd(0.2, 0.4), max: 0.4, size: rnd(3, 6), color: pick(['#ffb02e', '#ff7a2e', '#ffe27a']), grav: -60, drag: 1.2 });
        }
      }
      if (!u.alive) continue;
      if (u.plague > 0) { u.plague -= dt; hurtSelf(u, 3 * dt, 'plague'); }
      if (!u.alive) continue;
      if (u.poison > 0) { u.poison -= dt; hurtSelf(u, 5 * dt, 'poison'); }
      if (!u.alive) continue;
      if (u.slow > 0) u.slow -= dt;
      if (u.stun > 0) u.stun -= dt;
      if (u.slip > 0) u.slip -= dt;
      if (inLava(u)) {
        if (!d.fireImmune && !u.zombie) { hurtSelf(u, 60 * dt, 'lava'); if (u.alive) u.burning = Math.max(u.burning, 0.9); }
        else if (inLava(u) && d.fireImmune) { u.burning = 0; }
      }
      if (!u.alive) continue;
      if (d.aquatic && !inWater(u)) {
        u.outT += dt;
        if (u.outT > 1.2) { hurtSelf(u, 30 * dt, 'dry'); if (!u.alive) continue; }
        u.vx *= Math.max(0, 1 - dt * 3); u.vy *= Math.max(0, 1 - dt * 3);
        u.x = clamp(u.x + u.vx * dt, u.r, W - u.r); u.y = clamp(u.y + u.vy * dt, u.r + 2, H - 6);
        continue;
      } else if (u.outT > 0) u.outT = 0;

      u.retarget -= dt;
      if (!u.target || !u.target.alive || u.retarget <= 0) findTarget(u);
      var t = u.target;
      var tdx = 0, tdy = 0, tdist = 1e9, tang = u.angle;
      if (t) { tdx = t.x - u.x; tdy = t.y - u.y; tdist = len(tdx, tdy) || 1; tang = Math.atan2(tdy, tdx); }

      var spd = d.run || 100;
      if (inWater(u)) spd *= d.aquatic ? 1.25 : 0.72;
      if (u.zombie) spd *= 0.62;
      if (u.slow > 0) spd *= 0.55;
      if (u.stun > 0 || u.slip > 0) spd = 0;
      if (u.hp < u.maxHp * 0.3 && (u.ai === 'boar' || u.ai === 'cavalry' || u.ai === 'cheetah') && u.skittishT <= 0) u.skittishT = 1.5;

      var wantX = 0, wantY = 0, faceA = null, ai = u.ai, ux = tdx / tdist, uy = tdy / tdist;
      var reach = u.r + (t ? t.r : 0) + (d.range || 24) * 0.55;
      var fleeing = u.skittishT > 0;

      switch (ai) {
        case 'rifle':
          if (t) {
            if (tdist > 150) { wantX = ux * spd; wantY = uy * spd; }
            else if (tdist < 62) { wantX = -ux * spd * 0.7; wantY = -uy * spd * 0.7; }
            if (tdist <= (d.range || 235) + 12) faceA = tang;
            if (tdist <= (d.range || 235) + 10 && u.cool <= 0) { fireProjectile(u, t, 'bullet', d.projSpeed || 760, d.dmg || 9); u.cool = d.cd || 0.62; }
          }
          break;
        case 'sniper':
          if (t) {
            if (tdist > 330) { wantX = ux * spd; wantY = uy * spd; }
            else if (tdist < 120) { wantX = -ux * spd; wantY = -uy * spd; }
            if (tdist <= (d.range || 440) + 20) faceA = tang;
            if (tdist <= (d.range || 440) + 20 && u.cool <= 0) { fireProjectile(u, t, 'sniper', d.projSpeed || 2600, d.dmg || 70); u.cool = d.cd || 3.0; }
          }
          break;
        case 'arrow':
          if (t) {
            if (tdist > 205) { wantX = ux * spd; wantY = uy * spd; }
            else if (tdist < 95) { wantX = -ux * spd * 0.9; wantY = -uy * spd * 0.9; }
            if (tdist <= (d.range || 250) + 14) faceA = tang;
            if (tdist <= (d.range || 250) + 14 && u.cool <= 0) { fireProjectile(u, t, 'arrow', d.projSpeed || 430, d.dmg || 9); u.cool = d.cd || 1.15; }
          }
          break;
        case 'flame':
          if (t) {
            if (tdist > 118) { wantX = ux * spd; wantY = uy * spd; }
            else if (tdist < 42) { wantX = -ux * spd * 0.5; wantY = -uy * spd * 0.5; }
            if (tdist <= 150) faceA = tang;
            if (tdist <= 130 && Math.abs(angDiff(tang, u.angle)) < 0.5) {
              if (u.cool <= 0) { u.cool = 0.1; flameCone(u, 112, 0.5, 34, 0.1, 1.4, false); }
            }
          }
          break;
        case 'roman':
          if (t) {
            if (tdist <= reach && u.cool <= 0) { meleeHit(u, t); }
            else if (tdist < (d.pilumRange || 155) && tdist > reach + 10 && u.hasPilum && u.cool <= 0) {
              fireProjectile(u, t, 'pilum', 340, d.pilumDmg || 26, { knock: 50 });
              u.hasPilum = false; u.pilumT = 5.0; u.cool = 0.7; u.angle = tang;
            } else if (tdist > reach * 0.9) { wantX = ux * spd; wantY = uy * spd; }
            if (u.pilumT <= 0) u.hasPilum = true;
            if (tdist < 190) faceA = tang;
          }
          break;
        case 'grenade':
          if (t) {
            if (tdist > 200) { wantX = ux * spd; wantY = uy * spd; }
            else if (tdist < 95) { wantX = -ux * spd; wantY = -uy * spd; }
            if (tdist <= 260) faceA = tang;
            if (tdist <= 250 && tdist >= 60 && u.cool <= 0) { fireBomb(u, t); u.cool = d.cd || 3.0; }
          }
          break;
        case 'ninja':
          if (t) {
            if (tdist > 60 && tdist < 180 && u.starCool <= 0) {
              fireProjectile(u, t, 'shuriken', 520, d.starDmg || 7); u.starCool = d.starCd || 1.0;
            }
            if (tdist > reach && !fleeing) { wantX = ux * spd; wantY = uy * spd; }
            else if (fleeing) { wantX = -ux * spd; wantY = -uy * spd; }
            if (fleeing) { if (fleeing) { wantX = -ux * spd; wantY = -uy * spd; } }
            if (tdist <= reach + 6 && u.cool <= 0) meleeHit(u, t);
            faceA = fleeing ? null : tang;
          }
          break;
        case 'cavalry':
        case 'cheetah':
        case 'boar':
          if (t) {
            faceA = fleeing ? null : tang;
            if (fleeing) { wantX = -ux * spd; wantY = -uy * spd; }
            else {
              wantX = ux * spd; wantY = uy * spd;
              if (tdist <= reach + 12 && u.cool <= 0) meleeHit(u, t);
            }
          }
          break;
        case 'ape':
          if (t) {
            if (tdist > 70 && tdist < 215 && u.rockCool <= 0 && !fleeing) {
              fireProjectile(u, t, 'rock', 340, d.rockDmg || 16, { knock: 70 });
              u.rockCool = d.rockCd || 2.6; u.cool = Math.max(u.cool, 0.5); faceA = tang;
            } else if (tdist > reach && !fleeing) { wantX = ux * spd; wantY = uy * spd; }
            else if (fleeing) { wantX = -ux * spd * 1.15; wantY = -uy * spd * 1.15; }
            if (tdist <= reach + 4 && u.cool <= 0) meleeHit(u, t);
            if (tdist < 70) faceA = tang;
          }
          break;
        case 'dragon':
          if (t) {
            faceA = tang;
            if (fleeing) { wantX = -ux * spd; wantY = -uy * spd; }
            else if (tdist > 135) { wantX = ux * spd; wantY = uy * spd; }
            else if (tdist < 68) { wantX = -ux * spd * 0.6; wantY = -uy * spd * 0.6; }
            if (tdist <= 175 && Math.abs(angDiff(tang, u.angle)) < 0.55) {
              if (u.cool <= 0) { u.cool = 0.1; flameCone(u, 165, 0.5, 58, 0.1, 2.4, false); }
              if (tdist < 70 && u.biteCool <= 0 && t.alive) { damage(t, d.biteDmg || 80, u, 'bite', { kx: ux * 220, ky: uy * 220 }); u.biteCool = d.biteCd || 1.2; SFX.play('biteBig'); }
            }
          }
          break;
        case 'mage':
          if (t) {
            if (tdist > 240) { wantX = ux * spd; wantY = uy * spd; }
            else if (tdist < 115) { wantX = -ux * spd; wantY = -uy * spd; }
            if (tdist <= (d.range || 280) + 24) faceA = tang;
            if (tdist <= (d.range || 280) + 20 && u.cool <= 0) {
              fireProjectile(u, t, 'orb', d.projSpeed || 260, d.dmg || 26, { splash: d.splash || 38 });
              u.cool = d.cd || 1.9;
            }
          }
          break;
        case 'necro':
          if (t) {
            if (tdist > 250) { wantX = ux * spd; wantY = uy * spd; }
            else if (tdist < 135) { wantX = -ux * spd; wantY = -uy * spd; }
            if (tdist <= (d.range || 280) + 30) faceA = tang;
            if (tdist <= (d.range || 280) + 30 && u.cool <= 0) {
              fireProjectile(u, t, 'bone', d.projSpeed || 380, d.dmg || 8);
              u.cool = d.cd || 1.1;
            }
          }
          raiseDead(u, dt);
          break;
        default: /* melee: zombie, gator, piranha, snake, yeti, giant, slime, rat, ant */
          if (t) {
            faceA = fleeing ? null : tang;
            if (fleeing) { wantX = -ux * spd; wantY = -uy * spd; }
            else if (tdist > reach * 0.86) {
              var mul = 1;
              if (ai === 'slime') mul = 0.45 + 0.75 * Math.abs(Math.sin(u.phase * 2.2));
              if (ai === 'piranha' || ai === 'rat' || ai === 'ant') mul = 1;
              wantX = ux * spd * mul; wantY = uy * spd * mul;
            }
            if (tdist <= reach + 6 && u.cool <= 0) meleeHit(u, t);
          }
          break;
      }

      if (faceA !== null) u.angle += angDiff(faceA, u.angle) * Math.min(1, 14 * dt);
      else if (wantX || wantY) u.angle += angDiff(Math.atan2(wantY, wantX), u.angle) * Math.min(1, 7 * dt);

      var rate = 9;
      if (inWater(u)) rate = 6;
      if (onIce(u) && !d.iceImmune) rate = 1.3;
      if (u.zombie) rate *= 0.7;
      rate *= clamp((d.accel || 600) / 650, 0.35, 1.6);
      if (u.stun > 0 || u.slip > 0) rate = 1.6;
      u.vx += (wantX - u.vx) * Math.min(1, rate * dt);
      u.vy += (wantY - u.vy) * Math.min(1, rate * dt);
      u.phase += dt * (2 + len(u.vx, u.vy) * 0.06);

      var nx = u.x + u.vx * dt, ny = u.y + u.vy * dt;
      if (!d.flying) {
        if (d.breaksWalls) smashWalls(u, nx, ny, dt);
        else if (wallBlocked(nx, ny, u.r)) {
          if (!wallBlocked(nx, u.y, u.r)) { ny = u.y; u.vy = 0; }
          else if (!wallBlocked(u.x, ny, u.r)) { nx = u.x; u.vx = 0; }
          else { nx = u.x; ny = u.y; u.vx *= -0.2; u.vy *= -0.2; }
        }
        if (!d.swims && water.depth(nx, ny) > 1.5) {
          if (!(water.depth(nx, u.y) > 1.5)) ny = u.y;
          else if (!(water.depth(u.x, ny) > 1.5)) nx = u.x;
          else { nx = u.x; ny = u.y; }
        }
      }
      u.x = clamp(nx, u.r, W - u.r); u.y = clamp(ny, u.r + 2, H - 8);
    }
  }

  function separate() {
    for (var i = 0; i < units.length; i++) {
      var u = units[i]; if (!u.alive || u.def.flying) continue;
      gridNear(u.x, u.y, u.r + 36, function (o) {
        if (o === u || !o.alive || o.uid < u.uid || o.def.flying) return;
        var dx = o.x - u.x, dy = o.y - u.y, min = (u.r + o.r) * 0.86, d = len(dx, dy);
        if (d >= min) return;
        if (d < 0.01) { dx = rnd(-1, 1); dy = rnd(-1, 1); d = 1; }
        var push = min - d, inv = 1 / d;
        if (o.prop && !u.prop) { u.x -= dx * inv * push; u.y -= dy * inv * push; return; }
        if (u.prop) { o.x += dx * inv * push; o.y += dy * inv * push; return; }
        var wu = 1 / (u.def.mass || 1), wo = 1 / (o.def.mass || 1), tot = wu + wo;
        u.x -= dx * inv * push * (wo / tot); u.y -= dy * inv * push * (wo / tot);
        o.x += dx * inv * push * (wu / tot); o.y += dy * inv * push * (wu / tot);
      });
    }
  }

  function tickProjectiles(dt) {
    for (var i = projectiles.length - 1; i >= 0; i--) {
      var p = projectiles[i];
      if (p.dead) { projectiles.splice(i, 1); continue; }
      if (p.kind === 'bomb') {
        p.tt += dt;
        var f = clamp(p.tt / p.dur, 0, 1);
        p.px = p.x; p.py = p.y;
        p.x = p.sx + (p.tx - p.sx) * f; p.y = p.sy + (p.ty - p.sy) * f;
        p.arc = Math.sin(f * Math.PI) * Math.min(90, 34 + len(p.tx - p.sx, p.ty - p.sy) * 0.22);
        if (p.tt >= p.dur) {
          p.dead = true;
          explode(p.tx, p.ty, p.splash || 52, p.dmg || 66, p.faction, p.src, 'blast');
          projectiles.splice(i, 1);
        }
        continue;
      }
      p.px = p.x; p.py = p.y;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.life -= dt; p.spin += dt * 18;
      if (p.life <= 0 || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) { projectiles.splice(i, 1); continue; }
      /* walls stop physical shots */
      if (p.kind !== 'orb' && p.kind !== 'rock') {
        var hitWall = null;
        walls.near(p.x, p.y, 14, function (w) {
          var dx = w.x - p.x, dy = w.y - p.y, rr = w.r + 2;
          if (dx * dx + dy * dy < rr * rr) { hitWall = w; return true; }
          return false;
        });
        if (hitWall) {
          hitWall.hp -= p.kind === 'sniper' ? 46 : 16;
          if (hitWall.hp <= 0) { walls.remove(hitWall); fieldDirty = true; spawnDust(hitWall.x, hitWall.y, 4, 'rgba(130,128,122,.55)'); }
          addParticle({ x: p.x, y: p.y, vx: -p.vx * 0.08, vy: -p.vy * 0.08, life: 0.18, max: 0.18, size: 3, color: '#e8e2d4', grav: 120, drag: 2 });
          projectiles.splice(i, 1); continue;
        }
      }
      /* units */
      var hit = null, hitD = 1e9, hitX = 0, hitY = 0;
      gridNear(p.x, p.y, 48, function (o) {
        if (!o.alive || o.faction === p.faction || !o.targetable) return;
        var dx = o.x - p.x, dy = o.y - p.y, rr = o.r * 0.9 + p.r;
        var d2 = dx * dx + dy * dy;
        if (d2 > rr * rr + 400) return;
        /* precise segment check */
        var ax = p.px, ay = p.py, bx = p.x, by = p.y, abx = bx - ax, aby = by - ay;
        var t = ((o.x - ax) * abx + (o.y - ay) * aby) / (abx * abx + aby * aby || 1);
        t = clamp(t, 0, 1);
        var qx = ax + abx * t, qy = ay + aby * t;
        var dd = len(o.x - qx, o.y - qy);
        if (dd > o.r * 0.92 + p.r) return;
        if (dd < hitD) { hitD = dd; hit = o; hitX = qx; hitY = qy; }
      });
      if (hit) {
        if (p.splash) {
          explode(hitX, hitY, p.splash, p.dmg, p.faction, p.src, 'blast');
        } else {
          if (p.kind === 'orb') {
            explode(hitX, hitY, 38, p.dmg, p.faction, p.src, 'magic');
          } else {
            var dx = p.vx, dy = p.vy, l = len(dx, dy) || 1, kn = p.knock || 0;
            damage(hit, p.dmg, p.src, p.kind === 'arrow' ? 'arrow' : (p.kind === 'rock' ? 'rock' : 'bullet'), {
              kx: dx / l * kn, ky: dy / l * kn, plague: p.plague, burn: p.burn, slow: p.slow, poison: p.poison
            });
            spawnHit(hit, p.dmg);
            SFX.play(p.kind === 'rock' ? 'thud' : 'hit');
          }
        }
        addParticle({ x: hitX, y: hitY, vx: 0, vy: 0, life: 0.14, max: 0.14, size: 3, grow: 12, color: 'rgba(255,250,230,.9)', ring: true, drag: 0 });
        projectiles.splice(i, 1);
      }
    }
  }

  function tickTerrain(dt) {
    /* banana peels */
    for (var i = peels.length - 1; i >= 0; i--) {
      var p = peels[i];
      if (p.cd > 0) p.cd -= dt;
      var slipU = null;
      gridNear(p.x, p.y, 30, function (o) {
        if (slipU || !o.alive || o.prop || o.def.flying || o.slip > 0 || o.stun > 0) return;
        if (len(o.x - p.x, o.y - p.y) < o.r + 8) slipU = o;
      });
      if (slipU && p.cd <= 0) {
        peels.splice(i, 1);
        slipU.slip = 1.15; slipU.stun = 0.3;
        var sp = 130 + Math.random() * 80, a = rnd(0, TAU);
        slipU.vx += Math.cos(a) * sp; slipU.vy += Math.sin(a) * sp;
        for (var s = 0; s < 3; s++) addParticle({ x: slipU.x, y: slipU.y - slipU.r * 0.5, vx: rnd(-30, 30), vy: -rnd(20, 50), life: 0.4, max: 0.4, size: 3, color: '#fadb1a', grav: 60, drag: 1.5 });
        SFX.play('slip');
      }
    }
    /* mines */
    for (var m = mines.length - 1; m >= 0; m--) {
      var mi = mines[m];
      mi.arm -= dt; mi.blink += dt;
      if (mi.arm > 0) continue;
      var boom = false;
      gridNear(mi.x, mi.y, 34, function (o) {
        if (boom || !o.alive || o.prop || o.def.flying) return;
        if (o.faction === mi.fac) return;
        if (len(o.x - mi.x, o.y - mi.y) < o.r + 9) boom = true;
      });
      if (boom) {
        mines.splice(m, 1);
        explode(mi.x, mi.y, 62, 85, mi.fac === undefined ? 'mine' : mi.fac, null, 'blast');
      }
    }
    for (var c = corpses.length - 1; c >= 0; c--) {
      corpses[c].ttl -= dt;
      if (corpses[c].ttl <= 0) corpses.splice(c, 1);
    }
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      if (p.ring) { p.size += (p.grow || 0) * dt; continue; }
      p.vy += (p.grav || 0) * dt;
      var dr = Math.max(0, 1 - (p.drag || 0) * dt);
      p.vx *= dr; p.vy *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 26);
  }

  /* ------------------------------ round flow & report ------------------------------ */
  function pushSample() { if (teams) { var c = teamCounts(); samples.push(simTime, c[0], c[1]); sampleT = 0; } }
  function deployedTotal() {
    var tot = 0;
    for (var t = 0; t < 2; t++) for (var k in deployed[t]) tot += deployed[t][k];
    return tot;
  }
  function resetRoundStats(initial) {
    simTime = 0; kills = []; samples = []; sampleT = 0; lateCount = [0, 0];
    deployed = [{}, {}];
    if (initial) {
      for (var i = 0; i < units.length; i++) {
        var u = units[i];
        if (!u.alive || u.team < 0 || u.prop) continue;
        var k = countKey(u); if (!k) continue;
        deployed[u.team][k] = (deployed[u.team][k] || 0) + 1;
      }
      var c = teamCounts();
      samples.push(0, c[0], c[1]);
    }
  }
  function finishRound(res) {
    if (result) return;
    result = res; battleOn = false;
    pushSample();
    lastSummary = buildSummary(res);
    SFX.play('win');
  }
  function tickRound(dt) {
    if (!teams || !battleOn) return;
    sampleT += dt;
    if (sampleT >= 0.2) pushSample();
    if (simTime > 0.25 && deployedTotal() > 0) {
      var c = teamCounts();
      if (c[0] === 0 && c[1] === 0) finishRound('draw');
      else if (c[1] === 0) finishRound('left');
      else if (c[0] === 0) finishRound('right');
    }
  }

  function clockStr(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function inWords(s) {
    var t = Math.max(1, Math.round(s)), m = Math.floor(t / 60), sec = t % 60;
    function p(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
    if (m === 0) return p(sec, 'second');
    if (sec === 0) return p(m, 'minute');
    return p(m, 'minute') + ' ' + p(sec, 'second');
  }
  function unitDisplay(key) {
    if (!key) return '';
    if (key.indexOf('zombie:') === 0) return 'Zombie ' + UNITS[key.slice(7)].name;
    var q = UNITS[key]; return q ? q.name : key;
  }
  function teamUnit(key, team) {
    return (team === 0 ? 'Red ' : 'Blue ') + unitDisplay(key);
  }
  function unitPlural(key, team) {
    if (key.indexOf('zombie:') === 0) return (team === 0 ? 'Red ' : 'Blue ') + 'Zombie ' + UNITS[key.slice(7)].name + 's';
    var q = UNITS[key]; var n = q ? q.name : key;
    var pl = /ch$|sh$|s$|x$/.test(n) ? n + 'es' : n + 's';
    if (n === 'Cavalry') pl = 'Cavalry';
    return (team === 0 ? 'Red ' : 'Blue ') + pl;
  }
  function fmtRate(r) { return (Math.round(r * 10) / 10).toString().replace(/\.0$/, ''); }

  function outcomeOf(res, total, lost) {
    if (res === null) return 'Ongoing';
    if (res === 'draw') return 'Mutual destruction';
    var w = res === 'left' ? 0 : 1, r = total[w] > 0 ? (total[w] - lost[w]) / total[w] : 0;
    return r >= 0.5 ? 'Decisive victory' : r < 0.15 ? 'Pyrrhic victory' : 'Victory';
  }

  function buildSummary(res) {
    var n = samples.length, dur = n >= 3 ? samples[n - 3] : 0;
    var strength = [new Map(), new Map()], losses = [new Map(), new Map()], alive = [new Map(), new Map()];
    var total = [0, 0], lost = [0, 0], late = lateCount.slice(), i, k, t;
    for (t = 0; t < 2; t++) {
      for (k in deployed[t]) { total[t] += deployed[t][k]; strength[t].set(k, deployed[t][k]); }
    }
    for (i = 0; i < units.length; i++) {
      var u = units[i]; if (!u.alive || u.team < 0 || u.prop) continue;
      k = countKey(u); if (!k) continue;
      alive[u.team].set(k, (alive[u.team].get(k) || 0) + 1);
    }
    for (t = 0; t < 2; t++) {
      strength[t].forEach(function (from, key) {
        var to = alive[t].get(key) || 0, d = Math.max(0, from - to);
        if (d > 0) { losses[t].set(key, d); lost[t] += d; }
      });
      /* units that appeared mid-battle (risen zombies, slimes) still count as alive */
      alive[t].forEach(function (to, key) {
        if (!strength[t].has(key)) { strength[t].set(key, 0); lost[t] += 0; }
      });
    }
    function rowsFor(team) {
      var rows = [];
      var keys = {};
      strength[team].forEach(function (v, key) { keys[key] = 1; });
      alive[team].forEach(function (v, key) { keys[key] = 1; });
      for (var key in keys) rows.push({ type: key, from: strength[team].get(key) || 0, to: alive[team].get(key) || 0 });
      rows.sort(function (a, b) { return b.from - a.from || b.to - a.to || (a.type < b.type ? -1 : 1); });
      return rows;
    }
    var summary = {
      result: res, duration: dur, outcome: outcomeOf(res, total, lost),
      samples: samples.slice(), total: total, lost: lost, late: late,
      strength: strength, losses: losses, rows: [rowsFor(0), rowsFor(1)],
      highlights: computeHighlights(res, strength, total, lost)
    };
    return summary;
  }

  function computeHighlights(res, strength, total, lost) {
    var winTeam = res === 'left' ? 0 : res === 'right' ? 1 : -1;
    var cand = [];
    var k, i;
    /* enemy kills (both sides are teams) */
    var ek = kills.filter(function (r) { return r.kTeam >= 0 && r.vTeam >= 0; });
    /* deadliest type: kills per deployed unit */
    var byType = {};
    for (i = 0; i < ek.length; i++) {
      var r = ek[i]; if (r.kTeam === r.vTeam || !r.kType) continue;
      var key = r.kTeam + '|' + r.kType;
      byType[key] = (byType[key] || 0) + 1;
    }
    var bestType = null;
    for (var kk in byType) {
      var parts = kk.split('|'), tm = +parts[0], tp = parts.slice(1).join('|');
      var cnt = byType[kk], dep = strength[tm].get(tp) || 0;
      if (cnt < 4 || dep < 2) continue;
      var rate = cnt / dep;
      if (rate >= 1.5 && (!bestType || rate > bestType.rate)) bestType = { rate: rate, type: tp, team: tm };
    }
    if (bestType) cand.push({ kind: 'deadliest', label: 'Deadliest', text: 'Each ' + teamUnit(bestType.type, bestType.team) + ' took out ' + fmtRate(bestType.rate) + ' on average', icon: bestType.type, team: bestType.team, score: 25 + Math.min(40, 10 * bestType.rate) });
    /* MVP by killer unit, multi-kill by blasts */
    var perUnit = {}, bestBlastBy = {};
    for (i = 0; i < ek.length; i++) {
      var q = ek[i]; if (q.kTeam === q.vTeam || !q.kType || q.kUid < 0) continue;
      perUnit[q.kUid] = (perUnit[q.kUid] || 0) + 1;
    }
    var mvp = null;
    for (var uid in perUnit) if (!mvp || perUnit[uid] > mvp.n) mvp = { n: perUnit[uid], uid: uid };
    if (mvp) {
      var kr = ek.find(function (r) { return String(r.kUid) === mvp.uid; });
      if (kr) { mvp.type = kr.kType; mvp.team = kr.kTeam; }
    }
    var blasts = ek.filter(function (r) { return r.cause === 'blast' && r.kUid >= 0 && r.kTeam !== r.vTeam; });
    var bestBlast = null, bi = 0;
    for (i = 0; i < blasts.length; i++) {
      var c = 0, j = i;
      while (j < blasts.length && blasts[j].t - blasts[i].t <= 0.2) { if (blasts[j].kUid === blasts[i].kUid) c++; j++; }
      if (!bestBlast || c > bestBlast.n) bestBlast = { n: c, kUid: blasts[i].kUid, type: blasts[i].kType, team: blasts[i].kTeam };
    }
    var hasMvp = mvp && mvp.n >= 3 && mvp.type, hasBlast = bestBlast && bestBlast.n >= 3, same = hasMvp && hasBlast && bestBlast.kUid === mvp.uid;
    if (hasMvp && !(same && bestBlast.n >= mvp.n)) {
      cand.push({ kind: 'mvp', label: 'MVP', text: unitPlural(mvp.type, mvp.team) + ' took down ' + mvp.n + (same ? ', ' + bestBlast.n + ' of them in one blast' : ''), icon: mvp.type, team: mvp.team, score: Math.max(30 + 6 * mvp.n, same ? 40 + 8 * bestBlast.n : 0) });
    }
    if (hasBlast && !(same && bestBlast.n < mvp.n)) {
      cand.push({ kind: 'multi', label: 'Multi-kill', text: unitPlural(bestBlast.type, bestBlast.team) + ' took out ' + bestBlast.n + ' in one blast', icon: bestBlast.type, team: bestBlast.team, score: 40 + 8 * bestBlast.n });
    }
    /* first blood */
    var fb = ek.find(function (r) { return r.kUid >= 0 && r.kTeam !== r.vTeam; });
    if (fb) cand.push({ kind: 'first', label: 'First blood', text: teamUnit(fb.kType, fb.kTeam) + ' took down ' + teamUnit(fb.vType, fb.vTeam) + ' ' + clockStr(fb.t) + ' in', icon: fb.kType, team: fb.kTeam, score: 12 });
    /* friendly fire */
    var ff = kills.filter(function (r) { return r.kTeam >= 0 && r.kTeam === r.vTeam && r.cause !== 'lava' && r.kUid >= 0; });
    if (ff.length > 0) {
      var ffCount = {}, ffTop = null;
      for (i = 0; i < ff.length; i++) { var fk = ff[i].kTeam + '|' + ff[i].kType; ffCount[fk] = (ffCount[fk] || 0) + 1; if (!ffTop || ffCount[fk] > ffCount[ffTop]) ffTop = fk; }
      var fp = ffTop.split('|'), ft = +fp[0], ftp = fp.slice(1).join('|'), fn = ffCount[ffTop];
      cand.push({ kind: 'friendly', label: 'Friendly fire', text: fn === 1 ? teamUnit(ftp, ft) + ' took out one of its own' : unitPlural(ftp, ft) + ' took out ' + fn + ' of their own', icon: ftp, team: ft, score: fn >= 2 ? 45 + 8 * fn : 22 });
    }
    cand.sort(function (a, b) { return b.score - a.score; });
    return cand.slice(0, 3);
  }

  /* ------------------------------ painting / erasing ------------------------------ */
  function resumeIfNeeded() {
    if (!result) return;
    result = null; lastSummary = null; battleOn = true;
    if (teams) resetRoundStats(true);
  }
  function clearAll() {
    units.length = 0; projectiles.length = 0; particles.length = 0; decals.length = 0; corpses.length = 0;
    walls.clear(); water.clear(); ice.clear(); lava.clear(); mines.length = 0; peels.length = 0;
    fieldDirty = true; result = null; lastSummary = null; simTime = 0; shake = 0;
  }
  function clearField() {
    clearAll(); holding = teams; battleOn = !teams; resetRoundStats(false);
  }
  function eraseAt(x, y, rad) {
    var removed = 0, i, list;
    for (i = units.length - 1; i >= 0; i--) {
      var u = units[i];
      if (len(u.x - x, u.y - y) < rad + u.r * 0.8) { units.splice(i, 1); removed++; }
    }
    var wg = [];
    walls.near(x, y, rad + 16, function (w) { if (len(w.x - x, w.y - y) < rad + w.r * 0.7) wg.push(w); return false; });
    for (i = 0; i < wg.length; i++) { walls.remove(wg[i]); removed++; }
    if (wg.length) fieldDirty = true;
    var fields = [water, ice, lava];
    for (var fi = 0; fi < 3; fi++) {
      var f = fields[fi]; list = [];
      f.near(x, y, rad + 12, function (o) { if (len(o.x - x, o.y - y) < rad + o.r * 0.45) list.push(o); return false; });
      if (list.length) { for (i = 0; i < list.length; i++) f.remove(list[i]); removed += list.length; fieldDirty = true; }
    }
    for (i = mines.length - 1; i >= 0; i--) if (len(mines[i].x - x, mines[i].y - y) < rad + 10) { mines.splice(i, 1); removed++; }
    for (i = peels.length - 1; i >= 0; i--) if (len(peels[i].x - x, peels[i].y - y) < rad + 10) { peels.splice(i, 1); removed++; }
    return removed;
  }
  function placePainted(type, x, y) {
    if (units.length >= MAX_UNITS) return;
    x = clamp(x, 12, W - 12); y = clamp(y, 12, H - 12);
    if (type === 'ant') { addUnit('anthill', x, y, teams ? teamAt(x) : -1); SFX.play('spawn'); return; }
    addUnit(type, x, y, teams ? teamAt(x) : -1, { cool: rnd(0.15, 0.5) });
    SFX.play('spawn');
  }
  function stampAlong(x0, y0, x1, y1, step, fn) {
    var dx = x1 - x0, dy = y1 - y0, segLen = len(dx, dy);
    stroke.carry += segLen;
    var guard = 0;
    while (stroke.carry >= step && guard++ < 80) {
      var back = stroke.carry - step, f = segLen > 0.001 ? clamp(1 - back / segLen, 0, 1) : 0;
      if (back > segLen) { f = 0; stroke.carry = step; }
      fn(x0 + dx * f, y0 + dy * f);
      stroke.carry -= step;
    }
    if (stroke.carry > step * 2) stroke.carry = step;
  }
  function paintSegment(x0, y0, x1, y1, rad) {
    if (erasing) {
      var es = Math.max(6, rad * 0.5), n = Math.max(1, Math.ceil(len(x1 - x0, y1 - y0) / es));
      for (var e = 0; e <= n; e++) eraseAt(x0 + (x1 - x0) * e / n, y0 + (y1 - y0) * e / n, rad);
      SFX.play('erase');
      return;
    }
    var type = currentTool, def = UNITS[type]; if (!def) return;
    if (def.kind === 'unit') {
      var spacing = Math.max(def.brushSpacing || 18, rad * 0.85);
      if (len(x1 - x0, y1 - y0) > 0.5) stroke.ang = Math.atan2(y1 - y0, x1 - x0);
      if (!stroke.started) { stroke.started = true; placePainted(type, x0, y0); return; }
      var nx = -Math.sin(stroke.ang), ny = Math.cos(stroke.ang);
      stampAlong(x0, y0, x1, y1, spacing, function (px, py) {
        var j = rnd(-1, 1) * rad * 0.5, al = rnd(-0.35, 0.35) * Math.min(rad, 20);
        placePainted(type, px + nx * j + Math.cos(stroke.ang) * al, py + ny * j + Math.sin(stroke.ang) * al);
      });
      return;
    }
    if (def.kind !== 'terrain') return;
    var t = def.ttype;
    if (t === 'wall') {
      stampAlong(x0, y0, x1, y1, Math.max(5, rad * 0.34), function (px, py) { addWall(px, py, rad * 0.75); });
      SFX.play('build');
    } else if (t === 'mines') {
      stampAlong(x0, y0, x1, y1, Math.max(26, rad * 1.55), function (px, py) { addMine(px, py, teams ? teamAt(px) : 'mine'); });
    } else if (t === 'peel') {
      stampAlong(x0, y0, x1, y1, Math.max(28, rad * 1.45), function (px, py) { addPeel(px, py); });
      SFX.play('peel');
    } else {
      var fld = t === 'water' ? water : t === 'ice' ? ice : lava;
      stampAlong(x0, y0, x1, y1, Math.max(6, rad * 0.42), function (px, py) {
        if (fld.list.length < 900) fld.add({ x: px, y: py, r: rad, seed: Math.random() * 100 });
        fieldDirty = true;
      });
      if (fld.list.length) SFX.play(t === 'water' ? 'pour' : t === 'ice' ? 'freeze' : 'lava');
    }
  }
  function terrainStampStep(def, rad) {
    if (def.ttype === 'wall') return Math.max(5, rad * 0.34);
    if (def.ttype === 'mines') return Math.max(26, rad * 1.55);
    if (def.ttype === 'peel') return Math.max(28, rad * 1.45);
    return Math.max(6, rad * 0.42);
  }
  function beginPaint(x, y, rad) {
    if (!erasing) resumeIfNeeded();
    currentStrokeRad = rad;
    stroke = { x: x, y: y, carry: 0, ang: 0, started: false, removed: 0 };
    /* single click places one stamp for units; fields/walls stamp at once */
    if (erasing) { eraseAt(x, y, rad); SFX.play('erase'); }
    else {
      var def = UNITS[currentTool];
      if (def && def.kind === 'terrain') stroke.carry = terrainStampStep(def, rad);
      paintSegment(x, y, x, y, rad);
    }
  }
  function movePaint(x, y, rad) {
    if (!stroke) return;
    if (erasing) {
      var before = units.length + walls.list.length + mines.length + peels.length + water.list.length + ice.list.length + lava.list.length;
      paintSegment(stroke.x, stroke.y, x, y, rad);
      if (result && (units.length + walls.list.length + mines.length + peels.length + water.list.length + ice.list.length + lava.list.length) !== before) resumeIfNeeded();
    } else {
      paintSegment(stroke.x, stroke.y, x, y, rad);
    }
    stroke.x = x; stroke.y = y;
  }
  function endPaint() { stroke = null; }
  var currentStrokeRad = 14;

  /* ------------------------------ rendering ------------------------------ */
  function rebuildFieldLayer() {
    if (!fieldCtx) return;
    var c = fieldCtx, i, o;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    /* ice */
    for (i = 0; i < ice.list.length; i++) {
      o = ice.list[i];
      c.fillStyle = 'rgba(170,216,244,.78)'; c.beginPath(); c.arc(o.x, o.y, o.r, 0, TAU); c.fill();
      c.fillStyle = 'rgba(214,238,252,.72)'; c.beginPath(); c.arc(o.x - o.r * 0.14, o.y - o.r * 0.18, o.r * 0.58, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(120,178,220,.5)'; c.lineWidth = 1.5; c.beginPath(); c.arc(o.x, o.y, o.r - 0.8, 0, TAU); c.stroke();
      if (o.seed > 60) {
        c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.2; c.lineCap = 'round';
        c.beginPath(); c.moveTo(o.x - o.r * 0.32, o.y + o.r * 0.1); c.lineTo(o.x + o.r * 0.05, o.y - o.r * 0.32); c.lineTo(o.x + o.r * 0.3, o.y - o.r * 0.02); c.stroke();
      }
    }
    /* water */
    for (i = 0; i < water.list.length; i++) {
      o = water.list[i];
      c.fillStyle = 'rgba(112,176,236,.86)'; c.beginPath(); c.arc(o.x, o.y, o.r, 0, TAU); c.fill();
      c.fillStyle = 'rgba(146,202,246,.6)'; c.beginPath(); c.arc(o.x - o.r * 0.12, o.y - o.r * 0.16, o.r * 0.62, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(70,138,206,.45)'; c.lineWidth = 1.6; c.beginPath(); c.arc(o.x, o.y, o.r - 0.8, 0, TAU); c.stroke();
      if (o.seed > 55) {
        c.strokeStyle = 'rgba(255,255,255,.62)'; c.lineWidth = 2.4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(o.x - o.r * 0.36, o.y + o.r * 0.08); c.quadraticCurveTo(o.x - o.r * 0.14, o.y - o.r * 0.14, o.x + o.r * 0.06, o.y + o.r * 0.06); c.quadraticCurveTo(o.x + o.r * 0.2, o.y + o.r * 0.14, o.x + o.r * 0.34, o.y - o.r * 0.02); c.stroke();
      }
    }
    /* lava */
    for (i = 0; i < lava.list.length; i++) {
      o = lava.list[i];
      var g = c.createRadialGradient(o.x, o.y, o.r * 0.1, o.x, o.y, o.r);
      g.addColorStop(0, '#ffe27a'); g.addColorStop(0.42, '#ffae2e'); g.addColorStop(0.8, '#f2551c'); g.addColorStop(1, 'rgba(214,58,20,.94)');
      c.fillStyle = g; c.beginPath(); c.arc(o.x, o.y, o.r, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(150,34,12,.55)'; c.lineWidth = 1.8; c.beginPath(); c.arc(o.x, o.y, o.r - 0.8, 0, TAU); c.stroke();
      if (o.seed > 62) { c.fillStyle = 'rgba(120,30,10,.55)'; c.beginPath(); c.ellipse(o.x + rnd(-0.2, 0.2) * o.r, o.y + rnd(-0.2, 0.2) * o.r, o.r * 0.2, o.r * 0.12, o.seed, 0, TAU); c.fill(); }
      if (o.seed < 22) { c.fillStyle = 'rgba(255,246,190,.8)'; c.beginPath(); c.arc(o.x - o.r * 0.2, o.y - o.r * 0.15, o.r * 0.14, 0, TAU); c.fill(); }
    }
    /* walls */
    for (i = 0; i < walls.list.length; i++) {
      var w = walls.list[i], dmg = 1 - w.hp / w.maxHp;
      c.fillStyle = '#8f8c86'; c.strokeStyle = 'rgba(46,44,42,.9)'; c.lineWidth = 2.2;
      c.beginPath(); c.arc(w.x, w.y, w.r, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = dmg > 0.5 ? '#8f8c86' : '#a6a39c';
      c.beginPath(); c.arc(w.x - w.r * 0.12, w.y - w.r * 0.16, w.r * 0.66, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(60,58,55,.45)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(w.x - w.r * 0.4, w.y + w.r * 0.1); c.lineTo(w.x - w.r * 0.05, w.y - w.r * 0.1); c.lineTo(w.x + w.r * 0.2, w.y + w.r * 0.2); c.stroke();
      if (dmg > 0.4) { c.strokeStyle = 'rgba(40,38,36,.6)'; c.beginPath(); c.moveTo(w.x + w.r * 0.1, w.y - w.r * 0.5); c.lineTo(w.x + w.r * 0.4, w.y - w.r * 0.05); c.lineTo(w.x + w.r * 0.1, w.y + w.r * 0.3); c.stroke(); }
    }
    fieldDirty = false;
  }

  function drawPeel(c, p) {
    var sp = SPR.getSprite('peel'); if (!sp) return;
    c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
    c.fillStyle = 'rgba(20,22,34,.12)'; c.beginPath(); c.ellipse(0, 5, 12, 4.5, 0, 0, TAU); c.fill();
    c.drawImage(sp, -14, -17, 28, 28);
    c.restore();
  }
  function drawMine(c, m) {
    var lit = m.arm <= 0, pulse = 0.5 + 0.5 * Math.sin(m.blink * (lit ? 9 : 4));
    c.fillStyle = 'rgba(20,22,34,.16)'; c.beginPath(); c.ellipse(m.x + 1.5, m.y + 4.5, 11, 5, 0, 0, TAU); c.fill();
    c.fillStyle = '#4c4f3e'; c.strokeStyle = '#23241c'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(m.x, m.y + 1.5, 10, 7, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#6b7056'; c.beginPath(); c.ellipse(m.x, m.y - 0.5, 10, 7, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#8a906e'; c.beginPath(); c.ellipse(m.x, m.y - 0.8, 5, 3.4, 0, 0, TAU); c.fill();
    var rc = lit ? (pulse > 0.4 ? '#ff5a3c' : '#ffd0c4') : '#8a3a2c';
    c.fillStyle = rc; c.beginPath(); c.arc(m.x, m.y - 1, 2.6, 0, TAU); c.fill();
    if (lit) { c.globalAlpha = 0.28 * pulse; c.fillStyle = '#ff5a3c'; c.beginPath(); c.arc(m.x, m.y - 1, 7, 0, TAU); c.fill(); c.globalAlpha = 1; }
  }
  function drawUnit(c, u) {
    var zkey = u.zombie ? 'z_' + u.type : u.type;
    var sp = SPR.getSprite(zkey); if (!sp) return;
    var d = u.def;
    c.fillStyle = 'rgba(20,22,34,.13)';
    c.beginPath(); c.ellipse(u.x, u.y + u.r * 0.42, u.r * 1.06, u.r * 0.42, 0, 0, TAU); c.fill();
    if (teams && u.team >= 0) {
      c.strokeStyle = TEAM_COLORS[u.team]; c.lineWidth = Math.max(1.8, u.r * 0.16); c.globalAlpha = 0.9;
      c.beginPath(); c.ellipse(u.x, u.y + u.r * 0.42, u.r * 1.14, u.r * 0.46, 0, 0, TAU); c.stroke(); c.globalAlpha = 1;
    }
    var s = u.r * SPR.spriteK(u.type);
    var moving = len(u.vx, u.vy) > 14;
    var bob = moving ? Math.abs(Math.sin(u.phase * 3.2)) * Math.min(3, u.r * 0.16) : Math.sin(time * 2.2 + u.seed) * 0.6;
    c.save();
    c.translate(u.x, u.y - u.r * 0.22 - bob);
    if (u.slip > 0) c.rotate(Math.sin(time * 16 + u.seed) * 0.32);
    else if (moving) c.rotate(Math.sin(u.phase * 3.2) * 0.05);
    var flip = Math.cos(u.angle) < 0 ? -1 : 1;
    c.scale(flip, 1);
    c.drawImage(sp, -s / 2, -s * 0.55, s, s);
    c.restore();
    if (inWater(u) && u.def.aquatic) {
      c.globalAlpha = 0.35; c.fillStyle = '#5ea4e8';
      c.beginPath(); c.ellipse(u.x, u.y + u.r * 0.35, u.r * 0.95, u.r * 0.4, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    }
    if (u.burning > 0) {
      c.globalAlpha = 0.32; c.fillStyle = '#ff8a2a';
      c.beginPath(); c.ellipse(u.x, u.y - u.r * 0.35, u.r * 0.95, u.r * 1.05, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    }
    if (u.slow > 0) {
      c.globalAlpha = 0.26; c.fillStyle = '#9ed8ff';
      c.beginPath(); c.ellipse(u.x, u.y - u.r * 0.3, u.r * 0.95, u.r, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    }
    if (u.plague > 0) {
      c.globalAlpha = 0.2; c.fillStyle = '#6aa84f';
      c.beginPath(); c.ellipse(u.x, u.y - u.r * 0.3, u.r * 0.95, u.r, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    }
    if (u.hit > 0.4) {
      c.globalAlpha = (u.hit - 0.4) * 0.7; c.fillStyle = '#ffffff';
      c.beginPath(); c.ellipse(u.x, u.y - u.r * 0.35, u.r * 0.85, u.r * 0.95, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    }
  }
  function drawProjectile(c, p) {
    if (p.kind === 'bomb') {
      var bx = p.x, by = p.y - (p.arc || 0);
      c.fillStyle = 'rgba(20,22,34,.16)'; c.beginPath(); c.ellipse(p.x, p.y + 2, 7, 3.2, 0, 0, TAU); c.fill();
      c.fillStyle = '#3a4048'; c.strokeStyle = '#1d1f24'; c.lineWidth = 1.8;
      c.beginPath(); c.arc(bx, by, 6.5, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#ffb02e'; c.beginPath(); c.arc(bx + Math.cos(p.tt * 28) * 4, by - 7, 2.4, 0, TAU); c.fill();
      return;
    }
    var a = Math.atan2(p.vy, p.vx);
    c.save(); c.translate(p.x, p.y); c.rotate(a);
    if (p.kind === 'bullet') {
      c.strokeStyle = 'rgba(255,226,140,.95)'; c.lineWidth = 2.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-16, 0); c.lineTo(0, 0); c.stroke();
    } else if (p.kind === 'sniper') {
      c.strokeStyle = 'rgba(255,236,170,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-90, 0); c.lineTo(0, 0); c.stroke();
      c.strokeStyle = '#fff6d0'; c.lineWidth = 2.8; c.beginPath(); c.moveTo(-26, 0); c.lineTo(0, 0); c.stroke();
    } else if (p.kind === 'arrow') {
      c.strokeStyle = '#8a5a2b'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-12, 0); c.lineTo(8, 0); c.stroke();
      c.fillStyle = '#cfd6de'; c.beginPath(); c.moveTo(12, 0); c.lineTo(5, -3.4); c.lineTo(5, 3.4); c.closePath(); c.fill();
      c.fillStyle = '#e0483e'; c.beginPath(); c.moveTo(-13, 0); c.lineTo(-7, -3.6); c.lineTo(-7, 0); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-13, 0); c.lineTo(-7, 3.6); c.lineTo(-7, 0); c.closePath(); c.fill();
    } else if (p.kind === 'pilum') {
      c.strokeStyle = '#8a5a2b'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-15, 0); c.lineTo(10, 0); c.stroke();
      c.fillStyle = '#cfd6de'; c.beginPath(); c.moveTo(16, 0); c.lineTo(8, -3); c.lineTo(8, 3); c.closePath(); c.fill();
    } else if (p.kind === 'bone') {
      c.rotate(p.spin);
      c.fillStyle = '#efe9d8'; c.strokeStyle = '#6b6558'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(-5.8, -2.2); c.lineTo(5.8, -2.2); c.arcTo(8, -2.2, 8, 0, 2.2); c.arcTo(8, 2.2, 5.8, 2.2, 2.2); c.lineTo(-5.8, 2.2); c.arcTo(-8, 2.2, -8, 0, 2.2); c.arcTo(-8, -2.2, -5.8, -2.2, 2.2); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.arc(-8, -2, 2.2, 0, TAU); c.arc(-8, 2, 2.2, 0, TAU); c.arc(8, -2, 2.2, 0, TAU); c.arc(8, 2, 2.2, 0, TAU); c.fill(); c.stroke();
    } else if (p.kind === 'rock') {
      c.rotate(p.spin * 0.6);
      c.fillStyle = '#8f8c86'; c.strokeStyle = '#3f3d3a'; c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(-6, -3); c.lineTo(1, -6); c.lineTo(6, -1); c.lineTo(4, 5); c.lineTo(-3, 6); c.lineTo(-7, 1); c.closePath(); c.fill(); c.stroke();
    } else if (p.kind === 'shuriken') {
      c.rotate(p.spin * 2);
      c.fillStyle = '#c3cad4'; c.strokeStyle = '#22252b'; c.lineWidth = 1.5;
      c.beginPath();
      for (var i = 0; i < 8; i++) { var rr2 = i % 2 ? 3 : 9, aa = i * Math.PI / 4; c.lineTo(Math.cos(aa) * rr2, Math.sin(aa) * rr2); }
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#22252b'; c.beginPath(); c.arc(0, 0, 1.6, 0, TAU); c.fill();
    } else if (p.kind === 'orb') {
      c.rotate(0);
      var g = c.createRadialGradient(0, 0, 0, 0, 0, 15);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.35, 'rgba(190,120,255,.9)'); g.addColorStop(1, 'rgba(120,60,220,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.fill();
    }
    c.restore();
  }
  function drawParticle(c, p) {
    var a = clamp(p.life / p.max, 0, 1);
    c.globalAlpha = p.ring ? a * 0.85 : Math.min(1, a * 1.5);
    if (p.ring) { c.strokeStyle = p.color; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, Math.max(0.5, p.size), 0, TAU); c.stroke(); }
    else { c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, Math.max(0.4, p.size * (0.5 + 0.5 * a)), 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  }

  function draw() {
    if (!ctx) return;
    var c = ctx, i;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    if (fieldDirty) rebuildFieldLayer();
    c.save();
    if (shake > 0.3) c.translate(rnd(-1, 1) * shake * 0.5, rnd(-1, 1) * shake * 0.5);
    c.drawImage(fieldCanvas, 0, 0, W, H);
    for (i = 0; i < decals.length; i++) {
      var d = decals[i]; c.globalAlpha = d.a; c.fillStyle = d.color;
      c.beginPath(); c.ellipse(d.x, d.y, d.r, d.r * 0.62, 0, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    for (i = 0; i < peels.length; i++) drawPeel(c, peels[i]);
    for (i = 0; i < mines.length; i++) drawMine(c, mines[i]);
    for (i = 0; i < corpses.length; i++) {
      var cp = corpses[i]; c.globalAlpha = clamp(cp.ttl / 2.5, 0, 0.55); c.fillStyle = cp.zombie ? '#8fae84' : '#b9b3a6';
      c.beginPath(); c.ellipse(cp.x, cp.y + 2, cp.r * 0.72, cp.r * 0.34, cp.rot, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    var sorted = units.slice().sort(function (a, b) { return (a.y + a.r) - (b.y + b.r); });
    for (i = 0; i < sorted.length; i++) drawUnit(c, sorted[i]);
    for (i = 0; i < projectiles.length; i++) drawProjectile(c, projectiles[i]);
    for (i = 0; i < particles.length; i++) drawParticle(c, particles[i]);
    c.restore();
  }

  /* ------------------------------ tick & loop ------------------------------ */
  function tick(dt) {
    time += dt;
    if (pausedFlag) return;
    updateParticles(dt);
    if (holding || !battleOn || result) return;
    simTime += dt;
    gridBuild();
    tickUnits(dt);
    separate();
    tickProjectiles(dt);
    tickTerrain(dt);
    if (teams) tickRound(dt);
    if (result) return;
    var w = 0;
    for (var i = 0; i < units.length; i++) if (units[i].alive) units[w++] = units[i];
    units.length = w;
  }
  function frame(t) {
    if (!running) return;
    requestAnimationFrame(frame);
    var now = t / 1000, dt = lastT ? Math.min(0.06, now - lastT) : 0.016;
    lastT = now;
    frameMs += (dt * 1000 - frameMs) * 0.05;
    acc += dt;
    var guard = 0;
    while (acc >= STEP && guard < 4) { tick(STEP); acc -= STEP; guard++; }
    if (acc > 0.2) acc = 0;
    draw();
  }

  function doResize() {
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(240, Math.round(rect.width || window.innerWidth));
    var h = Math.max(240, Math.round(rect.height || window.innerHeight));
    var ndpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!W || !H) {
      W = w; H = h; dpr = ndpr;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      fieldCanvas = document.createElement('canvas'); fieldCanvas.width = canvas.width; fieldCanvas.height = canvas.height;
      fieldCtx = fieldCanvas.getContext('2d'); ctx = canvas.getContext('2d');
      fieldDirty = true; return;
    }
    if (w === W && h === H && ndpr === dpr) return;
    dpr = ndpr;
    var sx = w / W, sy = h / H, i;
    for (i = 0; i < units.length; i++) { units[i].x *= sx; units[i].y *= sy; }
    var flds = [walls, water, ice, lava];
    for (var f = 0; f < flds.length; f++) {
      var L = flds[f].list;
      for (i = 0; i < L.length; i++) { L[i].x *= sx; L[i].y *= sy; }
      flds[f].reindex();
    }
    for (i = 0; i < mines.length; i++) { mines[i].x *= sx; mines[i].y *= sy; }
    for (i = 0; i < peels.length; i++) { peels[i].x *= sx; peels[i].y *= sy; }
    for (i = 0; i < particles.length; i++) { particles[i].x *= sx; particles[i].y *= sy; }
    for (i = 0; i < decals.length; i++) { decals[i].x *= sx; decals[i].y *= sy; }
    for (i = 0; i < corpses.length; i++) { corpses[i].x *= sx; corpses[i].y *= sy; }
    for (i = 0; i < projectiles.length; i++) {
      var p = projectiles[i]; p.x *= sx; p.y *= sy; p.px *= sx; p.py *= sy;
      if (p.sx !== undefined) { p.sx *= sx; p.sy *= sy; }
      if (p.tx !== undefined) { p.tx *= sx; p.ty *= sy; }
    }
    W = w; H = h;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    fieldCanvas.width = canvas.width; fieldCanvas.height = canvas.height;
    fieldDirty = true;
  }

  function counts() {
    var m = {}, i, u, k;
    for (i = 0; i < units.length; i++) {
      u = units[i]; if (!u.alive || u.prop) continue;
      k = countKey(u); if (!k) continue;
      m[k] = (m[k] || 0) + 1;
    }
    var out = [];
    for (i = 0; i < COUNT_DEFS.length; i++) {
      k = COUNT_DEFS[i].key;
      if (m[k] > 0) out.push({ key: k, name: COUNT_DEFS[i].name, icon: COUNT_DEFS[i].icon, count: m[k], idx: i });
    }
    out.sort(function (a, b) { return b.count - a.count || a.idx - b.idx; });
    return out;
  }

  function battleStatus() {
    var alive = 0, seen = {}, factions = [];
    for (var i = 0; i < units.length; i++) {
      var u = units[i];
      if (!u.alive || u.prop) continue;
      alive++;
      var k = (teams && u.team >= 0) ? String(u.team) : String(u.faction);
      if (!seen[k]) { seen[k] = 1; factions.push(k); }
    }
    return { alive: alive, factions: factions };
  }

  /* ------------------------------ public API ------------------------------ */
  var api = {
    resize: doResize,
    selectTool: function (id) { if (UNITS[id]) { currentTool = id; erasing = false; } },
    setEraser: function (on) { erasing = !!on; },
    isErasing: function () { return erasing; },
    toolId: function () { return currentTool; },
    setPaused: function (on) { pausedFlag = !!on; },
    togglePaused: function () { pausedFlag = !pausedFlag; return pausedFlag; },
    isPaused: function () { return pausedFlag; },
    setTeams: function (on) {
      on = !!on; if (on === teams) return teams;
      if (on) { teams = true; clearAll(); holding = true; battleOn = false; resetRoundStats(false); }
      else {
        teams = false; holding = false; battleOn = true; result = null; lastSummary = null;
        for (var i = 0; i < units.length; i++) {
          var u = units[i]; if (u.prop) continue;
          var q = UNITS[u.type];
          u.faction = (u.zombie || q.undead) ? 'undead' : (q.faction || u.type);
          u.team = -1; u.target = null; u.retarget = 0;
        }
        simTime = 0;
      }
      return teams;
    },
    isTeams: function () { return teams; },
    isHolding: function () { return holding; },
    startRound: function () {
      if (!teams || !holding) return false;
      holding = false; result = null; battleOn = true;
      resetRoundStats(true);
      SFX.play('start');
      return true;
    },
    clear: function () { clearField(); SFX.play('ui'); },
    newBattle: clearField,
    toggleSound: function () { muted = !muted; SFX.setEnabled(!muted); return muted; },
    setMuted: function (v) { muted = !!v; SFX.setEnabled(!muted); },
    isMuted: function () { return muted; },
    beginPaint: beginPaint,
    movePaint: movePaint,
    endPaint: endPaint,
    stepOnce: function () {
      if (!pausedFlag) return;
      pausedFlag = false; tick(STEP); pausedFlag = true; draw();
    },
    counts: counts,
    teamCounts: teamCounts,
    battleStatus: battleStatus,
    addUnit: function (type, x, y, team, opts) { return addUnit(type, x, y, team === undefined ? -1 : team, opts); },
    report: function () { return lastSummary; },
    result: function () { return result; },
    simTime: function () { return simTime; },
    unitCount: function () { return units.length; },
    advance: function (seconds) {
      var was = pausedFlag; pausedFlag = false;
      var n = Math.max(1, Math.round(seconds / STEP));
      for (var i = 0; i < n && !result; i++) tick(STEP);
      pausedFlag = was; draw();
    },
    stats: function () { return 'fps ' + Math.round(1000 / Math.max(1, frameMs)) + '  units ' + units.length + '  t ' + simTime.toFixed(1); },
    _debug: function () { return { units: units, projectiles: projectiles, particles: particles, walls: walls.list, water: water.list, ice: ice.list, lava: lava.list, mines: mines, peels: peels, W: W, H: H }; },
    start: function () { if (!running) { running = true; lastT = 0; requestAnimationFrame(frame); } },
    stop: function () { running = false; }
  };

  window.BD_ENGINE = {
    create: function (cv, opts) {
      canvas = cv; opts = opts || {};
      if (opts.tool && UNITS[opts.tool]) currentTool = opts.tool;
      doResize();
      window.addEventListener('resize', doResize);
      running = true; lastT = 0;
      requestAnimationFrame(frame);
      window.BD_ENGINE_API = api;
      return api;
    }
  };
})();
