const TASK = 'Topluluk sunumunu bitir';
const text = (p) => p.js('document.body.innerText');
async function toFocus(p) { await p.tap('Odak’a taşı: ' + TASK); await p.run(3000); }
const dial = (p) => p.js(`(()=>{const g=[...document.querySelectorAll('[data-testid=air-globe]')].map(e=>e.getBoundingClientRect()).filter(r=>r.width>100&&r.left>=0&&r.right<=390)[0];return g?{x:g.left,y:g.top,width:g.width,height:g.height}:null})()`);
// 25 minutes pass in `frames` frames; the app's own motion keeps its real speed.
async function lapse(p, frames) {
  p.mark('lapse'); const left = 1500 - 2.6 - 4;
  for (let i = 0; i < frames; i++) await p.step(left * 1000 / frames);
  p.mark('son'); for (let i = 0; i < 90; i++) { await p.step(1000 / 14); if (/Odak turu tamamlandı/.test(await text(p))) break; }
  p.mark('bitti');
}
const steps = async (p, report, clip, label) => {
  await p.rects('hazir'); report.globe = await dial(p); p.start(label, clip); await p.run(500); p.mark('bas'); await p.tap('Sayacı başlat', { hold: 8 }); await p.run(2400);
  await p.rects('calisiyor'); await lapse(p, 330); await p.run(3600); await p.rects('bitti'); await p.stop();
};
export default {
  // Dikey: tur bitişi yakından, yeni geri sayım, Açık Hava kadranı 10:19'da
  async bitis(open, report) {
    const p = await open({ dpr: 5 }); await p.tap('Odak’a taşı: Matematik finaline çalış'); await p.run(3000); await p.tap('Sayacı başlat', { hold: 8 }); await p.run(1200);
    for (let i = 0; i < 60; i++) await p.step((1500 - 1.2 - 3) * 1000 / 60);
    await p.rects('once'); const clip = { x: 55, y: 60, width: 280, height: 500 }; report.clip = clip; p.start('bitis', clip); let k = 0;
    for (let i = 0; i < 90; i++) { await p.step(1000 / 20); if (/Odak turu tamamlandı/.test(await text(p))) { p.mark('bitti'); k = 1; break; } }
    await p.run(2200); await p.rects('bitti'); await p.stop(); report.ok = k;
  },
  async sayimgezi(open, report) {
    const at = (s) => Date.parse(s), e = [{ id: 'c1', title: 'Kapadokya gezisi', kind: 'event', targetMs: at('2027-01-09T08:00:00+03:00') }, { id: 'c2', title: 'Annemin doğum günü', kind: 'special_day', targetMs: at('2027-02-02T09:00:00+03:00') }, { id: 'c3', title: 'Proje teslimi', kind: 'deadline', targetMs: at('2027-01-15T17:00:00+03:00') }];
    const p = await open({ extra: { '@butino/countdowns_v1': e } }); await p.tap('Geri Sayım sekmesi'); await p.run(1500); await p.rects('sayim'); p.start('sayim-gezi'); await p.run(400);
    for (let i = 0; i < 170; i++) await p.step(7 * 60000 + 13000); await p.run(700); await p.stop();
  },
  async havastil(open, report) {
    const running = (left) => `JSON.stringify({phase:'odak',presetId:'klasik',customDurations:{},cycleCount:2,focusedTodoId:'t1',endTimestamp:Date.now()+${left * 1000},pausedSeconds:null})`;
    const p = await open({ theme: 'open-air', path: '/pomodoro', timer: running(625) }); await p.run(2400); await new Promise((r) => setTimeout(r, 1500)); await p.run(200); await p.rects('hava'); await p.still('tema-hava');
  },
  async tam(open, report) { const p = await open({ theme: 'open-air', dpr: 3 }); await toFocus(p); await steps(p, report, null, 'tam'); },
  async genis(open, report) {
    const p = await open({ theme: 'open-air', dpr: 5 }); await toFocus(p); const g = await dial(p); report.g = g;
    const cx = g.x + g.width / 2, cy = g.y + g.height / 2, clip = { x: Math.round(cx - 118), y: Math.round(cy - 212), width: 236, height: 424 }; report.clip = clip; await steps(p, report, clip, 'genis');
  },
  async kure(open, report) {
    const p = await open({ theme: 'open-air', dpr: 6 }); await toFocus(p); const g = await dial(p); report.g = g;
    const m = 46, clip = { x: Math.floor(g.x - m), y: Math.floor(g.y - m), width: Math.ceil(g.width + 2 * m), height: Math.ceil(g.height + 2 * m) }; report.clip = clip; await steps(p, report, clip, 'kure');
  },
};
