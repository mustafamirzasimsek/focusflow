import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {
  addLaunchShell, launchAttribute, launchDefault, launchId, launchScript, launchScriptName, launchSettingsKey, launchThemes,
} from '../scripts/add-launch-shell.mjs';
import { hardenPublicHtml } from '../scripts/harden-public-web.mjs';
import { preparePublicOffline } from '../scripts/prepare-public-offline.mjs';
import { THEME_MODES } from '../src/types/todo.ts';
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

test('its one script is a file of this site, and the page passes the policy in both orders', () => {
  const scripts = [...page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 2);
  // Not deferred, in the head and ahead of the picture: the theme is known before anything is drawn.
  assert.equal(scripts[0][0], `<script src="/focusflow/${launchScriptName}"></script>`);
  assert.ok(page.indexOf(scripts[0][0]) < page.indexOf('</head>'));
  assert.ok(scripts.every(([, , inline]) => inline === ''));
  assert.match(launchScriptName, /^butino-launch-[0-9a-f]{24}\.js$/);
  assert.doesNotMatch(page, /\son[a-z]+\s*=|javascript:|url\(|@import/i);
  assert.match(hardenPublicHtml(page), /script-src 'self'/);
  assert.match(addLaunchShell(hardenPublicHtml(html)), /script-src 'self'/);
});

test('a site at the root finds the file beside its page', () => {
  assert.ok(addLaunchShell(html.replaceAll('/focusflow/', '/')).includes(`<script src="/${launchScriptName}"></script>`));
  assert.throws(() => addLaunchShell(html.replace(/<script.*<\/script>/, '')), /Expo scripts/);
});

test('it leaves by itself when the app never starts, and never hides the no-script message', () => {
  // A minute: on a slow line the app may still be downloading long after fifteen seconds.
  assert.match(page, /animation:butino-launch-end 1ms linear 60s forwards/);
  assert.match(page, /@keyframes butino-launch-end\{to\{opacity:0;visibility:hidden\}\}/);
  assert.match(page, /<noscript><style>#butino-launch\{display:none\}<\/style><\/noscript>/);
});

test('every theme has its own picture, and the default one needs no script', async () => {
  assert.deepEqual(Object.keys(launchThemes).sort(), [...THEME_MODES].sort());
  assert.equal(launchDefault, 'klasik');
  const tokens = await readFile(new URL('../src/theme/tokens.ts', import.meta.url), 'utf8');
  for (const mode of THEME_MODES) {
    const { page: ground, ...plates } = launchThemes[mode];
    const block = page.match(new RegExp(`html\\[${launchAttribute}="${mode}"\\]\\{([^}]*)\\}`))?.[1];
    assert.ok(block, mode);
    // The ground is the app's own page colour in that theme, so opening changes nothing behind the picture.
    assert.ok(tokens.includes(`bg: '${ground}'`), mode);
    assert.ok(block.includes(`--launch-page:${ground};`), mode);
    for (const [name, tone] of Object.entries(plates)) {
      assert.match(tone, /^#[0-9A-F]{6}$/, `${mode} ${name}`);
      assert.ok(block.includes(`--launch-${name}:${tone};`), `${mode} ${name}`);
    }
    assert.notEqual(plates.face, ground, mode);
    assert.match(block, /color-scheme:(light|dark)$/, mode);
  }
  assert.match(page, new RegExp(`\\nhtml\\{--launch-page:${launchThemes.klasik.page};[^}]*background:var\\(--launch-page\\)\\}`));
  // The app never asks for the system's scheme, so the picture must not either.
  assert.doesNotMatch(page + launchScript, /prefers-color-scheme|matchMedia/);
});

test('the picture wears the saved theme, and the default one when nothing useful is saved', async () => {
  const storage = await readFile(new URL('../src/storage/todoStorage.ts', import.meta.url), 'utf8');
  assert.ok(storage.includes(`SETTINGS_STORAGE_KEY = '${launchSettingsKey}'`));
  const open = (browser, bar = true) => {
    const worn = {};
    const meta = { setAttribute: (name, value) => { worn[name] = value; } };
    browser.document = { documentElement: { setAttribute: (name, value) => { worn[name] = value; } }, querySelector: () => (bar ? meta : null) };
    vm.runInNewContext(launchScript, browser);
    return worn;
  };
  const saved = (raw) => ({ localStorage: { getItem: (key) => { assert.equal(key, launchSettingsKey); return raw; } } });
  for (const mode of THEME_MODES) {
    assert.deepEqual(open(saved(JSON.stringify({ themeMode: mode, language: 'tr' }))), { [launchAttribute]: mode, content: launchThemes[mode].page });
  }
  const unchanged = { [launchAttribute]: launchDefault, content: launchThemes[launchDefault].page };
  for (const raw of [null, '', '{', 'null', '5', '{}', '{"themeMode":7}', '{"themeMode":"neon"}', '{"themeMode":"toString"}', '{"themeMode":"__proto__"}']) {
    assert.deepEqual(open(saved(raw)), unchanged, String(raw));
  }
  // Storage can be closed altogether, and a page may have no colour for the browser's bar.
  assert.deepEqual(open({ get localStorage() { throw new Error('denied'); } }), unchanged);
  assert.deepEqual(open({}, false), { [launchAttribute]: launchDefault });
});

test("the browser's own bar starts in the default ground, whether or not the page named a colour", () => {
  const bar = `<meta name="theme-color" content="${launchThemes[launchDefault].page}">`;
  assert.equal(page.split('name="theme-color"').length, 2);
  assert.ok(page.includes(bar) && page.indexOf(bar) < page.indexOf(launchScriptName));
  const named = addLaunchShell(html.replace('</head>', '<meta name="theme-color" content="#FFFFFF"></head>'));
  assert.equal(named.split('name="theme-color"').length, 2);
  assert.ok(named.includes(bar));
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
  assert.equal(await readFile(join(dir, launchScriptName), 'utf8'), launchScript);
  // The offline worker checks the page that holds the picture.
  await preparePublicOffline(dir, 'github-pages');
  const saved = new Map(JSON.parse((await readFile(join(dir, 'butino-sw.js'), 'utf8')).match(/const urls = new Map\((\[.*\])\);/)[1]));
  const final = await readFile(index, 'utf8');
  assert.ok(final.includes(`id="${launchId}"`));
  assert.equal(saved.get('/focusflow/'), createHash('sha256').update(final).digest('hex'));
  // The picture's file is kept on the device as well: without a connection the page opens in the saved theme.
  assert.equal(saved.get('/focusflow/' + launchScriptName), createHash('sha256').update(launchScript).digest('hex'));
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
