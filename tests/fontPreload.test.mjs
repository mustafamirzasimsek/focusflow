import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { addFontPreloads, firstFaces } from '../scripts/preload-first-fonts.mjs';
import { hardenPublicHtml } from '../scripts/harden-public-web.mjs';
import { preparePublicOffline } from '../scripts/prepare-public-offline.mjs';

const script = fileURLToPath(new URL('../scripts/preload-first-fonts.mjs', import.meta.url));
const html = '<html><head></head><body><div id="root"></div><script src="/focusflow/_expo/static/js/web/entry.js" defer></script>\n</body></html>';
const hash = (digit) => digit.repeat(32);
const files = [
  `assets/node_modules/@expo-google-fonts/pixelify-sans/700Bold/PixelifySans_700Bold.${hash('a')}.ttf`,
  `assets/node_modules/@expo-google-fonts/ibm-plex-mono/600SemiBold/IBMPlexMono_600SemiBold.${hash('b')}.ttf`,
  `assets/node_modules/@expo-google-fonts/ibm-plex-mono/700Bold/IBMPlexMono_700Bold.${hash('c')}.ttf`,
];

test('the page asks early for the fonts of the first screen, under the site path and after its scripts', () => {
  const page = addFontPreloads(html, files);
  const links = page.match(/<link[^>]+>/g);
  assert.equal(links.length, firstFaces.length);
  links.forEach((link, index) => {
    assert.ok(link.includes(`href="/focusflow/${files[index]}"`));
    // Without `crossorigin` the browser would download the font a second time.
    assert.match(link, /rel="preload" as="font" type="font\/ttf" crossorigin /);
    assert.match(link, /fetchpriority="low"/);
  });
  assert.ok(page.indexOf('entry.js') < page.indexOf('<link'));
  assert.doesNotMatch(page, /IBMPlexMono_700Bold/);
});

test('a changed export stops the build instead of preloading a wrong file', () => {
  assert.throws(() => addFontPreloads(html, files.slice(1)), /PixelifySans_700Bold, found 0/);
  assert.throws(() => addFontPreloads(html, [...files, files[0].replace(/a{32}/, hash('d'))]), /found 2/);
  assert.throws(() => addFontPreloads(html.replaceAll('/focusflow/', '/'), files), /base URL/);
  assert.throws(() => addFontPreloads(addFontPreloads(html, files), files), /already preloads/);
});

test('the preloaded faces are the ones the app waits for', async () => {
  const layout = await readFile(new URL('../src/app/_layout.tsx', import.meta.url), 'utf8');
  const block = layout.match(/const FIRST_FACES = \{([\s\S]*?)\};/)[1];
  assert.deepEqual([...block.matchAll(/^\s+(\w+):/gm)].map(([, face]) => face).sort(), [...firstFaces].sort());
});

test('the step runs once on a real folder and the offline worker checks the changed page', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'butino-fonts-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const file of ['_expo/static/js/web/entry.js', ...files]) {
    await mkdir(dirname(join(dir, file)), { recursive: true });
    await writeFile(join(dir, file), file);
  }
  const index = join(dir, 'index.html');
  await writeFile(index, hardenPublicHtml(html));
  execFileSync(process.execPath, [script, dir]);
  const again = spawnSync(process.execPath, [script, dir], { encoding: 'utf8' });
  assert.notEqual(again.status, 0);
  assert.match(again.stderr, /already preloads/);

  await preparePublicOffline(dir, 'github-pages');
  const worker = await readFile(join(dir, 'butino-sw.js'), 'utf8');
  const { createHash } = await import('node:crypto');
  const saved = new Map(JSON.parse(worker.match(/const urls = new Map\((\[.*\])\);/)[1]));
  const page = await readFile(index, 'utf8');
  assert.equal(saved.get('/focusflow/'), createHash('sha256').update(page).digest('hex'));
  for (const [, href] of page.matchAll(/<link rel="preload"[^>]* href="([^"]+)"/g)) assert.ok(saved.has(href), href);
});
