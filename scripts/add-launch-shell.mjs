// Run after Expo export and before the offline step. Puts a still picture of the first screen into the page,
// so a slow phone shows Butino's own ground and shapes while the app downloads. The picture is markup and CSS;
// one small file of this site only says which theme it wears.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** `LAUNCH_SHELL_ID` in src/utils/launchShell.ts, which takes the picture away when the app opens. */
export const launchId = 'butino-launch';
/** The theme of the picture, on `<html>`. Without it the picture wears the default theme. */
export const launchAttribute = 'data-butino-launch';
/** A slow line may need this long for the app. After that the picture leaves by itself. */
export const launchLimitSeconds = 60;

const source = (path) => readFile(new URL('../src/' + path, import.meta.url), 'utf8');
const found = (text, pattern, what) => {
  const match = text.match(pattern);
  if (!match) throw new Error(`Launch picture: ${what} not found.`);
  return match[1];
};

/** The app's own palettes. Only `Platform` comes from React Native, and no colour depends on it. */
async function readPalettes() {
  const plain = stripTypeScriptTypes((await source('theme/tokens.ts'))
    .replace(/import \{ Platform,[^\n]*\n/, 'const Platform = { select: (v) => v.default, OS: "web" };\n'));
  return (await import('data:text/javascript;base64,' + Buffer.from(plain).toString('base64'))).PALETTES;
}

/** Ground, plates, the marks on them, and the dock. Ultra's glass lets the ground through: its plates are flat and near it. */
function launchTones({ mode, isDark, bg, bgSecondary, surface, surfaceAlt, surfaceSecondary }) {
  if (mode === 'ultra-liquid') return { page: bg, face: bgSecondary, mark: surfaceAlt, dock: bgSecondary };
  if (mode === 'ultra-liquid-light') return { page: bg, face: surface, mark: bgSecondary, dock: bgSecondary };
  return isDark
    ? { page: bg, face: surfaceAlt, mark: surfaceSecondary, dock: bgSecondary }
    : { page: bg, face: surfaceSecondary, mark: surfaceAlt, dock: bgSecondary };
}

const palettes = await readPalettes();
const storage = await source('storage/todoStorage.ts');
/** Where the web version keeps the settings: AsyncStorage writes the same key to localStorage. */
export const launchSettingsKey = found(storage, /SETTINGS_STORAGE_KEY = '([^']+)'/, 'the settings key');
export const launchDefault = found(storage, /DEFAULT_SETTINGS[^}]*?themeMode: '([\w-]+)'/, 'the default theme');
export const launchThemes = Object.fromEntries(Object.entries(palettes).map(([mode, palette]) => [mode, launchTones(palette)]));
if (!launchThemes[launchDefault]) throw new Error('Launch picture: the default theme has no palette.');

const grounds = Object.fromEntries(Object.entries(launchThemes).map(([mode, tones]) => [mode, tones.page]));
/** Runs in the head, before anything is drawn. Storage may be closed, empty or damaged: then the default theme stays. */
export const launchScript = `(function () {
  var grounds = ${JSON.stringify(grounds)};
  var theme = ${JSON.stringify(launchDefault)};
  try {
    var saved = JSON.parse(localStorage.getItem(${JSON.stringify(launchSettingsKey)})).themeMode;
    if (typeof saved === 'string' && Object.prototype.hasOwnProperty.call(grounds, saved)) theme = saved;
  } catch (error) {}
  try {
    document.documentElement.setAttribute(${JSON.stringify(launchAttribute)}, theme);
    var bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.setAttribute('content', grounds[theme]);
  } catch (error) {}
})();
`;
/** Named after what it holds: a stored copy never belongs to another release. */
export const launchScriptName = `${launchId}-${createHash('sha256').update(launchScript).digest('hex').slice(0, 24)}.js`;

const variables = (mode) => Object.entries(launchThemes[mode]).map(([name, color]) => `--launch-${name}:${color}`).join(';')
  + `;color-scheme:${palettes[mode].isDark ? 'dark' : 'light'}`;
