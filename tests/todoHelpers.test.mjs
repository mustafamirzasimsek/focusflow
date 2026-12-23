import assert from 'node:assert/strict';
import test from 'node:test';
import {
  arrivedSchedule,
  computeMemoryStats,
  createStarterTodos,
  filterTodos,
  formatRelativeTimeTr,
  hasCustomizedStarterText,
  localizeStarterTodo,
  MEMORY_CARD_CAPACITY,
  sortTodos,
} from '../src/utils/todoHelpers.ts';

test('fresh installs start with two unfinished study examples in each language', () => {
  const now = 1_700_000_000_000;
  const tr = createStarterTodos(now, 'tr');
  const en = createStarterTodos(now, 'en');
  assert.deepEqual(tr.map((t) => t.title), ['Ders notlarını gözden geçir.', 'Proje için 25 dakika çalış.']);
  assert.deepEqual(en.map((t) => t.title), ['Review class notes.', 'Work on the project for 25 minutes.']);
  assert.deepEqual(tr.map((t) => t.id), en.map((t) => t.id));
  for (const todo of [...tr, ...en]) {
    assert.equal(todo.completed, false);
    assert.equal(todo.completedAt, undefined);
    assert.ok(todo.note);
  }
});

test('filterTodos handles Turkish case-insensitive search, category, and status', () => {
  const todos = createStarterTodos(1_700_000_000_000);
  const byTurkishQuery = filterTodos(todos, {
    status: 'tumu',
    category: 'hepsi',
    query: 'İÇİN',
  });
  assert.deepEqual(byTurkishQuery.map((t) => t.id), ['starter-study-project']);
  assert.equal(filterTodos(todos, { status: 'aktif', category: 'hepsi', query: '' }).length, 2);
  assert.equal(filterTodos(todos, { status: 'tamamlanan', category: 'hepsi', query: '' }).length, 0);
  assert.equal(filterTodos(todos, { status: 'tumu', category: 'is', query: '' }).length, 1);
});

test('search finds a word whichever way its i was typed', () => {
  const list = ['Inbox temizliği', 'INTERVIEW prep', 'İstanbul gezisi', 'Işık ayarı', 'ılık süt'].map((title, i) => ({
    id: String(i), title, category: 'genel', priority: 'orta', completed: false, createdAt: i,
  }));
  const find = (query) => filterTodos(list, { status: 'tumu', category: 'hepsi', query }).map(({ title }) => title);
  assert.deepEqual(find('inbox'), ['Inbox temizliği']);
  assert.deepEqual(find('INBOX'), ['Inbox temizliği']);
  assert.deepEqual(find('interview'), ['INTERVIEW prep']);
  assert.deepEqual(find('istanbul'), ['İstanbul gezisi']);
  assert.deepEqual(find('İSTANBUL'), ['İstanbul gezisi']);
  assert.deepEqual(find('ışık'), ['Işık ayarı']);
  assert.deepEqual(find('ILIK'), ['ılık süt']);
  assert.deepEqual(find('i\u0307stanbul'), ['İstanbul gezisi'], 'typed on a keyboard that sends the dot separately');
});

test('sortTodos places active tasks first ordered by priority and completed tasks last', () => {
  const now = 1_700_000_000_000;
  const unsorted = [
    {
      id: 'done-high',
      title: 'Tamamlanan yüksek',
      category: 'acil',
      priority: 'yuksek',
      completed: true,
      createdAt: now,
      completedAt: now,
    },
    {
      id: 'active-low',
      title: 'Aktif düşük',
      category: 'genel',
      priority: 'dusuk',
      completed: false,
      createdAt: now - 1000,
    },
    {
      id: 'active-high',
      title: 'Aktif yüksek',
      category: 'acil',
      priority: 'yuksek',
      completed: false,
      createdAt: now - 2000,
    },
  ];

  const sorted = sortTodos(unsorted, 'oncelik');
  assert.deepEqual(
    sorted.map((t) => t.id),
    ['active-high', 'active-low', 'done-high']
  );

  const sortedByDate = sortTodos(unsorted, 'tarih');
  assert.deepEqual(
    sortedByDate.map((t) => t.id),
    ['active-low', 'active-high', 'done-high']
  );
});

test('computeMemoryStats fits 15 PS1 memory card blocks both under and over capacity', () => {
  const starter = createStarterTodos(1_700_000_000_000);
  const stats = computeMemoryStats(starter);
  assert.equal(stats.totalBlocks, MEMORY_CARD_CAPACITY);
  assert.equal(stats.activeBlocks, 2);
  assert.equal(stats.completedBlocks, 0);
  assert.equal(stats.usedBlocks, 2);
  assert.equal(stats.isFull, false);

  const many = Array.from({ length: 24 }).map((_, idx) => ({
    id: `t-${idx}`,
    title: `Görev ${idx}`,
    category: 'genel',
    priority: 'orta',
    completed: idx % 3 === 0,
    createdAt: idx,
  }));
  const overStats = computeMemoryStats(many);
  assert.equal(overStats.usedBlocks, MEMORY_CARD_CAPACITY);
  assert.equal(overStats.isFull, true);
  assert.ok(overStats.activeBlocks > 0);
  assert.ok(overStats.completedBlocks > 0);
});

