// Paint every brush on the field (grid) to inspect sprites & icons.
import { launch } from './cdp.mjs';
const url = process.argv[2] || 'file://' + process.cwd() + '/build/index.html';
const b = await launch({ width: 412, height: 915, url });
try {
  const res = await b.eval(`(() => {
    const U = BD_UI, E = BD_ENGINE_API, D = BD_DATA;
    U.setPaused(true);
    U.clearNow();
    const W = U.getState().viewW, H = U.getState().viewH;
    const cols = 3;
    const total = D.ORDER.length;
    const rows = Math.ceil(total / cols);
    const stepY = Math.floor((H - 40) / rows);
    const info = [];
    let idx = 0;
    for (const cat of D.CATS) {
      U.setCategory(cat.id);
      const ids = D.ORDER.filter(id => D.UNITS[id].cat === cat.id && !D.UNITS[id].hidden);
      for (const id of ids) {
        const col = idx % cols, row = Math.floor(idx / cols);
        const cx = Math.round(W * (0.17 + col * 0.33));
        const cy = Math.round(24 + row * stepY);
        U.selectBrush(id);
        U.paintAt(cx, cy);
        info.push([id, cx, cy, U.getState().counts.total]);
        idx++;
      }
    }
    return JSON.stringify({ counts: E.counts(), total, rows, info });
  })()`);
  console.log(res);
  await b.sleep(600);
  await b.screenshot('build/gallery.png');
  console.log('LOGS:', b.logs.filter(l => !/AudioContext/.test(l)).join('\n') || '(none)');
} finally { await b.close(); }
