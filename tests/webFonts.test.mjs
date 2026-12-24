import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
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
