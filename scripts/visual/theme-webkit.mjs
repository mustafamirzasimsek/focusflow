// The same change in WebKit, the engine of iPhone browsers. Playwright lives in the runner's temp folder only.
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
const [dist, out, tools, seedFile] = process.argv.slice(2);
const { webkit } = createRequire(join(tools, 'x.js'))('playwright');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.ico': 'image/x-icon' };
createServer(async (req, res) => { const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  for (const f of [join(dist, path), join(dist, 'index.html')]) try { const b = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); return res.end(b); } catch {}
  res.writeHead(404); res.end(); }).listen(8138);
await mkdir(out, { recursive: true });
const seeds = JSON.parse(await readFile(seedFile, 'utf8'));
const browser = await webkit.launch();
console.log('webkit', browser.version());
for (const [name, script] of Object.entries(seeds)) try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', recordVideo: { dir: join(out, 'video-' + name), size: { width: 390, height: 844 } } });
  await ctx.addInitScript(script);
  const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('pageerror', name, String(e).slice(0, 300)));
  await page.goto('http://127.0.0.1:8138/'); await page.waitForTimeout(3500);
  await page.locator('[aria-label^="Odak sekmesi"]').first().tap(); await page.waitForTimeout(1500);
  console.log('vt', await page.evaluate(() => typeof document.startViewTransition));
  const button = page.locator('[data-testid^="tab-pane-"]:not([aria-hidden="true"]) [aria-label^="Temay"]').first();
  for (const way of ['warm', 'warm2', 'go', 'back', 'fast']) {
    await page.screenshot({ path: join(out, `A-${name}-${way}.png`) });
    await page.evaluate(() => { window.__tl.length = 0; }); await page.waitForTimeout(700);
    await button.tap(); if (way === 'fast') { await page.waitForTimeout(90); await button.tap(); await page.waitForTimeout(90); await button.tap(); } await page.waitForTimeout(2200);
    console.log(name, way, JSON.stringify(await page.evaluate(() => window.__tl)).slice(0, 2400));
    await page.screenshot({ path: join(out, `B-${name}-${way}.png`) });
  }
  await ctx.close();
} catch (e) { console.log('webkit-failed', name, String(e).slice(0, 500)); }
await browser.close(); process.exit(0);
