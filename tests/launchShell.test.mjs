import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { addLaunchShell, launchColors, launchId } from '../scripts/add-launch-shell.mjs';
import { hardenPublicHtml } from '../scripts/harden-public-web.mjs';
import { preparePublicOffline } from '../scripts/prepare-public-offline.mjs';
import { dismissLaunchShell, LAUNCH_FADE_MS, LAUNCH_SHELL_ID } from '../src/utils/launchShell.ts';

const html = '<!doctype html><html lang="en"><head><title>Butino</title></head><body><noscript>JavaScript</noscript><div id="root"></div><script src="/focusflow/_expo/static/js/web/entry.js" defer></script></body></html>';
const page = addLaunchShell(html);

test('the picture stands beside the empty app root and is out of reach', () => {
  assert.match(page, new RegExp(`<div id="root"></div>\\s*<div id="${launchId}" aria-hidden="true">`));
  assert.match(page, /pointer-events:none/);
  assert.equal(page.match(/class="card"/g).length, 3);
  assert.match(page, /class="head"[\s\S]*class="dock"/);
  assert.doesNotMatch(page.slice(page.indexOf(`<div id="${launchId}"`), page.indexOf('<script')), /tabindex|href=|<a\b|<button|<input/i);
});

test('it needs no script and passes the page policy in both orders', () => {
  assert.equal(page.match(/<script\b/g).length, 1);
  assert.doesNotMatch(page, /\son[a-z]+\s*=|javascript:|url\(|@import/i);
  assert.match(hardenPublicHtml(page), /script-src 'self'/);
  assert.match(addLaunchShell(hardenPublicHtml(html)), /script-src 'self'/);
});

test('it leaves by itself when the app never starts, and never hides the no-script message', () => {
  assert.match(page, /animation:butino-launch-end 1ms linear 15s forwards/);
  assert.match(page, /@keyframes butino-launch-end\{to\{opacity:0;visibility:hidden\}\}/);
  assert.match(page, /<noscript><style>#butino-launch\{display:none\}<\/style><\/noscript>/);
});

test('its colours are those of the default theme and its dark counterpart', async () => {
  const source = await readFile(new URL('../src/theme/tokens.ts', import.meta.url), 'utf8');
  const plain = stripTypeScriptTypes(source.replace(/import \{ Platform,[^\n]*\n/, 'const Platform = { select: (v) => v.default, OS: "web" };\n'));
  const { PALETTES } = await import('data:text/javascript;base64,' + Buffer.from(plain).toString('base64'));
  const settings = await readFile(new URL('../src/storage/todoStorage.ts', import.meta.url), 'utf8');
  assert.match(settings, /DEFAULT_SETTINGS[^}]*themeMode: 'klasik'/);
  const { klasik, bios } = PALETTES;
  assert.deepEqual(launchColors.light, { page: klasik.bg, face: klasik.surfaceSecondary, mark: klasik.surfaceAlt, dock: klasik.bgSecondary });
  assert.deepEqual(launchColors.dark, { page: bios.bg, face: bios.surfaceAlt, mark: bios.surfaceSecondary, dock: bios.bgSecondary });
  assert.match(page, new RegExp(`prefers-color-scheme:dark\\)\\{html\\{background:${bios.bg}\\}`));
});

test('running the step twice, or on an unexpected page, stops the build', async (t) => {
  assert.throws(() => addLaunchShell(page), /already has/);
  assert.throws(() => addLaunchShell(html.replace('<div id="root"></div>', '<div id="root"><p>x</p></div>')), /empty app root/);
  assert.throws(() => addLaunchShell(html.replace('</head>', '')), /Missing head/);

  const dir = await mkdtemp(join(tmpdir(), 'butino-launch-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const script = fileURLToPath(new URL('../scripts/add-launch-shell.mjs', import.meta.url));
  for (const path of ['_expo/static/js/web', 'assets']) await mkdir(join(dir, path), { recursive: true });
  await writeFile(join(dir, '_expo/static/js/web/entry.js'), '0');
  const index = join(dir, 'index.html');
  await writeFile(index, html);
  assert.equal(spawnSync(process.execPath, [script, dir]).status, 0);
  assert.notEqual(spawnSync(process.execPath, [script, dir]).status, 0);
  // The offline worker checks the page that holds the picture.
  await preparePublicOffline(dir, 'github-pages');
  const saved = new Map(JSON.parse((await readFile(join(dir, 'butino-sw.js'), 'utf8')).match(/const urls = new Map\((\[.*\])\);/)[1]));
  const final = await readFile(index, 'utf8');
  assert.ok(final.includes(`id="${launchId}"`));
  assert.equal(saved.get('/focusflow/'), createHash('sha256').update(final).digest('hex'));
});

test('the app fades the picture once and removes it, at once with reduced motion', async () => {
  assert.equal(LAUNCH_SHELL_ID, launchId);
  const picture = () => {
    const calls = { faded: 0, removed: 0 };
    const shell = { dataset: {}, animate: (_frames, { duration }) => { assert.equal(duration, LAUNCH_FADE_MS); calls.faded += 1; }, remove: () => { calls.removed += 1; } };
    return { calls, document: { getElementById: (id) => (id === launchId ? shell : null) } };
  };
  const still = picture();
  dismissLaunchShell(true, still.document);
  assert.deepEqual(still.calls, { faded: 0, removed: 1 });
  const moving = picture();
  dismissLaunchShell(false, moving.document);
  dismissLaunchShell(false, moving.document);
  assert.deepEqual(moving.calls, { faded: 1, removed: 0 });
  await new Promise((resolve) => setTimeout(resolve, LAUNCH_FADE_MS + 80));
  assert.deepEqual(moving.calls, { faded: 1, removed: 1 });
  // Phones and the development page have no picture.
  dismissLaunchShell(false);
  dismissLaunchShell(false, { getElementById: () => null });
  const layout = await readFile(new URL('../src/app/_layout.tsx', import.meta.url), 'utf8');
  assert.match(layout, /useLayoutEffect\(\(\) => \{\s*if \(ready\) dismissLaunchShell\(reducedMotion\);/);
});
