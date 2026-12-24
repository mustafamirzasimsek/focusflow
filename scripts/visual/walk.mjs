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
  await clip('c-profil', { theme: 'lilac', glass: true }, async (p, go) => { await go(tabs.me, 1900); await go('Son oturumlar', 1000); await go('Son oturumlar', 800); });
  await clip('d-ayar', { theme: 'bios' }, async (p, go) => { await go('Sistem ayarları', 950); await go('Deneyim', 900); await go('Titreşim', 650); await go('Ses', 700); await go('Veri', 900); await go('Ayarları kapat', 800); });
  await clip('d-oyun', { path: P, theme: 'rose' }, async (p, go) => { await go('2048 mola oyununu aç', 1000); for (const [dx, dy] of [[-110, 0], [0, 110], [110, 0], [0, 110], [-110, 0]]) { await p.drag(195, 470, 195 + dx, 470 + dy, { ms: 120 }); await p.sleep(400); } await go('2048’i kapat', 700); });
  await clip('d-ilk', { first: true, ready: 'Butino tanıtımı' }, async (p, go) => { await p.sleep(400); for (let i = 0; i < 4; i++) { await p.drag(320, 520, 80, 520, { ms: 220 }); await p.sleep(1000); } });
  await clip('d-bos', { empty: true, theme: 'sage' }, async (p, go) => { await go(tabs.focus, 800); await go(tabs.count, 800); await go(tabs.list, 700); await go('İlk Görevi Ekle', 850); await p.type('İlk görevim'); await p.sleep(200); await go('Görevi kaydet', 1600); });
  await clip('d-bitis', { path: P, theme: 'ultra-liquid', hour: 21, timer: timer(5200) }, async (p, go) => { await p.sleep(3000); await go('Görevi tamamla', 900); await go('Molayı başlat', 1900); }, async (p, go) => { await go(tabs.focus, 300); await until(p, 1250); });
  await clip('d-mola', { path: P, theme: 'klasik', timer: timer(5200, 'kisa_mola') }, async (p, go) => { await p.sleep(2600); await go('Sayacı başlat', 1500); }, async (p, go) => { await go(tabs.focus, 300); await until(p, 1250); });
  // Kolu çevir, sonra fırlat: süzülür, bir dakikaya oturur; süzülürken Başlat'a basılır; sonra uca dayanır.
  await clip('c-kol', { path: P, theme: 'klasik' }, async (p, go) => {
    const dial = await p.js(`(()=>{const e=document.querySelector('[data-testid=dial-crown]').getBoundingClientRect();return {x:e.x+e.width/2,y:e.y+e.height/2}})()`);
    const at = async () => p.js(`Number(document.querySelector('[data-testid=dial-crown]').getAttribute('aria-valuenow'))`);
    const seat = await p.js(`(()=>{const e=[...document.querySelectorAll('[data-testid=precision-focus-dial]')].map(e=>e.getBoundingClientRect()).find(r=>r.width>0&&r.left>=0&&r.right<=innerWidth),k=document.querySelector('[data-testid=dial-crown]').getBoundingClientRect(),x=e.x+e.width/2,y=e.y+e.height/2;return {x,y,r:Math.hypot(k.x+k.width/2-x,k.y+k.height/2-y)}})()`);
    const arc = (from, to, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return [seat.x + Math.sin(a) * seat.r, seat.y - Math.cos(a) * seat.r]; });
    console.log('RESULT knob', JSON.stringify(dial), JSON.stringify(seat));
    await p.path(arc(150, 210), { ms: 700, holdEnd: 200 }); await p.sleep(500);
    console.log('RESULT knob-turned', await at());
    let here = (await at()) * 6; await p.path(arc(here, here + 75, 8), { ms: 110 }); await p.sleep(1200);
    console.log('RESULT knob-coasted', await at());
    here = (await at()) * 6; await p.path(arc(here, here - 90, 8), { ms: 100 }); await p.sleep(90); await go('Sayacı başlat', 1500);
    console.log('RESULT knob-start', await p.js(`document.querySelector('[aria-label^="Kalan süre"]')?.getAttribute('aria-label')`));
    await go('Sayacı sıfırla', 400); await go('Sıfırlamayı onayla', 900);
    here = (await at()) * 6; await p.path(arc(here, -40, 26), { ms: 900, holdEnd: 200 }); await p.sleep(700);
  }, async (p, go) => { await go(tabs.focus, 400); });
  // Seans sürerken fikir penceresi açık kalır: yerinden oynamaz, kendi kendine yeniden açılmaz.
  await clip('d-yakala', { path: P, theme: 'klasik', glass: true }, async (p, go) => { await go('Sayacı başlat', 1300); await go('Aklına gelen', 900); await p.type('Ekmek al'); await p.sleep(3200); await go('Listeye Ekle', 1300); await go('Sayacı duraklat', 800); });
  await clip('d-kapat', { path: P, theme: 'sage', timer: timer(5200) }, async (p, go) => { await p.sleep(3000); await go('Şimdilik kapat', 1500); }, async (p, go) => { await go(tabs.focus, 300); await until(p, 1250); });

  // --- Yatay telefon, çift dokunuş, ilk açılış ve hareket sürerken hızlı dokunuşlar.
  const say = (...a) => console.log('RESULT', ...a);
  const plain = (name, options, run) => scene(name, options, async (p) => { try { await run(p, (label, wait = 500, o = {}) => p.tap(label, { wait, ...o })); } catch (e) { say('FAIL', name, String(e.message).slice(0, 160)); await p.still('FAIL-' + name); } });
  const cover = `(()=>{const f=document.querySelector('[aria-label="Yeni görev ekle"]').getBoundingClientRect();return [...document.querySelectorAll('[aria-label^="Görevi sil"],[aria-label*="Pomodoro"],[aria-label*="odaklan"]')].filter(e=>!e.closest('[inert]')).map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.top>=0&&r.bottom<=innerHeight&&r.left<f.right&&r.right>f.left&&r.top<f.bottom&&r.bottom>f.top).length})()`;
  for (const [id, size] of [['844', [844, 390]], ['667', [667, 375]], ['932', [932, 430]]]) await plain('e-yatay-' + id, { size, theme: id === '667' ? 'bios' : 'klasik', glass: id === '932' }, async (p, go) => {
    await p.still('yatay-' + id); say('A2', id, 'covered', await p.js(cover), 'list', await p.js(`Math.round(document.querySelector('[data-testid=todo-list]').getBoundingClientRect().height)`));
    if (id !== '844') return;
    await go('Kategoriler', 600); await go('Ara ve sırala', 600); await p.still('yatay-844-acik');
    await go(tabs.focus, 1800); await p.still('yatay-844-odak'); await go(tabs.count, 700); await p.still('yatay-844-geri'); await go(tabs.me, 900); await p.still('yatay-844-profil');
  });
  const where = `document.querySelector('[data-testid^=tab-pane-]:not([aria-hidden=true])')?.dataset.testid`;
  for (const gap of [90, 200, 260, 320]) await plain('e-cift-' + gap, { path: P }, async (p, go) => {
    await go('Aklına gelen', 700); await p.type('Çift dokunuş'); await p.sleep(200); const b = await p.find('Listeye Ekle');
    await p.tapAt(b.x, b.y, 30); await p.sleep(gap - 30); await p.tapAt(b.x, b.y, 30); await p.sleep(1300);
    say('A3', gap, await p.js(where), 'copies', await p.js(`JSON.parse(localStorage.getItem('@ps1_gorev_karti/todos_v1')).filter(t=>t.title==='Çift dokunuş').length`));
  });
  await plain('e-cift-ayar', {}, async (p, go) => { await go('Sistem ayarları', 800); const b = await p.find('Ayarları kapat'); await p.tapAt(b.x, b.y, 30); await p.sleep(240); await p.tapAt(b.x, b.y, 30); await p.sleep(900); say('double-close-settings open', Boolean(await p.find('Ayarları kapat'))); });
  // Bitiş penceresi dönerken, geri sararken, kol süzülürken ve görev inerken üst üste dokunuşlar.
  const clockText = `document.querySelector('[data-testid^=tab-pane-]:not([aria-hidden=true]) [aria-label^="Kalan süre"]')?.getAttribute('aria-label')`;
  await plain('e-hizli-bitis', { path: P, timer: timer(5200), theme: 'ultra-liquid' }, async (p) => {
    await until(p, 250); await p.sleep(700); let b = null; for (let i = 0; i < 40 && !b; i++) { b = await p.find('Molayı başlat'); await p.sleep(30); }
    for (let i = 0; i < 6; i++) { await p.tapAt(b.x, b.y, 20); await p.sleep(90); } await p.sleep(1600);
    say('hammer-break', await p.js(clockText), await p.js(`Object.values(JSON.parse(sessionStorage.getItem('@butino/pomodoro_timer_v1'))).slice(0,2).join()`), 'log', await p.js(`JSON.parse(localStorage.getItem('@ps1_gorev_karti/session_log_v1')).length`)); await p.still('hizli-bitis');
  });
  await plain('e-hizli-sifirla', { path: P }, async (p, go) => {
    await go('Sayacı başlat', 1600); await go('Sayacı sıfırla', 150); await go('Sıfırlamayı onayla', 60); await go('Sayacı başlat', 60); await go('Sayacı duraklat', 60); await go('Sayacı başlat', 1500);
    say('rewind-start', await p.js(clockText)); await go('Sayacı sıfırla', 150); await go('Sıfırlamayı onayla', 30); await go('50 dakika', 40); await go('15 dakika', 40); await go('25 dakika', 900); say('presets', await p.js(clockText)); await p.still('hizli-sifirla');
  });
  await plain('e-hizli-krono', { path: P }, async (p, go) => {
    await go('Kronometre', 60); await go('Pomodoro', 60); await go('Kronometre', 700); await go('Başlat', 1200); await go('Tur kaydet', 40); await go('Tur kaydet', 40); await go('Duraklat', 60); await go('Kronometreyi sıfırla', 80); await go('Başlat', 900); await p.still('hizli-krono');
    say('stopwatch', await p.js(`localStorage.getItem('@butino/stopwatch_v1')`));
  });
  await plain('e-hizli-liste', { theme: 'peach' }, async (p, go) => {
    await go('Akşam yürüyüşü', 60); await go('Akşam yürüyüşü', 60); await go('Akşam yürüyüşü', 200); await go('Market alışverişi', 90); await go('Görevi sil: Kütüphane', 350); await go('Görevi sil: Topluluk', 350); await go('Son silme', 900);
    say('list', await p.js(`JSON.stringify(JSON.parse(localStorage.getItem('@ps1_gorev_karti/todos_v1')).map(t=>[t.title.slice(0,8),t.completed]))`), 'rows', await p.js(`document.querySelectorAll('[data-todo-row]:not([data-todo-ghost])').length`), 'stuck', await p.js(`document.getAnimations().filter(a=>a.playState==='running').length`)); await p.still('hizli-liste');
  });
  for (const [theme, glass] of [['klasik', false], ['bios', false], ['klasik', true], ['bios', true], ['liquid', true], ['ultra-liquid', false], ['ultra-liquid-light', false], ['amber', false], ['sage', false], ['lilac', true], ['peach', false], ['rose', true]]) {
    const id = theme + (glass ? '-cam' : '');
    await plain('e-ilk-' + id, { first: true, ready: 'Butino tanıtımı', theme, glass }, async (p) => {
      await p.sleep(900); const seen = await p.js(`(()=>{const e=document.querySelector('[aria-label="Butino tanıtımı"]');let n=document.elementFromPoint(195,300),c=[];while(n){const b=getComputedStyle(n).backgroundColor;if(!b.endsWith(', 0)'))c.push(b);n=n.parentElement}return c.slice(0,3).join(' | ')})()`); say('A1', id, seen);
      for (let i = 0; i < 5; i++) { await p.still(`ilk-${id}-${i}`); await p.drag(320, 520, 80, 520, { ms: 220 }); await p.sleep(850); }
    });
  }
  // Deneme sayfası uygulamayı bir çerçevede açar: kayıt alanı açıkken ve kapalıyken.
  await plain('e-cerceve', { frame: true, theme: 'ultra-liquid' }, async (p, go) => {
    say('frame', await p.js(`location.pathname+' top='+(window===top)+' sw='+('serviceWorker' in navigator)`)); await p.still('cerceve-liste');
    await go('Akşam yürüyüşü', 700); await go(tabs.focus, 1500); await go('Sayacı başlat', 1400); await p.still('cerceve-odak'); await go(tabs.count, 700); await go(tabs.me, 900); await p.still('cerceve-profil');
  });
  await plain('e-cerceve-kapali', { frame: 'opaque', first: true, ready: 'Butino tanıtımı' }, async (p, go) => {
    say('frame-closed', await p.js(`(()=>{try{return 'store '+localStorage.length}catch(e){return e.name}})()`)); await p.still('cerceve-kapali-ilk');
    await go('Atla', 900); await p.still('cerceve-kapali-liste'); await go(tabs.focus, 1500); await go('Sayacı başlat', 1200); await p.still('cerceve-kapali-odak');
  });
};
