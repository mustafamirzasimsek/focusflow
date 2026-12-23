import assert from 'node:assert/strict';
import test from 'node:test';
import { CORRUPT_BACKUP_SUFFIX } from '../src/storage/guardedJson.ts';
import { createPomodoroCheckpointQueue, NATIVE_POMODORO_KEY, nativePomodoroCompletionId } from '../src/utils/pomodoroCheckpoint.ts';
import { markPomodoroTodo, persistNativePomodoroReceipt, POMODORO_RECEIPT_KEYS, readPendingReceipts } from '../src/utils/pomodoroReceipt.ts';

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
