import assert from 'node:assert/strict';
import test from 'node:test';
import { getLast7DaysSeries, recordFocusHistoryEntry } from '../src/storage/focusHistoryStorage.ts';
import { getLocalDateKey } from '../src/utils/pomodoroHelpers.ts';
import { formatFocusMinutes, plannedMinutesOf, weeklySplit } from '../src/utils/weeklySplit.ts';

const TODAY = '2026-12-24';
let nextId = 0;
/** A session `back` days before today, at noon unless told otherwise. */
const session = (back, minutes, extra = {}, hour = 12, minute = 0) => ({
  id: `s${nextId += 1}`, mode: 'pomodoro', minutes, completedAt: new Date(2026, 11, 24 - back, hour, minute).getTime(), ...extra,
});
const historyFrom = (log) => log.reduce(
  (history, { completedAt, minutes }) => recordFocusHistoryEntry(history, getLocalDateKey(new Date(completedAt)), minutes), {});
const chartTotal = (history) => getLast7DaysSeries(history, TODAY).reduce((sum, { minutes }) => sum + minutes, 0);
const brief = (rows) => rows.map(({ kind, title, minutes }) => [kind, title, minutes]);

test('minutes gather per task, longest first, with focus without a task as its own row', () => {
  const log = [
    session(0, 25, { taskId: 'a', todoTitle: 'Matematik' }),
    session(1, 50, { taskId: 'b', todoTitle: 'Rapor' }),
    session(2, 45, { taskId: 'a', todoTitle: 'Matematik' }),
    session(3, 10),
    session(3, 5, { taskId: null, todoTitle: null, mode: 'stopwatch' }),
  ];
  const rows = weeklySplit(log, historyFrom(log), TODAY);
  assert.deepEqual(rows, [
    { key: 'task:a', title: 'Matematik', kind: 'task', minutes: 70 },
    { key: 'task:b', title: 'Rapor', kind: 'task', minutes: 50 },
    { key: 'none', title: null, kind: 'none', minutes: 15 },
  ]);
});

test('only the 7 days of the chart count, from the first minute to the last', () => {
  const inside = [session(6, 20, { todoTitle: 'İlk' }, 0, 0), session(0, 30, { todoTitle: 'Son' }, 23, 59)];
  const outside = [session(7, 90, { todoTitle: 'Eski' }, 23, 59), session(-1, 40, { todoTitle: 'Yarın' }, 0, 0)];
  const log = [...inside, ...outside];
  assert.deepEqual(brief(weeklySplit(log, historyFrom(log), TODAY)), [['task', 'Son', 30], ['task', 'İlk', 20]]);
});

test('a renamed task stays one row under its latest name, two tasks with one name stay two', () => {
  const renamed = [
    session(3, 25, { taskId: 'a', todoTitle: 'Mat' }),
    session(0, 25, { taskId: 'a', todoTitle: 'Matematik' }),
  ];
  assert.deepEqual(brief(weeklySplit(renamed, historyFrom(renamed), TODAY)), [['task', 'Matematik', 50]]);
  const twins = [
    session(0, 25, { taskId: 'a', todoTitle: 'Tekrar' }),
    session(1, 30, { taskId: 'b', todoTitle: 'Tekrar' }),
    session(2, 10, { todoTitle: 'Tekrar' }),
  ];
  const rows = weeklySplit(twins, historyFrom(twins), TODAY);
  assert.deepEqual(rows.map(({ key, minutes }) => [key, minutes]), [['task:b', 30], ['task:a', 25], ['title:Tekrar', 10]]);
});

test('sessions of an older version, known only by title, join the one task with that title', () => {
  const log = [
    session(0, 25, { taskId: 'a', todoTitle: 'Matematik' }),
    session(4, 50, { todoTitle: ' Matematik ' }),
    session(5, 15, { todoTitle: 'Fizik' }),
    session(5, 10, { todoTitle: 'Fizik' }),
  ];
  assert.deepEqual(brief(weeklySplit(log, historyFrom(log), TODAY)), [['task', 'Matematik', 75], ['task', 'Fizik', 25]]);
});

