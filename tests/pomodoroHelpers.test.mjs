import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advancePomodoroCheckpoint,
  clampCustomMinutes,
  computePhaseProgressBlocks,
  computeRemainingSeconds,
  elapsedFocusMinutes,
  followClock,
  formatCountdown,
  getLocalDateKey,
  getNextPomodoroPhase,
  getPhaseDurationSeconds,
  MAX_CUSTOM_MINUTES,
  MIN_CUSTOM_MINUTES,
  pauseDeadline,
  presetForMinutes,
  POMODORO_CYCLE_LENGTH,
  resumeDeadline,
  restorePomodoroTimer,
  msUntilNextLocalMidnight,
  msUntilNextSecond,
  rollDailyStatsToToday,
  skipPomodoroPhase,
  withPhaseMinutes,
} from '../src/utils/pomodoroHelpers.ts';

test('formatCountdown formats seconds cleanly into MM:SS', () => {
  assert.equal(formatCountdown(1500), '25:00');
  assert.equal(formatCountdown(65), '01:05');
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(-10), '00:00');
});

test('computeRemainingSeconds avoids drift using endTimestamp', () => {
  const now = 1_700_000_000_000;
  assert.equal(computeRemainingSeconds(now + 12_200, now), 13);
  assert.equal(computeRemainingSeconds(now, now), 0);
  assert.equal(computeRemainingSeconds(now - 5_000, now), 0);
});

test('computePhaseProgressBlocks maps elapsed ratio to 15 PS1 blocks', () => {
  assert.equal(computePhaseProgressBlocks(1500, 1500, 15), 0);
  assert.equal(computePhaseProgressBlocks(750, 1500, 15), 8);
  assert.equal(computePhaseProgressBlocks(0, 1500, 15), 15);
});

test('getNextPomodoroPhase transitions to short break and long break after 4 cycles', () => {
  assert.deepEqual(getNextPomodoroPhase('odak', 0), {
    nextPhase: 'kisa_mola',
    nextCycleCount: 1,
  });
  assert.deepEqual(getNextPomodoroPhase('kisa_mola', 1), {
    nextPhase: 'odak',
    nextCycleCount: 1,
  });
  assert.deepEqual(getNextPomodoroPhase('odak', POMODORO_CYCLE_LENGTH - 1), {
    nextPhase: 'uzun_mola',
    nextCycleCount: POMODORO_CYCLE_LENGTH,
  });
  assert.deepEqual(getNextPomodoroPhase('uzun_mola', POMODORO_CYCLE_LENGTH), {
    nextPhase: 'odak',
    nextCycleCount: 0,
  });
});

test('getPhaseDurationSeconds and getLocalDateKey return expected values', () => {
  const preset = {
    id: 'klasik',
    label: '25 / 5',
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
  };
  assert.equal(getPhaseDurationSeconds('odak', preset), 1500);
  assert.equal(getPhaseDurationSeconds('kisa_mola', preset), 300);
  assert.equal(getPhaseDurationSeconds('uzun_mola', preset), 900);

  const d = new Date(2026, 10, 5); // Nov 5, 2026
  assert.equal(getLocalDateKey(d), '2026-11-05');
});

test('clampCustomMinutes validates integers 1..180 and rejects invalid input', () => {
  assert.equal(clampCustomMinutes(1), MIN_CUSTOM_MINUTES);
  assert.equal(clampCustomMinutes(42), 42);
  assert.equal(clampCustomMinutes(180), MAX_CUSTOM_MINUTES);
  assert.equal(clampCustomMinutes(' 35 '), 35);
  assert.equal(clampCustomMinutes('042'), 42);
  assert.equal(clampCustomMinutes(240), MAX_CUSTOM_MINUTES);
  assert.equal(clampCustomMinutes('999'), MAX_CUSTOM_MINUTES);

  assert.equal(clampCustomMinutes(0), null);
  assert.equal(clampCustomMinutes('0'), null);
  assert.equal(clampCustomMinutes(-10), null);
  assert.equal(clampCustomMinutes('-5'), null);
  assert.equal(clampCustomMinutes(''), null);
  assert.equal(clampCustomMinutes('   '), null);
  assert.equal(clampCustomMinutes('abc'), null);
  assert.equal(clampCustomMinutes('25.5'), null);
  assert.equal(clampCustomMinutes('25dk'), null);
  assert.equal(clampCustomMinutes(Number.NaN), null);
  assert.equal(clampCustomMinutes(Number.POSITIVE_INFINITY), null);
});

