// Final sanity checks: initial state, Teams button state, FFA win banner, logs.
import { launch } from './cdp.mjs';
const url = 'file://' + process.cwd() + '/build/index.html';
const b = await launch({ width: 412, height: 915, url });
try {
  await b.sleep(700);
  const init = await b.eval(`JSON.stringify({ state: BD_UI.getState(), teamBtnOn: document.getElementById('btnTeam').classList.contains('on'), tabSel: document.querySelector('.tab.sel').textContent.trim(), brushes: document.querySelectorAll('.brush').length })`);
  console.log('INIT', init);

  // FFA duel: 2 soldiers vs 1 zombie placed via API, fast-forward -> expect "SOLDIERS WIN!"
  const win = await b.eval(`(() => {
    const U = BD_UI, E = BD_ENGINE;
    U.setPaused(true);
    U.clearNow();
    if (E.isTeamMode()) U.toggleTeam();
    const W = U.getState().viewW, H = U.getState().viewH;
    U.setCategory('army'); U.selectBrush('soldier');
    U.paintAt(W*0.3, H*0.5); U.paintAt(W*0.3, H*0.6);
    U.selectBrush('zombie'); U.paintAt(W*0.6, H*0.5);
    for (let i = 0; i < 60*20; i++) { E.update(1/60); if (E.battleStatus().factions.length < 2) break; }
    return JSON.stringify({ status: E.battleStatus(), counts: E.counts() });
  })()`);
  console.log('SIM', win);
  await b.sleep(500);
  const toast = await b.eval(`document.getElementById('toast').textContent + ' | shown=' + document.getElementById('toast').classList.contains('show')`);
  console.log('TOAST', toast);
  await b.screenshot('build/verify_ffa_win.png');
  console.log('LOGS:', b.logs.filter(l => !/AudioContext/.test(l)).join('\n') || '(none)');
} finally { await b.close(); }
