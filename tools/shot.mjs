#!/usr/bin/env node
// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
// Copied from Lanternmarch (https://github.com/bboxy450/lanternmarch), the game this one shares an engine with.
//
// Drive the game in headless Chrome over the DevTools protocol. No dependencies (Node 22+).
//   node tools/shot.mjs <url> [WxH] op:arg ...
// ops: wait:<ms>  shot:<file.png>  eval:<js>  click:<x>,<y>  move|down|up:<x>,<y>  key:<Key>  until:<js that turns truthy>
// Exits 1 if the page threw an exception or an `until` timed out.

import { spawn } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const url = args.shift();
let size = '1440,900';
if (/^\d+x\d+$/.test(args[0])) size = args.shift().replace('x', ',');
const port = 9400 + Math.floor(Math.random() * 400);
const profile = join(tmpdir(), 'lanternmarch-chrome-' + port);
const chrome = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--force-device-scale-factor=1',
  '--window-size=' + size, '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
  '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failed = false, ws = null;
for (let i = 0; i < 60 && !ws; i++) {
  await sleep(150);
  try {
    const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const page = pages.find((t) => t.type === 'page');
    if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
  } catch { /* chrome is still starting */ }
}
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method === 'Runtime.consoleAPICalled') console.log(`[console.${m.params.type}]`, m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 800));
  else if (m.method === 'Runtime.exceptionThrown') { failed = true; const d = m.params.exceptionDetails; console.log('[EXCEPTION]', (d.exception?.description || d.text).slice(0, 1200)); }
  else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') { console.log('[log.error]', m.params.entry.text.slice(0, 500), m.params.entry.url || ''); }
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result.exceptionDetails) { failed = true; return 'THROWN: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); }
  return r.result.result.value;
};
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Page.navigate', { url });
await sleep(500);

for (const op of args) {
  const k = op.slice(0, op.indexOf(':')), v = op.slice(op.indexOf(':') + 1);
  if (k === 'wait') await sleep(+v);
  else if (k === 'shot') { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(v, Buffer.from(r.result.data, 'base64')); console.log('shot', v); }
  else if (k === 'eval') console.log('eval>', JSON.stringify(await evaluate(v))?.slice(0, 3000));
  else if (k === 'until') {
    let ok = false;
    for (let i = 0; i < 150 && !ok; i++) { ok = !!(await evaluate(v)); if (!ok) await sleep(100); }
    if (!ok) { failed = true; console.log('[TIMEOUT] until:', v); }
  } else if (k === 'click') {
    const [x, y] = v.split(',').map(Number);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await sleep(50);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  } else if (k === 'clickat') { // click where a JS expression says: "x,y"
    const [x, y] = String(await evaluate(v)).split(',').map(Number);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await sleep(120);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  } else if (k === 'move' || k === 'down' || k === 'up') {
    const [x, y] = v.split(',').map(Number);
    await send('Input.dispatchMouseEvent', { type: k === 'move' ? 'mouseMoved' : k === 'down' ? 'mousePressed' : 'mouseReleased', x, y, button: k === 'move' ? 'none' : 'left', buttons: k === 'up' ? 0 : k === 'down' ? 1 : 0, clickCount: 1 });
  } else if (k === 'key') {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: v, text: v.length === 1 ? v : undefined });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: v });
  }
}
ws.close(); chrome.kill(); await sleep(200);
try { rmSync(profile, { recursive: true, force: true }); } catch { /* best effort */ }
process.exit(failed ? 1 : 0);