test('getPhaseDurationSeconds honors custom minutes and formatCountdown handles 3-digit minutes', () => {
  const preset = {
    id: 'klasik',
    label: '25 / 5',
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
  };
  assert.equal(getPhaseDurationSeconds('odak', preset, 42), 2520);
  assert.equal(getPhaseDurationSeconds('kisa_mola', preset, 8), 480);
  assert.equal(getPhaseDurationSeconds('odak', preset, null), 1500);
  assert.equal(getPhaseDurationSeconds('odak', preset, 0), 1500);
  assert.equal(formatCountdown(180 * 60), '180:00');
});

const timerPreset = { id: 'klasik', label: '25 / 5', focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15 };
const timerNow = 1_700_000_000_000;
const timerSnapshot = {
  phase: 'odak', presetId: 'klasik', customDurations: { odak: 7 },
  cycleCount: 2, focusedTodoId: 'task-id', endTimestamp: timerNow + 360_000,
  pausedSeconds: null,
};
const restore = (snapshot, now = timerNow) =>
  restorePomodoroTimer(JSON.stringify(snapshot), [timerPreset], now);

test('a running Pomodoro survives reload using its original deadline and task', () => {
  const first = restore(timerSnapshot);
  assert.equal(first.remainingSeconds, 360);
  const later = restore(timerSnapshot, timerNow + 30_100);
  assert.equal(later.remainingSeconds, 330);
  assert.equal(later.endTimestamp, timerSnapshot.endTimestamp);
  assert.equal(later.focusedTodoId, 'task-id');
  assert.equal(later.customDurations.odak, 7);
  assert.equal(later.cycleCount, 2);
});

test('a paused Pomodoro keeps its remaining time and an elapsed timer reaches zero', () => {
  const paused = restore({ ...timerSnapshot, endTimestamp: null, pausedSeconds: 121 }, timerNow + 900_000);
  assert.equal(paused.remainingSeconds, 121);
  assert.equal(paused.endTimestamp, null);
  assert.equal(restore(timerSnapshot, timerNow + 360_001).remainingSeconds, 0);
});

test('invalid timer snapshots fall back to the normal initial state', () => {
  assert.equal(restorePomodoroTimer('{bad', [timerPreset], timerNow), null);
  assert.equal(restore({ ...timerSnapshot, presetId: 'unknown' }), null);
  assert.equal(restore({ ...timerSnapshot, endTimestamp: null, pausedSeconds: 421 }), null);
});

test('a running session is kept when the clock was set back while the app was closed', () => {
  const reopened = restore(timerSnapshot, timerNow - 3_600_000);
  assert.equal(reopened.remainingSeconds, 420, 'never more than the session was set to');
  assert.equal(reopened.endTimestamp, timerNow - 3_600_000 + 420_000);
  assert.equal(reopened.focusedTodoId, 'task-id');
});

test('setting the clock back while the timer runs does not add time to it', () => {
  const deadline = timerNow + 360_000;
  assert.equal(followClock(deadline, timerNow, timerNow + 250), deadline);
  assert.equal(followClock(deadline, timerNow, timerNow - 400), deadline, 'small corrections are left alone');
  assert.equal(followClock(deadline, timerNow, timerNow - 3_600_000), deadline - 3_600_000);
  assert.equal(followClock(deadline, timerNow, timerNow + 7_200_000), deadline, 'a phone that slept is not a changed clock');
});

test('pausing again and again gives no time back', () => {
  let now = timerNow, seconds = 1500, spare = null, ran = 0;
  for (let i = 0; i < 20; i += 1) {
    const deadline = resumeDeadline(seconds, spare, now);
    now += 550; ran += 550;
    ({ seconds, spare } = pauseDeadline(deadline, now));
    now += 5_000;
  }
  assert.equal(seconds, Math.ceil(1500 - ran / 1000));
  assert.equal(resumeDeadline(300, spare, now), now + 300_000, 'another duration starts in full');
});

