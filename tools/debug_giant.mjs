import { launch } from './cdp.mjs';
const url = 'file://' + process.cwd() + '/build/index.html';
const b = await launch({ width: 412, height: 915, url });
try {
  const res = await b.eval(`(() => {
    const E = BD_ENGINE, U = BD_UI;
    U.setPaused(true); U.clearNow();
    if (!E.isTeamMode()) U.toggleTeam();
    const W = U.getState().viewW, H = U.getState().viewH;
    const g = E.addUnit('giant', W*0.2, H*0.5);
    const archers = [0,1,2].map(i => E.addUnit('archer', W*0.8, H*(0.3+0.2*i)));
    let log = [];
    for (let i = 0; i < 60*12; i++) {
      E.update(1/60);
      if (i % 60 === 0) {
        const d = E._debug();
        const giant = d.units.find(u => u.id==='giant');
        log.push((i/60).toFixed(0)+'s: ' + d.units.map(u=>u.id+':'+Math.round(u.hp)+'@'+Math.round(u.x)+','+Math.round(u.y)).join(' | ') + (giant? ' gTarget='+(giant.target?Math.round(Math.hypot(giant.target.x-giant.x, giant.target.y-giant.y)):'none')+' atk='+giant.atk.toFixed(2):''));
      }
      if (E.counts().total === 0 || E.counts().red === 0) break;
    }
    return log.join('\\n');
  })()`);
  console.log(res);
} finally { await b.close(); }
