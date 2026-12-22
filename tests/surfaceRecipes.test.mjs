import assert from 'node:assert/strict';
import test from 'node:test';
import { darken, GLASS_BODY, glassPalette, surfaceRecipes, withAlpha } from '../src/theme/surfaceRecipes.ts';

const PARTS = ['card', 'row', 'well', 'key', 'accent', 'thumb', 'float'];

test('every finish describes the same parts, lit from above and shadowed in the theme colour', () => {
  for (const finish of ['matte', 'glass', 'ultra']) for (const dark of [false, true]) {
    const recipes = surfaceRecipes(finish, dark, '12, 34, 56');
    assert.deepEqual(Object.keys(recipes), [...PARTS, 'lip']);
    for (const part of PARTS) {
      const { light, shadow } = recipes[part];
      const angle = Number(light.match(/^linear-gradient\((\d+)deg/)[1]);
      assert.ok(angle >= 160 && angle <= 180, `${finish} ${part}: light comes from the top, not ${angle}deg`);
      assert.doesNotMatch(light + shadow, /rgba\(0, 0, 0/, `${finish} ${part}: shadows carry the theme colour`);
      for (const y of shadow.matchAll(/(?<!inset )0px (-?\d+)px \d+px/g)) assert.ok(Number(y[1]) >= 0, `${finish} ${part}: shadow falls down`);
    }
  }
});

test('only moulded keys have a visible lip', () => {
  assert.equal(surfaceRecipes('matte', false, '0, 0, 0').lip, 3);
  assert.equal(surfaceRecipes('glass', false, '0, 0, 0').lip, 0);
  assert.equal(surfaceRecipes('ultra', true, '0, 0, 0').lip, 0);
});

test('glass palettes let light through but leave ink, page and brand colours alone', () => {
  const base = { isDark: false, bg: '#EEEEEE', ink: '#111111', surfaceElevated: '#FFFFFF', surface: '#FFFFFF', surfaceSecondary: '#FAFAFA', surfaceAlt: '#F0F0F0', bgSecondary: '#DDDDDD', borderSubtle: '#CCCCCC', divider: '#CCCCCC' };
  const glass = glassPalette(base);
  assert.equal(glass.surface, `rgba(255, 255, 255, ${GLASS_BODY.light.surface})`);
  for (const key of ['bg', 'ink', 'surfaceElevated']) assert.equal(glass[key], base[key]);
  assert.equal(base.surface, '#FFFFFF');
  assert.deepEqual(glassPalette(glass).surface, glass.surface);
});

test('colour helpers leave named and translucent colours untouched', () => {
  assert.equal(withAlpha('#102030', 0.5), 'rgba(16, 32, 48, 0.5)');
  assert.equal(withAlpha('transparent', 0.5), 'transparent');
  assert.equal(darken('#FFFFFF', 0.5), '#808080');
  assert.equal(darken('rgba(1, 2, 3, 0.4)', 0.5), 'rgba(1, 2, 3, 0.4)');
});

test('only Ultra has a cut edge that splits the light, on the phone too', () => {
  for (const dark of [false, true]) for (const part of ['card', 'row', 'key']) {
    assert.match(surfaceRecipes('ultra', dark, '1, 2, 3')[part].shadow, /inset -1px -1px 0px rgba/, `${part}`);
    assert.doesNotMatch(surfaceRecipes('glass', dark, '1, 2, 3')[part].shadow, /inset -1px -1px/, `${part}`);
  }
});