test('choosing a break length changes that break and nothing else', () => {
  const deep = { id: 'derin', label: '50 / 10', focusMinutes: 50, shortBreakMinutes: 10, longBreakMinutes: 20 };
  assert.equal(presetForMinutes('odak', 25, deep, [timerPreset, deep]), timerPreset, 'a focus length is a whole preset');
  assert.equal(presetForMinutes('odak', 33, deep, [timerPreset, deep]), null);
  assert.equal(presetForMinutes('kisa_mola', 5, deep, [timerPreset, deep]), null, 'the 50 minute focus must survive a 5 minute break');
  const own = { odak: 45, uzun_mola: 30 };
  assert.deepEqual(withPhaseMinutes(own, 'kisa_mola', 5, deep), { ...own, kisa_mola: 5 });
  assert.deepEqual(withPhaseMinutes({ ...own, kisa_mola: 5 }, 'kisa_mola', 10, deep), own, 'back to the preset length');
});

test('rollDailyStatsToToday keeps today and resets a stale day', () => {
  const today = { dateKey: '2026-12-17', completedSessions: 3, totalFocusMinutes: 75 };
  assert.equal(rollDailyStatsToToday(today, '2026-12-17'), today);
  assert.deepEqual(rollDailyStatsToToday({ ...today, dateKey: '2026-12-16', lastPomodoroReceiptId: 'r1' }, '2026-12-17'), {
    dateKey: '2026-12-17', completedSessions: 0, totalFocusMinutes: 0,
  });
});

test('msUntilNextLocalMidnight points just past the next local midnight', () => {
  const now = new Date(2026, 11, 16, 23, 59, 0);
  assert.equal(msUntilNextLocalMidnight(now), 61_000);
  assert.ok(msUntilNextLocalMidnight(new Date(2026, 11, 17, 0, 0, 0, 500)) >= 1000);
});

test('elapsed focus minutes are whole, and never negative when the clock was set back', () => {
  assert.equal(elapsedFocusMinutes(1500, 1500), 0);
  assert.equal(elapsedFocusMinutes(1500, 1441), 0);
  assert.equal(elapsedFocusMinutes(1500, 1440), 1);
  assert.equal(elapsedFocusMinutes(1500, 780), 12);
  assert.equal(elapsedFocusMinutes(1500, 0), 25);
  assert.equal(elapsedFocusMinutes(1500, -40), 25);
  assert.equal(elapsedFocusMinutes(1500, 5100), 0);
  assert.equal(elapsedFocusMinutes(1500, Number.NaN), 0);
});

test('a skipped focus goes to the short break and fills no tower; a skipped break moves on as before', () => {
  for (const cycle of [0, 1, POMODORO_CYCLE_LENGTH - 1, POMODORO_CYCLE_LENGTH]) {
    assert.deepEqual(skipPomodoroPhase('odak', cycle), { nextPhase: 'kisa_mola', nextCycleCount: cycle });
  }
  for (const phase of ['kisa_mola', 'uzun_mola']) assert.deepEqual(skipPomodoroPhase(phase, 2), getNextPomodoroPhase(phase, 2));
  const preset = { id: 'klasik', label: '', focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15 };
  const run = { phase: 'odak', presetId: 'klasik', customDurations: { kisa_mola: 7 }, cycleCount: 3, focusedTodoId: 'a', endTimestamp: 9, pausedSeconds: null };
  assert.deepEqual(advancePomodoroCheckpoint(run, preset, skipPomodoroPhase(run.phase, run.cycleCount)),
    { ...run, phase: 'kisa_mola', cycleCount: 3, endTimestamp: null, pausedSeconds: 420 });
  assert.equal(advancePomodoroCheckpoint(run, preset).phase, 'uzun_mola');
});

test('the timer wakes exactly when its digits change, at least once a second, and at the finish', () => {
  const end = 1_700_000_000_000;
  assert.equal(msUntilNextSecond(end, end - 1000), 1000);
  assert.equal(msUntilNextSecond(end, end - 1), 1);
  assert.equal(msUntilNextSecond(end, end - 60_250), 250);
  for (let now = end - 3100, wakes = 0; now < end; wakes += 1) {
    const wait = msUntilNextSecond(end, now);
    assert.ok(wait > 0 && wait <= 1000);
    const shown = computeRemainingSeconds(end, now);
    assert.equal(computeRemainingSeconds(end, now + wait - 1), shown, 'nothing changed before the wake');
    now += wait;
    assert.equal(computeRemainingSeconds(end, now), shown - 1);
    if (now >= end) assert.deepEqual([now, wakes], [end, 3]);
  }
  // A finish that could not be recorded yet is tried again soon; odd input never spins.
  for (const left of [0, -5000, Number.NaN]) assert.equal(msUntilNextSecond(end + left, end), 250);
});
