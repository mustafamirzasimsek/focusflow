import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { waterLevel, toneOf } from '../src/components/openAir/waterLevel.ts';
import { daySky, skyLayer, sunLayer } from '../src/theme/openAir/airSky.ts';
import { AIR_BODY, airRecipes, GLOBE_ASK, GLOBE_INK } from '../src/theme/openAir/airRecipes.ts';
import { meadowPlace } from '../src/theme/openAir/worldLayout.ts';
import { applyThemeFinish, hasOwnFinish, isOpenAir, normalizeHomeTheme, THEME_MODES } from '../src/types/todo.ts';

const settings = (themeMode, extra = {}) => ({ themeMode, liquidGlass: false, crtEnabled: true, hapticsEnabled: true, soundEnabled: true, language: 'tr', ...extra });

test('the gate remembers the theme you left and brings you back to it with the same finish', () => {
  const home = settings('sage', { liquidGlass: true, themeFinishHistory: { sage: true } });
  const out = applyThemeFinish(home, 'open-air');
  assert.equal(out.homeTheme, 'sage');
  const night = applyThemeFinish(out, 'open-air-night');
  assert.equal(night.homeTheme, 'sage', 'turning night on must not forget the way home');
  const back = applyThemeFinish(night, normalizeHomeTheme(night.homeTheme));
  assert.equal(back.themeMode, 'sage');
  assert.equal(back.liquidGlass, true);
});

test('a missing, broken or circular way home leads to the first theme', () => {
  for (const value of [undefined, null, 'yok', 7, 'open-air', 'open-air-night']) assert.equal(normalizeHomeTheme(value), 'klasik');
  for (const mode of THEME_MODES.filter((item) => !isOpenAir(item))) assert.equal(normalizeHomeTheme(mode), mode);
});

test('open air has its own door and does not stand on the theme shelf', () => {
  const source = readFileSync(new URL('../src/components/hud/SettingsModal.tsx', import.meta.url), 'utf8');
  assert.match(source, /<OpenAirGate /);
  assert.match(source, /filter\(\(mode\) => !hasOwnFinish\(mode\)\)/);
  assert.ok(THEME_MODES.filter(isOpenAir).every(hasOwnFinish));
});

test('the water in the globe tells the time: it drains while focusing and fills on the stopwatch', () => {
  const at = (progress, stage = 'running', fills = false) => waterLevel({ stage, wound: 10, pastHour: false, progress, fills });
  let last = Infinity;
  for (let step = 0; step <= 24; step += 1) {
    const level = at(step / 24);
    assert.ok(level < last && level > 0 && level < 1);
    last = level;
  }
  assert.ok(at(1, 'running', true) > at(0, 'running', true));
  assert.equal(at(0.5, 'held'), at(0.5), 'pausing must not move the water');
  const set = (wound, pastHour = false) => waterLevel({ stage: 'set', wound, pastHour, progress: 0, fills: false });
  assert.ok(set(2) < set(10) && set(10) < set(24) && set(24) <= set(3, true));
  assert.ok(set(0) > 0.1, 'an empty dial still holds a little water');
  assert.deepEqual(['odak', 'kisa_mola', 'uzun_mola', 'bitti', undefined].map(toneOf), ['focus', 'short', 'long', 'done', 'focus']);
});

test('the day sky follows the hour, never goes dark and always meets the horizon', () => {
  const light = (hex) => [1, 3, 5].reduce((sum, i) => sum + Number.parseInt(hex.slice(i, i + 2), 16), 0) / 765;
  for (let hour = 0; hour < 24; hour += 0.5) {
    const sky = daySky(hour);
    assert.equal(sky.stops.length, 4);
    assert.ok(light(sky.stops[3]) > light(sky.stops[0]), `the horizon is the brightest part at ${hour}`);
    assert.ok(light(sky.stops[0]) > 0.45, `the sky is never dark at ${hour}`);
    assert.match(skyLayer(sky, 62), /^linear-gradient\(180deg, #[0-9A-F]{6} 0%/);
    assert.match(sunLayer(sky), /^radial-gradient/);
  }
  assert.deepEqual(daySky(Number.NaN), daySky(9));
});

test('the meadow keeps its lake in view on every screen', () => {
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [844, 390], [820, 1180], [1440, 900]]) {
    const place = meadowPlace(width, height);
    assert.ok(place.width >= width + 78, 'parallax never shows an edge');
    assert.ok(place.shown <= Math.max(150, height * (width > height ? 0.64 : 0.4)) + 0.01 && place.shown >= 150);
    assert.ok(place.left <= -39);
  }
});

test('both hours share one set of surfaces, and the globe ink reads on its water', () => {
  assert.deepEqual(Object.keys(airRecipes(true, '0, 0, 0')).sort(), Object.keys(airRecipes(false, '0, 0, 0')).sort());
  assert.deepEqual(Object.keys(AIR_BODY.dark).sort(), Object.keys(AIR_BODY.light).sort());
  const channel = (value) => { const v = value / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => channel(Number.parseInt(hex.slice(i, i + 2), 16))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  // Rakamların arkasındaki en koyu su: küre dolu, rakamlar ortada. Suyun ilk üç durağı.
  const source = readFileSync(new URL('../src/components/openAir/WaterGlobe.tsx', import.meta.url), 'utf8');
  const waters = [...source.matchAll(/stops: \['(#\w{6})', '(#\w{6})', '(#\w{6})'/g)];
  assert.equal(waters.length, 4);
  for (const [, top, , middle] of waters) {
    assert.ok(ratio(GLOBE_INK, top) >= 7);
    assert.ok(ratio(GLOBE_INK, middle) >= 4.5, `${middle} is too deep behind the digits`);
    assert.ok(ratio(GLOBE_ASK, top) >= 4.5);
  }
});
