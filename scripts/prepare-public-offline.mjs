// Run after Expo export, on an anonymous/static Pages artifact only.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const scope = '/focusflow/';
const publicOrigin = 'https://mustafamirzasimsek.github.io';
const localOrigins = ['http://localhost', 'http://127.0.0.1'];
const htmlPaths = [
  'index.html', 'pomodoro/index.html', 'countdown/index.html', 'profile/index.html',
];

const installDelayMs = 3000;

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function regularFiles(dir, prefix) {
  const children = await readdir(join(dir, prefix), { withFileTypes: true });
  const results = [];
  for (const item of children) {
    const path = prefix + '/' + item.name;
    if (item.isDirectory()) results.push(...await regularFiles(dir, path));
    else if (item.isFile()) results.push(path);
  }
  return results;
}

export async function preparePublicOffline(dir, mode) {
  if (mode !== 'github-pages' && mode !== 'local') throw new Error('Explicit offline target required: github-pages or local');
  const guard = mode === 'github-pages'
    ? `url.origin === ${JSON.stringify(publicOrigin)}`
    : `${JSON.stringify(localOrigins)}.includes(url.protocol + '//' + url.hostname)`;
  const htmlFiles = [];
  for (const name of htmlPaths) {
    try {
      htmlFiles.push([name, await readFile(join(dir, name), 'utf8')]);
    } catch (error) {
      if (name === 'index.html' || error.code !== 'ENOENT') throw error;
    }
  }
  if (htmlFiles.some(([, content]) => !content.includes('</body>')
    || !content.includes('"/focusflow/_expo/')
    || content.includes('data-butino-public-offline'))) {
    throw new Error('Expected fresh Expo Pages export with /focusflow base URL');
  }
  const assets = [
    ...await regularFiles(dir, '_expo/static'),
    ...await regularFiles(dir, 'assets'),
  ].filter((path) => /\/[a-zA-Z0-9_@.+-]+\.(?:js|css|woff2?|ttf|otf|png|jpe?g|webp|gif|avif|svg|ico|wav|mp3|ogg|m4a)$/i.test(path))
    .sort();
  if (!assets.some((asset) => asset.endsWith('.js'))) throw new Error('No Expo JavaScript artifacts found');
  const entries = await Promise.all(assets.map(async (name) => [
    scope + name,
    digest(await readFile(join(dir, name))),
  ]));
  // The launch picture's own file stands beside the page and is named after what it holds.
  const launchFiles = new Set(htmlFiles.flatMap(([, content]) =>
    [...content.matchAll(/<script\b[^>]*\bsrc="\/focusflow\/(butino-launch-[0-9a-f]+\.js)"/g)].map(([, name]) => name)));
  for (const name of launchFiles) entries.push([scope + name, digest(await readFile(join(dir, name)))]);
  const takeOver = 'butino-take-over:' + digest(JSON.stringify(entries)).slice(0, 24);
  // A file of its own, since the page's security policy runs no inline script.
  const installSource = `(() => {
  const url = new URL(location.href);
  if (!(${guard}) || !url.pathname.startsWith(${JSON.stringify(scope)})
    || url.search || url.hash || !('serviceWorker' in navigator)) return;
  const register = () => navigator.serviceWorker.register(${JSON.stringify(scope + 'butino-sw.js')}, {
    scope: ${JSON.stringify(scope)}, updateViaCache: 'none'
  }).then((registration) => {
    // This page came from the new release, so its worker need not wait for the window to close.
    const takeOver = () => registration.waiting?.postMessage(${JSON.stringify(takeOver)});
    const watch = () => registration.installing?.addEventListener('statechange', takeOver);
    registration.addEventListener('updatefound', watch);
    watch();
    takeOver();
  }).catch(() => {});
  // Installing downloads the whole app once more. On a slow phone the first screen gets the line to itself.
  const later = () => setTimeout(register, ${installDelayMs});
  if (document.readyState === 'complete') later();
  else addEventListener('load', later, { once: true });
})();
`;
  const installName = `butino-offline-${digest(installSource).slice(0, 24)}.js`;
  await writeFile(join(dir, installName), installSource);
  entries.push([scope + installName, digest(installSource)]);
  for (const [path, content] of htmlFiles) {
    const output = content.replace('</body>',
      `<script src="${scope + installName}" data-butino-public-offline defer></script></body>`);
    await writeFile(join(dir, path), output);
    entries.push([scope + path.replace(/index\.html$/, ''), digest(output)]);
  }

  try {
    entries.push([scope + 'favicon.ico', digest(await readFile(join(dir, 'favicon.ico')))]);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const manifest = JSON.stringify(entries);
  const worker = `
'use strict';
const urls = new Map(${manifest});
const cachePrefix = 'butino-public-offline:${mode}:/focusflow:';
const cacheName = cachePrefix + 'BUILD_GENERATION';
const origin = self.location.origin;
const url = new URL(self.location.href);
const enabled = (${guard}) &&
  self.registration.scope === new URL(${JSON.stringify(scope)}, origin).href;
const htmlRoutes = new Set(${JSON.stringify(htmlPaths.map((path) => scope + path.replace(/index\.html$/, '')))});
const aliases = new Map([...htmlRoutes].flatMap((route) => [
  [route + 'index.html', route], [route.slice(0, -1), route],
]));
if (enabled) {
  self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
      // Cache only anonymous responses with an exact match to the build artifact.
      // No auth-dependent API responses, redirect targets, or arbitrary pages.
      const cache = await caches.open(cacheName);
      try {
        const stage = async ([path, expected]) => {
          const key = new URL(path, origin).href;
          const response = await fetch(key, { credentials: 'omit', cache: 'reload', redirect: 'error' });
          if (!response.ok) throw new Error('Offline asset unavailable: ' + path);
          const sha = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
          const actual = Array.from(new Uint8Array(sha), (byte) => byte.toString(16).padStart(2, '0')).join('');
          if (actual !== expected) throw new Error('Offline asset does not match the public build: ' + path);
          await cache.put(key, response);
        };
        const entries = [...urls];
        for (let start = 0; start < entries.length; start += 6) {
          const results = await Promise.allSettled(entries.slice(start, start + 6).map(stage));
          const failed = results.find((result) => result.status === 'rejected');
          if (failed) throw failed.reason;
        }
      } catch (error) {
        await caches.delete(cacheName);
        throw error;
      }
    })());
  });
  self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
        .map((name) => caches.delete(name)));
      await self.clients.claim();
    })());
  });
  self.addEventListener('message', (event) => {
    // Another window may still run the previous release and need its files.
    if (event.data !== ${JSON.stringify(takeOver)}) return;
    event.waitUntil((async () => {
      const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
        .filter((client) => new URL(client.url).pathname.startsWith(${JSON.stringify(scope)}));
      if (open.length < 2) await self.skipWaiting();
    })());
  });
  self.addEventListener('fetch', (event) => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== origin || url.search || url.hash ||
        request.headers.has('Authorization') || request.headers.has('Range')) return;
    const path = aliases.get(url.pathname) || url.pathname;
    const isNavigation = request.mode === 'navigate';
    if (isNavigation !== htmlRoutes.has(path) || (!isNavigation && !urls.has(path))) return;
    // Expo's single-output mode uses the same static shell for all four known tabs.
    const cachePath = urls.has(path) ? path : ${JSON.stringify(scope)};
    const saved = async () => (await caches.open(cacheName)).match(new URL(cachePath, origin).href);
    // HTML first asks the server, so public updates and server errors are visible. A page the
    // browser stored earlier could point to files that the new release has removed.
    // Hashed static assets can use cache-first. No network response is added here.
    event.respondWith(isNavigation
      ? fetch(request, { cache: 'no-cache' }).catch(async (error) => (await saved()) || Promise.reject(error))
      : saved().then((cached) => cached || fetch(request)));
  });
}
`;
  await writeFile(join(dir, 'butino-sw.js'), worker.replace('BUILD_GENERATION', digest(worker).slice(0, 24)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await preparePublicOffline(resolve(process.argv[3] || 'dist'), process.argv[2]);
}
