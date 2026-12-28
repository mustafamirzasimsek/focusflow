// Films the exported Butino web build in Chrome one frame at a time.
// The page gets a virtual clock, so every frame is exactly 1/60 s of the app's own motion.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const [dist, out, name] = process.argv.slice(2);
const W = 390, H = 844, PORT = 8137, HOST = 'http://butino.test:' + PORT, FPS = 60, DT = 1000 / FPS;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await mkdir(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };
createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, HOST).pathname));
  for (const file of [join(dist, path), join(dist, 'index.html')]) {
    try { const body = await readFile(file); res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }); return res.end(body); } catch {}
  }
  res.writeHead(404); res.end();
}).listen(PORT);
const chrome = spawn(process.env.CHROME ?? 'google-chrome', ['--headless=new', '--no-sandbox', '--hide-scrollbars', '--mute-audio',
  '--remote-debugging-port=9333', '--user-data-dir=/tmp/ad-profile', '--host-resolver-rules=MAP butino.test 127.0.0.1',
  '--force-color-profile=srgb', '--disable-lcd-text', '--font-render-hinting=none', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
let version;
for (let i = 0; i < 80 && !version; i++) { await sleep(250); version = await fetch('http://127.0.0.1:9333/json/version').then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let seq = 0; const waiting = new Map(); const listeners = new Set();
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.reject(new Error(w.method + ': ' + m.error.message)) : w.resolve(m.result); } else listeners.forEach((l) => l(m));
});
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const id = ++seq; waiting.set(id, { resolve, reject, method }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

const DAY = 86400000, now = Date.parse('2026-12-22T11:40:00+03:00');
const key = (o) => new Date(now + 3 * 3600000 + o * DAY).toISOString().slice(0, 10);
const todos = [
  { id: 't1', title: 'Matematik finaline çalış', note: 'Önce türev, sonra integral', completed: false, category: 'acil', priority: 'yuksek', schedule: 'today', createdAt: now - 5000, pomodoroCount: 3,
    subtasks: [{ id: 's1', title: 'Türev özeti çıkar', done: true }, { id: 's2', title: '20 integral sorusu', done: false }, { id: 's3', title: 'Eski sınavı çöz', done: false }] },
  { id: 't2', title: 'Fizik formüllerini tekrar et', completed: false, category: 'genel', priority: 'yuksek', schedule: 'today', createdAt: now - 9000 },
  { id: 't3', title: 'Topluluk sunumunu bitir', completed: false, category: 'genel', priority: 'orta', schedule: 'today', createdAt: now - 12000 },
  { id: 't4', title: 'Kütüphaneye kitap iade et', completed: false, category: 'genel', priority: 'orta', schedule: 'tomorrow', createdAt: now - 15000 },
  { id: 't5', title: 'Akşam yürüyüşü', completed: false, category: 'kisisel', priority: 'dusuk', schedule: 'today', createdAt: now - 18000 },
  { id: 't6', title: 'Ders notlarını topla', completed: true, category: 'genel', priority: 'orta', schedule: 'today', createdAt: now - 21000 },
  { id: 't7', title: 'Çalışma masasını düzenle', completed: true, category: 'kisisel', priority: 'dusuk', schedule: 'today', createdAt: now - 24000 },
];
const history = Object.fromEntries([[-6, 50, 2], [-5, 75, 3], [-4, 25, 1], [-3, 100, 4], [-2, 50, 2], [-1, 80, 3], [0, 75, 3]].map(([o, minutes, sessions]) => [key(o), { minutes, sessions }]));
const events = [
  { id: 'c1', title: 'Matematik finali', kind: 'exam', targetMs: Date.parse('2027-01-04T09:00:00+03:00') },
  { id: 'c2', title: 'Fizik finali', kind: 'exam', targetMs: Date.parse('2027-01-08T13:30:00+03:00') },
  { id: 'c3', title: 'Proje teslimi', kind: 'deadline', targetMs: Date.parse('2027-01-15T17:00:00+03:00') },
];
// One log line per finished round, so the week's own numbers agree with each other.
const rounds = [[-6, [25, 25]], [-5, [25, 25, 25]], [-4, [25]], [-3, [25, 25, 25, 25]], [-2, [25, 25]], [-1, [25, 25, 30]], [0, [25, 25, 25]]];
const log = rounds.flatMap(([o, list]) => list.map((minutes, i) => ({ id: 'l' + o + '-' + i, mode: 'pomodoro', minutes, completedAt: now + o * DAY - (list.length - i) * 2700000,
  ...[{ todoTitle: 'Matematik finaline çalış', taskId: 't1', category: 'acil' }, { todoTitle: 'Fizik formüllerini tekrar et', taskId: 't2', category: 'genel' }, { todoTitle: 'Topluluk sunumunu bitir', taskId: 't3', category: 'genel' }][(i - o) % 3] }))).sort((a, b) => b.completedAt - a.completedAt);
const seed = ({ theme = 'klasik', glass = false, timer = null, mascot = 'buti', extra = {} } = {}) => {
  const p = '@ps1_gorev_karti/';
  const local = {
    [p + 'todos_v1']: todos, [p + 'seeded_v1']: 1, [p + 'onboarding_v1']: { completed: true, devForceShow: false },
    [p + 'settings_v1']: { themeMode: theme, liquidGlass: glass, crtEnabled: true, hapticsEnabled: true, soundEnabled: false, motionMode: 'smooth', language: 'tr' },
    [p + 'pomodoro_stats_v1']: { dateKey: key(0), completedSessions: 3, totalFocusMinutes: 75 },
    [p + 'focus_history_v1']: history, [p + 'session_log_v1']: log, '@butino/countdowns_v1': events, '@butino/2048/best_v1': 4820, ...extra,
  };
  const entries = Object.entries(local).map(([k, v]) => [k, JSON.stringify(v)]).concat([['@butino/mascot_v1', mascot]]);
  return `if(!sessionStorage.__s){sessionStorage.__s=1;for(const [k,v] of ${JSON.stringify(entries)})localStorage.setItem(k,v);${timer ? `sessionStorage.setItem('@butino/pomodoro_timer_v1',${timer});` : ''}}`;
};
// Virtual clock: `anim` drives rAF, performance.now and CSS/WAAPI motion; `wall` drives Date and timers (so the day can run fast while motion stays real).
const clock = `(()=>{const RealDate=Date,nCI=clearInterval.bind(window),nST=setTimeout.bind(window),nSI=setInterval.bind(window),nRAF=requestAnimationFrame.bind(window);
let vt=1000,wall=${now},ids=1;const T=new Map(),R=new Map(),S=new WeakMap();
class VDate extends RealDate{constructor(...a){a.length?super(...a):super(wall)}static now(){return Math.floor(wall)}}window.Date=VDate;
performance.now=()=>vt;Object.defineProperty(Event.prototype,'timeStamp',{get(){return vt}});
window.setTimeout=(f,d=0,...a)=>{const id=ids++;T.set(id,{due:wall+Math.max(0,+d||0),f,a});return id};
window.setInterval=(f,d=0,...a)=>{const id=ids++;T.set(id,{due:wall+Math.max(1,+d||0),every:Math.max(1,+d||0),f,a});return id};
window.clearTimeout=window.clearInterval=id=>{T.delete(id)};
window.requestAnimationFrame=f=>{const id=ids++;R.set(id,f);return id};window.cancelAnimationFrame=id=>{R.delete(id)};
window.requestIdleCallback=f=>window.setTimeout(()=>f({didTimeout:false,timeRemaining:()=>8}),1);window.cancelIdleCallback=window.clearTimeout;
let seedN=20261222;Math.random=()=>{seedN=(seedN*1664525+1013904223)>>>0;return seedN/4294967296};
const ch=new MessageChannel();let q=[];ch.port1.onmessage=()=>{const r=q.shift();r&&r()};const flush=()=>new Promise(r=>{q.push(r);ch.port2.postMessage(0)});
const run=f=>{try{typeof f==='function'?f():0}catch(e){console.error('vclock',e)}};
let busy=false;
const step=async(a,w)=>{vt+=a;wall+=w;
  for(let i=0;i<300;i++){let k=null,b=null;for(const [id,t] of T)if(t.due<=wall&&(!b||t.due<b.due)){k=id;b=t}if(!b)break;
    if(b.every){b.due+=b.every*Math.max(1,Math.ceil((wall-b.due)/b.every+1e-9))}else T.delete(k);run(()=>b.f(...b.a));if(i%4===3)await flush()}
  await flush();await flush();
  const c=[...R.values()];R.clear();for(const f of c)run(()=>f(vt));await flush();await flush();
  for(const an of document.getAnimations()){let s=S.get(an);if(!s){s={t:0,done:false};S.set(an,s);try{an.pause();an.currentTime=0}catch(e){}continue}
    if(s.done)continue;s.t+=a;const end=an.effect?an.effect.getComputedTiming().endTime:0;try{if(s.t>=end){s.done=true;an.finish()}else an.currentTime=s.t}catch(e){s.done=true}}
  await flush();await flush()};
window.__v={step:async(a,w)=>{while(busy)await flush();busy=true;try{await step(a,w)}finally{busy=false}},paint:()=>new Promise(r=>nRAF(()=>nRAF(r))),get wall(){return wall}};
let auto=nSI(()=>{if(!busy){busy=true;step(16,16).finally(()=>busy=false)}},8);window.__v.manual=()=>nCI(auto);
})()`;

const report = { name, errors: [], taps: [], marks: {}, frames: 0 };
async function open({ dpr = 3, path = '/', ...options } = {}) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const cdp = (method, params) => send(method, params, sessionId);
  listeners.add((m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Runtime.exceptionThrown') report.errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 400) ?? m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') report.errors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 400));
  });
  await cdp('Page.enable'); await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: true });
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Istanbul' });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: clock });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: seed(options) });
  await cdp('Page.navigate', { url: HOST + path });
  const js = async (expression) => { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'eval'); return r.result.value; };
  const find = (label, nth = 0) => js(`(()=>{const L=${JSON.stringify(label)};const ok=e=>{if(e.closest('[inert],[aria-hidden=true]'))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.left<${W}&&r.right>0};
    const q=[...document.querySelectorAll('[aria-label]')].filter(e=>e.getAttribute('aria-label').startsWith(L)&&ok(e));
    const t=q.length?q:[...document.querySelectorAll('[role=button],[role=tab],[role=radio],button,a')].filter(e=>e.textContent.trim().startsWith(L)&&ok(e));
    const e=t[${nth}];if(!e)return null;const r=e.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,l:r.left,t:r.top}})()`);
  for (let i = 0; i < 160; i++) { await sleep(250); if (await find('Liste sekmesi').catch(() => null)) break; }
  await sleep(2500);
  await js('window.__v.manual()'); await sleep(100);
  const touch = (type, x, y) => cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  let rec = null;
  const p = {
    js, find, cdp, touch,
    async step(wallMs = DT) {
      await js(`window.__v.step(${DT},${wallMs})`);
      if (rec) {
        await js('window.__v.paint()');
        const { data } = await cdp('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, ...(rec.clip ? { clip: { ...rec.clip, scale: 1 } } : {}) });
        const ok = rec.ff.stdin.write(Buffer.from(data, 'base64')); if (!ok) await new Promise((r) => rec.ff.stdin.once('drain', r));
        if (rec.probe) (report.probes ??= {})[rec.label] = [...((report.probes ?? {})[rec.label] ?? []), await js(rec.probe)];
        rec.n++; report.frames++;
      }
    },
    async run(ms) { for (let i = 0; i < Math.round(ms / DT); i++) await p.step(); },
    mark(label) { if (rec) (report.marks[rec.label] ??= []).push([label, rec.n]); },
    start(label, clip, alpha = false) {
      const ff = spawn('ffmpeg', alpha ? ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-c:v', 'png', '-pix_fmt', 'rgba', join(out, label + '.mov')] : ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv444p',
        '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv444p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', join(out, label + '.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
      rec = { label, clip, ff, n: 0, done: new Promise((r) => ff.on('close', r)) };
    },
    probe(expression) { rec.probe = expression; },
    async stop() { const r = rec; rec = null; r.ff.stdin.end(); await r.done; },
    async tap(label, { nth = 0, hold = 6 } = {}) {
      console.log('tap', label, report.frames);
      let b = null; for (let i = 0; i < 20 && !b; i++) { b = await find(label, nth); if (!b) await p.step(); }
      if (!b) throw new Error('not found: ' + label);
      if (rec) report.taps.push({ clip: rec.label, frame: rec.n, x: b.x, y: b.y, w: b.w, h: b.h, label });
      await touch('touchStart', b.x, b.y); for (let i = 0; i < hold; i++) await p.step(); await touch('touchEnd'); await p.step();
      return b;
    },
    async swipe(dx, dy, { x = 195, y = 470, n = 6 } = {}) {
      if (rec) report.taps.push({ clip: rec.label, frame: rec.n, x, y, dx, dy, n, label: 'swipe' });
      await touch('touchStart', x, y); for (let i = 1; i <= n; i++) { await touch('touchMove', x + dx * i / n, y + dy * i / n); await p.step(); } await touch('touchEnd'); await p.step();
    },
    async still(label, params = {}) { await js('window.__v.paint()'); const { data } = await cdp('Page.captureScreenshot', { format: 'png', ...params }); await writeFile(join(out, label + '.png'), Buffer.from(data, 'base64')); },
    // Every labelled element on the page with its box and corner, so the edit can place things without guessing.
    async rects(label) { (report.rects ??= {})[label] = await js(`[...document.querySelectorAll('[aria-label],[data-testid],[role=button],[role=dialog],[role=checkbox]')].map(e=>{const r=e.getBoundingClientRect();return r.width>3&&r.height>3&&r.right>0&&r.left<${W}&&r.bottom>0&&r.top<${H}&&!e.closest('[inert]')?{k:e.getAttribute('aria-label')??e.dataset.testid??e.textContent.trim().slice(0,40),id:e.dataset.testid??'',role:e.getAttribute('role')??'',b:[r.left,r.top,r.right,r.bottom].map(v=>+v.toFixed(2)),r:getComputedStyle(e).borderRadius}:null}).filter(Boolean)`); },
    rect: (sel) => js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return{x:r.left,y:r.top,width:r.width,height:r.height}})()`),
  };
  return p;
}
const { default: scenes } = await import('./sahneler.mjs');
try { await scenes[name](open, report, { writeFile, join, out, W, H, DT, FPS }); console.log('RESULT ' + name + ' ok'); } catch (e) { report.failure = String(e.stack ?? e); console.log('RESULT ' + name + ' error ' + report.failure); }
await writeFile(join(out, name + '.json'), JSON.stringify(report, null, 1)); console.log(JSON.stringify({ ...report, taps: report.taps.length }));
chrome.kill(); process.exit(0);
