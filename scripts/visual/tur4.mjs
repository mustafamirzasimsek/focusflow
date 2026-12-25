// Round four: the new movements, filmed at quarter speed.
const tabs = { list: 'Liste sekmesi', focus: 'Odak sekmesi', count: 'Geri Sayım sekmesi', me: 'Profil sekmesi' };
const P = '/pomodoro', now = Date.now();
const many = ['Matematik finaline çalış', 'Topluluk sunumunu bitir', 'Market alışverişi', 'Kütüphane kitaplarını iade et', 'Akşam yürüyüşü', 'Fizik ödevini yükle', 'Annemi ara', 'Bisikletin zincirini yağla', 'Kira dekontunu gönder', 'Not defterini temize çek', 'Bitkileri sula', 'Haftalık planı yaz', 'Eski fotoğrafları ayıkla', 'Spor çantasını hazırla']
  .map((title, i) => ({ id: 'm' + i, title, completed: i > 10, category: ['acil', 'is', 'kisisel', 'genel'][i % 4], priority: ['yuksek', 'orta', 'dusuk'][i % 3], schedule: 'today', createdAt: now - i * 4000 }));
const few = many.slice(0, 5).map((t, i) => ({ ...t, completed: i > 0 }));
export default async (scene) => {
  const clip = (name, options, run, before) => scene(name, { slow: 0.25, sound: true, ...options }, async (p) => {
    const missed = [], go = (label, wait = 700, o = {}) => p.tap(label, { wait, ...o }).catch((e) => { missed.push(String(e.message)); });
    if (before) await before(p, go);
    await p.record(name, async () => { await p.sleep(250); await run(p, go).catch((e) => missed.push(String(e.message))); });
    if (missed.length) console.log('RESULT missed', name, missed.join(' | '));
  });
  const box = (p, sel) => p.js(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.left>=0&&r.right<=innerWidth&&!e.closest('[inert]')}).getBoundingClientRect();return{x:e.x,y:e.y,w:e.width,h:e.height}})()`);
  const flick = async (p, y1, y2, ms) => { await p.drag(200, y1, 200, y2, { ms }); };
  await clip('1-baslik', { theme: 'klasik' }, async (p, go) => { await go('Görevi düzenle: Topluluk', 1100); await p.js(`(()=>{const i=[...document.querySelectorAll('input')].find(i=>i.value.startsWith('Topluluk'));i.focus();i.setSelectionRange(99,99)})()`); await p.type(' bugün'); await p.sleep(250); await go('Görevi kaydet', 1300); await go('Görevi düzenle: Market', 1000); await go('Kapat', 1200); });
  await clip('1-baslik-cam', { theme: 'ultra-liquid' }, async (p, go) => { await go('Görevi düzenle: Kütüphane', 1100); await go('Kapat', 1300); });
  await clip('1-kayan', { theme: 'bios' }, async (p, go) => { const a = await p.find('Tümü'), b = await p.find('Biten'), c = await p.find('Aktif'); await p.drag(a.x, a.y, b.x + 30, b.y, { ms: 620, holdEnd: 160 }); await p.sleep(800); await p.drag(b.x, b.y, c.x + 10, c.y, { ms: 180 }); await p.sleep(700); await go('Tümü', 700); });
  await clip('1-kaydir', { theme: 'klasik', todos: many }, async (p) => { await flick(p, 660, 300, 620); await p.sleep(700); await flick(p, 660, 360, 160); await p.sleep(1200); await flick(p, 360, 660, 200); await p.sleep(1200); });
  await clip('2-kaydir-cam', { theme: 'ultra-liquid', todos: many }, async (p) => { await flick(p, 640, 300, 620); await p.sleep(700); await flick(p, 640, 380, 160); await p.sleep(1200); });
  await clip('2-hepsi', { theme: 'klasik', todos: few }, async (p, go) => { await go('Matematik finaline', 2400); });
  await clip('2-tek', { theme: 'peach' }, async (p, go) => { await go('Topluluk sunumunu', 1600); });
  await clip('2-tus', { path: P, theme: 'klasik' }, async (p) => { const b = await box(p, '[data-testid=focus-primary-control]'); for (const at of [0.12, 0.88]) { await p.touch('touchStart', b.x + b.w * at, b.y + b.h / 2); await p.sleep(420); await p.touch('touchMove', b.x + b.w * at, b.y - 120); await p.sleep(60); await p.touch('touchEnd'); await p.sleep(500); } }, async (p, go) => { await go(tabs.focus, 900); });
  await clip('2-tus-cam', { path: P, theme: 'liquid', glass: true }, async (p) => { const b = await box(p, '[data-testid=focus-primary-control]'); for (const at of [0.12, 0.88]) { await p.touch('touchStart', b.x + b.w * at, b.y + b.h / 2); await p.sleep(420); await p.touch('touchMove', b.x + b.w * at, b.y - 120); await p.sleep(60); await p.touch('touchEnd'); await p.sleep(500); } }, async (p, go) => { await go(tabs.focus, 900); });
  await clip('3-hafta', { path: '/profile', theme: 'klasik' }, async (p) => { const b = await box(p, '[data-testid=weekly-bars]'); await p.drag(b.x + 12, b.y + 60, b.x + b.w - 14, b.y + 60, { ms: 1500, holdEnd: 250 }); await p.sleep(600); await p.tapAt(b.x + b.w * 0.36, b.y + 60); await p.sleep(1900); }, async (p, go) => { await go(tabs.me, 1500); });
  await clip('3-sayim', { path: '/countdown', theme: 'klasik' }, async (p, go) => { await go('Doğum günü', 1500); await go('Matematik finali', 1400); });
  await clip('3-geri-al', { theme: 'sage' }, async (p, go) => { await go('Görevi sil: Market', 1500); await go('Son silme', 1200); });
  await clip('3-ucus', { theme: 'klasik' }, async (p, go) => { await go('Bu görevde Pomodoro', 1500); });
  await clip('3-pencere', { theme: 'lilac' }, async (p, go) => { await go('Sistem ayarları', 1100); await go('Ayarları kapat', 800); await go('Yeni görev ekle', 900); await go('Kapat', 800); await go('Kategoriler', 700); await go('Kategoriler', 600); });
  await clip('4-sayac', { path: P, theme: 'klasik' }, async (p, go) => { await go('50 dakika', 1000); await go('Sayacı başlat', 1700); await go('Sayacı duraklat', 800); await go('Sayacı sıfırla', 600); await go('Sıfırlamayı onayla', 1000); const c = await p.find('Odak'), d = await p.find('Uzun'); if (c && d) { await p.drag(c.x, c.y, d.x, d.y, { ms: 500, holdEnd: 120 }); await p.sleep(900); } }, async (p, go) => { await go(tabs.focus, 1200); });
  await clip('4-sekme', { theme: 'rose' }, async (p, go) => { await go(tabs.focus, 800); await go(tabs.count, 800); await go(tabs.me, 1100); await go(tabs.list, 900); });
  await clip('4-bitis', { path: P, theme: 'klasik', timer: `JSON.stringify({phase:'odak',presetId:'klasik',customDurations:{},cycleCount:2,focusedTodoId:'t1',endTimestamp:Date.now()+5200,pausedSeconds:null})` }, async (p, go) => { await p.sleep(3000); await go('Molayı başlat', 1700); }, async (p, go) => { await go(tabs.focus, 300); for (let i = 0; i < 400; i++) { if (await p.js(`JSON.parse(sessionStorage.getItem('@butino/pomodoro_timer_v1')||'{}').endTimestamp-Date.now()<1250`)) return; await p.sleep(20); } });
  await clip('4-krono', { path: P, theme: 'amber' }, async (p, go) => { await go('Kronometre', 1000); await go('Başlat', 1300); await go('Tur kaydet', 900); await go('Duraklat', 700); await go('Kronometreyi sıfırla', 900); await go('Pomodoro', 900); }, async (p, go) => { await go(tabs.focus, 900); });
};
