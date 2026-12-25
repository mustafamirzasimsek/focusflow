import assert from 'node:assert/strict';
import test from 'node:test';
import { CORRUPT_BACKUP_SUFFIX } from '../src/storage/guardedJson.ts';
import { createPomodoroCheckpointQueue, NATIVE_POMODORO_KEY, nativePomodoroCompletionId } from '../src/utils/pomodoroCheckpoint.ts';
import { createFocusReceipt, markPomodoroTodo, persistNativePomodoroReceipt, POMODORO_RECEIPT_KEYS, readPendingReceipts } from '../src/utils/pomodoroReceipt.ts';

const keys = POMODORO_RECEIPT_KEYS;
const completedAt = Date.UTC(2026, 11, 15, 15);
const receipt = {
  id: nativePomodoroCompletionId(completedAt), completedAt, dateKey: '2026-12-15',
  minutes: 25, taskId: 'linked', todoTitle: 'Sample task',
};
const nextPhase = {
  phase: 'kisa_mola', presetId: 'classic', customDurations: {}, cycleCount: 1,
  focusedTodoId: 'linked', endTimestamp: null, pausedSeconds: 300,
};
const tasksKey = 'tasks';
const initial = () => new Map([
  [keys.history, JSON.stringify({'2026-12-14': { minutes: 17, sessions: 1 }, '2026-12-15': { minutes: 10, sessions: 1 }})],
  [keys.daily, JSON.stringify({ dateKey: '2026-12-15', completedSessions: 1, totalFocusMinutes: 10 })],
  [keys.log, JSON.stringify([{ id: 'previous', minutes: 10, mode: 'stopwatch', completedAt: completedAt-60000, todoTitle: null }])],
  [tasksKey, JSON.stringify([{ id: 'linked', pomodoroCount: 2, title: 'Keep existing title' }, { id: 'other', title: 'Keep the other task' }])],
]);

function makeDevice(db, fault = undefined) {
  let done = false;
  const writes = [];
  const io = {
    getItem: async key => db.get(key) ?? null,
    setItem: async (key, value) => {
      writes.push(key);
      if (fault?.key === key && !done) {
        done = true;
        if (fault.after) db.set(key, value);
        throw new Error('Simulated app stop / storage fault');
      }
      db.set(key, value);
    },
  };
  const saveTask = async receipt => {
    const items = JSON.parse(db.get(tasksKey));
    const next = markPomodoroTodo(items, receipt);
    if (next !== items) await io.setItem(tasksKey, JSON.stringify(next));
  };
  const journal = createPomodoroCheckpointQueue(raw => io.setItem(NATIVE_POMODORO_KEY, raw));
  return { io, saveTask, journal, writes };
}

for (const key of [keys.history, keys.daily, tasksKey, keys.log, NATIVE_POMODORO_KEY]) {
  for (const after of [false, true]) {
    test(`reopen after interruption ${after ? 'after' : 'before'} committing ${key}: one receipt in all records`, async () => {
      const db = initial();
      await makeDevice(db).journal.checkpoint({ ...nextPhase, pendingCompletion: receipt });
      const first = makeDevice(db, { key, after });
      await assert.rejects(async () => {
        await persistNativePomodoroReceipt(receipt, receipt.dateKey, first.io, first.saveTask);
        await first.journal.checkpoint(nextPhase);
      });
      // Killed app: start over from the durable checkpoint with entirely new in-memory handles.
      const reopen = makeDevice(db);
      const [pending] = readPendingReceipts(db.get(NATIVE_POMODORO_KEY) ?? null);
      if (pending) {
        await persistNativePomodoroReceipt(pending, receipt.dateKey, reopen.io, reopen.saveTask);
        await reopen.journal.checkpoint(nextPhase);
      }
      assert.deepEqual(readPendingReceipts(db.get(NATIVE_POMODORO_KEY)), []);
      assert.equal(JSON.parse(db.get(keys.history))['2026-12-15'].sessions, 2);
      assert.equal(JSON.parse(db.get(keys.history))['2026-12-15'].minutes, 35);
      assert.deepEqual(JSON.parse(db.get(keys.history))['2026-12-14'], { minutes: 17, sessions: 1 });
      assert.equal(JSON.parse(db.get(keys.daily)).completedSessions, 2);
      assert.equal(JSON.parse(db.get(keys.daily)).totalFocusMinutes, 35);
      assert.deepEqual(JSON.parse(db.get(keys.log)).map(x => x.id), [receipt.id, 'previous']);
      assert.equal(JSON.parse(db.get(tasksKey))[0].pomodoroCount, 3);
      assert.equal(JSON.parse(db.get(tasksKey))[1].title, 'Keep the other task');
      assert.equal(JSON.parse(db.get(NATIVE_POMODORO_KEY)).endTimestamp, null);
    });
  }
}

