// Run last, on the finished web export. Lays out what the public site repository holds: the built demo,
// the privacy notice and nothing else. The source stays in this private repository.
// How the result reaches the public repository: docs/web-demo.md.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The demo keeps its first address, so saved tasks, home screen icons and email links go on working. */
export const demoPath = '/focusflow/';
/** `PRIVACY_NOTICE_URL` in src/utils/legalLinks.ts opens this page. It stands outside the demo's own scope. */
export const privacyPath = '/butino/aydinlatma-metni/';
/** The tabs with an address of their own. A user site has one 404 page for all, so each needs a real file. */
export const demoRoutes = ['countdown', 'pomodoro', 'profile'];

const allowed = new Set(['.html', '.js', '.json', '.css', '.webmanifest', '.txt', '.ico', '.png', '.jpg', '.jpeg', '.webp',
  '.svg', '.gif', '.ttf', '.otf', '.woff', '.woff2', '.wav', '.mp3', '.m4a', '.ogg']);

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (text) => text.toLowerCase().replace(/[^\p{L}\p{N} -]/gu, '').trim().replace(/ +/g, '-');

function inline(text) {
  const html = escape(text)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
      if (!/^(?:https:\/\/|mailto:)/.test(href)) throw new Error('The public notice may only link to full addresses: ' + href);
      return `<a href="${href}">${label}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  if (/[*`]|\]\(/.test(html.replace(/<[^>]+>/g, ''))) throw new Error('Markdown that the notice page cannot show: ' + text);
  return html;
}

