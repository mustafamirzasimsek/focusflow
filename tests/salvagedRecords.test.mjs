import assert from 'node:assert/strict';
import test from 'node:test';
import { createStoredList } from '../src/storage/guardedJson.ts';
import { createTodoWriteQueue } from '../src/utils/todoWriteQueue.ts';
import { salvageTodos } from '../src/storage/todoRecords.ts';
import { salvageCountdowns } from '../src/utils/countdown.ts';

const todo = (id, extra = {}) => ({ id, title: 'Görev ' + id, category: 'genel', priority: 'orta', completed: false, createdAt: 1764200000000, ...extra });
const event = (id, extra = {}) => ({ id, title: 'Sınav ' + id, kind: 'exam', targetMs: 1803053100000, ...extra });
const read = (salvage, value) => salvage(typeof value === 'string' ? value : JSON.stringify(value));

test('healthy tasks open exactly as they were stored', () => {
  const todos = [todo('a', { note: 'x', subtasks: [{ id: 's', title: 'Adım', done: true }], schedule: 'someday', pomodoroCount: 2 }), todo('b', { note: null, subtasks: null })];
  assert.deepEqual(read(salvageTodos, todos), { items: todos, damaged: false });
  assert.deepEqual(read(salvageTodos, []), { items: [], damaged: false });
});

test('one damaged task is repaired where possible and never hides the others', () => {
  const { items, damaged } = read(salvageTodos, [
    todo('a'), todo('b', { priority: 'cok', category: 5, completed: 'evet', createdAt: null, note: 7, schedule: 'dün', completedAt: 'x', pomodoroCount: -1, subtasks: [{ id: 's', title: 'Adım', done: true }, null, { id: 2 }] }),
    null, { id: 'c' }, todo('d', { subtasks: 'x' }), 'e',
  ]);
  assert.equal(damaged, true);
  assert.deepEqual(items.map(({ id }) => id), ['a', 'b', 'd']);
  const { createdAt, ...b } = items[1];
  assert.ok(Number.isFinite(createdAt));
  assert.deepEqual(b, { id: 'b', title: 'Görev b', category: 'genel', priority: 'orta', completed: false, subtasks: [{ id: 's', title: 'Adım', done: true }] });
});

test('the line about where you stopped is kept like a note, and only a damaged one is dropped', () => {
  const todos = [todo('a', { resumeNote: '3. sayfanın altı' }), todo('b', { resumeNote: null })];
  assert.deepEqual(read(salvageTodos, todos), { items: todos, damaged: false });
  const { items, damaged } = read(salvageTodos, [todo('a', { resumeNote: 7, receiptIds: ['x', 4] }), todo('b', { resumeNote: 'Şema', priority: 'cok' })]);
  assert.equal(damaged, true);
  assert.deepEqual(['resumeNote' in items[0], items[0].receiptIds, items[1].resumeNote], [false, ['x'], 'Şema']);
});

test('two tasks with one id both stay and can be told apart', () => {
  const { items, damaged } = read(salvageTodos, [todo('a'), todo('a', { title: 'İkinci' })]);
  assert.equal(damaged, true);
  assert.equal(new Set(items.map(({ id }) => id)).size, 2);
  assert.deepEqual(items.map(({ title }) => title), ['Görev a', 'İkinci']);
});

test('one damaged countdown never hides the others', () => {
  const good = [event('1'), event('2', { kind: 'special_day' })];
  assert.deepEqual(read(salvageCountdowns, good), { items: good, damaged: false });
  assert.deepEqual(salvageCountdowns(null), { items: [], damaged: false });
  const { items, damaged } = read(salvageCountdowns, [good[0], event('3', { kind: 'tatil', title: 'T'.repeat(90) }), event('4', { targetMs: null }), event('1'), null]);
  assert.equal(damaged, true);
  assert.deepEqual(items[0], good[0]);
  assert.deepEqual([items[1].kind, items[1].title.length], ['other', 64]);
  assert.equal(items.length, 3);
  assert.notEqual(items[2].id, '1');
});

