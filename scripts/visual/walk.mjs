// A walk through every interaction, filmed at quarter speed and played back at real speed.
const tabs = { list: 'Liste sekmesi', focus: 'Odak sekmesi', count: 'Geri Sayım sekmesi', me: 'Profil sekmesi' };
const slow = 0.25, sound = true;
const timer = (ms, phase = 'odak') => `JSON.stringify({phase:'${phase}',presetId:'klasik',customDurations:{},cycleCount:2,focusedTodoId:'t1',endTimestamp:Date.now()+${ms},pausedSeconds:null})`;
const until = async (p, left) => { for (let i = 0; i < 400; i++) { if (await p.js(`JSON.parse(sessionStorage.getItem('@butino/pomodoro_timer_v1')||'{}').endTimestamp-Date.now()<${left}`)) return; await p.sleep(20); } };
export default async (scene) => {
  const clip = (name, options, run, before) => scene(name, { slow, sound, ...options }, async (p) => {
    const missed = [], go = (label, wait = 700, o = {}) => p.tap(label, { wait, ...o }).catch((e) => { missed.push(String(e.message)); });
    if (before) await before(p, go);
    await p.record(name, async () => { await p.sleep(250); await run(p, go); });
    if (missed.length) console.log('RESULT missed', name, missed.join(' | '));
  });
  const P = '/pomodoro';
  await clip('a-ekle', {}, async (p, go) => { await go('Yeni görev ekle', 900); await p.type('Akşam için film seç'); await p.sleep(250); await go('Görev ayrıntıları', 700); await go('Kategori: Kişisel', 450); await go('Öncelik: Yüksek', 450); await go('Zaman: Yarın', 450); await go('Görevi kaydet', 1700); });
  await clip('a-tamam', { theme: 'bios' }, async (p, go) => { await go('Topluluk sunumunu bitir', 1300); await go('Akşam yürüyüşü', 1300); await go('Akşam yürüyüşü', 1300); });
  await clip('a-sil', { theme: 'sage' }, async (p, go) => { const b = await p.find('Görevi düzenle: Market'); await p.drag(b.x + 60, b.y, b.x - 150, b.y, { ms: 320, holdEnd: 100 }); await p.sleep(1000); await go('Son silme', 1100); const c = await p.find('Görevi düzenle: Topluluk'); await p.drag(c.x - 60, c.y, c.x + 85, c.y, { ms: 380, holdEnd: 160 }); await p.sleep(1200); });
  await clip('a-sil-tus', { theme: 'peach', glass: true }, async (p, go) => { await go('Görevi sil', 1300); await go('Son silme', 1100); });
  await clip('a-filtre', { theme: 'lilac' }, async (p, go) => { await go('Aktif', 700); await go('Biten', 700); await go('Tümü', 750); await go('Yalnızca bugünkü', 750); await go('Yalnızca bugünkü', 600); await go('Kategoriler', 650); await go('Kişisel', 900); });
  await clip('a-ara', { theme: 'amber' }, async (p, go) => { await go('Ara ve sırala', 700); await p.type('final'); await p.sleep(750); await go('Aramayı temizle', 600); await go('Ara ve sırala', 700); });
  await clip('b-alt', { theme: 'rose', glass: true }, async (p, go) => { await go('Alt adımlar', 800); await go('Alt adım: 20 integral', 700); await go('Alt adım: Eski', 1000); await go('Alt adımlar', 700); });
  await clip('b-sekme', { theme: 'liquid', glass: true }, async (p, go) => { await go(tabs.focus, 850); await go(tabs.count, 850); await go(tabs.me, 1300); await p.drag(70, 640, 340, 640, { ms: 240 }); await p.sleep(800); await go(tabs.list, 800); });
  await clip('b-sayac', { path: P }, async (p, go) => { await go('50 dakika', 900); await go('Sayacı başlat', 2300); await go('Sayacı duraklat', 900); await go('Sayaca devam', 1100); await go('Sayacı sıfırla', 700); await go('Sıfırlamayı onayla', 1100); });
  await clip('b-evre', { path: P, theme: 'bios' }, async (p, go) => { await go('Kısa', 900); await go('Uzun', 900); await go('Odak', 900); await go('Sonraki aşamaya geç', 1000); await go('Sonraki aşamaya geç', 900); });
  await clip('b-ozel', { path: P, theme: 'sage', glass: true }, async (p, go) => { await go('Özel süre gir', 800); await p.js(`document.querySelector('[aria-label="Özel süre dakika girişi"]')?.select?.()`); await p.type('40'); await p.sleep(350); await go('Özel süreyi uygula', 1300); });
  await clip('b-bagla', { path: P, theme: 'peach' }, async (p, go) => { await go('Odaklanılacak görev bağla', 900); await go('Görev seç: Topluluk', 1000); await go('Odaklanılan görevi tamamla', 1000); await go('Odak görevi', 900); await go('Görev bağlantısını kaldır', 1000); });
  await clip('c-ucus', { theme: 'klasik', glass: true }, async (p, go) => { await go('Bu görevde Pomodoro', 1700); });
  await clip('c-krono', { path: P, theme: 'amber', glass: true }, async (p, go) => { await go('Kronometre', 900); await go('Başlat', 1500); await go('Tur kaydet', 900); await go('Tur kaydet', 900); await go('Duraklat', 800); await go('Kronometreyi sıfırla', 900); await go('Pomodoro', 800); });
  await clip('c-yakala', { path: P, theme: 'ultra-liquid', hour: 18.5 }, async (p, go) => { await go('Aklına gelen', 900); await p.type('Yarın kitabı getir'); await p.sleep(300); await go('Listeye Ekle', 1500); });
  await clip('c-geri', { theme: 'klasik', path: '/countdown' }, async (p, go) => { await go('Proje', 1000); await go('Düzenle', 900); await go('Sonraki ay', 700); await go('Ay seç', 700); await go('Ay seç', 600); await go('Kaydet', 1500); });
  await clip('c-geri-yeni', { theme: 'ultra-liquid-light', path: '/countdown' }, async (p, go) => { await go('Yeni', 900); await p.js(`document.querySelector('[aria-label="Etkinliğin adı"]')?.focus()`); await p.type('Tatil'); await p.sleep(250); await go('Kaydet', 1600); await go('Sil', 700); await go('Geri sayımı sil', 1300); });
  await clip('c-profil', { theme: 'lilac', glass: true }, async (p, go) => { await go(tabs.me, 1900); await go('Son oturumlar', 1000); await go('Günlük hedefi artır', 700); await go('Günlük hedefi artır', 700); await go('Günlük hedefi azalt', 700); });
  await clip('d-ayar', { theme: 'bios' }, async (p, go) => { await go('Sistem ayarları', 950); await go('Deneyim', 900); await go('Titreşim', 650); await go('Ses', 700); await go('Veri', 900); await go('Ayarları kapat', 800); });
  await clip('d-oyun', { path: P, theme: 'rose' }, async (p, go) => { await go('2048 mola oyununu aç', 1000); for (const [dx, dy] of [[-110, 0], [0, 110], [110, 0], [0, 110], [-110, 0]]) { await p.drag(195, 470, 195 + dx, 470 + dy, { ms: 120 }); await p.sleep(400); } await go('2048’i kapat', 700); });
  await clip('d-ilk', { first: true, ready: 'Butino tanıtımı' }, async (p, go) => { await p.sleep(400); for (let i = 0; i < 4; i++) { await p.drag(320, 520, 80, 520, { ms: 220 }); await p.sleep(1000); } });
  await clip('d-bos', { empty: true, theme: 'sage' }, async (p, go) => { await go(tabs.focus, 800); await go(tabs.count, 800); await go(tabs.list, 700); await go('Yeni görev ekle', 850); await p.type('İlk görevim'); await p.sleep(200); await go('Görevi kaydet', 1600); });
  await clip('d-bitis', { path: P, theme: 'ultra-liquid', hour: 21, timer: timer(5200) }, async (p, go) => { await p.sleep(3000); await go('Görevi tamamla', 900); await go('Molayı başlat', 1900); }, (p) => until(p, 1250));
  await clip('d-mola', { path: P, theme: 'klasik', timer: timer(5200, 'kisa') }, async (p, go) => { await p.sleep(3000); await go('Odağı başlat', 1500); }, (p) => until(p, 1250));
};