test('a task whose name was never written reads as no task', () => {
  const log = [
    session(0, 25, { taskId: 'gone', todoTitle: null }),
    session(1, 10, { todoTitle: '  ' }),
    // The other session of this one knows its name.
    session(2, 5, { taskId: 'a', todoTitle: '' }),
    session(3, 5, { taskId: 'a', todoTitle: 'Okuma' }),
  ];
  assert.deepEqual(brief(weeklySplit(log, historyFrom(log), TODAY)), [['none', null, 35], ['task', 'Okuma', 10]]);
});

test('rows past the limit and minutes the log no longer has go into one last row', () => {
  const log = [60, 50, 40, 30, 20, 10].map((minutes, n) => session(n, minutes, { taskId: `t${n}`, todoTitle: `İş ${n}` }));
  const known = historyFrom(log);
  assert.deepEqual(brief(weeklySplit(log, known, TODAY)).at(-1), ['other', null, 30]);
  assert.equal(weeklySplit(log, known, TODAY).length, 5);
  // Bigger than any task, still last.
  const more = recordFocusHistoryEntry(known, TODAY, 100);
  assert.deepEqual(brief(weeklySplit(log, more, TODAY, 2)), [['task', 'İş 0', 60], ['task', 'İş 1', 50], ['other', null, 200]]);
  assert.deepEqual(brief(weeklySplit([], known, TODAY)), [['other', null, 210]]);
  assert.deepEqual(weeklySplit([], {}, TODAY), []);
});

test('a log that knows more than the history gives up its oldest sessions, never below zero', () => {
  const log = [session(0, 25, { todoTitle: 'Yeni' }), session(5, 40, { todoTitle: 'Eski' })];
  const history = recordFocusHistoryEntry({}, TODAY, 35);
  assert.deepEqual(brief(weeklySplit(log, history, TODAY)), [['task', 'Yeni', 25], ['task', 'Eski', 10]]);
  assert.deepEqual(weeklySplit(log, {}, TODAY), []);
});

test('the rows always add up to the chart, whatever the records hold', () => {
  let seed = 7;
  const random = () => {
    seed = (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return seed / 4_294_967_296;
  };
  const pick = (list) => list[Math.floor(random() * list.length)];
  for (let round = 0; round < 1500; round += 1) {
    const log = Array.from({ length: Math.floor(random() * 25) }, () => session(
      Math.floor(random() * 10) - 1, pick([0, 1, 25, 50, 12.4, Number.NaN]),
      { taskId: pick([undefined, null, 'a', 'b', 'c']), todoTitle: pick([undefined, null, '', 'Bir', 'İki', 'Üç', 'Dört', 42]) },
      Math.floor(random() * 24)));
    let history = historyFrom(log.filter(() => random() < 0.8));
    if (random() < 0.5) history = recordFocusHistoryEntry(history, '2026-12-20', Math.floor(random() * 200));
    const before = JSON.stringify(log);
    const rows = weeklySplit(log, history, TODAY);
    assert.equal(rows.reduce((sum, { minutes }) => sum + minutes, 0), chartTotal(history));
    assert.ok(rows.every(({ minutes }) => Number.isInteger(minutes) && minutes > 0));
    assert.equal(new Set(rows.map(({ key }) => key)).size, rows.length);
    assert.ok(rows.every(({ kind, title }) => (kind === 'task') === (title !== null)));
    assert.ok(rows.length <= 5 && rows.slice(0, -1).every(({ kind }) => kind !== 'other'));
    assert.equal(JSON.stringify(log), before);
  }
});

test('durations and planned minutes read the way the card shows them', () => {
  assert.equal(formatFocusMinutes(130, 'tr'), '2 sa 10 dk');
  assert.equal(formatFocusMinutes(130, 'en'), '2 h 10 min');
  assert.equal(formatFocusMinutes(120, 'tr'), '2 sa');
  assert.equal(formatFocusMinutes(45, 'en'), '45 min');
  assert.equal(formatFocusMinutes(0, 'tr'), '0 dk');
  assert.equal(plannedMinutesOf(session(0, 12, { partial: true, plannedMinutes: 25 })), 25);
  assert.equal(plannedMinutesOf(session(0, 12, { partial: true })), null);
  assert.equal(plannedMinutesOf(session(0, 25, { plannedMinutes: 25 })), null);
  assert.equal(plannedMinutesOf(session(0, 12, { partial: true, plannedMinutes: 'x' })), null);
});
