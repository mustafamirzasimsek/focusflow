// Round three: the twelve things of the research round, each from the point of view of a person.
// Part names for the CI matrix: keep- extra- note- streak- game- tip- | boot- set- restore- split- | first- story- tour- windows- touch- | look- en- | web-shell- (needs the PAGES build)
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** What a person can see and press, read inside the page. Text that is faded out, off screen or only for screen readers does not count. */
const LOOK = String.raw`(()=>{const w=window;
  const PRESS='button,a[href],input,textarea,[role=button],[role=tab],[role=radio],[role=checkbox],[role=switch],[role=link],[role=slider]';
  const faint=(e)=>{if(getComputedStyle(e).visibility==='hidden')return true;let o=1;for(let x=e;x&&x!==document.documentElement;x=x.parentElement){o*=+getComputedStyle(x).opacity;if(o<.35)return true}return false};
  const shown=(e)=>{const r=e.getBoundingClientRect();return r.width>1.5&&r.height>1.5&&r.right>0&&r.left<innerWidth&&!faint(e)};
  const own=(e)=>[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join('').replace(/\s+/g,' ').trim();
  const dialogs=()=>[...document.querySelectorAll('[role=dialog]')];
  const pane=()=>[...document.querySelectorAll('[data-testid^=tab-pane-]')].find(e=>e.getAttribute('aria-hidden')!=='true');
  const root=(where)=>where==='front'?dialogs().at(-1)??pane()??document.body:where?document.querySelector(where):document.body;
  const texts=(from)=>from?[...from.querySelectorAll('*')].filter(e=>!/^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/.test(e.tagName)&&own(e)&&shown(e)):[];
  w.__seen=(where)=>texts(root(where)).map(own).join('\n');
  w.__labels=(where)=>[...(root(where)?.querySelectorAll('[aria-label]')??[])].filter(e=>!e.closest('[inert],[aria-hidden=true]')&&shown(e)).map(e=>e.getAttribute('aria-label'));
  w.__dialog=()=>{const d=dialogs().at(-1);if(!d)return null;const by=d.getAttribute('aria-labelledby');return{name:d.getAttribute('aria-label')||(by&&document.getElementById(by)?.textContent)||'',modal:d.getAttribute('aria-modal')==='true',inside:d.contains(document.activeElement),open:dialogs().length}};
  /** Whether a one-line text fits in its box. */
  w.__fits=(text)=>{const e=texts(document.body).find(e=>own(e)===text);if(!e)return null;const b=e.clientWidth?e:e.parentElement;return{needs:e.scrollWidth,has:b.clientWidth,ok:e.scrollWidth<=b.clientWidth+1}};
  /** cut: wider than its box and not shortened with dots. dots: shortened. spill: wider than its key. off: past the screen's edge. */
  w.__flow=()=>{const out={cut:[],dots:[],spill:[],off:[]};for(const e of texts(root('front'))){const t=own(e).slice(0,60),r=e.getBoundingClientRect(),b=e.clientWidth?e:e.parentElement,s=getComputedStyle(b);
    const wide=b.scrollWidth>b.clientWidth+1,clamp=s.webkitLineClamp&&s.webkitLineClamp!=='none'&&b.scrollHeight>b.clientHeight+2;if(b.clientWidth&&wide)(s.textOverflow==='ellipsis'?out.dots:out.cut).push(t);else if(clamp)out.dots.push(t);
    if(r.right>innerWidth+1||r.left<-1)out.off.push([t,Math.round(r.left),Math.round(r.right)]);const k=e.closest('button,[role=button],[role=radio],[role=tab],[role=switch]');if(k&&k!==e){const q=k.getBoundingClientRect();if(q.width&&(r.left<q.left-1||r.right>q.right+1))out.spill.push([t,Math.round(q.width),Math.round(r.width)])}}
    for(const k in out)out[k]=out[k].slice(0,12);return out};
  /** Everything that can be pressed and is smaller than 44 px; the browser has no hidden touch area around it. */
  w.__small=(where)=>[...root(where??'front').querySelectorAll(PRESS)].filter(e=>!e.closest('[inert],[aria-hidden=true]')&&shown(e)).map(e=>{const r=e.getBoundingClientRect();return[(e.getAttribute('aria-label')||e.textContent||e.tagName).trim().slice(0,40),Math.round(r.width),Math.round(r.height)]}).filter(([,a,b])=>Math.min(a,b)<44).slice(0,30);
  /** Every notice that was really painted, in order. */
  w.__toasts=[];const watch=()=>{for(const e of document.querySelectorAll('[role=alert]')){const r=e.getBoundingClientRect();if(r.width<60||r.height<12||+getComputedStyle(e).opacity<.2)continue;const s=(e.innerText||'').replace(/\s+/g,' ').trim();if(s&&w.__toasts.at(-1)!==s)w.__toasts.push(s)}requestAnimationFrame(watch)};requestAnimationFrame(watch)})();`;

/** A wake lock that counts, because the test address is not a secure one and has none of its own. */
const WAKE = `(()=>{const w=window,m=w.__wake={asked:0,held:0,deny:false,last:null};const lock=()=>{const s=new EventTarget();s.type='screen';s.released=false;s.release=()=>{if(!s.released){s.released=true;m.held--;s.dispatchEvent(new Event('release'))}return Promise.resolve()};return s};
  const fake={request(){m.asked++;if(m.deny)return Promise.reject(new DOMException('no','NotAllowedError'));m.held++;m.last=lock();return Promise.resolve(m.last)}};Object.defineProperty(Navigator.prototype,'wakeLock',{configurable:true,get:()=>fake});
  w.__hide=(on)=>{for(const k of ['visibilityState','hidden'])if(on)Object.defineProperty(document,k,{configurable:true,get:()=>k==='hidden'?true:'hidden'});else delete document[k];if(on)m.last?.release();document.dispatchEvent(new Event('visibilitychange'))}})();`;
const NO_WAKE = `delete Navigator.prototype.wakeLock;`;

/** The names of the sound files that start to play, in order. */
const CUES = String.raw`(()=>{const w=window,from=new WeakMap(),names=new WeakMap();w.__cues=[];const read=Response.prototype.arrayBuffer;Response.prototype.arrayBuffer=function(){const u=this.url;return read.call(this).then(b=>{from.set(b,u);return b})};if(!w.AudioContext)return;
  const decode=BaseAudioContext.prototype.decodeAudioData;BaseAudioContext.prototype.decodeAudioData=function(b,...a){const u=from.get(b);return decode.call(this,b,...a).then(x=>{names.set(x,u);return x})};
  const start=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){w.__cues.push((names.get(this.buffer)??'?').split('/').pop().split('.')[0]);return start.apply(this,a)}})();`;

/** An on-screen keyboard: the page keeps its height, only what is visible gets shorter. */
const KEYBOARD = `(()=>{const w=window,P=VisualViewport.prototype,real=Object.getOwnPropertyDescriptor(P,'height').get;let cover=0;Object.defineProperty(P,'height',{configurable:true,get(){return real.call(this)-cover}});w.__keyboard=(px)=>{cover=px;w.visualViewport.dispatchEvent(new Event('resize'))}})();`;
/** The text of a backup that the page offers for download. */
const DOWNLOADS = `(()=>{const make=URL.createObjectURL;URL.createObjectURL=(b)=>{b.text().then(t=>window.__backup=t);return make.call(URL,b)}})();`;
/** The browser's answer to "may this page notify", which a test page cannot give. */
const PERMISSION = `window.__permission='default';if('Notification' in window)Object.defineProperty(Notification,'permission',{configurable:true,get:()=>window.__permission});`;

