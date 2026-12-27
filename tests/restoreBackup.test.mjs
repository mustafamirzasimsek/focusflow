import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createBackup } from '../src/utils/backup.ts';
import { createStoredList, shareStoredList } from '../src/storage/guardedJson.ts';
import { MAX_LOG_ENTRIES } from '../src/storage/sessionLogStorage.ts';
import { salvageTodos } from '../src/storage/todoRecords.ts';
import { salvageCountdowns } from '../src/utils/countdown.ts';
import { createFocusJournal } from '../src/utils/focusJournal.ts';
import { POMODORO_RECEIPT_KEYS as keys } from '../src/utils/pomodoroReceipt.ts';
import {
  addMissing, describeFailure, describePlan, describeSkipped, isDayKey, MAX_BACKUP_SIZE,
  mergeDailyStats, mergeFocusHistory, mergeSessionLog, mergeTodos, planRestore, readBackup,
} from '../src/utils/restoreBackup.ts';
import { createStarterTodos } from '../src/utils/todoHelpers.ts';
import { createTodoWriteQueue } from '../src/utils/todoWriteQueue.ts';

const today = '2026-12-24';
const at = Date.UTC(2026, 11, 24, 9);
const TODOS = 'todos', COUNTDOWNS = 'countdowns';
const todo = (id, extra = {}) => ({ id, title: 'Görev ' + id, category: 'genel', priority: 'orta', completed: false, createdAt: at, ...extra });
const event = (id, extra = {}) => ({ id, title: 'Sınav ' + id, kind: 'exam', targetMs: at + 9e8, ...extra });
const session = (n, extra = {}) => ({ id: `web-pomodoro-${at + n}`, mode: 'pomodoro', minutes: 25, todoTitle: null, completedAt: at + n, ...extra });
const receipt = (n) => ({ id: `web-pomodoro-${at + n}`, completedAt: at + n, dateKey: today, minutes: 25, taskId: null, todoTitle: null });
const full = {
  todos: [todo('a', { note: 'Not', subtasks: [{ id: 's', title: 'Adım', done: true }] }), todo('b', { completed: true, completedAt: at })],
  countdowns: [event('1'), event('2', { kind: 'special_day' })],
  dailyStats: { dateKey: today, completedSessions: 2, totalFocusMinutes: 50 },
  focusHistory: { '2026-12-20': { minutes: 75, sessions: 3 }, [today]: { minutes: 50, sessions: 2 } },
  sessionLog: [session(2, { taskId: 'a', category: 'is' }), session(1), session(-4e8)],
};
const file = (changes = {}) => JSON.stringify({ app: 'Butino', version: '1.1', exportedAt: '2026-12-24T09:00:00.000Z', ...full, ...changes });

/** One device: what is stored, and the parts of the app that write it. `slow` makes every access take a while. */
async function open(data = {}, { slow = false, fault = {} } = {}) {
  const db = new Map(Object.entries(data).map(([key, value]) => [key, JSON.stringify(value)]));
  const wait = () => slow ? new Promise((done) => setTimeout(done, 2)) : Promise.resolve();
  const writes = [];
  const storage = {
    getItem: async (key) => { await wait(); return db.get(key) ?? null; },
    setItem: async (key, raw) => { await wait(); if (fault[key]) throw new Error('No space'); writes.push(key); db.set(key, raw); },
  };
  const stored = createStoredList(storage, TODOS, salvageTodos);
  const todos = createTodoWriteQueue(stored.save, await stored.open() ?? [], stored.changed);
  const countdowns = shareStoredList(createStoredList(storage, COUNTDOWNS, salvageCountdowns));
  const journal = createFocusJournal({ todayKey: () => today, storage, writeTimer: async () => {}, countOnTask: async () => {} });
  const read = (key, empty) => db.has(key) ? JSON.parse(db.get(key)) : empty;
  journal.hydrate({ history: read(keys.history, {}), daily: read(keys.daily, { dateKey: today, completedSessions: 0, totalFocusMinutes: 0 }), log: read(keys.log, []) });
  const held = async () => {
    const { history, daily, log } = journal.view();
    return { todos: (await todos.commit((items) => items)).next, countdowns: await countdowns.update((items) => items), history, daily, log };
  };
  return {
    db, writes, countdowns, journal, held,
    /** The same three steps as `restoreBackup` in AppDataContext. */
    async restore(text) {
      const backup = readBackup(text);
      await todos.commit((items) => mergeTodos(items, backup.todos));
      await countdowns.update((items) => addMissing(items, backup.countdowns));
      return journal.absorb(backup);
    },
    plan: async (text) => planRestore(readBackup(text), await held(), today),
    async export() {
      const now = await held();
      return createBackup({ todos: now.todos, countdowns: now.countdowns, dailyStats: now.daily, focusHistory: now.history, sessionLog: now.log }, at);
    },
  };
}

