// Temporary: drives the exported web build in the CI runner's own Chrome at phone size.
// No new dependency: Node's WebSocket speaks the DevTools protocol directly.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const [dist, out, only = '', part = ''] = process.argv.slice(2);
const PORT = 8137, HOST = 'http://butino.test:' + PORT;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await mkdir(out, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, HOST).pathname));
  if (path === '/__frame') {
    res.writeHead(200, { 'content-type': 'text/html' });
    const same = new URL(req.url, HOST).searchParams.has('opaque') ? '' : 'allow-same-origin ';
    return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#fff}iframe{display:block;border:0;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts ' + same + 'allow-forms allow-popups allow-modals" src="/"></iframe>');
  }
  for (const file of [join(dist, path), join(dist, 'index.html')]) {
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
      return res.end(body);
    } catch {}
  }
  res.writeHead(404); res.end();
}).listen(PORT);

const chrome = spawn(process.env.CHROME ?? 'google-chrome', ['--headless=new', '--no-sandbox', '--hide-scrollbars', '--mute-audio',
  '--remote-debugging-port=9333', '--user-data-dir=/tmp/visual-profile', '--host-resolver-rules=MAP butino.test 127.0.0.1',
  '--force-color-profile=srgb', '--disable-features=IsolateSandboxedIframes', 'about:blank'], { stdio: 'ignore' });
let version;
for (let i = 0; i < 60 && !version; i++) { await sleep(250); version = await fetch('http://127.0.0.1:9333/json/version').then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let seq = 0; const waiting = new Map(); const listeners = new Set();
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.reject(new Error(w.method + ': ' + m.error.message)) : w.resolve(m.result); }
  else listeners.forEach((l) => l(m));
});
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = ++seq; waiting.set(id, { resolve, reject, method }); ws.send(JSON.stringify({ id, method, params, sessionId }));
});

const DAY = 86400000, now = Date.now();
const key = (o) => { const d = new Date(now + 3 * 3600000 + o * DAY); return d.toISOString().slice(0, 10); };
const todos = [
  { id: 't1', title: 'Matematik finaline çalış', note: 'Önce türev, sonra integral soruları', completed: false, category: 'acil', priority: 'yuksek', schedule: 'today', createdAt: now - 5000, pomodoroCount: 3,
    subtasks: [{ id: 's1', title: 'Türev özeti çıkar', done: true }, { id: 's2', title: '20 integral sorusu', done: false }, { id: 's3', title: 'Eski sınavı çöz', done: false }] },
  { id: 't2', title: 'Topluluk sunumunu bitir', completed: false, category: 'is', priority: 'yuksek', schedule: 'today', createdAt: now - 9000 },
  { id: 't3', title: 'Market alışverişi', note: 'Süt, yumurta, kahve', completed: false, category: 'kisisel', priority: 'orta', schedule: 'today', createdAt: now - 12000 },
  { id: 't4', title: 'Kütüphane kitaplarını iade et', completed: false, category: 'genel', priority: 'orta', schedule: 'tomorrow', createdAt: now - 15000 },
  { id: 't5', title: 'Akşam yürüyüşü', completed: false, category: 'kisisel', priority: 'dusuk', schedule: 'today', createdAt: now - 18000 },
  { id: 't6', title: 'E-postaları yanıtla', completed: true, category: 'is', priority: 'orta', schedule: 'today', createdAt: now - 21000 },
  { id: 't7', title: 'Odayı topla', completed: true, category: 'kisisel', priority: 'dusuk', schedule: 'today', createdAt: now - 24000 },
];
const history = Object.fromEntries([[-6, 50, 2], [-5, 75, 3], [-4, 25, 1], [-3, 100, 4], [-2, 0, 0], [-1, 80, 3], [0, 50, 2]].map(([o, minutes, sessions]) => [key(o), { minutes, sessions }]));
const events = [
  { id: 'c1', title: 'Matematik finali', kind: 'exam', targetMs: now + 12 * DAY + 5 * 3600000 },
  { id: 'c2', title: 'Proje teslimi', kind: 'deadline', targetMs: now + 20 * DAY },
  { id: 'c3', title: 'Doğum günü', kind: 'special_day', targetMs: now + 41 * DAY },
];
const log = [0, 1, 2].map((i) => ({ id: 'l' + i, mode: i === 1 ? 'stopwatch' : 'pomodoro', minutes: [25, 40, 25][i], todoTitle: ['Matematik finaline çalış', null, 'Topluluk sunumunu bitir'][i], completedAt: now - i * 5400000 - 600000 }));
// Slow clock for smooth video: the page lives at k speed, frames are played back at 1/k.
// Which cue starts when, on the real clock: the page never sounds, but the log says what it would have played.
const EARS = `;(()=>{const now=Date.now.bind(Date),L=window.__cues=[],names=new WeakMap(),of=window.fetch;
  window.fetch=async(...a)=>{const r=await of(...a);const u=String(a[0]?.url??a[0]);if(/\\.wav/.test(u)){const b=r.arrayBuffer.bind(r);r.arrayBuffer=async()=>{const x=await b();names.set(x,u.split('/').pop().split('.')[0]);return x}}return r};
  const P=(window.BaseAudioContext??AudioContext).prototype,d=P.decodeAudioData;P.decodeAudioData=function(b,...r){const n=names.get(b);const p=d.call(this,b,...r);return p.then(x=>{names.set(x,n);return x})};
  const s=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){L.push([now()/1000,names.get(this.buffer)??'?',this.playbackRate.value,this.__gain??1,a[0]?Math.max(0,a[0]-this.context.currentTime):0]);return s.apply(this,a)};
  Navigator.prototype.vibrate=function(v){L.push([now()/1000,'~',JSON.stringify(v)]);return true}})();`;
