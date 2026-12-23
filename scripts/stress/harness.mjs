// Temporary: puts the exported web build under stress in the CI runner's own Chrome, at phone size.
// Nothing leaves the machine: every host except the local file server is unresolvable, accounts are faked.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fakeAccounts } from './accounts.mjs';

const [out, sceneFile, only = ''] = process.argv.slice(2);
const DISTS = { guest: process.env.GUEST, account: process.env.ACCOUNT, pages: process.env.PAGES };
const PORTS = { guest: 8137, account: 8138, pages: 8139 };
const down = new Set();
const LANES = Number(process.env.LANES ?? 4);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await mkdir(out, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };
for (const [name, dist] of Object.entries(DISTS)) if (dist) createServer(async (req, res) => {
  if (down.has(name)) return req.socket.destroy();
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/focusflow/, '') || '/';
  for (const file of [join(dist, path), join(dist, 'index.html')]) {
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
      return res.end(body);
    } catch (error) { if (!/ENOENT|EISDIR|ENOTDIR/.test(error.code)) console.log('server', file, error.code); }
  }
  console.log('server 404', path);
  res.writeHead(404); res.end();
}).listen(PORTS[name]);

const chrome = spawn(process.env.CHROME ?? 'google-chrome', ['--headless=new', '--no-sandbox', '--hide-scrollbars', '--mute-audio', '--js-flags=--expose-gc',
  '--remote-debugging-port=9333', '--user-data-dir=/tmp/stress-profile', '--host-resolver-rules=MAP butino.test 127.0.0.1,MAP * ~NOTFOUND,EXCLUDE 127.0.0.1',
  '--disable-background-timer-throttling=false', 'about:blank'], { stdio: 'ignore' });
let version;
for (let i = 0; i < 80 && !version; i++) { await sleep(250); version = await fetch('http://127.0.0.1:9333/json/version').then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let seq = 0; const waiting = new Map(); const bySession = new Map();
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w?.reject(new Error(w.method + ': ' + m.error.message)) : w?.resolve(m.result); }
  else bySession.get(m.sessionId)?.(m);
});
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = ++seq; waiting.set(id, { resolve, reject, method }); ws.send(JSON.stringify({ id, method, params, sessionId }));
});

