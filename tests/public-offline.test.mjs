import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { addHomeScreenMetadata } from '../scripts/add-home-screen-icon.mjs';
import { hardenPublicHtml } from '../scripts/harden-public-web.mjs';
import { preparePublicOffline } from '../scripts/prepare-public-offline.mjs';

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'butino-public-offline-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const html = '<body><script src="/focusflow/_expo/static/chunk.js"></script></body>';
  for (const path of ['pomodoro', 'countdown', 'profile', '_expo/static', 'assets']) {
    await mkdir(join(dir, path), { recursive: true });
  }
  for (const path of ['index.html', 'pomodoro/index.html', 'countdown/index.html', 'profile/index.html']) {
    await writeFile(join(dir, path), html);
  }
  await writeFile(join(dir, '_expo/static/chunk.js'), 'console.log("static")');
  await writeFile(join(dir, 'assets/private.json'), 'never cached');
  return dir;
}

function run(worker, origin, root, overrides = {}) {
  const handlers = {};
  vm.runInNewContext(worker, { URL, self: {
    location: { href: origin + root + 'butino-sw.js', origin },
    registration: { scope: origin + root },
    addEventListener: (event, callback) => { handlers[event] = callback; },
  }, fetch: async () => null, caches: { open: async () => ({ match: async () => null }) }, ...overrides });
  return handlers;
}

test('offline is omitted by default; generated worker rejects a private origin and wrong scope', async (t) => {
  const dir = await fixture(t);
  await assert.rejects(preparePublicOffline(dir), /Explicit offline target/);
  await assert.rejects(readFile(join(dir, 'butino-sw.js')), { code: 'ENOENT' });
  await preparePublicOffline(dir, 'github-pages');
  const worker = await readFile(join(dir, 'butino-sw.js'), 'utf8');
  assert.deepEqual(run(worker, 'https://private.site', '/focusflow/'), {});
  assert.deepEqual(run(worker, 'http://localhost:1234', '/focusflow/'), {});
  assert.deepEqual(run(worker, 'https://mustafamirzasimsek.github.io', '/'), {});
  const handlers = run(worker, 'https://mustafamirzasimsek.github.io', '/focusflow/');
  assert.equal(typeof handlers.fetch, 'function');
});

test('worker handles exact public shell and assets only, ignoring auth/query/API/private requests', async (t) => {
  const dir = await fixture(t);
  await preparePublicOffline(dir, 'local');
  const origin = 'http://127.0.0.1:1234';
  const workers = run(await readFile(join(dir, 'butino-sw.js'), 'utf8'), origin, '/focusflow/');
  const engaged = (path, mode = 'navigate', opt = {}) => {
    let intercepted = false;
    workers.fetch({
      request: { method: 'GET', mode, headers: new Headers(), url: new URL(path, origin).href, ...opt },
      respondWith: () => { intercepted = true; },
    });
    return intercepted;
  };
  assert.equal(engaged('/focusflow/'), true);
  assert.equal(engaged('/focusflow/profile'), true);
  assert.equal(engaged('/focusflow/_expo/static/chunk.js', 'cors'), true);
  assert.equal(engaged('/focusflow/_expo/static/chunk.js'), false);
  assert.equal(engaged('/focusflow/?code=test'), false);
  assert.equal(engaged('/focusflow/#access_token=test'), false);
  assert.equal(engaged('/focusflow/', 'navigate', { headers: new Headers({ Authorization: 'test' }) }), false);
  assert.equal(engaged('/focusflow/', 'navigate', { method: 'POST' }), false);
  assert.equal(engaged('/focusflow/api/records', 'cors'), false);
  assert.equal(engaged('https://auth.test/rest/v1/todos', 'cors'), false);
  assert.equal(engaged('/focusflow/assets/private.json', 'cors'), false);
});

