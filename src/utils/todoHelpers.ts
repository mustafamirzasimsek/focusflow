import type { AppLanguage } from '../i18n/core';
import type {
  PriorityLevel,
  SortOrder,
  TodoFilterState,
  TodoItem,
  TodoSubtask,
} from '../types/todo';
import { getLocalDateKey } from './pomodoroHelpers.ts';

const PRIORITY_WEIGHT: Record<PriorityLevel, number> = {
  yuksek: 3,
  orta: 2,
  dusuk: 1,
};

export const MEMORY_CARD_CAPACITY = 15;

export interface MemoryStats {
  totalBlocks: number;
  usedBlocks: number;
  activeBlocks: number;
  completedBlocks: number;
  activeCount: number;
  completedCount: number;
  totalCount: number;
  isFull: boolean;
}

/**
 * Stable copy for starter tasks saved by earlier versions.
 */
function createLegacyStarterTodos(
  now: number = Date.now(),
  lang: AppLanguage = 'tr'
): TodoItem[] {
  if (lang === 'en') {
    return [
      {
        id: 'starter-1',
        title: 'Explore memory card task slots',
        note: 'Switch anytime between Warm Ivory, Graphite Dark, Amber, and Sage themes.',
        category: 'genel',
        priority: 'orta',
        completed: false,
        schedule: 'today',
        createdAt: now - 1000 * 60 * 30,
      },
      {
        id: 'starter-2',
        title: 'Add your top priorities for today',
        note: 'Tap the + button at the bottom right to save a new task.',
        category: 'is',
        priority: 'yuksek',
        completed: false,
        schedule: 'today',
        subtasks: [
          { id: 'starter-2-sub-1', title: 'Set the priority level', done: false },
          { id: 'starter-2-sub-2', title: 'Start your first 25 min focus session', done: false },
        ],
        createdAt: now - 1000 * 60 * 20,
      },
      {
        id: 'starter-3',
        title: 'Take a short coffee and music break',
        category: 'kisisel',
        priority: 'dusuk',
        completed: true,
        schedule: 'today',
        createdAt: now - 1000 * 60 * 60,
        completedAt: now - 1000 * 60 * 10,
      },
    ];
  }
  return [
    {
      id: 'starter-1',
      title: 'Bellek kartı görev yuvalarını keşfet',
      note: 'Fildişi Açık, Grafit Gece, Kehribar ve Adaçayı temaları arasında geçiş yapabilirsin.',
      category: 'genel',
      priority: 'orta',
      completed: false,
      schedule: 'today',
      createdAt: now - 1000 * 60 * 30,
    },
    {
      id: 'starter-2',
      title: 'Günün öncelikli işlerini listeye ekle',
      note: 'Sağ alttaki + tuşuna basarak yeni görev kaydedebilirsin.',
      category: 'is',
      priority: 'yuksek',
      completed: false,
      schedule: 'today',
      subtasks: [
        { id: 'starter-2-sub-1', title: 'Öncelik seviyesini belirle', done: false },
        { id: 'starter-2-sub-2', title: 'İlk 25 dk odak turunu başlat', done: false },
      ],
      createdAt: now - 1000 * 60 * 20,
    },
    {
      id: 'starter-3',
      title: 'Kısa bir kahve ve müzik molası ver',
      category: 'kisisel',
      priority: 'dusuk',
      completed: true,
      schedule: 'today',
      createdAt: now - 1000 * 60 * 60,
      completedAt: now - 1000 * 60 * 10,
    },
  ];
}

/** Seed only new installations. Existing templates have distinct IDs and stay intact. */
export function createStarterTodos(now = Date.now(), lang: AppLanguage = 'tr'): TodoItem[] {
  const tr = lang === 'tr';
  return [
    {
      id: 'starter-study-notes',
      title: tr ? 'Ders notlarını gözden geçir.' : 'Review class notes.',
      note: tr ? 'Örnek görev · Anlamadığın bir konuyu işaretle.' : 'Example task · Mark one topic you want to revisit.',
      category: 'genel',
      priority: 'orta',
      completed: false,
      schedule: 'today',
      createdAt: now - 1,
    },
    {
      id: 'starter-study-project',
      title: tr ? 'Proje için 25 dakika çalış.' : 'Work on the project for 25 minutes.',
      note: tr ? 'Örnek görev · İlk adım için bir Pomodoro başlat.' : 'Example task · Start a Pomodoro for the first step.',
      category: 'is',
      priority: 'orta',
      completed: false,
      schedule: 'today',
      createdAt: now,
    },
  ];
}

