// Final sanity checks: initial state, Teams button state, FFA win toast, logs.
import { launch } from './cdp.mjs';
const url = 'file://' + process.cwd() + '/build/index.html';
const b = await launch({ width: 412, height: 915, url });
try {
  await b.sleep(700);
  const init = await b.eval(`JSON.stringify({ state: BD_UI.getState(), teamBtnOn: document.getElementById('btnTeam').classList.contains('on'), tabSel: document.querySelector('.tab.sel').textContent.trim(), brushes: document.querySelectorAll('.brush').length })`);
  console.log('INIT', init);

  // FFA duel: 2 soldiers vs 1 zombie placed via API, fast-forward -> expect "SOLDIERS WIN!"
  const win = await b.eval(`(() => {
    const U = BD_UI, E = BD_ENGINE_API;
    U.setPaused(true);
    U.clearNow();
    if (E.isTeams()) U.toggleTeam();
    const W = U.getState().viewW, H = U.getState().viewH;
    U.setCategory('army'); U.selectBrush('soldier');
    U.paintAt(W*0.3, H*0.5); U.paintAt(W*0.3, H*0.6);
    U.selectBrush('zombie'); U.paintAt(W*0.6, H*0.5);
    E.advance(20);
    return JSON.stringify({ status: E.battleStatus(), counts: E.counts() });
  })()`);
  console.log('SIM', win);
  await b.sleep(600);
  const toast = await b.eval(`document.getElementById('toast').textContent + ' | shown=' + document.getElementById('toast').classList.contains('show')`);
  console.log('TOAST', toast);

  // Team battle: deploy two sides, start, fast-forward -> battle report card.
  const team = await b.eval(`(() => {
    const U = BD_UI, E = BD_ENGINE_API;
    if (!E.isTeams()) U.toggleTeam();
    U.clearNow();
    const W = U.getState().viewW, H = U.getState().viewH;
    U.selectBrush('soldier'); U.paintAt(W*0.3, H*0.5); U.paintAt(W*0.3, H*0.6);
    U.selectBrush('zombie'); U.paintAt(W*0.7, H*0.5);
    const startBefore = U.getState().startVisible;
    U.startBattle();
    E.advance(20);
    return JSON.stringify({ startBefore, result: E.result(), teamMode: E.isTeams(), report: E.report() && { outcome: E.report().outcome, rows: E.report().rows } });
  })()`);
  console.log('TEAM', team);
  await b.sleep(500);
  const report = await b.eval(`JSON.stringify({ shown: document.getElementById('result').classList.contains('show'), title: document.getElementById('rTitle').textContent, body: document.getElementById('rBody').textContent.slice(0, 120) })`);
  console.log('REPORT', report);
  await b.screenshot('build/verify_team_report.png');
  console.log('LOGS:', b.logs.filter(l => !/AudioContext/.test(l)).join('\n') || '(none)');
} finally { await b.close(); }
