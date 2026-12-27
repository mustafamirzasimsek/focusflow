import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const channel = (value) => { const v = value / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => channel(Number.parseInt(hex.slice(i, i + 2), 16))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('every jelly tile up to 2048 has its own taste and carries its number', () => {
  const source = read('../src/components/openAir/jellyTile.ts');
  const ink = source.match(/JELLY_INK = '(#[0-9A-F]{6})'/)[1];
  const tiles = [...source.matchAll(/(\d+): '(#[0-9A-F]{6})'/g)].map(([, value, color]) => [Number(value), color]);
  assert.deepEqual(tiles.map(([value]) => value), Array.from({ length: 11 }, (_, i) => 2 ** (i + 1)));
  assert.equal(new Set(tiles.map(([, color]) => color)).size, tiles.length);
  for (const [value, color] of tiles) assert.ok(ratio(ink, color) >= 4.5, `${value}: ${ratio(ink, color)}`);
});

test('candy buttons and chips keep their navy words readable', () => {
  const source = read('../src/theme/openAir/gel.ts');
  const candy = [...source.slice(source.indexOf('CANDY:'), source.indexOf('CANDY_LIGHT')).matchAll(/face: '(#[0-9A-F]{6})'/g)].map(([, color]) => color);
  assert.equal(candy.length, 4);
  for (const color of candy) assert.ok(ratio('#06284A', color) >= 4.5, color);
});

test('a dial slice follows the light it is given, also when the theme changes under it', () => {
  // Tema değişince dilim yerinde kalır; bağımlılık eksikse eski halkanın ışığını göstermeye devam eder.
  const source = read('../src/components/pomodoro/FocusDial.tsx');
  const slice = source.slice(source.indexOf('const Slice'), source.indexOf('const SLICES'));
  const [, names] = slice.match(/const \{ ([^}]+) \} = values;/);
  const [, deps] = slice.match(/\}, \[([^\]]+)\]\);/);
  for (const name of names.split(', ')) assert.ok(deps.split(', ').includes(name), name);
});
