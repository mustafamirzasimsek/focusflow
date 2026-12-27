import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { addPrivacyPage, noticeHtml, privacyPath } from '../scripts/add-privacy-page.mjs';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

async function site(t, extra = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'butino-privacy-page-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, '_expo/static/js'), { recursive: true });
  for (const [path, text] of Object.entries({ 'index.html': '<html></html>', '.nojekyll': '', '_expo/static/js/entry.js': 'run()', ...extra })) {
    await writeFile(join(dir, path), text);
  }
  await addPrivacyPage(dir, await read('docs/aydinlatma-metni.md'));
  return dir;
}

test('the privacy page says everything the notice says, in both languages', async (t) => {
  assert.equal(privacyPath, '/focusflow/aydinlatma-metni/');
  const html = await readFile(join(await site(t), 'aydinlatma-metni/index.html'), 'utf8');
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

test('source files and source maps never reach the open site', async (t) => {
  await assert.rejects(site(t, { 'App.tsx': 'x' }), /Not a file of the built site/);
  await assert.rejects(site(t, { '.env': 'x' }), /Not a file of the built site/);
  await assert.rejects(site(t, { 'entry.js.map': '{}' }), /Not a file of the built site/);
  await assert.rejects(site(t, { 'entry.js': 'x\n//# sourceMappingURL=entry.js.map' }), /source map/);
});

test('the deploy adds the privacy page and checks the files last, just before it hands them over', async () => {
  const deploy = await read('.github/workflows/deploy-web.yml');
  const steps = ['npx expo export', 'cp dist/index.html dist/404.html', 'add-privacy-page.mjs dist', 'upload-pages-artifact'].map((step) => deploy.indexOf(step));
  assert.ok(steps.every((at) => at > 0), String(steps));
  assert.deepEqual([...steps].sort((a, b) => a - b), steps);
});

test('nothing in the project still offers it under the MIT License', async () => {
  assert.match(await read('LICENSE'), /Tüm hakları saklıdır[\s\S]*All rights reserved/);
  const pkg = JSON.parse(await read('package.json'));
  assert.deepEqual([pkg.license, pkg.private], ['UNLICENSED', true]);
  for (const path of ['README.md', 'README.en.md', 'CONTRIBUTING.md']) {
    assert.doesNotMatch(await read(path), /open[- ]source|açık kaynak|\bMIT\b/i, path);
  }
});
