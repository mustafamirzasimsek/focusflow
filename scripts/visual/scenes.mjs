const tabs = { list: 'Liste sekmesi', focus: 'Odak sekmesi', count: 'Geri Sayım sekmesi', me: 'Profil sekmesi' };
export default async (scene) => {
  await scene('list', {}, async (p) => {
    await p.still(); await p.audit();
    await p.record('add', async () => {
      await p.tap('Yeni görev ekle', { wait: 900 });
      await p.type('Akşam için film seç'); await p.sleep(350);
      await p.tap('Görevi kaydet', { wait: 1500 });
    });
    await p.still('list-added');
  });
  await scene('list-complete', {}, (p) => p.record('complete', async () => {
    await p.tap('Matematik finaline çalış', { wait: 1300 });
    await p.tap('Topluluk sunumunu bitir', { wait: 1500 });
  }));
  await scene('list-filter', {}, (p) => p.record('filter', async () => {
    await p.tap('Aktif', { wait: 800 }); await p.tap('Biten', { wait: 800 }); await p.tap('Tümü', { wait: 900 });
    await p.tap('Kategoriler', { wait: 700 }); await p.still('list-categories'); await p.tap('Kişisel', { wait: 900 });
  }));
  await scene('list-subtasks', {}, async (p) => {
    await p.record('subtasks', async () => {
      await p.tap('Alt adımlar', { wait: 800 }); await p.still('list-subtasks'); await p.audit('list-subtasks');
      await p.tap('Alt adım: 20 integral', { wait: 700 }); await p.tap('Alt adım: Eski', { wait: 800 }); await p.tap('Alt adımlar', { wait: 800 });
    });
  });
  await scene('list-delete', {}, (p) => p.record('delete', async () => {
    const b = await p.find('Görevi düzenle: Market');
    if (b) { await p.drag(b.x + 60, b.y, b.x - 150, b.y, { ms: 320, holdEnd: 120 }); await p.sleep(1100); await p.still('list-undo'); await p.tap('Son silme', { wait: 1300 }); }
  }));
  await scene('list-delete-button', {}, (p) => p.record('delete-button', async () => { await p.tap('Görevi sil', { wait: 1400 }); await p.tap('Son silme', { wait: 900 }); }));
  await scene('list-swipe', {}, (p) => p.record('swipe', async () => {
    const b = await p.find('Görevi düzenle: Topluluk');
    await p.drag(b.x - 60, b.y, b.x + 80, b.y, { ms: 420, holdEnd: 260 }); await p.sleep(1300);
  }));
  await scene('list-search', {}, async (p) => { await p.record('search', async () => { await p.tap('Ara ve sırala', { wait: 700 }); await p.type('final'); await p.sleep(700); }); await p.still(); });
  await scene('list-edit', {}, async (p) => {
    await p.record('edit', async () => { await p.tap('Görevi düzenle: Matematik', { wait: 1000 }); await p.tap('Görev ayrıntıları', { wait: 800 }); await p.tap('Görev ayrıntıları', { wait: 900 }); });
    await p.still(); await p.audit();
    await p.record('subtask-form', async () => { await p.drag(195, 620, 195, 250, { ms: 260 }); await p.sleep(700); await p.tap('Yeni alt adım', { wait: 300 }); await p.type('Çıkmış soruları çöz'); await p.tap('Alt adım ekle', { wait: 800 }); await p.tap('Alt adımı sil: Eski', { wait: 700 }); }); await p.still('list-edit-end');
    await p.record('sheet-close', async () => { await p.tap('Kapat', { wait: 700 }); });
  });
  await scene('list-empty', { empty: true }, (p) => p.still());
  await scene('list-theme', {}, (p) => p.record('theme', async () => { await p.tap('Temayı değiştir', { wait: 1100 }); await p.tap('Temayı değiştir', { wait: 1100 }); }));
  await scene('tabs', {}, (p) => p.record('tabs', async () => {
    await p.tap(tabs.focus, { wait: 900 }); await p.tap(tabs.count, { wait: 900 }); await p.tap(tabs.me, { wait: 1300 }); await p.tap(tabs.list, { wait: 900 });
    await p.drag(340, 640, 70, 640, { ms: 260 }); await p.sleep(900);
  }));
  await scene('focus', {}, async (p) => {
    await p.tap(tabs.focus, { wait: 900 }); await p.still(); await p.audit();
    await p.record('timer', async () => {
      await p.tap('50 dakika', { wait: 900 }); await p.tap('25 dakika', { wait: 900 });
      await p.tap('Sayacı başlat', { wait: 2600 }); await p.still('focus-running'); await p.tap('Sayacı duraklat', { wait: 900 });
      await p.tap('Sayacı sıfırla', { wait: 700 }); await p.still('focus-reset'); await p.tap('Sıfırlamayı onayla', { wait: 900 });
    });
    await p.record('phase', async () => { await p.tap('Kısa', { wait: 900 }); await p.tap('Uzun', { wait: 900 }); await p.still('focus-long'); await p.tap('Odak', { wait: 900 }); });
  });
  await scene('focus-link', {}, async (p) => {
    await p.record('flight', async () => { await p.tap('Bu görevde Pomodoro', { wait: 1300 }); });
    await p.still(); await p.tap('Özel süre gir', { wait: 700 }); await p.still('focus-custom');
  });
  await scene('focus-picker', {}, async (p) => {
    await p.tap(tabs.focus, { wait: 900 }); await p.record('picker', async () => { await p.tap('Odaklanılacak görev bağla', { wait: 1000 }); await p.still(); await p.tap('Görev seç: Topluluk', { wait: 900 }); });
    await p.tap('Aklına gelen', { wait: 1000 }); await p.still('focus-capture');
  });
  await scene('focus-watch', {}, async (p) => {
    await p.tap(tabs.focus, { wait: 900 });
    await p.record('stopwatch', async () => { await p.tap('Kronometre', { wait: 900 }); await p.still(); await p.tap('Başlat', { wait: 1500 }); await p.tap('Tur kaydet', { wait: 900 }); await p.tap('Tur kaydet', { wait: 900 }); await p.tap('Duraklat', { wait: 700 }); });
    await p.still('focus-watch-laps'); await p.audit();
  });
  await scene('focus-done', { path: '/pomodoro', timer: `JSON.stringify({phase:'odak',presetId:'klasik',customDurations:{},cycleCount:2,focusedTodoId:'t1',endTimestamp:Date.now()+6000,pausedSeconds:null})` }, async (p) => {
    await p.record('done', async () => { await p.sleep(6800); await p.tap('Görevi tamamla', { wait: 900 }); await p.still('focus-done'); await p.tap('Şimdilik kapat', { wait: 700 }); });
  });
  await scene('count', {}, async (p) => {
    await p.tap(tabs.count, { wait: 900 }); await p.still(); await p.audit();
    await p.record('count', async () => {
      await p.tap('Proje', { wait: 1000 }).catch(() => {}); await p.tap('Sil', { wait: 800 }); await p.still('count-delete');
      await p.tap('Vazgeç', { wait: 700 });
    });
    await p.record('count-new', async () => {
      await p.tap('Yeni geri sayım ekle', { wait: 900 }).catch(() => p.tap('Yeni ekle', { wait: 900 }));
      await p.tap('Sonraki ay', { wait: 700 }); await p.tap('Önceki ay', { wait: 700 }); await p.still('count-calendar');
      await p.tap('Etkinlik', { wait: 500 }).catch(() => {}); await p.tap('24 Aralık', { wait: 900 }).catch(() => {});
    });
    await p.still('count-form'); await p.audit('count-form');
  });
  await scene('count-empty', { empty: true }, async (p) => { await p.tap(tabs.count, { wait: 900 }); await p.still(); });
  await scene('me', {}, async (p) => {
    await p.record('profile', async () => { await p.tap(tabs.me, { wait: 1600 }); });
    await p.still(); await p.audit();
    await p.record('sessions', async () => { await p.tap('Son oturumlar', { wait: 1100 }); }); await p.still('me-sessions');
  });
  await scene('me-empty', { empty: true }, async (p) => { await p.tap(tabs.me, { wait: 1100 }); await p.still(); });
  await scene('settings', {}, async (p) => {
    await p.record('settings', async () => { await p.tap('Sistem ayarları', { wait: 1000 }); await p.still(); await p.audit(); await p.tap('Deneyim bölümüne git', { wait: 900 }); await p.still('settings-exp'); await p.tap('Titreşim', { wait: 700 }); await p.tap('Ayarları kapat', { wait: 800 }); });
  });
  await scene('game', {}, async (p) => {
    await p.tap(tabs.focus, { wait: 900 });
    await p.record('game', async () => { await p.tap('2048 mola oyununu aç', { wait: 1000 }); for (const [dx, dy] of [[-110, 0], [0, 110], [110, 0], [0, 110], [-110, 0]]) { await p.drag(195, 470, 195 + dx, 470 + dy, { ms: 120 }); await p.sleep(420); } });
    await p.still();
  });
  for (const [id, theme, glass] of [['dark', 'bios', false], ['ultra', 'ultra-liquid', false], ['crystal', 'liquid', true], ['amber', 'amber', false]]) {
    await scene('theme-' + id, { theme, glass }, async (p) => {
      await p.still('theme-' + id + '-list'); await p.tap(tabs.focus, { wait: 1000 }); await p.still('theme-' + id + '-focus');
      if (id === 'dark' || id === 'ultra') { await p.tap(tabs.count, { wait: 1000 }); await p.still('theme-' + id + '-count'); await p.tap(tabs.me, { wait: 1300 }); await p.still('theme-' + id + '-me'); }
    });
  }
  await scene('small', {}, async (p) => {
    await p.cdp('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 2, mobile: true }); await p.sleep(500);
    await p.still('small-list'); await p.tap(tabs.focus, { wait: 1000 }); await p.still('small-focus'); await p.tap(tabs.count, { wait: 1000 }); await p.still('small-count'); await p.tap('Yeni geri sayım ekle', { wait: 900 }).catch(() => p.tap('Yeni ekle', { wait: 900 })); await p.still('small-count-form');
  });
  await scene('reduced', { reduced: true }, async (p) => {
    await p.record('reduced', async () => { await p.tap('Matematik finaline çalış', { wait: 700 }); await p.tap(tabs.focus, { wait: 700 }); await p.still('focus-toast'); await p.tap(tabs.me, { wait: 700 }); });
    await p.still();
  });
};
