// Temporary: plays releases of the public web version in the runner's own Chrome. A local server stands in for
// GitHub Pages under its real name; every other host is unresolvable, so nothing leaves the machine.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:https';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const [out, dirs] = [process.argv[2], JSON.parse(process.argv[3])];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await mkdir(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
let site = dirs.v1, online = true, hits = [];
// Like GitHub Pages: ten minutes of browser caching, etags, and 404.html with status 404 for unknown paths.
createServer({ key: await readFile('/tmp/k.pem'), cert: await readFile('/tmp/c.pem') }, async (req, res) => {
  if (!online) return req.socket.destroy();
  const url = new URL(req.url, 'https://x'); let path = url.pathname; hits.push(path + url.search);
  if (!path.startsWith('/focusflow/')) { res.writeHead(404); return res.end(); }
  path = path.slice(11); if (path === '' || path.endsWith('/')) path += 'index.html';
  let status = 200, body = await readFile(join(site, path)).catch(() => null);
  if (!body) { status = 404; path = '404.html'; body = await readFile(join(site, path)); }
  const etag = '"' + createHash('md5').update(body).digest('hex') + '"';
  const headers = { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'max-age=600', etag };
  if (status === 200 && req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
  res.writeHead(status, headers); res.end(body);
}).listen(8443);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--mute-audio', '--ignore-certificate-errors-spki-list=' + process.env.SPKI, '--remote-debugging-port=9334', '--user-data-dir=/tmp/release-profile',
  '--host-resolver-rules=MAP mustafamirzasimsek.github.io 127.0.0.1:8443,MAP * ~NOTFOUND,EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
let version; for (let i = 0; i < 80 && !version; i++) { await sleep(250); version = await fetch('http://127.0.0.1:9334/json/version').then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(version.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
let seq = 0; const waiting = new Map(), listeners = new Map();
ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.reject(new Error(m.error.message)) : w.resolve(m.result); } else listeners.get(m.sessionId)?.(m); });
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const id = ++seq; waiting.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const HOME = 'https://mustafamirzasimsek.github.io/focusflow/';
// A release is known by a first script that only it has, whichever bundle the change between the two landed in.
const firstScripts = async (dir) => [...(await readFile(join(dir, 'index.html'), 'utf8')).matchAll(/<script\b[^>]*\bsrc="[^"]*\/([^"/]+\.js)"/g)].map((m) => m[1]).filter((f) => !f.startsWith('butino-'));
const [one, two] = [await firstScripts(dirs.v1), await firstScripts(dirs.v2)];
const names = Object.fromEntries([...one.filter((f) => !two.includes(f)).map((f) => [f, 'v1']), ...two.filter((f) => !one.includes(f)).map((f) => [f, 'v2'])]);
const mark = (release) => Object.keys(names).find((f) => names[f] === release);
if (!mark('v1') || !mark('v2')) { console.log('RESULT the two builds cannot be told apart', JSON.stringify({ one, two })); chrome.kill(); process.exit(1); }
/** The worker is registered three seconds after a page has loaded, then it downloads the whole app once more. */
const WORKER_MS = 20000;
/** Waits until the server was asked for a file whose path contains `part`. */
const asked = async (part, ms = 12000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (hits.some((h) => h.includes(part))) return true; return false; };
const settings = JSON.stringify({ themeMode: 'klasik', liquidGlass: false, crtEnabled: true, hapticsEnabled: true, soundEnabled: false, motionMode: 'smooth', language: 'tr' });
async function window_(ctx, record) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId: ctx, newWindow: true, width: 390, height: 844 });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const cdp = (m, p) => send(m, p, sessionId);
  listeners.set(sessionId, (m) => { if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') record.log.push(m.params.entry.text.slice(0, 200)); if (m.method === 'Runtime.exceptionThrown') record.log.push('threw ' + m.params.exceptionDetails.exception?.description?.slice(0, 200)); });
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `try{if(!localStorage.__seed){localStorage.__seed=1;localStorage.setItem('@ps1_gorev_karti/settings_v1',${JSON.stringify(settings)});localStorage.setItem('@ps1_gorev_karti/onboarding_v1','{"completed":true,"devForceShow":false}');localStorage.setItem('@butino/mascot_v1','buti');localStorage.setItem('@ps1_gorev_karti/seeded_v1','1');localStorage.setItem('@ps1_gorev_karti/todos_v1',JSON.stringify([{id:'a',title:'Görev a',completed:false,category:'genel',priority:'orta',schedule:'today',createdAt:Date.now()}]))}}catch{}` });
  const js = async (expression) => { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 200)); return r.result.value; };
  const until = async (expression, ms = 9000) => { const end = Date.now() + ms; for (;;) { const v = await js(expression).catch(() => null); if (v || Date.now() > end) return v; await sleep(120); } };
  const release = () => js(`[...document.scripts].map(s=>s.src.split('/').pop())`).then((l) => names[l.find((f) => names[f])] ?? 'unknown: ' + l.join()).catch(() => 'no page');
  const alive = () => until(`document.querySelectorAll('[aria-label$="sekmesi"]').length>=4`);
  const w = { cdp, js, until, release, alive,
    async go(path = '') { await cdp('Page.navigate', { url: HOME + path }); await sleep(350); return { release: await release(), alive: Boolean(await alive()) }; },
    async reload() { await cdp('Page.reload'); await sleep(350); return { release: await release(), alive: Boolean(await alive()) }; },
    worker: () => js(`navigator.serviceWorker.getRegistration('/focusflow/').then(r=>r?{active:r.active?.state??null,waiting:Boolean(r.waiting),installing:Boolean(r.installing)}:null)`),
    caches: () => js(`caches.keys().then(async k=>Promise.all(k.filter(n=>n.startsWith('butino')).map(async n=>(await(await caches.open(n)).keys()).map(r=>r.url.split('/').pop()))))`).then((l) => l.map((files) => names[files.find((f) => names[f])] ?? 'unknown')),
    settled: (wanted) => until(`navigator.serviceWorker.getRegistration('/focusflow/').then(async r=>{const k=(await caches.keys()).filter(n=>n.startsWith('butino'));return Boolean(r?.active?.state==='activated'&&!r.installing&&!r.waiting&&k.length===1&&(await(await caches.open(k[0])).keys()).some(q=>q.url.includes(${JSON.stringify(mark(wanted))})))})`, WORKER_MS),
    /** A newer worker has everything it needs and waits for the open windows to close. */
    waits: () => until(`navigator.serviceWorker.getRegistration('/focusflow/').then(r=>Boolean(r?.waiting))`, WORKER_MS),
    async shot(name) { const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 60 }); await writeFile(join(out, name + '.jpg'), Buffer.from(data, 'base64')); },
    close: () => send('Target.closeTarget', { targetId }),
  };
  return w;
}
const deploy = (name) => { site = dirs[name]; };
async function scene(name, start, run) {
  if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) return;
  const record = { name, checks: [], notes: [], errors: [], outside: [], log: [] }, t0 = Date.now(); online = true; deploy(start); hits = [];
  const { browserContextId } = await send('Target.createBrowserContext');
  const check = (label, pass, detail = '') => record.checks.push({ label, pass: Boolean(pass), detail: JSON.stringify(detail) });
  const opened = []; const open = async () => { const w = await window_(browserContextId, record); opened.push(w); return w; };
  await Promise.race([run({ open, check, note: (k, v) => record.notes.push([k, v]), record }), sleep(75000).then(() => { throw new Error('timed out'); })]).catch((e) => { record.failure = String(e.message ?? e); });
  if (record.failure || record.checks.some((c) => !c.pass)) await opened.at(-1)?.shot(name + '-FAIL').catch(() => {});
  record.ms = Date.now() - t0; record.notes.push(['console', [...new Set(record.log)].slice(0, 6)]); delete record.log;
  console.log('REC ' + JSON.stringify(record)); all.push(record); await send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
}
const all = [];