const slowClock = (k) => `;(()=>{const k=${k},pn=performance.now.bind(performance),p0=pn(),RD=Date,d0=RD.now(),now=()=>d0+(RD.now()-d0)*k;performance.now=()=>p0+(pn()-p0)*k;const ts=Object.getOwnPropertyDescriptor(Event.prototype,'timeStamp').get;Object.defineProperty(Event.prototype,'timeStamp',{configurable:true,get(){return p0+(ts.call(this)-p0)*k}});
  window.Date=class extends RD{constructor(...a){a.length?super(...a):super(now())}static now(){return now()}};const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=(f)=>raf(()=>f(performance.now()));
  const st=setTimeout.bind(window),si=setInterval.bind(window);window.setTimeout=(f,d=0,...a)=>st(f,d/k,...a);window.setInterval=(f,d=0,...a)=>si(f,d/k,...a)})();`;
export const seed = ({ theme = 'klasik', glass = false, empty = false, timer = null, reduced = false, probe = false, hour = null, sound = false, first = false, extra = {}, todos: tasks = todos } = {}) => {
  const p = '@ps1_gorev_karti/';
  const local = {
    [p + 'todos_v1']: empty ? [] : tasks, [p + 'seeded_v1']: 1, [p + 'onboarding_v1']: { completed: !first, devForceShow: false },
    [p + 'settings_v1']: { themeMode: theme, liquidGlass: glass, crtEnabled: true, hapticsEnabled: true, soundEnabled: sound, motionMode: reduced ? 'system' : 'smooth', language: 'tr', ...extra },
    [p + 'pomodoro_stats_v1']: { dateKey: key(0), completedSessions: empty ? 0 : 2, totalFocusMinutes: empty ? 0 : 50 },
    [p + 'focus_history_v1']: empty ? {} : history, [p + 'session_log_v1']: empty ? [] : log,
    '@butino/countdowns_v1': empty ? [] : events,
  };
  const entries = Object.entries(local).map(([k, v]) => [k, JSON.stringify(v)]).concat([['@butino/mascot_v1', 'buti']]);
  return `if(!sessionStorage.__s){sessionStorage.__s=1;for(const [k,v] of ${JSON.stringify(entries)})localStorage.setItem(k,v);${timer ? `sessionStorage.setItem('@butino/pomodoro_timer_v1',${timer});` : ''}}${probe ? PROBE : ''}${hour === null ? '' : `;Date.prototype.getHours=()=>${Math.floor(hour)};Date.prototype.getMinutes=()=>${Math.round((hour % 1) * 60)}`}`;
};