const broken = {
  'history cut short': [keys.history, '{"2026-12-14":{"minutes":1'],
  'history with an unknown day': [keys.history, JSON.stringify({ x: { minutes: 25, sessions: 1 }, '2026-12-14': { minutes: 17, sessions: 1 } })],
  'history with half minutes': [keys.history, JSON.stringify({ '2026-12-14': { minutes: 16.6, sessions: 1 } })],
  'daily total cut short': [keys.daily, '{oops'],
  'daily total emptied': [keys.daily, 'null'],
  'session log cut short': [keys.log, '[{"id":'],
  'session log with half minutes': [keys.log, JSON.stringify([{ id: 'previous', minutes: 9.5, mode: 'stopwatch', completedAt: completedAt - 60000 }])],
  'session log with one odd row': [keys.log, JSON.stringify([{ id: 1 }, { id: 'previous', minutes: 10, mode: 'stopwatch', completedAt: completedAt - 60000, todoTitle: null }])],
};
for (const [name, [key, raw]] of Object.entries(broken)) {
  test(`${name}: the finished session is recorded, readable rows stay and the original is set aside`, async () => {
    const db = initial();
    db.set(key, raw);
    const device = makeDevice(db);
    const first = await persistNativePomodoroReceipt(receipt, receipt.dateKey, device.io, device.saveTask);
    const again = await persistNativePomodoroReceipt(receipt, receipt.dateKey, device.io, device.saveTask);
    assert.equal(db.get(key + CORRUPT_BACKUP_SUFFIX), raw);
    assert.equal(first.history['2026-12-15'].minutes, key === keys.history ? 25 : 35);
    if (raw.includes('2026-12-14') && raw.endsWith('}')) assert.equal(first.history['2026-12-14'].minutes, 17);
    assert.equal(first.daily.totalFocusMinutes, 35);
    assert.equal(first.daily.completedSessions, 2);
    assert.equal(first.log[0].id, receipt.id);
    if (raw.includes('previous')) assert.equal(first.log[1].id, 'previous');
    assert.deepEqual(again, first);
    assert.deepEqual(JSON.parse(db.get(keys.daily)), first.daily);
    assert.equal(JSON.parse(db.get(tasksKey))[0].pomodoroCount, 3);
    db.delete(key + CORRUPT_BACKUP_SUFFIX);
    await persistNativePomodoroReceipt({ ...receipt, id: nativePomodoroCompletionId(completedAt + 1), completedAt: completedAt + 1 }, receipt.dateKey, device.io, async () => {});
    assert.equal(db.has(key + CORRUPT_BACKUP_SUFFIX), false, 'the record is healthy again');
  });
}

test('a damaged record that cannot be set aside is left alone and the receipt waits', async () => {
  const db = initial();
  db.set(keys.history, '{ bad');
  const device = makeDevice(db, { key: keys.history + CORRUPT_BACKUP_SUFFIX, after: false });
  await assert.rejects(persistNativePomodoroReceipt(receipt, receipt.dateKey, device.io, device.saveTask));
  assert.equal(db.get(keys.history), '{ bad');
});

test('a previous-day recovery does not add to today, resurrect a deleted task or replay an existing log', async () => {
  const db = initial();
  db.set(tasksKey, JSON.stringify([{id:'other',title:'Kept'}]));
  const { io, saveTask } = makeDevice(db);
  const today = '2026-12-16';
  const oldDaily = db.get(keys.daily);
  await persistNativePomodoroReceipt(receipt, today, io, saveTask);
  const state = await persistNativePomodoroReceipt(receipt, today, io, saveTask);
  assert.equal(state.daily.dateKey, today);
  assert.equal(state.daily.completedSessions, 0);
  assert.equal(db.get(keys.daily), oldDaily);
  assert.equal(state.history[receipt.dateKey].sessions, 2);
  assert.equal(state.log.filter(({id}) => id === receipt.id).length, 1);
  assert.deepEqual(JSON.parse(db.get(tasksKey)), [{id:'other',title:'Kept'}]);
});

