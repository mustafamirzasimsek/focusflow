import assert from 'node:assert/strict';
import test from 'node:test';
import { BREAK_NAME_SECONDS, BREAK_TIPS, breakTip, dialLine } from '../src/utils/dialLine.ts';
import { getNextPomodoroPhase } from '../src/utils/pomodoroHelpers.ts';

const focus = { question: null, ended: false, isRunning: true, phase: 'odak', elapsedSeconds: 60, gameNote: false, started: true };
const rest = { ...focus, phase: 'kisa_mola' };

test('a question that waits for its second tap is never covered', () => {
  for (const base of [focus, rest, { ...focus, isRunning: false }]) {
    for (const gameNote of [true, false]) {
      assert.equal(dialLine({ ...base, gameNote, question: 'skip' }), 'skip');
      for (const question of ['reset', 'phase:kisa_mola', 'preset:klasik', 'custom:30']) {
        assert.equal(dialLine({ ...base, gameNote, question }), 'reset');
      }
    }
  }
});

test('the closed game answers on the dial only while focus runs', () => {
  assert.equal(dialLine({ ...focus, gameNote: true }), 'gameLocked');
  assert.equal(dialLine(focus), 'active');
  assert.equal(dialLine({ ...focus, gameNote: true, isRunning: false }), 'paused');
  assert.equal(dialLine({ ...rest, gameNote: true }), 'tip');
  assert.equal(dialLine({ ...focus, gameNote: true, ended: true }), 'done');
});

test('a break says its name for four seconds, then one suggestion until it ends', () => {
  const total = 300;
  const lines = Array.from({ length: total + 1 }, (_, elapsedSeconds) => dialLine({ ...rest, elapsedSeconds }));
  assert.deepEqual(lines.slice(0, BREAK_NAME_SECONDS), Array(BREAK_NAME_SECONDS).fill('active'));
  assert.deepEqual([...new Set(lines.slice(BREAK_NAME_SECONDS))], ['tip']);
  assert.equal(BREAK_NAME_SECONDS, 4);
  assert.equal(dialLine({ ...focus, elapsedSeconds: 600 }), 'active', 'focus keeps its own name');
});

test('a timer that stands still says so, on a break too', () => {
  assert.equal(dialLine({ ...rest, isRunning: false }), 'paused');
  assert.equal(dialLine({ ...rest, isRunning: false, started: false, elapsedSeconds: 0 }), 'idle');
  assert.equal(dialLine({ ...focus, isRunning: false, ended: true }), 'done');
});

/** The suggestions of a day of finished sessions, with the long break wherever the cycle puts it. */
function day(sessions, cycleFromYesterday = 0) {
  const tips = [];
  let cycle = cycleFromYesterday;
  for (let done = 1; done <= sessions; done += 1) {
    const { nextPhase, nextCycleCount } = getNextPomodoroPhase('odak', cycle);
    tips.push(breakTip(done, nextPhase));
    cycle = getNextPomodoroPhase(nextPhase, nextCycleCount).nextCycleCount;
  }
  return tips;
}

test('the first break puts the phone down, the next ones follow in order', () => {
  assert.deepEqual(day(8), ['phone', 'stand', 'far', 'walk', 'stand', 'far', 'water', 'walk']);
  assert.deepEqual([1, 2, 3, 4, 5].map((done) => breakTip(done, 'kisa_mola')), ['phone', 'stand', 'far', 'water', 'stand']);
  assert.equal(breakTip(0, 'kisa_mola'), 'phone', 'a break after a focus that was left early');
  assert.equal(breakTip(1, 'uzun_mola'), 'walk');
});

test('two breaks in a row never say the same thing, wherever yesterday left the cycle', () => {
  for (const start of [0, 1, 2, 3]) {
    const tips = day(24, start);
    tips.forEach((tip, index) => assert.notEqual(tip, tips[index - 1], `${start}: ${index}`));
    for (const tip of ['stand', 'far', 'water', 'walk']) assert.ok(tips.includes(tip), `${start}: ${tip}`);
  }
});

test('the same break keeps its suggestion, and an odd count still gets one', () => {
  for (const phase of ['kisa_mola', 'uzun_mola']) {
    for (const count of [0, 1, 2, 7, 1000, 2.5, -1, NaN, Infinity]) {
      assert.ok(BREAK_TIPS[breakTip(count, phase)], `${phase} ${count}`);
      assert.equal(breakTip(count, phase), breakTip(count, phase));
    }
  }
});

test('every suggestion fits the line and stays calm: no number, no exclamation, no dash', () => {
  for (const { tr, en } of [...Object.values(BREAK_TIPS), { tr: 'Molada açılır', en: 'Opens on break' }]) {
    for (const text of [tr, en]) {
      assert.ok([...text].length <= 15, text);
      assert.doesNotMatch(text, /[\d!\u2013\u2014-]/, text);
    }
  }
});
