// Fast-forward balance tests, executed inside the page via BD_ENGINE.update().
import { launch } from './cdp.mjs';
const url = process.argv[2];
const b = await launch({ width: 412, height: 915, url });
try {
  const res = await b.eval(`(() => {
    const E = BD_ENGINE, U = BD_UI;
    U.setPaused(true);
    const W = U.getState().viewW, H = U.getState().viewH;
    const out = [];
    function fight(name, left, right, maxT) {
      U.clearNow();
      if (!E.isTeamMode()) U.toggleTeam();
      function place(list, side, frac) {
        const n = list.length;
        const x0 = W * frac;
        list.forEach((id, i) => {
          const col = Math.floor(i / 5), row = i % 5;
          const yy = H * (0.18 + 0.16 * row + 0.02 * col);
          E.addUnit(id, side === 0 ? x0 - col * 34 : x0 + col * 34, Math.min(H - 20, yy));
        });
      }
      place(left, 0, 0.2);
      place(right, 1, 0.8);
      const t0 = { l: left.length, r: right.length };
      let t = 0, done = false;
      for (let i = 0; i < 60 * 90; i++) {
        E.update(1 / 60); t += 1 / 60;
        const c = E.counts();
        if (c.total === 0 || c.red === 0 || c.blue === 0) { done = true; break; }
      }
      const c = E.counts();
      out.push(name + ' | L(' + t0.l + ')->' + c.red + ' vs R(' + t0.r + ')->' + c.blue + ' | ' + t.toFixed(1) + 's' + (done ? '' : ' TIMEOUT'));
    }
    const R = (id, n) => Array(n).fill(id);
    fight('5 soldier vs 7 zombie', R('soldier', 5), R('zombie', 7));
    fight('3 knight vs bear+3wolf', R('knight', 3), ['bear', 'wolf', 'wolf', 'wolf']);
    fight('4 archer vs 8 zombie', R('archer', 4), R('zombie', 8));
    fight('1 dragon vs 6 knight', ['dragon'], R('knight', 6));
    fight('1 giant vs 6 archer', ['giant'], R('archer', 6));
    fight('3 cavalry vs 4 roman', R('cavalry', 3), R('roman', 4));
    fight('3 mage vs 3 sniper', R('mage', 3), R('sniper', 3));
    fight('4 eagle vs 4 wolf', R('eagle', 4), R('wolf', 4));
    fight('4 ninja vs 4 soldier', R('ninja', 4), R('soldier', 4));
    fight('bear vs 6 wolf', ['bear'], R('wolf', 6));
    fight('dragon vs giant', ['dragon'], ['giant']);
    fight('3 ghost vs 5 soldier', R('ghost', 3), R('soldier', 5));
    fight('3 flamer vs 6 zombie', R('flamethrower', 3), R('zombie', 6));
    fight('3 grenadier vs 4 knight', R('grenadier', 3), R('knight', 4));
    fight('3 archer vs 3 sniper', R('archer', 3), R('sniper', 3));
    fight('4 roman vs 4 soldier', R('roman', 4), R('soldier', 4));
    fight('5 soldier vs 4 soldier', R('soldier', 5), R('soldier', 4));
    return out.join('\\n');
  })()`);
  console.log(res);
  console.log('LOGS:', b.logs.filter(l => !/AudioContext/.test(l)).join('\n') || '(none)');
} finally { await b.close(); }