async function lifecycle(t, replacePath = '') {
  const dir = await fixture(t);
  await preparePublicOffline(dir, 'local');
  const origin = 'http://127.0.0.1:1234';
  const older = 'butino-public-offline:local:/focusflow:older';
  const unrelated = 'unrelated-preview-cache';
  const namespaces = new Map([[older, new Map()], [unrelated, new Map()]]);
  const requests = [];
  const storage = {
    async keys() { return [...namespaces.keys()]; },
    async delete(name) { return namespaces.delete(name); },
    async open(name) {
      if (!namespaces.has(name)) namespaces.set(name, new Map());
      const ns = namespaces.get(name);
      return { async put(key, value) { ns.set(key, value); }, async match(key) { return ns.get(key); } };
    },
  };
  const fetch = async (input, options) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    if (!options) throw new Error('Example application server unavailable');
    requests.push([url.pathname, options.credentials, options.redirect]);
    const suffix = url.pathname.slice('/focusflow/'.length);
    const file = suffix === '' || suffix.endsWith('/') ? suffix + 'index.html' : suffix;
    const body = file === replacePath ? 'unexpected artifact' : await readFile(join(dir, file));
    return new Response(body);
  };
  const source = await readFile(join(dir, 'butino-sw.js'), 'utf8');
  const handlers = run(source, origin, '/focusflow/', { crypto: webcrypto, caches: storage, fetch });
  const wait = (type) => {
    let promise;
    handlers[type]({ waitUntil(result) { promise = result; } });
    return promise;
  };
  return { handlers, namespaces, older, unrelated, requests, origin, wait, dir };
}

test('install uses anonymous hash-verified files; a new offline visit gets the exact expected page', async (t) => {
  const state = await lifecycle(t);
  await state.wait('install');
  assert.equal(state.namespaces.size, 3);
  assert(state.requests.length >= 5);
  assert(state.requests.every(([, credentials, redirect]) => credentials === 'omit' && redirect === 'error'));
  let result;
  state.handlers.fetch({
    request: { url: state.origin + '/focusflow/profile/', method: 'GET', mode: 'navigate', headers: new Headers() },
    respondWith(response) { result = response; },
  });
  assert(result);
  const page = await (await result).text();
  assert.equal(page, await readFile(join(state.dir, 'profile/index.html'), 'utf8'));
});

test('failed new offline installation leaves the existing version and unrelated cache intact', async (t) => {
  const state = await lifecycle(t, '_expo/static/chunk.js');
  await assert.rejects(state.wait('install'), /does not match the public build/);
  assert.deepEqual([...state.namespaces.keys()].sort(), [state.older, state.unrelated].sort());
});

/** The registration script a prepared page points to, run against a pretend browser. */
async function register(dir, href, { waiting = null, readyState = 'complete', events = {}, waits = [] } = {}) {
  const page = await readFile(join(dir, 'index.html'), 'utf8');
  const [, src] = page.match(/<script src="\/focusflow\/(butino-offline-[^"]+\.js)"/);
  const calls = [];
  const registration = { waiting, addEventListener() {} };
  vm.runInNewContext(await readFile(join(dir, src), 'utf8'), {
    URL, location: { href }, document: { readyState },
    addEventListener: (event, callback) => { events[event] = callback; },
    setTimeout: (callback, ms) => { waits.push(ms); callback(); },
    navigator: { serviceWorker: { register: async (...args) => { calls.push(args); return registration; } } },
  });
  await new Promise(setImmediate);
  return calls;
}

test('the published page keeps its script policy and still turns offline use on', async (t) => {
  const dir = await fixture(t);
  const index = join(dir, 'index.html');
  // The same order as the deploy: policy, home screen icon, then offline.
  const html = (await readFile(index, 'utf8')).replace('<body>', '<head></head><body>');
  const guarded = addHomeScreenMetadata(hardenPublicHtml(html));
  await writeFile(index, guarded);
  await preparePublicOffline(dir, 'github-pages');

  const page = await readFile(index, 'utf8');
  const policy = (text) => text.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.equal(policy(page), policy(guarded));
  for (const [tag, body] of page.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
    assert.match(tag, /^<script[^>]* src="\/focusflow\/[\w./-]+\.js"/, 'script-src self only runs files from this site');
    assert.equal(body, '');
  }
  const calls = await register(dir, 'https://mustafamirzasimsek.github.io/focusflow/');
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], '/focusflow/butino-sw.js');
  assert.deepEqual(await register(dir, 'https://mustafamirzasimsek.github.io/focusflow/?code=x'), []);
  assert.deepEqual(await register(dir, 'https://private.site/focusflow/'), []);
});