test('an empty device holds after a restore exactly what the other one exported', async () => {
  const first = await open();
  assert.equal(await first.restore(file()), null);
  const text = await first.export();
  assert.deepEqual(JSON.parse(text), JSON.parse(file()));
  const second = await open();
  assert.equal(await second.restore(text), null);
  assert.deepEqual(JSON.parse(await second.export()), JSON.parse(text));
  // And it is really stored, not only shown.
  assert.deepEqual(JSON.parse(second.db.get(TODOS)), full.todos);
  assert.deepEqual(JSON.parse(second.db.get(keys.history)), full.focusHistory);
});

test('restoring twice, or on the device that made the file, writes nothing', async () => {
  const device = await open();
  await device.restore(file());
  const before = new Map(device.db);
  device.writes.length = 0;
  assert.equal(await device.restore(file()), null);
  assert.equal(await device.restore(await device.export()), null);
  assert.deepEqual(device.writes, []);
  assert.deepEqual(device.db, before);
  const { todos, countdowns, days, records } = await device.plan(file());
  assert.deepEqual([todos.added, countdowns.added, days.added, records.added], [0, 0, 0, 0]);
});

test('what is on the device wins, and new rows go below it', async () => {
  const device = await open({ [TODOS]: [todo('x'), todo('b', { title: 'Buradaki' })], [COUNTDOWNS]: [event('2', { title: 'Buradaki' })] });
  await device.restore(file());
  assert.deepEqual(JSON.parse(device.db.get(TODOS)).map(({ title }) => title), ['Görev x', 'Buradaki', 'Görev a']);
  assert.deepEqual(JSON.parse(device.db.get(COUNTDOWNS)).map(({ title }) => title), ['Buradaki', 'Sınav 1']);
});

test('a file from version 1.0 restores without countdowns', async () => {
  const { countdowns: _, ...rest } = full;
  const text = JSON.stringify({ app: 'Butino', version: '1.0', exportedAt: '2026-10-01T09:00:00.000Z', ...rest }, null, 2);
  const device = await open({ [COUNTDOWNS]: [event('9')] });
  assert.equal(await device.restore(text), null);
  assert.deepEqual(JSON.parse(device.db.get(TODOS)), full.todos);
  assert.deepEqual(JSON.parse(device.db.get(COUNTDOWNS)).map(({ id }) => id), ['9']);
  assert.equal(readBackup(text).skipped, 0);
});

test('a file that is no readable backup is refused with its reason', () => {
  for (const text of ['', '{', '%PDF-1.7', file().slice(0, -20)]) assert.equal(readBackup(text), 'damaged', text.slice(0, 9));
  for (const text of ['null', '5', '[]', '{}', '{"app":"Butino"}', file({ app: 'Other' }), file({ version: 1.1 }), file({ version: '0.9' }), file({ version: 'new' }), file({ app: 'Other', version: '9.0' })]) {
    assert.equal(readBackup(text), 'notBackup', text.slice(0, 40));
  }
  for (const version of ['1.2', '1.10', '2.0', '9.0']) assert.equal(readBackup(file({ version })), 'newer', version);
  assert.equal(readBackup(' '.repeat(MAX_BACKUP_SIZE + 1)), 'tooLarge');
  assert.equal(typeof readBackup(`\uFEFF\n${file()}\n`), 'object', 'an editor may have added a mark or a line');
  assert.equal(readBackup('{"app":"Butino","version":"1.1","todos":[null],"sessionLog":5}'), 'damaged', 'nothing in it can be used');
});

