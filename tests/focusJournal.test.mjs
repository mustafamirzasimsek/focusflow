import assert from 'node:assert/strict';
import test from 'node:test';
import { createFocusJournal } from '../src/utils/focusJournal.ts';
import { POMODORO_RECEIPT_KEYS as keys, readPendingReceipts } from '../src/utils/pomodoroReceipt.ts';

const today = '2026-12-23';
const at = Date.UTC(2026, 11, 23, 9);
const focus = (n, taskId = null) => ({
  id: `web-pomodoro-${at + n}`, completedAt: at + n, dateKey: today, minutes: 25, taskId, todoTitle: null,
});
const watch = (n, minutes) => ({ ...focus(n), id: `stopwatch-${n}`, minutes, mode: 'stopwatch' });
const idle = { phase: 'kisa_mola', presetId: 'klasik', customDurations: {}, cycleCount: 1, focusedTodoId: null, endTimestamp: null, pausedSeconds: 300 };

/** One phone (or browser tab): records shared through `db`, the timer record in `own`. */
function open(db, own = {}, fault = {}) {
  const counted = [];
  const journal = createFocusJournal({
    todayKey: () => today,
    storage: {
      getItem: async (key) => db.get(key) ?? null,
      setItem: async (key, raw) => {
        if (fault.records?.(key)) throw new Error('No space');
        db.set(key, raw);
      },
    },
    writeTimer: async (raw) => {
      if (fault.timer) throw new Error('No space');
      own.raw = raw;
    },
    countOnTask: async (receipt) => { counted.push(receipt.id); },
  });
  const parse = (key, empty) => JSON.parse(db.get(key) ?? JSON.stringify(empty));
  journal.hydrate({ history: parse(keys.history, {}), daily: parse(keys.daily, { dateKey: today, completedSessions: 0, totalFocusMinutes: 0 }), log: parse(keys.log, []) });
  journal.restore(readPendingReceipts(own.raw ?? null));
  journal.allowTimerWrites();
  if (own.raw) { // The app puts the restored timer back on screen, which saves it again.
    const { pendingCompletions: _, ...timer } = JSON.parse(own.raw);
    void journal.saveTimer(timer);
  }
  return { journal, counted };
}
const totals = (db) => ({
  history: JSON.parse(db.get(keys.history) ?? '{}')[today], daily: JSON.parse(db.get(keys.daily) ?? 'null'), log: JSON.parse(db.get(keys.log) ?? '[]').map(({ id }) => id),
});
const seen = ({ journal }) => { const { history, daily, log } = journal.view(); return [history[today]?.minutes ?? 0, daily.totalFocusMinutes, log.length]; };

test('a session that cannot be written is still counted on screen, waits in the timer record and is written once', async () => {
  const db = new Map(), own = {}, fault = { records: () => true };
  const app = open(db, own, fault);
  assert.notEqual(await app.journal.record(focus(1), idle), null);
  assert.deepEqual(seen(app), [25, 25, 1]);
  assert.equal(JSON.parse(own.raw).phase, 'kisa_mola');
  assert.deepEqual(readPendingReceipts(own.raw), [focus(1)]);
  assert.notEqual(await app.journal.flush(), null);
  assert.deepEqual(seen(app), [25, 25, 1], 'trying again does not count it again');
  fault.records = null;
  assert.equal(await app.journal.flush(), null);
  assert.deepEqual(seen(app), [25, 25, 1]);
  assert.equal(totals(db).history.sessions, 1);
  assert.deepEqual(readPendingReceipts(own.raw), []);
});

test('several waiting sessions are each counted once, wherever the app is closed in between', async () => {
  for (const stop of [keys.history, keys.daily, keys.log]) for (const order of [1, 2, 3]) {
    const db = new Map(), own = {}, fault = { records: () => true };
    const app = open(db, own, fault);
    await app.journal.record(focus(1, 'a'), idle);
    await app.journal.record(watch(2, 40));
    await app.journal.record(focus(3, 'a'), idle);
    let left = order;
    fault.records = (key) => key === stop && --left === 0;
    await app.journal.flush();
    const next = open(db, own); // The app was killed; only what reached the device is left.
    assert.deepEqual(seen(next), [90, 90, 3]);
    assert.equal(await next.journal.flush(), null);
    assert.deepEqual([totals(db).history.minutes, totals(db).history.sessions, totals(db).daily.totalFocusMinutes, totals(db).log.length], [90, 3, 90, 3], `${stop} #${order}`);
    assert.deepEqual(readPendingReceipts(own.raw), []);
  }
});

