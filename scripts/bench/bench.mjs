// Temporary: measures the exported public web build in the runner's own Chrome at phone size. Local server only.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { extname, join } from 'node:path';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const builds = ['before', 'after', 'nopre'].filter((n) => existsSync(`/tmp/${n}/index.html`));
const RUNS = Number(process.env.RUNS ?? 7);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const packed = new Map();
builds.forEach((name, i) => createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/focusflow/, ''); if (path.endsWith('/') || !path) path += '/index.html';
  const file = join('/tmp', name, path); let hit = packed.get(file);
  if (!hit) { const body = await readFile(file).catch(() => null) ?? await readFile(join('/tmp', name, 'index.html')); const gz = ['.html', '.js', '.json', '.ttf', ''].includes(extname(path)); hit = { gz, body: gz ? gzipSync(body) : body, type: types[extname(path)] ?? 'text/html' }; packed.set(file, hit); }
  res.writeHead(200, { 'content-type': hit.type, 'content-length': hit.body.length, 'cache-control': 'max-age=600', ...(hit.gz ? { 'content-encoding': 'gzip' } : {}) }); res.end(hit.body);
}).listen(8200 + i));
const chrome = spawn(process.env.CHROME ?? 'google-chrome', ['--headless=new', '--no-sandbox', '--hide-scrollbars', '--mute-audio', '--remote-debugging-port=9335', '--user-data-dir=/tmp/bench-profile', '--host-resolver-rules=MAP * ~NOTFOUND,EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
let version; for (let i = 0; i < 80 && !version; i++) { await sleep(250); version = await fetch('http://127.0.0.1:9335/json/version').then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(version.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
let seq = 0; const waiting = new Map(), listeners = new Map();
ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.reject(new Error(m.error.message)) : w.resolve(m.result); } else listeners.get(m.sessionId)?.(m); });
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const id = ++seq; waiting.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const tasks = (n) => Array.from({ length: n }, (_, i) => ({ id: 't' + i, title: 'Görev ' + i, completed: i % 5 === 4, category: ['genel', 'is', 'kisisel', 'acil'][i % 4], priority: ['orta', 'dusuk', 'yuksek'][i % 3], schedule: 'today', createdAt: 1.79e12 - i * 1000, ...(i % 6 === 0 ? { subtasks: [{ id: 's' + i, title: 'Adım', done: false }] } : {}) }));
async function page(build, { count = 12, theme = 'klasik', glass = false, network = false, path = '/', cpu = 4 } = {}) {
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true, width: 390, height: 844 });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }); const cdp = (m, p) => send(m, p, sessionId);
  let bytes = 0, requests = 0; const errors = [];
  listeners.set(sessionId, (m) => { if (m.method === 'Network.loadingFinished') { bytes += m.params.encodedDataLength; requests++; } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 200)); });
  for (const d of ['Page', 'Runtime', 'Network', 'Performance']) await cdp(d + '.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
  await cdp('Emulation.setFocusEmulationEnabled', { enabled: true }); await cdp('Emulation.setCPUThrottlingRate', { rate: cpu });
  if (network) await cdp('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
  const seed = { '@ps1_gorev_karti/todos_v1': tasks(count), '@ps1_gorev_karti/seeded_v1': 1, '@ps1_gorev_karti/onboarding_v1': { completed: true, devForceShow: false }, '@ps1_gorev_karti/settings_v1': { themeMode: theme, liquidGlass: glass, crtEnabled: true, hapticsEnabled: true, soundEnabled: false, motionMode: 'smooth', language: 'tr' }, '@butino/countdowns_v1': [{ id: '1', title: 'Final', kind: 'exam', targetMs: Date.now() + 9e8 }] };
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if(!localStorage.__s){localStorage.__s=1;localStorage.setItem('@butino/mascot_v1','buti');for(const [k,v] of Object.entries(${JSON.stringify(seed)}))localStorage.setItem(k,JSON.stringify(v))}
    window.__m={long:0,longs:0,lcp:0,shell:0,ready:0};new PerformanceObserver(l=>{for(const e of l.getEntries()){__m.long+=Math.max(0,e.duration-50);__m.longs++}}).observe({type:'longtask',buffered:true});
    new PerformanceObserver(l=>{for(const e of l.getEntries())__m.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});
    const look=()=>{const r=document.getElementById('root');if(r&&!__m.shell&&r.childElementCount)__m.shell=performance.now();const t=[...document.querySelectorAll('[aria-label$="sekmesi"]')];const cover=t.length>=4&&document.elementFromPoint(195,300);if(t.length>=4&&/Görev \\d/.test(document.body.innerText)&&cover&&!cover.closest('[inert]')){__m.ready=performance.now();return}requestAnimationFrame(look)};requestAnimationFrame(look);` });
  const js = async (e) => { const r = await cdp('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 300)); return r.result.value; };
  const metrics = async () => Object.fromEntries((await cdp('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const find = (l) => js(`(()=>{const e=[...document.querySelectorAll('[aria-label]')].find(e=>e.getAttribute('aria-label').startsWith(${JSON.stringify(l)})&&!e.closest('[inert],[aria-hidden=true]')&&e.getBoundingClientRect().width>0);if(!e)return null;const r=e.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}})()`);
  const tap = async (l, wait = 500) => { let b; for (let i = 0; i < 25 && !b; i++) { b = await find(l); if (!b) await sleep(120); } if (!b) throw new Error('not found ' + l); await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [b] }); await sleep(30); await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(wait); };
  await cdp('Page.navigate', { url: `http://127.0.0.1:${8200 + builds.indexOf(build)}/focusflow${path}` });
  const ready = async () => { for (let i = 0; i < 400; i++) { if (await js('window.__m?.ready').catch(() => 0)) return true; await sleep(100); } return false; };
  return { cdp, js, metrics, find, tap, ready, errors, traffic: () => ({ bytes, requests }), async work(ms) { const a = await metrics(); await sleep(ms); const b = await metrics(); const s = b.Timestamp - a.Timestamp; const per = (k) => Math.round((b[k] - a[k]) / s * 10000) / 10; return { task: per('TaskDuration'), script: per('ScriptDuration'), style: per('RecalcStyleDuration'), layout: per('LayoutDuration') }; },
    frames: async (run) => { await js(`window.__f=[];window.__on=true;(function t(p){requestAnimationFrame(n=>{if(p)__f.push(n-p);if(__on)t(n)})})(0)`); await run(); return js(`(()=>{__on=false;const f=__f.slice(1).sort((a,b)=>a-b);return{n:f.length,p50:+f[f.length>>1]?.toFixed(1),p95:+f[Math.floor(f.length*.95)]?.toFixed(1),over34:f.filter(x=>x>34).length,worst:+f.at(-1)?.toFixed(0)}})()`); },
    heap: async () => { await cdp('HeapProfiler.enable'); await cdp('HeapProfiler.collectGarbage'); return Math.round((await cdp('Runtime.getHeapUsage')).usedSize / 1e5) / 10; }, close: () => send('Target.disposeBrowserContext', { browserContextId }) };
}
const median = (list) => { const s = list.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? Math.round(s[s.length >> 1] * 10) / 10 : null; };
const summary = (rows) => Object.fromEntries(Object.keys(rows[0] ?? {}).map((k) => [k, median(rows.map((r) => r[k]))]));
const loads = Object.fromEntries(builds.map((b) => [b, []]));
for (let i = 0; i < RUNS; i++) for (const b of i % 2 ? [...builds].reverse() : builds) {
  const p = await page(b, { network: true }); const ok = await p.ready(); await sleep(1500);
  const m = await p.js(`({fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??0,lcp:__m.lcp,shell:__m.shell,ready:__m.ready,blocked:__m.long,longs:__m.longs,cls:0})`);
  loads[b].push({ ...m, ...p.traffic() }); if (!ok || p.errors.length) console.log('load problem', b, ok, p.errors.slice(0, 2)); await p.close();
}
for (const b of builds) console.log('LOAD', b, JSON.stringify(summary(loads[b])));
if (process.env.LOADS_ONLY) { chrome.kill(); process.exit(0); }
const scenes = {
  'idle list': async (b) => { const p = await page(b); await p.ready(); await sleep(2500); const r = await p.work(4000); await p.close(); return r; },
  'timer running, focus': async (b) => { const p = await page(b, { path: '/pomodoro' }); await p.ready().catch(() => {}); await sleep(2500); await p.tap('Sayacı başlat', 2500); const r = await p.work(6000); await p.close(); return r; },
  'timer running, list': async (b) => { const p = await page(b, { path: '/pomodoro' }); await sleep(3500); await p.tap('Sayacı başlat', 1500); await p.tap('Liste sekmesi', 2000); const r = await p.work(6000); await p.close(); return r; },
  'timer running, ultra': async (b) => { const p = await page(b, { path: '/pomodoro', theme: 'ultra-liquid' }); await sleep(4000); await p.tap('Sayacı başlat', 3000); const r = await p.work(6000); await p.close(); return r; },
  'tab switching': async (b) => { const p = await page(b); await p.ready(); await sleep(2000); const r = await p.frames(async () => { for (const t of ['Odak', 'Geri Sayım', 'Profil', 'Liste', 'Odak', 'Liste']) await p.tap(t + ' sekmesi', 600); }); r.heap = await p.heap(); await p.close(); return r; },
  'tab switching, glass': async (b) => { const p = await page(b, { theme: 'liquid', glass: true }); await p.ready(); await sleep(2000); const r = await p.frames(async () => { for (const t of ['Odak', 'Geri Sayım', 'Profil', 'Liste', 'Odak', 'Liste']) await p.tap(t + ' sekmesi', 600); }); await p.close(); return r; },
  '500 tasks': async (b) => { const p = await page(b, { count: 500 }); await p.ready(); const m = await p.js('({ready:__m.ready,blocked:__m.long})'); await sleep(1500); const f = await p.frames(async () => { for (let i = 0; i < 12; i++) { await p.cdp('Input.synthesizeScrollGesture', { x: 195, y: 600, yDistance: -500, speed: 2500 }).catch(() => {}); } }); await p.close(); return { ...m, ...f }; },
};
for (const [name, run] of Object.entries(scenes)) {
  const rows = Object.fromEntries(builds.map((b) => [b, []]));
  for (let i = 0; i < 3; i++) for (const b of builds) { try { rows[b].push(await run(b)); } catch (e) { console.log('scene problem', name, b, String(e.message).slice(0, 200)); } }
  for (const b of builds) if (rows[b].length) console.log('RUN', name, '|', b, JSON.stringify(summary(rows[b])));
}
chrome.kill(); process.exit(0);
