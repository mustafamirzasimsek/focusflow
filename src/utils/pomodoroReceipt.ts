import { sanitizeFocusHistory, type FocusHistoryMap } from '../storage/focusHistoryStorage.ts';
import { CORRUPT_BACKUP_SUFFIX } from '../storage/guardedJson.ts';
import { sanitizeSessionLog, type FocusSessionLogEntry } from '../storage/sessionLogStorage.ts';
import type { PomodoroDailyStats, TodoItem } from '../types/todo.ts';
import type { PomodoroTimerSnapshot } from './pomodoroHelpers.ts';

export type NativePomodoroReceipt = {
  id: string;
  completedAt: number;
  dateKey: string;
  minutes: number;
  taskId: string | null;
  todoTitle: string | null;
};

export type NativeCompletionCheckpoint = PomodoroTimerSnapshot & { pendingCompletion: NativePomodoroReceipt };
const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const validCount = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
const validDateKey = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
const nullableString = (value: unknown) => value === null || typeof value === 'string';

export function readPendingPomodoro(raw: string | null): NativeCompletionCheckpoint | null {
  if (raw === null) return null;
  const value: unknown = JSON.parse(raw);
  if (!isObject(value) || !('pendingCompletion' in value)) return null; // Older checkpoints.
  const r = value.pendingCompletion;
  if (!isObject(r) || !validCount(r.completedAt) || r.completedAt === 0 ||
      (r.id !== `native-pomodoro-${r.completedAt}` && r.id !== `web-pomodoro-${r.completedAt}`) ||
      !validDateKey(r.dateKey) || !validCount(r.minutes) || r.minutes < 1 || r.minutes > 180 ||
      !nullableString(r.taskId) || !nullableString(r.todoTitle) || value.endTimestamp !== null ||
      (value.phase !== 'kisa_mola' && value.phase !== 'uzun_mola')) {
    throw new Error('Invalid pending Pomodoro receipt');
  }
  return value as unknown as NativeCompletionCheckpoint;
}

export function markPomodoroTodo(todos: TodoItem[], receipt: NativePomodoroReceipt): TodoItem[] {
  const target = todos.find((item) => item.id === receipt.taskId);
  if (!target || target.lastPomodoroReceiptId === receipt.id) return todos;
  return todos.map((item) => item !== target ? item : ({
    ...item,
    pomodoroCount: (item.pomodoroCount ?? 0) + 1,
    lastPomodoroReceiptId: receipt.id,
  }));
}

export const POMODORO_RECEIPT_KEYS = {
  history: '@ps1_gorev_karti/focus_history_v1',
  daily: '@ps1_gorev_karti/pomodoro_stats_v1',
  log: '@ps1_gorev_karti/session_log_v1',
} as const;

type ReceiptStorage = {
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
  const history = Object.fromEntries(Object.entries(sanitizeFocusHistory(h)).filter(([day]) => validDateKey(day)));
  const day: FocusHistoryMap[string] = history[receipt.dateKey] ?? { minutes: 0, sessions: 0 };
  const cutoff = new Date(Date.parse(todayKey) - 13 * 86400000).toISOString().slice(0, 10);
  let nextHistory: FocusHistoryMap = history;
  // The graph shows the last 14 days; an old record can still be kept in the session log.
  if (receipt.dateKey >= cutoff && day.lastPomodoroReceiptId !== receipt.id) {
    nextHistory = Object.fromEntries(Object.entries(history).filter(([date]) => date >= cutoff));
    nextHistory[receipt.dateKey] = {
      ...day,
      minutes: day.minutes + receipt.minutes,
      sessions: day.sessions + 1,
      lastPomodoroReceiptId: receipt.id,
    };
    await storage.setItem(key.history, JSON.stringify(nextHistory));
  }

  let nextDaily: PomodoroDailyStats = empty;
  if (dailyIntact) {
    if ((d as unknown as PomodoroDailyStats).dateKey === todayKey) nextDaily = d as unknown as PomodoroDailyStats;
  } else {
    // The history counts the same sessions, so today's total can be rebuilt from it.
    const { minutes = 0, sessions = 0, lastPomodoroReceiptId } = nextHistory[todayKey] ?? {};
    nextDaily = { dateKey: todayKey, completedSessions: sessions, totalFocusMinutes: minutes, lastPomodoroReceiptId };
    await storage.setItem(key.daily, JSON.stringify(nextDaily));
  }
  if (receipt.dateKey === todayKey && nextDaily.lastPomodoroReceiptId !== receipt.id) {
    nextDaily = {
      ...nextDaily,
      completedSessions: nextDaily.completedSessions + 1,
      totalFocusMinutes: nextDaily.totalFocusMinutes + receipt.minutes,
      lastPomodoroReceiptId: receipt.id,
    };
    await storage.setItem(key.daily, JSON.stringify(nextDaily));
  }

  if (receipt.taskId !== null) await saveTask(receipt);

  const log = sanitizeSessionLog(l);
  let nextLog = log;
  if (!log.some(({ id }) => id === receipt.id)) {
    const entry: FocusSessionLogEntry = {
      id: receipt.id, mode: 'pomodoro', minutes: receipt.minutes, todoTitle: receipt.todoTitle,
      completedAt: receipt.completedAt,
    };
    nextLog = [entry, ...log].sort((a, b) => b.completedAt - a.completedAt).slice(0, 30);
    await storage.setItem(key.log, JSON.stringify(nextLog));
  }
  return { history: nextHistory, daily: nextDaily, log: nextLog };
}