test('damaged rows are skipped and counted, repairable ones are repaired', () => {
  const backup = readBackup(file({
    todos: [todo('a'), null, { id: 'c' }, 'x', todo('d', { priority: 'cok', note: 7, createdAt: 1e300, resumeNote: 'Sayfa 4', subtasks: [null, { id: 's', title: 'Adım', done: false }] })],
    countdowns: [event('1', { targetMs: null }), event('2', { kind: 'tatil', tag: 'x' })],
    focusHistory: { [today]: { minutes: 25.4, sessions: 1 }, '2026-02-30': { minutes: 5, sessions: 1 }, dün: { minutes: 5, sessions: 1 }, '2026-12-01': 5 },
    dailyStats: { dateKey: today, completedSessions: '2', totalFocusMinutes: 50 },
    sessionLog: [session(1), session(2, { mode: 'nap' }), session(3, { completedAt: 1e300 }), session(4, { minutes: null }), { ...session(5), id: '' }],
  }));
  assert.equal(backup.skipped, 3 + 1 + 3 + 1 + 4);
  assert.deepEqual(backup.todos.map(({ id }) => id), ['a', 'd']);
  const { createdAt, ...repaired } = backup.todos[1];
  assert.ok(Number.isFinite(new Date(createdAt).getTime()));
  assert.deepEqual(repaired, { id: 'd', title: 'Görev d', category: 'genel', priority: 'orta', completed: false, resumeNote: 'Sayfa 4', subtasks: [{ id: 's', title: 'Adım', done: false }] });
  assert.deepEqual(backup.countdowns, [event('2', { kind: 'other', tag: 'x' })]);
  assert.deepEqual(backup.history, { [today]: { minutes: 25, sessions: 1 } });
  assert.equal(backup.daily, null);
  assert.deepEqual(backup.log.map(({ id }) => id), [session(1).id]);
});

test('newer optional fields survive when their type is right', () => {
  const good = {
    todos: [todo('a', { resumeNote: 'Sayfa 4', receiptIds: ['x'], colour: 'mavi' })],
    focusHistory: { [today]: { minutes: 25, sessions: 0, receiptIds: ['x', 'y'], lastPomodoroReceiptId: 'y' } },
    dailyStats: { ...full.dailyStats, receiptIds: ['y'] },
    sessionLog: [session(1, { partial: true, plannedMinutes: 50, taskId: 'a', category: 'is', mood: 3 })],
  };
  const { todos, history, daily, log } = readBackup(file(good));
  assert.deepEqual({ todos, focusHistory: history, dailyStats: daily, sessionLog: log }, good);

  const bad = readBackup(file({
    todos: [todo('a', { resumeNote: 5, receiptIds: 'x', pomodoroCount: {}, completedAt: 'dün', schedule: ['today'], starterTextCustomized: 'evet', plannedOn: 4 })],
    sessionLog: [session(1, { partial: 'evet', taskId: 4, category: 'constructor', plannedMinutes: {}, todoTitle: { a: 1 } })],
  }));
  assert.deepEqual(bad.todos, [todo('a')]);
  const { todoTitle: _, ...plain } = session(1);
  assert.deepEqual(bad.log, [plain]);
  assert.equal(bad.skipped, 0);
});

test('hostile keys never reach the records', async () => {
  const evil = '{"minutes":9,"sessions":9}';
  const text = file({ focusHistory: { a: 1 } }).replace('{"a":1}', `{"__proto__":${evil},"constructor":${evil},"${today}":{"minutes":5,"sessions":1,"__proto__":{"x":1}}}`)
    .replace('"id":"a"', '"__proto__":{"done":true},"id":"a"');
  const backup = readBackup(text);
  assert.deepEqual(Object.keys(backup.history), [today]);
  assert.equal(Object.getPrototypeOf(backup.history), Object.prototype);
  assert.equal(Object.hasOwn(backup.todos[0], '__proto__'), false);
  assert.equal({}.minutes, undefined);
  const device = await open();
  assert.equal(await device.restore(text), null);
  assert.doesNotMatch([...device.db.values()].join(), /__proto__|constructor/);
  for (const key of ['__proto__', 'constructor', '', '2026-13-01', '2026-02-29', '2026-2-1', '2026-12-24T00', ' 2026-12-24', 20261224, null]) assert.equal(isDayKey(key), false, String(key));
  for (const key of ['2024-02-29', today]) assert.equal(isDayKey(key), true, key);
});

