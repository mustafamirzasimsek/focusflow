import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const app = JSON.parse(read('app.json')).expo;

test('the web loads its two layouts with the first bundle', () => {
  // The tab layout already contains every screen. As async routes, the root layout and then the tab layout
  // are two more downloads in a row, and the first one would open the app on an empty page.
  const router = app.plugins.find((plugin) => plugin === 'expo-router' || plugin[0] === 'expo-router');
  assert.deepEqual(router[1].asyncRoutes, { web: false });
  const tabs = read('src/app/(tabs)/_layout.tsx');
  for (const screen of ['countdown', 'index', 'pomodoro', 'profile']) assert.ok(tabs.includes(`from './${screen}'`), screen);
});
