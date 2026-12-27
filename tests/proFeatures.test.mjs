import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeStreakDays,
  getLast7DaysSeries,
  recordFocusHistoryEntry,
} from '../src/storage/focusHistoryStorage.ts';
import { getPlanLabel, isSubscriptionActive } from '../src/storage/subscriptionStorage.ts';
import {
  elapsedMsToFocusMinutes,
  findExtremeLapIds,
  formatStopwatchMs,
} from '../src/utils/stopwatchHelpers.ts';

test('isSubscriptionActive and getPlanLabel handle all subscription tiers', () => {
  assert.equal(
    isSubscriptionActive({ tier: 'free', activatedAt: null, billingMode: 'sandbox' }),
    false
  );
  assert.equal(
    isSubscriptionActive({ tier: 'monthly', activatedAt: 1700000000000, billingMode: 'sandbox' }),
    true
  );
  assert.equal(
    isSubscriptionActive({ tier: 'yearly', activatedAt: 1700000000000, billingMode: 'sandbox' }),
    true
  );
  assert.equal(
    isSubscriptionActive({ tier: 'lifetime', activatedAt: 1700000000000, billingMode: 'sandbox' }),
    true
  );

  assert.equal(getPlanLabel('free').length > 0, true);
  assert.equal(getPlanLabel('monthly').length > 0, true);
  assert.equal(getPlanLabel('yearly').length > 0, true);
  assert.equal(getPlanLabel('lifetime').length > 0, true);
  assert.notEqual(getPlanLabel('free'), getPlanLabel('lifetime'));
});

test('formatStopwatchMs formats milliseconds into MM:SS.CC cleanly', () => {
  assert.equal(formatStopwatchMs(0), '00:00.00');
  assert.equal(formatStopwatchMs(-500), '00:00.00');
  assert.equal(formatStopwatchMs(12_340), '00:12.34');
  assert.equal(formatStopwatchMs(65_090), '01:05.09');
  assert.equal(formatStopwatchMs(3_600_000), '1:00:00.00');
});

test('elapsedMsToFocusMinutes converts stopwatch ms to focus minutes safely', () => {
  assert.equal(elapsedMsToFocusMinutes(0), 0);
  assert.equal(elapsedMsToFocusMinutes(5_000), 0);
  assert.equal(elapsedMsToFocusMinutes(15_000), 1);
  assert.equal(elapsedMsToFocusMinutes(60_000), 1);
  assert.equal(elapsedMsToFocusMinutes(150_000), 3);
});

test('findExtremeLapIds identifies fastest and slowest laps when >= 2 laps exist', () => {
  assert.deepEqual(findExtremeLapIds([]), { fastestId: null, slowestId: null });
  assert.deepEqual(findExtremeLapIds([{ id: 1, totalMs: 5000, splitMs: 5000 }]), {
    fastestId: null,
    slowestId: null,
  });

  const laps = [
    { id: 1, totalMs: 5000, splitMs: 5000 },
    { id: 2, totalMs: 8200, splitMs: 3200 },
    { id: 3, totalMs: 15600, splitMs: 7400 },
  ];
  assert.deepEqual(findExtremeLapIds(laps), { fastestId: 2, slowestId: 3 });
});

test('getLast7DaysSeries, recordFocusHistoryEntry, and computeStreakDays work cleanly', () => {
  let history = {};
  history = recordFocusHistoryEntry(history, '2026-12-03', 25, 1);
  history = recordFocusHistoryEntry(history, '2026-12-04', 50, 2);
  history = recordFocusHistoryEntry(history, '2026-12-05', 30, 1);
  history = recordFocusHistoryEntry(history, '2026-12-05', 15, 1);

  const series = getLast7DaysSeries(history, '2026-12-05');
  assert.equal(series.length, 7);
  assert.equal(series[0].dateKey, '2026-11-29');
  assert.equal(series[6].dateKey, '2026-12-05');
  assert.equal(series[6].isToday, true);
  assert.equal(series[6].minutes, 45);
  assert.equal(series[6].sessions, 2);

  assert.equal(computeStreakDays(history, '2026-12-05'), 3);
  // Also keeps streak alive if today has 0 minutes so far but yesterday had focus
  assert.equal(computeStreakDays(history, '2026-12-06'), 3);
  // A missed day is a rest day: up to two in any 7 days leave the streak as it is
  assert.equal(computeStreakDays(history, '2026-12-07'), 3);
  assert.equal(computeStreakDays(history, '2026-12-08'), 3);
  assert.equal(computeStreakDays(history, '2026-12-09'), 0);
});

test('a streak goes on past two weeks, and a year of days stays small on the device', () => {
  let history = {};
  const key = (n) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
  for (let n = 0; n < 500; n += 1) history = recordFocusHistoryEntry(history, key(n), 25, 1);
  assert.ok(computeStreakDays(history, key(499)) >= 366);
  assert.ok(Object.keys(history).length <= 400);
  assert.ok(JSON.stringify(history).length < 20_000);
  let short = {};
  for (let n = 0; n < 30; n += 1) short = recordFocusHistoryEntry(short, key(n), 25, 1);
  assert.equal(computeStreakDays(short, key(29)), 30);
});
