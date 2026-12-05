#!/usr/bin/env node
// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
//
// End-to-end check in headless Chrome: serve the repository, open the game, play the opening of a
// journey with real input events, reload and resume. Exit code 0 means it all worked and the page
// logged no exception.
//   node test/e2e.mjs            against this checkout
//   node test/e2e.mjs <url>      against a deployed copy

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { extname, join, normalize } from 'node:path';

const root = join(import.meta.dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
let url = process.argv[2], server = null;
if (!url) {
  server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    try { const body = await readFile(join(root, path === '/' ? 'index.html' : path)); res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html' }); res.end(body); }
    catch { res.writeHead(404); res.end('not found'); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${server.address().port}/`;
}
const page = (f) => readFileSync(join(root, 'test', f), 'utf8');
const sep = url.includes('?') ? '&' : '?';
// spawn, not spawnSync: this process is also the web server and must keep answering
const stage = (name, target, ops, need, ms = 240000) => new Promise((done) => {
  const child = spawn(process.execPath, [join(root, 'tools/shot.mjs'), target, '1280x800', ...ops]);
  let out = '';
  const show = (d) => { out += d; process.stdout.write(String(d).split('\n').filter((l) => !l.includes('favicon')).join('\n')); };
  child.stdout.on('data', show); child.stderr.on('data', show);
  const timer = setTimeout(() => { console.error(`${name} timed out`); child.kill(); }, ms);
  child.on('close', (status) => { clearTimeout(timer); const oks = (out.match(/eval> "ok:/g) || []).length; if (status !== 0 || oks !== need) console.error(`${name} FAILED (exit ${status}, ${oks}/${need} parts ok)`); done(status === 0 && oks === need); });
});
const fresh = ['until:window.ready', 'eval:localStorage.removeItem("lanternmarch-save"),location.reload(),1', 'wait:800', 'until:window.ready'];
// 1. the opening of a journey with real input, then reload and resume
// 2. every card in the game played on the battle screen
// 3. two weeks of a journey ridden by a plain player: every scene, picker, fight and a waygate
const results = [
  await stage('opening', `${url}${sep}seed=3`, [...fresh, 'eval:' + page('e2e-page.js'), 'eval:location.reload(),1', 'wait:800', 'until:window.ready', 'eval:' + page('e2e-resume.js')], 2),
  await stage('cards', `${url}${sep}battle=golem,golem,golem&fast`, ['until:window.ready', 'eval:' + page('e2e-cards.js')], 1),
  await stage('soak', `${url}${sep}play&seed=11&hero=dusk&fast`, [...fresh, 'eval:' + page('e2e-soak.js')], 1),
];
server?.close();
if (!results.every(Boolean)) { console.error('e2e FAILED'); process.exit(1); }
console.log('e2e passed');