export default ({ scene, KEYS, day, task, running, sleep }) => {
  const START = 'Sayacı başlat', PAUSE = 'Sayacı duraklat', RESUME = 'Sayaca devam et', SKIP = 'Sonraki aşamaya geç', RESET = 'Sayacı sıfırla', SURE = 'Sıfırlamayı onayla', CLOSE = 'Şimdilik kapat';
  /** The settings window scrolls inside itself: a row that is under its edge is on the page but cannot be pressed. It is brought to the middle first. */
  const uncover = (label, exact) => `(()=>{const L=${JSON.stringify(label)},hit=(s)=>${exact ? 's===L' : 's.startsWith(L)'};const e=[...document.querySelectorAll('[role=dialog] [aria-label]')].find(e=>hit(e.getAttribute('aria-label'))&&!e.closest('[inert],[aria-hidden=true]'));if(!e)return false;const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!r.width||t&&(e===t||e.contains(t)))return false;e.scrollIntoView({block:'center'});return true})()`;
  const play = (name, options, run) => scene(name, { ...options, before: LOOK + (options.before ?? '') }, (p) => {
    const tap = p.tap; p.tap = async (label, how = {}) => { if (await p.js(uncover(label, how.exact))) await sleep(160); return tap(label, how); };
    return run(p);
  });
  const see = (p, where = '') => p.js(`__seen(${JSON.stringify(where)})`);
  const timer = (p) => p.read(KEYS.timer, true);
  const find = (p, label, exact = false) => p.find(label, 0, exact).catch(() => null);
  const waitFor = (p, label, ms = 9000, exact = false) => p.until(() => find(p, label, exact), ms);
  /** Like `find`, but a missing thing ends the scene with its name. */
  const need = async (p, label, exact = false) => { const b = await waitFor(p, label, 4000, exact); if (!b) throw new Error('not found: ' + label); return b; };
  const settings = (extra = {}) => ({ themeMode: 'klasik', liquidGlass: false, crtEnabled: true, hapticsEnabled: true, soundEnabled: false, motionMode: 'smooth', language: 'tr', ...extra });
  const toasts = (p) => p.js('__toasts');
  /** English pages and first visits: the harness only knows how to wait for the Turkish tab bar. */
  const arrive = async (p, label) => { const b = await waitFor(p, label, 25000); if (!b) throw new Error('the page never showed: ' + label); await sleep(800); return b; };
  const english = (name, options, run) => play(name, { language: 'en', boot: false, ...options }, async (p) => { await arrive(p, 'Tasks tab'); await run(p); });
  /** Everything that was written down about focus, whatever day it is on. */
  const kept = async (p) => {
    const days = Object.values((await p.read(KEYS.history)) ?? {}), log = (await p.read(KEYS.log)) ?? [], a = (await p.read(KEYS.todos))?.find((x) => x.id === 'a');
    return { minutes: days.reduce((n, d) => n + d.minutes, 0), sessions: days.reduce((n, d) => n + d.sessions, 0), count: a?.pomodoroCount ?? 0, rows: log.map(({ minutes, partial, plannedMinutes, taskId, todoTitle }) => ({ minutes, partial, plannedMinutes, taskId, todoTitle })) };
  };
  const nothing = (k) => k.minutes === 0 && k.sessions === 0 && k.count === 0 && k.rows.length === 0;
  const onlyTwelve = (k) => k.minutes === 12 && k.sessions === 0 && k.count === 0 && k.rows.length === 1 && k.rows[0].minutes === 12 && k.rows[0].partial === true && k.rows[0].plannedMinutes === 25;

  // --- 1. Minutes are kept ----------------------------------------------------------------------------
  const ASKS = '+12 dk, mola?', RESETS = 'Sıfırlansın mı?';
  const twelve = (extra = {}) => ({ path: '/pomodoro', timer: running(770000, { focusedTodoId: 'a' }), ...extra });

  play('keep-skip', twelve(), async (p) => {
    const before = await timer(p); await p.tap(SKIP, { wait: 450 });
    const asked = await see(p, 'front'), mid = await timer(p), book = await kept(p); await p.shot('asks');
    p.check('the first tap only asks, in the dial', asked.includes(ASKS), asked.slice(0, 300));
    p.check('nothing is lost or written before the second tap', mid.endTimestamp === before.endTimestamp && mid.phase === 'odak' && nothing(book), { mid, book });
    await p.tap('12 dakikayı kaydet ve molaya geç', { wait: 1500 }); const after = await timer(p), k = await kept(p), daily = await p.read(KEYS.daily); await p.shot('break');
    p.check('the second tap writes 12 minutes, no full session', onlyTwelve(k) && k.rows[0].taskId === 'a' && k.rows[0].todoTitle === 'Görev a', k);
    p.check('today has 12 minutes and no session', daily?.totalFocusMinutes === 12 && daily?.completedSessions === 0 && Boolean(await find(p, '12 dk', true)), daily);
    p.check('the break waits at 05:00 and the cycle did not move', after.phase === 'kisa_mola' && after.endTimestamp === null && after.cycleCount === 0 && (await p.clock()) === '05:00', { after, clock: await p.clock() });
    p.check('it says that the minutes were saved', (await toasts(p)).some((t) => t.startsWith('12 dk kaydedildi')), await toasts(p));
  });
  play('keep-question-goes', twelve(), async (p) => {
    await p.tap(SKIP, { wait: 5400 }); p.check('without an answer the question goes away', !(await see(p, 'front')).includes('mola?'), (await see(p, 'front')).slice(0, 200));
    await p.tap(SKIP, { wait: 400 }); const again = await see(p, 'front'); p.check('a later tap asks again and still writes nothing', again.includes(ASKS) && nothing(await kept(p)), await kept(p));
    await p.tap(PAUSE, { wait: 500 }); const paused = await see(p, 'front'); p.check('pausing takes the question back', paused.includes('Duraklatıldı') && !paused.includes('mola?'), paused.slice(0, 200));
    await p.tap(SKIP, { wait: 450 }); p.check('a paused focus asks too', (await see(p, 'front')).includes(ASKS)); await p.tap('12 dakikayı kaydet', { wait: 1300 }); p.check('and keeps its 12 minutes', onlyTwelve(await kept(p)) && (await timer(p)).phase === 'kisa_mola', await kept(p));
  });
  const ways = {
    reset: { one: [RESET], two: [SURE], phase: 'odak', clock: '25:00' },
    phase: { one: ['Kısa', { exact: true }], phase: 'kisa_mola', clock: '05:00' },
    preset: { one: ['50 dakika'], phase: 'odak', clock: '50:00' },
    custom: { open: true, one: ['Özel süreyi uygula'], phase: 'odak', clock: '40:00' },
  };
  for (const [name, way] of Object.entries(ways)) play('keep-by-' + name, twelve(), async (p) => {
    if (way.open) { await p.tap('Özel süre gir', { wait: 500 }); await p.fill('Özel süre dakika', '40'); }
    const press = ([label, extra], wait) => p.tap(label, { ...extra, wait }); const before = await timer(p);
    await press(way.one, 450); const asked = await see(p, 'front'), mid = await timer(p); 
    p.check('the first tap asks and the time runs on', asked.includes(RESETS) && mid.endTimestamp === before.endTimestamp && mid.phase === 'odak', { asked: asked.slice(0, 200), mid });
    await press(way.two ?? way.one, 200); const offer = await waitFor(p, 'Kaydet', 4000, true); await sleep(350); const after = await timer(p), none = await kept(p); if (name === 'reset') await p.shot('offer');
    p.check('the second tap does what was asked for', after.phase === way.phase && after.endTimestamp === null && (await p.clock()) === way.clock, { after, clock: await p.clock() });
    p.check('the 12 minutes are offered, not written', Boolean(offer) && nothing(none) && (await toasts(p)).some((t) => /^12 dk çalıştın/.test(t)), { none, toasts: await toasts(p) });
    const rest = offer && await need(p, 'Kaydet', true); /* It rose while it was found. */ if (rest) { await p.tapAt(rest.x, rest.y, 20); await sleep(70); await p.tapAt(rest.x, rest.y, 20); } await sleep(1300); const k = await kept(p);
    p.check('a hurried double tap on Kaydet writes them once', onlyTwelve(k), k); p.check('and it says so', (await toasts(p)).some((t) => t.startsWith('12 dk kaydedildi')), await toasts(p));
  });
  play('keep-other-key', twelve(), async (p) => {
    const before = await timer(p); await p.tap('50 dakika', { wait: 350 }); await p.tap('15 dakika', { wait: 350 }); const asked = await see(p, 'front'), t = await timer(p);
    p.check('a second key asks its own question instead of answering the first', asked.includes(RESETS) && t.endTimestamp === before.endTimestamp && t.presetId === 'klasik', { t, asked: asked.slice(0, 160) });
    await p.tap('Uzun', { exact: true, wait: 350 }); await p.tap(SKIP, { wait: 400 }); p.check('four different keys lose nothing', (await timer(p)).endTimestamp === before.endTimestamp && nothing(await kept(p)) && (await see(p, 'front')).includes(ASKS), await timer(p));
    await sleep(5300); p.check('the focus is still running', Boolean(await find(p, PAUSE)) && !(await see(p, 'front')).includes('mı?'));
  });
  play('keep-ignored-offer', twelve(), async (p) => {
    await p.tap(RESET, { wait: 300 }); await p.tap(SURE, { wait: 200 }); const offer = await waitFor(p, 'Kaydet', 4000, true); p.check('the offer comes', Boolean(offer)); await sleep(6500); p.check('it is still there after seven seconds', Boolean(await find(p, 'Kaydet', true)));
    await sleep(2600); p.check('then it leaves and nothing was written behind the back', !(await find(p, 'Kaydet', true)) && nothing(await kept(p)), await kept(p));
  });
  const offered = async (p) => { await p.tap(RESET, { wait: 300 }); await p.tap(SURE, { wait: 200 }); const b = await waitFor(p, 'Kaydet', 4000, true); p.check('the offer comes', Boolean(b)); return b; };
  play('keep-offer-then-start', twelve(), async (p) => { await offered(p); await p.tap(START, { wait: 900 }); const t = await timer(p); await p.tap('Kaydet', { exact: true, wait: 1200 }); p.check('the minutes can still be saved after the next focus began', onlyTwelve(await kept(p)), await kept(p)); p.check('and that focus runs on untouched', t.endTimestamp > 0 && (await timer(p)).endTimestamp === t.endTimestamp, await timer(p)); });
  play('keep-offer-then-done', twelve(), async (p) => { await offered(p); await p.tap('Odak görevini tamamla', { wait: 1200 }); p.check('ticking the task off does not take the offered minutes away', Boolean(await find(p, 'Kaydet', true)) || (await kept(p)).minutes === 12, { toasts: await toasts(p), k: await kept(p) }); });
  play('keep-offer-then-delete', twelve(), async (p) => {
    await offered(p); await p.tap('Liste sekmesi', { wait: 600 }); await p.tap('Görevi sil', { wait: 700 }).catch(() => p.tap('Sil', { wait: 700 })); p.check('deleting a task offers its undo', (await toasts(p)).some((t) => t.includes('silindi')), await toasts(p));
    const back = await p.until(() => find(p, 'Kaydet', true), 11000); p.check('and the minutes are offered again after it', Boolean(back), await toasts(p)); if (back) { await sleep(400); await p.tap('Kaydet', { exact: true, wait: 1200 }); } p.check('and can be saved', onlyTwelve(await kept(p)), await kept(p));
  });
  const short = (extra = {}) => ({ path: '/pomodoro', timer: running(1480000, { focusedTodoId: 'a' }), ...extra });
  play('keep-short-skip', short(), async (p) => { await p.tap(SKIP, { wait: 1300 }); const t = await timer(p); p.check('under a minute one tap goes to the break', t.phase === 'kisa_mola' && t.endTimestamp === null, t); p.check('nothing is asked, offered or written', !(await see(p)).includes('mola?') && !(await toasts(p)).length && nothing(await kept(p)), { toasts: await toasts(p), k: await kept(p) }); });
  play('keep-short-preset', short(), async (p) => { await p.tap('50 dakika', { wait: 1300 }); p.check('under a minute one tap changes the length', (await timer(p)).presetId === 'derin' && (await p.clock()) === '50:00', await timer(p)); p.check('nothing is asked, offered or written', !(await see(p)).includes(RESETS) && !(await toasts(p)).length && nothing(await kept(p)), await toasts(p)); });
  play('keep-short-reset', short(), async (p) => { await p.tap(RESET, { wait: 400 }); p.note('a reset still asks', (await see(p, 'front')).includes(RESETS)); await p.tap(SURE, { wait: 1400 }); p.check('back at 25:00', (await p.clock()) === '25:00', await p.clock()); p.check('no offer for less than a minute', !(await toasts(p)).length && nothing(await kept(p)), await toasts(p)); });
  play('keep-skip-break', { path: '/pomodoro', timer: running(200000, { phase: 'kisa_mola', cycleCount: 1 }) }, async (p) => { await p.tap(SKIP, { wait: 1000 }); const t = await timer(p); p.check('a break is skipped with one tap', t.phase === 'odak' && t.cycleCount === 1 && (await p.clock()) === '25:00', t); p.check('and writes nothing', nothing(await kept(p)) && !(await toasts(p)).length, await toasts(p)); });
  for (const [taps, gap] of [[2, 60], [2, 240], [3, 60], [3, 150]]) play(`keep-fast-${taps}x${gap}`, twelve(), async (p) => {
    const b = await need(p, SKIP), at = []; for (let i = 0; i < taps; i++) { await p.tapAt(b.x, b.y, 15); at.push(Date.now()); await sleep(gap); } await sleep(1600);
    const t = await timer(p), k = await kept(p), late = taps === 3 && at[2] - at[1] > 400; p.note('ms between the taps', at.slice(1).map((x, i) => x - at[i]));
    p.check('the minutes are written once', onlyTwelve(k), k); if (!late) p.check('the hand that hurried does not skip the break as well', t.phase === 'kisa_mola' && t.endTimestamp === null, t); p.check('the screen agrees', (await p.clock()) === (t.phase === 'odak' ? '25:00' : '05:00'), await p.clock());
  });
  play('keep-reload-offer', twelve(), async (p) => {
    await p.tap(RESET, { wait: 300 }); await p.tap(SURE, { wait: 200 }); await waitFor(p, 'Kaydet', 4000, true); await p.reload(); p.check('a page closed on an open offer writes nothing', nothing(await kept(p)) && (await p.clock()) === '25:00', { k: await kept(p), clock: await p.clock() });
    await p.tap(START, { wait: 600 }); p.check('and the next focus starts', (await timer(p)).endTimestamp > 0, await timer(p));
  });
  for (const wait of [0, 40, 250]) play('keep-reload-saving-' + wait, twelve(), async (p) => {
    await p.tap(RESET, { wait: 300 }); await p.tap(SURE, { wait: 200 }); const b = await need(p, 'Kaydet', true); await p.tapAt(b.x, b.y, 20); await sleep(wait); await p.reload(); await sleep(2600); const k = await kept(p);
    p.check('minutes saved right before the page closed are there once', onlyTwelve(k), k); p.check('nothing waits any more', !(await timer(p)).pendingCompletions, await timer(p));
  });
  play('keep-reload-skip', twelve(), async (p) => {
    await p.tap(SKIP, { wait: 300 }); await p.tap('12 dakikayı kaydet', { wait: 0 }); await p.reload(); await sleep(2600); const k = await kept(p), t = await timer(p);
    p.check('the minutes survive once', onlyTwelve(k), k); p.check('and so does the break', t.phase === 'kisa_mola' && t.endTimestamp === null && (await p.clock()) === '05:00', { t, clock: await p.clock() });
  });
  play('keep-storage-full', twelve({ limit: 60000 }), async (p) => {
    await p.js(`__faults({set:'ps1_gorev'})`); await p.tap(SKIP, { wait: 300 }); await p.tap('12 dakikayı kaydet', { wait: 1400 }); const t = await timer(p);
    p.check('the break comes and today shows 12 minutes although nothing can be written', t.phase === 'kisa_mola' && Boolean(await find(p, '12 dk', true)), t); p.check('the minutes wait with the timer', t.pendingCompletions?.length === 1 && t.pendingCompletions[0].partial === true, t);
    await p.reload(); await sleep(800); await p.js('__faults(null)'); await p.until(async () => (await kept(p)).rows.length > 0, 9000); await sleep(2400); const k = await kept(p); p.check('once space returns they are written once', onlyTwelve(k) && !(await timer(p)).pendingCompletions, { k, t: await timer(p) });
  });
  for (const [w, h, lang] of [[320, 568, 'tr'], [320, 568, 'en'], [280, 653, 'tr']]) (lang === 'en' ? english : play)(`keep-fits-${w}-${lang}`, twelve({ width: w, height: h }), async (p) => {
    const [skip, line] = lang === 'en' ? ['Skip to next phase', '+12 min, break?'] : [SKIP, ASKS]; await p.tap(skip, { wait: 450 }); const fits = await p.js(`__fits(${JSON.stringify(line)})`); p.check('the question is whole on the smallest dial', fits?.ok, fits); await p.shot();
    await p.tap(lang === 'en' ? 'Save 12 minutes and go to the break' : '12 dakikayı kaydet', { wait: 1300 }); p.check('the notice is there and the minutes are kept', (await toasts(p)).some((t) => t.startsWith(lang === 'en' ? '12 min saved' : '12 dk kaydedildi')) && onlyTwelve(await kept(p)), await toasts(p));
  });
  play('keep-in-profile', twelve(), async (p) => {
    await p.tap(SKIP, { wait: 300 }); await p.tap('12 dakikayı kaydet', { wait: 900 }); await p.tap('Profil sekmesi', { wait: 900 }); await p.tap('Haftanın dağılımı', { wait: 900 }); const t = await see(p, 'front');
    p.check('the list of sessions says 12 of 25', t.includes('12/25 dk'), t.slice(-300)); p.check('the week has the minutes, today shows them instead of an empty count', (await p.js(`document.querySelector('[data-testid=weekly-focus-duration]')?.getAttribute('aria-label')`)) === '12 dk' && Boolean(await find(p, 'Bugünkü odak süresi: 12 dakika'))); p.check('the day counts as a day of focus', t.includes('Odaklı gün 1/7'), t.slice(0, 200));
  });

  // --- 2. Extra time ----------------------------------------------------------------------------------
  /** The focus ends while nobody looks; the person is back `minutes` after its end. */
  const atEnd = (extra = {}, seed = {}) => ({ path: '/pomodoro', timer: running(60000, { focusedTodoId: 'a', ...seed }), ...extra });
  const late = (minutes) => `__shift(${(63 + minutes * 60) * 1000})`;
  const finished = async (p, label = CLOSE) => { if (!await waitFor(p, label, 12000)) throw new Error('the finish window never came'); await sleep(1300); };
  const chip = (n) => `Süre dolduktan sonraki ${n} dakikayı ekle`;
  const looks = (p) => p.js(`document.dispatchEvent(new Event('visibilitychange'))`).then(() => sleep(500));

  play('extra-add', atEnd({ theme: 'amber' }), async (p) => {
    await p.js(late(7)); await finished(p); const t = await see(p, 'front'), first = await kept(p); await p.shot('offered');
    p.check('back after seven minutes the window offers them', t.includes('+7 dk ekle') && t.includes('Devam ettin mi?') && Boolean(await find(p, chip(7))), t); p.check('nothing is added by itself', first.minutes === 25 && first.sessions === 1 && first.rows.length === 1, first);
    await p.tap(chip(7), { wait: 500 }); p.check('a tap says so, shows the sum and still waits for the window to close', (await see(p, 'front')).includes('+7 dk eklendi') && (await see(p, 'front')).includes('32 dk') && (await kept(p)).minutes === 25, await kept(p)); await p.shot('added');
    const b = await need(p, CLOSE); await p.tapAt(b.x, b.y, 20); await sleep(80); await p.tapAt(b.x, b.y, 20); await sleep(2000); const k = await kept(p);
    p.check('closing twice writes the seven minutes once', k.minutes === 32 && k.sessions === 1 && k.count === 1 && k.rows.length === 2 && k.rows.filter((r) => r.partial && r.minutes === 7 && r.taskId === 'a').length === 1, k); p.check('today reads 32', Boolean(await find(p, '32 dk', true)) && !(await p.js('__dialog()')), await p.js('__dialog()'));
  });
  play('extra-off-again', atEnd(), async (p) => { await p.js(late(7)); await finished(p); await p.tap(chip(7), { wait: 400 }); await p.tap('7 dakika eklendi', { wait: 400 }); p.check('a second tap takes them back', (await see(p, 'front')).includes('+7 dk ekle') && Boolean(await find(p, chip(7)))); await p.tap(CLOSE, { wait: 1800 }); const k = await kept(p); p.check('and only the focus is written', k.minutes === 25 && k.rows.length === 1, k); });
  play('extra-then-break', atEnd(), async (p) => { await p.js(late(7)); await finished(p); await p.tap(chip(7), { wait: 300 }); await p.tap('Molayı başlat', { wait: 2000 }); const k = await kept(p), t = await timer(p); p.check('starting the break keeps them too', k.minutes === 32 && k.rows.length === 2, k); p.check('and the break runs', t.phase === 'kisa_mola' && t.endTimestamp > 0, t); });
  play('extra-reopened', atEnd(), async (p) => {
    await p.js(`${late(7)};setTimeout(()=>location.reload(),0)`).catch(() => {}); await sleep(600); await p.ready(); await finished(p); p.check('an app that was closed offers them as well', Boolean(await find(p, chip(7))), (await see(p, 'front')).slice(0, 300)); await p.tap(chip(7), { wait: 300 }); await p.key('Escape', 'Escape', 27); await sleep(1900);
    const k = await kept(p); p.check('closing with Escape writes them once', k.minutes === 32 && k.sessions === 1 && k.rows.length === 2, k); await p.reload(); await sleep(1500); const again = await kept(p); p.check('the next opening changes nothing', again.minutes === 32 && again.rows.length === 2 && !(await p.js('__dialog()')), again);
  });
  const hide = (p, on) => p.js(`(()=>{for(const k of ['visibilityState','hidden'])if(${on})Object.defineProperty(document,k,{configurable:true,get:()=>k==='hidden'?true:'hidden'});else delete document[k];document.dispatchEvent(new Event('visibilitychange'))})()`).then(() => sleep(500));
  play('extra-app-killed', atEnd(), async (p) => {
    await p.js(late(7)); await finished(p); await p.tap(chip(7), { wait: 400 }); await p.tap('Nerede kaldın?', { wait: 200 }); await p.cdp('Input.insertText', { text: 'Sayfa 9' }); await sleep(200); await hide(p, true);
    const k = await kept(p), note = (await p.read(KEYS.todos)).find((x) => x.id === 'a').resumeNote; p.check('leaving the app keeps the minutes and the note', k.minutes === 32 && k.sessions === 1 && note === 'Sayfa 9', { k, note });
    await hide(p, false); p.check('the window is still there and the minutes stay added', (await see(p, 'front')).includes('+7 dk eklendi')); await p.tap('7 dakika eklendi', { wait: 400 }).catch(() => {}); await p.tap(CLOSE, { wait: 1900 }); const end = await kept(p); p.check('closing it adds nothing twice', end.minutes === 32 && end.rows.length === 2, end);
    await p.reload(); const again = await kept(p); p.check('and a new opening has them once', again.minutes === 32 && again.rows.length === 2, again);
  });
  play('extra-skip-at-the-end', { path: '/pomodoro', timer: running(6000, { focusedTodoId: 'a' }) }, async (p) => {
    const b = await need(p, SKIP); for (let i = 0; i < 60 && (await timer(p)).phase === 'odak'; i++) { await p.tapAt(b.x, b.y, 10); await sleep(120); } await p.tapAt(b.x, b.y, 10); await sleep(2200);
    const k = await kept(p), t = await timer(p); p.check('a skip that meets the end counts one full focus', k.minutes === 25 && k.sessions === 1 && k.rows.length === 1 || k.minutes === 24 && k.sessions === 0, k); p.check('the break is not skipped as well', t.phase === 'kisa_mola', t); p.note('the window', await p.js('__dialog()'));
  });
  for (const [minutes, chipped, says] of [[0, 0, 'Odak süresi'], [60, 60, 'Devam ettin mi?'], [61, 0, 'Süre dolalı 61 dakika oldu'], [190, 0, 'Süre dolalı 3 saat oldu']]) play('extra-late-' + minutes, atEnd(), async (p) => {
    await p.js(late(minutes)); await finished(p); const t = await see(p, 'front'), offers = t.match(/\+\d+ dk ekle/g) ?? []; p.check(chipped ? 'sixty minutes is the most it offers' : 'no minutes are offered', chipped ? offers.join() === `+${chipped} dk ekle` : !offers.length, t); p.check('the line above says why', t.includes(says), t); await p.tap(CLOSE, { wait: 1700 }); const k = await kept(p); p.check('only the focus itself is written', k.minutes === 25 && k.rows.length === 1, k); if (minutes === 190) await p.shot();
  });
  play('extra-follows-clock', atEnd(), async (p) => {
    await p.js(late(7)); await finished(p); await p.js('__shift(120000)'); await looks(p); p.check('while the window waits the offer grows', Boolean(await find(p, chip(9))), (await see(p, 'front')).slice(0, 300)); await p.tap(chip(9), { wait: 400 }); await p.js('__shift(180000)'); await looks(p);
    p.check('once taken the number stays', (await see(p, 'front')).includes('+9 dk eklendi'), (await see(p, 'front')).slice(0, 300)); await p.tap(CLOSE, { wait: 1800 }); const k = await kept(p); p.check('and that number is written', k.minutes === 34 && k.rows.length === 2, k);
  });

  // --- 3. Where did you stop --------------------------------------------------------------------------
  const NOTE = 'Nerede kaldın?', LEFT = 'Kaldığın yer: ', PLACE = 'Sayfa 42, ikinci soru';
  const noteOf = async (p, id = 'a') => (await p.read(KEYS.todos)).find((x) => x.id === id)?.resumeNote;
  const linkTo = async (p, title) => { await p.tap(await find(p, 'Odak görevi:') ? 'Odak görevi:' : 'Görev bağla', { wait: 700 }); await p.tap(title ? 'Görev seç: ' + title : 'Görevi ayır', { wait: 900 }); };
  play('note-kept', atEnd({ limit: 70000, theme: 'ultra-liquid' }), async (p) => {
    await p.js(late(0)); await finished(p); await p.fill(NOTE, PLACE); await p.shot('typed'); p.check('while the window is open nothing is written', (await noteOf(p)) === undefined, await noteOf(p)); await p.tap(CLOSE, { wait: 1900 });
    p.check('the note is on the task', (await noteOf(p)) === PLACE, await noteOf(p)); p.check('and on the focus screen', (await see(p, 'front')).includes(LEFT + PLACE)); await p.shot('focus');
    await linkTo(p, 'Görev b'); const other = await see(p, 'front'); await linkTo(p, null); const none = await see(p, 'front'); await linkTo(p, 'Görev a'); const back = await see(p, 'front');
    p.check('another task and no task show no note', other.includes('Görev b') && !other.includes(LEFT) && !none.includes(LEFT), { other: other.slice(0, 200), none: none.slice(0, 200) }); p.check('linking the task again brings it back', back.includes(LEFT + PLACE), back.slice(0, 200)); await p.reload(); p.check('it is there after reopening', (await see(p, 'front')).includes(LEFT + PLACE));
  });
  play('note-long', atEnd({ width: 360, height: 640 }), async (p) => {
    await p.js(late(0)); await finished(p); await p.fill(NOTE, '   Üçüncü   bölümün sonundaki örnek soruların yarısı kaldı; sayfa 118, grafiği yeniden çiz ve 👩‍🚀 formülü kontrol et, sonra özet çıkar'); await p.tap(CLOSE, { wait: 1900 }); const n = await noteOf(p);
    p.check('at most eighty letters, spaces tidied', n?.length > 30 && n.length <= 80 && !/ {2}/.test(n) && n === n.trim(), { n, length: n?.length }); const flow = await p.js('__flow()'); p.check('the long line ends in dots inside its card', !flow.off.length && !flow.cut.some((t) => t.startsWith(LEFT)), flow); await p.shot();
  });
  const noted = { [KEYS.todos]: [task('a', { resumeNote: 'Eski yer' }), task('b'), task('c')] };
  play('note-cleared', atEnd({ local: noted }), async (p) => {
    p.check('the old note greets the person', (await see(p, 'front')).includes(LEFT + 'Eski yer')); await p.js(late(0)); await finished(p); const value = () => p.js(`document.querySelector('[data-testid=resume-note]')?.value`); p.check('the window begins with it', (await value()) === 'Eski yer', await value());
    await p.tap(NOTE, { wait: 200 }); await p.js(`document.activeElement.select()`); await p.key('Backspace', 'Backspace', 8); await sleep(200); p.check('it can be emptied', (await value()) === '', await value()); await p.tap(CLOSE, { wait: 1900 }); p.check('an empty note leaves no line and no field', (await noteOf(p)) === undefined && !(await see(p, 'front')).includes(LEFT), await noteOf(p));
  });
  play('note-untouched', atEnd({ local: noted }), async (p) => { await p.js(late(0)); await finished(p); await p.tap('Molayı başlat', { wait: 1900 }); p.check('a note that was not touched stays on the task', (await noteOf(p)) === 'Eski yer', await noteOf(p)); p.check('and on the screen during the break', (await see(p, 'front')).includes(LEFT + 'Eski yer') && (await timer(p)).endTimestamp > 0, (await see(p, 'front')).slice(0, 200)); });
  play('note-task-done', atEnd(), async (p) => {
    await p.js(late(0)); await finished(p); await p.fill(NOTE, 'Son satır'); await p.tap('Görevi tamamla', { wait: 1300 }); p.check('a finished task needs no note: the field folds away', !(await find(p, NOTE)) && (await p.read(KEYS.todos)).find((x) => x.id === 'a').completed, (await see(p, 'front')).slice(0, 300)); await p.tap(CLOSE, { wait: 1900 });
    p.check('the focus screen shows no note for it', !(await see(p, 'front')).includes(LEFT)); p.note('stored note of the finished task', await noteOf(p)); await p.tap('Görevi yeniden aç', { wait: 900 }); p.note('after reopening the task', (await see(p, 'front')).match(/Kaldığın yer.*/)?.[0] ?? 'no note');
  });
  for (const [w, h] of [[390, 844], [360, 640]]) play(`note-keyboard-${w}`, atEnd({ width: w, height: h, before: KEYBOARD }), async (p) => {
    const room = h - 300, dial = () => p.js(`Math.round(Math.max(0,...[...document.querySelectorAll('[data-testid=pomodoro-motion-panel] svg')].map(s=>s.getBoundingClientRect().width)))`), full = await dial(); const rect = () => p.js(`(()=>{const r=document.querySelector('[data-testid=resume-note]').getBoundingClientRect();return[Math.round(r.top),Math.round(r.bottom)]})()`); await p.js(late(7)); await finished(p); await p.tap(NOTE, { wait: 100 }); await p.js('__keyboard(300)'); await sleep(900); const up = await rect();
    p.check('the field stays above the keyboard', up[0] > 0 && up[1] <= room, { up, room }); await p.cdp('Input.insertText', { text: PLACE }); await p.shot(); await p.js('document.activeElement.blur();__keyboard(0)'); await sleep(700); const down = await rect(); p.note('field with and without the keyboard', { up, down });
    await p.tap(CLOSE, { wait: 1900 }); const size = await dial(); p.check('the note is kept', (await noteOf(p)) === PLACE, await noteOf(p)); p.check('the dial behind it did not shrink', full > 100 && Math.abs(size - full) <= 2, { full, size });
  });

  // --- 4. Streak --------------------------------------------------------------------------------------
  const days = (back) => Object.fromEntries(back.map((n) => [day(-n), { minutes: 25, sessions: 1 }]));
  const SHAME = /\b0 gün|\b0 günlük|bozuldu|kırıldı|kaybet|kaçır|sıfırlandı|başarısız/i;
  const streaks = {
    'one-rest': [[0, 1, 3, 4], '4 gün seri', 1], 'two-rests': [[0, 2, 4, 5], '4 gün seri', 2], 'three-rests': [[0, 2, 4, 6], '3 gün seri', 3],
    'not-yet-today': [[1, 2, 3], '3 gün seri', 0], 'first-day': [[0], 'Odaklı gün 1/7', 0], 'long-pause': [[4, 5, 6], 'Odaklı gün 3/7', 3],
    'ten-weeks': [Array.from({ length: 70 }, (_, n) => n).filter((n) => n % 7 < 5), '50 gün seri', 2],
  };
  for (const [name, [back, badge, marks]] of Object.entries(streaks)) play('streak-' + name, { path: '/profile', theme: name === 'two-rests' ? 'peach' : 'klasik', local: { [KEYS.history]: days(back) } }, async (p) => {
    await sleep(700); const t = await see(p, 'front'), rests = await p.js(`document.querySelectorAll('[data-testid=weekly-rest-day]').length`), on = badge.endsWith('seri');
    p.check('the badge says ' + badge, t.split('\n').includes(badge), t.slice(0, 300)); p.check(`${marks} rest marks in the week`, rests === marks, rests); p.check('the promise about two rest days stands only beside a streak', t.includes('Haftada iki gün dinlensen de seri bozulmaz.') === on);
    p.check('the chart explains the mark when there is one', t.split('\n').includes('dinlenme') === marks > 0); p.check('nothing blames', !SHAME.test(t), t.match(SHAME)?.[0]); if (['two-rests', 'long-pause'].includes(name)) await p.shot();
  });
  play('streak-empty', { path: '/profile' }, async (p) => { const t = await see(p, 'front'); p.check('an empty week has no badge and no zero streak', !/seri\b|Son 7 günde \d/.test(t) && !SHAME.test(t), t.slice(0, 400)); p.check('it says what will come', t.includes('Son 7 günde odak kaydı yok')); p.note('zeros on the page', t.match(/^0.*$/gm)); await p.shot(); });
  english('streak-en', { path: '/profile', width: 360, height: 640, local: { [KEYS.history]: days([0, 2, 4, 5]) } }, async (p) => { const t = await see(p, 'front'); p.check('the badge and the caption are English', t.includes('4-day streak') && t.includes('You can rest two days a week and keep your streak.') && t.split('\n').includes('rest'), t.slice(0, 300)); const flow = await p.js('__flow()'); p.check('nothing runs off', !flow.off.length, flow); });

  // --- 5. A break is a break ----------------------------------------------------------------------------
  const KEY = '2048 mola oyun', board = (p) => p.js(`document.querySelector('[data-testid="2048-board"]')?.getAttribute('aria-label')??null`), gameUp = (p) => p.js(`Boolean(document.querySelector('[role=dialog][aria-label^="2048"]'))`);
  const moves = async (p, n = 6) => { for (let i = 0; i < n; i++) { const [k, v] = [['ArrowLeft', 37], ['ArrowDown', 40], ['ArrowRight', 39], ['ArrowUp', 38]][i % 4]; await p.key(k, k, v); await sleep(330); } };
  play('game-locked', { path: '/pomodoro', timer: running(600000, { focusedTodoId: 'a' }) }, async (p) => {
    const before = await timer(p), k = await p.find(KEY); p.check('the key says that it is closed', k?.disabled && Boolean(await find(p, '2048 mola oyunu, molada açılır')), k); await p.tap(KEY, { wait: 450 }); const t = await see(p, 'front'); await p.shot();
    p.check('the dial answers "Molada açılır" and no game opens', t.includes('Molada açılır') && !(await gameUp(p)), t.slice(0, 200)); await sleep(2100); p.check('then the dial goes back to its own word', (await see(p, 'front')).includes('Odakta') && !(await see(p, 'front')).includes('Molada açılır')); p.check('the focus runs on', (await timer(p)).endTimestamp === before.endTimestamp);
    await p.tap('Kronometre', { wait: 900 }); await p.tap(KEY, { wait: 700 }); p.check('beside the stopwatch a notice says it', (await toasts(p)).some((x) => x === '2048 molada açılır') && !(await gameUp(p)), await toasts(p));
  });
  play('game-on-break', { path: '/pomodoro', theme: 'bios', timer: running(200000, { phase: 'kisa_mola', cycleCount: 1 }) }, async (p) => {
    await p.tap('2048 mola oyununu aç', { wait: 900 }); const left = () => p.js(`document.querySelector('[data-testid="2048-break-left"]')?.textContent`), a = await left(); await sleep(2100); const b = await left(); p.check('the window opens with the time left', /^MOLA · 0[23]:\d\d$/.test(a), a); p.check('and the time runs', a !== b && /^MOLA · /.test(b), [a, b]);
    const fresh = await board(p); await moves(p); const played = await board(p); p.check('the arrow keys play', played !== fresh, { fresh, played }); await p.shot(); await p.tap('2048’i kapat', { wait: 700 }); await p.tap('2048 mola oyununu aç', { wait: 800 }); p.check('closed and opened again it is the same game', (await board(p)) === played, await board(p));
  });
  play('game-break-ends', { path: '/pomodoro', limit: 60000, timer: running(16000, { phase: 'kisa_mola', cycleCount: 1 }) }, async (p) => {
    await p.tap('2048 mola oyununu aç', { wait: 700 }); await moves(p, 5); await sleep(500); const played = await board(p); await p.until(async () => (await timer(p))?.phase === 'odak', 20000); await sleep(1300); const heard = (await toasts(p)).filter((t) => t.includes('Mola bitti')); await p.shot();
    p.check('the game closes with the break', !(await gameUp(p)), await p.js('__dialog()')); p.check('one notice, never two', heard.length === 1 && heard[0] === 'Mola bitti. Oyunun yerinde duruyor.', await toasts(p)); p.check('the focus waits for the person', (await timer(p)).endTimestamp === null && (await p.clock()) === '25:00', await timer(p));
    await p.tap('2048 mola oyununu aç', { wait: 900 }); p.check('the board is where it was left', played !== null && (await board(p)) === played, { played, now: await board(p) }); p.check('without a break there is no clock in the window', (await see(p, 'front')).includes('MOLA OYUNU'), (await see(p, 'front')).slice(0, 120));
  });
  play('game-paused-focus', { path: '/pomodoro', timer: running(600000) }, async (p) => { await p.tap(PAUSE, { wait: 1200 }); p.check('a paused focus unlocks the key', !(await need(p, KEY)).disabled); await p.tap('2048 mola oyununu aç', { wait: 800 }); p.check('and the game opens', await gameUp(p)); await p.tap('2048’i kapat', { wait: 700 }); await p.tap(RESUME, { wait: 1200 }); p.check('going on locks it again', (await need(p, KEY)).disabled); });
  const TIPS = ['Telefonu bırak', 'Ayağa kalk', 'Uzağa bak', 'Su iç', 'Biraz yürü'];
  play('tip-comes', { path: '/pomodoro', local: { [KEYS.daily]: { dateKey: day(0), completedSessions: 1, totalFocusMinutes: 25 } }, session: { [KEYS.timer]: { phase: 'kisa_mola', presetId: 'klasik', customDurations: {}, cycleCount: 1, focusedTodoId: null, endTimestamp: null, pausedSeconds: 300 } } }, async (p) => {
    await p.tap(START, { wait: 1200 }); const at1 = await see(p, 'front'); await sleep(4200); const at5 = await see(p, 'front'); await p.shot(); p.check('the break first says its name', at1.includes('Molada') && !TIPS.some((x) => at1.includes(x)), at1.slice(0, 200)); p.check('after four seconds one calm suggestion', TIPS.filter((x) => at5.includes(x)).join() === 'Telefonu bırak', at5.slice(0, 200));
    await p.reload(); await sleep(400); const back = await see(p, 'front'); p.check('the same one after reopening', TIPS.filter((x) => back.includes(x)).join() === 'Telefonu bırak', back.slice(0, 200)); const fits = await p.js(`__fits('Telefonu bırak')`); p.check('it fits in the dial', fits?.ok, fits);
  });
  for (const [n, phase, says] of [[2, 'kisa_mola', 'Ayağa kalk'], [3, 'kisa_mola', 'Uzağa bak'], [4, 'uzun_mola', 'Biraz yürü'], [5, 'kisa_mola', 'Ayağa kalk']]) play(`tip-after-${n}`, { path: '/pomodoro', width: 320, height: 568, local: { [KEYS.daily]: { dateKey: day(0), completedSessions: n, totalFocusMinutes: 25 * n } }, timer: running(240000, { phase, cycleCount: Math.min(4, n) }) }, async (p) => {
    const t = await see(p, 'front'); p.check(`after ${n} rounds it says ${says}`, TIPS.filter((x) => t.includes(x)).join() === says, t.slice(0, 200)); p.check('whole, on a small phone', (await p.js(`__fits(${JSON.stringify(says)})`))?.ok);
  });

  // --- 6. Opening -------------------------------------------------------------------------------------
  /** Script files of the build that the first page does not ask for. */
  const laterFiles = async () => { try { const dir = process.env.GUEST, html = await readFile(join(dir, 'index.html'), 'utf8'); return (await readdir(join(dir, '_expo/static/js/web'))).filter((f) => f.endsWith('.js') && !html.includes(f)); } catch { return []; } };
  const parts = async () => { const files = await laterFiles(), named = files.filter((f) => /onboarding|paywall|story/i.test(f)); return named.length ? named : files; };
  const block = async (p, names) => { await p.cdp('Network.setCacheDisabled', { cacheDisabled: true }); await p.cdp('Network.setBlockedURLs', { urls: names.map((n) => `*${n}*`) }); };
  const loaded = (p) => p.js(`performance.getEntriesByType('resource').map(e=>e.name.split('/').pop()).filter(n=>/\\.js/.test(n))`);
  const PART_NAMES = ['OnboardingStoryModal', 'PaywallModal'];
  play('boot-list', { path: '/' }, async (p) => {
    const later = await parts(), first = await loaded(p); p.note('files that come later', later); p.check('the introduction and the paywall stay on the server', !first.some((n) => later.includes(n) || /Onboarding|Paywall/.test(n)), first);
    await p.tap('Görev b', { exact: true, wait: 700 }); p.check('the list answers at once', (await p.read(KEYS.todos)).find((x) => x.id === 'b').completed === true); await p.tap('Ayarlar', { wait: 800 }); await p.tap('Tanıtımı izle', { wait: 1500 }); const d = await p.js('__dialog()'); p.check('the introduction comes when it is asked for', d?.name === 'Butino tanıtımı', d); p.note('fetched for it', (await loaded(p)).filter((n) => !first.includes(n)));
    p.check('no error on the way', !p.record.errors.length, p.record.errors);
  });
  play('boot-parts-blocked', { path: '/', fresh: true, boot: false, limit: 90000, local: { [KEYS.settings]: settings() } }, async (p) => {
    const names = await parts(); await block(p, names.length ? names : PART_NAMES); await p.cdp('Page.reload'); await sleep(400); if (names.length) p.note('the block holds', await p.js(`fetch('/_expo/static/js/web/${names[0]}').then(()=>false,()=>true)`));
    await arrive(p, 'Buti'); await p.tap('Buti', { exact: true, wait: 300 }); await p.tap('Devam et', { wait: 300 }); const free = await p.until(async () => !(await p.js('__dialog()')) && await find(p, 'Yeni görev ekle'), 14000); await sleep(500); await p.shot();
    p.check('without the page the list opens instead of hanging', Boolean(free), await p.js('__dialog()')); await p.tap('Yeni görev ekle', { wait: 600 }); await p.fill('Görev başlığı', 'Yine de çalışır'); await p.tap('Görevi kaydet', { wait: 900 }); p.check('and tasks can be written', (await p.read(KEYS.todos)).some((x) => x.title === 'Yine de çalışır')); p.check('no uncaught error', !p.record.errors.length, p.record.errors);
    p.check('the welcome does not count as seen', (await p.read(KEYS.onboarding))?.completed !== true, await p.read(KEYS.onboarding)); await block(p, []); await p.cdp('Page.reload'); await sleep(400); const page = await p.until(() => p.js(`Boolean(document.querySelector('[data-testid=first-focus-page]'))`).catch(() => false), 20000); p.check('it comes on the next visit, without choosing the mascot again', page, await p.js('__dialog()'));
  });
  play('boot-story-blocked', { path: '/profile', limit: 90000 }, async (p) => {
    const names = await parts(); await block(p, names.length ? names : PART_NAMES); await p.tap('Ayarlar', { wait: 800 }); await p.tap('Tanıtımı izle', { wait: 300 }); const told = await p.until(async () => (await toasts(p)).some((t) => t.startsWith('Açılamadı. Bağlantını kontrol edip')), 14000); await sleep(400); p.check('a person who asked for it gets an answer', told, await toasts(p));
    await p.tap('Liste sekmesi', { wait: 900 }); p.check('the app is not locked behind it', (await p.js('location.pathname')) === '/' && !(await p.js('__dialog()')), await p.js('location.pathname')); await block(p, []); await p.tap('Ayarlar', { wait: 800 }); await p.tap('Tanıtımı izle', { wait: 1800 }); const d = await p.js('__dialog()'); p.check('with the connection back it opens without a reload', d?.name === 'Butino tanıtımı', d);
  });
  play('boot-fonts-blocked', { path: '/', limit: 90000 }, async (p) => {
    await block(p, ['.ttf']); await p.cdp('Page.reload'); await sleep(200); const t0 = Date.now(); const list = await waitFor(p, 'Liste sekmesi', 25000); p.note('ms until the list', Date.now() - t0); await sleep(900); const got = await p.js(`[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family)`);
    p.check('no font of the app arrived', got.length === 0, got); const t = await see(p, 'front'); p.check('the list opens and can be read', Boolean(list) && t.includes('Görev a') && t.includes('Görev b'), t.slice(0, 200)); await p.shot('list'); await p.tap('Odak sekmesi', { wait: 1600 }); const flow = await p.js('__flow()'); p.check('the focus screen fits without them', (await p.clock()) === '25:00' && !flow.off.length, flow); await p.shot('focus'); p.note('text that got tight', flow); await p.tap(START, { wait: 600 }); p.check('and it starts', (await timer(p)).endTimestamp > 0); p.note('errors', p.record.errors);
  });

  // --- 7. Two switches ----------------------------------------------------------------------------------
  const AWAKE = 'Sayaç işlerken ekran açık kalsın', wake = (p) => p.js('({asked:__wake.asked,held:__wake.held})');
  const state = (p, label) => p.js(`(()=>{const e=[...document.querySelectorAll('[role=switch]')].find(e=>e.getAttribute('aria-label')?.startsWith(${JSON.stringify(label)}));return e&&{label:e.getAttribute('aria-label'),on:e.getAttribute('aria-checked'),off:e.getAttribute('aria-disabled')==='true'||e.disabled===true}})()`);
  play('set-awake', { path: '/pomodoro', before: WAKE, local: { [KEYS.settings]: settings({ keepScreenOn: true }) } }, async (p) => {
    const idle = await wake(p); await p.tap(START, { wait: 1600 }); const runs = await wake(p); p.check('the screen is held only once the timer runs', idle.asked === 0 && runs.asked === 1 && runs.held === 1, { idle, runs }); await p.tap(PAUSE, { wait: 500 }); const paused = await wake(p); p.check('a pause lets it go', paused.held === 0, paused);
    await p.tap(RESUME, { wait: 500 }); await p.js('__hide(true)'); await sleep(300); const hidden = await wake(p); await p.js('__hide(false)'); await sleep(500); const back = await wake(p); p.check('coming back to the tab asks again', hidden.held === 0 && back.held === 1 && back.asked === 3, { hidden, back });
    await p.reload(); const reopened = await wake(p); p.check('a running timer holds it after reopening', reopened.held === 1, reopened); await p.tap(RESET, { wait: 300 }); await p.tap(SURE, { wait: 600 }); const end = await wake(p); p.check('a reset lets it go', end.held === 0, end);
    await p.tap('Kronometre', { wait: 900 }); await p.tap('Başlat', { exact: true, wait: 500 }); const watch = await wake(p); await p.tap('Duraklat', { exact: true, wait: 500 }); p.check('the stopwatch holds it as well', watch.held === 1 && (await wake(p)).held === 0, { watch, after: await wake(p) });
  });
  play('set-awake-switch', { path: '/pomodoro', before: WAKE }, async (p) => {
    await p.tap(START, { wait: 600 }); p.check('unasked, the screen may sleep', (await wake(p)).asked === 0, await wake(p)); await p.tap('Ayarlar', { wait: 800 }); await p.tap(AWAKE, { wait: 600 }); const on = await state(p, AWAKE), w = await wake(p); p.check('switched on while timing it works at once', on?.on === 'true' && w.held === 1 && (await p.read(KEYS.settings)).keepScreenOn === true, { on, w }); p.check('the row says what it costs', (await see(p, 'front')).includes('Pil biraz daha çabuk biter.'));
    await p.tap(AWAKE, { wait: 600 }); p.check('switched off it lets go', (await wake(p)).held === 0 && (await state(p, AWAKE))?.on === 'false', await wake(p));
  });
  play('set-awake-refused', { path: '/pomodoro', before: WAKE, local: { [KEYS.settings]: settings({ keepScreenOn: true }) } }, async (p) => { await p.js('__wake.deny=true'); await p.tap(START, { wait: 500 }); const no = await wake(p); await p.js('__wake.deny=false'); await p.tap('Odak sekmesi', { wait: 500 }); const yes = await wake(p); p.check('a refusal does not stop the timer', no.held === 0 && no.asked >= 1 && (await timer(p)).endTimestamp > 0, no); p.check('the next tap asks once more', yes.held === 1, yes); p.check('no error', !p.record.errors.length, p.record.errors); });
  play('set-awake-missing', { path: '/pomodoro', before: NO_WAKE, local: { [KEYS.settings]: settings({ keepScreenOn: true }) } }, async (p) => {
    await p.tap(START, { wait: 500 }); p.check('the timer runs in a browser that cannot do it', (await timer(p)).endTimestamp > 0 && !p.record.errors.length, p.record.errors); await p.tap('Ayarlar', { wait: 800 }); await p.find(AWAKE); await sleep(400); const s = await state(p, AWAKE); p.check('the row is resting and says why', s?.off && s.on === 'false' && s.label.endsWith('Bu tarayıcı desteklemiyor.') && (await see(p, 'front')).includes('Bu tarayıcı desteklemiyor.'), s); await p.shot();
    const before = await p.raw(KEYS.settings); await p.tap(AWAKE, { wait: 500 }); p.check('a tap changes nothing', (await p.raw(KEYS.settings)) === before);
  });
  const isTouch = (cue) => /^(ui_tap|dial_|toggle_|slide|rewind|theme_)/.test(cue);
  for (const on of [true, false]) play(`set-touch-sounds-${on ? 'on' : 'off'}`, { path: '/pomodoro', limit: 60000, before: CUES, local: { [KEYS.settings]: settings({ soundEnabled: true, touchSoundsEnabled: on }) } }, async (p) => {
    await p.tap('Odak sekmesi', { wait: 2800 }); await p.js('__cues.length=0'); await p.tap('Özel süre gir', { wait: 700 }); await p.tap('Özel süre girişini kapat', { wait: 700 }); await p.tap('50 dakika', { wait: 700 }); await p.tap('25 dakika', { wait: 700 }); const keys = await p.js('[...__cues]');
    await p.tap(START, { wait: 1500 }); await p.tap(PAUSE, { wait: 900 }); await p.tap(RESUME, { wait: 900 }); await p.js(`(()=>{const t=JSON.parse(__peek('${KEYS.timer}',1));__shift(t.endTimestamp-Date.now()-2500)})()`); await finished(p); await sleep(900); const all = await p.js('__cues'); p.note('heard', all);
    if (on) p.check('keys and the dial click', keys.some((c) => c.startsWith('ui_tap')) && keys.some((c) => c.startsWith('dial_detent')), keys); else p.check('keys and the dial are silent', !all.some(isTouch), all); p.check('the start and the end are heard', all.includes('focus_start') && all.includes('pomodoro_done'), all);
  });
  play('set-touch-switch', { path: '/', before: CUES, local: { [KEYS.settings]: settings({ soundEnabled: true }) } }, async (p) => {
    const TOUCH = 'Dokunuş sesleri'; await p.tap('Ayarlar', { wait: 2600 }); await p.find(TOUCH); await sleep(400); await p.js('__cues.length=0'); await p.tap(TOUCH, { wait: 700 }); const off = await state(p, TOUCH), a = await p.js('[...__cues]'); p.check('switched off it is silent itself', off?.on === 'false' && !a.length && (await p.read(KEYS.settings)).touchSoundsEnabled === false, { off, a });
    await p.tap(TOUCH, { wait: 700 }); const b = await p.js('[...__cues]'); p.check('switched on it is heard', (await state(p, TOUCH))?.on === 'true' && b.includes('toggle_on'), b); await p.tap('Ses efektleri', { wait: 700 }); const rest = await state(p, TOUCH); p.check('without sounds the row rests, says why and keeps its choice', rest?.off && rest.label.endsWith('Önce ses efektlerini aç.') && rest.on === 'true' && (await p.read(KEYS.settings)).touchSoundsEnabled === true, rest);
  });

  // --- 8. Restore -------------------------------------------------------------------------------------
  const RESTORE = 'Yedekten geri yükle', ADD = 'Yedeği ekle';
  const at = (n) => Date.parse(day(-n) + 'T12:00:00+03:00');
  const entry = (id, n, minutes, extra = {}) => ({ id, mode: 'pomodoro', minutes, completedAt: at(n) + minutes * 1000, todoTitle: null, taskId: null, ...extra });
  const exam = { id: 'cd1', title: 'Matematik finali', kind: 'exam', targetMs: Date.now() + 9e8 };
  const file = (extra = {}) => JSON.stringify({ app: 'Butino', version: '1.1', exportedAt: new Date().toISOString(), todos: [], countdowns: [], dailyStats: { dateKey: day(0), completedSessions: 0, totalFocusMinutes: 0 }, focusHistory: {}, sessionLog: [], ...extra });
  /** Puts a file on the disk and hands it to the page the way the browser's own window would. */
  const give = async (p, text, name = 'yedek.json') => {
    const path = join(await mkdtemp(join(tmpdir(), 'butino-')), name); await writeFile(path, text); await p.find(RESTORE); await p.cdp('DOM.enable'); const { root } = await p.cdp('DOM.getDocument', { depth: 0 }); const { nodeId } = await p.cdp('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-testid="restore-backup-file"]' });
    if (!nodeId) throw new Error('the file field is not on the page'); await p.cdp('DOM.setFileInputFiles', { files: [path], nodeId }); await sleep(1300); return see(p, 'front');
  };
  const books = async (p) => ({ todos: (await p.read(KEYS.todos)).map((x) => x.title), history: Object.fromEntries(Object.entries((await p.read(KEYS.history)) ?? {}).map(([k, v]) => [k, v.minutes])), log: ((await p.read(KEYS.log)) ?? []).map((x) => x.id), countdowns: ((await p.read(KEYS.countdowns)) ?? []).map((x) => x.title) });
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  play('restore-round-trip', { path: '/profile', theme: 'ultra-liquid-light', limit: 100000, before: DOWNLOADS, local: { [KEYS.countdowns]: [exam], [KEYS.history]: { [day(0)]: { minutes: 25, sessions: 1 }, [day(-1)]: { minutes: 50, sessions: 2 }, [day(-2)]: { minutes: 12, sessions: 0 } }, [KEYS.daily]: { dateKey: day(0), completedSessions: 1, totalFocusMinutes: 25 }, [KEYS.log]: [entry('l0', 0, 25), entry('l1', 1, 25), entry('l2', 1, 25), entry('l3', 2, 12, { partial: true, plannedMinutes: 25 })] } }, async (p) => {
    const old = await books(p); await p.tap('Ayarlar', { wait: 800 }); await p.tap('Verilerini yedekle', { wait: 1200 }); const text = await p.js('window.__backup??null'); p.check('the app writes a backup', /"app": ?"Butino"/.test(text ?? ''), text?.slice(0, 200));
    await p.js(`(()=>{const put=(k,v)=>__poke(k,JSON.stringify(v));put('${KEYS.todos}',[${JSON.stringify(task('x', { title: 'Yeni telefonda' }))}]);put('${KEYS.countdowns}',[]);for(const k of ['${KEYS.history}','${KEYS.daily}','${KEYS.log}'])localStorage.removeItem(k)})()`); await p.reload(); await p.tap('Ayarlar', { wait: 800 });
    const said = await give(p, text); await p.shot('summary'); p.check('it says what is in it and what will come', said.includes('Bu yedekte: 3 görev, 1 geri sayım, 3 günlük odak') && said.includes('3 görev, 1 geri sayım ve 3 günlük odak eklenecek.'), said.slice(-500)); p.check('nothing is written before the word', same((await books(p)).todos, ['Yeni telefonda']), await books(p));
    await p.tap(ADD, { wait: 1500 }); const now = await books(p); p.check('everything is back beside what was here', same(now.todos, ['Yeni telefonda', ...old.todos]) && same(now.history, old.history) && same([...now.log].sort(), [...old.log].sort()) && same(now.countdowns, old.countdowns), { old, now }); p.check('it says so and the window is gone', (await toasts(p)).some((t) => t.startsWith('Yedek eklendi')) && !(await p.js('__dialog()')), await toasts(p));
    await p.tap('Geri Sayım sekmesi', { wait: 900 }); const dates = await see(p, 'front'); await p.tap('Liste sekmesi', { wait: 900 }); const list = await see(p, 'front'); p.check('the open screens show it without a restart', dates.includes('Matematik finali') && list.includes('Görev a') && list.includes('Yeni telefonda'), { dates: dates.slice(0, 200), list: list.slice(0, 200) }); await p.tap('Profil sekmesi', { wait: 900 });
    await p.tap('Ayarlar', { wait: 800 }); const twice = await give(p, text); p.check('a second time there is nothing to add and nothing to press', twice.includes('Hepsi zaten burada.') && !(await find(p, ADD)) && same(await books(p), now), twice.slice(-400));
  });
  play('restore-larger-counts', { path: '/profile', local: { [KEYS.history]: { [day(-1)]: { minutes: 50, sessions: 2 } }, [KEYS.log]: [entry('l1', 1, 25), entry('l2', 1, 25)] } }, async (p) => {
    await p.tap('Ayarlar', { wait: 800 }); const said = await give(p, file({ focusHistory: { [day(-1)]: { minutes: 25, sessions: 1 }, [day(-2)]: { minutes: 30, sessions: 1 } }, sessionLog: [entry('l1', 1, 25), entry('l9', 2, 30)] })); p.check('it tells the new day from the known one', said.includes('Bu yedekte: 2 günlük odak') && said.includes('1 günlük odak eklenecek. Kalanı zaten burada.'), said.slice(-400));
    await p.tap(ADD, { wait: 1500 }); const b = await books(p); p.check('a day on both sides is not added up', b.history[day(-1)] === 50 && b.history[day(-2)] === 30 && b.log.length === 3, b); p.check('the week reads 80 minutes', (await p.js(`document.querySelector('[data-testid=weekly-focus-duration]')?.getAttribute('aria-label')`)) === '1 sa 20 dk', await p.js(`document.querySelector('[data-testid=weekly-focus-duration]')?.getAttribute('aria-label')`));
  });
  play('restore-wrong-files', { path: '/profile', limit: 80000 }, async (p) => {
    const before = await books(p), good = file({ todos: [task('n1', { title: 'Yedekten gelen' }), { id: 7, title: null }] }), DAMAGED = 'Dosya bozuk, okunamadı. Buradaki kayıtlar değişmedi.', OTHER = 'Bu bir Butino yedeği değil. Başka dosya seç.'; await p.tap('Ayarlar', { wait: 800 });
    const cut = await give(p, good.slice(0, 120)); await p.shot('damaged'); const empty = await give(p, ''); p.check('a broken and an empty file are called damaged', cut.includes(DAMAGED) && empty.includes(DAMAGED), [cut.slice(-200), empty.slice(-200)]);
    const foreign = await give(p, '{"name":"something","version":"1.1","todos":[]}', 'package.json'), list = await give(p, '[1,2,3]'); p.check('a file of another program is not a backup', foreign.includes(OTHER) && list.includes(OTHER), [foreign.slice(-200), list.slice(-200)]); const newer = await give(p, file({ version: '2.0' })); p.check('a backup of a newer Butino says so', newer.includes('Bu yedek daha yeni bir Butino’dan. Önce uygulamayı güncelle.') && !newer.includes(OTHER), newer.slice(-200));
    const said = await give(p, good); p.check('a good one after them is read, with one row left out', said.includes('Bu yedekte: 1 görev') && said.includes('Okunamayan 1 kayıt atlandı.') && !said.includes(OTHER) && !said.includes(DAMAGED), said.slice(-300)); await p.tap('Vazgeç', { wait: 700 }); p.check('and nothing changed on this device', same(await books(p), before) && !(await find(p, ADD)), await books(p));
  });
  play('restore-while-full', { path: '/profile' }, async (p) => {
    await p.tap('Ayarlar', { wait: 800 }); await give(p, file({ todos: [task('n1', { title: 'Yedekten gelen' })], countdowns: [exam], focusHistory: { [day(-2)]: { minutes: 30, sessions: 1 } }, sessionLog: [entry('l9', 2, 30)] })); await p.js(`__faults({set:'.'})`); await p.tap(ADD, { wait: 1300 }); const said = await see(p, 'front'); p.check('it names what could not be added and stays open', said.includes('Görevler, geri sayımlar ve odak geçmişi eklenemedi. Buradaki kayıtlar duruyor. Tekrar dene.') && Boolean(await find(p, ADD)), said.slice(-400));
    await p.js('__faults(null)'); await p.tap(ADD, { wait: 1500 }); const b = await books(p); p.check('the second try adds everything once', b.todos.filter((t) => t === 'Yedekten gelen').length === 1 && b.todos.length === 4 && b.history[day(-2)] === 30 && b.countdowns.length === 1 && b.log.length === 1, b);
  });
  play('restore-double-tap', { path: '/profile' }, async (p) => { await p.tap('Ayarlar', { wait: 800 }); await give(p, file({ todos: [task('n1', { title: 'Yedekten gelen' })], focusHistory: { [day(-2)]: { minutes: 30, sessions: 1 } } })); const b = await need(p, ADD); await p.tapAt(b.x, b.y, 15); await sleep(60); await p.tapAt(b.x, b.y, 15); await sleep(1700); const k = await books(p); p.check('a hurried double tap adds once', k.todos.length === 4 && k.history[day(-2)] === 30, k); p.check('and does not land on what is behind', (await p.js('location.pathname')) === '/profile' && !(await p.js('__dialog()')), await p.js('__dialog()')); });

  // --- 9. Where the week went -----------------------------------------------------------------------------
  const LONG = 'Türk Dili ve Edebiyatı 1 dönem ödevi için kaynak taraması ve özet çıkarma';
  const spent = [['a', 'Matematik tekrarı', 50, 0], ['a', 'Matematik tekrarı', 25, 1], ['b', LONG, 45, 1], [null, null, 40, 2], ['c', 'Biyoloji sunumu', 30, 3], ['d', 'Fizik soruları', 25, 4], ['e', 'E-postalar', 15, 5]];
  const weekLog = spent.map(([taskId, todoTitle, minutes, n], i) => entry('w' + i, n, minutes, { taskId, todoTitle, completedAt: at(n) + i * 60000 }));
  /** Day 6 comes from an older version: minutes without a list of sessions. */
  const weekDays = spent.reduce((all, [, , minutes, n]) => ({ ...all, [day(-n)]: { minutes: (all[day(-n)]?.minutes ?? 0) + minutes, sessions: (all[day(-n)]?.sessions ?? 0) + 1 } }), { [day(-6)]: { minutes: 20, sessions: 1 } });
  play('split-week', { path: '/profile', theme: 'sage', glass: true, local: { [KEYS.history]: weekDays, [KEYS.log]: weekLog } }, async (p) => {
    const rows = () => p.js(`[...document.querySelectorAll('[data-testid=weekly-split] [aria-label]')].map(e=>e.getAttribute('aria-label'))`); p.check('it is folded away at first', (await rows()).length === 0 && !(await see(p, 'front')).includes('Görev bağlamadan')); await p.tap('Haftanın dağılımı', { wait: 1100 }); const r = await rows(), sum = r.reduce((n, x) => n + Number(x.match(/: (\d+) dakika$/)?.[1]), 0), head = await p.js(`document.querySelector('[data-testid=weekly-focus-duration]')?.getAttribute('aria-label')`); await p.shot();
    p.check('the rows add up to the week', sum === 250 && head === '4 sa 10 dk', { r, sum, head }); p.check('four rows by length, then the rest', same(r, ['Matematik tekrarı: 75 dakika', LONG + ': 45 dakika', 'Görev bağlamadan: 40 dakika', 'Biyoloji sunumu: 30 dakika', 'Diğer: 60 dakika']), r); const flow = await p.js('__flow()'); p.check('a long title ends in dots and pushes nothing out', flow.dots.some((t) => LONG.startsWith(t.slice(0, 30))) && !flow.off.length && !flow.cut.some((t) => LONG.startsWith(t.slice(0, 30))), flow);
    const t = await see(p, 'front'); p.check('the last five sessions stand below', t.includes('Son oturumlar') && (t.match(/^\d+ dk$/gm) ?? []).length >= 5, t.slice(-300)); await p.tap('Haftanın dağılımı', { wait: 800 }); p.check('and it folds again', (await rows()).length === 0);
  });
  play('week-touch', { path: '/profile', local: { [KEYS.history]: days([0, 1, 3]) } }, async (p) => {
    const read = () => p.js(`document.querySelector('[data-testid=weekly-focus-duration]')?.getAttribute('aria-label')`), bar = (i) => p.js(`(()=>{const r=document.querySelector('[data-testid=weekly-bars]').children[${i}].getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`);
    p.check('the week first', (await read()) === '1 sa 15 dk', await read()); await p.tapAt(...await bar(6), 30); await sleep(500); p.check('a touched day shows its minutes', (await read()) === '25 dk', await read()); await p.shot('day');
    await p.tapAt(...await bar(4), 30); await sleep(500); p.check('a day off shows none', (await read()) === '0 dk', await read()); await sleep(1800); p.check('the week comes back', (await read()) === '1 sa 15 dk', await read()); await p.shot('back');
  });
  play('split-old-records', { path: '/profile', width: 360, height: 640, local: { [KEYS.history]: days([0, 1, 3]) } }, async (p) => { await p.tap('Haftanın dağılımı', { wait: 900 }); const t = await see(p, 'front'); p.check('minutes without a list of sessions are not guessed', t.includes('Göreve bağlı oturumların burada görünür.') && !t.includes('Diğer'), t.slice(0, 500)); p.check('the week itself still counts them', (await p.js(`document.querySelector('[data-testid=weekly-focus-duration]')?.getAttribute('aria-label')`)) === '1 sa 15 dk'); });

  // --- 10. The browser's own notices -------------------------------------------------------------------------
  const pages = process.env.PAGES && existsSync(join(process.env.PAGES, 'index.html'));
  play('web-shell-notices', { skip: !pages, build: 'pages', path: '/focusflow/profile', before: PERMISSION }, async (p) => {
    await p.tap('Ayarlar', { wait: 800 }); const seen = {}; for (const answer of ['default', 'granted', 'denied']) { await p.js(`window.__permission='${answer}';window.dispatchEvent(new Event('focus'))`); await sleep(400); seen[answer] = [await see(p, 'front'), Boolean(await find(p, 'Pomodoro bildirimlerine izin ver'))]; }
    const row = 'Pomodoro bitiş bildirimi'; p.check('the row asks, thanks and explains as before', seen.default[0].includes(row) && seen.default[0].includes('Başka bir sekmedeyken, tarayıcı çalışıyorsa bildirim gösterir.') && seen.granted[0].includes('İzin açık.') && seen.denied[0].includes('İzin kapalı.'), Object.values(seen).map(([t]) => t.match(/Pomodoro bitiş bildirimi\n.*/)?.[0])); p.check('only the open question has a key', seen.default[1] && !seen.granted[1] && !seen.denied[1]);
    await p.tap('Tanıtımı izle', { wait: 2000 }); const d = await p.js('__dialog()'); p.check('the introduction also comes under /focusflow', d?.name === 'Butino tanıtımı', d); p.check('no error', !p.record.errors.length, p.record.errors);
  });

  // --- 11. First launch -------------------------------------------------------------------------------------
  const newcomer = (extra = {}, look = {}) => ({ path: '/', fresh: true, boot: false, limit: 80000, local: { [KEYS.settings]: settings(look) }, ...extra });
  const page = (p) => p.js(`Boolean(document.querySelector('[data-testid=first-focus-page]'))`).catch(() => false);
  const chooseMascot = async (p, go = 'Devam et') => { await arrive(p, 'Buti'); await p.tap('Buti', { exact: true, wait: 400 }); await p.tap(go, { exact: true, wait: 300 }); if (!await p.until(() => page(p), 12000)) throw new Error('the first page never came'); await sleep(900); };
  const box = (p, selector) => p.js(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;const r=e.getBoundingClientRect();return[Math.round(r.top),Math.round(r.bottom)]})()`);
  const FIELD = '[data-testid=first-task]', GO = '[data-testid=first-focus-start]', TITLE = '[data-testid=first-focus-page] [role=heading],[data-testid=first-focus-page] h1,[data-testid=first-focus-page] h2';
  for (const [w, h, minutes, preset] of [[390, 844, 25, 'klasik'], [360, 640, 50, 'derin']]) play(`first-${w}`, newcomer({ width: w, height: h }), async (p) => {
    await arrive(p, 'Buti'); if (w === 390) await p.shot('mascot'); await chooseMascot(p); await p.shot('page'); const t = await see(p, 'front'), d = await p.js('__dialog()'); p.check('one page asks for the first task', t.includes('İlk görevin ne?') && t.includes('25 dakika odaklan') && d?.name === 'İlk görevin ne?' && d.modal, { d, t: t.slice(0, 300) }); p.check('the list behind it cannot be reached', await p.js(`Boolean(document.querySelector('[data-testid=tab-pane-0]')?.closest('[inert]'))`));
    await p.tap('25 dakika odaklan', { wait: 400 }); p.check('without a name the key leads to the field and starts nothing', (await p.js(`document.activeElement?.dataset.testid`)) === 'first-task' && (await timer(p))?.endTimestamp == null, await timer(p));
    await p.cdp('Input.insertText', { text: '  Matematik,   3. ünite ' }); if (minutes !== 25) await p.tap(`${minutes} dakika`, { exact: true, wait: 400 }); const b = await need(p, `${minutes} dakika odaklan`); await p.tapAt(b.x, b.y, 20); await sleep(80); await p.tapAt(b.x, b.y, 20); await p.until(async () => !(await page(p)), 6000); await sleep(1800); await p.shot('running');
    const s = await timer(p), all = await p.read(KEYS.todos), mine = all.filter((x) => x.title === 'Matematik, 3. ünite'); p.check('the dial runs on the focus screen', (await p.js('location.pathname')) === '/pomodoro' && s.endTimestamp > 0 && s.presetId === preset && new RegExp(`^(${minutes - 1}|${minutes}):`).test(await p.clock()), { s, clock: await p.clock() }); p.check('the task is saved once and linked', mine.length === 1 && s.focusedTodoId === mine[0].id && all.length === 3 && (await see(p, 'front')).includes('Matematik, 3. ünite'), all.map((x) => x.title));
    p.check('it is remembered', (await p.read(KEYS.onboarding))?.completed === true && !(await p.js('__dialog()'))); await p.reload(); p.check('a reload shows the running dial, not the welcome', !(await page(p)) && Boolean(await find(p, PAUSE)) && (await p.read(KEYS.todos)).length === 3, await p.js('__dialog()'));
  });
  play('first-look-around', newcomer({ width: 360, height: 640 }), async (p) => { await chooseMascot(p); await p.tap('Önce bakınayım', { wait: 1500 }); const all = await p.read(KEYS.todos); p.check('the list opens with its examples only', (await p.js('location.pathname')) === '/' && !(await page(p)) && all.length === 2, all.map((x) => x.title)); p.check('no timer was started', (await timer(p))?.endTimestamp == null); await p.reload(); p.check('it does not come back', !(await page(p)) && Boolean(await find(p, 'Yeni görev ekle'))); });
  play('first-look-around-typed', newcomer(), async (p) => { await chooseMascot(p); await p.tap('İlk görevin', { exact: true, wait: 200 }); await p.cdp('Input.insertText', { text: 'Yazdım ama başlamadım' }); await p.tap('Önce bakınayım', { wait: 1700 }); const all = (await p.read(KEYS.todos)).map((x) => x.title); p.check('what was typed is not thrown away', all.filter((x) => x === 'Yazdım ama başlamadım').length === 1 && all.length === 3, all); p.check('and it is on the list', (await see(p, 'front')).includes('Yazdım ama başlamadım')); });
  play('first-reload-before', newcomer(), async (p) => { await chooseMascot(p); await p.cdp('Page.reload'); await sleep(500); const back = await p.until(() => page(p), 20000); p.check('closed too early it waits for the next visit', back); p.check('the mascot is remembered and the examples are not doubled', (await p.raw(KEYS.mascot)) === 'buti' && (await p.read(KEYS.todos)).length === 2, await p.raw(KEYS.mascot)); });
  play('first-storage-full', newcomer(), async (p) => { await chooseMascot(p); await p.tap('İlk görevin', { exact: true, wait: 200 }); await p.cdp('Input.insertText', { text: 'Yer yok' }); await p.js(`__faults({set:'todos'})`); await p.tap('25 dakika odaklan', { wait: 1500 }); const t = await see(p, 'front'); p.check('a task that cannot be saved is said and kept in the field', t.includes('Görev kaydedilemedi. Tekrar dene.') && (await p.js(`document.querySelector('${FIELD}')?.value`)) === 'Yer yok', t.slice(0, 300)); await p.js('__faults(null)'); await p.tap('25 dakika odaklan', { wait: 2400 }); p.check('the second try starts it once', (await p.read(KEYS.todos)).filter((x) => x.title === 'Yer yok').length === 1 && (await timer(p)).endTimestamp > 0, (await p.read(KEYS.todos)).map((x) => x.title)); });
  play('first-tour', newcomer(), async (p) => { await chooseMascot(p); await p.tap('Kısa tur', { wait: 1500 }); p.check('the tour begins with the look', (await see(p, 'front')).includes('Butino’yu kendine göre ayarla.'), (await see(p, 'front')).slice(0, 200)); p.check('the welcome counts as done', (await p.read(KEYS.onboarding))?.completed === true); await p.tap('Kısa turu geç', { wait: 1200 }); p.check('and it can be left at any time', !(await p.js('__dialog()')) && Boolean(await find(p, 'Yeni görev ekle'))); });
  for (const [w, h, look, lang] of [[390, 844, {}, 'tr'], [360, 640, { themeMode: 'bios', language: 'en' }, 'en']]) play(`first-keyboard-${w}`, newcomer({ width: w, height: h, before: KEYBOARD }, look), async (p) => {
    const en = lang === 'en', room = 380; await chooseMascot(p, en ? 'Continue' : 'Devam et'); if (en) await p.shot('page'); await p.tap(en ? 'Your first task' : 'İlk görevin', { exact: true, wait: 200 }); await p.js(`__keyboard(${h - room})`); await sleep(1100); const inside = (r) => r && r[0] >= 0 && r[1] <= room, a = { title: await box(p, TITLE), field: await box(p, FIELD), go: await box(p, GO) }; await p.shot();
    p.check('above the keyboard the title and the main key are both visible', inside(a.title) && inside(a.go), a); p.check('and the field between them', inside(a.field), a); await p.cdp('Input.insertText', { text: 'Klavyeyle' }); await sleep(200); const b = await need(p, en ? 'Focus for 25 minutes' : '25 dakika odaklan'); setTimeout(() => void p.js('__keyboard(0)').catch(() => {}), 250); await p.tapAt(b.x, b.y, 20); await sleep(2600); const s = await timer(p);
    p.check('one tap starts although the keyboard is open', s?.endTimestamp > 0 && (await p.js('location.pathname')) === '/pomodoro', s);
  });
  play('first-window-shrinks', newcomer({ width: 360, height: 640 }), async (p) => { // A browser that shortens the whole page instead of covering it. The real one also scrolls the field into view, so this is measured, not judged.
    await chooseMascot(p); await p.tap('İlk görevin', { exact: true, wait: 200 }); await p.cdp('Emulation.setDeviceMetricsOverride', { width: 360, height: 380, deviceScaleFactor: 2, mobile: true }); await sleep(1100); const a = { title: await box(p, TITLE), field: await box(p, FIELD), go: await box(p, GO) }; p.note('places in a 380 px page', a); await p.shot(); await p.js(`document.querySelector('${FIELD}').scrollIntoView({block:'center'})`); await sleep(400); const f = await box(p, FIELD); p.check('the field can be brought into view', f && f[0] >= 0 && f[1] <= 380, f);
    await p.cdp('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 2, mobile: true }); await sleep(900); const g = await box(p, GO); p.check('at full height the main key is back on the page', g && g[0] >= 0 && g[1] <= 640, g);
  });
  play('story-from-settings', { path: '/profile' }, async (p) => {
    const before = await p.raw(KEYS.todos); await p.tap('Ayarlar', { wait: 800 }); await p.tap('Tanıtımı izle', { wait: 1800 }); const titles = []; for (let i = 0; i < 4; i++) { const t = await see(p, 'front'); titles.push(['Merhaba, ben Buti!', 'Bir işe zaman ayır.', 'Önemli tarihleri takip et.', 'İlk adımını seç.'].find((x) => t.includes(x))); if (i < 3) await p.tap('Devam et', { exact: true, wait: 900 }); }
    p.check('four pages in order', same(titles, ['Merhaba, ben Buti!', 'Bir işe zaman ayır.', 'Önemli tarihleri takip et.', 'İlk adımını seç.']), titles); await p.shot(); await p.tap('Başlayalım', { exact: true, wait: 1500 }); p.check('it closes where it was opened', !(await p.js('__dialog()')) && (await p.js('location.pathname')) === '/profile', await p.js('__dialog()')); p.check('and changed nothing', (await p.raw(KEYS.todos)) === before);
  });
  play('tour-from-settings', { path: '/profile', theme: 'rose', limit: 80000 }, async (p) => {
    const before = await p.raw(KEYS.todos); await p.tap('Ayarlar', { wait: 800 }); await p.tap('Kısa tur', { wait: 1700 }); await p.tap('Evet, kısa turu başlat', { wait: 900 }); await p.tap('Bu temayla devam et', { wait: 1500 }); const steps = [];
    for (let i = 0; i < 8; i++) { await sleep(500); const t = await see(p, 'front'), n = t.match(/(\d) \/ (\d) · (.+)/); steps.push([n?.[0], await p.js(`document.querySelector('[data-testid^=tour-spotlight-]')?.dataset.testid.slice(15)??null`), await p.js('location.pathname')]); if ([0, 2, 4].includes(i)) await p.shot(String(i + 1)); if (await find(p, 'Başlayalım')) break; await p.tap('Sonraki', { wait: 1100 }); }
    p.check('five steps, each on its own screen', same(steps.map(([a, , c]) => [a, c]), [['1 / 5 · Liste', '/'], ['2 / 5 · Odak', '/pomodoro'], ['3 / 5 · Odak', '/pomodoro'], ['4 / 5 · Geri Sayım', '/countdown'], ['5 / 5 · Profil', '/profile']]), steps); p.check('each step points at its own thing', same(steps.map(([, b]) => b), ['task-add', 'focus-dial', 'focus-start', 'countdown-add', 'weekly']), steps.map(([, b]) => b));
    await p.tap('Başlayalım', { wait: 1500 }); p.check('it ends cleanly where it was opened', !(await p.js('__dialog()')) && (await p.js('location.pathname')) === '/profile' && !(await p.js(`Boolean(document.querySelector('[data-testid=tab-pane-3]').closest('[inert]'))`)), await p.js('location.pathname')); p.check('tasks are untouched', (await p.raw(KEYS.todos)) === before); await p.tap('Liste sekmesi', { wait: 900 }); p.check('and the app goes on', (await see(p, 'front')).includes('Görev a'));
  });

  // --- 12. Windows, fingers and screen readers --------------------------------------------------------------------
  /** How each window is opened, its name, and the key that closes it. */
  const exact = (label) => [label, { exact: true }];
  const timeUp = (p) => p.js('__shift(1502000)').then(() => finished(p));
  const doors = [
    ['/', ['Ayarlar'], 'Ayarlar', 'Ayarları kapat'], ['/', ['Yeni görev ekle'], 'Yeni görev', 'Kapat'], ['/', ['Görevi düzenle: Görev b'], 'Görevi düzenle', 'Kapat'], ['/', ['Ayarlar', exact('Maskotu değiştir')], 'Yol arkadaşını seç', 'Vazgeç'], ['/', ['Ayarlar', exact('Tanıtımı izle')], 'Butino tanıtımı', 'Tanıtımı kapat'], ['/', ['Ayarlar', exact('Kısa tur')], 'Buti ile kısa tur', 'Kısa turu geç'],
    ['/pomodoro', ['Görev bağla'], 'Görev bağla', 'Kapat'], ['/pomodoro', ['Aklına gelen fikri'], 'Fikir yakala', 'Kapat'], ['/pomodoro', ['2048 mola oyununu aç'], '2048 mola oyunu', '2048’i kapat'], ['/pomodoro', [START, timeUp], 'Odak turu tamamlandı', CLOSE],
  ];
  for (const [part, list] of [['list', doors.slice(0, 6)], ['focus', doors.slice(6)]]) play('windows-' + part, { path: list[0][0], limit: 110000 }, async (p) => {
    const seen = []; for (const [, keys, name, close] of list) {
      for (const k of keys) if (typeof k === 'function') await k(p); else { const [label, extra] = [k].flat(); await p.tap(label, { ...extra, wait: 1000 }); } await p.until(async () => (await p.js('__dialog()'))?.inside, 3000); const d = await p.js('__dialog()'); p.note('small in ' + name, await p.js('__small()'));
      await p.tap(close, { wait: 1200 }); seen.push({ wanted: name, ...d, gone: !(await p.js('__dialog()')), after: await p.js(`document.activeElement===document.body?'nowhere':(document.activeElement?.getAttribute('aria-label')??document.activeElement?.tagName)`) });
    }
    const wrong = (test) => seen.filter((d) => !test(d)); p.check('every window has its name', !wrong((d) => d.name === d.wanted).length, wrong((d) => d.name === d.wanted)); p.check('every window says that it is in front', !wrong((d) => d.modal).length, wrong((d) => d.modal)); p.check('the focus moves into every window', !wrong((d) => d.inside).length, wrong((d) => d.inside)); p.check('every window closes', !wrong((d) => d.gone).length, wrong((d) => d.gone)); p.note('where the focus goes afterwards', seen.map((d) => [d.wanted, d.after]));
  });
  const life = {
    [KEYS.todos]: [task('a', { title: 'Matematik final tekrarı', category: 'is', priority: 'yuksek', pomodoroCount: 3, resumeNote: PLACE, subtasks: [{ id: 's1', title: 'Türev', done: true }, { id: 's2', title: 'İntegral', done: false }, { id: 's3', title: 'Limit', done: false }] }), task('b', { title: 'Biyoloji sunumunu bitir ve kaynakçayı düzenle', note: 'Slayt 8 eksik, görselleri küçült', category: 'kisisel' }), task('c', { title: 'Kütüphane kitaplarını geri götür', schedule: 'tomorrow', plannedOn: day(0) }), task('d', { title: 'Sınav giriş belgesini yazdır', priority: 'yuksek', category: 'acil' }), task('e', { title: 'Haftalık planı yaz', completed: true, completedAt: Date.now() - 60000 })],
    [KEYS.countdowns]: [{ id: '1', title: 'Matematik finali', kind: 'exam', targetMs: Date.now() + 1.1e9 }, { id: '2', title: 'Proje teslimi', kind: 'deadline', targetMs: Date.now() + 2.4e9 }, { id: '3', title: 'Annemin doğum günü', kind: 'special_day', targetMs: Date.now() + 5e9 }],
    [KEYS.history]: { ...weekDays, ...Object.fromEntries([7, 8, 10, 11, 12, 13].map((n) => [day(-n), { minutes: 25 * (1 + n % 3), sessions: 1 + n % 3 }])) }, [KEYS.log]: weekLog, [KEYS.daily]: { dateKey: day(0), completedSessions: 1, totalFocusMinutes: 50 },
  };
  play('touch-targets', { local: life, limit: 60000 }, async (p) => {
    p.note('dock', await p.js(`__small('[data-testid=dock-track]')`)); const bad = []; for (const [tab, name] of [['Liste', 'list'], ['Odak', 'focus'], ['Geri Sayım', 'countdowns'], ['Profil', 'profile']]) { await p.tap(tab + ' sekmesi', { wait: 1300 }); if (tab === 'Profil') await p.tap('Haftanın dağılımı', { wait: 800 }); p.note('small on ' + name, await p.js('__small()')); const flow = await p.js('__flow()'); p.note('text on ' + name, flow); if (flow.off.length) bad.push([name, flow.off]); }
    p.check('no text leaves the screen', !bad.length, bad); await p.tap('Odak sekmesi', { wait: 900 }); await p.tap('Kronometre', { wait: 900 }); p.note('small on stopwatch', await p.js('__small()')); p.check('no error', !p.record.errors.length, p.record.errors);
  });

  // --- Pictures of everything -------------------------------------------------------------------------------------
  /** One day with the app. `want` picks the pictures; every screen is measured in any case. */
  const tourOf = (want) => async (p) => {
    const off = [], tight = {}, ask = p.js.bind(p); const take = async (name) => { const flow = await ask('__flow()'); if (flow.off.length) off.push([name, flow.off]); if (flow.cut.length || flow.spill.length) tight[name] = { cut: flow.cut, spill: flow.spill }; if (want === 'all' || want.includes(name)) await p.shot(name); };
    await sleep(500); await take('list'); await p.tap('Odak sekmesi', { wait: 2100 }); await linkTo(p, 'Matematik final tekrarı'); await sleep(400); await take('idle'); await p.tap(START, { wait: 1200 }); await p.js('__shift(720000)'); await sleep(2300); await take('running'); await p.tap(PAUSE, { wait: 1100 }); await take('paused'); await p.tap(RESUME, { wait: 700 });
    await p.js(`(()=>{const t=JSON.parse(__peek('${KEYS.timer}',1));__shift(t.endTimestamp-Date.now()+423000)})()`); await finished(p); await sleep(700); await take('finish'); const text = await see(p, 'front'); await p.tap('Molayı başlat', { wait: 6200 }); await take('break'); const tip = await see(p, 'front'); await p.tap('Geri Sayım sekmesi', { wait: 1500 }); await take('countdown'); await p.tap('Profil sekmesi', { wait: 1900 }); await take('profile');
    await p.tap('Ayarlar', { wait: 1200 }); await take('settings'); await p.tap('Deneyim bölümüne git', { wait: 1100 }); await take('settings-middle'); await p.tap('Veri ve hesap bölümüne git', { wait: 1100 }); await take('settings-bottom');
    p.check('the day went as a person expects', text.includes('+7 dk ekle') && TIPS.some((x) => tip.includes(x)), { text: text.slice(0, 200), tip: tip.slice(0, 200) }); p.check('no text leaves the screen', !off.length, off); p.check('no error', !p.record.errors.length, p.record.errors); p.note('text that is wider than its box or key', tight);
  };
  const looksOf = { 'klasik-matte': ['klasik', false, 'all'], 'lilac-matte': ['lilac', false, ['list', 'running', 'finish', 'profile', 'settings']], 'bios-glass': ['bios', true, ['list', 'idle', 'running', 'finish', 'break', 'profile', 'settings']], 'ultra-light': ['ultra-liquid-light', false, ['list', 'idle', 'running', 'finish', 'break', 'profile', 'settings']], 'ultra-dark': ['ultra-liquid', false, ['list', 'idle', 'running', 'finish', 'break', 'profile', 'settings']] };
  for (const [name, [theme, glass, want]] of Object.entries(looksOf)) play('look-' + name, { local: life, theme, glass, limit: 120000 }, tourOf(want));
  for (const [name, theme] of [['klasik', 'klasik'], ['ultra-dark', 'ultra-liquid']]) play(`look-small-${name}`, { local: life, theme, width: 360, height: 640, limit: 120000 }, tourOf(['running', 'finish', 'profile']));

  // --- English on a small phone --------------------------------------------------------------------------------------
  const enLife = { ...life, [KEYS.todos]: [task('a', { title: 'Write the comparative literature essay and tidy up the bibliography', resumeNote: 'Page 42, second question' }), task('b', { title: 'Reply to the scholarship office' })], [KEYS.log]: weekLog.map((x) => ({ ...x, todoTitle: x.todoTitle && { a: 'Comparative literature essay', b: 'Reading for the philosophy of science seminar', c: 'Biology slides', d: 'Physics problems', e: 'Emails' }[x.taskId] })) };
  const small = { width: 360, height: 640, local: enLife, limit: 60000 };
  const fine = async (p, what) => { const flow = await p.js('__flow()'); p.note(`text in ${what}`, flow); p.note(`small in ${what}`, await p.js('__small()')); p.check(`${what}: no text leaves the screen`, !flow.off.length, flow.off); };
  english('en-finish', { ...small, path: '/pomodoro', timer: running(60000, { focusedTodoId: 'a', cycleCount: 3 }) }, async (p) => { await p.js(late(7)); await finished(p, 'Close for now'); const t = await see(p, 'front'); p.check('the window speaks English', t.includes('Focus session complete') && t.includes('Add 7 min') && t.includes('Start long break (15 min)') && !/[ğışĞİŞ]/.test(t), t); await fine(p, 'finish window'); await p.shot(); await p.tap('Add the 7 minutes', { wait: 500 }); const f = await p.js(`__fits('7 min added')`); p.check('the taken minutes fit in their chip', f?.ok, f); await p.tap('Close for now', { wait: 1800 }); p.check('and are written', (await p.read(KEYS.log)).some((x) => x.partial && x.minutes === 7)); });
  english('en-profile', { ...small, path: '/profile' }, async (p) => { await sleep(900); await fine(p, 'profile'); await p.shot(); await p.tap('Where your week went', { wait: 1100 }); const t = await see(p, 'front'); p.check('the week in English', t.includes('No task linked') && t.includes('Other') && t.includes('Recent sessions') && (await p.js(`document.querySelector('[data-testid=weekly-focus-duration]')?.getAttribute('aria-label')`)) === '4 h 10 min', t.slice(0, 600)); await fine(p, 'week'); await p.js(`document.querySelector('[data-testid=weekly-split]').scrollIntoView({block:'center'})`); await sleep(400); await p.shot('week'); });
  english('en-settings', { ...small, path: '/', before: WAKE }, async (p) => { await p.tap('Settings', { wait: 1000 }); await p.shot('top'); await fine(p, 'settings'); await p.tap('Go to Experience', { wait: 1000 }); await p.shot('middle'); await p.tap('Go to Data & account', { wait: 1000 }); await p.shot('bottom'); const t = await see(p, 'front'); p.check('the new rows are there in English', ['Keep screen on while timing', 'Touch sounds', 'Quick tour', 'Watch the introduction', 'Restore from backup'].every((x) => t.includes(x)), t.slice(0, 900)); p.check('no Turkish is left over', !/[ğşĞŞ]/.test(t.replace(/Türkçe/g, '')), t.match(/.*[ğşĞŞ].*/g)); });
  english('en-focus', { ...small, path: '/pomodoro', timer: running(770000, { focusedTodoId: 'a' }) }, async (p) => { const t = await see(p, 'front'); p.check('the note and the state in English', t.includes('Left off: Page 42, second question') && t.includes('Focusing'), t.slice(0, 300)); await fine(p, 'focus'); await p.tap('2048 break game', { wait: 450 }); const f = await p.js(`__fits('Opens on break')`); p.check('the locked game answers in the dial', f?.ok, f); await p.tap('Reset timer', { wait: 400 }); await p.tap('Confirm reset', { wait: 300 }); const offer = await waitFor(p, 'Save', 4000, true); await sleep(400); p.check('the minutes are offered', Boolean(offer) && (await toasts(p)).some((x) => x.startsWith('You focused 12 min')), await toasts(p)); });
};
