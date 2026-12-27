import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { assemblePublicSite, demoPath, demoRoutes, noticeHtml, privacyPath } from '../scripts/assemble-public-site.mjs';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
const finished = '<html><head><meta http-equiv="Content-Security-Policy" content="x"></head><body><script src="/focusflow/a.js" data-butino-public-offline defer></script></body></html>';

async function site(t, extra = {}) {
  const root = await mkdtemp(join(tmpdir(), 'butino-public-site-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const dist = join(root, 'dist'), out = join(root, 'out');
  await mkdir(join(dist, '_expo/static/js'), { recursive: true });
  for (const [path, text] of Object.entries({ 'index.html': finished, '_expo/static/js/entry.js': 'run()', 'metadata.json': '{}', ...extra })) {
    await writeFile(join(dist, path), text);
  }
  await assemblePublicSite(dist, out, await read('docs/aydinlatma-metni.md'));
  return { out, get: (path) => readFile(join(out, path), 'utf8') };
}

test('the public site keeps the demo address and gives every tab a file of its own', async (t) => {
  const { out, get } = await site(t);
  assert.equal(demoPath, '/focusflow/');
  const tabs = (await readdir(new URL('../src/app/(tabs)/', import.meta.url)))
    .map((name) => name.replace('.tsx', '')).filter((name) => name !== '_layout' && name !== 'index').sort();
  assert.deepEqual(demoRoutes, tabs);
  for (const path of ['index.html', ...tabs.flatMap((tab) => [`${tab}.html`, `${tab}/index.html`])]) {
    assert.equal(await get('focusflow/' + path), finished, path);
  }
  assert.equal(await get('.nojekyll'), '', 'GitHub Pages would leave out _expo without it');
  assert.match(await get('404.html'), /href="\/focusflow\/"/);
  assert.match(await get('index.html'), /url=\/focusflow\/"/);
  assert.deepEqual((await readdir(out)).sort(), ['.nojekyll', '404.html', 'README.md', 'butino', 'focusflow', 'index.html']);
  assert.ok(!(await readdir(join(out, 'focusflow'))).includes('metadata.json'));
});

test('the privacy page says everything the notice says, in both languages', async (t) => {
  const { get } = await site(t);
  const html = await get(privacyPath.slice(1) + 'index.html');
  const plain = (text) => text.replace(/\s+/g, ' ').trim();
  const shown = plain(html.slice(html.indexOf('<section')).replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&')).replace(/ (?=[.,;:)’'])/g, '').replace(/\( /g, '(');
  const written = plain((await read('docs/aydinlatma-metni.md')).replace(/^---$/m, '').replace(/^(?:#+|-) /gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*/g, ''));
  assert.equal(shown, written);
  assert.match(html, /<section lang="tr">[\s\S]*<section lang="en">/);
  assert.match(html, /id="butino-privacy-notice"/);
  assert.match(html, /href="mailto:Butinnooo@gmail\.com"/);
  assert.doesNotMatch(html, /<script/);
});

test('the notice page refuses what it cannot show', () => {
  const pair = (text) => `# A\n\n${text}\n\n---\n\n# B\n\nb`;
  assert.throws(() => noticeHtml(pair('[x](docs/a.md)')), /full addresses/);
  assert.throws(() => noticeHtml(pair('| a | b |')), /Unknown block/);
  assert.throws(() => noticeHtml(pair('`code`')), /cannot show/);
  assert.throws(() => noticeHtml('# only one'), /Turkish/);
  assert.match(noticeHtml(pair('<b>5 & 6</b>')), /&lt;b&gt;5 &amp; 6&lt;\/b&gt;/);
});

test('source files, source maps and unfinished exports never reach the public site', async (t) => {
  await assert.rejects(site(t, { 'App.tsx': 'x' }), /Not a file of the built site/);
  await assert.rejects(site(t, { '.env': 'x' }), /Not a file of the built site/);
  await assert.rejects(site(t, { 'entry.js.map': '{}' }), /Not a file of the built site/);
  await assert.rejects(site(t, { 'entry.js': 'x\n//# sourceMappingURL=entry.js.map' }), /source map/);
  await assert.rejects(site(t, { 'index.html': '<html></html>' }), /not finished/);
});

test('the web build only makes the files: this private repository publishes no site of its own', async () => {
  const workflow = await read('.github/workflows/deploy-web.yml');
  assert.doesNotMatch(workflow, /deploy-pages|configure-pages|upload-pages-artifact|pages: write|id-token|\$\{\{\s*secrets\./);
  assert.match(workflow, /include-hidden-files: true/);
});

test('nothing in the project still offers it under the MIT License', async () => {
  assert.match(await read('LICENSE'), /Tüm hakları saklıdır[\s\S]*All rights reserved/);
  const pkg = JSON.parse(await read('package.json'));
  assert.deepEqual([pkg.license, pkg.private], ['UNLICENSED', true]);
  for (const path of ['README.md', 'README.en.md', 'CONTRIBUTING.md']) {
    assert.doesNotMatch(await read(path), /open[- ]source|açık kaynak|\bMIT\b/i, path);
  }
});