/** Only what docs/aydinlatma-metni.md uses. Anything else stops the build instead of going out half drawn. */
export function noticeHtml(markdown) {
  const parts = markdown.replace(/\r/g, '').split(/\n---\n/);
  if (parts.length !== 2) throw new Error('Expected the Turkish notice, a line, then the English notice.');
  return parts.map((part, index) => {
    const body = part.trim().split(/\n{2,}/).map((block) => {
      const heading = block.match(/^(#{1,2}) (.+)$/);
      if (heading) return `<h${heading[1].length} id="${slug(heading[2])}">${inline(heading[2])}</h${heading[1].length}>`;
      const lines = block.split('\n');
      if (lines.every((line) => line.startsWith('- '))) {
        return `<ul>\n${lines.map((line) => `<li>${inline(line.slice(2))}</li>`).join('\n')}\n</ul>`;
      }
      if (lines.some((line) => /^(?:[-+>#|]|\d+\.) ?/.test(line))) throw new Error('Unknown block in the notice: ' + lines[0]);
      return `<p>${inline(lines.join(' '))}</p>`;
    });
    return `<section lang="${index === 0 ? 'tr' : 'en'}">\n${body.join('\n')}\n</section>`;
  }).join('\n<hr>\n');
}

const page = ({ title, body, head = '' }) => `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${title}</title>
<link rel="icon" href="${demoPath}favicon.ico">
${head}<style>
:root { --paper: #EAE7DF; --ink: #1D1C19; --quiet: #57544C; --line: #C9C4B7; --link: #234DCA; }
@media (prefers-color-scheme: dark) { :root { --paper: #15171B; --ink: #ECEAE4; --quiet: #A9A79F; --line: #34373D; --link: #89A8F6; } }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--paper); color: var(--ink); font: 17px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
main { max-width: 42rem; margin: 0 auto; padding: 32px 20px 64px; overflow-wrap: break-word; }
nav { display: flex; flex-wrap: wrap; gap: 4px 20px; margin-bottom: 24px; }
nav a { padding: 10px 0; }
h1 { font-size: 1.6rem; line-height: 1.25; margin: 0 0 .75rem; }
h2 { font-size: 1.15rem; line-height: 1.35; margin: 2rem 0 .5rem; }
p, ul { margin: 0 0 1rem; }
ul { padding-left: 1.25rem; }
li { margin-bottom: .35rem; }
a { color: var(--link); text-underline-offset: 3px; }
h1 + p { color: var(--quiet); }
hr { border: 0; border-top: 1px solid var(--line); margin: 48px 0; }
</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`;

export const privacyPage = (markdown) => page({
  title: 'Butino Aydınlatma Metni · Privacy Notice',
  body: `<nav><a href="${demoPath}">Butino'yu aç</a> <a href="#butino-privacy-notice" lang="en">English</a></nav>\n${noticeHtml(markdown)}`,
});

export const toDemoPage = () => page({
  title: 'Butino',
  head: `<meta http-equiv="refresh" content="0; url=${demoPath}">\n<link rel="canonical" href="https://mustafamirzasimsek.github.io${demoPath}">\n`,
  body: `<h1>Butino</h1>\n<p><a href="${demoPath}">Butino'yu aç</a></p>`,
});

export const missingPage = () => page({
  title: 'Butino',
  body: `<h1>Bu sayfa yok</h1>\n<p lang="en">This page does not exist.</p>\n<p><a href="${demoPath}">Butino'yu aç</a></p>`,
});

const readme = `# Butino web demosu

[Butino'yu aç](https://mustafamirzasimsek.github.io${demoPath}) · [Aydınlatma Metni](https://mustafamirzasimsek.github.io${privacyPath})

Bu depoda yalnız web demosunun derlenmiş dosyaları var. Kaynak kod burada değil.

© 2026 Mustafa Mirza Şimşek. Tüm hakları saklıdır. Kullanılan üçüncü taraf bileşenler kendi lisanslarına bağlıdır.
`;

async function filesIn(dir, prefix = '') {
  const found = [];
  for (const item of await readdir(join(dir, prefix), { withFileTypes: true })) {
    const path = prefix ? prefix + '/' + item.name : item.name;
    if (item.isDirectory()) found.push(...await filesIn(dir, path));
    else found.push(path);
  }
  return found;
}

/** Stops anything that is not a built web file, so a mistake here cannot publish the source. */
export async function assertBuiltFilesOnly(dir) {
  for (const path of await filesIn(dir)) {
    if (path === '.nojekyll' || path === 'README.md') continue;
    if (!allowed.has(extname(path).toLowerCase()) || path.split('/').some((part) => part.startsWith('.'))) {
      throw new Error('Not a file of the built site: ' + path);
    }
    if (/\.(?:js|css|html)$/i.test(path) && /[#@] ?source(?:Mapping)?URL=/.test(await readFile(join(dir, path), 'utf8'))) {
      throw new Error('A source map or source path is in the built site: ' + path);
    }
  }
}

export async function assemblePublicSite(dist, out, notice) {
  const index = await readFile(join(dist, 'index.html'), 'utf8');
  if (!index.includes('data-butino-public-offline') || !index.includes('Content-Security-Policy')) {
    throw new Error('The export is not finished: run the page policy and offline steps first.');
  }
  await rm(out, { recursive: true, force: true });
  const demo = join(out, demoPath);
  await mkdir(demo, { recursive: true });
  await cp(dist, demo, { recursive: true });
  // Expo's own list of the bundle. The page does not read it.
  await rm(join(demo, 'metadata.json'), { force: true });
  for (const route of demoRoutes) {
    // GitHub Pages answers /profile with profile.html and /profile/ with profile/index.html.
    await writeFile(join(demo, route + '.html'), index);
    await mkdir(join(demo, route), { recursive: true });
    await writeFile(join(demo, route, 'index.html'), index);
  }
  const privacy = join(out, privacyPath);
  await mkdir(privacy, { recursive: true });
  await writeFile(join(privacy, 'index.html'), privacyPage(notice));
  await writeFile(join(out, 'butino', 'index.html'), toDemoPage());
  await writeFile(join(out, 'index.html'), toDemoPage());
  await writeFile(join(out, '404.html'), missingPage());
  await writeFile(join(out, 'README.md'), readme);
  await writeFile(join(out, '.nojekyll'), '');
  await assertBuiltFilesOnly(out);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const notice = await readFile(fileURLToPath(new URL('../docs/aydinlatma-metni.md', import.meta.url)), 'utf8');
  await assemblePublicSite(resolve(process.argv[2] ?? 'dist'), resolve(process.argv[3] ?? 'public-site'), notice);
}
