// Temporary: every screen of the open-air mode, day and night.
const AIR = { theme: 'open-air', hour: 10, extra: { homeTheme: 'klasik' } };
const NIGHT = { theme: 'open-air-night', hour: 22, extra: { homeTheme: 'bios' } };
export default async (scene) => {
  for (const [key, look] of [['gun', AIR], ['gece', NIGHT]]) {
    await scene(`${key}-1-liste`, look, async (a) => { await a.still(); });
    await scene(`${key}-2-odak`, look, async (a) => { await a.tap('Odak sekmesi', { wait: 1500 }); await a.still(); await a.tap('Sayacı başlat', { wait: 700 }); await a.still(`${key}-3-dalis`); await a.sleep(1600); await a.still(`${key}-4-derin`); await a.tap('Sayacı duraklat', { wait: 1500 }); await a.still(`${key}-5-durdu`); });
    await scene(`${key}-6-gerisayim`, look, async (a) => { await a.tap('Geri Sayım sekmesi', { wait: 1200 }); await a.still(); });
    await scene(`${key}-7-profil`, look, async (a) => { await a.tap('Profil sekmesi', { wait: 1200 }); await a.still(); });
    await scene(`${key}-8-ayarlar`, look, async (a) => { await a.tap('Ayarlar', { wait: 1200 }); await a.still(); });
  }
  await scene('kapi-1-klasik', { hour: 10 }, async (a) => { await a.tap('Ayarlar', { wait: 1500 }); await a.still(); await a.tap('Açık Hava', { wait: 420 }); await a.still('kapi-2-gecis'); await a.sleep(300); await a.still('kapi-3-gecis'); await a.sleep(1800); await a.still('kapi-4-disarida'); });
  await scene('kapi-5-gece', { theme: 'bios', hour: 22 }, async (a) => { await a.tap('Ayarlar', { wait: 1500 }); await a.still(); });
  await scene('gun-9-kronometre', AIR, async (a) => { await a.tap('Odak sekmesi', { wait: 1300 }); await a.tap('Kronometre', { wait: 900 }); await a.still(); });
  await scene('gun-bos-liste', { ...AIR, empty: true }, async (a) => { await a.still(); });
};