function starterCopy(lang: AppLanguage): Map<string, TodoItem> {
  return new Map([
    ...createLegacyStarterTodos(0, lang),
    ...createStarterTodos(0, lang),
  ].map((todo) => [todo.id, todo]));
}

const STARTER_TODOS = { en: starterCopy('en'), tr: starterCopy('tr') };

type TodoText = Pick<TodoItem, 'title' | 'note' | 'subtasks'>;

function hasSameTodoText(a: TodoText, b: TodoText): boolean {
  if (a.title !== b.title || (a.note ?? '') !== (b.note ?? '')) return false;
  const steps = a.subtasks ?? [];
  const otherSteps = b.subtasks ?? [];
  return steps.length === otherSteps.length &&
    steps.every((step, i) => step.id === otherSteps[i].id && step.title === otherSteps[i].title);
}

// Localize only unmodified starter copy. Do not change stored text or task progress.
export function localizeStarterTodo(todo: TodoItem, lang: AppLanguage): TodoItem {
  const localized = STARTER_TODOS[lang].get(todo.id);
  const other = STARTER_TODOS[lang === 'tr' ? 'en' : 'tr'].get(todo.id);
  if (todo.starterTextCustomized || !localized || !other || !hasSameTodoText(todo, other)) return todo;
  return {
    ...todo,
    title: localized.title,
    note: localized.note,
    ...(todo.subtasks ? {
      subtasks: todo.subtasks.map((step, i) => ({ ...step, title: localized.subtasks?.[i]?.title ?? step.title })),
    } : {}),
  };
}

export function hasCustomizedStarterText(todo: TodoItem, edited: TodoText, lang: AppLanguage): boolean {
  if (!STARTER_TODOS.en.has(todo.id)) return false;
  return todo.starterTextCustomized === true || !hasSameTodoText(localizeStarterTodo(todo, lang), edited);
}

const arrived = new WeakMap<TodoItem, TodoItem>();

/** "Yarın" denen görev o gün gelince Bugün'de görünür. Kayıt değişmez; görev düzenlenirse yeni hâliyle saklanır. */
export function arrivedSchedule(todo: TodoItem, todayKey: string): TodoItem {
  if (todo.schedule !== 'tomorrow' || (todo.plannedOn ?? getLocalDateKey(new Date(todo.createdAt))) >= todayKey) return todo;
  const known = arrived.get(todo);
  if (known) return known;
  const today: TodoItem = { ...todo, schedule: 'today' };
  arrived.set(todo, today);
  return today;
}

/** I, İ, ı ve i aramada tek harf sayılır: "inbox" yazan "Inbox"ı, "istanbul" yazan "İstanbul"u bulur. */
function searchable(text: string): string {
  return text.toLocaleLowerCase('tr-TR').normalize('NFC').replace(/\u0307/g, '').replace(/ı/g, 'i');
}

/**
 * Görevleri durum, kategori ve Türkçe arama sorgusuna göre filtreler.
 */
export function filterTodos(todos: TodoItem[], filter: TodoFilterState): TodoItem[] {
  const normalizedQuery = searchable(filter.query.trim());

  return todos.filter((item) => {
    if (filter.status === 'aktif' && item.completed) return false;
    if (filter.status === 'tamamlanan' && !item.completed) return false;
    if (filter.category !== 'hepsi' && item.category !== filter.category) return false;
    if (filter.schedule && filter.schedule !== 'hepsi') {
      const itemSchedule = item.schedule ?? 'today';
      if (itemSchedule !== filter.schedule) return false;
    }

    if (normalizedQuery.length > 0) {
      const titleMatch = searchable(item.title).includes(normalizedQuery);
      const noteMatch = item.note ? searchable(item.note).includes(normalizedQuery) : false;
      if (!titleMatch && !noteMatch) return false;
    }

    return true;
  });
}

/**
 * Aktif görevleri üstte (seçili sıralamaya göre), tamamlananları altta sıralar.
 */