for (const kind of ['', 'before']) await scene('offline-' + (kind || 'now'), kind ? 'v1before' : 'v1', async ({ open, check, record }) => {
  const p = await open(); const first = await p.go(); check('the page opens', first.alive && first.release === 'v1', first);
  check('the offline worker is on', await p.settled('v1'), await p.worker()); check('nothing is refused by the security policy', !record.log.some((l) => /Content Security Policy/.test(l)), record.log);
  if (!kind) {
    const parts = (await readdir(join(site, '_expo/static/js/web'))).filter((f) => f.endsWith('.js')), kept = await p.js(`caches.keys().then(async k=>(await Promise.all(k.map(async n=>(await(await caches.open(n)).keys()).map(r=>r.url.split('/').pop())))).flat())`);
    check('the parts that load later are kept as well', parts.length > one.length && parts.every((f) => kept.includes(f)), { parts: parts.length, missing: parts.filter((f) => !kept.includes(f)) });
    const page = await readFile(join(site, 'index.html'), 'utf8'); check('the page is prepared the way the deploy does it', page.includes('id="butino-launch"') && page.includes('rel="preload" as="font"') && page.includes('data-butino-public-offline')); check('the launch picture has left', await p.until(`!document.getElementById('butino-launch')`));
  }
  online = false; for (const path of ['', 'pomodoro', 'countdown/', 'profile']) { const r = await p.go(path); check(`/${path} opens without a connection`, r.alive, r); }
  await p.go(); const sound = await p.js(`fetch(performance.getEntriesByType('resource').map(r=>r.name).find(n=>/\\.ttf/.test(n))).then(r=>r.status).catch(e=>String(e))`); check('fonts come from the device', sound === 200, sound);
  await p.js(`(()=>{const k='@ps1_gorev_karti/todos_v1',l=JSON.parse(localStorage.getItem(k));l.push({...l[0],id:'z',title:'Çevrimdışı görev'});localStorage.setItem(k,JSON.stringify(l))})()`); await p.reload(); check('tasks are there without a connection', await p.until(`document.body.innerText.includes('Çevrimdışı görev')`)); await p.shot('offline-' + (kind || 'now'));
});

