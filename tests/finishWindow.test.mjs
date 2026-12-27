import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extraMinutes, keyboardLift, MAX_EXTRA_MINUTES, MAX_RESUME_NOTE, minutesSince, msUntilNextMinute, withResumeNote,
} from '../src/utils/finishWindow.ts';

const end = Date.UTC(2026, 11, 24, 9);
const after = (minutes, ms = 0) => end + minutes * 60_000 + ms;

test('extra time starts with the first full minute, ends after an hour and is never negative', () => {
  assert.equal(extraMinutes(end, end), 0);
  assert.equal(extraMinutes(end, after(1, -1)), 0);
  assert.equal(extraMinutes(end, after(1)), 1);
  assert.equal(extraMinutes(end, after(3, 59_999)), 3);
  assert.equal(extraMinutes(end, after(MAX_EXTRA_MINUTES, 59_999)), MAX_EXTRA_MINUTES);
  assert.equal(extraMinutes(end, after(MAX_EXTRA_MINUTES + 1)), 0, 'later than an hour there is nothing to add');
  for (const now of [after(-90), Number.NaN]) assert.equal(extraMinutes(end, now), 0, 'the clock was set back');
  for (let minute = 0; minute < 200; minute += 1) assert.ok(extraMinutes(end, after(minute)) <= MAX_EXTRA_MINUTES);
});

test('the time since the end keeps counting after the hour', () => {
  assert.equal(minutesSince(end, after(61)), 61);
  assert.equal(minutesSince(end, after(185, 30_000)), 185);
  assert.equal(minutesSince(end, after(-5)), 0);
});

test('the window looks at the clock once a minute, on the minute', () => {
  assert.equal(msUntilNextMinute(end, end), 60_000);
  assert.equal(msUntilNextMinute(end, after(2, 15_000)), 45_000);
  assert.equal(msUntilNextMinute(end, after(3, -1)), 1);
  assert.equal(msUntilNextMinute(end, after(-90)), 60_000);
});

test('the window rises only by what the keyboard would hide', () => {
  assert.equal(keyboardLift(400, 640), 0);
  assert.equal(keyboardLift(340, 352), 0);
  assert.equal(keyboardLift(341, 352), 1);
  assert.equal(keyboardLift(470.4, 380), 102);
});

test('the line about where you stopped goes to its own task and nothing else changes', () => {
  const todos = [{ id: 'a', title: 'Makale', note: 'x', completed: true }, { id: 'b', title: 'Rapor' }];
  const saved = withResumeNote(todos, 'a', '  3. sayfa,\n ikinci   paragraf ');
  assert.deepEqual(saved[0], { ...todos[0], resumeNote: '3. sayfa, ikinci paragraf' });
  assert.equal(saved[1], todos[1]);
  assert.equal(withResumeNote(saved, 'a', '3. sayfa, ikinci paragraf'), saved, 'an unchanged line writes nothing');
  assert.equal(withResumeNote(todos, 'a', '   '), todos);
  assert.equal(withResumeNote(todos, 'silinmiş', 'x'), todos);
  assert.deepEqual(withResumeNote(saved, 'a', ''), todos, 'an emptied line is removed');
  assert.equal(withResumeNote(todos, 'b', 'x'.repeat(200))[1].resumeNote.length, MAX_RESUME_NOTE);
});
