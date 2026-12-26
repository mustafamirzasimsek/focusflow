// Geçici: html dosyalarını telefon boyutunda çeker.
import { spawn } from 'node:child_process';
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
const [dir, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--hide-scrollbars', '--allow-file-access-from-files', '--remote-debugging-port=9333', '--user-data-dir=/tmp/shot-profile', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' });
let v; for (let i = 0; i < 60 && !v; i++) { await sleep(200); v = await fetch('http://127.0.0.1:9333/json/version').then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
let n = 0; const wait = new Map(); ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.id) { wait.get(m.id)(m.result ?? m.error); wait.delete(m.id); } });
const send = (method, params = {}, sessionId) => new Promise((r) => { const id = ++n; wait.set(id, r); ws.send(JSON.stringify({ id, method, params, sessionId })); });
for (const file of readdirSync(dir).filter((f) => f.endsWith('.html'))) {
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, width: 390, height: 844 });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, sessionId);
  await send('Page.navigate', { url: 'file://' + dir + '/' + file }, sessionId); await sleep(700);
  const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  if (!shot.data) { console.log(file, JSON.stringify(shot)); continue; }
  const { data } = shot;
  writeFileSync(out + '/' + file.replace('.html', '.png'), Buffer.from(data, 'base64'));
}
chrome.kill(); process.exit(0);

