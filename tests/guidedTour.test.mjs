import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { getGuidedTourSteps, getTourSpotlight } from '../src/components/onboarding/guidedTour.ts';

test('Tour has five bilingual steps across all four tabs, in the order of a first day', () => {
  const tr = getGuidedTourSteps('tr');
  const en = getGuidedTourSteps('en');
  assert.deepEqual(tr.map(x => x.target), ['task-add', 'focus-dial', 'focus-start', 'countdown-add', 'weekly']);
  assert.deepEqual(tr.map(x => x.path), ['/', '/pomodoro', '/pomodoro', '/countdown', '/profile']);
  assert.deepEqual(tr.map(x => x.route), en.map(x => x.route));
  assert.deepEqual(tr.map(x => x.target), en.map(x => x.target));
  assert.deepEqual([...new Set(tr.map(x => x.tab))], ['Liste', 'Odak', 'Geri Sayım', 'Profil']);
  assert.deepEqual([...new Set(en.map(x => x.tab))], ['List', 'Focus', 'Countdown', 'Profile']);
  assert.deepEqual(tr.map(x => x.title), ['İlk görevini yaz', 'Süreyi kur', 'Başlat', 'Bir tarih ekle', 'Haftana bak']);
  assert.deepEqual(en.map(x => x.title), ['Write your first task', 'Set the time', 'Press Start', 'Add a date', 'See your week']);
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
