// Temporary: the open-air tour, filmed at quarter speed and played back at real speed.
const slow = 0.25, sound = true, HOME = { extra: { homeTheme: 'klasik' } };
const timer = (ms, phase = 'odak') => `JSON.stringify({phase:'${phase}',presetId:'klasik',customDurations:{},cycleCount:2,focusedTodoId:'t1',endTimestamp:Date.now()+${ms},pausedSeconds:null})`;
const until = async (p, left) => { for (let i = 0; i < 400; i++) { if (await p.js(`JSON.parse(sessionStorage.getItem('@butino/pomodoro_timer_v1')||'{}').endTimestamp-Date.now()<${left}`)) return; await p.sleep(20); } };
const F = 'Odak sekmesi', G = 'Geri Sayım sekmesi', L = 'Liste sekmesi', M = 'Profil sekmesi';
const sky = `(()=>{const e=[...document.querySelectorAll('[aria-label^="Temay"],[aria-label*="gece" i],[aria-label*="gündüz" i]')].find(e=>{const r=e.getBoundingClientRect();return r.width&&r.width<80&&r.left>=0&&r.right<=innerWidth&&!e.closest('[aria-hidden=true],[inert]')}).getBoundingClientRect();return[e.x+e.width/2,e.y+e.height/2]})()`;
export default async (scene) => {
  const clip = (name, options, run, before) => scene(name, { slow, sound, hour: 10, theme: 'open-air', ...HOME, ...options }, async (p) => {
    const missed = [], go = (label, wait = 700, o = {}) => p.tap(label, { wait, ...o }).catch((e) => { missed.push(String(e.message)); });
    if (before) await before(p, go);
    await p.record(name, async () => { await p.sleep(250); await run(p, go); });
    if (missed.length) console.log('RESULT missed', name, missed.join(' | '));
  });
  await clip('v1-kapi', { theme: 'klasik' }, async (p, go) => { await p.sleep(500); await go('Ayarlar', 1900); await p.tapAt(112, 295); await p.sleep(3600); });
  await clip('v2-liste', {}, async (p, go) => { await go('Matematik finaline çalış', 1500); await go('Topluluk sunumunu bitir', 1500); await go(F, 1300); });
  await clip('v3-dalis', { path: '/pomodoro' }, async (p, go) => { await go('50 dakika', 1000); await go('Sayacı başlat', 2700); await p.tapAt(186, 408); await p.sleep(1700); await go('Sayacı duraklat', 1900); }, async (p, go) => { await go(F, 900); });
  await clip('v4-bitis', { path: '/pomodoro', timer: timer(6200) }, async (p, go) => { await p.sleep(4600); await go('Görevi tamamla', 1200); await go('Molayı başlat', 2300); }, async (p, go) => { await go(F, 300); await until(p, 1300); });
  await clip('v5-gece', {}, async (p, go) => { await p.sleep(400); await p.tapAt(...await p.js(sky)); await p.sleep(2100); await go(F, 1000); await go(G, 1000); await go(M, 1200); });
  await clip('v6-gecedalis', { theme: 'open-air-night', hour: 22, path: '/pomodoro' }, async (p, go) => { await go('Sayacı başlat', 3600); }, async (p, go) => { await go(F, 900); });
  const swipe = (p, way, ms) => { const [dx, dy] = { l: [-110, 0], r: [110, 0], d: [0, 110], u: [0, -110] }[way]; return p.drag(195, 470, 195 + dx, 470 + dy, { ms }); };
  await clip('v7-oyun', { path: '/pomodoro' }, async (p) => { for (const way of 'dldldrdl') { await swipe(p, way, 120); await p.sleep(400); } }, async (p, go) => { await go(F, 900); await go('2048 mola oyununu aç', 1100); for (let i = 0; i < 88; i++) { await swipe(p, 'dldldldr'[i % 8], 40); await p.sleep(130); if (i % 16 === 15) { await swipe(p, 'u', 40); await p.sleep(130); } } await p.sleep(1200); });
  await clip('v8-donus', {}, async (p, go) => { await go('Ayarlar', 1700); await go('İçeri dön', 2400); });
  await clip('p1-selam', {}, async (p) => { await p.sleep(700); await p.tapAt(50, 72); await p.sleep(2400); }, async (p) => { await p.sleep(2600); });
  await clip('p2-dalis', { path: '/pomodoro' }, async (p, go) => { await p.sleep(900); await go('Sayacı başlat', 3600); await go('Sayacı duraklat', 2400); }, async (p, go) => { await go(F, 1500); });
  await clip('p3-bitis', { path: '/pomodoro', timer: timer(5200) }, async (p) => { await p.sleep(6200); }, async (p, go) => { await go(F, 300); await until(p, 1200); });
  await clip('p4-gece', { theme: 'open-air-night', hour: 22, path: '/pomodoro' }, async (p, go) => { await p.sleep(600); await go('Sayacı başlat', 3600); }, async (p, go) => { await go(F, 1500); });
};
