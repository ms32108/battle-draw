/* Battle Draw – UI wiring, input handling and main loop */
(function () {
  'use strict';

  var E = window.BD_ENGINE, SPR = window.BD_SPRITES, DATA = window.BD_DATA, SFX = window.BD_AUDIO;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d', { alpha: false });
  var fieldEl = document.getElementById('field');
  var tabsEl = document.getElementById('tabs');
  var brushesEl = document.getElementById('brushes');
  var scoreEl = document.getElementById('score');
  var hintEl = document.getElementById('hint');
  var toastEl = document.getElementById('toast');
  var pausedEl = document.getElementById('paused');
  var btnPause = document.getElementById('btnPause');
  var btnSound = document.getElementById('btnSound');
  var btnErase = document.getElementById('btnErase');
  var btnTeam = document.getElementById('btnTeam');
  var btnClear = document.getElementById('btnClear');

  var viewW = 0, viewH = 0, dpr = 1;
  var paused = false, eraser = false;
  var curCat = 'army', curBrush = 'soldier';
  var pointerId = null, lastPaint = null, dragging = false;
  var hover = null, hoverType = 'mouse';
  var clearArmed = false, clearTimer = null;
  var toastTimer = null;
  var hintDismissed = false;
  var hadBattle = false, battleOver = false;
  var lastT = 0, scoreTimer = 0, resizePending = false;

  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function load(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }

  /* ------------------------------------------------------------------ */
  /* sizing                                                              */
  /* ------------------------------------------------------------------ */
  function applySize() {
    resizePending = false;
    var rect = fieldEl.getBoundingClientRect();
    var w = Math.max(1, Math.round(rect.width)), h = Math.max(1, Math.round(rect.height));
    var ndpr = Math.min(2, window.devicePixelRatio || 1);
    dpr = ndpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    if (viewW === 0) {
      viewW = w; viewH = h;
      E.resetWorld(w, h);
      E.loadDemo();
    } else if (w !== viewW || h !== viewH) {
      viewW = w; viewH = h;
      E.resize(w, h);
    }
  }
  function scheduleResize() {
    if (resizePending) return;
    resizePending = true;
    requestAnimationFrame(applySize);
  }
  window.addEventListener('resize', scheduleResize);
  window.addEventListener('orientationchange', function () { setTimeout(scheduleResize, 120); });
  if (window.ResizeObserver) new ResizeObserver(scheduleResize).observe(fieldEl);

  /* ------------------------------------------------------------------ */
  /* toolbar                                                             */
  /* ------------------------------------------------------------------ */
  function buildTabs() {
    tabsEl.innerHTML = '';
    DATA.CATS.forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'tab' + (c.id === curCat ? ' sel' : '');
      b.type = 'button';
      b.innerHTML = '<span class="dot" style="background:' + c.color + '"></span>' + c.name;
      b.addEventListener('click', function () {
        if (curCat === c.id) return;
        curCat = c.id; SFX.unlock(); SFX.play('ui');
        buildTabs(); buildBrushes();
        hideHint();
      });
      tabsEl.appendChild(b);
    });
  }

  function buildBrushes() {
    brushesEl.innerHTML = '';
    DATA.ORDER.forEach(function (id) {
      var def = DATA.UNITS[id];
      if (def.cat !== curCat) return;
      var b = document.createElement('button');
      b.className = 'brush' + (id === curBrush && !eraser ? ' sel' : '');
      b.type = 'button';
      b.dataset.id = id;
      b.setAttribute('aria-label', def.name);
      var cv = document.createElement('canvas');
      var lab = document.createElement('span');
      lab.className = 'bl'; lab.textContent = def.name;
      b.appendChild(cv); b.appendChild(lab);
      if (def.kind === 'terrain') {
        var tag = document.createElement('span');
        tag.className = 'tag'; tag.textContent = 'T';
        b.appendChild(tag);
      }
      SPR.drawIcon(cv, def);
      b.addEventListener('click', function () { selectBrush(id); });
      brushesEl.appendChild(b);
    });
    brushesEl.classList.toggle('eraser', eraser);
  }

  function selectBrush(id) {
    if (!DATA.UNITS[id]) return;
    curBrush = id;
    eraser = false;
    btnErase.classList.remove('on');
    brushesEl.classList.remove('eraser');
    SFX.unlock(); SFX.play('click');
    hideHint();
    var nodes = brushesEl.querySelectorAll('.brush');
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.toggle('sel', nodes[i].dataset.id === id);
  }

  function toggleEraser() {
    eraser = !eraser;
    btnErase.classList.toggle('on', eraser);
    brushesEl.classList.toggle('eraser', eraser);
    SFX.unlock(); SFX.play('ui');
    hideHint();
    if (eraser) toast('Eraser — drag over units or terrain to remove');
  }

  function toast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 1700);
  }

  function hideHint() {
    if (hintDismissed) return;
    hintDismissed = true;
    hintEl.classList.add('hide');
    store('bd_hint', '1');
  }

  /* ------------------------------------------------------------------ */
  /* top bar actions                                                     */
  /* ------------------------------------------------------------------ */
  function setPaused(v) {
    paused = !!v;
    btnPause.classList.toggle('on', paused);
    pausedEl.classList.toggle('show', paused);
    btnPause.setAttribute('aria-label', paused ? 'Play' : 'Pause');
  }
  function toggleSound() {
    var on = !SFX.isEnabled();
    SFX.setEnabled(on);
    if (on) SFX.unlock();
    SFX.sync();
    store('bd_sound', on ? '1' : '0');
    document.body.classList.toggle('sound-off', !on);
    if (on) { SFX.play('click'); }
    toast(on ? 'Sound on' : 'Sound muted');
  }
  function toggleTeam() {
    var on = !E.isTeamMode();
    E.setTeamMode(on);
    hadBattle = false; battleOver = false;
    btnTeam.classList.toggle('on', on);
    SFX.unlock(); SFX.play('ui');
    toast(on ? 'Team battle: RED vs BLUE (left vs right)' : 'Free-for-all: every kind fights the others');
    updateScore();
  }
  function disarmClear() {
    clearArmed = false;
    btnClear.classList.remove('armed');
    btnClear.querySelector('span').textContent = 'Clear';
    if (clearTimer) { clearTimeout(clearTimer); clearTimer = null; }
  }
  function onClear() {
    SFX.unlock();
    if (!clearArmed) {
      clearArmed = true;
      btnClear.classList.add('armed');
      btnClear.querySelector('span').textContent = 'Sure?';
      SFX.play('ui');
      clearTimer = setTimeout(disarmClear, 2600);
    } else {
      disarmClear();
      E.clearAll();
      hadBattle = false; battleOver = false;
      SFX.play('erase');
      toast('Battlefield cleared — draw a new army!');
    }
  }

  btnPause.addEventListener('click', function () { SFX.unlock(); setPaused(!paused); SFX.play('click'); });
  btnSound.addEventListener('click', toggleSound);
  btnErase.addEventListener('click', toggleEraser);
  btnTeam.addEventListener('click', toggleTeam);
  btnClear.addEventListener('click', onClear);

  window.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    var k = e.key;
    if (e.code === 'Space') { e.preventDefault(); setPaused(!paused); }
    else if (k === 'm' || k === 'M') { toggleSound(); }
    else if (k === 'e' || k === 'E') { toggleEraser(); }
    else if (k === 't' || k === 'T') { toggleTeam(); }
    else if (k === 'c' || k === 'C') { E.clearAll(); disarmClear(); hadBattle = false; battleOver = false; toast('Battlefield cleared'); SFX.play('erase'); }
    else if (k >= '1' && k <= '4') {
      var c = DATA.CATS[parseInt(k, 10) - 1];
      if (c) { curCat = c.id; buildTabs(); buildBrushes(); }
    }
  });

  /* ------------------------------------------------------------------ */
  /* painting                                                            */
  /* ------------------------------------------------------------------ */
  function spacingFor(id) {
    var def = DATA.UNITS[id];
    if (def.space) return def.space;
    if (def.kind === 'terrain') return Math.max(24, def.r * 1.25);
    return Math.max(24, def.r * 2.1);
  }
  function clampToField(p) {
    return { x: Math.min(viewW - 4, Math.max(4, p.x)), y: Math.min(viewH - 4, Math.max(4, p.y)) };
  }
  function paintAt(x, y) {
    if (x < 0 || y < 0 || x > viewW || y > viewH) return;
    hideHint();
    if (eraser) {
      E.eraseAt(x, y, 30);
      return;
    }
    var def = DATA.UNITS[curBrush];
    if (!def) return;
    if (def.kind === 'unit') {
      var u = E.addUnit(curBrush, x, y);
      if (!u) { toast('Army is full! Clear some space first.'); return; }
      var col;
      if (E.isTeamMode()) col = E.getTeamColor(x < viewW / 2 ? 0 : 1);
      E.sparkAt(x, y, col);
      SFX.unlock(); SFX.play('spawn');
    } else {
      var t = E.addTerrain(curBrush, x, y);
      if (!t) { toast('Terrain is full!'); return; }
      E.sparkAt(x, y, 'rgba(80,60,40,.5)');
      SFX.unlock(); SFX.play('spawn');
    }
    checkBattle();
  }

  function eventPos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    SFX.unlock();
    pointerId = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    var p = clampToField(eventPos(e));
    lastPaint = p; dragging = true;
    if (e.pointerType === 'mouse') { hover = p; hoverType = 'mouse'; }
    paintAt(p.x, p.y);
  });

  canvas.addEventListener('pointermove', function (e) {
    var p = eventPos(e);
    if (e.pointerType === 'mouse') { hover = p; hoverType = 'mouse'; }
    if (pointerId === null || e.pointerId !== pointerId || !dragging) return;
    e.preventDefault();
    p = clampToField(p);
    var sp = eraser ? 18 : spacingFor(curBrush);
    var dx = p.x - lastPaint.x, dy = p.y - lastPaint.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist >= sp) {
      var steps = Math.floor(dist / sp);
      for (var i = 1; i <= steps; i++) {
        var t = i * sp / dist;
        paintAt(lastPaint.x + dx * t, lastPaint.y + dy * t);
      }
      lastPaint = p;
    }
  });

  function endPointer(e) {
    if (pointerId === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== pointerId) return;
    pointerId = null; dragging = false; lastPaint = null;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', function (e) {
    if (e.pointerType === 'mouse' && pointerId === null) hover = null;
  });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); });

  /* ------------------------------------------------------------------ */
  /* loop                                                                */
  /* ------------------------------------------------------------------ */
  var PLURAL = { wolf: 'WOLVES', cavalry: 'CAVALRY', ghost: 'GHOSTS' };
  function checkBattle() {
    var st = E.battleStatus();
    if (st.factions.length >= 2) { hadBattle = true; battleOver = false; return; }
    if (st.alive === 0) { hadBattle = false; battleOver = false; return; }
    if (hadBattle && !battleOver) {
      battleOver = true; hadBattle = false;
      var msg;
      if (E.isTeamMode()) {
        msg = (String(st.factions[0]) === '0' ? 'RED TEAM' : 'BLUE TEAM') + ' WINS!';
      } else {
        var id = String(st.factions[0]);
        var def = DATA.UNITS[id];
        var nm = PLURAL[id] || (def ? def.name.toUpperCase() + 'S' : id.toUpperCase());
        msg = nm + ' WIN!';
      }
      toast(msg, 2800);
      SFX.play('win');
    }
  }
  function updateScore() {
    var c = E.counts();
    if (c.teamMode) {
      scoreEl.innerHTML = '<b class="sr">' + c.red + '</b><i>vs</i><b class="sb">' + c.blue + '</b>';
    } else {
      scoreEl.innerHTML = '<b>' + c.total + '</b>' + (c.total === 1 ? ' unit' : ' units');
    }
    checkBattle();
  }

  function drawHover() {
    if (!hover || hoverType !== 'mouse' || dragging) return;
    if (hover.x < 0 || hover.y < 0 || hover.x > viewW || hover.y > viewH) return;
    var rad;
    if (eraser) rad = 30;
    else {
      var def = DATA.UNITS[curBrush];
      rad = def ? (def.kind === 'terrain' ? def.r * 0.95 : Math.max(12, def.r * 1.15)) : 14;
    }
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(hover.x, hover.y, rad, rad * 0.86, 0, 0, Math.PI * 2);
    ctx.fillStyle = eraser ? 'rgba(224,84,75,.12)' : 'rgba(255,208,68,.16)';
    ctx.fill();
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = eraser ? 'rgba(165,48,42,.7)' : 'rgba(43,37,32,.5)';
    ctx.stroke();
    ctx.restore();
  }

  function frame(now) {
    if (!lastT) lastT = now;
    var dt = Math.min(0.05, Math.max(0.0001, (now - lastT) / 1000));
    lastT = now;
    if (!paused) E.update(dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    E.render(ctx);
    drawHover();
    scoreTimer -= dt;
    if (scoreTimer <= 0) { scoreTimer = 0.2; updateScore(); }
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ */
  /* boot                                                                */
  /* ------------------------------------------------------------------ */
  function boot() {
    // restore prefs
    var snd = load('bd_sound', '1') !== '0';
    SFX.setEnabled(snd); SFX.sync();
    document.body.classList.toggle('sound-off', !snd);
    if (load('bd_hint', '0') === '1') { hintDismissed = true; hintEl.classList.add('hide'); }

    applySize();
    btnTeam.classList.toggle('on', E.isTeamMode());
    buildTabs();
    buildBrushes();
    updateScore();

    // first user gesture unlocks WebAudio
    var unlock = function () { SFX.unlock(); };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);

    requestAnimationFrame(frame);
  }

  /* test hooks */
  window.BD_UI = {
    selectBrush: selectBrush,
    paintAt: paintAt,
    setPaused: setPaused,
    toggleTeam: toggleTeam,
    toggleEraser: toggleEraser,
    toggleSound: toggleSound,
    clearNow: function () { E.clearAll(); hadBattle = false; battleOver = false; },
    setCategory: function (cat) { curCat = cat; buildTabs(); buildBrushes(); },
    getState: function () {
      return { paused: paused, eraser: eraser, curBrush: curBrush, curCat: curCat, teamMode: E.isTeamMode(), viewW: viewW, viewH: viewH, counts: E.counts() };
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
