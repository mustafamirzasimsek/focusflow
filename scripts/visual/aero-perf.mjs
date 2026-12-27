// Temporary: how smooth is every movement on a slow phone? Frame gaps, answer time and who eats the time.
const tabs = { list: 'Liste sekmesi', focus: 'Odak sekmesi', count: 'Geri Sayım sekmesi', me: 'Profil sekmesi' };
const [THEME = 'klasik', GLASS = '', RATE = '4', PROFILE = ''] = (process.env.PERF ?? '').split(',');
const rate = Number(RATE), P = '/pomodoro';
const timer = (ms, phase = 'odak') => `JSON.stringify({phase:'${phase}',presetId:'klasik',customDurations:{},cycleCount:2,focusedTodoId:'t1',endTimestamp:Date.now()+${ms},pausedSeconds:null})`;
const METER = `(()=>{if(window.__m)return;const m=window.__m={on:false,f:[],ev:[],loaf:[]};
  const tick=t=>{if(!m.on)return;m.f.push(performance.now());requestAnimationFrame(tick)};
  new PerformanceObserver(l=>{for(const e of l.getEntries())if(m.on)m.ev.push([e.name,e.duration,e.processingStart-e.startTime,e.processingEnd-e.processingStart])}).observe({type:'event',durationThreshold:16});
  try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(m.on)m.loaf.push([e.duration,e.renderStart?e.startTime+e.duration-e.renderStart:0,e.scripts.map(s=>[(s.invoker||'').slice(0,60),s.sourceFunctionName,Math.round(s.duration),Math.round(s.forcedStyleAndLayoutDuration)])])}).observe({type:'long-animation-frame'})}catch{}
  m.start=()=>{m.f=[];m.ev=[];m.loaf=[];m.on=true;requestAnimationFrame(tick)};
  m.stop=()=>{m.on=false;const d=m.f.slice(1).map((t,i)=>t-m.f[i]);return{n:d.length,span:d.reduce((a,b)=>a+b,0),d:d.map(x=>Math.round(x*10)/10),ev:m.ev,loaf:m.loaf}}})()`;
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const table = {}, hot = {};
export default async (scene) => {
  const measure = (p) => async (name, act, ms = 800) => {
    await p.js(METER);
    const metrics = async () => Object.fromEntries((await p.cdp('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    await p.cdp('Performance.enable');
    const a = await metrics();
    if (PROFILE) { await p.cdp('Profiler.enable'); await p.cdp('Profiler.setSamplingInterval', { interval: 500 }); await p.cdp('Profiler.start'); }
    await p.js('__m.start()'); await act(); await p.sleep(ms);
    const r = await p.js('__m.stop()');
    if (PROFILE) {
      const { profile } = await p.cdp('Profiler.stop'); const byId = new Map(profile.nodes.map((n) => [n.id, n])); const self = {};
      profile.samples.forEach((id, i) => { const n = byId.get(id), f = n.callFrame; const k = (f.functionName || '(anon)') + ':' + f.url.split('/').pop().slice(0, 12) + ':' + f.lineNumber; self[k] = (self[k] ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000; });
      const parent = new Map(); profile.nodes.forEach((n) => (n.children ?? []).forEach((c) => parent.set(c, n.id)));
      const total = {}; profile.samples.forEach((id, i) => { const seen = new Set(); for (let q = id; q; q = parent.get(q)) { const f = byId.get(q).callFrame, k = (f.functionName || '(anon)') + ':' + f.lineNumber; if (!seen.has(k)) { seen.add(k); total[k] = (total[k] ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000; } } });
      const top = (o, n) => Object.entries(o).filter(([k]) => !/^\((idle|program|root|garbage)/.test(k)).sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => k + '=' + Math.round(v)).join(' ');
      const own = Object.fromEntries(Object.entries(total).filter(([k]) => /^(use)?[A-Z]\w+:/.test(k) && !/^(View|Text|Pressable|StyleSheet|Animated|ForwardRef|Provider|Svg|Path|Rect|G|Circle|TouchableOpacity|HTML|DOM|IntersectionObserver|ResizeObserver|MessagePort):/.test(k)));
      (hot[name] ??= []).push('self ' + top(self, 10) + '\nRESULT hot2 ' + name + ' ' + top(own, 40));
    }
    const b = await metrics(); const diff = (k) => Math.round((b[k] - a[k]) * (k.endsWith('Duration') ? 1000 : 1));
    (table[name] ??= []).push({ frames: r.n, fps: r.n / (r.span / 1000), worst: Math.max(...r.d), miss: r.d.filter((x) => x > 25).length, bad: r.d.filter((x) => x > 50).length, jank: r.d.reduce((s, x) => s + Math.max(0, x - 17), 0),
      answer: Math.max(0, ...r.ev.filter((e) => /pointerup|click|touchend/.test(e[0])).map((e) => e[1])), script: diff('ScriptDuration'), layout: diff('LayoutDuration'), style: diff('RecalcStyleDuration'), task: diff('TaskDuration'), layouts: diff('LayoutCount'), styles: diff('RecalcStyleCount'), loaf: r.loaf, d: r.d });
  };
  const go = (name, options, run) => scene(name, { theme: THEME, glass: GLASS === 'cam', sound: true, throttle: rate, ...options }, async (p) => {
    const m = measure(p); const tap = (label, o = {}) => () => p.tap(label, { wait: 0, ...o });
    await run(p, m, tap);
  });
  const REP = 3;
  const sky = `(()=>{const e=[...document.querySelectorAll('[aria-label^="Temay"],[aria-label*="gece" i],[aria-label*="gündüz" i]')].find(e=>{const r=e.getBoundingClientRect();return r.width&&r.width<80&&r.left>=0&&r.right<=innerWidth&&!e.closest('[aria-hidden=true],[inert]')}).getBoundingClientRect();return[e.x+e.width/2,e.y+e.height/2]})()`;
  await go('kapi', { theme: 'klasik', hour: 10 }, async (p, m, tap) => { for (let i = 0; i < REP; i++) {
    await p.tap('Ayarlar', { wait: 1500 }).catch(() => p.tap('Sistem ayarları', { wait: 1500 })); await m('kapı: dışarı', tap('Açık Hava’ya çık'), 2200);
    await p.tap('Ayarlar', { wait: 1500 }).catch(() => {}); await m('kapı: içeri', tap('İçeri dön'), 1800); } });
  await go('gokyuzu', { hour: 10 }, async (p, m) => { for (let i = 0; i < REP * 2; i++) await m(i % 2 ? 'gündüze' : 'geceye', async () => { await p.tapAt(...await p.js(sky)); }, 1500); });
  await go('dalis', { path: P, hour: 10 }, async (p, m, tap) => { for (let i = 0; i < REP; i++) { await m('dal', tap(i ? 'Sayaca devam' : 'Sayacı başlat'), 1900); await m('su altında', async () => {}, 1500); await m('yüzeye çık', tap('Sayacı duraklat'), 1500); } });
  await go('bosta', { hour: 10 }, async (p, m) => { await m('liste, ilk 1,5 sn', async () => {}, 1500); await p.sleep(70000); await m('liste, sakin', async () => {}, 1500); });
  await go('sekme', { hour: 10 }, async (p, m, tap) => { for (let i = 0; i < REP + 1; i++) { await m('sekme→odak', tap(tabs.focus)); await m('sekme→geri', tap(tabs.count)); await m('sekme→profil', tap(tabs.me)); await m('sekme→liste', tap(tabs.list)); } });
  await go('liste', { hour: 10 }, async (p, m, tap) => { for (let i = 0; i < REP; i++) { await m('tamamla', tap('Topluluk sunumunu bitir'), 900); await m('geri al', tap('Topluluk sunumunu bitir'), 900); await m('ayar aç', tap('Ayarlar'), 900); await m('ayar kapat', tap('Ayarları kapat')); await m('listeyi kaydır', async () => { await p.drag(195, 620, 195, 320, { ms: 260 }); }, 900); await p.drag(195, 320, 195, 640, { ms: 200 }); await p.sleep(500); } });
  await go('bitis', { path: P, hour: 10, timer: timer(9000) }, async (p, m, tap) => { await tap(tabs.focus)(); await m('bitiş', async () => { await p.sleep(7200); }, 3500); });
  const line = (k, v) => k.padEnd(20) + ['fps', 'worst', 'miss', 'bad', 'jank', 'answer', 'script', 'style', 'layout', 'layouts', 'styles', 'task'].map((c) => String(Math.round(med(v.map((x) => x[c])))).padStart(8)).join('');
  console.log('RESULT perf ' + [THEME, GLASS, 'x' + rate].join(' ')); console.log('RESULT ' + ''.padEnd(20) + ['fps', 'worst', 'miss', 'bad', 'jank', 'answer', 'script', 'style', 'layout', 'layouts', 'styles', 'task'].map((c) => c.padStart(8)).join(''));
  for (const [k, v] of Object.entries(table)) console.log('RESULT ' + line(k, v));
  for (const [k, v] of Object.entries(table)) { const w = v.flatMap((x) => x.loaf).sort((a, b) => b[0] - a[0]).slice(0, 2); if (w.length) console.log('RESULT loaf ' + k + ' ' + w.map(([d, r, s]) => Math.round(d) + '/' + Math.round(r) + ' ' + s.slice(0, 4).map((x) => x.join(',')).join(' ; ')).join(' || ').slice(0, 700)); }
  for (const [k, v] of Object.entries(table)) console.log('RESULT gaps ' + k + ' ' + v[v.length - 1].d.map((x) => Math.round(x)).join(' ').slice(0, 420));
  for (const [k, v] of Object.entries(hot)) console.log('RESULT hot ' + k + ' ' + v[v.length - 1]);
};
