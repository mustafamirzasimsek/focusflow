import { translateText, type AppLanguage } from '../i18n/core.ts';
import { MAX_HISTORY_DAYS, sanitizeFocusHistory, type FocusHistoryEntry, type FocusHistoryMap } from '../storage/focusHistoryStorage.ts';
import { MAX_LOG_ENTRIES, sanitizeSessionLog, type FocusSessionLogEntry } from '../storage/sessionLogStorage.ts';
import { salvageTodos } from '../storage/todoRecords.ts';
import { CATEGORY_MAP, SCHEDULE_LIST, type PomodoroDailyStats, type TodoItem } from '../types/todo.ts';
import { salvageCountdowns, type CountdownEvent } from './countdown.ts';
import { createStarterTodos, localizeStarterTodo } from './todoHelpers.ts';

/**
 * Reading a backup file and adding what it holds. Nothing here writes, and no merge ever takes
 * something away: each returns the very list it was given when the backup has nothing new for it.
 */
export const MAX_BACKUP_SIZE = 5 * 1024 * 1024;
const READABLE_VERSIONS: readonly string[] = ['1.0', '1.1']; // 1.0 had no countdowns.

export interface FocusRecords {
  history: FocusHistoryMap;
  daily: PomodoroDailyStats | null;
  log: FocusSessionLogEntry[];
}

export interface Backup extends FocusRecords {
  todos: TodoItem[];
  countdowns: CountdownEvent[];
  /** Rows that could not be read. */
  skipped: number;
}

export type BackupProblem = 'damaged' | 'notBackup' | 'newer' | 'tooLarge';
export type RestorePart = 'todos' | 'countdowns' | 'focus';

// --- Reading ---

type Row = Record<string, unknown>;
type Fields = ReadonlyMap<string, (value: unknown) => unknown>;

const isRow = (value: unknown): value is Row => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
const isMoment = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(new Date(value).getTime());

