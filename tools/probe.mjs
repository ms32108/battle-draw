// Quick probe: node tools/probe.mjs <url> <outfile> [js-to-eval-after-load] [w,h]
import { launch } from './cdp.mjs';
const [, , url, out, js, wh] = process.argv;
const [w, h] = (wh || '412,915').split(',').map(Number);
const b = await launch({ width: w, height: h, url });
try {
  if (js) {
    try { const v = await b.eval(js); console.log('EVAL:', JSON.stringify(v)); } catch (e) { console.log('EVAL ERROR:', e.message); }
    await b.sleep(250);
  }
  await b.screenshot(out);
  console.log('LOGS:', b.logs.length ? '\n' + b.logs.join('\n') : '(none)');
  console.log('SHOT:', out);
} finally { await b.close(); }