export function sortTodos(todos: TodoItem[], sortOrder: SortOrder = 'oncelik'): TodoItem[] {
  return [...todos].sort((a, b) => {
    if (a.completed !== b.completed) {
      return a.completed ? 1 : -1;
    }

    if (!a.completed) {
      if (sortOrder === 'oncelik') {
        const priorityDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        if (priorityDiff !== 0) return priorityDiff;
      }
      return b.createdAt - a.createdAt;
    }

    return (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt);
  });
}

/**
 * PS1 Memory Card 15-blok görsel göstergesi için doluluk istatistiklerini hesaplar.
 */
export function computeMemoryStats(todos: TodoItem[]): MemoryStats {
  const activeCount = todos.filter((t) => !t.completed).length;
  const completedCount = todos.length - activeCount;
  const totalCount = todos.length;

  let activeBlocks = Math.min(activeCount, MEMORY_CARD_CAPACITY);
  let completedBlocks = Math.min(completedCount, MEMORY_CARD_CAPACITY - activeBlocks);

  // 15'ten fazla görev olduğunda oranlı blok dağılımı hesapla
  if (totalCount > MEMORY_CARD_CAPACITY) {
    activeBlocks =
      activeCount > 0
        ? Math.max(1, Math.round((activeCount / totalCount) * MEMORY_CARD_CAPACITY))
        : 0;
    activeBlocks = Math.min(activeBlocks, MEMORY_CARD_CAPACITY);
    completedBlocks = completedCount > 0 ? MEMORY_CARD_CAPACITY - activeBlocks : 0;
  }

  return {
    totalBlocks: MEMORY_CARD_CAPACITY,
    usedBlocks: activeBlocks + completedBlocks,
    activeBlocks,
    completedBlocks,
    activeCount,
    completedCount,
    totalCount,
    isFull: totalCount >= MEMORY_CARD_CAPACITY,
  };
}

/**
 * Görev kartı için kompakt Türkçe zaman etiketi üretir.
 */
export function formatRelativeTimeTr(
  timestamp: number,
  now: number = Date.now(),
  lang: AppLanguage = 'tr'
): string {
  const diffMinutes = Math.max(0, Math.floor((now - timestamp) / 60000));
  if (lang === 'en') {
    if (diffMinutes < 1) return 'just now';
    if (diffMinutes < 60) return `${diffMinutes}m`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d`;
  } else {
    if (diffMinutes < 1) return 'az önce';
    if (diffMinutes < 60) return `${diffMinutes} dk`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} sa`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays} gün`;
  }
  const date = new Date(timestamp);
  return `${date.getDate().toString().padStart(2, '0')}.${(date.getMonth() + 1)
    .toString()
    .padStart(2, '0')}`;
}

/**
 * Görevin alt adımlarındaki tamamlanma özetini döndürür.
 */
export function getSubtaskProgress(todo: Pick<TodoItem, 'subtasks'>): {
  done: number;
  total: number;
} {
  const list = todo.subtasks ?? [];
  const total = list.length;
  if (total === 0) {
    return { done: 0, total: 0 };
  }
  const done = list.filter((item) => item.done).length;
  return { done, total };
}

/**
 * Alt görev listesinde verilen kimliğe sahip adımı tersine çevirir (immutable).
 */
export function toggleSubtaskInList(
  subtasks: TodoSubtask[] | undefined,
  subtaskId: string
): TodoSubtask[] {
  if (!subtasks || subtasks.length === 0) return [];
  return subtasks.map((item) =>
    item.id === subtaskId ? { ...item, done: !item.done } : item
  );
}

/**
 * Günün saatine göre sakin Türkçe selamlama metni döndürür.
 */
export function getGreetingTr(hour: number, lang: AppLanguage = 'tr'): string {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  if (lang === 'en') {
    if (normalized >= 5 && normalized < 12) return 'Good morning';
    if (normalized >= 12 && normalized < 18) return 'Good afternoon';
    if (normalized >= 18 && normalized < 22) return 'Good evening';
    return 'Good night';
  }
  if (normalized >= 5 && normalized < 12) return 'Günaydın';
  if (normalized >= 12 && normalized < 18) return 'İyi günler';
  if (normalized >= 18 && normalized < 22) return 'İyi akşamlar';
  return 'İyi geceler';
}
