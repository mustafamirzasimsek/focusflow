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

test('the export stays one static page, whatever a later Expo version chooses by default', () => {
  // GitHub Pages runs no server, and the post-export steps expect the single page with an empty app root.
  assert.equal(app.web.output, 'single');
});

test('the web downloads the introduction and the paywall apart, phones carry them inside', () => {
  const layout = read('src/app/_layout.tsx');
  assert.doesNotMatch(layout, /OnboardingStoryModal|PaywallModal/);
  assert.match(layout, /from '@\/components\/ui\/LaterParts'/);
  const web = read('src/components/ui/LaterParts.web.tsx');
  assert.doesNotMatch(web, /^import [^;]*(?:OnboardingStoryModal|PaywallModal)/m);
  assert.match(web, /import\('@\/components\/onboarding\/OnboardingStoryModal'\)/);
  assert.match(web, /import\('@\/components\/pro\/PaywallModal'\)/);
  assert.doesNotMatch(read('src/components/ui/LaterParts.tsx'), /import\(/);
  for (const name of ['OnboardingPart', 'PaywallPart', 'preloadOnboarding']) {
    assert.match(read('src/components/ui/LaterParts.tsx'), new RegExp(`\\b${name}\\b`));
    assert.match(web, new RegExp(`export function ${name}\\b`));
  }
});

test('a part that cannot be downloaded gives the screen back instead of locking it', () => {
  const web = read('src/components/ui/LaterParts.web.tsx');
  // The screen behind is inert while the guide counts as open, so a failure and a stall must both close it.
  assert.match(web, /source\.load\(\)\.then\(settle, \(\) => settle\(null\)\)/);
  assert.match(web, /setTimeout\(\(\) => settle\(null\), PART_LIMIT_MS\)/);
  assert.match(web, /failed \? <OnboardingUnavailable \/>/);
  assert.match(web, /failed \? <PaywallUnavailable \/>/);
  // Not downloaded is not the same as seen: the next visit offers the introduction again.
  assert.doesNotMatch(web, /completeOnboarding|skipOnboarding/);
  // A failed download may be tried again.
  assert.match(web, /pending = null;/);
});