test('two rows with one id in a file both stay, and restoring again adds neither', () => {
  const { todos, countdowns } = readBackup(file({ todos: [todo('a'), todo('a', { title: 'İkinci' })], countdowns: [event('1', { tag: 'x' }), event('1')] }));
  assert.deepEqual(todos.map(({ id }) => id), ['a', 'a-2']);
  assert.deepEqual(countdowns, [event('1', { tag: 'x' }), event('1-2', { title: 'Sınav 1' })]);
  const once = mergeTodos([todo('x')], todos);
  assert.equal(once.length, 3);
  assert.equal(mergeTodos(once, todos), once);
});

test('an untouched example gives way to the one the user worked on, never the other way round', () => {
  for (const lang of ['tr', 'en']) {
    const here = createStarterTodos(at, lang);
    const edited = { ...here[1], title: 'Yazılım projesi', starterTextCustomized: true };
    const file = [createStarterTodos(1, 'tr')[0], edited];
    const merged = mergeTodos(here, file);
    assert.deepEqual(merged, [here[0], edited], 'the place in the list stays');
    assert.equal(mergeTodos(merged, file), merged);
    assert.equal(mergeTodos([edited], here.slice(1)).length, 1);
    assert.equal(mergeTodos([edited], here.slice(1))[0], edited);
    // Finished, planned, prioritised or counted on this device: it is the user's now.
    for (const used of [{ completed: true }, { schedule: 'someday' }, { priority: 'yuksek' }, { pomodoroCount: 1 }, { resumeNote: 'x' }, { title: 'Kendi işim' }]) {
      const mine = [{ ...here[1], ...used }];
      assert.equal(mergeTodos(mine, [edited]), mine, JSON.stringify(used));
    }
    const finished = { ...here[0], completed: true, completedAt: at };
    assert.deepEqual(mergeTodos(here, [finished]), [finished, here[1]]);
  }
  const old = todo('starter-3', { title: 'Kısa bir kahve ve müzik molası ver', category: 'kisisel', priority: 'dusuk', completed: true, schedule: 'today' });
  const rewritten = { ...old, title: 'Çay molası', starterTextCustomized: true };
  assert.deepEqual(mergeTodos([old], [rewritten]), [rewritten]);
});

test('per day the larger minutes and the larger sessions count, never the sum', () => {
  const here = { '2026-12-22': { minutes: 50, sessions: 1, lastPomodoroReceiptId: 'here', receiptIds: ['b', 'here'] }, [today]: { minutes: 60, sessions: 3 } };
  const merged = mergeFocusHistory(here, {
    '2026-12-22': { minutes: 30, sessions: 4, lastPomodoroReceiptId: 'file', receiptIds: ['here', 'file'] },
    [today]: { minutes: 60, sessions: 2 }, '2026-12-21': { minutes: 10, sessions: 1 }, '2020-01-01': { minutes: 10, sessions: 1 },
  }, today);
  assert.deepEqual(merged, {
    '2026-12-22': { minutes: 50, sessions: 4, lastPomodoroReceiptId: 'here', receiptIds: ['file', 'b', 'here'] },
    [today]: { minutes: 60, sessions: 3 }, '2026-12-21': { minutes: 10, sessions: 1 },
  });
  assert.equal(merged[today], here[today]);
  assert.equal(mergeFocusHistory(merged, here, today), merged);
});

test('the stats of today take the larger of each field, and only from a file made today', () => {
  const here = { dateKey: today, completedSessions: 3, totalFocusMinutes: 40, lastPomodoroReceiptId: 'here' };
  assert.deepEqual(mergeDailyStats(here, { dateKey: today, completedSessions: 2, totalFocusMinutes: 90, lastPomodoroReceiptId: 'file' }, today),
    { ...here, totalFocusMinutes: 90 });
  for (const backup of [null, { dateKey: '2026-12-23', completedSessions: 9, totalFocusMinutes: 900 }, { ...here, completedSessions: 1 }]) {
    assert.equal(mergeDailyStats(here, backup, today), here);
  }
});

