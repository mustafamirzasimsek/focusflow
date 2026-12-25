import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createLaterPart } from '../src/utils/laterPart.ts';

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
  for (const name of ['OnboardingPart', 'PaywallPart', 'preloadOnboarding', 'useOnboardingReady']) {
    assert.match(read('src/components/ui/LaterParts.tsx'), new RegExp(`\\b${name}\\b`));
    assert.match(web, new RegExp(`export function ${name}\\b`));
  }
});

test('a part that cannot be downloaded closes instead of waiting on, and does not count as seen', () => {
  const web = read('src/components/ui/LaterParts.web.tsx');
  assert.match(web, /setTimeout\(\(\) => \{\s*fail\(\);\s*source\.giveUp\(\);\s*\}, PART_LIMIT_MS\)/);
  assert.match(web, /source\.load\(\)\.catch\(fail\)/);
  assert.match(web, /failed \? <OnboardingUnavailable \/> : <Opening \/>/);
  assert.match(web, /failed \? <PaywallUnavailable \/> : <Opening \/>/);
  // Not downloaded is not the same as seen: the next visit offers the introduction again.
  assert.doesNotMatch(web, /completeOnboarding|skipOnboarding/);
});

/** A part whose downloads this test finishes by hand. */
function shelf() {
  const tries = [];
  const part = createLaterPart(() => {
    const attempt = { cancelled: 0 };
    tries.push(attempt);
    return {
      part: new Promise((arrive, fail) => Object.assign(attempt, { arrive, fail })),
      cancel: () => { attempt.cancelled += 1; },
    };
  });
  return { part, tries };
}

test('two taps on a slow line share one download, and everyone hears when it arrives', async () => {
  const { part, tries } = shelf();
  let heard = 0;
  const stop = part.subscribe(() => { heard += 1; });
  const [first, second] = [part.load(), part.load()];
  assert.equal(tries.length, 1);
  assert.equal(part.ready(), null);
  tries[0].arrive('story');
  assert.deepEqual(await Promise.all([first, second, part.load()]), ['story', 'story', 'story']);
  assert.deepEqual([part.ready(), heard, tries.length], ['story', 1, 1]);
  part.giveUp();
  assert.equal(tries[0].cancelled, 0);
  stop();
});

test('a download that failed or hung is tried again on the next tap, without a reload', async () => {
  const { part, tries } = shelf();
  const refused = part.load();
  tries[0].fail(new Error('offline'));
  await assert.rejects(refused, /offline/);
  const hung = part.load().catch((error) => error.message);
  part.giveUp();
  part.giveUp();
  assert.equal(tries[1].cancelled, 1);
  const third = part.load();
  assert.equal(tries.length, 3);
  // The one that was given up ends late. It must not forget the download that runs now.
  tries[1].fail(new Error('late'));
  assert.equal(await hung, 'late');
  void part.load();
  assert.equal(tries.length, 3);
  tries[2].arrive('story');
  assert.equal(await third, 'story');
});

test('a part that arrives after the wait is kept for the next tap', async () => {
  const { part, tries } = shelf();
  void part.load();
  part.giveUp();
  tries[0].arrive('late');
  await new Promise(setImmediate);
  assert.equal(part.ready(), 'late');
});

test('a slow introduction leaves the app usable, and a new person sees no empty app before the first page', () => {
  const layout = read('src/app/_layout.tsx');
  assert.match(layout, /const covered = !ready \|\| \(guideOpen && !guideReady && !guideAsked\);/);
  assert.match(layout, /const surfaceBlocked = covered \|\| pickerOpen \|\| \(guideOpen && guideReady\);/);
  assert.match(layout, /\{covered \? <View style=\{\[StyleSheet\.absoluteFill, \{ backgroundColor: palette\.bg/);
});