await scene('release-reaches-an-online-visit', 'v1', async ({ open, check, note }) => {
  const p = await open(); await p.go(); await p.settled('v1'); await p.go(); deploy('v2');
  const r = await p.go('pomodoro/'); const again = await p.go(); check('the very next visit shows the new release', again.release === 'v2' && again.alive, { r, again });
  const t0 = Date.now(); check('the new release takes over in the same window', await p.settled('v2'), { worker: await p.worker(), caches: await p.caches() }); note('ms until it took over', Date.now() - t0);
  online = false; const off = await p.reload(); check('a reload without a connection shows the new release too', off.release === 'v2' && off.alive, off); check('the task is still there', await p.until(`document.body.innerText.includes('Görev a')`));
});

for (const kind of ['', 'plain']) await scene('stored-page-after-release-' + (kind || 'now'), 'v1' + kind, async ({ open, check, note }) => {
  // Visited a minute ago, a release comes out, the worker changes, and the page is opened again within ten minutes.
  let p = await open(); await p.go(); await p.settled('v1'); await p.go('pomodoro'); await p.go(); deploy('v2' + kind); await p.js(`navigator.serviceWorker.getRegistration('/focusflow/').then(r=>r.update())`); await p.waits(); await sleep(300);
  const other = await open(); await other.go('licenses/liquid-glass.txt'); await p.close(); await sleep(1500); await other.close(); await sleep(1500);
  p = await open(); hits = []; const r = await p.go('pomodoro'); note('asked from the server', hits.slice(0, 8)); check('it opens and is the new release', r.release === 'v2' && r.alive, { r, worker: await p.worker().catch(String), caches: await p.caches().catch(String) });
});

await scene('two-windows', 'v1', async ({ open, check }) => {
  const a = await open(); await a.go(); await a.settled('v1'); await a.go(); deploy('v2');
  const b = await open(); const r = await b.go(); check('the second window shows the new release', r.release === 'v2' && r.alive, r); check('the new worker is ready and waits while two windows are open', await b.waits(), { worker: await b.worker(), caches: await b.caches() }); await sleep(800);
  check('the first window keeps its files', (await a.caches()).includes('v1'), { caches: await a.caches(), worker: await a.worker() });
  const old = await a.js(`fetch([...document.scripts].find(s=>s.src.includes(${JSON.stringify(mark('v1'))})).src).then(r=>r.status)`); check('and can still load them, though the server has none', old === 200, old);
  await a.close(); await b.close(); await sleep(1500); online = false; const c = await open(); const off = await c.go(); check('opened again without a connection it is the new release', off.release === 'v2' && off.alive, off);
});

await scene('half-uploaded-release', 'v1', async ({ open, check }) => {
  const p = await open(); await p.go(); await p.settled('v1'); deploy('v2bad'); hits = []; await p.go(); const tried = await asked('butino-sw.js') && await asked('.wav'); await sleep(2500); await p.until(`navigator.serviceWorker.getRegistration('/focusflow/').then(r=>!r.installing)`, 12000);
  check('the damaged release was really tried', tried, [...new Set(hits)].slice(0, 12)); check('the earlier full copy stays', (await p.caches()).join() === 'v1', { caches: await p.caches(), worker: await p.worker() }); online = false; const off = await p.go(); check('without a connection a whole version opens', off.alive && off.release === 'v1', off);
  online = true; deploy('v2'); const back = await p.go(); check('once the upload is whole the new release arrives', back.release === 'v2' && await p.settled('v2'), { back, caches: await p.caches() });
});

await scene('offline-switched-off-later', 'v1', async ({ open, check }) => {
  const p = await open(); await p.go(); await p.settled('v1'); deploy('v2none'); const r = await p.go(); check('a release without the worker still reaches the user', r.release === 'v2' && r.alive, r); const again = await p.reload(); check('and again', again.release === 'v2' && again.alive, again);
});

await scene('sign-in-links-and-notifications', 'v1', async ({ open, check }) => {
  const p = await open(); await p.go(); await p.settled('v1'); hits = []; await p.go('?code=deneme'); check('a sign-in link goes to the server, not to the worker', hits.some((h) => h.includes('?code=')), hits.slice(0, 5));
  const kept = await p.js(`caches.keys().then(async k=>(await Promise.all(k.map(async n=>(await(await caches.open(n)).keys()).map(r=>r.url)))).flat().filter(u=>/code=|supabase|private/.test(u)))`); check('and is never stored', kept.length === 0, kept);
  await p.js(`navigator.serviceWorker.register('/focusflow/notifications/pomodoro.js')`); await sleep(800); const scopes = await p.js(`navigator.serviceWorker.getRegistrations().then(l=>l.map(r=>new URL(r.scope).pathname))`); check('the notification worker lives beside it', scopes.length === 2, scopes);
});

console.log('===REPORT-BEGIN==='); for (const r of all) console.log(JSON.stringify(r)); console.log('===REPORT-END===');
chrome.kill(); process.exit(0);
