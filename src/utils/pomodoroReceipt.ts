import { MAX_HISTORY_DAYS, recordFocusHistoryEntry, sanitizeFocusHistory, type FocusHistoryMap } from '../storage/focusHistoryStorage.ts';
import { CORRUPT_BACKUP_SUFFIX } from '../storage/guardedJson.ts';
import { appendSessionLogEntry, MAX_LOG_ENTRIES, sanitizeSessionLog, type FocusSessionLogEntry } from '../storage/sessionLogStorage.ts';
import type { CategoryId, PomodoroDailyStats, TodoItem } from '../types/todo.ts';
import { pomodoroCompletionId } from './pomodoroCheckpoint.ts';
import { getLocalDateKey, MAX_CUSTOM_MINUTES, rollDailyStatsToToday } from './pomodoroHelpers.ts';
import { hasReceipt, markReceipt, readReceiptMarks } from './receiptMarks.ts';

/** One finished focus session. A stopwatch session says so; everything else is a Pomodoro. */
export type NativePomodoroReceipt = {
  id: string;
  completedAt: number;
  dateKey: string;
  minutes: number;
  taskId: string | null;
  todoTitle: string | null;
  mode?: 'stopwatch';
  category?: CategoryId;
  /** Minutes that count although no full session was finished: ended early, or added after the time was up. */
  partial?: true;
  /** How long an early-ended focus was set for. */
  plannedMinutes?: number;
};

/** What the timer hands over. The id and the 1 to 180 minutes are what older versions accept from a waiting
 * session; they count a waiting partial one as a whole session, because they do not know `partial`. */
export function createFocusReceipt({ platform, completedAt, minutes, taskId, todos, partial, plannedMinutes }: {
  platform: 'native' | 'web';
  completedAt: number;
  minutes: number;
  taskId: string | null;
  todos: readonly TodoItem[];
  partial?: true;
  plannedMinutes?: number;
}): NativePomodoroReceipt {
  const task = todos.find((item) => item.id === taskId);
  return {
    id: pomodoroCompletionId(completedAt, platform),
    completedAt,
    dateKey: getLocalDateKey(new Date(completedAt)),
    minutes: Math.max(1, Math.min(MAX_CUSTOM_MINUTES, Math.floor(minutes))),
    taskId,
    todoTitle: task?.title ?? null,
    ...(task ? { category: task.category } : {}),
    ...(partial ? { partial } : {}),
    ...(plannedMinutes === undefined ? {} : { plannedMinutes }),
  };
}

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const validCount = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
const validDateKey = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
const nullableString = (value: unknown) => value === null || typeof value === 'string';

function isReceipt(r: unknown): r is NativePomodoroReceipt {
  if (!isObject(r) || !validCount(r.completedAt) || r.completedAt === 0 || !validCount(r.minutes) || r.minutes < 1 ||
      !validDateKey(r.dateKey) || !nullableString(r.taskId) || !nullableString(r.todoTitle)) return false;
  return r.mode === 'stopwatch'
    ? typeof r.id === 'string' && r.id.startsWith('stopwatch-')
    : r.minutes <= 180 && (r.id === `native-pomodoro-${r.completedAt}` || r.id === `web-pomodoro-${r.completedAt}`);
}

/** Sessions that were still waiting to be written when the timer record was saved, oldest first. */
export function readPendingReceipts(raw: string | null): NativePomodoroReceipt[] {
  const value = parsed(raw, null);
  if (!isObject(value)) return [];
  // Version 2.0 kept at most one, under another name.
  return [value.pendingCompletion, ...(Array.isArray(value.pendingCompletions) ? value.pendingCompletions : [])].filter(isReceipt);
}

export function markPomodoroTodo(todos: TodoItem[], receipt: NativePomodoroReceipt): TodoItem[] {
  const target = receipt.partial ? undefined : todos.find((item) => item.id === receipt.taskId);
  if (!target || hasReceipt(target, receipt.id)) return todos;
  return todos.map((item) => item !== target ? item : ({
    ...item,
    pomodoroCount: (item.pomodoroCount ?? 0) + 1,
    ...markReceipt(item, receipt.id),
  }));
}

export const POMODORO_RECEIPT_KEYS = {
  history: '@ps1_gorev_karti/focus_history_v1',
  daily: '@ps1_gorev_karti/pomodoro_stats_v1',
  log: '@ps1_gorev_karti/session_log_v1',
} as const;

export type ReceiptStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, raw: string) => Promise<void>;
};

export interface NativePomodoroRecords {
  history: FocusHistoryMap;
  daily: PomodoroDailyStats;
  log: FocusSessionLogEntry[];
}

function parsed(raw: string | null, fallback: unknown): unknown {
  if (raw === null) return fallback;
  try { return JSON.parse(raw); } catch { return undefined; }
}

const intactHistory = (value: unknown) => isObject(value) && Object.entries(value).every(([day, row]) =>
  validDateKey(day) && isObject(row) && validCount(row.minutes) && validCount(row.sessions));
const intactDaily = (value: unknown) => isObject(value) && validDateKey(value.dateKey) &&
  validCount(value.completedSessions) && validCount(value.totalFocusMinutes);
const intactLog = (value: unknown) => Array.isArray(value) && value.every((row: unknown) => isObject(row) &&
  typeof row.id === 'string' && (row.mode === 'pomodoro' || row.mode === 'stopwatch') &&
  validCount(row.minutes) && validCount(row.completedAt));

