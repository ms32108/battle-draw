/* Battle Draw v2 – UI wiring, input handling and toolbar */
(function () {
  'use strict';

  var E = window.BD_ENGINE, SPR = window.BD_SPRITES, DATA = window.BD_DATA, SFX = window.BD_AUDIO;
  var canvas = document.getElementById('game');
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
  var btnStart = document.getElementById('btnStart');
  var resultEl = document.getElementById('result');
  var rTitleEl = document.getElementById('rTitle');
  var rBodyEl = document.getElementById('rBody');
  var btnNewBattle = document.getElementById('btnNewBattle');

  var engine = null;
  var viewW = 0, viewH = 0;
  var paused = false, eraser = false;
  var curCat = 'army', curBrush = 'soldier';
  var pointerId = null, dragging = false;
  var clearArmed = false, clearTimer = null;
  var toastTimer = null;
  var hintDismissed = false;
  var hadBattle = false, battleOver = false;
  var resultShown = false;
  var scoreTimer = 0, resizePending = false;
  var PAINT_RAD = 16, ERASE_RAD = 26;

  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function load(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }

  /* ------------------------------------------------------------------ */
  /* sizing                                                              */
  /* ------------------------------------------------------------------ */
  function applySize() {
    resizePending = false;
    var rect = fieldEl.getBoundingClientRect();
    viewW = Math.max(1, Math.round(rect.width));
    viewH = Math.max(1, Math.round(rect.height));
    if (engine) engine.resize();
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
      b.innerHTML = '<span class="dot" style="background:' + (c.color || '#888') + '"></span>' + c.name;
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
      if (!def || def.cat !== curCat || def.hidden) return;
      var b = document.createElement('button');
      b.className = 'brush' + (id === curBrush && !eraser ? ' sel' : '');
      b.type = 'button';
      b.dataset.id = id;
      b.setAttribute('aria-label', def.name);
      var cv = document.createElement('canvas');
      cv.width = 96; cv.height = 96;
      var lab = document.createElement('span');
      lab.className = 'bl'; lab.textContent = def.name;
      b.appendChild(cv); b.appendChild(lab);
      if (def.kind === 'terrain') {
        var tag = document.createElement('span');
        tag.className = 'tag'; tag.textContent = 'T';
        b.appendChild(tag);
      }
      SPR.drawIcon(cv, id);
      b.addEventListener('click', function () { selectBrush(id); });
      brushesEl.appendChild(b);
    });
    brushesEl.classList.toggle('eraser', eraser);
  }

  function selectBrush(id) {
    if (!DATA.UNITS[id]) return;
    curBrush = id;
    eraser = false;
    engine.selectTool(id);
    engine.setEraser(false);
    btnErase.classList.remove('on');
    brushesEl.classList.remove('eraser');
    SFX.unlock(); SFX.play('click');
    hideHint();
    var nodes = brushesEl.querySelectorAll('.brush');
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.toggle('sel', nodes[i].dataset.id === id);
  }

  function toggleEraser() {
    eraser = !eraser;
    engine.setEraser(eraser);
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

  function showHint(html) {
    hintEl.innerHTML = html;
    hintEl.classList.remove('hide');
  }
  function hideHint() {
    if (hintDismissed) { hintEl.classList.add('hide'); return; }
    hintDismissed = true;
    hintEl.classList.add('hide');
    store('bd_hint', '1');
  }

  /* ------------------------------------------------------------------ */
  /* top bar actions                                                     */
  /* ------------------------------------------------------------------ */
  function setPaused(v) {
    paused = !!v;
    engine.setPaused(paused);
    btnPause.classList.toggle('on', paused);
    pausedEl.classList.toggle('show', paused);
    btnPause.setAttribute('aria-label', paused ? 'Play' : 'Pause');
  }
  function toggleSound() {
    var on = !SFX.isEnabled();
    SFX.setEnabled(on);
    engine.setMuted(!on);
    if (on) SFX.unlock();
    SFX.sync();
    store('bd_sound', on ? '1' : '0');
    document.body.classList.toggle('sound-off', !on);
    if (on) { SFX.play('click'); }
    toast(on ? 'Sound on' : 'Sound muted');
  }
  function hideResult() {
    resultShown = false;
    resultEl.classList.remove('show');
  }
  function toggleTeam() {
    var on = !engine.isTeams();
    engine.setTeams(on);
    hadBattle = false; battleOver = false;
    hideResult();
    btnTeam.classList.toggle('on', on);
    SFX.unlock(); SFX.play('ui');
    if (on) {
      showHint('Team battle — draw <b>RED on the left</b>, <b>BLUE on the right</b>, then hit <b>Start Battle</b>!');
      toast('Team battle: draw both sides, then Start Battle');
    } else {
      hideHint();
      toast('Free-for-all: every kind fights the others');
    }
    updateScore();
  }
  function disarmClear() {
    clearArmed = false;
    btnClear.classList.remove('armed');
    btnClear.querySelector('span').textContent = 'Clear';
    if (clearTimer) { clearTimeout(clearTimer); clearTimer = null; }
  }
  function doClear(silent) {
    engine.clear();
    hadBattle = false; battleOver = false;
    hideResult();
    disarmClear();
    if (engine.isTeams()) {
      showHint('Draw <b>RED on the left</b> and <b>BLUE on the right</b>, then tap <b>Start Battle</b>!');
    }
    if (!silent) {
      SFX.play('erase');
      toast('Battlefield cleared — draw a new army!');
    }
    updateScore();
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
      doClear(false);
    }
  }
  function onStart() {
    if (!engine.isTeams() || !engine.isHolding()) return;
    var tc = engine.teamCounts();
    if (tc[0] + tc[1] === 0) {
      toast('Draw some units first!');
      return;
    }
    SFX.unlock();
    engine.startRound();
    hideHint();
    hadBattle = false; battleOver = false; hideResult();
    updateScore();
  }

  btnPause.addEventListener('click', function () { SFX.unlock(); setPaused(!paused); SFX.play('click'); });
  btnSound.addEventListener('click', toggleSound);
  btnErase.addEventListener('click', toggleEraser);
  btnTeam.addEventListener('click', toggleTeam);
  btnClear.addEventListener('click', onClear);
  btnStart.addEventListener('click', onStart);
  btnNewBattle.addEventListener('click', function () { SFX.unlock(); doClear(true); SFX.play('ui'); });

  window.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    var k = e.key;
    if (e.code === 'Space') { e.preventDefault(); setPaused(!paused); }
    else if (k === 'm' || k === 'M') { toggleSound(); }
    else if (k === 'e' || k === 'E') { toggleEraser(); }
    else if (k === 't' || k === 'T') { toggleTeam(); }
    else if (k === 'c' || k === 'C') { doClear(true); toast('Battlefield cleared'); SFX.play('erase'); }
    else if (k >= '1' && k <= '4') {
      var c = DATA.CATS[parseInt(k, 10) - 1];
      if (c) { curCat = c.id; buildTabs(); buildBrushes(); }
    }
  });

  /* ------------------------------------------------------------------ */
  /* painting                                                            */
  /* ------------------------------------------------------------------ */
  function clampToField(p) {
    return { x: Math.min(viewW - 4, Math.max(4, p.x)), y: Math.min(viewH - 4, Math.max(4, p.y)) };
  }
  function paintRadius() {
    return eraser ? ERASE_RAD : PAINT_RAD;
  }
  function doPaint(x, y) {
    if (x < 0 || y < 0 || x > viewW || y > viewH) return;
    hideHint();
    engine.beginPaint(x, y, paintRadius());
  }
  function paintAt(x, y) {
    if (eraser) {
      engine.beginPaint(x, y, ERASE_RAD);
      engine.endPaint();
    } else {
      engine.beginPaint(x, y, PAINT_RAD);
      engine.endPaint();
    }
    hideHint();
    updateScore();
  }
  function clientPos(clientX, clientY) {
    var r = canvas.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  }
  function startStroke(id, clientX, clientY) {
    SFX.unlock();
    pointerId = id;
    dragging = true;
    var p = clampToField(clientPos(clientX, clientY));
    doPaint(p.x, p.y);
  }
  function moveStroke(id, clientX, clientY) {
    if (pointerId === null || id !== pointerId || !dragging) return;
    var p = clampToField(clientPos(clientX, clientY));
    engine.movePaint(p.x, p.y, paintRadius());
  }
  function endStroke(id) {
    if (pointerId === null) return;
    if (id !== undefined && id !== pointerId) return;
    engine.endPaint();
    pointerId = null; dragging = false;
    updateScore();
  }

  if (window.PointerEvent) {
    canvas.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      startStroke(e.pointerId, e.clientX, e.clientY);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (pointerId === null || e.pointerId !== pointerId || !dragging) return;
      e.preventDefault();
      moveStroke(e.pointerId, e.clientX, e.clientY);
    });
    canvas.addEventListener('pointerup', function (e) { endStroke(e.pointerId); });
    canvas.addEventListener('pointercancel', function (e) { endStroke(e.pointerId); });
  } else {
    /* Fallback for older Android WebViews without Pointer Events */
    canvas.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      e.preventDefault();
      startStroke('mouse', e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', function (e) { moveStroke('mouse', e.clientX, e.clientY); });
    window.addEventListener('mouseup', function () { endStroke('mouse'); });
    function findTouch(list, id) {
      for (var i = 0; i < list.length; i++) if (list[i].identifier === id) return list[i];
      return null;
    }
    canvas.addEventListener('touchstart', function (e) {
      if (e.changedTouches.length === 0) return;
      e.preventDefault();
      var t = e.changedTouches[0];
      startStroke(t.identifier, t.clientX, t.clientY);
    }, { passive: false });
    canvas.addEventListener('touchmove', function (e) {
      e.preventDefault();
      var t = findTouch(e.changedTouches, pointerId);
      if (t) moveStroke(pointerId, t.clientX, t.clientY);
    }, { passive: false });
    canvas.addEventListener('touchend', function (e) { endStroke(pointerId); });
    canvas.addEventListener('touchcancel', function () { endStroke(pointerId); });
  }
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); });

  /* ------------------------------------------------------------------ */
  /* battle state / report                                               */
  /* ------------------------------------------------------------------ */
  function unitDisplay(key) {
    if (!key) return '';
    if (key.indexOf('zombie:') === 0) {
      var zu = DATA.UNITS[key.slice(7)];
      return 'Zombie ' + (zu ? zu.name : key.slice(7));
    }
    var u = DATA.UNITS[key];
    return u ? u.name : key;
  }

  function renderResult(res, sum) {
    var win = res === 'left' ? 'RED TEAM WINS!' : res === 'right' ? 'BLUE TEAM WINS!' : 'DRAW!';
    rTitleEl.textContent = win;
    rTitleEl.className = res === 'left' ? 'red' : res === 'right' ? 'blue' : '';
    if (!sum) { rBodyEl.innerHTML = ''; return; }
    var dur = Math.max(0, Math.round(sum.duration || 0));
    var clock = Math.floor(dur / 60) + ':' + ('0' + (dur % 60)).slice(-2);
    var html = '<div class="r-sub">' + (sum.outcome || 'Battle over') + ' &middot; ' + clock + '</div>';
    html += '<div class="r-cols">';
    var names = ['Red team', 'Blue team'], cls = ['red', 'blue'];
    for (var t = 0; t < 2; t++) {
      var rows = (sum.rows && sum.rows[t]) || [];
      html += '<div class="r-col ' + cls[t] + '"><b>' + names[t] + '</b><ul>';
      if (!rows.length) html += '<li>&mdash;</li>';
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        html += '<li>' + unitDisplay(r.type) + '<span>' + r.from + '&rarr;' + r.to + '</span></li>';
      }
      html += '</ul></div>';
    }
    html += '</div>';
    var hl = sum.highlights || [];
    for (var h = 0; h < hl.length; h++) {
      html += '<div class="r-hl">&#9733; <b>' + hl[h].label + '</b>: ' + hl[h].text + '</div>';
    }
    rBodyEl.innerHTML = html;
  }

  function checkResult() {
    var res = engine.result();
    if (res) {
      if (!resultShown) {
        resultShown = true;
        renderResult(res, engine.report());
        resultEl.classList.add('show');
        hideHint();
      }
      return true;
    }
    if (resultShown) hideResult();
    return false;
  }

  function checkBattle() {
    if (checkResult()) return;
    if (engine.isTeams()) return;
    var st = engine.battleStatus();
    if (st.factions.length >= 2) { hadBattle = true; battleOver = false; return; }
    if (st.alive === 0) { hadBattle = false; battleOver = false; return; }
    if (hadBattle && !battleOver) {
      battleOver = true; hadBattle = false;
      var id = String(st.factions[0]);
      var nm = (DATA.FACTION_NAMES && DATA.FACTION_NAMES[id]) || (DATA.PLURAL && DATA.PLURAL[id]) ||
        (DATA.UNITS[id] ? DATA.UNITS[id].name : id);
      toast(nm.toUpperCase() + ' WIN!', 2800);
      SFX.play('win');
    }
  }

  function updateScore() {
    if (!engine) return;
    var tc = engine.teamCounts();
    if (engine.isTeams()) {
      scoreEl.innerHTML = '<b class="sr">' + tc[0] + '</b><i>vs</i><b class="sb">' + tc[1] + '</b>';
    } else {
      var list = engine.counts(), total = 0;
      for (var i = 0; i < list.length; i++) total += list[i].count;
      scoreEl.innerHTML = '<b>' + total + '</b>' + (total === 1 ? ' unit' : ' units');
    }
    var showStart = engine.isTeams() && engine.isHolding();
    btnStart.classList.toggle('show', showStart);
    checkBattle();
  }

  var lastFrame = 0;
  function uiLoop(now) {
    if (!lastFrame) lastFrame = now;
    var dt = Math.min(0.05, Math.max(0.0001, (now - lastFrame) / 1000));
    lastFrame = now;
    scoreTimer -= dt;
    if (scoreTimer <= 0) { scoreTimer = 0.15; updateScore(); }
    requestAnimationFrame(uiLoop);
  }

  /* ------------------------------------------------------------------ */
  /* boot                                                                */
  /* ------------------------------------------------------------------ */
  function spawnDemo() {
    var W = viewW, H = viewH;
    function put(id, fx, fy, team) { engine.addUnit(id, Math.round(W * fx), Math.round(H * fy), team); }
    /* Red army (left) */
    put('soldier', 0.14, 0.36, 0);
    put('soldier', 0.14, 0.56, 0);
    put('soldier', 0.14, 0.74, 0);
    put('roman', 0.20, 0.46, 0);
    put('archer', 0.11, 0.24, 0);
    put('archer', 0.11, 0.82, 0);
    put('cavalry', 0.23, 0.68, 0);
    put('mage', 0.10, 0.66, 0);
    /* Blue army (right) */
    put('zombie', 0.80, 0.28, 1);
    put('zombie', 0.80, 0.45, 1);
    put('zombie', 0.80, 0.62, 1);
    put('zombie', 0.80, 0.79, 1);
    put('archer', 0.87, 0.36, 1);
    put('boar', 0.87, 0.66, 1);
    put('giant', 0.91, 0.84, 1);
    put('dragon', 0.90, 0.18, 1);
    /* Scenery */
    put('tree', 0.49, 0.16, -1);
    put('tree', 0.52, 0.86, -1);
  }

  function boot() {
    var snd = load('bd_sound', '1') !== '0';
    SFX.setEnabled(snd);

    engine = E.create(canvas, { tool: curBrush });
    engine.setMuted(!snd);
    SFX.sync();
    document.body.classList.toggle('sound-off', !snd);
    if (load('bd_hint', '0') === '1') { hintDismissed = true; hintEl.classList.add('hide'); }

    applySize();
    engine.setTeams(true);
    spawnDemo();
    engine.startRound();
    engine.setPaused(false);

    btnTeam.classList.add('on');
    buildTabs();
    buildBrushes();
    updateScore();

    var unlock = function () { SFX.unlock(); };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);

    requestAnimationFrame(uiLoop);
  }

  /* test hooks */
  window.BD_UI = {
    selectBrush: selectBrush,
    paintAt: paintAt,
    setPaused: setPaused,
    toggleTeam: toggleTeam,
    toggleEraser: toggleEraser,
    toggleSound: toggleSound,
    startBattle: onStart,
    clearNow: function () { doClear(true); },
    setCategory: function (cat) { curCat = cat; buildTabs(); buildBrushes(); },
    getState: function () {
      var tc = engine.teamCounts(), list = engine.counts(), total = 0;
      for (var i = 0; i < list.length; i++) total += list[i].count;
      return {
        paused: paused, eraser: eraser, curBrush: curBrush, curCat: curCat,
        teamMode: engine.isTeams(), holding: engine.isHolding(),
        viewW: viewW, viewH: viewH,
        counts: { teamMode: engine.isTeams(), red: tc[0], blue: tc[1], total: total, list: list },
        result: engine.result(),
        startVisible: btnStart.classList.contains('show')
      };
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
