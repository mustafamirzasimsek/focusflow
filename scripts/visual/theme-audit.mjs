// Every theme pair, there and back, on the focus tab: still before, frames during, still after, and a fresh load of the target.
const tabs = { list: 'Liste sekmesi', focus: 'Odak sekmesi', count: 'Geri Sayım sekmesi', me: 'Profil sekmesi' };
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : /./;
export default async (scene) => {
  const cases = [
    ['klasik', false, 1], ['klasik', false, 6], ['klasik', true, 1], ['klasik', true, 6], ['liquid', true, 1], ['liquid', true, 6],
    ['amber', false, 4], ['lilac', true, 4], ['ultra-liquid-light', false, 1], ['ultra-liquid-light', false, 6],
    // The way the private test page shows it: inside a sandboxed frame on a white page.
    ['klasik', false, 4, true], ['ultra-liquid-light', false, 4, true], ['liquid', true, 4, true],
  ];
  for (const [theme, glass, throttle, frame = false] of cases) for (const tab of frame || (throttle === 6 && theme !== 'klasik') ? ['focus'] : ['focus', 'me']) {
    const id = `${tab}-${theme}${glass ? '-glass' : ''}-x${throttle}${frame ? '-frame' : ''}`;
    if (!only.test(id)) continue;
    await scene(id, { theme, glass, throttle, frame, audit: true, probe: true }, async (p) => {
      const wait = 1300 + throttle * 250;
      await p.tap(tabs[tab], { wait });
      for (const way of ['go', 'back']) {
        const name = `${id}-${way}`;
        await p.still(`A-${name}`);
        await p.record(name, async () => { await p.js('window.__tl.length=0'); await p.tap('Temayı değiştir', { wait }); return p.js('window.__tl'); });
        await p.still(`B-${name}`);
      }
      if (tab === 'focus' && !frame) {
        await p.still(`A-${id}-fast`);
        await p.record(`${id}-fast`, async () => { await p.js('window.__tl.length=0'); await p.tap('Temayı değiştir', { wait: 110 }); await p.tap('Temayı değiştir', { wait: 110 }); await p.tap('Temayı değiştir', { wait }); return p.js('window.__tl'); });
        await p.still(`B-${id}-fast`);
        const stored = await p.js(`localStorage.getItem('@ps1_gorev_karti/settings_v1')`);
        await p.js('location.reload()'); await p.sleep(3500 + throttle * 600); await p.tap(tabs[tab], { wait });
        await p.still(`C-${id}-fast`);
        console.log('stored', id, stored);
        const first = { klasik: 'bios', liquid: 'bios', amber: 'klasik', lilac: 'bios', 'ultra-liquid-light': 'ultra-liquid' }[theme];
        console.log(`RESULT quick-taps ${id} ${JSON.parse(stored).themeMode === first ? 'ok' : 'LOST ' + JSON.parse(stored).themeMode}`);
      }
    });
  }
};