// Logs when a theme change starts, commits and becomes visible, and samples a few colours on every frame.
const PROBE = `;(()=>{const T=window.__tl=[];const at=(k,v)=>T.push([Math.round(performance.now()*10)/10,k,v]);
  const start=document.startViewTransition;if(start)document.startViewTransition=function(cb){at('vt-call');const vt=start.call(document,async()=>{at('vt-update');await cb();at('vt-resolved')});vt.ready.then(()=>at('vt-ready'),e=>at('vt-skipped',String(e)));vt.finished.then(()=>at('vt-finished'),()=>{});return vt};
  addEventListener('click',()=>at('click'),true);
  let last='';const css=(e,p)=>e?getComputedStyle(e)[p]:'-';
  const tick=()=>{const live=[...document.querySelectorAll('[data-testid^=tab-pane-]')].find(e=>e.getAttribute('aria-hidden')!=='true');
    const btn=[...(live??document).querySelectorAll('[aria-label^="Temay"]')][0];const tile=document.querySelector('[data-testid=precision-focus-dial]');
    let well=tile;while(well&&css(well,'backgroundColor')==='rgba(0, 0, 0, 0)')well=well.parentElement;let page=btn?.parentElement;while(page&&css(page,'backgroundColor')==='rgba(0, 0, 0, 0)')page=page.parentElement;
    const now=[css(page,'backgroundColor'),css(btn,'backgroundColor'),css(btn?.querySelector('path,rect'),'fill'),css(well,'backgroundColor'),css(document.querySelector('[data-testid*=dock]'),'backgroundColor'),document.documentElement.dataset.butinoMaterial??'',document.documentElement.dataset.theme??''].join('|');
    if(now!==last){last=now;at('look',now)}requestAnimationFrame(tick)};addEventListener('load',()=>requestAnimationFrame(tick))})()`;
