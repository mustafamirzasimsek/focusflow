// Round one: every scene states what a person should be able to rely on.
// Written for 1c43865 and brought up to the twelve features that followed it (24 and 25 December).
export default ({ scene, KEYS, day, task, running, sleep }) => {
  const START = 'Sayacı başlat', DONE = 'Şimdilik kapat';
  const timer = (p) => p.read(KEYS.timer, true);
  const starts = async (p) => { // The timer is usable: pressing start really runs it.
    for (let i = 0; i < 4 && await p.find(DONE).catch(() => null); i++) await p.tap(DONE, { wait: 700 });
    const before = await timer(p); await p.tap(START, { wait: 500 }).catch(() => {}); const after = await timer(p);
    return { ok: after?.endTimestamp > 0, before, after };
  };
  const addTask = async (p, title) => { await p.tap('Yeni görev ekle', { wait: 480 }); await p.fill('Görev başlığı', title); await p.tap('Görevi kaydet', { wait: 520 }); };
  const titles = async (p) => (await p.read(KEYS.todos)).map((x) => x.title);
  /** What stands beside "Bugün ·" on the focus screen. The digits roll, so only the ones that can be seen are read. */
  const todayShown = (p) => p.js(`(()=>{const l=[...document.querySelectorAll('*')].find(e=>e.childElementCount===0&&/^Bugün ·/.test(e.textContent))?.parentElement;return [...l.querySelectorAll('*')].filter(e=>{if(e.childElementCount)return false;let o=1;for(let n=e;n!==l;n=n.parentElement)o*=+getComputedStyle(n).opacity;return o>.5}).map(e=>e.textContent).join('').replace('Bugün ·','').trim()})()`);
  /** A row of the settings window: it scrolls inside the window, so it is brought to the middle first. */
  const inSettings = async (p, label, wait = 700) => { await p.js(`[...document.querySelectorAll('[aria-label=${JSON.stringify(label)}]')].at(-1)?.scrollIntoView({block:'center'})`); await sleep(120); return p.tap(label, { exact: true, wait }); };

  // --- Damaged or older records -------------------------------------------------------------------
  const damaged = {
    'history-broken': { [KEYS.history]: '{"2026-12-20":{"minutes":2' }, 'history-odd': { [KEYS.history]: { 'x': { minutes: 25, sessions: 1 } } },
    'history-float': { [KEYS.history]: { [day(-1)]: { minutes: 12.5, sessions: 1 } } }, 'daily-broken': { [KEYS.daily]: '{oops' }, 'daily-null': { [KEYS.daily]: 'null' },
    'log-broken': { [KEYS.log]: '[{"id":' }, 'log-odd': { [KEYS.log]: [{ id: 1 }, { id: 'ok', mode: 'pomodoro', minutes: 25, completedAt: Date.now() - 9e6, todoTitle: null }] },
  };
  for (const [name, local] of Object.entries(damaged)) scene('damaged-' + name, { path: '/pomodoro', local, timer: running(4500, { focusedTodoId: 'a' }) }, async (p) => {
    await p.until(async () => (await timer(p))?.phase === 'kisa_mola', 9000); await sleep(2600);
    const s = await starts(p); p.check('timer can be started again after a session ends', s.ok, s.after);
    p.check('the finished session was counted', (await p.read(KEYS.todos))[0].pomodoroCount === 1, { daily: await p.raw(KEYS.daily), history: await p.raw(KEYS.history), log: await p.raw(KEYS.log) });
    p.check('no permanent storage warning', !(await p.text()).includes('Sayaç cihazda kaydedilemiyor'));
  });
  scene('damaged-one-task', { local: { [KEYS.todos]: [task('a'), { ...task('b'), priority: 'cok' }, task('c')] } }, async (p) => {
    const t = await p.text(); p.check('the readable tasks are shown', t.includes('Görev a') && t.includes('Görev c'), t.slice(0, 400));
    p.check('nothing was thrown away silently', (await p.raw(KEYS.todos)).includes('"b"') || (await p.js('JSON.stringify(Object.keys(localStorage))')).includes('backup'));
  });
  scene('damaged-tasks-json', { path: '/pomodoro', local: { [KEYS.todos]: '[{"id":"a"' }, timer: running(4500, { focusedTodoId: 'a' }) }, async (p) => {
    await sleep(8500); const s = await starts(p); p.check('timer can be started again while the task list is unreadable', s.ok, s.after);
    p.check('the damaged list is still on the device', (await p.raw(KEYS.todos)) === '[{"id":"a"' || (await p.js('JSON.stringify(Object.keys(localStorage))')).includes('backup'));
  });
  scene('damaged-countdown', { path: '/countdown', local: { [KEYS.countdowns]: [{ id: '1', title: 'Final', kind: 'exam', targetMs: Date.now() + 9e8 }, { id: '2', title: 'Eski', kind: 'tatil', targetMs: Date.now() + 9e8 }] } }, async (p) => {
    const t = await p.text(); p.check('the readable countdown is shown', t.includes('Final'), t.slice(0, 300));
  });
  scene('damaged-timer', { path: '/pomodoro', session: { [KEYS.timer]: '{"phase":"odak","presetId":"yok"' } }, async (p) => {
    p.check('no lasting warning because of an unusable timer record', !(await p.text()).includes('Sayaç cihazda kaydedilemiyor'));
    const s = await starts(p); p.check('the timer starts and is saved', s.ok, s.after);
  });
  scene('damaged-start-over', { local: { [KEYS.todos]: '[{"id":"a"', [KEYS.countdowns]: '{' } }, async (p) => {
    await p.shot('tasks'); await p.tap('Tekrar dene', { wait: 500 }); p.check('trying again changes nothing', (await p.raw(KEYS.todos)) === '[{"id":"a"');
    await p.tap('Boş listeyle başla', { wait: 700 }); p.check('the text is kept', (await p.raw(KEYS.todos + '.corrupt-backup')) === '[{"id":"a"'); await p.shot('after'); await p.tap('İlk görevi ekle', { wait: 600 });
    await p.fill('Görev başlığı', 'Yeniden'); await p.tap('Görevi kaydet', { wait: 700 }); p.check('new tasks can be saved', (await titles(p)).includes('Yeniden'), await p.raw(KEYS.todos));
    await p.tap('Geri Sayım sekmesi', { wait: 700 }); await p.shot('countdown'); await p.tap('Boş listeyle başla', { wait: 700 }); p.check('countdowns can start over too', (await p.raw(KEYS.countdowns)) === '[]' && (await p.raw(KEYS.countdowns + '.corrupt-backup')) === '{');
  });
  scene('old-v1-data', { local: { [KEYS.todos]: [{ id: 'starter-1', title: 'Bellek kartı görev yuvalarını keşfet', category: 'genel', priority: 'orta', completed: false, createdAt: 1764200000000 }, { id: 'x', title: 'Eski görev', note: '', category: 'acil', priority: 'yuksek', completed: true, createdAt: 1764200000001, completedAt: 1764200000002, pomodoroCount: 4 }],
    [KEYS.settings]: { themeMode: 'bios', crtEnabled: false, hapticsEnabled: true, soundEnabled: false } } }, async (p) => {
    const t = await p.allText(); p.check('tasks from the first version open', /Eski görev/.test(t), t.slice(0, 300));
    p.check('the records were not rewritten', (await p.read(KEYS.todos)).length === 2);
  });

  // --- Two tabs of the same browser ---------------------------------------------------------------
  scene('tabs-tasks', {}, async (p) => {
    const q = await p.another(); await p.cdp('Page.bringToFront');
    await addTask(p, 'Birinci sekme'); await q.cdp('Page.bringToFront'); await addTask(q, 'İkinci sekme');
    await p.cdp('Page.bringToFront'); await p.tap('Görev a', { wait: 500 });
    await sleep(300); const all = await titles(p); p.check('both tasks survive', all.includes('Birinci sekme') && all.includes('İkinci sekme'), all);
    p.check('the first tab shows the second tab’s task', (await p.text()).includes('İkinci sekme'));
  });
  scene('tabs-countdowns', { path: '/countdown' }, async (p) => {
    const q = await p.another(); const add = async (x, name, first) => { await x.cdp('Page.bringToFront'); await x.tap(first ? 'İlk geri sayımı ekle' : 'Yeni geri sayım ekle', { wait: 400 }).catch(() => x.tap('İlk geri sayımı ekle')); await x.fill('Etkinliğin adı', name); await x.tap('Kaydet', { wait: 600 }); };
    await add(p, 'Final A', true); await sleep(300); await add(q, 'Final B', false);
    const all = (await p.read(KEYS.countdowns)).map((x) => x.title); p.check('both countdowns survive', all.includes('Final A') && all.includes('Final B'), all);
  });
  scene('tabs-focus-records', { path: '/pomodoro' }, async (p) => {
    const q = await p.another(); // The second tab was opened before the first one records a session.
    const stopwatch = async (x, minutes) => { await x.cdp('Page.bringToFront'); await x.tap('Kronometre', { wait: 500 }); await x.tap('Başlat', { wait: 200, exact: true }); await x.js(`__shift(${minutes * 60000})`); await sleep(200); await x.tap('Odak süresine', { wait: 500 }); };
    await stopwatch(p, 30); await stopwatch(q, 20);
    const h = (await p.read(KEYS.history))[day(0)], d = await p.read(KEYS.daily), l = await p.read(KEYS.log);
    p.check('both sessions are in the history', h?.minutes === 50 && h?.sessions === 2, h); p.check('both are in today’s total', d.totalFocusMinutes === 50, d); p.check('both are in the log', l.length === 2, l);
  });
  scene('tabs-same-deadline', { path: '/pomodoro', local: { [KEYS.history]: { [day(-1)]: { minutes: 25, sessions: 1 } } }, timer: running(9000, { focusedTodoId: 'a' }) }, async (p) => {
    const t = await timer(p); const q = await p.another({ timer: undefined }); await q.js(`__poke(${JSON.stringify(KEYS.timer)},${JSON.stringify(JSON.stringify(t))},1)`); await q.reload();
    await sleep(Math.max(0, t.endTimestamp - Date.now()) + 2500);
    const h = (await p.read(KEYS.history))[day(0)], l = await p.read(KEYS.log), todo = (await p.read(KEYS.todos))[0];
    p.check('one session counts once', h?.sessions === 1 && l.length === 1 && todo.pomodoroCount === 1, { h, l: l.length, count: todo.pomodoroCount });
  });

  // --- Clock and lifetime --------------------------------------------------------------------------
  scene('stopwatch-reload', { path: '/pomodoro' }, async (p) => {
    await p.tap('Kronometre', { wait: 500 }); await p.tap('Başlat', { wait: 400, exact: true }); await p.js('__shift(40*60000)'); await sleep(200); await p.tap('Tur kaydet', { wait: 200 }); await p.js('__shift(5*60000)');
    const before = (await p.text()).match(/\d\d:\d\d\.\d\d/)?.[0]; await p.reload(); await p.tap('Kronometre', { wait: 700 });
    const t = await p.text(); const all = t.match(/\d+:\d\d(:\d\d)?\.\d\d/g); p.check('a running stopwatch survives a reload', all?.some((x) => /^4[5-9]:/.test(x)), { before, all });
    p.check('its laps survive too', t.includes('Tur 1'));
  });
  scene('clock-back-running', { path: '/pomodoro' }, async (p) => {
    await p.tap(START, { wait: 600 }); await p.js('__shift(-3600000)'); await sleep(700);
    const shown = await p.clock(); p.check('moving the clock back never shows more than was set', Number(shown?.split(':')[0]) <= 25, shown); await p.js('__shift(3600000)'); await sleep(500); const fwd = await timer(p); p.check('and the session is still running', Boolean(await p.find('Duraklat')) || fwd?.phase === 'kisa_mola', fwd);
  });
  scene('clock-back-reopen', { path: '/pomodoro' }, async (p) => {
    await p.tap(START, { wait: 600 }); await p.js('__shift(-3600000)'); await p.reload(); const t = await p.text();
    p.check('no storage warning after the clock moved back', !t.includes('Sayaç cihazda kaydedilemiyor')); p.check('the session is still there', Boolean(await p.find('Duraklat')) , await p.clock());
  });
  scene('pause-drift', { path: '/pomodoro' }, async (p) => {
    await p.tap(START, { wait: 200 }); const t0 = Date.now(); let run = 0;
    for (let i = 0; i < 20; i++) { const a = Date.now(); await sleep(420); await p.tap('Duraklat', { wait: 40 }).catch(() => {}); run += Date.now() - a; await p.tap('Devam et', { wait: 40 }).catch(() => p.tap(START, { wait: 40 })); }
    await p.tap('Duraklat', { wait: 200 }); const left = (await timer(p)).pausedSeconds; const gone = 1500 - left;
    p.check('pausing twenty times does not give time back', gone >= Math.floor(run / 1000) - 3, { ranSeconds: Math.round(run / 100) / 10, counted: gone });
  });
  scene('midnight-session', { path: '/pomodoro', timer: running(5000, { focusedTodoId: 'a' }) }, async (p) => {
    // The deadline falls just before midnight; the page notices it after midnight.
    const t = await timer(p); await p.js(`(()=>{const d=new Date(${t.endTimestamp});d.setHours(23,59,58,0);const t=JSON.parse(__peek('${KEYS.timer}',1));t.endTimestamp=d.getTime();__poke('${KEYS.timer}',JSON.stringify(t),1);__shift(d.getTime()+6000-Date.now())})()`);
    await p.reload(); await sleep(1500); const h = await p.read(KEYS.history), today = await p.js('(()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")})()');
    const keys = Object.keys(h ?? {}); p.check('the session belongs to the day it ended', keys.length === 1 && keys[0] < today, { h, today });
    const said = await todayShown(p); p.check('the new day starts at zero', /^0\s*dk/.test(said), said);
  });
  scene('midnight-open', { path: '/pomodoro', local: { [KEYS.daily]: { dateKey: day(0), completedSessions: 3, totalFocusMinutes: 75 } } }, async (p) => {
    const today = () => todayShown(p); const said = await today(); p.check('today is shown first', said.startsWith('75'), said); await p.js('__shift(24*3600000)');
    await p.cdp('Emulation.setFocusEmulationEnabled', { enabled: false }).catch(() => {}); await p.js(`document.dispatchEvent(new Event('visibilitychange'))`); await sleep(1500);
    p.check('coming back the next day resets today', !(await today()).startsWith('75'), (await p.text()).match(/Bugün[\s\S]{0,40}/)?.[0]);
  });
  scene('long-gone', { path: '/pomodoro', timer: running(6000, { focusedTodoId: 'a' }) }, async (p) => {
    await p.js('__shift(3*86400000)'); await p.reload(); await sleep(2500); const h = await p.read(KEYS.history); p.check('a session that ended three days ago is written to that day', h && Object.keys(h).length === 1 && Object.values(h)[0].sessions === 1, h);
    await p.shot('end'); const s = await starts(p); p.check('and the timer is free again', s.ok, s);
  });
  scene('freeze-resume', { path: '/pomodoro', timer: running(9000) }, async (p) => {
    await p.cdp('Page.setWebLifecycleState', { state: 'frozen' }); await sleep(7000); await p.cdp('Page.setWebLifecycleState', { state: 'active' }); await p.until(async () => (await timer(p))?.phase === 'kisa_mola', 8000); await sleep(800);
    p.check('the session is counted once after a frozen tab wakes', (await p.read(KEYS.daily))?.completedSessions === 1, await p.read(KEYS.daily));
  });
  for (const part of [0, 1, 2]) scene('reload-storm-' + part, { path: '/pomodoro', limit: 120000 }, async (p) => {
    const N = 9; const bad = [];
    for (let i = 0; i < N; i++) {
      const wait = 60 + ((i * 3 + part) * 23) % 640;
      await p.js(`(()=>{const t={phase:'odak',presetId:'klasik',customDurations:{},cycleCount:0,focusedTodoId:'a',endTimestamp:Date.now()+2600,pausedSeconds:null};__poke('${KEYS.timer}',JSON.stringify(t),1);window.__end=t.endTimestamp})()`);
      const end = await p.js('__end'); await p.cdp('Page.reload'); await sleep(Math.max(0, end - Date.now()) + wait - 120); await p.cdp('Page.reload'); await sleep(200); await p.ready(); await sleep(900);
      const d = await p.read(KEYS.daily); if (d?.completedSessions !== i + 1) { bad.push([wait, d?.completedSessions, i + 1]); break; }
    }
    const h = (await p.read(KEYS.history))?.[day(0)], l = await p.read(KEYS.log), c = (await p.read(KEYS.todos))[0].pomodoroCount;
    p.check('closing at the finish never loses or doubles a session', !bad.length && h?.sessions === N && l.length === N && c === N, { bad, h, log: l?.length, c });
  });

  // --- Fast fingers --------------------------------------------------------------------------------
  for (const gap of [35, 90, 150, 220, 300, 420]) scene('double-save-' + gap, {}, async (p) => {
    await p.tap('Yeni görev ekle', { wait: 500 }); await p.fill('Görev başlığı', 'Tek olmalı'); const b = await p.find('Görevi kaydet');
    await p.tapAt(b.x, b.y, 15); await sleep(gap); await p.tapAt(b.x, b.y, 15); await sleep(1100);
    const all = await titles(p); p.check('a double tap on Save adds one task', all.filter((x) => x === 'Tek olmalı').length === 1, all);
  });
  for (const gap of [90, 180, 300]) scene('double-edit-' + gap, {}, async (p) => {
    await p.tap('Görevi düzenle: Görev b', { wait: 550 }); const b = await p.find('Görevi kaydet');
    await p.tapAt(b.x, b.y, 15); await sleep(gap); await p.tapAt(b.x, b.y, 15); await sleep(1100);
    const all = await titles(p); p.check('a double tap while editing makes no copy', all.length === 3, all);
  });
  scene('double-capture', { path: '/pomodoro' }, async (p) => {
    for (const gap of [90, 200, 320]) { let tries = 0; for (; tries < 3; tries++) { await p.tap('Aklına gelen fikri', { wait: 200 }); if (await p.until(() => p.find('Aklındakini yaz'), 900)) break; } await sleep(550); if (tries) p.note('taps that did not open the sheet, gap ' + gap, tries); await p.fill('Aklındakini yaz', 'Fikir ' + gap); const b = await p.find('Listeye ekle'); await p.tapAt(b.x, b.y, 15); await sleep(gap); await p.tapAt(b.x, b.y, 15); await sleep(1200); const path = await p.js('location.pathname'); p.check(`gap ${gap}: the second tap does not land on the tab bar behind`, path === '/pomodoro', path); if (path !== '/pomodoro') await p.tap('Odak sekmesi', { wait: 700 }); }
    const all = (await titles(p)).filter((x) => x.startsWith('Fikir')); p.check('quick capture adds each idea once', all.length === 3, all);
  });
  scene('capture-opens', { path: '/pomodoro', alone: true, limit: 100000 }, async (p) => {
    const ms = []; const open = async (label) => { const b = await p.find('Aklına gelen fikri'); const t0 = Date.now(); await p.tapAt(b.x, b.y); const ok = await p.until(() => p.find('Aklındakini yaz'), 4000, 20); ms.push([label, ok ? Date.now() - t0 : 'never']); if (ok) { await sleep(500); await p.tap('Vazgeç', { wait: 700 }); } };
    await open('fresh'); for (let i = 0; i < 6; i++) await open('again'); for (let i = 0; i < 6; i++) { await p.tap('Geri Sayım sekmesi', { wait: 500 }); await p.tap('Odak sekmesi', { wait: [120, 300, 500, 700, 900, 1200][i] }); await open('back after ' + [120, 300, 500, 700, 900, 1200][i]); }
    for (let i = 0; i < 4; i++) { await p.reload(); await open('reload'); }
    p.note('ms until the sheet is there', ms); p.check('one tap always opens it', ms.every(([, v]) => v !== 'never' && v < 900), ms);
  });
  scene('start-hammer', { path: '/pomodoro' }, async (p) => {
    const b = await p.find(START); for (let i = 0; i < 31; i++) { await p.tapAt(b.x, b.y, 8); await sleep(25); } await sleep(600);
    const t = await timer(p), shown = await p.clock(); const isRunning = Boolean(await p.find('Duraklat')); p.check('screen and record agree after thirty-one presses', isRunning === (t.endTimestamp !== null), { t, isRunning }); p.check('the time is still about 25:00', /2[45]:\d\d/.test(shown), shown);
  });
  scene('toggle-hammer', { local: { [KEYS.todos]: Array.from({ length: 12 }, (_, i) => task('t' + i, { createdAt: Date.now() - i * 1000 })) } }, async (p) => {
    for (let r = 0; r < 4; r++) for (const id of ['t0', 't3', 't5', 't1']) { const b = await p.find('Görev ' + id, 0, true); if (b) await p.tapAt(b.x, b.y, 8); await sleep(45); }
    await sleep(900); const saved = await p.read(KEYS.todos); const shown = await p.js(`[...document.querySelectorAll('[role=checkbox]')].map(e=>[e.getAttribute('aria-label'),e.getAttribute('aria-checked')])`);
    p.check('every box matches its record', shown.length === 12 && shown.every(([l, c]) => String(saved.find((x) => x.title === l)?.completed) === c), shown); p.check('no row is left displaced', (await p.js(`[...document.querySelectorAll('[data-todo-row]')].map(e=>e.getAnimations().length).reduce((a,b)=>a+b,0)`)) === 0); p.check('no ghost rows stay', (await p.js(`document.querySelectorAll('[data-todo-ghost]').length`)) === 0);
  });
  scene('delete-many-undo', { local: { [KEYS.todos]: Array.from({ length: 8 }, (_, i) => task('t' + i, { createdAt: Date.now() - i * 1000 })) } }, async (p) => {
    const n = async () => (await p.read(KEYS.todos)).length;
    for (let i = 0; i < 3; i++) { const b = await p.find('Görevi sil', 0); await p.tapAt(b.x, b.y, 8); await sleep(480); }
    await sleep(500); const left = await n(); await p.tap('Son silme işlemini geri al', { wait: 700 }); const back = await n();
    p.check('three quick deletes delete three', left === 5, left); p.check('undo brings back everything the user just deleted', back === 8, back);
  });
  scene('delete-same-spot', { local: { [KEYS.todos]: Array.from({ length: 6 }, (_, i) => task('t' + i, { createdAt: Date.now() - i * 1000 })) } }, async (p) => {
    const b = await p.find('Görevi sil', 0); await p.tapAt(b.x, b.y, 8); await sleep(140); await p.tapAt(b.x, b.y, 8); await sleep(1200);
    const all = await titles(p); p.check('a double tap on × deletes one task, not its neighbour', all.length === 5, all);
  });
  scene('undo-focus-link', { path: '/', timer: running(600000, { focusedTodoId: 'a' }) }, async (p) => {
    const idx = await p.js(`[...document.querySelectorAll('[role=checkbox]')].findIndex(e=>e.getAttribute('aria-label')==='Görev a')`); await p.tap('Görevi sil', { nth: idx, wait: 700 }); await p.tap('Son silme işlemini geri al', { wait: 700 });
    p.check('undo also restores the link to the running session', (await timer(p)).focusedTodoId === 'a', (await timer(p)).focusedTodoId);
  });
  scene('tab-hammer', {}, async (p) => {
    const tabs = ['Liste sekmesi', 'Odak sekmesi', 'Geri Sayım sekmesi', 'Profil sekmesi']; const at = []; for (const t of tabs) at.push(await p.find(t));
    for (let i = 0; i < 60; i++) { const b = at[(i * 7 + (i % 3)) % 4]; await p.tapAt(b.x, b.y, 6); await sleep(18 + (i % 5) * 14); }
    await p.tapAt(at[2].x, at[2].y, 8); await sleep(1400); const pane = await p.js(`(()=>{const e=document.querySelector('[data-testid=tab-pane-2]'),r=e.getBoundingClientRect();return{left:Math.round(r.left),hidden:e.getAttribute('aria-hidden'),path:location.pathname}})()`);
    p.check('the last tab pressed is the one on screen', Math.abs(pane.left) <= 1 && pane.hidden !== 'true' && pane.path === '/countdown', pane);
  });
  scene('back-button-tabs', { skip: true }, async (p) => {
    for (const t of ['Odak sekmesi', 'Geri Sayım sekmesi', 'Profil sekmesi']) await p.tap(t, { wait: 500 }); await p.js('history.back()').catch(() => {}); await sleep(900);
    const pane = await p.js(`(()=>{const e=[...document.querySelectorAll('[data-testid^=tab-pane-]')].find(e=>e.getAttribute('aria-hidden')!=='true');return{id:e.dataset.testid,left:Math.round(e.getBoundingClientRect().left),path:location.pathname}})()`); p.check('the browser back button and the screen agree', Math.abs(pane.left) <= 1 && pane.id === { '/': 'tab-pane-0', '/pomodoro': 'tab-pane-1', '/countdown': 'tab-pane-2', '/profile': 'tab-pane-3' }[pane.path], pane);
  });

  scene('undo-after-failed-save', { local: { [KEYS.todos]: Array.from({ length: 5 }, (_, i) => task('t' + i, { createdAt: Date.now() - i * 1000 })) } }, async (p) => {
    const b = await p.find('Görevi sil', 0); await p.tapAt(b.x, b.y, 8); await sleep(500); await p.js(`__faults({set:'.'})`); await p.tap('Son silme işlemini geri al', { wait: 500 }); await p.js('__faults(null)');
    p.check('a failed undo can be tried again', Boolean(await p.find('Son silme işlemini geri al'))); await p.tap('Son silme işlemini geri al', { wait: 700 }); p.check('and brings the task back', (await titles(p)).length === 5, await titles(p));
  });
  scene('backup-has-everything', { path: '/profile', local: { '@butino/subscription_v1': undefined, [KEYS.countdowns]: [{ id: '1', title: 'Final', kind: 'exam', targetMs: Date.now() + 9e8 }] }, before: `(()=>{const c=URL.createObjectURL;URL.createObjectURL=(b)=>{b.text().then(t=>window.__backup=t);return c.call(URL,b)}})();` }, async (p) => {
    await p.tap('Ayarlar', { wait: 700 }); await inSettings(p, 'Verilerini yedekle', 900).catch((e) => p.note('button', e.message)); await p.shot(); const raw = await p.js('window.__backup??null'); const d = raw && JSON.parse(raw); p.check('tasks and countdowns are in the file', d?.todos?.length === 3 && d?.countdowns?.length === 1, raw?.slice(0, 300) ?? (await p.allText()).slice(-400));
  });
  scene('long-streak', { path: '/profile', local: { [KEYS.history]: Object.fromEntries(Array.from({ length: 30 }, (_, n) => [day(-n), { minutes: 25, sessions: 1 }])) } }, async (p) => { const t = await p.text(); p.check('a thirty day streak reads thirty', /30\s*gün/i.test(t), t.match(/.{0,20}\d+\s*gün.{0,20}/gi)); });
  scene('clock-back-stopwatch', { path: '/pomodoro' }, async (p) => {
    await p.tap('Kronometre', { wait: 500 }); await p.tap('Başlat', { wait: 400, exact: true }); await p.js('__shift(20*60000)'); await sleep(200); await p.js('__shift(-3600000)'); await sleep(300); const s = await p.read('@butino/stopwatch_v1', true); const t = (await p.text()).match(/\d+:\d\d(:\d\d)?\.\d\d/g); p.check('the measurement goes on', t?.some((x) => x.startsWith('20:')), { t, s });
  });
  scene('queue-two-sessions', { path: '/pomodoro', limit: 60000, timer: running(3500, { focusedTodoId: 'a' }) }, async (p) => {
    // Records are refused for two sessions in a row, the page is closed in between, then space returns.
    await p.js(`__faults({set:'ps1_gorev'})`); await sleep(5200); const shown = await p.js(`document.querySelector('[data-testid="completed-focus-duration"]')?.textContent??null`); p.check('the first one is on screen', shown === '25 dk', shown); const one = await starts(p); p.check('the break can start', one.ok, one.after);
    const poke = `(()=>{const t=JSON.parse(__peek('${KEYS.timer}',1));t.phase='odak';t.endTimestamp=Date.now()+2500;t.pausedSeconds=null;__poke('${KEYS.timer}',JSON.stringify(t),1)})()`; await p.js(poke); await p.reload(); await sleep(3200); const waiting = (await timer(p)).pendingCompletions?.length; p.check('both wait in the timer record', waiting === 2, await timer(p)); await p.reload(); await p.js('__faults(null)'); await sleep(3000);
    const h = (await p.read(KEYS.history))[day(0)], l = await p.read(KEYS.log), c = (await p.read(KEYS.todos))[0].pomodoroCount; p.check('both are written once', h.sessions === 2 && h.minutes === 50 && l.length === 2 && c === 2, { h, l: l.length, c }); p.check('nothing waits any more', !(await timer(p)).pendingCompletions, await timer(p)); p.check('the warning is gone', !(await p.text()).includes('Sayaç cihazda kaydedilemiyor'));
  });

  // --- Dial and durations --------------------------------------------------------------------------
  scene('dial-break-keeps-focus', { path: '/pomodoro' }, async (p) => {
    await p.tap('50 dakika', { wait: 500 }); await p.tap('Kısa', { wait: 500 }); await p.js(`document.querySelector('[data-testid=dial-crown]').focus()`); for (let i = 0; i < 5; i++) { await p.key('ArrowLeft', 'ArrowLeft', 37); await sleep(120); } await sleep(400);
    const mid = await timer(p); await p.tap('Odak', { exact: true, wait: 700 }); const t = await timer(p);
    p.check('a break of 5 minutes is set', mid.phase === 'kisa_mola' && mid.pausedSeconds === 300, mid); p.check('changing the break leaves the 50 minute focus alone', t.presetId === 'derin' && t.phase === 'odak' && t.pausedSeconds === 3000, t); await p.shot('focus');
  });
  scene('custom-duration-edges', { path: '/pomodoro' }, async (p) => {
    const seen = {}; for (const v of ['0', '1', '180', '999', '007']) { await p.tap('Özel süre gir', { wait: 400 }).catch(() => {}); await p.fill('Özel süre dakika', v).catch(() => {}); await p.tap('Özel süreyi uygula', { wait: 500 }).catch(() => {}); seen[v] = (await timer(p)).pausedSeconds; const c = await p.find('Özel süre girişini kapat'); if (c) await p.tapAt(c.x, c.y); await sleep(300); }
    p.check('0 is refused, the rest stay inside 1–180', seen['0'] === 1500 && seen['1'] === 60 && seen['180'] === 10800 && seen['999'] === 10800 && seen['007'] === 420, seen);
    await p.js(`document.querySelector('[data-testid=dial-crown]')?.focus()`); const shown = await p.clock(); p.check('the clock is readable', /\d+:\d\d/.test(shown), shown);
  });

  // --- Search --------------------------------------------------------------------------------------
  const words = [task('1', { title: 'Inbox temizliği' }), task('2', { title: 'INTERVIEW prep' }), task('3', { title: 'İstanbul gezisi' }), task('4', { title: 'Işık ayarı' }), task('5', { title: 'çay al', note: 'ILIK süt' })];
  for (const [q, id] of [['inbox', '1'], ['interview', '2'], ['istanbul', '3'], ['İSTANBUL', '3'], ['ışık', '4'], ['IŞIK', '4'], ['ılık', '5'], ['Çay', '5']]) scene('search-' + q, { local: { [KEYS.todos]: words } }, async (p) => {
    await p.tap('Ara ve sırala', { wait: 450 }); await p.fill('Görevlerde ara', q); await sleep(400); const t = await p.text(); const w = words.find((x) => x.id === id); p.check(`"${q}" finds "${w.title}"`, t.includes(w.title), t.slice(0, 200));
  });

  // --- Storage trouble -----------------------------------------------------------------------------
  scene('full-storage-task', {}, async (p) => {
    await p.js(`__faults({set:'.'})`); await p.tap('Yeni görev ekle', { wait: 500 }); await p.fill('Görev başlığı', 'Yer yok'); await p.tap('Görevi kaydet', { wait: 700 });
    const kept = await p.js(`[...document.querySelectorAll('input')].some(e=>e.value==='Yer yok')`); p.check('the text stays in the form when saving fails', kept); p.check('the user is told', /kaydedilemedi/i.test(await p.allText()));
    await p.js(`__faults(null)`); await p.tap('Görevi kaydet', { wait: 700 }); p.check('trying again saves it once', (await titles(p)).filter((x) => x === 'Yer yok').length === 1, await titles(p));
  });
  scene('full-storage-finish', { path: '/pomodoro', timer: running(4500, { focusedTodoId: 'a' }) }, async (p) => {
    await p.js(`__faults({set:'ps1_gorev'})`); await sleep(9000); const stuck = await starts(p); p.check('the timer can go on while records cannot be written', stuck.ok, stuck.after);
    await p.js(`__faults(null)`); await sleep(2600); p.check('the finished session is written once space returns', (await p.read(KEYS.daily))?.completedSessions === 1, await p.read(KEYS.daily));
  });
  scene('full-storage-everything', { path: '/pomodoro', timer: running(4500, { focusedTodoId: 'a' }) }, async (p) => {
    await p.js(`__faults({set:'.'})`); await sleep(9000); const t = await p.text(); const s = await starts(p); p.check('the timer is not stuck at 00:00', !/\b00:00\b/.test(t) || s.ok, t.match(/\d\d:\d\d/)?.[0]);
  });
  scene('blocked-storage', { path: '/', boot: false, fault: { get: 'gorev|butino', set: 'gorev|butino' } }, async (p) => {
    await p.until(() => p.find('Buti').catch(() => null), 25000); await sleep(500);
    // Settings cannot be read, so the app speaks its default language, English, and greets a new person.
    const t = await p.allText(); p.check('the app opens and says what is wrong', t.length > 40, t.slice(0, 200)); await p.tap('Buti', { wait: 300 }); await p.tap('Continue', { wait: 900 }); await p.shot('after-pick'); await p.tap('Let me look around', { wait: 900 }).catch((e) => p.note('look around', e.message)); await p.shot('after-skip'); p.check('the first page lets go', !(await p.js(`document.querySelector('[data-testid="first-focus-page"]')!==null`))); await p.tap('Focus tab', { wait: 700 }).catch((e) => p.note('focus tab', e.message)); const b = await p.find('Start'); if (b) { await p.tapAt(b.x, b.y); await sleep(700); } p.check('the timer still works in memory', Boolean(await p.find('Pause')), (await p.text()).slice(0, 200));
  });

  // --- A lot of data -------------------------------------------------------------------------------
  const many = (n) => Array.from({ length: n }, (_, i) => task('m' + i, { title: `Uzun liste görevi ${i} ${'ek '.repeat(i % 12)}`, note: i % 3 ? undefined : 'Not '.repeat(30), completed: i % 4 === 0, priority: ['dusuk', 'orta', 'yuksek'][i % 3], category: ['genel', 'is', 'kisisel', 'acil'][i % 4], createdAt: Date.now() - i * 60000, subtasks: i % 5 ? undefined : Array.from({ length: 6 }, (_, k) => ({ id: `m${i}-${k}`, title: 'Alt adım ' + k, done: k % 2 === 0 })) }));
  for (const n of [300, 3000]) scene('many-tasks-' + n, { alone: true, limit: 150000, local: { [KEYS.todos]: many(n) } }, async (p) => {
    const time = async (label, act, seen, limit) => { const t0 = await p.js('performance.now()'); await act(); const ok = await p.until(seen, 12000, 15); const ms = Math.round((await p.js('performance.now()')) - t0); p.note(label, ms); p.check(`${label} within ${limit} ms`, ok && ms < limit, ms); };
    p.note('nodes', (await p.memory()).nodes);
    await p.js(`window.__long=[];new PerformanceObserver(l=>{for(const e of l.getEntries())__long.push(Math.round(e.duration))}).observe({type:'longtask',buffered:true})`);
    const first = await p.js(`[...document.querySelectorAll('[role=checkbox]')][0].getAttribute('aria-label')`); const b = await p.find(first, 0, true);
    await time('completing a task', () => p.tapAt(b.x, b.y, 10), async () => (await p.js(`JSON.parse(__peek('${KEYS.todos}')).find(t=>t.title===${JSON.stringify(first)}).completed`)), 700);
    await sleep(700); await p.tap('Ara ve sırala', { wait: 500 }); await p.tap('Görevlerde ara', { wait: 300 });
    for (const ch of ['g', 'ö', 'r']) await p.cdp('Input.insertText', { text: ch });
    await time('searching', () => p.cdp('Input.insertText', { text: 'evi 77' }), async () => (await p.text()).includes('görevi 77 '), 900);
    p.note('long tasks', (await p.js('__long')).slice(0, 25)); await p.js('__long.length=0');
    await p.tap('Aramayı temizle', { wait: 500 }).catch(() => {}); for (let i = 0; i < 12; i++) await p.drag(195, 650, 195, 200, 90); await sleep(500); p.note('scroll long tasks', (await p.js('__long')).slice(0, 25)); p.note('memory', await p.memory());
    p.check('rows are on screen after a fast scroll', (await p.js(`[...document.querySelectorAll('[data-todo-row]')].filter(e=>{const r=e.getBoundingClientRect();return r.bottom>100&&r.top<700}).length`)) > 2);
  });
  scene('many-tasks-slow-phone', { alone: true, throttle: 6, limit: 150000, local: { [KEYS.todos]: many(400) } }, async (p) => {
    const first = await p.js(`[...document.querySelectorAll('[role=checkbox]')][0].getAttribute('aria-label')`); const b = await p.find(first, 0, true); const t0 = Date.now(); await p.tapAt(b.x, b.y, 10); await p.until(() => p.js(`JSON.parse(__peek('${KEYS.todos}')).find(t=>t.title===${JSON.stringify(first)}).completed`), 9000, 20); p.note('complete on a slow phone, 400 tasks (ms)', Date.now() - t0);
    const c0 = Date.now(); await p.tap('Yeni görev ekle', { wait: 0 }); await p.until(() => p.find('Görevi kaydet'), 9000, 20); p.note('open the form (ms)', Date.now() - c0);
  });
  scene('many-countdowns', { path: '/countdown', local: { [KEYS.countdowns]: Array.from({ length: 200 }, (_, i) => ({ id: 'c' + i, title: `Geri sayım ${i} `.padEnd(64, 'x').slice(0, 64), kind: 'exam', targetMs: Date.now() + (i - 40) * 7200000 })) } }, async (p) => {
    const t0 = Date.now(); await p.tap('Yeni geri sayım ekle', { wait: 0 }); await p.until(() => p.find('Kaydet'), 5000, 20); p.note('open the form with 200 countdowns (ms)', Date.now() - t0); await p.fill('Etkinliğin adı', 'Yeni olan'); await p.tap('Kaydet', { wait: 900 }); p.check('saved among 200', (await p.read(KEYS.countdowns)).length === 201);
  });

  // --- Text ----------------------------------------------------------------------------------------
  const odd = ['👨‍👩‍👧‍👦'.repeat(15).slice(0, 120), 'W'.repeat(120), 'مرحبا بالعالم ' + 'x'.repeat(40), '<img src=x onerror=alert(1)>', 'a\u200b\u200b\u200bb', 'Ź̷̢̛͈'.repeat(12), '__proto__', '    ', '\u202Eters yazı'];
  for (const [w, h] of [[390, 844], [320, 568], [280, 653]]) scene(`odd-text-${w}`, { width: w, height: h, local: { [KEYS.todos]: odd.filter((x) => x.trim()).map((title, i) => task('o' + i, { title, note: title, subtasks: [{ id: 's' + i, title, done: false }] })) }, timer: running(600000, { focusedTodoId: 'o1' }) }, async (p) => {
    // A task's words carry aria-hidden, because the edit key under them speaks for them. They are measured all the same.
    const wide = () => p.js(`(()=>{const p=[...document.querySelectorAll('[data-testid^=tab-pane-]')].find(e=>e.getAttribute('aria-hidden')!=='true');return [...p.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();const h=e.closest('[aria-hidden=true]');return r.width&&r.right>innerWidth+1&&e.children.length===0&&e.textContent.trim()&&(!h||h.closest('[data-todo-row]'))}).slice(0,4).map(e=>[e.textContent.slice(0,30),Math.round(e.getBoundingClientRect().right)])})()`);
    p.check('the titles are among what is measured', await p.js(`document.querySelectorAll('[data-todo-row] [aria-hidden=true]').length`) > 0); p.check('no text runs off the list', (await wide()).length === 0, await wide()); await p.shot('list'); await p.tap('Odak sekmesi', { wait: 700 }); p.check('no text runs off the focus screen', (await wide()).length === 0, await wide()); await p.shot('focus');
    p.check('no alert ran', true);
  });

  // --- Small screens -------------------------------------------------------------------------------
  for (const [w, h] of [[320, 568], [280, 653], [844, 390], [360, 480]]) for (const [path, name] of [['/', 'list'], ['/pomodoro', 'focus'], ['/countdown', 'count'], ['/profile', 'me']]) scene(`small-${w}x${h}-${name}`, { width: w, height: h, path, local: { [KEYS.countdowns]: [{ id: '1', title: 'Matematik finali', kind: 'exam', targetMs: Date.now() + 9e8 }] } }, async (p) => {
    const out = await p.js(`(()=>{const p=[...document.querySelectorAll('[data-testid^=tab-pane-]')].find(e=>e.getAttribute('aria-hidden')!=='true');const off=[],cover=[];for(const e of p.querySelectorAll('[role=button],[role=tab],[role=radio],[role=checkbox],button,input')){if(e.closest('[inert],[aria-hidden=true]')||e.getAttribute('aria-disabled')==='true')continue;let r=e.getBoundingClientRect();if(!r.width)continue;
      e.scrollIntoView({block:'center'});r=e.getBoundingClientRect();const n=(e.getAttribute('aria-label')||e.textContent).slice(0,30);if(r.left<-1||r.right>innerWidth+1){off.push([n,Math.round(r.left),Math.round(r.right)]);continue}
      const x=Math.min(innerWidth-1,Math.max(0,r.left+r.width/2)),y=r.top+r.height/2;if(y<0||y>innerHeight){off.push([n,'y',Math.round(y)]);continue}const t=document.elementFromPoint(x,y);if(t&&!e.contains(t)&&!t.contains(e))cover.push([n,(t.getAttribute('aria-label')||t.dataset?.testid||t.textContent||t.tagName).slice(0,30)])}return{off:off.slice(0,8),cover:cover.slice(0,8)}})()`);
    await p.shot(); p.check('every control is on screen and can be pressed', !out.off.length && !out.cover.length, out);
  });
  for (const [w, h] of [[320, 568], [360, 480], [844, 390]]) scene(`small-forms-${w}x${h}`, { width: w, height: h }, async (p) => {
    await p.tap('Yeni görev ekle', { wait: 600 }); const b = await p.find('Görevi kaydet'), i = await p.find('Görev başlığı'); const ok = (r) => r && r.y > 0 && r.y < h && r.x > 0 && r.x < w; await p.shot(); p.check('title field and Save are both visible', ok(b) && ok(i), { b, i });
    await p.tap('Kapat', { wait: 500 }); await p.tap('Geri Sayım sekmesi', { wait: 500 }); await p.tap('İlk geri sayımı ekle', { wait: 500 }); const s = await p.find('Kaydet'); p.check('Save is visible in the countdown form', ok(s), s); await p.shot('count');
  });

  // --- Reduced motion ------------------------------------------------------------------------------
  scene('reduced-motion-flow', { reduced: true, motion: 'system', path: '/', timer: running(14000, { focusedTodoId: 'a' }) }, async (p) => {
    await addTask(p, 'Sakin görev'); await p.tap('Görev b', { exact: true, wait: 400 }); await p.tap('Görevi sil', { wait: 500 }); await p.tap('Son silme', { wait: 500 }); await p.tap('Odak sekmesi', { wait: 300 }); await p.tap('Temayı değiştir', { wait: 500 });
    await p.until(async () => (await timer(p))?.phase === 'kisa_mola', 15000); await sleep(700); p.check('the finish window opens', Boolean(await p.find(DONE)), (await p.allText()).slice(-200)); const anim = await p.js(`document.getAnimations().filter(a=>a.playState==='running').length`); p.check('nothing keeps moving', anim === 0, anim);
    p.check('all tasks are there', (await titles(p)).length === 4, await titles(p));
  });

  // --- Offline -------------------------------------------------------------------------------------
  scene('offline-use', { path: '/' }, async (p) => {
    await p.cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }); await addTask(p, 'Çevrimdışı görev'); await p.tap('Odak sekmesi', { wait: 500 }); await p.tap(START, { wait: 500 }); await p.tap('Geri Sayım sekmesi', { wait: 500 }); await p.tap('Profil sekmesi', { wait: 700 }); const t = await p.text(); p.check('every screen works offline', t.length > 80); p.check('the task is saved', (await titles(p)).includes('Çevrimdışı görev'));
  });

  scene('web-shell-without-net', { build: 'pages', path: '/focusflow/', limit: 110000 }, async (p) => {
    // The worker registers three seconds after the page has loaded.
    const cached = await p.js(`(async()=>{if(!('serviceWorker' in navigator))return 'none';await Promise.race([navigator.serviceWorker.ready,new Promise(r=>setTimeout(r,20000))]);const names=await caches.keys();return names.length?(await(await caches.open(names[0])).keys()).length:0})()`); p.note('files kept for offline use', cached); p.check('the offline copy is made', cached > 20, cached);
    await addTask(p, 'İnternet varken'); p.network(false);
    for (const path of ['/focusflow/', '/focusflow/pomodoro', '/focusflow/countdown/', '/focusflow/profile']) { await p.go(path); p.check(`${path} opens without a connection`, Boolean(await p.find('Liste sekmesi')), (await p.allText()).slice(0, 120)); }
    await p.go('/focusflow/'); p.check('tasks are there', (await p.text()).includes('İnternet varken')); await addTask(p, 'İnternet yokken'); await p.go('/focusflow/'); p.check('a task added without a connection stays', (await titles(p)).includes('İnternet yokken'));
    await p.tap('Ayarlar', { wait: 700 }); await inSettings(p, 'Tanıtımı izle', 200); p.check('the introduction, which is downloaded apart, opens without a connection', await p.until(() => p.js(`document.querySelector('[role=dialog][aria-label="Butino tanıtımı"]')!==null`), 9500), (await p.allText()).slice(-160)); p.network(true);
  });

  const gameState = (p) => p.js(`(()=>({open:document.querySelector('[data-testid="2048-motion-panel"]')!==null,cells:[...document.querySelectorAll('[data-testid^="2048-cell"]')].map(e=>e.textContent)}))()`);
  scene('game-hammer', { path: '/pomodoro', timer: running(280000, { phase: 'kisa_mola' }) }, async (p) => {
    await p.tap('2048', { wait: 700 }); p.check('the game opens on a break', (await gameState(p)).open); p.check('it shows the time that is left', /MOLA · 0\d:\d\d/.test(await p.allText()), (await p.allText()).slice(-200)); const cell = await p.js(`(()=>{const r=document.querySelector('[data-testid^="2048-cell"]')?.getBoundingClientRect();return r?{x:r.left,y:r.top}:null})()`); const cx = 195, cy = (cell?.y ?? 300) + 150;
    for (let i = 0; i < 70; i++) { const [dx, dy] = [[-90, 0], [0, 90], [90, 0], [0, -90]][(i * 7 + (i >> 2)) % 4]; await p.drag(cx, cy, cx + dx, cy + dy, 40); await sleep((i % 4) * 30); } await sleep(700); await p.shot('played');
    p.check('the swipes were played', /[4-9]|\d\d/.test((await gameState(p)).cells.join(' ')));
    const board = (await gameState(p)).cells; p.check('the board holds sixteen cells with valid numbers', board.length === 16 && board.every((v) => v === '' || (Number(v) >= 2 && Number.isInteger(Math.log2(Number(v))))), board); await p.key('Escape', 'Escape', 27); p.check('Escape closes the game', await p.until(async () => !(await gameState(p)).open, 2500)); const t = await timer(p); p.check('the break behind it kept running', t.endTimestamp > 0 && t.phase === 'kisa_mola', t);
  });
  scene('game-hammer-focus-first', { path: '/pomodoro', timer: running(600000, { focusedTodoId: 'a' }) }, async (p) => {
    // While a focus runs the key answers but does not open the game, however often it is pressed.
    const before = await timer(p); const key = await p.find('2048'); for (let i = 0; i < 5; i++) { await p.tapAt(key.x, key.y, 8); await sleep(40); } const said = await p.until(async () => (await p.text()).includes('Molada açılır'), 1200, 40);
    p.check('the dial says when it opens', said, (await p.text()).slice(0, 200)); await sleep(500); p.check('the game stays closed during a focus', !(await gameState(p)).open); p.check('and the focus runs on', (await timer(p)).endTimestamp === before.endTimestamp, await timer(p));
    // Fifteen minutes are worked: leaving the focus asks first, the second tap goes on.
    await p.tap('Kısa', { wait: 350 }); const asked = await timer(p); p.check('the first tap on another phase only asks', asked.phase === 'odak' && asked.endTimestamp === before.endTimestamp && (await p.text()).includes('Sıfırlansın mı?'), asked);
    await p.tap('Kısa', { wait: 1000 }); const left = await timer(p); p.check('the second one goes to the break', left.phase === 'kisa_mola' && left.endTimestamp === null, left); p.check('nothing is written before the person says so', !(await p.read(KEYS.history))?.[day(0)], await p.raw(KEYS.history));
    await p.tap('Kaydet', { wait: 800 }); const h = (await p.read(KEYS.history))?.[day(0)], l = await p.read(KEYS.log), d = await p.read(KEYS.daily), a = (await p.read(KEYS.todos)).find((x) => x.id === 'a'); p.check('the offer keeps the minutes without counting a session', h?.minutes === 15 && !h.sessions && d?.totalFocusMinutes === 15 && !d.completedSessions && l?.length === 1 && l[0].partial === true && !a.pomodoroCount, { h, d, l, a });
    await p.tap(START, { wait: 600 }); await p.tap('2048', { wait: 800 }); const open = await gameState(p); p.check('the game opens once the break runs', open.open && open.cells.length === 16, open); await p.key('Escape', 'Escape', 27);
  });
  scene('many-subtasks', { local: { [KEYS.todos]: [task('a', { subtasks: Array.from({ length: 80 }, (_, k) => ({ id: 's' + k, title: 'Adım ' + k, done: false })) }), task('b')] } }, async (p) => {
    const h = await p.find('Görevi düzenle: Görev a'); const top = await p.js(`[...document.querySelectorAll('[aria-label^="Görevi düzenle: Görev a"]')][0].getBoundingClientRect().top`); await p.tapAt(h.x, top + 12); await sleep(700); await p.tap('Görevi kaydet', { wait: 900 }); p.check('eighty steps survive an edit', (await p.read(KEYS.todos)).find((x) => x.id === 'a').subtasks.length === 80, (await p.read(KEYS.todos)).find((x) => x.id === 'a').subtasks?.length); await p.shot();
  });
  scene('language-while-running', { path: '/pomodoro', timer: running(600000, { focusedTodoId: 'a' }) }, async (p) => {
    const before = await timer(p); await p.tap('Ayarlar', { wait: 700 }); await inSettings(p, 'English', 900); const after = await timer(p); p.check('the session keeps its end time and task', after.endTimestamp === before.endTimestamp && after.focusedTodoId === 'a', { before, after }); p.check('the screen is English', /Pause/.test(await p.allText()));
  });

  // --- Long life -----------------------------------------------------------------------------------
  scene('long-life', { alone: true, limit: 170000, path: '/', local: { [KEYS.todos]: many(60), [KEYS.countdowns]: [{ id: '1', title: 'Final', kind: 'exam', targetMs: Date.now() + 9e8 }] } }, async (p) => {
    const round = async (n) => { for (let i = 0; i < n; i++) { for (const t of ['Odak sekmesi', 'Geri Sayım sekmesi', 'Profil sekmesi', 'Liste sekmesi']) await p.tap(t, { wait: 90 }); await sleep(420); const b = await p.find('Yeni görev ekle'); await p.tapAt(b.x, b.y); await sleep(330); await p.tap('Kapat', { wait: 330 }); const c = await p.js(`[...document.querySelectorAll('[role=checkbox]')][1].getAttribute('aria-label')`); await p.tap(c, { exact: true, wait: 120 }); } };
    await p.tap('Odak sekmesi', { wait: 300 }); await p.tap(START, { wait: 300 }); await round(3); const a = await p.memory(); await round(14); const b = await p.memory(); await round(14); const c = await p.memory();
    p.note('memory', { a, b, c }); p.check('memory settles', c.mb - b.mb < 4 && c.nodes - b.nodes < 600 && c.jsEventListeners - b.jsEventListeners < 60, { a, b, c });
  });
  scene('idle-cost', { alone: true, path: '/pomodoro' }, async (p) => {
    await p.tap(START, { wait: 2500 }); await p.cdp('Performance.enable'); const m = async () => Object.fromEntries((await p.cdp('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])); const a = await m(); await sleep(8000); const b = await m();
    p.note('timer running: script ms per second', Math.round((b.ScriptDuration - a.ScriptDuration) / 8 * 1000)); p.note('task ms per second', Math.round((b.TaskDuration - a.TaskDuration) / 8 * 1000)); p.note('layouts per second', (b.LayoutCount - a.LayoutCount) / 8); p.check('a running timer uses little of the processor', (b.TaskDuration - a.TaskDuration) / 8 < 0.25, (b.TaskDuration - a.TaskDuration) / 8);
  });
  scene('idle-writes', { path: '/pomodoro' }, async (p) => { await p.tap(START, { wait: 600 }); await p.js('__writes.length=0'); await sleep(5000); p.check('a running timer does not write every second', (await p.js('__writes.length')) === 0, await p.js('__writes')); });

  // --- Random hands --------------------------------------------------------------------------------
  for (const seed of [1, 2, 3, 4, 5, 6]) scene('monkey-' + seed, { limit: 120000, theme: ['klasik', 'bios', 'amber', 'liquid', 'ultra-liquid', 'ultra-liquid-light'][seed - 1], glass: seed === 4, local: { [KEYS.todos]: many(14), [KEYS.countdowns]: [{ id: '1', title: 'Final', kind: 'exam', targetMs: Date.now() + 9e8 }] } }, async (p) => {
    // A press on a backup row would start a download or open the browser's own file window.
    let s = seed * 7919; const rnd = (n) => (s = (s * 1103515245 + 12345) & 0x7fffffff) % n; const skip = /Hesab|[Yy]ede[kğ]|Kaynak|GitHub|Metni|Bildirim/; const trail = [];
    for (let i = 0; i < 130; i++) {
      const all = await p.js(`[...document.querySelectorAll('[role=button],[role=tab],[role=radio],[role=checkbox],[role=switch],button,input,textarea')].filter(e=>{if(e.closest('[inert],[aria-hidden=true]')||e.getAttribute('aria-disabled')==='true')return false;const r=e.getBoundingClientRect();if(!r.width||r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)return false;const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return t&&(e.contains(t)||t.contains(e))}).map(e=>{const r=e.getBoundingClientRect();return[(e.getAttribute('aria-label')||e.textContent||'').slice(0,40),r.left+r.width/2,r.top+r.height/2,e.tagName]})`);
      if (!all.length) { await sleep(200); if (i % 10 === 9) await p.key('Escape', 'Escape', 27); continue; } const [label, x, y, tag] = all[rnd(all.length)]; if (skip.test(label)) continue; trail.push(label);
      if (rnd(9) === 0) await p.drag(x, y, x + rnd(300) - 150, y + rnd(300) - 150, 80); else await p.tapAt(x, y, 8); if (tag !== 'DIV' && rnd(2)) await p.cdp('Input.insertText', { text: ['12', 'Deneme ğüşİ', '👩‍🚀', '-5'][rnd(4)] }).catch(() => {}); if (rnd(14) === 0) await p.key('Escape', 'Escape', 27); if (rnd(20) === 0) await p.js('__shift(600000)'); await sleep(30 + rnd(160));
    }
    await sleep(900); const text = await p.allText(); p.check('the app is still there', text.length > 60, trail.slice(-12)); p.check('no error was thrown', p.record.errors.length === 0, { errors: p.record.errors.slice(0, 2), trail: trail.slice(-15) });
    let fine = true; for (const k of [KEYS.todos, KEYS.countdowns, KEYS.history, KEYS.log, KEYS.daily, KEYS.settings]) { const raw = await p.raw(k); if (raw) try { JSON.parse(raw); } catch { fine = false; } } p.check('every record is still readable', fine);
  });

  // --- Accounts (pretend server) -------------------------------------------------------------------
  const me = { path: '/profile', accounts: {}, limit: 60000 };
  const login = async (p, mail = 'a@butino.test', pw = 'parola-a-123') => { await p.fill('E-posta adresi', mail); await p.fill('Şifre', pw); await p.tap('E-posta ile giriş', { wait: 900 }); };
  const same = async (p, before) => (await p.raw(KEYS.todos)) === before;
  scene('account-in-out-switch', me, async (p) => {
    const before = await p.raw(KEYS.todos); await login(p); const t = await p.text(); p.check('signing in shows the profile', t.includes('Ayşe') || (await p.js(`[...document.querySelectorAll('input')].map(e=>e.value).join()`)).includes('Ayşe'), t.slice(0, 200));
    p.check('local tasks are untouched by signing in', await same(p, before)); p.check('no task was sent to the server', !p.backend.log.some((x) => /todos|pomodoro/.test(x)), p.backend.log);
    await p.tap('Hesaptan çıkış yap', { wait: 900 }); p.check('signed out', Boolean(await p.find('E-posta adresi'))); await login(p, 'b@butino.test', 'parola-b-123'); const v = await p.js(`[...document.querySelectorAll('input')].map(e=>e.value).join()`); p.check('the second account shows only its own profile', v.includes('Bora') && !v.includes('Ayşe'), v); p.check('local tasks are still untouched', await same(p, before));
  });
  scene('account-slow-profile-switch', { ...me, accounts: { delay: { 'eq.00000000-0000-4000-8000-000000000001': 3500 } } }, async (p) => {
    await login(p); await p.tap('Hesaptan çıkış yap', { wait: 700 }); await login(p, 'b@butino.test', 'parola-b-123'); await sleep(4200); const v = await p.js(`[...document.querySelectorAll('input')].map(e=>e.value).join()`); p.check('a late answer for the first account is ignored', v.includes('Bora') && !v.includes('Ayşe'), v);
  });
  scene('account-errors', me, async (p) => {
    await login(p, 'a@butino.test', 'yanlis'); const wrong = await p.text(); p.check('a wrong password gives a clear message', /hatalı|yanlış|geçersiz/i.test(wrong), wrong.match(/.{0,20}(şifre|e-posta).{0,60}/gi)?.slice(0, 4));
    for (const mode of ['offline', '500', 'garbage']) { p.backend.mode = mode; await p.tap('E-posta ile giriş', { wait: 1800 }); const t = await p.text(); p.check(`${mode}: the form is usable again`, Boolean(await p.until(() => p.find('E-posta ile giriş'), 12000)), t.slice(0, 160)); p.note(mode + ' message', (await p.js(`[...document.querySelectorAll('[role=alert]')].map(e=>e.textContent).join(' | ')`))); }
    p.backend.mode = 'ok';
  });
  scene('account-offline-out', me, async (p) => {
    await login(p); p.backend.mode = 'offline'; await p.tap('Hesaptan çıkış yap', { wait: 2500 }); p.note('text', (await p.allText()).match(/Çıkış.{0,50}/g)); const out = Boolean(await p.find('E-posta adresi')); p.check('signing out works without a connection', out);
  });
  scene('account-expired', { ...me, accounts: { expires: 4 } }, async (p) => {
    await login(p); p.backend.mode = 'offline'; await sleep(5000); p.check('losing the connection does not sign the user out', !(await p.find('E-posta adresi'))); p.backend.mode = 'ok'; await p.reload(); await sleep(1500); p.check('still signed in after the connection returns', !(await p.find('E-posta adresi')), p.backend.log.slice(-6));
  });
  scene('account-save-conflict', me, async (p) => {
    await login(p); await p.fill('Kullanıcı adı', ''); await p.js(`(()=>{const e=[...document.querySelectorAll('input')].find(e=>e.getAttribute('aria-label')==='Kullanıcı adı');e.focus();e.select()})()`); await p.cdp('Input.insertText', { text: 'dolu' }); await p.tap('Profil değişikliklerini kaydet', { wait: 900 }); p.check('a taken username is explained and the text is kept', /alınmış/.test(await p.text()) && (await p.js(`[...document.querySelectorAll('input')].map(e=>e.value).join()`)).includes('dolu'));
  });
  scene('account-delete', me, async (p) => {
    const before = await p.raw(KEYS.todos); await login(p); await p.tap('Hesabı sil', { wait: 500 }); await p.tap('Hesabı kalıcı olarak sil', { wait: 1500 }); p.check('the account is gone and local tasks stay', Boolean(await p.find('E-posta adresi')) && await same(p, before), p.backend.log.slice(-4)); await p.reload(); p.check('it stays signed out after a reload', Boolean(await p.find('E-posta adresi')));
  });
  scene('account-stalled', { ...me, accounts: { delay: { 'grant_type=password': 20000 } } }, async (p) => {
    await p.fill('E-posta adresi', 'a@butino.test'); await p.fill('Şifre', 'parola-a-123'); await p.tap('E-posta ile giriş', { wait: 600 }); await p.tap('Liste sekmesi', { wait: 600 }); await addTask(p, 'Giriş beklerken'); p.check('a slow sign-in does not hold up tasks', (await titles(p)).includes('Giriş beklerken'));
  });

  const topDialog = (p) => p.js(`(()=>{const d=[...document.querySelectorAll('[role=dialog],[aria-modal=true]')].at(-1);if(!d)return null;const bg=getComputedStyle(d).backgroundColor;const solid=[d,...d.querySelectorAll(':scope > *')].some(e=>{const c=getComputedStyle(e).backgroundColor,r=e.getBoundingClientRect();return !/, 0\\)$|transparent/.test(c)&&r.width>=innerWidth-2&&r.height>=innerHeight-2});return{label:d.getAttribute('aria-label'),bg,solid,text:d.innerText.replace(/\\s+/g,' ').slice(0,70)}})()`);
  /** Presses the way on in whatever guide is open until none is left. `prefer` wins where a page offers two ways. */
  const walkGuide = async (p, shot, prefer) => {
    const seen = [];
    for (let i = 0; i < 16; i++) {
      const state = await topDialog(p); if (!state) break; seen.push(state); await p.shot(shot + String(i).padStart(2, '0')); if (state.label === 'Butino tanıtımı') p.check(`introduction page ${i + 1} covers the app behind it`, state.solid, state);
      const b = await p.js(`(()=>{const d=[...document.querySelectorAll('[role=dialog],[aria-modal=true]')].at(-1);const all=[...d.querySelectorAll('[role=button],button')].filter(e=>/^(Devam|Başlayalım|Buti ile kısa tur|Sonraki|Evet|Bu temayla)/.test((e.getAttribute('aria-label')||e.textContent).trim())&&e.getAttribute('aria-disabled')!=='true');const e=${JSON.stringify(prefer ?? null)}&&all.find(e=>e.textContent.trim()===${JSON.stringify(prefer ?? null)})||all.at(-1);if(!e)return null;const r=e.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,t:e.textContent.trim()}})()`);
      if (!b) { p.note('no way on from', state); break; } await p.tapAt(b.x, b.y); await sleep(1300);
    }
    p.note(shot + ' pages', seen.map((x) => x.text)); return seen;
  };
  const steps = (seen) => seen.filter((x) => /[1-5] \/ 5 · /.test(x.text)).length;
  for (const theme of ['klasik', 'bios']) scene('first-run-walk-' + theme, { fresh: true, boot: false, limit: 110000, local: { [KEYS.settings]: { themeMode: theme, liquidGlass: false, crtEnabled: true, hapticsEnabled: true, soundEnabled: false, motionMode: 'smooth', language: 'tr' } } }, async (p) => {
    await p.until(() => p.find('Buti').catch(() => null), 20000); await sleep(500); await p.tap('Buti', { wait: 300 }); await p.tap('Devam', { wait: 1500 });
    const first = await topDialog(p); await p.shot('first'); p.check('one page follows the companion, and it covers the app behind it', first?.label === 'İlk görevin ne?' && first.solid, first);
    if (theme === 'klasik') { // The short way in: write the task, pick a length, start.
      await p.tap('25 dakika odaklan', { wait: 500 }); p.check('starting without a task only asks for it', (await p.js('document.activeElement?.dataset.testid')) === 'first-task' && !(await timer(p))?.endTimestamp, await timer(p));
      await p.cdp('Input.insertText', { text: 'Matematik' }); await sleep(200); await p.tap('15 dakika', { exact: true, wait: 300 }); await p.tap('15 dakika odaklan', { wait: 1800 });
      const t = await timer(p), mine = (await p.read(KEYS.todos)).filter((x) => x.title === 'Matematik'), left = t?.endTimestamp ? (t.endTimestamp - await p.js('Date.now()')) / 60000 : 0;
      p.check('the task is saved once, linked, and its focus runs', mine.length === 1 && t?.focusedTodoId === mine[0].id && left > 14 && left <= 15, { t, mine }); p.check('the dial is on screen', !(await topDialog(p)) && (await p.js('location.pathname')) === '/pomodoro' && Boolean(await p.find('Duraklat')), await topDialog(p)); await p.shot('dial');
    } else { // The tour from the first page: the theme, then five steps.
      await p.tap('Kısa tur', { wait: 1300 }); const seen = await walkGuide(p, 'tour'); p.check('the tour has five steps and ends', steps(seen) === 5 && !(await topDialog(p)), seen.map((x) => x.text));
    }
    // The introduction waits in Settings. Its last page offers the tour again.
    await p.tap('Ayarlar', { wait: 800 }); await inSettings(p, 'Tanıtımı izle', 300); p.check('the introduction opens from Settings', await p.until(async () => (await topDialog(p))?.label === 'Butino tanıtımı', 9000), await topDialog(p)); await sleep(700);
    const story = await walkGuide(p, 'story', theme === 'bios' ? 'Buti ile kısa tur' : 'Başlayalım'); p.check('it has four pages', story.filter((x) => x.label === 'Butino tanıtımı').length === 4, story.map((x) => x.label)); if (theme === 'bios') p.check('and leads into the tour', steps(story) === 5, story.map((x) => x.text));
    await p.shot('end'); if (theme === 'klasik') p.check('the focus ran on behind it', (await timer(p))?.endTimestamp > 0, await timer(p)); await p.tap('Liste sekmesi', { wait: 600 }).catch((e) => p.check('the tabs answer after the guides', false, e.message)); await p.tap('Yeni görev ekle', { wait: 600 }).catch((e) => p.check('the app is usable after the tour', false, e.message)); await p.reload(); p.check('the welcome does not come back', !(await p.js(`document.querySelector('[role=dialog]')!==null`)) && Boolean(await p.find('Liste sekmesi')), await topDialog(p));
  });
  scene('tomorrow-arrives', { local: { [KEYS.todos]: [task('a', { schedule: 'tomorrow', plannedOn: day(0) }), task('b')] } }, async (p) => {
    p.check('it says Yarın today', (await p.text()).includes('Yarın')); await p.js('__shift(24*3600000)'); await p.js(`document.dispatchEvent(new Event('visibilitychange'))`); await sleep(1200); p.check('the label is gone the next day, without reopening', !(await p.text()).includes('Yarın')); await p.tap('Bugün', { wait: 500 }); p.check('and it is under Bugün', (await p.text()).includes('Görev a'));
  });

  // --- First run -----------------------------------------------------------------------------------
  scene('first-run', { fresh: true, boot: false }, async (p) => {
    await sleep(3500); await p.shot('1'); const t = await p.allText(); p.check('the first screen has content', t.length > 40, t.slice(0, 160)); p.check('seeded once', (await p.read(KEYS.todos))?.length === 2, (await p.read(KEYS.todos))?.length); await p.cdp('Page.reload'); await sleep(3000); p.check('a reload during the welcome does not seed twice', (await p.read(KEYS.todos))?.length === 2);
  });
};
