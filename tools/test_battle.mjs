// Watch the demo battle play out; take screenshots at several moments.
import { launch } from './cdp.mjs';
const url = process.argv[2] || 'file://' + process.cwd() + '/build/index.html';
const b = await launch({ width: 412, height: 915, url });
try {
  await b.eval(`(() => { window.__fps = { n: 0, t0: performance.now() }; (function tick(){ window.__fps.n++; requestAnimationFrame(tick); })(); return true; })()`);
  const times = [2500, 2500, 3000, 3500, 4000];
  let elapsed = 0;
  for (let i = 0; i < times.length; i++) {
    await b.sleep(times[i]); elapsed += times[i];
    const info = await b.eval(`JSON.stringify({ counts: BD_ENGINE_API.counts().map(c => c.key + ':' + c.count).join(','), teams: BD_ENGINE_API.teamCounts(), result: BD_ENGINE_API.result(), fps: Math.round(window.__fps.n / ((performance.now() - window.__fps.t0)/1000)), parts: BD_ENGINE_API._debug().particles.length, projs: BD_ENGINE_API._debug().projectiles.length })`);
    console.log('t=' + (elapsed / 1000) + 's', info);
    await b.screenshot(`build/battle_${i + 1}.png`);
  }
  console.log('LOGS:', b.logs.filter(l => !/AudioContext/.test(l)).join('\n') || '(none)');
} finally { await b.close(); }
