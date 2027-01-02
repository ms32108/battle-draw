import { launch } from './cdp.mjs';
const url = 'file://' + process.cwd() + '/build/index.html';
const b = await launch({ width: 412, height: 915, url });
try {
  const res = await b.eval(`(() => {
    const E = BD_ENGINE_API, U = BD_UI;
    U.setPaused(true);
    if (!E.isTeams()) U.toggleTeam();
    U.clearNow();
    const W = U.getState().viewW, H = U.getState().viewH;
    E.addUnit('giant', W*0.2, H*0.5, 0);
    [0,1,2].forEach(i => E.addUnit('archer', W*0.8, H*(0.3+0.2*i), 1));
    U.startBattle();
    const log = [];
    for (let s = 1; s <= 12; s++) {
      E.advance(1);
      const d = E._debug();
      const giant = d.units.find(u => u.type === 'giant');
      log.push(s + 's: ' + d.units.map(u => u.type + ':' + Math.round(u.hp) + '@' + Math.round(u.x) + ',' + Math.round(u.y)).join(' | ') +
        (giant ? ' gTarget=' + (giant.target ? Math.round(Math.hypot(giant.target.x - giant.x, giant.target.y - giant.y)) : 'none') : ''));
      if (E.result()) break;
    }
    return log.join('\\n');
  })()`);
  console.log(res);
} finally { await b.close(); }
