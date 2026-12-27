import assert from 'node:assert/strict';
import test from 'node:test';
import { EMPTY_STOPWATCH, markLap, pauseStopwatch, readStopwatch, startStopwatch, stopwatchElapsedMs } from '../src/utils/stopwatchHelpers.ts';

const t0 = 1_798_000_000_000, MIN = 60_000;
const reopen = (state, now) => readStopwatch(JSON.stringify(state), now);

test('a running stopwatch and its laps survive closing the app', () => {
  let state = startStopwatch(EMPTY_STOPWATCH, t0);
  state = markLap(state, t0 + 40 * MIN);
  state = markLap(state, t0 + 45 * MIN);
  const back = reopen(state, t0 + 50 * MIN);
  assert.equal(stopwatchElapsedMs(back, t0 + 50 * MIN), 50 * MIN);
  assert.deepEqual(back.laps, [{ id: 2, totalMs: 45 * MIN, splitMs: 5 * MIN }, { id: 1, totalMs: 40 * MIN, splitMs: 40 * MIN }]);
});

test('a paused stopwatch keeps its time while the app is closed and goes on from there', () => {
  const paused = reopen(pauseStopwatch(startStopwatch(EMPTY_STOPWATCH, t0), t0 + 3 * MIN), t0 + 99 * MIN);
  assert.equal(stopwatchElapsedMs(paused, t0 + 99 * MIN), 3 * MIN);
  assert.equal(stopwatchElapsedMs(startStopwatch(paused, t0 + 100 * MIN), t0 + 102 * MIN), 5 * MIN);
});

test('a clock that was set back never makes the stopwatch run backwards', () => {
  const state = pauseStopwatch(startStopwatch(EMPTY_STOPWATCH, t0), t0 + 10 * MIN);
  const running = startStopwatch(state, t0 + 20 * MIN);
  const back = reopen(running, t0 - 60 * MIN);
  assert.equal(stopwatchElapsedMs(back, t0 - 60 * MIN), 10 * MIN);
  assert.equal(stopwatchElapsedMs(back, t0 - 58 * MIN), 12 * MIN);
});

test('starting twice or marking a lap while paused changes nothing', () => {
  const running = startStopwatch(EMPTY_STOPWATCH, t0);
  assert.equal(startStopwatch(running, t0 + MIN), running);
  assert.equal(markLap(EMPTY_STOPWATCH, t0), EMPTY_STOPWATCH);
  assert.equal(pauseStopwatch(EMPTY_STOPWATCH, t0), EMPTY_STOPWATCH);
});

test('a missing or damaged record starts at zero and damaged laps do not take the time with them', () => {
  for (const raw of [null, '', '{', 'null', '[]', '{"startedAt":"x","accumulatedMs":5}', '{"startedAt":null,"accumulatedMs":-5,"laps":[]}']) {
    assert.deepEqual(readStopwatch(raw, t0), EMPTY_STOPWATCH, String(raw));
  }
  assert.deepEqual(reopen({ startedAt: null, accumulatedMs: 5000, laps: [{ id: 1 }] }, t0), { startedAt: null, accumulatedMs: 5000, laps: [] });
});
