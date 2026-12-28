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