test('formatRelativeTimeTr formats Turkish relative durations cleanly', () => {
  const now = 1_700_000_000_000;
  assert.equal(formatRelativeTimeTr(now - 20_000, now), 'az önce');
  assert.equal(formatRelativeTimeTr(now - 15 * 60_000, now), '15 dk');
  assert.equal(formatRelativeTimeTr(now - 3 * 3_600_000, now), '3 sa');
  assert.equal(formatRelativeTimeTr(now - 2 * 86_400_000, now), '2 gün');
});


test('new study copy switches both ways without rewriting the source or progress', () => {
  const [first, second] = createStarterTodos(10000000, 'en');
  const [firstTr, secondTr] = createStarterTodos(10000000, 'tr');
  const progressing = { ...second, completed: true, completedAt: 123, pomodoroCount: 4, schedule: 'tomorrow' };
  const tr = localizeStarterTodo(progressing, 'tr');
  assert.equal(tr.title, secondTr.title);
  assert.equal(tr.note, secondTr.note);
  for (const field of ['id', 'createdAt', 'completedAt', 'completed', 'pomodoroCount', 'schedule']) {
    assert.equal(tr[field], progressing[field]);
  }
  assert.deepEqual(localizeStarterTodo(tr, 'en'), progressing);
  assert.deepEqual(localizeStarterTodo(first, 'tr'), firstTr);
  assert.equal(first.title, 'Review class notes.');
});

test('legacy example IDs still switch language without replacing historical substeps or progress', () => {
  const legacy = {
    id: 'starter-2', title: 'Add your top priorities for today',
    note: 'Tap the + button at the bottom right to save a new task.',
    category: 'is', priority: 'yuksek', completed: true, createdAt: 100, completedAt: 300,
    subtasks: [
      { id: 'starter-2-sub-1', title: 'Set the priority level', done: true },
      { id: 'starter-2-sub-2', title: 'Start your first 25 min focus session', done: false },
    ],
  };
  const translated = localizeStarterTodo(legacy, 'tr');
  assert.equal(translated.title, 'Günün öncelikli işlerini listeye ekle');
  assert.equal(translated.subtasks[0].title, 'Öncelik seviyesini belirle');
  assert.deepEqual(translated.subtasks.map((step) => step.done), [true, false]);
  assert.deepEqual(localizeStarterTodo(translated, 'en'), legacy);
  const edited = { ...legacy, subtasks: [legacy.subtasks[0], { ...legacy.subtasks[1], title: 'My step' }] };
  assert.equal(localizeStarterTodo(edited, 'tr'), edited);
});

test('keeps custom starter content and all tasks created by the user', () => {
  const [first, second] = createStarterTodos(10000000, 'en');
  const customTitle = { ...first, title: 'Yarın sunum' };
  const customNote = { ...first, note: 'Ders notlarım' };
  const customSubtask = { ...second, subtasks: [{ id: 'own-step', title: 'My step', done: false }] };
  const added = { ...first, id: 'own-task' };
  const optedOut = { ...first, starterTextCustomized: true };
  for (const todo of [customTitle, customNote, customSubtask, added, optedOut]) {
    assert.equal(localizeStarterTodo(todo, 'tr'), todo);
  }
  assert.equal(hasCustomizedStarterText(first, localizeStarterTodo(first, 'tr'), 'tr'), false);
  assert.equal(hasCustomizedStarterText(first, customTitle, 'tr'), true);
  assert.equal(hasCustomizedStarterText(added, customTitle, 'tr'), false);
});

test('a task planned for tomorrow is in Today once that day comes, without touching its record', () => {
  const noon = new Date(2026, 11, 23, 12).getTime();
  const task = { id: 'a', title: 'Ödev', category: 'genel', priority: 'orta', completed: false, createdAt: noon, schedule: 'tomorrow', plannedOn: '2026-12-23' };
  assert.equal(arrivedSchedule(task, '2026-12-23'), task);
  for (const day of ['2026-12-24', '2027-01-09']) {
    const today = arrivedSchedule(task, day);
    assert.equal(today.schedule, 'today');
    assert.equal(arrivedSchedule(task, day), today, 'the same row object, so it is not drawn again');
    assert.equal(filterTodos([today], { status: 'tumu', category: 'hepsi', query: '', schedule: 'today' }).length, 1);
  }
  assert.equal(task.schedule, 'tomorrow');
  const { plannedOn: _, ...older } = task; // Saved before the day was kept: its creation day decides.
  assert.equal(arrivedSchedule(older, '2026-12-23').schedule, 'tomorrow');
  assert.equal(arrivedSchedule(older, '2026-12-24').schedule, 'today');
  for (const schedule of ['someday', 'today', undefined]) { const other = { ...task, schedule }; assert.equal(arrivedSchedule(other, '2026-12-30'), other); }
});