test('a browser reload recovers a web receipt without duplicating history or linked task once replayed', async () => {
  const db = initial();
  const webReceipt = { ...receipt, id: `web-pomodoro-${completedAt}` };
  const read = () => readPendingReceipts(JSON.stringify({ ...nextPhase, pendingCompletion: webReceipt }))[0];
  assert.equal(read()?.id, webReceipt.id);
  const first = makeDevice(db, { key: keys.log, after: false });
  await assert.rejects(persistNativePomodoroReceipt(webReceipt, receipt.dateKey, first.io, first.saveTask));
  const reopened = makeDevice(db);
  await persistNativePomodoroReceipt(read(), receipt.dateKey, reopened.io, reopened.saveTask);
  await persistNativePomodoroReceipt(read(), receipt.dateKey, reopened.io, reopened.saveTask);
  assert.equal(JSON.parse(db.get(keys.history))[receipt.dateKey].minutes, 35);
  assert.equal(JSON.parse(db.get(tasksKey))[0].pomodoroCount, 3);
  assert.equal(JSON.parse(db.get(keys.log)).filter(x => x.id === webReceipt.id).length, 1);
});

test('recording a session keeps the earlier days that a long streak is counted from', async () => {
  const db = initial();
  const days = Object.fromEntries(Array.from({ length: 40 }, (_, n) => [new Date(Date.UTC(2026, 11, 14 - n)).toISOString().slice(0, 10), { minutes: 25, sessions: 1 }]));
  db.set(keys.history, JSON.stringify(days));
  const device = makeDevice(db);
  await persistNativePomodoroReceipt(receipt, receipt.dateKey, device.io, device.saveTask);
  assert.equal(Object.keys(JSON.parse(db.get(keys.history))).length, 41);
});

/** Sessions of 25, 26, 27… minutes, a second apart. */
const session = (n, extra = {}) => ({
  ...receipt, id: nativePomodoroCompletionId(completedAt + n * 1000), completedAt: completedAt + n * 1000, minutes: 25 + n, ...extra,
});
const persist = (device, item) => persistNativePomodoroReceipt(item, receipt.dateKey, device.io, device.saveTask);

for (const stop of [keys.daily, tasksKey, keys.log]) {
  test(`tab A is cut before ${stop}, tab B records its own session, then A tries again: both count once`, async () => {
    const db = initial();
    await assert.rejects(persist(makeDevice(db, { key: stop, after: false }), session(0)));
    // More than one session of the other tab may come in between.
    for (const n of [1, 2, 3]) await persist(makeDevice(db), session(n));
    await persist(makeDevice(db), session(0));
    await persist(makeDevice(db), session(0));
    const day = JSON.parse(db.get(keys.history))[receipt.dateKey];
    const daily = JSON.parse(db.get(keys.daily));
    const minutes = 10 + 25 + 26 + 27 + 28;
    assert.deepEqual([day.minutes, day.sessions, daily.totalFocusMinutes, daily.completedSessions], [minutes, 5, minutes, 5]);
    assert.equal(JSON.parse(db.get(tasksKey))[0].pomodoroCount, 2 + 4);
    assert.equal(JSON.parse(db.get(keys.log)).length, 5);
  });
}

test('each record remembers its last eight sessions and still names the newest for older versions', async () => {
  const db = initial();
  // What version 2.1.0 left behind: one id, no list.
  db.set(keys.daily, JSON.stringify({ dateKey: receipt.dateKey, completedSessions: 1, totalFocusMinutes: 10, lastPomodoroReceiptId: 'stopwatch-old' }));
  const device = makeDevice(db);
  await persist(device, session(0));
  assert.deepEqual(JSON.parse(db.get(keys.daily)).receiptIds, ['stopwatch-old', session(0).id]);
  for (let n = 1; n < 12; n += 1) await persist(device, session(n));
  for (const record of [JSON.parse(db.get(keys.history))[receipt.dateKey], JSON.parse(db.get(keys.daily)), JSON.parse(db.get(tasksKey))[0]]) {
    assert.equal(record.lastPomodoroReceiptId, session(11).id);
    assert.deepEqual(record.receiptIds, Array.from({ length: 8 }, (_, n) => session(n + 4).id));
  }
});

