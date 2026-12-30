// Paint every brush on the field (grid) to inspect sprites & icons.
import { launch } from './cdp.mjs';
const url = process.argv[2];
const b = await launch({ width: 412, height: 915, url });
try {
  const res = await b.eval(`(() => {
    const U = BD_UI, E = BD_ENGINE, D = BD_DATA;
    U.setPaused(true);
    U.clearNow();
    const cats = ['army', 'animals', 'mythical', 'terrain'];
    const W = U.getState().viewW, H = U.getState().viewH;
    const rows = { army: 5, animals: 2, mythical: 2, terrain: 2 };
    const step = Math.floor((H - 90) / 11);
    let y = 78;
    const info = [];
    for (const cat of cats) {
      U.setCategory(cat);
      const ids = D.ORDER.filter(id => D.UNITS[id].cat === cat);
      ids.forEach((id, i) => {
        const cx = i % 2 === 0 ? Math.round(W * 0.26) : Math.round(W * 0.72);
        const cy = y + Math.floor(i / 2) * step;
        U.selectBrush(id);
        U.paintAt(cx, cy);
        info.push([id, cx, cy, E.counts().total, E.counts().terrain]);
      });
      y += rows[cat] * step;
    }
    return JSON.stringify({ counts: E.counts(), step, info });
  })()`);
  console.log(res);
  await b.sleep(600);
  await b.screenshot('build/gallery.png');
  console.log('LOGS:', b.logs.filter(l => !/AudioContext/.test(l)).join('\n') || '(none)');
} finally { await b.close(); }