function addToHistory(history: FocusHistoryMap, receipt: NativePomodoroReceipt, todayKey: string): FocusHistoryMap {
  const { dateKey, minutes, id, partial } = receipt;
  const daysAgo = (days: number) => new Date(Date.parse(todayKey) - days * 86400000).toISOString().slice(0, 10);
  const cutoff = daysAgo(MAX_HISTORY_DAYS - 1);
  // A session from before the kept days can still be in the session log.
  if (dateKey < cutoff || hasReceipt(history[dateKey], id)) return history;
  const next = recordFocusHistoryEntry(history, dateKey, minutes, partial ? 0 : 1);
  // Only the last days can still meet an unfinished write; a year of id lists would make the record five times larger.
  const yesterday = daysAgo(1);
  for (const day of Object.keys(next)) if (day < yesterday) delete next[day].receiptIds;
  return { ...next, [dateKey]: { ...next[dateKey], ...markReceipt(history[dateKey], id) } };
}

function addToDaily(daily: PomodoroDailyStats, receipt: NativePomodoroReceipt, todayKey: string): PomodoroDailyStats {
  const today = rollDailyStatsToToday(daily, todayKey);
  if (receipt.dateKey !== todayKey || hasReceipt(today, receipt.id)) return today;
  return {
    ...today,
    completedSessions: today.completedSessions + (receipt.partial ? 0 : 1),
    totalFocusMinutes: today.totalFocusMinutes + receipt.minutes,
    ...markReceipt(today, receipt.id),
  };
}

function addToLog(log: FocusSessionLogEntry[], receipt: NativePomodoroReceipt): FocusSessionLogEntry[] {
  const { id, minutes, todoTitle, completedAt, mode, taskId, category, partial, plannedMinutes } = receipt;
  return appendSessionLogEntry(log, {
    id, mode: mode ?? 'pomodoro', minutes, todoTitle, completedAt, taskId,
    ...(category === undefined ? {} : { category }),
    ...(partial ? { partial } : {}),
    ...(plannedMinutes === undefined ? {} : { plannedMinutes }),
  }, log.length + 1)
    .sort((a, b) => b.completedAt - a.completedAt).slice(0, MAX_LOG_ENTRIES);
}

/** The records as they read once this session is in them. */
export function addFocusReceipt(records: NativePomodoroRecords, receipt: NativePomodoroReceipt, todayKey: string): NativePomodoroRecords {
  // The log is written last, so a session found there is already in the other records.
  if (records.log.some(({ id }) => id === receipt.id)) return records;
  return {
    history: addToHistory(records.history, receipt, todayKey),
    daily: addToDaily(records.daily, receipt, todayKey),
    log: addToLog(records.log, receipt),
  };
}

/** Write one finished session to every record that counts it. Safe to repeat after any interruption.
 * Every counter is written with its own marker in the same storage value.
 * A damaged record is first copied aside, then rebuilt from its readable rows: one bad row must
 * never keep the session, or the timer waiting for it, from moving on.
 * The caller clears the timer's journal only after all four writes succeed.
 */
export async function persistNativePomodoroReceipt(
  receipt: NativePomodoroReceipt,
  todayKey: string,
  storage: ReceiptStorage,
  saveTask: (receipt: NativePomodoroReceipt) => Promise<void>,
): Promise<NativePomodoroRecords> {
  const key = POMODORO_RECEIPT_KEYS;
  const [rawHistory, rawDaily, rawLog] = await Promise.all([
    storage.getItem(key.history), storage.getItem(key.daily), storage.getItem(key.log),
  ]);
  const empty = { dateKey: todayKey, completedSessions: 0, totalFocusMinutes: 0 };
  const h = parsed(rawHistory, {});
  const d = parsed(rawDaily, empty);
  const l = parsed(rawLog, []);
  const dailyIntact = intactDaily(d);
  for (const [name, raw, intact] of [
    [key.history, rawHistory, intactHistory(h)], [key.daily, rawDaily, dailyIntact], [key.log, rawLog, intactLog(l)],
  ] as const) {
    if (raw !== null && !intact) await storage.setItem(name + CORRUPT_BACKUP_SUFFIX, raw);
  }
  const history: FocusHistoryMap = Object.fromEntries(
    Object.entries(sanitizeFocusHistory(h)).filter(([day]) => validDateKey(day)));
  const log = sanitizeSessionLog(l);
  // The history counts the same sessions, so a damaged total for today can be rebuilt from it.
  const { minutes = 0, sessions = 0 } = history[todayKey] ?? {};
  const daily = dailyIntact ? rollDailyStatsToToday(d as unknown as PomodoroDailyStats, todayKey)
    : { dateKey: todayKey, completedSessions: sessions, totalFocusMinutes: minutes, ...readReceiptMarks(history[todayKey]) };

  const next = addFocusReceipt({ history, daily, log }, receipt, todayKey);
  if (next.history !== history) await storage.setItem(key.history, JSON.stringify(next.history));
  if (next.daily !== daily || !dailyIntact) await storage.setItem(key.daily, JSON.stringify(next.daily));
  if (next.log === log) return next;
  if (receipt.taskId !== null && !receipt.partial) await saveTask(receipt);
  await storage.setItem(key.log, JSON.stringify(next.log));
  return next;
}