test('offline files are fetched after the page has opened, not while it is opening', async (t) => {
  const dir = await fixture(t);
  await preparePublicOffline(dir, 'github-pages');
  const events = {}, waits = [];
  const calls = await register(dir, 'https://mustafamirzasimsek.github.io/focusflow/', { readyState: 'interactive', events, waits });
  assert.deepEqual([calls.length, waits.length], [0, 0]);
  events.load();
  assert.equal(calls.length, 1);
  assert.deepEqual(waits, [3000]);
});

test('the deploy prepares offline use on the final page, before the fallback copy is made', async () => {
  const deploy = await readFile(new URL('../.github/workflows/deploy-web.yml', import.meta.url), 'utf8');
  const steps = ['harden-public-web.mjs dist/index.html', 'add-home-screen-icon.mjs dist',
    'preload-first-fonts.mjs dist', 'add-launch-shell.mjs dist', 'prepare-public-offline.mjs github-pages dist', 'cp dist/index.html dist/404.html'].map((step) => deploy.indexOf(step));
  assert.ok(steps.every((at) => at > 0), String(steps));
  assert.deepEqual([...steps].sort((a, b) => a - b), steps);
});

test('an online visit asks the server for the page instead of trusting a stored copy', async (t) => {
  // GitHub Pages lets browsers keep a page for ten minutes. An old page would ask for files the new release removed.
  const dir = await fixture(t);
  await preparePublicOffline(dir, 'local');
  const asked = [];
  const origin = 'http://127.0.0.1:1234';
  const { fetch: visit } = run(await readFile(join(dir, 'butino-sw.js'), 'utf8'), origin, '/focusflow/', {
    fetch: async (request, options) => { asked.push(options?.cache); return new Response('new page'); },
  });
  let result;
  visit({ request: { url: origin + '/focusflow/', method: 'GET', mode: 'navigate', headers: new Headers() }, respondWith(value) { result = value; } });
  assert.equal(await (await result).text(), 'new page');
  assert.deepEqual(asked, ['no-cache']);
});

test('a new release takes over at once only when no other window is open', async (t) => {
  const dir = await fixture(t);
  await preparePublicOffline(dir, 'local');
  const source = await readFile(join(dir, 'butino-sw.js'), 'utf8');
  const page = 'http://127.0.0.1:1234/focusflow/', neighbour = 'http://127.0.0.1:1234/another-site/';
  const messages = [];
  await register(dir, page, { waiting: { postMessage: (value) => messages.push(value) } });
  assert.equal(messages.length, 1);
  for (const [windows, data, expected] of [
    [[page], messages[0], 1], [[page, neighbour], messages[0], 1], [[page, page + 'profile'], messages[0], 0],
    // A page from another release has no say.
    [[page], messages[0] + '0', 0],
  ]) {
    let skipped = 0, work;
    const handlers = {};
    const origin = 'http://127.0.0.1:1234';
    vm.runInNewContext(source, { URL, caches: {}, fetch: async () => null, self: {
      location: { href: origin + '/focusflow/butino-sw.js', origin }, registration: { scope: origin + '/focusflow/' },
      clients: { matchAll: async () => windows.map((url) => ({ url })) }, skipWaiting: async () => { skipped += 1; },
      addEventListener: (event, callback) => { handlers[event] = callback; },
    } });
    handlers.message({ data, waitUntil(value) { work = value; } });
    await work;
    assert.equal(skipped, expected);
  }
});
