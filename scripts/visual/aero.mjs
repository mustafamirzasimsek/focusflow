// Temporary: every screen of the open-air mode, day and night.
const AIR = { theme: 'open-air', hour: 10, extra: { homeTheme: 'klasik' } };
const NIGHT = { theme: 'open-air-night', hour: 22, extra: { homeTheme: 'bios' } };
const timer = (ms, phase = 'odak') => `JSON.stringify({phase:'${phase}',presetId:'klasik',customDurations:{},cycleCount:2,focusedTodoId:'t1',endTimestamp:Date.now()+${ms},pausedSeconds:null})`;
const until = async (p, left) => { for (let i = 0; i < 400; i++) { if (await p.js(`JSON.parse(sessionStorage.getItem('@butino/pomodoro_timer_v1')||'{}').endTimestamp-Date.now()<${left}`)) return; await p.sleep(20); } };
const F = 'Odak sekmesi', G = 'Geri Sayım sekmesi', P = 'Profil sekmesi';
export default async (scene) => {
  for (const [key, look] of [['gun', AIR], ['gece', NIGHT]]) {
    await scene(`${key}-1-liste`, look, async (a) => { await a.still(); await a.tap('Matematik finaline çalış', { wait: 130 }); await a.still(`${key}-1b-isaret`); await a.sleep(900); await a.tap('Alt adımlar', { wait: 800 }); await a.still(`${key}-1c-alt`); });
    await scene(`${key}-2-odak`, look, async (a) => { await a.tap(F, { wait: 1500 });
      console.log('RESULT beads', key, await a.js(`JSON.stringify([...document.querySelectorAll('[data-testid=precision-dial-slice]')].slice(0,48).map(e=>getComputedStyle(e).opacity))`));
      await a.still(); await a.tap('Sayacı başlat', { wait: 420 }); await a.still(`${key}-3a-dalis`); await a.sleep(300); await a.still(`${key}-3b-dalis`); await a.sleep(1800); await a.still(`${key}-4-derin`); await a.tap('Sayacı duraklat', { wait: 1500 }); await a.still(`${key}-5-durdu`); });
    await scene(`${key}-6-gerisayim`, look, async (a) => { await a.tap(G, { wait: 1200 }); await a.still(); await a.tap('Düzenle', { wait: 900 }); await a.still(`${key}-6b-duzenle`); });
    await scene(`${key}-7-profil`, look, async (a) => { await a.tap(P, { wait: 1400 }); await a.still(); await a.drag(200, 640, 200, 60, { ms: 300 }); await a.sleep(900); await a.still(`${key}-7b-profil-alt`); });
    await scene(`${key}-8-ayarlar`, look, async (a) => { await a.tap('Ayarlar', { wait: 1200 }); await a.still(); await a.tap('Deneyim', { wait: 900 }); await a.still(`${key}-8b-deneyim`); });
    await scene(`${key}-a-yeni`, look, async (a) => { await a.tap('Yeni görev ekle', { wait: 1000 }); await a.type('Akşam için film seç'); await a.sleep(200); await a.still(); await a.tap('Görev ayrıntıları', { wait: 800 }); await a.still(`${key}-a2-ayrinti`); });
    await scene(`${key}-b-yakala`, look, async (a) => { await a.tap(F, { wait: 1200 }); await a.tap('Aklına gelen', { wait: 1000 }); await a.type('Ekmek al'); await a.sleep(200); await a.still(); });
    await scene(`${key}-c-sec`, look, async (a) => { await a.tap(F, { wait: 1200 }); await a.tap('Görev bağla', { wait: 1000 }); await a.still(); await a.tap('Görev seç: Topluluk', { wait: 1100 }); await a.still(`${key}-c2-bagli`); });
    await scene(`${key}-d-bitis`, { ...look, path: '/pomodoro', timer: timer(6500) }, async (a) => { await a.tap(F, { wait: 300 }); await until(a, 120); for (const [i, ms] of [[1, 250], [2, 250], [3, 350], [4, 500], [5, 1400]]) { await a.sleep(ms); await a.still(`${key}-d${i}-bitis`); } });
    await scene(`${key}-e-oyun`, look, async (a) => { await a.tap(F, { wait: 1200 }); await a.tap('2048 mola oyununu aç', { wait: 1100 }); await a.still(); });
    await scene(`${key}-f-mola`, { ...look, path: '/pomodoro', timer: timer(180000, 'kisa_mola') }, async (a) => { await a.tap(F, { wait: 1800 }); await a.still(); });
    await scene(`${key}-g-bos`, { ...look, empty: true }, async (a) => { await a.still(); });
    await scene(`${key}-h-krono`, look, async (a) => { await a.tap(F, { wait: 1200 }); await a.tap('Kronometre', { wait: 900 }); await a.tap('Başlat', { wait: 2600 }); await a.tap('Tur kaydet', { wait: 900 }); await a.still(); });
    await scene(`${key}-i-yatay`, { ...look, size: [844, 390] }, async (a) => { await a.still(); await a.tap(F, { wait: 1300 }); await a.still(`${key}-i2-yatay-odak`); });
    await scene(`${key}-j-kucuk`, { ...look, size: [320, 568] }, async (a) => { await a.still(); await a.tap(F, { wait: 1300 }); await a.still(`${key}-j2-kucuk-odak`); });
    await scene(`${key}-k-sil`, look, async (a) => { await a.tap('Görevi sil', { wait: 900 }); await a.still(); });
  }
  await scene('kapi-1-klasik', { hour: 10 }, async (a) => { await a.tap('Ayarlar', { wait: 1500 }); await a.still(); });
  await scene('kapi-5-gece', { theme: 'bios', hour: 22 }, async (a) => { await a.tap('Ayarlar', { wait: 1500 }); await a.still(); });
  await scene('kapi-6-donus', AIR, async (a) => { await a.tap('Ayarlar', { wait: 1500 }); await a.tap('İçeri dön', { wait: 380 }); await a.still(); await a.sleep(1300); await a.still('kapi-7-icerde'); });
};
