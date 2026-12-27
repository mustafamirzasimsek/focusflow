import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const file = (path) => readFileSync(new URL('../' + path, import.meta.url));
const app = JSON.parse(file('app.json')).expo;
/** Width, height and PNG colour type: 2 has no transparency, 6 has it. */
const png = (path) => {
  const data = file(path);
  assert.equal(data.subarray(1, 4).toString(), 'PNG', path);
  return [data.readUInt32BE(16), data.readUInt32BE(20), data[25]];
};

test('every icon named in app.json exists in the form its system asks for', () => {
  assert.equal(app.ios.icon.light, app.icon);
  for (const path of Object.values(app.ios.icon)) assert.deepEqual(png(path), [1024, 1024, 2], path);
  const { backgroundImage, foregroundImage, monochromeImage } = app.android.adaptiveIcon;
  assert.deepEqual(png(backgroundImage), [1024, 1024, 2]);
  for (const path of [foregroundImage, monochromeImage]) assert.deepEqual(png(path), [1024, 1024, 6], path);
  const [, splash] = app.plugins.find((plugin) => plugin[0] === 'expo-splash-screen');
  for (const path of [splash.image, splash.dark.image]) assert.deepEqual(png(path), [1024, 1024, 6], path);
  assert.notEqual(splash.image, splash.dark.image);
  assert.equal(png(app.web.favicon)[2], 6);
});

test('the Android status bar icon keeps its size and its transparency', () => {
  assert.deepEqual(png('assets/notification-icon.png'), [96, 96, 6]);
});
