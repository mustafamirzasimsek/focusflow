import { localJson } from './localJson.ts';

export const SESSION_LOG_STORAGE_KEY = '@ps1_gorev_karti/session_log_v1';

export interface FocusSessionLogEntry {
  id: string;
  mode: 'pomodoro' | 'stopwatch';
  minutes: number;
  todoTitle?: string | null;
  completedAt: number;
}

/**
 * Yeni oturum kaydını listenin başına ekler ve üst sınıra göre kırpar (immutable).
 */
export function appendSessionLogEntry(
  entries: FocusSessionLogEntry[],
  entry: FocusSessionLogEntry,
  maxItems: number = 30
): FocusSessionLogEntry[] {
  const limit = Math.max(1, Math.floor(maxItems));
  if (entries.some(({ id }) => id === entry.id)) return entries;
  return [entry, ...entries].slice(0, limit);
}

/**
 * Oturum zaman damgasını okunaklı 24 saatlik `HH:MM` biçimine çevirir.
 */
export function formatSessionTimeTr(timestamp: number): string {
  const date = new Date(timestamp);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function sanitizeSessionLog(parsed: unknown): FocusSessionLogEntry[] {
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (item): item is FocusSessionLogEntry =>
      Boolean(item) &&
      typeof item.id === 'string' &&
      (item.mode === 'pomodoro' || item.mode === 'stopwatch') &&
      Number.isFinite(item.minutes) &&
      Number.isFinite(item.completedAt)
  ).map((item) => {
    const minutes = Math.max(0, Math.round(item.minutes)), completedAt = Math.max(0, Math.round(item.completedAt));
    return minutes === item.minutes && completedAt === item.completedAt ? item : { ...item, minutes, completedAt };
  });
}

export async function loadSessionLog(): Promise<FocusSessionLogEntry[]> {
  const result = await localJson.read(SESSION_LOG_STORAGE_KEY);
  return result.status === 'ok' ? sanitizeSessionLog(result.value) : [];
}

/** Never overwrites a log that could not be read in this session. */
export async function saveSessionLog(entries: FocusSessionLogEntry[]): Promise<void> {
  await localJson.write(SESSION_LOG_STORAGE_KEY, entries);
}