test('the records are written even when the timer record itself is refused', async () => {
  const db = new Map(), own = {}, fault = { timer: true };
  const app = open(db, own, fault);
  assert.notEqual(await app.journal.record(focus(1), idle), null);
  assert.equal(totals(db).history.sessions, 1);
  assert.equal(app.journal.waiting().length, 0);
  // Reopened with the old deadline: the same session is recognised, not awarded again.
  assert.equal(open(db, own).journal.knows(focus(1).id), true);
  fault.timer = false;
  assert.equal(await app.journal.flush(), null);
  assert.equal(JSON.parse(own.raw).phase, 'kisa_mola');
});

test('a second tab adds to what the first one wrote', async () => {
  const db = new Map();
  const first = open(db), second = open(db);
  await first.journal.record(watch(1, 30));
  await second.journal.record(watch(2, 20));
  assert.equal(totals(db).history.minutes, 50);
  assert.equal(totals(db).daily.totalFocusMinutes, 50);
  assert.deepEqual(totals(db).log.toSorted(), ['stopwatch-1', 'stopwatch-2']);
  assert.deepEqual(seen(second), [50, 50, 2]);
});

test('a copied tab that reaches the same deadline does not count the session again', async () => {
  const db = new Map();
  const first = open(db), copy = open(db);
  await Promise.all([first.journal.record(focus(1), idle), copy.journal.record(focus(1), idle)]);
  await copy.journal.record(focus(1), idle);
  assert.deepEqual([totals(db).history.sessions, totals(db).daily.completedSessions, totals(db).log.length], [1, 1, 1]);
});

test('timer changes made while a session waits keep it in the record', async () => {
  const db = new Map(), own = {};
  const app = open(db, own, { records: () => true });
  await app.journal.record(focus(1), idle);
  const running = { ...idle, phase: 'odak', endTimestamp: at + 9e6, pausedSeconds: null };
  await app.journal.saveTimer(running);
  assert.equal(JSON.parse(own.raw).endTimestamp, at + 9e6);
  assert.deepEqual(readPendingReceipts(own.raw), [focus(1)]);
});

test('an unread timer record is never overwritten', async () => {
  const own = { raw: 'unread' };
  const journal = createFocusJournal({ todayKey: () => today, storage: { getItem: async () => null, setItem: async () => {} }, writeTimer: async (raw) => { own.raw = raw; }, countOnTask: async () => {} });
  assert.equal(await journal.saveTimer(idle), false);
  assert.equal(own.raw, 'unread');
});

test('waiting sessions are read from old and new timer records and damaged ones are skipped', () => {
  const read = (extra) => readPendingReceipts(JSON.stringify({ ...idle, ...extra }));
  assert.deepEqual(read({}), []);
  assert.deepEqual(read({ pendingCompletion: focus(1) }), [focus(1)]);
  assert.deepEqual(read({ pendingCompletions: [focus(1), { id: 'x' }, null, watch(2, 400)] }), [focus(1), watch(2, 400)]);
  assert.deepEqual(read({ endTimestamp: at, pendingCompletion: { ...focus(1), minutes: 0 } }), []);
  for (const raw of [null, '', '{', 'null', '5']) assert.deepEqual(readPendingReceipts(raw), []);
});

test('two tabs interleaving: the one cut before its log row does not count its session twice', async () => {
  for (const stop of [keys.daily, keys.log]) {
    const db = new Map(), own = {}, fault = { records: (key) => key === stop };
    const first = open(db, own, fault);
    assert.notEqual(await first.journal.record(focus(1, 'a'), idle), null); // History is written, then the write stops.
    assert.equal(await open(db).journal.record(focus(2, 'a'), idle), null);
    fault.records = null;
    assert.equal(await first.journal.flush(), null);
    assert.deepEqual([totals(db).history.sessions, totals(db).history.minutes, totals(db).daily.completedSessions, totals(db).daily.totalFocusMinutes, totals(db).log.length], [2, 50, 2, 50, 2], stop);
  }
});

test('ending a focus early moves the timer on and keeps its minutes in one write', async () => {
  const db = new Map(), own = {}, writes = [];
  const early = { ...focus(1, 'a'), minutes: 12, partial: true, plannedMinutes: 25 };
  const app = open(db, { get raw() { return own.raw; }, set raw(value) { own.raw = value; writes.push(JSON.parse(value)); } });
  const next = { ...idle, cycleCount: 0 };
  assert.equal(await app.journal.record(early, next), null);
  assert.deepEqual([writes[0].phase, writes[0].cycleCount, writes[0].pendingCompletions], ['kisa_mola', 0, [early]]);
  assert.deepEqual(seen(app), [12, 12, 1]);
  assert.deepEqual([totals(db).history.sessions, totals(db).daily.completedSessions], [0, 0]);
  assert.deepEqual(app.counted, [], 'the task does not get a session');
  assert.equal(app.journal.knows(early.id), true);
  await app.journal.record(early);
  assert.deepEqual(seen(app), [12, 12, 1]);
});