const report = { errors: [], audits: {}, failures: [], fps: {} };
async function scene(name, options, run) {
  if ((only && !name.match(new RegExp(only))) || (part && !name.match(new RegExp(part)))) return;
  const { browserContextId } = await send('Target.createBrowserContext');
  const [W, H] = options.size ?? [390, 844];
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, width: W, height: H });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const cdp = (method, params) => send(method, params, sessionId);
  let frames = null, inner;
  const listen = (m) => {
    if (m.sessionId !== sessionId) return;
    if (options.frame && m.method === 'Runtime.executionContextCreated' && m.params.context.auxData?.isDefault && m.params.context.auxData.frameId !== targetId) inner = m.params.context.id;
    if (m.method === 'Page.screencastFrame') {
      if (frames) frames.push({ t: m.params.metadata.timestamp, data: m.params.data });
      void cdp('Page.screencastFrameAck', { sessionId: m.params.sessionId }).catch(() => {});
    } else if (m.method === 'Runtime.exceptionThrown') report.errors.push([name, m.params.exceptionDetails.exception?.description?.slice(0, 400) ?? m.params.exceptionDetails.text]);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') report.errors.push([name, m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 400)]);
  };
  listeners.add(listen);
  await cdp('Page.enable'); await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: true });
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Istanbul' });
  if (options.throttle) await cdp('Emulation.setCPUThrottlingRate', { rate: options.throttle });
  if (options.reduced) await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: EARS + (options.slow ? slowClock(options.slow) : '') + (options.frame === 'opaque' ? `try{${seed(options)}}catch{}` : seed(options)) });
  await cdp('Page.navigate', { url: HOST + (options.frame ? '/__frame' + (options.frame === 'opaque' ? '?opaque' : '') : (process.env.BASE ?? '') + (options.path ?? '/')) });
  const js = async (expression) => { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, ...(options.frame && inner ? { contextId: inner } : {}) }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'eval'); return r.result.value; };
  const find = (label, nth = 0) => js(`(()=>{const L=${JSON.stringify(label)};const ok=e=>{if(e.closest('[inert],[aria-hidden=true]'))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.left<${W}&&r.right>0};
    const q=[...document.querySelectorAll('[aria-label]')].filter(e=>e.getAttribute('aria-label').startsWith(L)&&ok(e));
    const t=q.length?q:[...document.querySelectorAll('[role=button],[role=tab],[role=radio],button,a')].filter(e=>e.textContent.trim().startsWith(L)&&ok(e));
    const e=t[${nth}];if(!e)return null;let r=e.getBoundingClientRect();if(r.top<0||r.bottom>${H}-70){e.scrollIntoView({block:'center'});r=e.getBoundingClientRect()}return{x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,l:r.left,t:r.top}})()`);
  const pace = options.slow ?? 1; const nap = (ms) => sleep(ms / pace); let touches = [];
  const touch = (type, x, y) => { touches.push([Date.now() / 1000, type, x, y]); return cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); };
  const api = {
    js, cdp, find, sleep: nap, touch,
    async tapAt(x, y, hold = 60) { await touch('touchStart', x, y); await nap(hold); await touch('touchEnd'); },
    async tap(label, { nth = 0, wait = 350, hold } = {}) {
      let b = null; for (let i = 0; i < 12 && !b; i++) { b = await find(label, nth); if (!b) await sleep(150); }
      if (!b) throw new Error('not found: ' + label);
      await api.tapAt(b.x, b.y, hold); await nap(wait);
    },
    async drag(x1, y1, x2, y2, { ms = 260, holdEnd = 0 } = {}) {
      await touch('touchStart', x1, y1); const n = Math.max(6, Math.round(ms / 16));
      for (let i = 1; i <= n; i++) { await touch('touchMove', x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n); await nap(12); }
      await nap(holdEnd); await touch('touchEnd');
    },
    // Parmak bir yay çizer: kadranın kolu gibi.
    async path(points, { ms = 200, holdEnd = 0 } = {}) {
      await touch('touchStart', ...points[0]); const step = ms / (points.length - 1);
      for (const point of points.slice(1)) { await nap(step); await touch('touchMove', ...point); }
      await nap(holdEnd); await touch('touchEnd');
    },
    type: (text) => cdp('Input.insertText', { text }),
    async still(label) { const { data } = await cdp('Page.captureScreenshot', { format: 'webp', quality: 90 }); await writeFile(join(out, `${label ?? name}.webp`), Buffer.from(data, 'base64')); },
    async record(label, fn) {
      const zoom = options.slow ? 2 : options.audit ? 1 : 1.25; touches = [];
      frames = []; await cdp('Page.startScreencast', { format: 'jpeg', quality: options.audit || options.slow ? 94 : 82, maxWidth: Math.round(W * zoom), maxHeight: Math.round(H * zoom), everyNthFrame: 1 });
      await sleep(250);
      let extra, cues = []; await js('__cues.length=0'); try { extra = await fn(); } finally {
        cues = await js('__cues').catch(() => []);
        await cdp('Page.stopScreencast'); const got = frames; frames = null;
        const dir = join(out, 'clip-' + label); await mkdir(dir, { recursive: true });
        await Promise.all(got.map((f, i) => writeFile(join(dir, String(i).padStart(4, '0') + '.jpg'), Buffer.from(f.data, 'base64'))));
        await writeFile(join(dir, 'times.json'), JSON.stringify(got.map((f) => f.t)));
        await writeFile(join(dir, 'touches.json'), JSON.stringify({ pace, touches, cues }));
        if (extra) await writeFile(join(dir, 'extra.json'), JSON.stringify(extra));
        report.fps[label] = got.length;
      }
    },
    async audit(label) {
      report.audits[label ?? name] = await js(`(()=>{const out=[];for(const e of document.querySelectorAll('[role=button],[role=checkbox],[role=radio],[role=tab],[role=switch],button,a[href],input,textarea')){
        if(e.closest('[inert],[aria-hidden=true]'))continue;const r=e.getBoundingClientRect();if(!r.width||!r.height||r.left>=${W}||r.right<=0)continue;
        if(r.width<44||r.height<44)out.push([(e.getAttribute('aria-label')||e.textContent||e.placeholder||'').slice(0,46),Math.round(r.width),Math.round(r.height)]);}
        const over=[...document.querySelectorAll('*')].filter(e=>{if(e.closest('[inert],[aria-hidden=true]'))return false;const r=e.getBoundingClientRect();return r.width&&r.right>${W}+1&&r.left<${W}&&e.textContent.trim()&&getComputedStyle(e).position!=='absolute'}).slice(0,5).map(e=>e.textContent.slice(0,40));
        return{small:out,over}})()`);
    },
  };
  try {
    for (let i = 0; i < 60; i++) { await sleep(250); if (await find(options.ready ?? 'Liste sekmesi').catch(() => null)) break; }
    if (options.slow) { await cdp('Animation.enable'); await cdp('Animation.setPlaybackRate', { playbackRate: options.slow }); }
    await nap(1300);
    await run(api);
  } catch (error) { report.failures.push([name, String(error.message ?? error)]); await api.still('FAIL-' + name).catch(() => {}); }
  listeners.delete(listen);
  await send('Target.disposeBrowserContext', { browserContextId });
}

if (process.env.SEEDS_OUT) await writeFile(process.env.SEEDS_OUT, JSON.stringify(Object.fromEntries([['klasik', false], ['klasik', true], ['liquid', true], ['ultra-liquid-light', false]].map(([theme, glass]) => [theme + (glass ? '-glass' : ''), seed({ theme, glass, probe: true })]))));
const { default: scenes } = await import(process.env.SCENES ?? './scenes.mjs');
await scenes(scene);
await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 1));
console.log('::group::report'); console.log(JSON.stringify(report)); console.log('::endgroup::');
chrome.kill(); process.exit(0);
