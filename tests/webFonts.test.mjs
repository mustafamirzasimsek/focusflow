import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync, readdirSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const layout = read('src/app/_layout.tsx');
const tokens = read('src/theme/tokens.ts');
const FACE = /\b(?:IBMPlexMono|PixelifySans)_\d{3}[A-Za-z]+\b/g;

test('each font face is imported by its own path, so unused faces stay out of the build', () => {
  const imports = [...layout.matchAll(/import \{ (\w+) \} from '@expo-google-fonts\/[a-z-]+\/(\w+)'/g)];
  assert.ok(imports.length > 0);
  for (const [, face, folder] of imports) assert.equal(face.split('_')[1], folder);
  for (const path of readdirSync(new URL('../src/', import.meta.url), { recursive: true })) {
    if (!/\.tsx?$/.test(path)) continue;
    assert.doesNotMatch(read('src/' + path), /from '@expo-google-fonts\/[a-z-]+'/, path);
  }
  // Every face that the tokens name is loaded, and nothing else is.
  assert.deepEqual([...new Set(tokens.match(FACE))].sort(), imports.map(([, face]) => face).sort());
});

async function fontsOn(os) {
  const source = stripTypeScriptTypes(tokens.replace(/import \{ Platform,[^\n]*\n/,
    `const Platform = { select: (v) => v.${os} ?? v.default, OS: '${os}' };\n`));
  return (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).FONTS;
}

test('the browser has a fallback while a face downloads; phones keep the exact family name', async () => {
  const web = await fontsOn('web');
  const ios = await fontsOn('ios');
  const android = await fontsOn('android');
  for (const [name, stack] of Object.entries(web)) {
    // Open Air may put its own face in front; in every other theme the variable is empty and the stack below it holds.
    assert.match(stack, /^var\(--butino-face-(title|digits|text|strong|ui), .+\)$/, name);
    const [face] = stack.match(FACE) ?? [];
    if (!face) continue;
    // Digits must not change width when the face arrives.
    assert.match(stack, name === 'displayBold' ? /, sans-serif\)$/ : /, monospace\)$/, name);
    assert.equal(ios[name], face);
    assert.equal(android[name], face);
  }
});

test('the web mounts the app while fonts download and waits for them only briefly', () => {
  assert.match(layout, /if \(Platform\.OS !== 'web' && !allReady\) \{\s*return null;/);
  assert.match(layout, /const FONT_GRACE_MS = 300;/);
  // Without `swap` a browser would keep the text invisible instead of showing the fallback.
  assert.match(layout, /Platform\.OS === 'web' \? \{ uri: source, display: FontDisplay\.SWAP \} : source/);
  // The dock shows its count badge, set in another face, from the same width up.
  const wide = read('src/components/nav/ConsoleTabBar.tsx').match(/const compact = windowWidth < (\d+)/)[1];
  assert.ok(layout.includes(`window.innerWidth < ${wide}`));
});
