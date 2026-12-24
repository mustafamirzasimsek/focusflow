// Run after Expo export and before the offline step. Puts a still picture of the first screen into the page,
// so a slow phone shows Butino's own ground and shapes while the app downloads. Markup and CSS only, no script.
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * The saved theme is unknown before the app runs: the default theme, or the dark one of the same body.
 * Colours are `bg`, `surfaceSecondary` / `surfaceAlt` and `bgSecondary` of klasik and bios in src/theme/tokens.ts.
 */
export const launchColors = {
  light: { page: '#EAE7DF', face: '#F1EFEA', mark: '#E6E3DA', dock: '#DDDAD1' },
  dark: { page: '#0C0F13', face: '#14171D', mark: '#22262C', dock: '#070A0E' },
};
/** `LAUNCH_SHELL_ID` in src/utils/launchShell.ts, which takes the picture away when the app opens. */
export const launchId = 'butino-launch';

const variables = (tones) => Object.entries(tones).map(([name, color]) => `--${name}:${color}`).join(';');
const { light, dark } = launchColors;

// Sizes follow the list screen: header 108, status row 46, filter row 44, cards 68, dock 64.
// If the app never starts, the picture leaves by itself after fifteen seconds.
const head = `<style id="${launchId}-style">
html{background:${light.page}}
#${launchId}{${variables(light)};position:fixed;inset:0;z-index:1000;overflow:hidden;pointer-events:none;background:var(--page);animation:${launchId}-end 1ms linear 15s forwards}
@keyframes ${launchId}-end{to{opacity:0;visibility:hidden}}
#${launchId} .page{box-sizing:border-box;width:100%;max-width:640px;margin:0 auto;padding:8px 16px 0}
#${launchId} .page>div{box-sizing:border-box;margin-bottom:8px;border-radius:10px;background:var(--face)}
#${launchId} .page>.head{display:flex;justify-content:space-between;height:108px;padding:12px 13px;overflow:hidden}
#${launchId} .page>.tabs{height:46px;background:var(--dock)}
#${launchId} .page>.tools{height:44px;margin-bottom:10px}
#${launchId} .page>.card{height:68px;margin-bottom:9px}
#${launchId} svg{flex:none;fill:var(--mark)}
#${launchId} .dock{position:absolute;right:0;bottom:0;left:0;height:64px;background:var(--dock)}
@media (min-width:640px) and (max-height:479px){#${launchId} .page{display:none}}
@media (prefers-color-scheme:dark){html{background:${dark.page}}#${launchId}{${variables(dark)}}}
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
  // Beside the app root, never inside it: React owns everything in there.
  return html.replace(/<\/head>/i, (end) => head + end).replace(root, root + body);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const index = join(resolve(process.argv[2] ?? 'dist'), 'index.html');
  await writeFile(index, addLaunchShell(await readFile(index, 'utf8')));
}