const themeBlocks = Object.keys(launchThemes).map((mode) => `html[${launchAttribute}="${mode}"]{${variables(mode)}}`).join('\n');

// Sizes follow the list screen: header 108, status row 46, filter row 44, cards 68, dock 64.
// If the app never starts, the picture leaves by itself.
const style = `<style id="${launchId}-style">
html{${variables(launchDefault)};background:var(--launch-page)}
${themeBlocks}
#${launchId}{position:fixed;inset:0;z-index:1000;overflow:hidden;pointer-events:none;background:var(--launch-page);animation:${launchId}-end 1ms linear ${launchLimitSeconds}s forwards}
@keyframes ${launchId}-end{to{opacity:0;visibility:hidden}}
#${launchId} .page{box-sizing:border-box;width:100%;max-width:640px;margin:0 auto;padding:8px 16px 0}
#${launchId} .page>div{box-sizing:border-box;margin-bottom:8px;border-radius:10px;background:var(--launch-face)}
#${launchId} .page>.head{display:flex;justify-content:space-between;height:108px;padding:12px 13px;overflow:hidden}
#${launchId} .page>.tabs{height:46px;background:var(--launch-dock)}
#${launchId} .page>.tools{height:44px;margin-bottom:10px}
#${launchId} .page>.card{height:68px;margin-bottom:9px}
#${launchId} svg{flex:none;fill:var(--launch-mark)}
#${launchId} .dock{position:absolute;right:0;bottom:0;left:0;height:64px;background:var(--launch-dock)}
@media (min-width:640px) and (max-height:479px){#${launchId} .page{display:none}}
</style>
<noscript><style>#${launchId}{display:none}</style></noscript>
`;

const body = `
<div id="${launchId}" aria-hidden="true"><div class="page">
<div class="head"><svg width="144" height="44"><rect width="44" height="44" rx="12"/><rect x="54" y="8" width="88" height="14" rx="3"/><rect x="54" y="29" width="54" height="8" rx="3"/></svg><svg width="150" height="46"><rect width="46" height="46" rx="10"/><rect x="52" width="46" height="46" rx="10"/><rect x="104" width="46" height="46" rx="10"/></svg></div>
<div class="tabs"></div><div class="tools"></div><div class="card"></div><div class="card"></div><div class="card"></div>
</div><div class="dock"></div></div>`;

export function addLaunchShell(html) {
  if (html.includes(`id="${launchId}"`)) throw new Error('Public web export already has a launch picture.');
  const root = '<div id="root"></div>';
  if (html.split(root).length !== 2) throw new Error('Expected one empty app root in the public web export.');
  if (!/<\/head>/i.test(html)) throw new Error('Missing head in the public web export.');
  // The site may live in a folder: the picture's file stands where the app's own files start.
  const base = html.match(/<script\b[^>]*\bsrc="((?:\/[\w.-]+)*\/)_expo\//i)?.[1];
  if (!base) throw new Error('Expected the Expo scripts in the public web export.');
  const bar = `<meta name="theme-color" content="${launchThemes[launchDefault].page}">`;
  const known = /<meta\b[^>]*\bname=["']theme-color["'][^>]*>/i;
  const page = known.test(html) ? html.replace(known, bar) : html.replace(/<\/head>/i, (end) => `${bar}\n${end}`);
  // Not deferred: the theme is known before the picture is drawn, so no other colour shows first.
  const head = `${style}<script src="${base}${launchScriptName}"></script>\n`;
  // Beside the app root, never inside it: React owns everything in there.
  return page.replace(/<\/head>/i, (end) => head + end).replace(root, root + body);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dir = resolve(process.argv[2] ?? 'dist');
  const index = join(dir, 'index.html');
  const html = addLaunchShell(await readFile(index, 'utf8'));
  await writeFile(join(dir, launchScriptName), launchScript);
  await writeFile(index, html);
}