test('a year of busy days stays small: only the last days keep the list of ids', async () => {
  const day = (n) => new Date(Date.UTC(2026, 11, 15 - n)).toISOString().slice(0, 10);
  const ids = Array.from({ length: 8 }, (_, n) => nativePomodoroCompletionId(n));
  const row = { minutes: 200, sessions: 8, lastPomodoroReceiptId: ids[7], receiptIds: ids };
  const db = initial();
  db.set(keys.history, JSON.stringify(Object.fromEntries(Array.from({ length: 390 }, (_, n) => [day(n + 1), row]))));
  await persist(makeDevice(db), session(0));
  const history = JSON.parse(db.get(keys.history));
  assert.deepEqual(history[day(1)], row);
  assert.deepEqual(history[day(2)], { minutes: 200, sessions: 8, lastPomodoroReceiptId: ids[7] });
  assert.deepEqual(history[day(0)].receiptIds, [session(0).id]);
});

test('an ended-early focus adds its minutes, but no session and nothing to the task', async () => {
  const db = initial();
  const { io, saveTask } = makeDevice(db);
  const partial = session(0, { minutes: 12, partial: true, plannedMinutes: 25, category: 'is' });
  for (let i = 0; i < 2; i += 1) await persistNativePomodoroReceipt(partial, receipt.dateKey, io, saveTask);
  const day = JSON.parse(db.get(keys.history))[receipt.dateKey];
  const daily = JSON.parse(db.get(keys.daily));
  assert.deepEqual([day.minutes, day.sessions, daily.totalFocusMinutes, daily.completedSessions], [22, 1, 22, 1]);
  assert.deepEqual(JSON.parse(db.get(tasksKey)), JSON.parse(initial().get(tasksKey)));
  assert.equal(markPomodoroTodo([{ id: 'linked' }], partial)[0].pomodoroCount, undefined);
  assert.deepEqual(JSON.parse(db.get(keys.log))[0], {
    id: partial.id, mode: 'pomodoro', minutes: 12, todoTitle: 'Sample task', completedAt, taskId: 'linked', category: 'is', partial: true, plannedMinutes: 25,
  });
});

test('a day with only an ended-early focus is kept, and a full session keeps its task and category', async () => {
  const db = new Map([[tasksKey, '[]']]);
  const device = makeDevice(db);
  await persist(device, session(0, { minutes: 3, partial: true }));
  const { sessions, minutes } = JSON.parse(db.get(keys.history))[receipt.dateKey];
  assert.deepEqual([sessions, minutes], [0, 3]);
  await persist(device, session(1, { category: 'acil' }));
  const [row] = JSON.parse(db.get(keys.log));
  assert.deepEqual([row.taskId, row.category, 'partial' in row, 'plannedMinutes' in row], ['linked', 'acil', false, false]);
});

test('what the timer hands over is a receipt that older versions also accept while it waits', () => {
  const todos = [{ id: 'linked', title: 'Makale', category: 'kisisel' }];
  const base = { completedAt, taskId: 'linked', todos };
  const early = createFocusReceipt({ ...base, platform: 'web', minutes: 12, partial: true, plannedMinutes: 25 });
  assert.equal(early.id, `web-pomodoro-${completedAt}`);
  assert.deepEqual([early.minutes, early.category, early.todoTitle, early.partial, early.plannedMinutes, early.mode], [12, 'kisisel', 'Makale', true, 25, undefined]);
  const full = createFocusReceipt({ ...base, platform: 'native', minutes: 25, taskId: 'gone' });
  assert.deepEqual([full.id, full.todoTitle, 'category' in full, 'partial' in full], [`native-pomodoro-${completedAt}`, null, false, false]);
  for (const minutes of [0.4, 500]) {
    const { minutes: kept } = createFocusReceipt({ ...base, platform: 'web', minutes });
    assert.ok(kept >= 1 && kept <= 180);
  }
  assert.deepEqual(readPendingReceipts(JSON.stringify({ ...nextPhase, pendingCompletions: [early, full] })), [early, full]);
});
