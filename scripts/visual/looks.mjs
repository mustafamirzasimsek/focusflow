// One still per screen for every look, plus a few clips of the new moments.
const tabs = { list: 'Liste sekmesi', focus: 'Odak sekmesi', count: 'Geri Sayım sekmesi', me: 'Profil sekmesi' };
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : /./;
const doneTimer = `JSON.stringify({phase:'odak',presetId:'klasik',customDurations:{},cycleCount:2,focusedTodoId:'t1',endTimestamp:Date.now()+5200,pausedSeconds:null})`;
const midTimer = `JSON.stringify({phase:'odak',presetId:'klasik',customDurations:{},cycleCount:2,focusedTodoId:'t1',endTimestamp:Date.now()+640000,pausedSeconds:null})`;
const looks = [
  ['klasik', false], ['bios', false], ['klasik', true], ['bios', true], ['liquid', true], ['ultra-liquid', false], ['ultra-liquid-light', false],
  ['amber', false], ['sage', false], ['lilac', false], ['peach', false], ['rose', false], ['amber', true], ['sage', true], ['lilac', true], ['peach', true], ['rose', true],
];
const turn = async (p, from, to, ms = 900) => {
  const c = await p.js(`(()=>{const e=document.querySelector('[data-testid=dial-crown]').getBoundingClientRect(),d=[...document.querySelectorAll('[data-testid=precision-focus-dial]')].map(e=>e.getBoundingClientRect()).find(r=>r.width>0&&r.left>=0&&r.right<=innerWidth);return{x:e.x+e.width/2,y:e.y+e.height/2,cx:d.x+d.width/2,cy:d.y+d.height/2}})()`);
  const r = Math.hypot(c.x - c.cx, c.y - c.cy);
  const at = (m) => { const a = m / 60 * 2 * Math.PI; return { x: c.cx + Math.sin(a) * r, y: c.cy - Math.cos(a) * r }; };
  const touch = (type, q) => p.cdp('Input.dispatchTouchEvent', { type, touchPoints: q ? [q] : [] });
  await touch('touchStart', at(from)); const n = Math.round(ms / 20);
  for (let i = 1; i <= n; i++) { const e = i / n; await touch('touchMove', at(from + (to - from) * (e * e * (3 - 2 * e)))); await p.sleep(16); }
  return () => touch('touchEnd');
};
export default async (sceneAll) => {
  const scene = (name, options, run) => (only.test(name) ? sceneAll(name, options, run) : undefined);
  for (const [theme, glass] of looks) {
    const id = `${theme}${glass ? '-glass' : ''}`;
    const deep = looks.findIndex(([t, g]) => t === theme && g === glass) < 7;
    await scene(`look-${id}`, { theme, glass }, async (p) => {
      await p.still(`${id}-1list`);
      await p.tap(tabs.focus, { wait: 700 }); await p.still(`${id}-2focus`);
      if (!deep) return;
      await p.tap(tabs.count, { wait: 700 }); await p.still(`${id}-3count`);
      await p.tap(tabs.me, { wait: 900 }); await p.still(`${id}-4me`);
      await p.js(`(()=>{const live=[...document.querySelectorAll('[data-testid^=tab-pane-]')].find(e=>e.getAttribute('aria-hidden')!=='true');const s=[...live.querySelectorAll('*')].find(e=>e.scrollHeight>e.clientHeight+20&&/auto|scroll/.test(getComputedStyle(e).overflowY));if(s)s.scrollTop=560;return !!s})()`);
      await p.sleep(500); await p.still(`${id}-5me2`);
      await p.tap(tabs.list, { wait: 700 }); await p.tap('Görevi düzenle: Matematik', { wait: 900 }); await p.still(`${id}-6sheet`);
      await p.tap('Kapat', { wait: 600 });
      const row = await p.js(`(()=>{const e=[...document.querySelectorAll('[aria-label]')].find(e=>e.getAttribute('aria-label').startsWith('Görevi düzenle: Matematik')).getBoundingClientRect();return{x:e.x+e.width/2,y:e.y+e.height/2}})()`);
      await p.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [row] }); await p.sleep(200); await p.still(`${id}-6press`);
      await p.cdp('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); await p.sleep(200);
      await p.tap('Sistem ayarları', { wait: 900 }); await p.still(`${id}-7settings`);
    });
    if (deep) await scene(`run-${id}`, { theme, glass, path: '/pomodoro', timer: midTimer }, async (p) => { await p.sleep(1800); await p.still(`${id}-8running`); });
    if (deep) await scene(`done-${id}`, { theme, glass, path: '/pomodoro', timer: doneTimer }, async (p) => {
      const film = ['klasik', 'ultra-liquid', 'ultra-liquid-light'].includes(id);
      const act = async () => { await p.sleep(4700); };
      if (film) await p.record(`done-${id}`, act); else await act();
      await p.still(`${id}-9done`);
    });
  }
  await scene('done-elsewhere', { theme: 'klasik', timer: doneTimer }, async (p) => { await p.sleep(5600); await p.still('done-elsewhere'); });
  for (const hour of [7, 12, 18.5]) for (const theme of ['ultra-liquid', 'ultra-liquid-light']) await scene(`sky-${theme}-${hour}`, { theme, hour }, async (p) => {
    await p.still(`sky-${theme}-${String(hour).replace('.', '_')}`);
  });
  for (const [theme, glass] of [['klasik', false], ['bios', true], ['ultra-liquid', false]]) {
    const id = `${theme}${glass ? '-glass' : ''}`;
    await scene(`wind-${id}`, { theme, glass }, async (p) => {
      await p.record(`first-${id}`, async () => { await p.tap(tabs.focus, { wait: 1700 }); });
      await p.record(`wind-${id}`, async () => {
        const up = await turn(p, 25, 43, 1100); await p.sleep(250); await p.still(`${id}-winding`); await up(); await p.sleep(700);
        await p.tap('15 dakika', { wait: 900 }); await p.tap('Sayacı başlat', { wait: 2300 });
      });
      await p.still(`${id}-started`);
    });
    await scene(`sheet-${id}`, { theme, glass }, (p) => p.record(`sheet-${id}`, async () => {
      await p.tap('Görevi düzenle: Matematik', { wait: 900 });
      await p.drag(195, 130, 195, 205, { ms: 420, holdEnd: 200 }); await p.sleep(500); await p.tap('Kapat', { wait: 600 });
      await p.tap(tabs.count, { wait: 700 }); await p.tap(tabs.list, { wait: 700 });
    }));
  }
};
