// The new moments, filmed slowly and played back at real speed.
const tabs = { list: 'Liste sekmesi', focus: 'Odak sekmesi', count: 'Geri Sayım sekmesi', me: 'Profil sekmesi' };
const soon = (ms) => `JSON.stringify({phase:'odak',presetId:'klasik',customDurations:{},cycleCount:2,focusedTodoId:'t1',endTimestamp:Date.now()+${ms},pausedSeconds:null})`;
const slow = 0.25;
const turn = async (p, from, to, ms) => {
  const c = await p.js(`(()=>{const e=document.querySelector('[data-testid=dial-crown]').getBoundingClientRect(),d=[...document.querySelectorAll('[data-testid=precision-focus-dial]')].map(e=>e.getBoundingClientRect()).find(r=>r.width>0&&r.left>=0&&r.right<=innerWidth);return{x:e.x+e.width/2,y:e.y+e.height/2,cx:d.x+d.width/2,cy:d.y+d.height/2}})()`);
  const r = Math.hypot(c.x - c.cx, c.y - c.cy);
  const at = (m) => { const a = m / 60 * 2 * Math.PI; return [c.cx + Math.sin(a) * r, c.cy - Math.cos(a) * r]; };
  await p.touch('touchStart', ...at(from)); await p.sleep(120); const n = Math.round(ms / 10);
  for (let i = 1; i <= n; i++) { const e = i / n; await p.touch('touchMove', ...at(from + (to - from) * (e * e * (3 - 2 * e)))); await p.sleep(9); }
  await p.sleep(220); await p.touch('touchEnd');
};
const theme = (p, wait) => p.tap('Temayı değiştir', { wait });
export default async (scene) => {
  await scene('gece', { slow, theme: 'klasik', path: '/pomodoro' }, (p) => p.record('gece', async () => { await p.sleep(450); await theme(p, 1250); await theme(p, 1150); await theme(p, 170); await theme(p, 950); }));
  await scene('ayar', { slow, theme: 'klasik', path: '/pomodoro' }, (p) => p.record('ayar', async () => { await p.sleep(350); await p.tap('Sistem ayarları', { wait: 900 }); await p.tap('Obsidyen Kehribar temasını seç', { wait: 1150 }); await p.tap('Ayarları kapat', { wait: 900 }); }));
  await scene('cam', { slow, theme: 'liquid', glass: true, path: '/pomodoro' }, (p) => p.record('cam', async () => { await p.sleep(450); await theme(p, 1400); await theme(p, 1200); }));
  await scene('ultra', { slow, theme: 'ultra-liquid', path: '/pomodoro', hour: 18.5 }, (p) => p.record('ultra', async () => { await p.sleep(500); await theme(p, 1500); await theme(p, 1200); }));
  await scene('kur', { slow, theme: 'ultra-liquid', hour: 21 }, (p) => p.record('kur', async () => { await p.sleep(300); await p.tap(tabs.focus, { wait: 1500 }); await p.tap('Sayacı başlat', { wait: 2300 }); }));
  await scene('kadran', { slow, theme: 'klasik', path: '/pomodoro' }, (p) => p.record('kadran', async () => { await p.sleep(350); await turn(p, 25, 43, 1300); await p.sleep(450); await p.tap('15 dakika', { wait: 900 }); }));
  for (const [name, look] of [['bitis', { theme: 'klasik' }], ['bitis-ultra', { theme: 'ultra-liquid', hour: 21 }]]) await scene(name, { slow, ...look, path: '/pomodoro', timer: soon(5200) }, async (p) => {
    for (let i = 0; i < 400; i++) { if (await p.js(`JSON.parse(sessionStorage.getItem('@butino/pomodoro_timer_v1')||'{}').endTimestamp-Date.now()<1250`)) break; await p.sleep(20); }
    await p.record(name, () => p.sleep(4200));
  });
  await scene('sayfa', { slow, theme: 'bios', glass: true }, (p) => p.record('sayfa', async () => { await p.sleep(300); await p.tap('Görevi düzenle: Matematik', { wait: 850 }); await p.drag(195, 125, 195, 215, { ms: 520, holdEnd: 160 }); await p.sleep(500); await p.tap('Kapat', { wait: 650 }); }));
  await scene('liste', { slow, theme: 'rose' }, (p) => p.record('liste', async () => { await p.sleep(300); await p.tap('Topluluk sunumunu bitir', { wait: 1250 }); await p.tap(tabs.count, { wait: 800 }); await p.tap(tabs.me, { wait: 1000 }); await p.tap(tabs.list, { wait: 700 }); }));
};
