import type { CategoryId } from '../types/todo.ts';
import { localJson } from './localJson.ts';

export const SESSION_LOG_STORAGE_KEY = '@ps1_gorev_karti/session_log_v1';

/** Haftanın dağılımı bu kayıtlardan çıkar; ekranda yalnız son birkaçı listelenir. */
export const MAX_LOG_ENTRIES = 400;

export interface FocusSessionLogEntry {
  id: string;
  /** Yeni bir değer eklenmez: eski sürümler tanımadığı satırı atar. */
  mode: 'pomodoro' | 'stopwatch';
  minutes: number;
  todoTitle?: string | null;
  completedAt: number;
  taskId?: string | null;
  category?: CategoryId;
  /** Yarıda bitirilen ya da süre dolduktan sonra eklenen dakikalar; tam tur sayılmaz. */
  partial?: true;
  /** Yarıda bitirilen odağın kurulduğu dakika. */
  plannedMinutes?: number;
}

/**
 * Yeni oturum kaydını listenin başına ekler ve üst sınıra göre kırpar (immutable).
 */
export function appendSessionLogEntry(
  entries: FocusSessionLogEntry[],
  entry: FocusSessionLogEntry,
  maxItems: number = MAX_LOG_ENTRIES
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