/** 2026-02-30 looks like a day and is none. Neither is `__proto__`. */
export function isDayKey(value: unknown): value is string {
  if (!isText(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(day.getTime()) && day.toISOString().startsWith(value);
}

const only = (fits: (value: unknown) => boolean) => (value: unknown) => fits(value) ? value : undefined;
const textOrNull = only((value) => value === null || isText(value));
const texts = (value: unknown) => Array.isArray(value) ? value.filter(isText) : undefined;

const TODO_FIELDS: Fields = new Map([
  ['note', textOrNull],
  ['starterTextCustomized', only((value) => value === true)],
  ['createdAt', only(isMoment)],
  ['completedAt', only(isMoment)],
  ['pomodoroCount', only(isCount)],
  ['lastPomodoroReceiptId', only(isText)],
  ['receiptIds', texts],
  ['resumeNote', only(isText)],
  ['subtasks', (value: unknown) => Array.isArray(value) ? value.filter((step) =>
    isRow(step) && isText(step.id) && isText(step.title) && typeof step.done === 'boolean') : undefined],
  ['schedule', only((value) => SCHEDULE_LIST.some(({ id }) => id === value))],
  ['plannedOn', only(isDayKey)],
]);
const COUNTDOWN_FIELDS: Fields = new Map();
const LOG_FIELDS: Fields = new Map([
  ['todoTitle', textOrNull],
  ['taskId', textOrNull],
  ['category', only((value) => isText(value) && Object.keys(CATEGORY_MAP).includes(value))],
  ['partial', only((value) => value === true)],
  ['plannedMinutes', only(isCount)],
  ['receiptIds', texts],
]);
const DAY_FIELDS: Fields = new Map([
  ['lastPomodoroReceiptId', only(isText)],
  ['receiptIds', texts],
]);

/** Drops the fields that hold the wrong kind of value. A name this version does not know came from a newer one and stays. */
function fitting(row: Row, fields: Fields): Row {
  return Object.fromEntries(Object.entries(row).flatMap(([name, value]) => {
    const kept = fields.has(name) ? fields.get(name)?.(value) : value;
    return kept === undefined || name === '__proto__' ? [] : [[name, kept]];
  }));
}

/** The storage layer's own repair for one row. It keeps only the fields it knows; the others are put back. */
function repaired<T extends object>(row: Row, fields: Fields, salvage: (raw: string) => { items: T[] } | null): T | null {
  const fit = fitting(row, fields);
  const item = salvage(JSON.stringify([fit]))?.items[0];
  return item ? { ...fit, ...item } : null;
}

const readTodo = (row: Row) => repaired<TodoItem>(row, TODO_FIELDS, salvageTodos);
const readCountdown = (row: Row) => repaired<CountdownEvent>(row, COUNTDOWN_FIELDS, salvageCountdowns);
const readLogEntry = (row: Row): FocusSessionLogEntry | null => {
  const [entry] = sanitizeSessionLog([fitting(row, LOG_FIELDS)]);
  return entry?.id && isCount(entry.minutes) && isMoment(entry.completedAt) ? entry : null;
};

function readRows<T extends { id: string }>(value: unknown, read: (row: Row) => T | null): { rows: T[]; skipped: number } {
  if (value === undefined) return { rows: [], skipped: 0 };
  if (!Array.isArray(value)) return { rows: [], skipped: 1 };
  const rows = value.flatMap((row: unknown) => (isRow(row) ? read(row) : null) ?? []);
  return { rows, skipped: value.length - rows.length };
}

/** Two rows with one id both stay, as they do when a stored list is opened. */
function withOwnIds<T extends { id: string }>(rows: readonly T[]): T[] {
  const ids = new Set<string>();
  return rows.map((row) => {
    let { id } = row;
    for (let copy = 2; ids.has(id); copy += 1) id = `${row.id}-${copy}`;
    ids.add(id);
    return id === row.id ? row : { ...row, id };
  });
}

/** Also reads the records on the device, so that a merge writes back every field it found there. */
export function readFocusRecords(source: { focusHistory?: unknown; dailyStats?: unknown; sessionLog?: unknown }) {
  const days = isRow(source.focusHistory) ? Object.entries(source.focusHistory) : [];
  const history: FocusHistoryMap = Object.fromEntries(days.flatMap(([day, row]) => {
    if (!isDayKey(day) || !isRow(row)) return [];
    const entry = sanitizeFocusHistory({ [day]: row })[day];
    return entry && isCount(entry.minutes) && isCount(entry.sessions) ? [[day, { ...fitting(row, DAY_FIELDS), ...entry }]] : [];
  }));

  const stats = source.dailyStats;
  const daily = isRow(stats) && isDayKey(stats.dateKey) && isCount(stats.completedSessions) && isCount(stats.totalFocusMinutes)
    ? fitting(stats, DAY_FIELDS) as unknown as PomodoroDailyStats : null;
  const log = readRows(source.sessionLog, readLogEntry);
  return {
    history, daily, log: log.rows,
    skipped: {
      history: isRow(source.focusHistory) ? days.length - Object.keys(history).length : Number(source.focusHistory !== undefined),
      daily: Number(stats !== undefined && !daily),
      log: log.skipped,
    },
  };
}

/** "1.10" comes after "1.9", and every readable version is older than what this returns true for. */
function isNewerVersion(version: unknown): boolean {
  if (!isText(version) || !/^\d{1,4}\.\d{1,4}$/.test(version)) return false;
  const [major, minor] = version.split('.').map(Number);
  return READABLE_VERSIONS.every((known) => {
    const [ours, step] = known.split('.').map(Number);
    return major > ours || (major === ours && minor > step);
  });
}

export function readBackup(text: string): Backup | BackupProblem {
  if (text.length > MAX_BACKUP_SIZE) return 'tooLarge';
  let file: unknown;
  try { file = JSON.parse(text.trim()); } catch { return 'damaged'; }
  if (!isRow(file) || file.app !== 'Butino') return 'notBackup';
  const { version } = file;
  if (!READABLE_VERSIONS.some((known) => known === version)) return isNewerVersion(version) ? 'newer' : 'notBackup';

  const todos = readRows(file.todos, readTodo);
  const countdowns = readRows(file.countdowns, readCountdown);
  const { skipped: unread, ...focus } = readFocusRecords(file);
  const skipped = todos.skipped + countdowns.skipped + unread.history + unread.daily + unread.log;
  const usable = todos.rows.length || countdowns.rows.length || focus.log.length || focus.daily || Object.keys(focus.history).length;
  if (skipped && !usable) return 'damaged';
  return { todos: withOwnIds(todos.rows), countdowns: withOwnIds(countdowns.rows), ...focus, skipped };
}

// --- Merging ---

/** What the device has stays as it is; rows it does not know go below. */
export function addMissing<T extends { id: string }>(here: T[], backup: readonly T[]): T[] {
  const known = new Set(here.map(({ id }) => id));
  const added = backup.filter(({ id }) => {
    const isNew = !known.has(id);
    known.add(id);
    return isNew;
  });
  return added.length ? [...here, ...added] : here;
}

/** The example tasks of a new list, with the three that older versions began with. */
const EXAMPLES: ReadonlyMap<string, Pick<TodoItem, 'category' | 'priority' | 'completed'>> = new Map([
  ...createStarterTodos(0).map(({ id, category, priority, completed }) => [id, { category, priority, completed }] as const),
  ['starter-1', { category: 'genel', priority: 'orta', completed: false }],
  ['starter-2', { category: 'is', priority: 'yuksek', completed: false }],
  ['starter-3', { category: 'kisisel', priority: 'dusuk', completed: true }],
]);

/** Still the example as it was seeded: not rewritten, not worked on. */
function isUntouchedExample(todo: TodoItem): boolean {
  const example = EXAMPLES.get(todo.id);
  // Only the seeded wording has a translation.
  const seededText = localizeStarterTodo(todo, 'tr') !== todo || localizeStarterTodo(todo, 'en') !== todo;
  return example !== undefined && seededText &&
    todo.category === example.category && todo.priority === example.priority && todo.completed === example.completed &&
    (todo.schedule ?? 'today') === 'today' && !todo.pomodoroCount && !todo.subtasks?.some(({ done }) => done) &&
    !(todo as { resumeNote?: string }).resumeNote;
}

/** Every new list has the same examples, so the user's own version of one is not lost to an untouched copy. */
export function mergeTodos(here: TodoItem[], backup: readonly TodoItem[]): TodoItem[] {
  const used = new Map(backup.filter((todo) => EXAMPLES.has(todo.id) && !isUntouchedExample(todo)).map((todo) => [todo.id, todo]));
  const kept = here.map((todo) => isUntouchedExample(todo) ? used.get(todo.id) ?? todo : todo);
  return addMissing(kept.some((todo, index) => todo !== here[index]) ? kept : here, backup);
}

/** Sessions that either side already counted, this device's last because the newest are kept longest. */
function countedIds(here: object | undefined, backup: object): { receiptIds?: string[] } {
  const of = (record?: object) => (record as { receiptIds?: string[] } | undefined)?.receiptIds ?? [];
  const ours = of(here);
  const ids = [...of(backup).filter((id) => !ours.includes(id)), ...ours];
  return ids.length ? { receiptIds: ids } : {};
}

function firstKeptDay(todayKey: string): string {
  return new Date(Date.parse(todayKey) - (MAX_HISTORY_DAYS - 1) * 86400000).toISOString().slice(0, 10);
}

/** The same day on two devices may hold the same sessions, so the larger number counts and never the sum. */
export function mergeFocusHistory(here: FocusHistoryMap, backup: FocusHistoryMap, todayKey: string): FocusHistoryMap {
  const first = firstKeptDay(todayKey);
  const days = Object.entries(backup).flatMap(([day, theirs]): [string, FocusHistoryEntry][] => {
    const ours: FocusHistoryEntry | undefined = here[day];
    // Days beyond the kept ones would vanish again with the next session.
    if (ours ? ours.minutes >= theirs.minutes && ours.sessions >= theirs.sessions : day < first) return [];
    return [[day, {
      ...theirs, ...ours, ...countedIds(ours, theirs),
      minutes: Math.max(ours?.minutes ?? 0, theirs.minutes),
      sessions: Math.max(ours?.sessions ?? 0, theirs.sessions),
    }]];
  });
  return days.length ? { ...here, ...Object.fromEntries(days) } : here;
}

export function mergeDailyStats(here: PomodoroDailyStats, backup: PomodoroDailyStats | null, todayKey: string): PomodoroDailyStats {
  if (backup?.dateKey !== todayKey || here.dateKey !== todayKey ||
      (here.completedSessions >= backup.completedSessions && here.totalFocusMinutes >= backup.totalFocusMinutes)) return here;
  return {
    ...backup, ...here, ...countedIds(here, backup),
    completedSessions: Math.max(here.completedSessions, backup.completedSessions),
    totalFocusMinutes: Math.max(here.totalFocusMinutes, backup.totalFocusMinutes),
  };
}

export function mergeSessionLog(here: FocusSessionLogEntry[], backup: readonly FocusSessionLogEntry[]): FocusSessionLogEntry[] {
  const added = new Set(addMissing(here, backup).slice(here.length));
  const next = [...here, ...added].sort((a, b) => b.completedAt - a.completedAt).slice(0, MAX_LOG_ENTRIES);
  return next.some((entry) => added.has(entry)) ? next : here;
}

// --- What the user is told ---

interface Share { found: number; added: number }
export interface RestorePlan { todos: Share; countdowns: Share; days: Share; records: Share }

const newIn = (next: readonly unknown[], here: readonly unknown[]) => {
  const known = new Set(here);
  return next.filter((item) => !known.has(item)).length;
};

/** What adding this backup would change on this device. */
export function planRestore(backup: Backup, here: {
  todos: TodoItem[];
  countdowns: CountdownEvent[];
  history: FocusHistoryMap;
  daily: PomodoroDailyStats;
  log: FocusSessionLogEntry[];
}, todayKey: string): RestorePlan {
  const history = mergeFocusHistory(here.history, backup.history, todayKey);
  const daily = mergeDailyStats(here.daily, backup.daily, todayKey);
  return {
    todos: { found: backup.todos.length, added: newIn(mergeTodos(here.todos, backup.todos), here.todos) },
    countdowns: { found: backup.countdowns.length, added: newIn(addMissing(here.countdowns, backup.countdowns), here.countdowns) },
    days: {
      found: Object.keys(backup.history).filter((day) => history[day]).length,
      added: Object.keys(backup.history).filter((day) => history[day] !== here.history[day]).length,
    },
    records: {
      found: backup.log.length + Number(Boolean(backup.daily?.completedSessions || backup.daily?.totalFocusMinutes)),
      added: newIn(mergeSessionLog(here.log, backup.log), here.log) + Number(daily !== here.daily),
    },
  };
}

function listed(items: readonly string[], lang: AppLanguage): string {
  const last = items.at(-1) ?? '';
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} ${translateText(lang, 've', 'and')} ${last}` : last;
}

/** `added` is null when there is nothing to add; then there is nothing to press either. */
export function describePlan(plan: RestorePlan, lang: AppLanguage): { found: string; added: string | null; rest: string | null } {
  const t = (tr: string, en: string) => translateText(lang, tr, en);
  const name = (key: 'found' | 'added') => {
    const { todos, countdowns, days, records } = plan;
    const of = (count: number, tr: string, one: string, many: string) =>
      count ? [`${count} ${t(tr, count === 1 ? one : many)}`] : [];
    return [
      ...of(todos[key], 'görev', 'task', 'tasks'),
      ...of(countdowns[key], 'geri sayım', 'countdown', 'countdowns'),
      ...of(days[key], 'günlük odak', 'day of focus', 'days of focus'),
      // The single sessions belong to those days; they are named only when no day is.
      ...(!days[key] && records[key] ? [t('odak kayıtları', 'focus records')] : []),
    ];
  };
  const found = name('found'), added = name('added');
  if (!found.length) return { found: t('Bu yedek boş.', 'This backup is empty.'), added: null, rest: null };
  const rest = [plan.todos, plan.countdowns, plan.days].some((share) => share.found > share.added) ||
    (!plan.days.found && plan.records.found > plan.records.added);
  const what = listed(added, lang);
  return {
    found: `${t('Bu yedekte', 'In this backup')}: ${found.join(', ')}`,
    added: added.length ? `${what.charAt(0).toUpperCase()}${what.slice(1)} ${t('eklenecek.', 'will be added.')}` : null,
    rest: !added.length ? t('Hepsi zaten burada.', 'Everything is already here.')
      : rest ? t('Kalanı zaten burada.', 'The rest is already here.') : null,
  };
}

export function describeSkipped(count: number, lang: AppLanguage): string | null {
  if (!count) return null;
  return translateText(lang, `Okunamayan ${count} kayıt atlandı.`,
    count === 1 ? '1 unreadable record was left out.' : `${count} unreadable records were left out.`);
}

/** Names what is missing. What else came along is on the device, and adding again is safe. */
export function describeFailure(failed: readonly RestorePart[], lang: AppLanguage): string {
  const names: Record<RestorePart, [string, string]> = {
    todos: ['görevler', 'tasks'], countdowns: ['geri sayımlar', 'countdowns'], focus: ['odak geçmişi', 'focus history'],
  };
  const what = listed(failed.map((part) => translateText(lang, ...names[part])), lang);
  return `${what.charAt(0).toUpperCase()}${what.slice(1)} ${translateText(lang,
    'eklenemedi. Buradaki kayıtlar duruyor. Tekrar dene.',
    'couldn’t be added. What you had here is safe. Try again.')}`;
}
