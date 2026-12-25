// Run after Expo export and before the offline step, which stores the finished page.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const base = '/focusflow/';
/** What the list screen shows at phone width: the same two faces as FIRST_FACES in src/app/_layout.tsx. */
export const firstFaces = ['PixelifySans_700Bold', 'IBMPlexMono_600SemiBold'];

export function addFontPreloads(html, files) {
  if (!html.includes(`"${base}_expo/`)) throw new Error('Expected an Expo export with the /focusflow base URL.');
  if (!/<\/body>/i.test(html)) throw new Error('Missing body in the public web export.');
  if (/<link\b[^>]*\brel=["']?preload/i.test(html)) throw new Error('Public web export already preloads files.');
  const links = firstFaces.map((face) => {
    const found = files.filter((file) => new RegExp(`^assets/[\\w@./-]*/${face}\\.[0-9a-f]{32}\\.ttf$`).test(file));
    if (found.length !== 1) throw new Error(`Expected one exported file for ${face}, found ${found.length}.`);
    return `<link rel="preload" as="font" type="font/ttf" crossorigin fetchpriority="low" href="${base}${found[0]}">`;
  });
  // After the scripts and at low priority: a slow line brings the app first, and the fonts arrive while it starts.
  return html.replace(/<\/body>/i, (end) => `${links.join('\n')}\n${end}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dir = resolve(process.argv[2] ?? 'dist');
  const index = join(dir, 'index.html');
  const files = (await readdir(join(dir, 'assets'), { recursive: true })).map((file) => 'assets/' + file.replaceAll('\\', '/'));
  await writeFile(index, addFontPreloads(await readFile(index, 'utf8'), files));
}