test('the session log is joined by id, newest first, up to its limit', () => {
  const here = [session(5, { minutes: 50 }), session(1)];
  const merged = mergeSessionLog(here, [session(9), session(5), session(3), session(3)]);
  assert.deepEqual(merged.map(({ completedAt, minutes }) => [completedAt - at, minutes]), [[9, 25], [5, 50], [3, 25], [1, 25]]);
  assert.equal(mergeSessionLog(merged, here), merged);
  const full = Array.from({ length: MAX_LOG_ENTRIES }, (_, n) => session(1000 - n));
  assert.equal(mergeSessionLog(full, [session(-1)]), full, 'an entry too old to keep changes nothing');
  assert.equal(mergeSessionLog(full, [session(2000)]).length, MAX_LOG_ENTRIES);
});

test('sessions that finish before and during a restore are all kept and counted once', async () => {
  const device = await open({ [keys.history]: { [today]: { minutes: 10, sessions: 1 } } }, { slow: true });
  const steps = [
    device.journal.record(receipt(100)),
    device.restore(file()),
    new Promise((done) => setTimeout(done, 5)).then(() => device.journal.record(receipt(200))),
    new Promise((done) => setTimeout(done, 24)).then(() => device.journal.record(receipt(300))),
  ];
  assert.deepEqual(await Promise.all(steps), [null, null, null, null]);
  const log = JSON.parse(device.db.get(keys.log)).map(({ completedAt }) => completedAt - at);
  assert.deepEqual(log, [300, 200, 100, 2, 1, -4e8]);
  assert.equal(device.journal.waiting().length, 0);
  const shown = device.journal.view();
  assert.deepEqual(shown.history, JSON.parse(device.db.get(keys.history)));
  assert.deepEqual(shown.daily, JSON.parse(device.db.get(keys.daily)));
  // 10 minutes here and 50 in the file, larger one counts; 25 for each session is added, whichever came first.
  assert.ok(shown.history[today].minutes >= 50 + 25 && shown.history[today].minutes <= 50 + 75, String(shown.history[today].minutes));
  assert.equal(device.journal.knows(full.sessionLog[0].id), true);
});

test('a session recorded in the middle of the write is added to what the backup brought', async () => {
  let release;
  const gate = new Promise((open) => { release = open; });
  const db = new Map();
  let held = true;
  const journal = createFocusJournal({
    todayKey: () => today, writeTimer: async () => {}, countOnTask: async () => {},
    storage: {
      getItem: async (key) => db.get(key) ?? null,
      setItem: async (key, raw) => { if (held) { held = false; await gate; } db.set(key, raw); },
    },
  });
  const restoring = journal.absorb(readBackup(file()));
  await new Promise((done) => setTimeout(done, 5));
  const recording = journal.record(receipt(100));
  assert.equal(journal.view().history[today].minutes, 25, 'it counts on screen at once');
  release();
  assert.deepEqual([await restoring, await recording], [null, null]);
  assert.deepEqual([JSON.parse(db.get(keys.history))[today].minutes, JSON.parse(db.get(keys.daily)).completedSessions, JSON.parse(db.get(keys.log)).length], [75, 3, 4]);
  assert.equal(journal.view().history[today].minutes, 75);
});

test('a session that cannot be written stops the focus part, and the next try brings both', async () => {
  const fault = { [keys.log]: true };
  const device = await open({}, { fault });
  await device.journal.record(receipt(100)); // Its minutes are stored, its log entry is not.
  assert.notEqual(await device.restore(file()), null);
  assert.equal(JSON.parse(device.db.get(keys.history))['2026-12-20'], undefined);
  assert.equal(JSON.parse(device.db.get(TODOS)).length, 2, 'the other parts are not held back');
  fault[keys.log] = false;
  assert.equal(await device.restore(file()), null);
  assert.deepEqual(JSON.parse(device.db.get(keys.history)), { ...full.focusHistory, [today]: { ...full.focusHistory[today], lastPomodoroReceiptId: receipt(100).id, receiptIds: [receipt(100).id] } });
  assert.equal(JSON.parse(device.db.get(keys.log)).length, 4);
});

