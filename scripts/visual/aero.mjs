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
      console.log('RESULT beads', key, await a.js(`(()=>{const d=[...document.querySelectorAll('[data-testid=precision-dial-slice]')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.left>=0&&r.right<=innerWidth});return JSON.stringify(d.map(e=>getComputedStyle(e).opacity+' '+(getComputedStyle(e.firstElementChild).backgroundImage.match(/rgb\\(\\d+, \\d+, \\d+\\)/g)||[]).slice(-2)[0]))})()`));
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
  const dock = async (a, i, wait = 1300) => { await a.tapAt([57, 150, 241, 332][i], 803); await a.sleep(wait); };
  await scene('m-en-1', { ...AIR, ready: 'List', extra: { ...AIR.extra, language: 'en' } }, async (a) => { await a.still(); await dock(a, 1); await a.still('m-en-2'); await dock(a, 2); await a.still('m-en-3'); await dock(a, 3); await a.still('m-en-4'); await a.tap('Settings', { wait: 1200 }); await a.still('m-en-5'); });
  for (const [key, look] of [['gun', AIR], ['gece', NIGHT]]) {
    await scene(`n-${key}-maskot`, look, async (a) => { await a.tap('Ayarlar', { wait: 1200 }); await a.tap('Deneyim', { wait: 700 }); await a.tap('Maskotu değiştir', { wait: 1500 }); await a.still(); });
    await scene(`n-${key}-ara`, look, async (a) => { await a.tap('Ara ve sırala', { wait: 900 }); await a.type('zzz'); await a.sleep(700); await a.still(); });
    await scene(`n-${key}-kategori`, look, async (a) => { await a.tap('Kategoriler', { wait: 800 }); await a.still(); });
    await scene(`n-${key}-ozel`, look, async (a) => { await a.tap(F, { wait: 1200 }); await a.tap('Özel süre gir', { wait: 900 }); await a.still(); });
    await scene(`n-${key}-klavye`, { ...look, size: [390, 470] }, async (a) => { await a.tap('Yeni görev ekle', { wait: 1000 }); await a.type('Akşam için film seç'); await a.sleep(200); await a.still(); });
    await scene(`n-${key}-tasma`, look, async (a) => { await a.tap(F, { wait: 1200 }); await a.tap('2048 mola oyununu aç', { wait: 1100 }); for (let i = 0; i < 260; i++) { const k = ['ArrowLeft', 'ArrowDown', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'][i % 8]; await a.cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k }); await a.cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k }); await a.sleep(40); } await a.sleep(700); await a.still(); });
    await scene(`n-${key}-tur`, look, async (a) => { await a.tap('Ayarlar', { wait: 1200 }); await a.tap('Kısa tur', { wait: 1500 }); await a.still(); });
    await scene(`n-${key}-tanitim`, look, async (a) => { await a.tap('Ayarlar', { wait: 1200 }); await a.tap('Tanıtımı izle', { wait: 1800 }); await a.still(); });
    await scene(`n-${key}-tablet`, { ...look, size: [820, 1180] }, async (a) => { await a.still(); await a.tap(F, { wait: 1300 }); await a.still(`n-${key}-tablet2`); });
    await scene(`n-${key}-genis`, { ...look, size: [1366, 768] }, async (a) => { await a.still(); await a.tap(F, { wait: 1300 }); await a.still(`n-${key}-genis2`); });
  }
  // Puf: selam, dalış yolu, benekler, mola, kapı, kısa hareketler.
  for (const [key, look] of [['gun', AIR], ['gece', NIGHT]]) {
    await scene(`puf-${key}-selam`, look, async (a) => { await a.sleep(2600); await a.tapAt(50, 72); for (const [i, ms] of [[1, 260], [2, 380], [3, 420], [4, 900]]) { await a.sleep(ms); await a.still(`puf-${key}-selam${i}`); } });
    await scene(`puf-${key}-dalis`, look, async (a) => { await a.tap(F, { wait: 1800 }); await a.still(`puf-${key}-dalis0`); await a.tap('Sayacı başlat', { wait: 160 }); for (const [i, ms] of [[1, 60], [2, 240], [3, 240], [4, 300], [5, 500], [6, 1500]]) { await a.sleep(ms); await a.still(`puf-${key}-dalis${i}`); } });
    await scene(`puf-${key}-benek`, { ...look, path: '/pomodoro', timer: timer(25 * 60000 * 0.3) }, async (a) => { await a.tap(F, { wait: 2600 }); await a.still(); console.log('RESULT puf', key, await a.js(`JSON.stringify([...document.querySelectorAll('[data-testid^=puf-]')].map(e=>{const r=e.getBoundingClientRect();return [e.dataset.testid,Math.round(r.left),Math.round(r.top),Math.round(r.width)]}))`)); });
    await scene(`puf-${key}-ileri`, { ...look, extra: { ...look.extra, language: 'en' }, ready: 'List', size: [360, 740] }, async (a) => { await a.still(); await a.tapAt(150, 700); await a.sleep(1800); await a.still(`puf-${key}-ileri2`); });
  }
  await scene('puf-gun-sakin', { ...AIR, reduced: true, path: '/pomodoro' }, async (a) => { await a.tap(F, { wait: 1200 }); await a.tap('Sayacı başlat', { wait: 700 }); await a.still(); });
  await scene('puf-kucuk-dalis', { ...AIR, size: [320, 568] }, async (a) => { await a.tap(F, { wait: 1300 }); await a.tap('Sayacı başlat', { wait: 380 }); await a.still('puf-kucuk-dalis1'); await a.sleep(2600); await a.still(); });
  await scene('puf-yatay-dalis', { ...AIR, size: [844, 390] }, async (a) => { await a.tap(F, { wait: 1300 }); await a.tap('Sayacı başlat', { wait: 3000 }); await a.still(); });
  await scene('puf-krono-dar', { ...AIR, size: [360, 640] }, async (a) => { await a.tap(F, { wait: 1300 }); await a.tap('Kronometre', { wait: 1200 }); await a.still(); });
  await scene('puf-klasik-maskot', { hour: 10 }, async (a) => { await a.still(); console.log('RESULT klasik puf', await a.js(`document.querySelectorAll('[data-testid^=puf-]').length`)); });
};
