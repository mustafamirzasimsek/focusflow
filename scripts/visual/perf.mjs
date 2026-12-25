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
  await go('sekme', {}, async (p, m, tap) => { for (let i = 0; i < REP + 1; i++) { await m('sekme→odak', tap(tabs.focus)); await m('sekme→geri', tap(tabs.count)); await m('sekme→profil', tap(tabs.me)); await m('sekme→liste', tap(tabs.list)); } });
  await go('liste', {}, async (p, m, tap) => {
    for (let i = 0; i < REP; i++) {
      await m('sayfa aç', tap('Yeni görev ekle')); await p.type('Deneme ' + i); await p.sleep(200); await m('görev kaydet', tap('Görevi kaydet'), 1100);
      await m('tamamla', tap('Topluluk sunumunu bitir'), 900); await m('geri al', tap('Topluluk sunumunu bitir'), 900);
      await m('alt adım aç', tap('Alt adımlar')); await m('alt adım kapat', tap('Alt adımlar'));
      await m('filtre', tap('Aktif')); await m('filtre tümü', tap('Tümü'));
      await m('kategori aç', tap('Kategoriler')); await m('kategori kapat', tap('Kategoriler'));
      await m('ayar aç', tap('Sistem ayarları'), 900); await m('ayar kapat', tap('Ayarları kapat'));
      await m('sil', tap('Görevi sil'), 900); await m('silmeyi geri al', tap('Son silme'), 900);
    }
    const b = await p.find('Görevi düzenle: Market'); await m('satır kaydır', async () => { await p.drag(b.x + 60, b.y, b.x - 60, b.y, { ms: 500, holdEnd: 100 }); }, 500);
    await m('listeyi kaydır', async () => { await p.drag(195, 620, 195, 320, { ms: 260 }); }, 900);
  });
  await go('odak', { path: P }, async (p, m, tap) => {
    const seat = await p.js(`(()=>{const e=[...document.querySelectorAll('[data-testid=precision-focus-dial]')].map(e=>e.getBoundingClientRect()).find(r=>r.width>0&&r.left>=0&&r.right<=innerWidth),k=document.querySelector('[data-testid=dial-crown]').getBoundingClientRect();return{x:e.x+e.width/2,y:e.y+e.height/2,r:Math.hypot(k.x+k.width/2-e.x-e.width/2,k.y+k.height/2-e.y-e.height/2)}})()`);
    const arc = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return [seat.x + Math.sin(a) * seat.r, seat.y - Math.cos(a) * seat.r]; });
    const at = async () => 6 * await p.js(`Number(document.querySelector('[data-testid=dial-crown]').getAttribute('aria-valuenow'))`);
    for (let i = 0; i < REP; i++) {
      let h = await at(); await m('kol çevir', async () => { await p.path(arc(h, h + (i % 2 ? -120 : 120), 50), { ms: 1000, holdEnd: 150 }); }, 200);
      h = await at(); await m('kol fırlat', async () => { await p.path(arc(h, h + (i % 2 ? -60 : 60), 8), { ms: 110 }); }, 1000);
      await m('hazır süre', tap('50 dakika')); await m('hazır süre 25', tap('25 dakika'));
      await m('başlat', tap('Sayacı başlat'), 1300); await m('sayaç işlerken', async () => {}, 2500); await m('duraklat', tap('Sayacı duraklat')); await m('sıfırla', tap('Sayacı sıfırla'), 500); await m('geri sar', tap('Sıfırlamayı onayla'), 900);
      await m('evre', tap('Kısa')); await m('evre odak', tap('Odak', { nth: 0 })); await m('kronometre', tap('Kronometre')); await m('kronometre başlat', tap('Başlat'), 1200); await m('kronometre işlerken', async () => {}, 2000); await tap('Duraklat')(); await p.sleep(300); await tap('Kronometreyi sıfırla')(); await p.sleep(900); await m('pomodoro', tap('Pomodoro'));
      await m('fikir aç', tap('Aklına gelen')); await p.type('Fikir'); await p.sleep(200); await m('fikir uçur', tap('Listeye Ekle'), 1100);
    }
  });
  for (let i = 0; i < 2; i++) await go('bitis' + i, { path: P, timer: timer(9000) }, async (p, m, tap) => {
    for (let k = 0; k < 400; k++) { if (await p.js(`JSON.parse(sessionStorage.getItem('@butino/pomodoro_timer_v1')||'{}').endTimestamp-Date.now()<300`)) break; await p.sleep(20); }
    await m('seans bitişi', async () => {}, 3200); await m('molayı başlat', tap('Molayı başlat'), 1500);
  });
  await go('ucus', {}, async (p, m, tap) => { for (let i = 0; i < REP; i++) { await m('görev uçuşu', tap('Bu görevde Pomodoro'), 1300); await tap(tabs.list)(); await p.sleep(900); } });
  await go('oyun', { path: P }, async (p, m, tap) => { await m('2048 aç', tap('2048 mola oyununu aç')); for (const [dx, dy] of [[-110, 0], [0, 110], [110, 0], [0, 110], [-110, 0]]) await m('2048 kaydır', () => p.drag(195, 470, 195 + dx, 470 + dy, { ms: 120 }), 500); });
  await go('tema', { path: P }, async (p, m, tap) => { for (let i = 0; i < REP; i++) await m('tema değiş', async () => { const b = await p.js(`(()=>{const e=[...document.querySelectorAll('[aria-label^="Temay"]')].find(e=>{const r=e.getBoundingClientRect();return r.width&&r.left>=0&&r.right<=innerWidth&&!e.closest('[aria-hidden=true],[inert]')}).getBoundingClientRect();return[e.x+e.width/2,e.y+e.height/2]})()`); await p.tapAt(...b); }, 1400); });
  const line = (k, v) => k.padEnd(20) + ['fps', 'worst', 'miss', 'bad', 'jank', 'answer', 'script', 'style', 'layout', 'layouts', 'styles', 'task'].map((c) => String(Math.round(med(v.map((x) => x[c])))).padStart(8)).join('');
  console.log('RESULT perf ' + [THEME, GLASS, 'x' + rate].join(' ')); console.log('RESULT ' + ''.padEnd(20) + ['fps', 'worst', 'miss', 'bad', 'jank', 'answer', 'script', 'style', 'layout', 'layouts', 'styles', 'task'].map((c) => c.padStart(8)).join(''));
  for (const [k, v] of Object.entries(table)) console.log('RESULT ' + line(k, v));
  for (const [k, v] of Object.entries(table)) { const w = v.flatMap((x) => x.loaf).sort((a, b) => b[0] - a[0]).slice(0, 2); if (w.length) console.log('RESULT loaf ' + k + ' ' + w.map(([d, r, s]) => Math.round(d) + '/' + Math.round(r) + ' ' + s.slice(0, 4).map((x) => x.join(',')).join(' ; ')).join(' || ').slice(0, 700)); }
  for (const [k, v] of Object.entries(table)) console.log('RESULT gaps ' + k + ' ' + v[v.length - 1].d.map((x) => Math.round(x)).join(' ').slice(0, 420));
  for (const [k, v] of Object.entries(hot)) console.log('RESULT hot ' + k + ' ' + v[v.length - 1]);
};