test('a write that fails halfway can simply be repeated', async () => {
  const fault = { [keys.daily]: true };
  const device = await open({}, { fault });
  assert.notEqual(await device.restore(file()), null);
  fault[keys.daily] = false;
  assert.equal(await device.restore(file()), null);
  assert.deepEqual(JSON.parse(await device.export()), JSON.parse(file()));
});

test('damaged focus records on the device are set aside before they are written again', async () => {
  const device = await open({ [keys.log]: [session(7), { broken: 1 }], [keys.daily]: { dateKey: today, completedSessions: 1, totalFocusMinutes: 25, extra: 'x' } });
  device.db.set(keys.history, '{"2026');
  assert.equal(await device.restore(file()), null);
  assert.equal(device.db.get(keys.history + '.corrupt-backup'), '{"2026');
  assert.deepEqual(JSON.parse(device.db.get(keys.log + '.corrupt-backup')), [session(7), { broken: 1 }]);
  assert.equal(JSON.parse(device.db.get(keys.log)).length, 4);
  assert.deepEqual(JSON.parse(device.db.get(keys.daily)), { ...full.dailyStats, extra: 'x' });
  assert.equal(device.db.has(keys.daily + '.corrupt-backup'), false);
});

test('an open countdown screen takes the restored list over and its next save keeps it', async () => {
  const device = await open({ [COUNTDOWNS]: [event('9')] }, { slow: true });
  let screen = await device.countdowns.open();
  const leave = device.countdowns.subscribe((items) => { screen = items; });
  await device.restore(file());
  assert.deepEqual(screen.map(({ id }) => id), ['9', '1', '2']);
  await device.countdowns.update((items) => [...items.filter(({ id }) => id !== '9'), event('9', { title: 'Yeni ad' })]);
  assert.deepEqual(JSON.parse(device.db.get(COUNTDOWNS)).map(({ title }) => title), ['Sınav 1', 'Sınav 2', 'Yeni ad']);
  // A save and a restore at the same moment, in either order.
  await Promise.all([device.countdowns.update((items) => [...items, event('10')]), device.restore(file({ countdowns: [event('3')] })), device.countdowns.update((items) => [...items, event('11')])]);
  assert.deepEqual(JSON.parse(device.db.get(COUNTDOWNS)).map(({ id }) => id).toSorted(), ['1', '10', '11', '2', '3', '9']);
  assert.deepEqual(screen, JSON.parse(device.db.get(COUNTDOWNS)));
  leave();
  await device.countdowns.update(() => []);
  assert.equal(screen.length, 6);
});

test('the countdown screen follows the shared list and saves only through it', () => {
  const screen = readFileSync(new URL('../src/app/(tabs)/countdown.tsx', import.meta.url), 'utf8');
  assert.match(screen, /countdownList\.subscribe\(setEvents\)/);
  assert.match(screen, /await countdownList\.update\(change\);/);
  assert.doesNotMatch(screen, /COUNTDOWNS_KEY,/);
});

test('a screen that opens while a restore runs shows the newest list', async () => {
  const device = await open({ [COUNTDOWNS]: [event('9')] }, { slow: true });
  const opening = device.countdowns.open();
  const restoring = device.restore(file());
  await opening;
  await restoring;
  assert.deepEqual(device.countdowns.current().map(({ id }) => id), ['9', '1', '2']);
});

test('a countdown list that cannot be opened or written stays as it is', async () => {
  const fault = {};
  const device = await open({}, { fault });
  device.db.set(COUNTDOWNS, '[{"id":');
  await assert.rejects(device.restore(file()));
  assert.equal(device.db.get(COUNTDOWNS), '[{"id":');
  device.db.set(COUNTDOWNS, JSON.stringify([event('9')]));
  assert.equal((await device.countdowns.open()).length, 1);
  fault[COUNTDOWNS] = true;
  await assert.rejects(device.restore(file()));
  assert.deepEqual(device.countdowns.current().map(({ id }) => id), ['9']);
  fault[COUNTDOWNS] = false;
  await device.restore(file());
  assert.equal(device.countdowns.current().length, 3);
});

