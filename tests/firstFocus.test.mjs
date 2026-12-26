import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  FIRST_CHOICE,
  FIRST_DURATIONS,
  FIRST_TASK_MAX,
  firstTaskTitle,
  heightAboveKeyboard,
  liftForKeyboard,
  startLabel,
  steadyHeight,
} from '../src/components/onboarding/firstFocus.ts';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the first task keeps what was typed, without stray spaces and within 80 letters', () => {
  assert.equal(firstTaskTitle('  Matematik,   3. ünite \n'), 'Matematik, 3. ünite');
  assert.equal(firstTaskTitle('a'), 'a');
  for (const empty of ['', '   ', '\n\t ']) assert.equal(firstTaskTitle(empty), '');
  assert.equal(firstTaskTitle('ş'.repeat(200)), 'ş'.repeat(FIRST_TASK_MAX));
  // Kesilen yer bir boşluğa ya da iki parçalı bir simgenin ortasına gelse de ad düzgün biter.
  assert.equal(firstTaskTitle(`${'a'.repeat(79)} bcd`), 'a'.repeat(79));
  assert.equal(firstTaskTitle(`${'a'.repeat(79)}📚📚`), `${'a'.repeat(79)}📚`);
});

test('three durations stand from short to long, 25 is chosen and the button says the chosen one', () => {
  assert.deepEqual(FIRST_DURATIONS.map((preset) => preset.focusMinutes), [15, 25, 50]);
  assert.equal(FIRST_CHOICE.focusMinutes, 25);
  assert.ok(FIRST_DURATIONS.includes(FIRST_CHOICE));
  assert.deepEqual(startLabel(FIRST_CHOICE), ['25 dakika odaklan', 'Focus for 25 minutes']);
  assert.deepEqual(FIRST_DURATIONS.map((preset) => startLabel(preset)[1]), [
    'Focus for 15 minutes', 'Focus for 25 minutes', 'Focus for 50 minutes',
  ]);
});

test('a keyboard is told apart from the address bar and from pinch zoom', () => {
  assert.equal(heightAboveKeyboard(584, { height: 294, scale: 1 }), 294);
  assert.equal(heightAboveKeyboard(640, { height: 584, scale: 1 }), null);
  assert.equal(heightAboveKeyboard(640, { height: 640, scale: 1 }), null);
  assert.equal(heightAboveKeyboard(640, { height: 320, scale: 2 }), null);
});

test('an opening keyboard does not lay the page out again, turning the phone does', () => {
  assert.equal(steadyHeight({ width: 360, tall: 616 }, { width: 360, height: 330 }), 616);
  assert.equal(steadyHeight({ width: 360, tall: 560 }, { width: 360, height: 616 }), 616);
  assert.equal(steadyHeight({ width: 360, tall: 616 }, { width: 640, height: 330 }), 330);
});

test('the page lifts just enough to show the main button and never hides the title', () => {
  // 360x640: başlıktan ana tuşa 228 birim, klavyenin üstünde 282 birim yer var.
  assert.equal(liftForKeyboard({ top: 225, bottom: 453, room: 282 }), 171);
  assert.equal(liftForKeyboard({ top: 225, bottom: 453, room: 500 }), 0);
  // Yan çevrilmiş telefon: hepsi sığmıyor, başlık en üste gelir, gerisi kaydırılır.
  assert.equal(liftForKeyboard({ top: 60, bottom: 300, room: 138 }), 60);
});

test('the task is saved before the welcome counts as seen, and the page plays no sound over the start', () => {
  const page = read('src/components/onboarding/FirstFocusPage.tsx');
  const begin = page.slice(page.indexOf('const begin = async'), page.indexOf('const exit = async'));
  let from = 0;
  const order = ['startFocusOn(title, preset)', 'saveCompletion()', "router.navigate('/pomodoro')", 'keepTask(false)', 'saveCompletion()', 'stay()'].map((step) => {
    from = begin.indexOf(step, from + 1);
    return from;
  });
  assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1])));
  assert.doesNotMatch(begin, /feel\(/);
  assert.match(page, /ownSound=\{ready\}/);
});
