import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { TAB_LABELS } from '../src/components/nav/tabLabels.ts';
import { getGuidedTourSteps, getTourSpotlight } from '../src/components/onboarding/guidedTour.ts';
import { createTourTrip, listenForTour } from '../src/components/onboarding/tourVisits.ts';

test('Tour has five bilingual steps across all four tabs, in the order of a first day', () => {
  const tr = getGuidedTourSteps('tr');
  const en = getGuidedTourSteps('en');
  assert.deepEqual(tr.map(x => x.target), ['task-add', 'focus-dial', 'focus-start', 'countdown-add', 'weekly']);
  assert.deepEqual(tr.map(x => x.path), ['/', '/pomodoro', '/pomodoro', '/countdown', '/profile']);
  assert.deepEqual(tr.map(x => x.route), en.map(x => x.route));
  assert.deepEqual(tr.map(x => x.target), en.map(x => x.target));
  assert.deepEqual([...new Set(tr.map(x => x.tab))], ['Liste', 'Odak', 'Geri Sayım', 'Profil']);
  assert.deepEqual([...new Set(en.map(x => x.tab))], ['Tasks', 'Focus', 'Countdowns', 'Profile']);
  assert.deepEqual(tr.map(x => x.title), ['İlk görevini yaz', 'Süreyi kur', 'Başlat', 'Bir tarih ekle', 'Haftana bak']);
  assert.deepEqual(en.map(x => x.title), ['Write your first task', 'Set the time', 'Press Start', 'Add a date', 'See your week']);
});

test('The tour calls every screen by the name under its key in the dock', () => {
  for (const lang of ['tr', 'en']) assert.deepEqual([...new Set(getGuidedTourSteps(lang).map(x => x.tab))], [...TAB_LABELS[lang]]);
  const dock = readFileSync(new URL('../src/components/nav/ConsoleTabBar.tsx', import.meta.url), 'utf8');
  assert.match(dock, /import \{ TAB_LABELS \} from '\.\/tabLabels'/);
  assert.match(dock, /label=\{TAB_LABELS\[lang\]\[index\]\}/);
  for (const name of [...TAB_LABELS.tr, ...TAB_LABELS.en]) assert.ok(!dock.includes(`'${name}'`), `${name} is written twice`);
});

test('The focus screen shows its dial while the tour is there, and what the person left afterwards', () => {
  let shown = 'stopwatch', visits = 0;
  const stop = listenForTour('/pomodoro', () => {
    const left = shown;
    shown = 'pomodoro';
    visits += 1;
    return () => { shown = left; };
  });
  const trip = createTourTrip();
  trip.enter('/');
  assert.equal(shown, 'stopwatch');
  trip.enter('/pomodoro');
  trip.enter('/pomodoro');
  trip.enter('/countdown');
  assert.deepEqual([shown, visits], ['pomodoro', 2]);
  trip.end();
  assert.equal(shown, 'stopwatch');
  trip.end();
  stop();
  trip.enter('/pomodoro');
  assert.equal(visits, 2);

  const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const tour = read('components/onboarding/GuidedTour.tsx');
  assert.match(tour, /if \(nextStep\) trip\.enter\(nextStep\.path\);/);
  assert.match(tour, /ending\.current = true;\s*trip\.end\(\);/);
  // Only the view changes: the stopwatch keeps its own time.
  assert.match(read('app/(tabs)/pomodoro.tsx'),
    /useTourVisit\('\/pomodoro', useCallback\(\(\) => \{\s*const left = modeRef\.current;\s*selectInstrument\('pomodoro', false\);\s*return \(\) => selectInstrument\(left, false\);/);
});

test('Tour cards stay short enough to read at a glance', () => {
  for (const step of [...getGuidedTourSteps('tr'), ...getGuidedTourSteps('en')]) {
    assert.ok(step.title.length <= 24, step.title);
    assert.ok(step.body.length <= 80, step.body);
    assert.doesNotMatch(step.title + step.body, /[!\u2013\u2014]/);
  }
});

test('Every place the tour points at, and its fallback, is marked on its own screen', () => {
  const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const screens = {
    '/': ['app/(tabs)/index.tsx', 'components/hud/ConsoleHeader.tsx'],
    '/pomodoro': ['app/(tabs)/pomodoro.tsx'],
    '/countdown': ['app/(tabs)/countdown.tsx'],
    '/profile': ['app/(tabs)/profile.tsx', 'components/profile/FocusInsightsCard.tsx'],
  };
  for (const { path, target, fallback } of getGuidedTourSteps('tr')) {
    const source = screens[path].map(read).join('\n');
    for (const id of [target, fallback]) {
      assert.ok(source.includes(`tourAnchor="${id}"`) || source.includes(`useTourAnchor('${id}')`), `${path} has no ${id}`);
    }
  }
});

test('Tour spotlight clamps edge controls and ignores offscreen/stale dimensions', () => {
  assert.deepEqual(getTourSpotlight({ x: 0, y: 43, width: 44, height: 44 }, 320, 640), { x: 2, y: 39, width: 46, height: 52 });
  assert.equal(getTourSpotlight({ x: 350, y: 43, width: 44, height: 44 }, 320, 640), null);
  assert.equal(getTourSpotlight({ x: 10, y: 760, width: 44, height: 44 }, 320, 640), null);
  assert.equal(getTourSpotlight({ x: 10, y: Infinity, width: 44, height: 44 }, 320, 640), null);
});

test('Identical/sub-pixel spotlight samples reuse state without losing real movement', async () => {
  const { stableTourSpot } = await import('../src/components/onboarding/guidedTour.ts');
  const source = { stage: 3, id: 'mascot', rect: { x: 5, y: 20, width: 46, height: 46 } };
  const jittered = { ...source, rect: { ...source.rect, x: 5.2 } };
  const moved = { ...source, rect: { ...source.rect, x: 6 } };
  const fallback = { ...source, id: 'list-header' };
  const next = { ...source, stage: 4 };
  assert.equal(stableTourSpot(source, jittered), source);
  assert.equal(stableTourSpot(source, moved), moved);
  assert.equal(stableTourSpot(source, fallback), fallback);
  assert.equal(stableTourSpot(source, next), next);
});

test('the hole in the shade has round corners that never cross', async () => {
  const { roundedHole } = await import('../src/components/onboarding/guidedTour.ts');
  assert.equal(roundedHole({ x: 10, y: 20, width: 100, height: 60 }, 12), 'M22 20h76a12 12 0 0 1 12 12v36a12 12 0 0 1 -12 12h-76a12 12 0 0 1 -12 -12v-36a12 12 0 0 1 12 -12Z');
  assert.match(roundedHole({ x: 0, y: 0, width: 18, height: 40 }, 12), /^M9 0h0a9 9/);
});