test('another tab that saved countdowns is heard before a change', async () => {
  const device = await open({ [COUNTDOWNS]: [event('9')] });
  await device.countdowns.open();
  device.db.set(COUNTDOWNS, JSON.stringify([event('9'), event('8')]));
  await device.countdowns.update((items) => [...items, event('7')]);
  assert.deepEqual(JSON.parse(device.db.get(COUNTDOWNS)).map(({ id }) => id), ['9', '8', '7']);
});

test('the summary counts what is in the file and what is new here', async () => {
  const device = await open({ [TODOS]: [todo('a')], [keys.history]: { [today]: { minutes: 50, sessions: 2 } }, [keys.daily]: full.dailyStats });
  assert.deepEqual(await device.plan(file()), {
    todos: { found: 2, added: 1 }, countdowns: { found: 2, added: 2 }, days: { found: 2, added: 1 }, records: { found: 4, added: 3 },
  });
});

test('the summary reads right in both languages, with one, many and none', () => {
  const share = (found, added = 0) => ({ found, added });
  const plan = (todos, countdowns, days, records = share(0)) => ({ todos, countdowns, days, records });
  const say = (value, lang) => { const { found, added, rest } = describePlan(value, lang); return [found, added, rest]; };
  const mixed = plan(share(18, 13), share(3, 2), share(12));
  assert.deepEqual(say(mixed, 'tr'), ['Bu yedekte: 18 görev, 3 geri sayım, 12 günlük odak', '13 görev ve 2 geri sayım eklenecek.', 'Kalanı zaten burada.']);
  assert.deepEqual(say(mixed, 'en'), ['In this backup: 18 tasks, 3 countdowns, 12 days of focus', '13 tasks and 2 countdowns will be added.', 'The rest is already here.']);
  const single = plan(share(1, 1), share(1, 1), share(1, 1));
  assert.deepEqual(say(single, 'tr'), ['Bu yedekte: 1 görev, 1 geri sayım, 1 günlük odak', '1 görev, 1 geri sayım ve 1 günlük odak eklenecek.', null]);
  assert.deepEqual(say(single, 'en'), ['In this backup: 1 task, 1 countdown, 1 day of focus', '1 task, 1 countdown and 1 day of focus will be added.', null]);
  assert.deepEqual(say(plan(share(2), share(0), share(0)), 'tr'), ['Bu yedekte: 2 görev', null, 'Hepsi zaten burada.']);
  assert.deepEqual(say(plan(share(2), share(0), share(0)), 'en'), ['In this backup: 2 tasks', null, 'Everything is already here.']);
  assert.deepEqual(say(plan(share(0), share(0), share(3), share(9, 2)), 'tr'), ['Bu yedekte: 3 günlük odak', 'Odak kayıtları eklenecek.', 'Kalanı zaten burada.']);
  assert.deepEqual(say(plan(share(0), share(0), share(0), share(9, 9)), 'en'), ['In this backup: focus records', 'Focus records will be added.', null]);
  assert.deepEqual(say(plan(share(0), share(0), share(0)), 'tr'), ['Bu yedek boş.', null, null]);
  assert.deepEqual(say(plan(share(0), share(0), share(0)), 'en'), ['This backup is empty.', null, null]);
  assert.equal(describeSkipped(0, 'tr'), null);
  assert.deepEqual([describeSkipped(1, 'en'), describeSkipped(2, 'en'), describeSkipped(2, 'tr')],
    ['1 unreadable record was left out.', '2 unreadable records were left out.', 'Okunamayan 2 kayıt atlandı.']);
  assert.equal(describeFailure(['focus'], 'tr'), 'Odak geçmişi eklenemedi. Buradaki kayıtlar duruyor. Tekrar dene.');
  assert.equal(describeFailure(['todos', 'countdowns'], 'en'), 'Tasks and countdowns couldn’t be added. What you had here is safe. Try again.');
});
