// End-to-end touch UI test: tabs, brushes, drag-paint, eraser, teams, pause, clear, rotate.
import { launch } from './cdp.mjs';
const url = 'file://' + process.cwd() + '/build/index.html';
const b = await launch({ width: 412, height: 915, url });
const rect = async (sel, idx = 0) => b.eval(`(() => { const e = document.querySelectorAll(${JSON.stringify(sel)})[${idx}]; if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; })()`);
const state = async () => JSON.parse(await b.eval(`JSON.stringify(BD_UI.getState())`));
const log = (label, v) => console.log(label, typeof v === 'string' ? v : JSON.stringify(v));
try {
  await b.sleep(600);
  log('initial', await state());

  // 1. switch category + brush with touch
  let p = await rect('#tabs .tab', 1); await b.tap(p[0], p[1]);
  p = await rect('#brushes .brush', 1); await b.tap(p[0], p[1]);
  log('after tab+brush', (await state()).curCat + '/' + (await state()).curBrush);

  // 2. drag paint on left and right halves
  const s0 = await state();
  await b.drag(80, 420, 330, 420, 20);
  await b.sleep(200);
  const s1 = await state();
  log('after drag', { before: s0.counts.total, after: s1.counts.total, red: s1.counts.red, blue: s1.counts.blue });
  await b.screenshot('build/ui_1_painted.png');

  // 3. pause
  p = await rect('#btnPause'); await b.tap(p[0], p[1]);
  log('paused', (await state()).paused);
  await b.screenshot('build/ui_2_paused.png');
  p = await rect('#btnPause'); await b.tap(p[0], p[1]);
  log('resumed', (await state()).paused);

  // 4. eraser
  p = await rect('#btnErase'); await b.tap(p[0], p[1]);
  const s2 = await state();
  await b.drag(80, 420, 200, 420, 14);
  await b.sleep(150);
  const s3 = await state();
  log('eraser', { eraser: s2.eraser, before: s2.counts.total, after: s3.counts.total });
  p = await rect('#btnErase'); await b.tap(p[0], p[1]);
  log('eraser off', (await state()).eraser);

  // 5. teams toggle (started in team battle -> now free-for-all)
  p = await rect('#btnTeam'); await b.tap(p[0], p[1]);
  await b.sleep(150);
  log('team toggle', await state());
  await b.screenshot('build/ui_3_ffa.png');

  // 6. clear (double tap)
  p = await rect('#btnClear'); await b.tap(p[0], p[1]);
  const armed = await b.eval(`document.getElementById('btnClear').textContent.trim()`);
  await b.sleep(150);
  await b.tap(p[0], p[1]);
  await b.sleep(150);
  log('clear', { armedLabel: armed, after: (await state()).counts.total });

  // 7. mythical brush paint (FFA), unpause
  p = await rect('#tabs .tab', 2); await b.tap(p[0], p[1]);
  p = await rect('#brushes .brush', 0); await b.tap(p[0], p[1]);
  const s4 = await state();
  await b.drag(120, 300, 300, 600, 25);
  await b.sleep(100);
  const s5 = await state();
  log('mythical paint', { cat: s4.curCat, brush: s4.curBrush, total: s5.counts.total });
  await b.sleep(1800);
  await b.screenshot('build/ui_4_ffa_battle.png');

  // 8. rotate to landscape
  await b.setViewport(915, 412);
  await b.sleep(500);
  const s6 = await state();
  log('landscape', { w: s6.viewW, h: s6.viewH, total: s6.counts.total });
  await b.screenshot('build/ui_5_landscape.png');

  console.log('LOGS:', b.logs.filter(l => !/AudioContext/.test(l)).join('\n') || '(none)');
} finally { await b.close(); }
