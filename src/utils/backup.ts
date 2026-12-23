import type { FocusHistoryMap } from '../storage/focusHistoryStorage.ts';
import type { FocusSessionLogEntry } from '../storage/sessionLogStorage.ts';
import type { PomodoroDailyStats, TodoItem } from '../types/todo.ts';
import type { CountdownEvent } from './countdown.ts';

/** Everything the user entered on this device, as readable text. 1.1 added the countdowns. */
export function createBackup(data: {
  todos: readonly TodoItem[];
  countdowns: readonly CountdownEvent[];
  dailyStats: PomodoroDailyStats;
  focusHistory: FocusHistoryMap;
  sessionLog: readonly FocusSessionLogEntry[];
}, now = Date.now()): string {
  return JSON.stringify({ app: 'Butino', version: '1.1', exportedAt: new Date(now).toISOString(), ...data }, null, 2);
}