test('a list with nothing readable in it is reported, not treated as empty', () => {
  for (const salvage of [salvageTodos, salvageCountdowns]) for (const raw of ['{', '5', 'null', '{"a":1}', '[1,null]']) assert.equal(salvage(raw), null, raw);
});

function memory(initial = {}) {
  const data = { ...initial };
  return { data, getItem: async (key) => data[key] ?? null, setItem: async (key, value) => { if (data.full) throw new Error('full'); data[key] = value; } };
}

test('the original text is set aside before a repaired list may replace it', async () => {
  const raw = JSON.stringify([todo('a'), null]);
  const store = memory({ list: raw });
  assert.deepEqual((await createStoredList(store, 'list', salvageTodos).open()).map(({ id }) => id), ['a']);
  assert.equal(store.data['list.corrupt-backup'], raw);
  assert.equal(store.data.list, raw);
  store.data.full = true;
  await assert.rejects(createStoredList(store, 'list', salvageTodos).open());
});

test('an unreadable list stays closed until the user starts over, and its text is kept', async () => {
  const store = memory({ list: '[{"id":' });
  await assert.rejects(createStoredList(store, 'list', salvageTodos).open());
  assert.equal(store.data.list, '[{"id":');
  assert.deepEqual(await createStoredList(store, 'list', salvageTodos).open({ startOver: true }), []);
  assert.deepEqual([store.data.list, store.data['list.corrupt-backup']], ['[]', '[{"id":']);
  const healthy = JSON.stringify([todo('a')]);
  const other = memory({ list: healthy });
  assert.equal((await createStoredList(other, 'list', salvageTodos).open({ startOver: true })).length, 1, 'starting over never empties a readable list');
  assert.equal(other.data.list, healthy);
});

test('two tabs on one list both keep their tasks', async () => {
  const store = memory({ list: JSON.stringify([todo('a')]) });
  const tab = async () => {
    const list = createStoredList(store, 'list', salvageTodos);
    const queue = createTodoWriteQueue(list.save, await list.open(), list.changed);
    return { list, queue };
  };
  const first = await tab(), second = await tab();
  await first.queue.commit((items) => [todo('birinci'), ...items]);
  const { next } = await second.queue.commit((items) => [todo('ikinci'), ...items]);
  assert.deepEqual(next.map(({ id }) => id), ['ikinci', 'birinci', 'a']);
  await first.queue.commit((items) => items.map((item) => item.id === 'a' ? { ...item, completed: true } : item));
  assert.deepEqual(JSON.parse(store.data.list).map(({ id, completed }) => [id, completed]), [['ikinci', false], ['birinci', false], ['a', true]]);
});

test('a list nobody else touched keeps its own rows, so unchanged rows are not drawn again', async () => {
  const store = memory({ list: JSON.stringify([todo('a'), todo('b')]) });
  const list = createStoredList(store, 'list', salvageTodos);
  const items = await list.open();
  const queue = createTodoWriteQueue(list.save, items, list.changed);
  const { next } = await queue.commit((all) => all.map((item) => item.id === 'b' ? { ...item, completed: true } : item));
  assert.equal(next[0], items[0]);
  assert.equal(await list.changed(), null);
});

test('when the other tab left nothing readable, this tab saves what it has', async () => {
  const store = memory({ list: JSON.stringify([todo('a')]) });
  const list = createStoredList(store, 'list', salvageTodos);
  const queue = createTodoWriteQueue(list.save, await list.open(), list.changed);
  for (const raw of ['{', undefined]) {
    store.data.list = raw;
    await queue.commit((items) => [...items]);
    assert.equal(JSON.parse(store.data.list)[0].id, 'a');
  }
});

test('a failed save does not forget what the other tab had added', async () => {
  const store = memory({ list: JSON.stringify([todo('a')]) });
  const list = createStoredList(store, 'list', salvageTodos);
  const queue = createTodoWriteQueue(list.save, await list.open(), list.changed);
  store.data.list = JSON.stringify([todo('b'), todo('a')]);
  store.data.full = true;
  await assert.rejects(queue.commit((items) => [todo('c'), ...items]));
  store.data.full = false;
  assert.deepEqual((await queue.commit((items) => [todo('c'), ...items])).next.map(({ id }) => id), ['c', 'b', 'a']);
});