export const KEYS = {
  todos: '@ps1_gorev_karti/todos_v1', seeded: '@ps1_gorev_karti/seeded_v1', settings: '@ps1_gorev_karti/settings_v1',
  onboarding: '@ps1_gorev_karti/onboarding_v1', daily: '@ps1_gorev_karti/pomodoro_stats_v1', history: '@ps1_gorev_karti/focus_history_v1',
  log: '@ps1_gorev_karti/session_log_v1', countdowns: '@butino/countdowns_v1', editor: '@butino/countdown_editor_v1',
  timer: '@butino/pomodoro_timer_v1', mascot: '@butino/mascot_v1',
};
export const day = (offset = 0, base = Date.now()) => new Date(base + 3 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
export const task = (id, extra = {}) => ({ id, title: 'Görev ' + id, completed: false, category: 'genel', priority: 'orta', schedule: 'today', createdAt: Date.now() - 60000, ...extra });

// Adjustable wall clock and storage faults, installed before the app starts.
const INSTRUMENT = `(()=>{const RD=Date,ss=sessionStorage,gi=Storage.prototype.getItem,si=Storage.prototype.setItem;
  let off=Number(gi.call(ss,'__off')||0);
  class FD extends RD{constructor(...a){a.length?super(...a):super(RD.now()+off)}static now(){return RD.now()+off}}
  window.Date=FD;window.__shift=(ms)=>{off+=ms;si.call(ss,'__off',String(off))};window.__real=()=>RD.now();
  let fault=JSON.parse(gi.call(ss,'__fault')||'null');window.__denied=0;window.__writes=[];
  window.__faults=(f)=>{fault=f;si.call(ss,'__fault',JSON.stringify(f))};
  Storage.prototype.setItem=function(k,v){if(fault?.set&&new RegExp(fault.set).test(k)){window.__denied++;throw new DOMException('Quota','QuotaExceededError')}
    window.__writes.push(k);if(window.__writes.length>5000)window.__writes.shift();return si.call(this,k,v)};
  Storage.prototype.getItem=function(k){if(fault?.get&&new RegExp(fault.get).test(k)){window.__denied++;throw new DOMException('Denied','SecurityError')}return gi.call(this,k)};
  window.__peek=(k,s)=>gi.call(s?sessionStorage:localStorage,k);window.__poke=(k,v,s)=>si.call(s?sessionStorage:localStorage,k,v)})();`;

export function seedScript({ local = {}, session = {}, language = 'tr', motion = 'smooth', theme = 'klasik', glass = false, fresh = false, fault = null } = {}) {
  const base = fresh ? {} : {
    [KEYS.todos]: [task('a'), task('b'), task('c')], [KEYS.seeded]: 1, [KEYS.onboarding]: { completed: true, devForceShow: false },
    [KEYS.settings]: { themeMode: theme, liquidGlass: glass, crtEnabled: true, hapticsEnabled: true, soundEnabled: false, motionMode: motion, language },
    [KEYS.countdowns]: [], [KEYS.mascot]: 'buti',
  };
  const text = (v) => typeof v === 'string' ? v : JSON.stringify(v);
  const entries = Object.entries({ ...base, ...local }).filter(([, v]) => v !== undefined).map(([k, v]) => [k, text(v)]);
  return `if(!__peek('__seeded',1)){__poke('__seeded','1',1);if(!__peek('__seeded')){__poke('__seeded','1');for(const [k,v] of ${JSON.stringify(entries)})__poke(k,v)}
    for(const [k,v] of ${JSON.stringify(Object.entries(session))})__poke(k,typeof v==='string'?v:JSON.stringify(v),1);${fault ? `__faults(${JSON.stringify(fault)})` : ''}}`;
}
/** Timer checkpoint whose deadline is written when the page starts, so waiting time does not matter. */
export const running = (ms, extra = {}) => ({ __timer: { phase: 'odak', presetId: 'klasik', customDurations: {}, cycleCount: 0, focusedTodoId: null, pausedSeconds: null, ...extra }, ms });

const results = [];
const queue = [];
export function scene(name, options, run) { if (!options.skip && (!only || new RegExp(only).test(name)) && new RegExp(process.env.FILTER || '.').test(name)) queue.push({ name, options, run }); }

async function openPage(name, options, browserContextId, record, existingTarget) {
  const W = options.width ?? 390, H = options.height ?? 844;
  const targetId = existingTarget ?? (await send('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true, width: W, height: H })).targetId;
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const cdp = (method, params) => send(method, params, sessionId);
  const backend = options.backend;
  bySession.set(sessionId, (m) => {
    if (m.method === 'Runtime.exceptionThrown') record.errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 500) ?? m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) {
      const line = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300);
      (m.params.type === 'error' ? record.errors : record.warnings).push(line);
    } else if (m.method === 'Inspector.targetCrashed') record.errors.push('PAGE CRASHED');
    else if (m.method === 'Fetch.requestPaused') void backend.handle(m.params, cdp).catch((e) => record.errors.push('backend ' + e.message));
    else if (m.method === 'Network.requestWillBeSent' && !/^(http:\/\/(butino\.test|127\.0\.0\.1)|data:|blob:)/.test(m.params.request.url)) record.outside.push(m.params.request.url.slice(0, 120));
    else if (m.method === 'Page.javascriptDialogOpening') void cdp('Page.handleJavaScriptDialog', { accept: true });
  });
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Network.enable');
  if (backend) await cdp('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }] });
  await cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: true });
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp('Emulation.setTimezoneOverride', { timezoneId: options.zone ?? 'Europe/Istanbul' });
  await cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
  if (options.throttle) await cdp('Emulation.setCPUThrottlingRate', { rate: options.throttle });
  if (options.reduced) await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const session = { ...(options.session ?? {}) };
  let timer = '';
  if (options.timer) timer = `if(!__peek('__timer',1)){__poke('__timer','1',1);const t=${JSON.stringify(options.timer.__timer)};t.endTimestamp=Date.now()+${options.timer.ms};__poke(${JSON.stringify(KEYS.timer)},JSON.stringify(t),1)}`;
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: INSTRUMENT + (options.before ?? '') + seedScript({ ...options, session }) + ';' + timer });
  const js = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 200));
    return r.result.value;
  };
  const find = (label, nth = 0, exact = false) => js(`(()=>{const L=${JSON.stringify(label)};const ok=e=>{if(e.closest('[inert],[aria-hidden=true]'))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.left<${W}&&r.right>0};
    const hit=s=>${exact ? 's===L' : 's.startsWith(L)'};const q=[...document.querySelectorAll('[aria-label]')].filter(e=>hit(e.getAttribute('aria-label'))&&ok(e));
    const t=q.length?q:[...document.querySelectorAll('[role=button],[role=tab],[role=radio],button,a')].filter(e=>hit(e.textContent.trim())&&ok(e));
    const e=t.at(${nth});if(!e)return null;let r=e.getBoundingClientRect();if(r.top<0||r.bottom>${H}-60){e.scrollIntoView({block:'center'});r=e.getBoundingClientRect()}
    return{x:r.left+r.width/2,y:r.top+r.height/2,disabled:e.getAttribute('aria-disabled')==='true'}})()`);
  const touch = (type, x, y) => cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const api = {
    W, H, js, cdp, find, sleep, touch, targetId, record, backend,
    /** Records one expectation. `kind` is 'bug' for the behaviour under test, 'info' for measurements. */
    check(label, pass, detail = '') { record.checks.push({ label, pass: Boolean(pass), detail: typeof detail === 'string' ? detail : JSON.stringify(detail) }); },
    note(label, value) { record.notes.push([label, value]); },
    async tapAt(x, y, hold = 30) { await touch('touchStart', x, y); await sleep(hold); await touch('touchEnd'); },
    async tap(label, { nth = 0, wait = 300, hold, exact, tries = 14 } = {}) {
      let b = null; for (let i = 0; i < tries && !b; i++) { b = await find(label, nth, exact); if (!b) await sleep(130); }
      if (!b) throw new Error('not found: ' + label);
      await api.tapAt(b.x, b.y, hold); await sleep(wait); return b;
    },
    async drag(x1, y1, x2, y2, ms = 200) {
      await touch('touchStart', x1, y1); const n = Math.max(5, Math.round(ms / 16));
      for (let i = 1; i <= n; i++) { await touch('touchMove', x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n); await sleep(8); }
      await touch('touchEnd');
    },
    async fill(label, text) { await api.tap(label, { wait: 120 }); await cdp('Input.insertText', { text }); await sleep(120); },
    async key(key, code = key, vk = 0) { for (const type of ['rawKeyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk }); },
    read: async (key, inSession = false) => { const raw = await js(`__peek(${JSON.stringify(key)},${inSession})`); try { return JSON.parse(raw); } catch { return raw; } },
    raw: (key, inSession = false) => js(`__peek(${JSON.stringify(key)},${inSession})`),
    /** The digits roll, so the time is read from what a screen reader is given. */
    clock: () => js(`(()=>{const e=[...document.querySelectorAll('[aria-label]')].find(e=>/^(Süre|Kalan süre|Duration|Time remaining) [\\d:]+/.test(e.getAttribute('aria-label')));return e?.getAttribute('aria-label').match(/[\\d:]+/)[0]??null})()`),
    text: () => js(`(()=>{const p=[...document.querySelectorAll('[data-testid^=tab-pane-]')].find(e=>e.getAttribute('aria-hidden')!=='true');return (p??document.body).innerText})()`),
    allText: () => js('document.body.innerText'),
    until: async (test, ms = 8000, step = 100) => { const end = Date.now() + ms; for (;;) { const v = await test(); if (v) return v; if (Date.now() > end) return v; await sleep(step); } },
    async ready() { return api.until(() => find('Liste sekmesi').catch(() => null) , 25000, 150).then(async (v) => { if (!v) { v = await find('Tasks tab').catch(() => null); } await sleep(700); return v; }); },
    async reload({ wait = true } = {}) { await cdp('Page.reload'); if (wait) { await sleep(300); await api.ready(); } },
    async shot(label = '') { const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 60 }); await writeFile(join(out, `${name}${label ? '-' + label : ''}.jpg`), Buffer.from(data, 'base64')); },
    async another(extra = {}) { const p = await openPage(name, { ...options, ...extra }, browserContextId, record); await p.go(); return p; },
    async adopt(id) { return openPage(name, options, browserContextId, record, id); },
    targets: () => send('Target.getTargets').then((r) => r.targetInfos.filter((t) => t.browserContextId === browserContextId && t.type === 'page')),
    async go(path = options.path ?? '/') { await cdp('Page.navigate', { url: `http://${options.build === 'pages' ? '127.0.0.1' : 'butino.test'}:${PORTS[options.build ?? 'guest']}${path}` }); if (options.boot !== false) await api.ready(); },
    network(on) { on ? down.delete(options.build) : down.add(options.build); },
    async memory() { await cdp('HeapProfiler.enable'); await cdp('HeapProfiler.collectGarbage'); await cdp('HeapProfiler.collectGarbage'); const { usedSize } = await cdp('Runtime.getHeapUsage'); const { nodes, jsEventListeners } = await cdp('Memory.getDOMCounters'); return { mb: Math.round(usedSize / 1e5) / 10, nodes, jsEventListeners }; },
  };
  return api;
}

