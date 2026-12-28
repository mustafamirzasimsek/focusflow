const TASK = 'Matematik finaline çalış';
const lit = (p) => p.js(`document.querySelectorAll('[data-testid=precision-dial-active]').length`);
async function toFocus(p) { await p.tap('Odak’a taşı: ' + TASK); await p.run(3000); }
// 25 minutes pass in `frames` frames; the app's own motion keeps its real speed.
async function lapse(p, report, label, frames) {
  const left = 1500 - 1.2 - 5; // the last seconds are shown one by one: 00:03, 00:02, 00:01
  p.mark('lapse'); let last = await lit(p); const cross = [];
  for (let i = 0; i < frames; i++) { await p.step(left * 1000 / frames); const n = await lit(p); if (n !== last) { cross.push([i, n]); last = n; } }
  const done = () => p.js(`/Odak turu tamamlandı/.test(document.body.innerText)`);
  for (let i = 0; i < 60; i++) { await p.step(1000 / 3); const n = await lit(p); if (n !== last) { cross.push([frames + i, n]); last = n; } if (await done()) break; }
  report.marks[label + '-cross'] = cross; p.mark('lapse-end');
}
const running = (left, phase = 'odak') => `JSON.stringify({phase:'${phase}',presetId:'klasik',customDurations:{},cycleCount:2,focusedTodoId:'t1',endTimestamp:Date.now()+${left * 1000},pausedSeconds:null})`;
export default {
  async odak(open, report) {
    const p = await open(); await toFocus(p);
    await p.rects('hazir'); p.start('odak'); await p.run(500); p.mark('press'); await p.tap('Sayacı başlat', { hold: 8 }); await p.run(1500);
    await p.rects('calisiyor'); await lapse(p, report, 'odak', 420); await p.run(2600); await p.rects('bitti');
    await p.tap('Görevi tamamla', { hold: 7 }).catch((e) => report.errors.push(String(e))); await p.run(1500);
    await p.tap('Şimdilik kapat').catch((e) => report.errors.push(String(e))); await p.run(700); await p.stop();
  },
  async kadran(open, report) {
    const p = await open({ dpr: 6 }); await toFocus(p);
    const r = await p.js(`(()=>{const r=[...document.querySelectorAll('[data-testid=precision-focus-dial]')].map(e=>e.getBoundingClientRect()).filter(r=>r.width>100&&r.left>=0&&r.right<=390)[0];return{x:r.left,y:r.top,width:r.width,height:r.height}})()`); report.dial = r;
    const m = 22, clip = { x: Math.floor(r.x - m), y: Math.floor(r.y - m), width: Math.ceil(r.width + 2 * m), height: Math.ceil(r.height + 2 * m) }; report.clip = clip;
    p.start('kadran', clip); await p.run(300); await p.tap('Sayacı başlat', { hold: 8 }); await p.run(1200); await lapse(p, report, 'kadran', 420); await p.stop();
  },
  async sayim(open) {
    const p = await open({ theme: 'bios' }); await p.tap('Geri Sayım sekmesi'); await p.run(1500);
    await p.rects('sayim'); p.start('sayim'); await p.run(1200); await p.tap('Odaklan', { hold: 8 }); await p.run(1100); await p.tap('Görev seç: ' + TASK, { hold: 8 }); await p.run(1500); await p.stop();
  },
  async liste(open) {
    let p = await open(); p.start('liste-akis'); await p.run(500); await p.tap('Odak’a taşı: ' + TASK, { hold: 8 }); await p.run(1400); await p.stop();
    p = await open(); await p.rects('liste'); p.start('liste-tamam'); await p.run(500); await p.tap(TASK, { hold: 7 }); await p.run(1700); await p.rects('liste-son'); await p.stop();
  },
  async profil(open, report) { const p = await open(); await p.run(300); p.start('profil'); p.probe(`[...document.querySelectorAll('[data-testid=weekly-rhythm-bar]')].map(e=>{const r=e.getBoundingClientRect();return[+r.left.toFixed(2),+r.top.toFixed(2),+r.width.toFixed(2),+r.height.toFixed(2)]})`); await p.run(200); await p.tap('Profil sekmesi', { hold: 6 }); await p.run(2600); await p.rects('profil'); await p.stop(); },
  async oyun(open, report) {
    const p = await open({ path: '/pomodoro', timer: running(299, 'kisa_mola') }); await p.run(1200); await p.tap('2048 mola oyununu aç'); await p.run(1200);
    const board = () => p.js(`Array.from({length:16},(_,i)=>{const e=document.querySelector('[data-testid="2048-cell-'+i+'"]');return e?+(e.textContent||0):0})`);
    const D = { left: [-110, 0], right: [110, 0], up: [0, -110], down: [0, 110] };
    const cell = (l, i, d) => { const o = d === 'down' || d === 'right' ? 3 - i : i; return d === 'left' || d === 'right' ? l * 4 + o : o * 4 + l; };
    const move = (b, d) => { const n = Array(16).fill(0); let g = 0; for (let l = 0; l < 4; l++) { const a = [0, 1, 2, 3].map((i) => b[cell(l, i, d)]).filter(Boolean); let k = 0; for (let i = 0; i < a.length; i++) { if (a[i] === a[i + 1]) { n[cell(l, k++, d)] = a[i] * 2; g += a[i] * 2; i++; } else n[cell(l, k++, d)] = a[i]; } } return n.every((v, i) => v === b[i]) ? null : { n, g }; };
    const WT = [2, 1, 0.5, 0.25, 4, 8, 16, 32, 512, 256, 128, 64, 1024, 2048, 4096, 8192].map((v) => Math.log2(v + 1));
    const score = (b) => b.reduce((s, v, i) => s + v * WT[i] ** 2, 0) + 60 * b.filter((v) => !v).length;
    const best = (b, depth) => { let top = null; for (const d of Object.keys(D)) { const m = move(b, d); if (!m) continue; let v = m.g + score(m.n); if (depth) { const free = m.n.flatMap((x, i) => (x ? [] : [i])); let s = 0; for (const f of free.slice(0, 6)) { const c = m.n.slice(); c[f] = 2; s += best(c, depth - 1)?.v ?? -1e6; } v = m.g + s / Math.max(1, Math.min(6, free.length)); } if (!top || v > top.v) top = { d, v }; } return top; };
    for (let i = 0; i < 118; i++) { const b = best(await board(), 2); if (!b) break; await p.swipe(...D[b.d], { n: 2 }); await p.run(230); }
    report.before = await board(); p.start('oyun'); p.probe(`[...document.querySelectorAll('[data-testid^="2048-moving-"],[data-testid^="2048-cell-"]')].filter(e=>e.textContent).map(e=>{const r=e.getBoundingClientRect();return[+e.textContent,+r.left.toFixed(2),+r.top.toFixed(2),+r.width.toFixed(2),+r.height.toFixed(2),e.dataset.testid.includes('moving')?1:0]})`); await p.run(200);
    for (let i = 0; i < 14; i++) { const b = best(await board(), 2); if (!b) break; const t0 = report.frames; await p.swipe(...D[b.d], { n: 4 }); while (report.frames - t0 < 18) await p.step(); }
    report.after = await board(); await p.run(400); await p.stop();
  },
  async temalar(open, report) {
    for (const [theme, glass] of [['klasik', false], ['bios', false], ['amber', false], ['sage', false], ['lilac', false], ['peach', false], ['rose', false], ['liquid', true], ['ultra-liquid', false], ['ultra-liquid-light', false],
      ['klasik', true], ['bios', true], ['amber', true], ['sage', true], ['lilac', true], ['peach', true], ['rose', true]]) {
      try { const p = await open({ theme, glass, path: '/pomodoro', timer: running(625) }); await p.run(900); await new Promise((r) => setTimeout(r, 1500)); await p.run(200); await p.still('tema-' + theme + (glass && theme !== 'liquid' ? '-cam' : '')); } catch (e) { report.errors.push(theme + ' ' + e); }
    }
  },
  async kronometre(open) {
    const p = await open(); await p.tap('Odak sekmesi'); await p.run(900); p.start('kronometre'); await p.run(300); await p.tap('Kronometre', { hold: 5 }); await p.run(700); await p.tap('Başlat', { hold: 6 });
    for (let i = 0; i < 3; i++) { await p.run(900 + i * 130); await p.tap('Tur kaydet', { hold: 5 }); } await p.run(900); await p.rects('kronometre'); await p.stop();
  },
  async sayimacik(open) {
    const p = await open(); await p.tap('Geri Sayım sekmesi'); await p.run(1500); await p.rects('sayim'); p.start('sayim-acik'); await p.run(600);
    for (let i = 0; i < 150; i++) await p.step(12 * 60000); await p.run(900); await p.stop();
  },
  async temagecis(open) {
    const p = await open({ path: '/pomodoro', timer: running(625) }); await p.run(900); p.start('tema-gecis'); await p.run(300);
    for (let i = 0; i < 3; i++) { await p.tap('Temayı değiştir', { hold: 5 }); await p.run(800); } await p.stop();
  },
  async maskot(open, report, { writeFile, join, out }) {
    const p = await open({ dpr: 8 }); await p.tap('Maskotu değiştir'); await p.run(1500); await p.still('maskot-secici');
    const all = await p.js(`[...document.querySelectorAll('[data-testid^="butino-mascot-"]')].map(e=>{const r=e.getBoundingClientRect();return{id:e.dataset.testid,x:r.left,y:r.top,width:r.width,height:r.height,html:e.outerHTML}})`);
    await writeFile(join(out, 'maskot-svg.json'), JSON.stringify(all)); report.mascots = all.map(({ html, ...r }) => r);
    await p.js(`(()=>{const s=document.createElement('style');s.textContent='html,body,body *{background:transparent!important;background-color:transparent!important;border-color:transparent!important;box-shadow:none!important;backdrop-filter:none!important;visibility:hidden!important}[data-testid^="butino-mascot-"],[data-testid^="butino-mascot-"] *{visibility:visible!important}';document.head.append(s)})()`);
    await p.cdp('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    for (const m of all) { if (m.width < 50) continue; const id = m.id.split('-')[2]; p.start('maskot-' + id, { x: Math.floor(m.x) - 6, y: Math.floor(m.y) - 6, width: Math.ceil(m.width) + 12, height: Math.ceil(m.height) + 12 }, true); await p.run(2600); await p.stop(); }
  },
};
