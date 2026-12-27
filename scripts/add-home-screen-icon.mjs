import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const base = '/focusflow/';
const assets = fileURLToPath(new URL('../assets/web-icons/', import.meta.url));
const images = ['apple-touch-icon.png', 'butino-icon-192.png', 'butino-icon-512.png', 'butino-icon-1024.png'];

export const butinoManifest = {
  id: base,
  name: 'Butino',
  short_name: 'Butino',
  start_url: base,
  scope: base,
  display: 'standalone',
  background_color: '#EAE7DF',
  theme_color: '#EAE7DF',
  icons: [
    { src: base + images[1], sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: base + images[2], sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ],
};

export function addHomeScreenMetadata(html) {
  if (!/<\/head>/i.test(html)) throw new Error('Missing head in the public web export.');
  if (/<link[^>]+rel=["'](?:manifest|apple-touch-icon)["']/i.test(html)) {
    throw new Error('Public web export already has install metadata.');
  }
  return html.replace(/<\/head>/i, head => [
    `<link rel="apple-touch-icon" sizes="180x180" href="${base}${images[0]}">`,
    `<link rel="manifest" href="${base}butino.webmanifest">`,
    '<meta name="apple-mobile-web-app-title" content="Butino">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    head,
  ].join('\n'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dir = resolve(process.argv[2] ?? 'dist');
  const index = join(dir, 'index.html');
  const html = addHomeScreenMetadata(await readFile(index, 'utf8'));
  await Promise.all(images.map(file => copyFile(join(assets, file), join(dir, file))));
  await writeFile(join(dir, 'butino.webmanifest'), JSON.stringify(butinoManifest, null, 2) + '\n');
  await writeFile(index, html);
}