async function play({ name, options, run }) {
  const record = { name, checks: [], notes: [], errors: [], warnings: [], outside: [] };
  const started = Date.now();
  const { browserContextId } = await send('Target.createBrowserContext');
  let api;
  try {
    const opts = options.accounts ? { build: 'account', ...options, backend: fakeAccounts(options.accounts) } : options;
    api = await openPage(name, opts, browserContextId, record);
    await api.go();
    let guard; const limit = new Promise((_, reject) => { guard = setTimeout(() => reject(new Error('scene timed out')), options.limit ?? 90000); });
    await Promise.race([run(api), limit]).finally(() => clearTimeout(guard));
  } catch (error) { record.failure = String(error.message ?? error); }
  if (record.failure || record.checks.some((c) => !c.pass)) await api?.shot('FAIL').catch(() => {});
  record.ms = Date.now() - started;
  record.errors = [...new Set(record.errors)].slice(0, 8); record.warnings = [...new Set(record.warnings)].slice(0, 5); record.outside = options.accounts ? [] : [...new Set(record.outside)].slice(0, 5);
  results.push(record);
  await send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
}

const { default: load } = await import(sceneFile);
load({ scene, KEYS, day, task, running, sleep });
const shared = queue.filter((s) => !s.options.alone), alone = queue.filter((s) => s.options.alone);
await Promise.all(Array.from({ length: LANES }, async () => { while (shared.length) await play(shared.shift()); }));
while (alone.length) await play(alone.shift());
await writeFile(join(out, 'report.json'), JSON.stringify(results));
console.log('===REPORT-BEGIN===');
for (const r of results) console.log(JSON.stringify(r));
console.log('===REPORT-END===');
chrome.kill(); process.exit(0);
