// Fast-forward balance tests, executed inside the page via BD_ENGINE_API.advance().
import { launch } from './cdp.mjs';
const url = process.argv[2] || 'file://' + process.cwd() + '/build/index.html';
const b = await launch({ width: 412, height: 915, url });
try {
  const res = await b.eval(`(() => {
    const E = BD_ENGINE_API, U = BD_UI;
    U.setPaused(true);
    const out = [];
    function fight(name, left, right) {
      if (!E.isTeams()) U.toggleTeam();
      U.clearNow();
      const W = U.getState().viewW, H = U.getState().viewH;
      function place(list, team, frac) {
        list.forEach((id, i) => {
          const col = Math.floor(i / 5), row = i % 5;
          const yy = H * (0.18 + 0.16 * row + 0.02 * col);
          E.addUnit(id, W * frac - col * 34, Math.min(H - 20, yy), team);
        });
      }
      place(left, 0, 0.24);
      place(right, 1, 0.76);
      const t0 = { l: left.length, r: right.length };
      U.startBattle();
      E.advance(90);
      const c = E.teamCounts(), r = E.result();
      out.push(name + ' | L(' + t0.l + ')->' + c[0] + ' vs R(' + t0.r + ')->' + c[1] + ' | ' + E.simTime().toFixed(1) + 's ' + (r || 'TIMEOUT'));
    }
    const R = (id, n) => Array(n).fill(id);
    fight('5 soldier vs 7 zombie', R('soldier', 5), R('zombie', 7));
    fight('3 cavalry vs 4 roman', R('cavalry', 3), R('roman', 4));
    fight('4 archer vs 8 zombie', R('archer', 4), R('zombie', 8));
    fight('1 dragon vs 6 soldier', ['dragon'], R('soldier', 6));
    fight('1 giant vs 6 archer', ['giant'], R('archer', 6));
    fight('3 mage vs 3 sniper', R('mage', 3), R('sniper', 3));
    fight('4 ninja vs 4 soldier', R('ninja', 4), R('soldier', 4));
    fight('3 flamethrower vs 6 zombie', R('flamethrower', 3), R('zombie', 6));
    fight('3 grenadier vs 4 roman', R('grenadier', 3), R('roman', 4));
    fight('4 soldier vs 4 soldier', R('soldier', 4), R('soldier', 4));
    fight('1 yeti vs 6 zombie', ['yeti'], R('zombie', 6));
    fight('2 giant vs 4 cavalry', R('giant', 2), R('cavalry', 4));
    return out.join('\\n');
  })()`);
  console.log(res);
  console.log('LOGS:', b.logs.filter(l => !/AudioContext/.test(l)).join('\n') || '(none)');
} finally { await b.close(); }
