import { localJson } from './localJson.ts';
import type { AppLanguage } from '../i18n/core';

export const FOCUS_HISTORY_STORAGE_KEY = '@ps1_gorev_karti/focus_history_v1';
/** Seri geçmişten sayılır; bir yıldan uzun bir seri de kesilmesin. Grafikler kendi aralığını seçer. */
export const MAX_HISTORY_DAYS = 400;

export interface FocusHistoryEntry {
  lastPomodoroReceiptId?: string;
  minutes: number;
  sessions: number;
}

export type FocusHistoryMap = Record<string, FocusHistoryEntry>;

export interface DailyFocusPoint {
  dateKey: string;
  shortLabel: string;
  minutes: number;
  sessions: number;
  isToday: boolean;
}

function parseLocalDateKey(dateKey: string): Date {
  const parts = dateKey.split('-').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatDateToKey(date: Date): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const base = parseLocalDateKey(dateKey);
  base.setDate(base.getDate() + deltaDays);
  return formatDateToKey(base);
}

const DAY_SHORT_BY_LANG: Record<AppLanguage, readonly string[]> = {
  tr: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

export function getLast7DaysSeries(
  history: FocusHistoryMap,
  todayKey: string,
  lang: AppLanguage = 'tr'
): DailyFocusPoint[] {
  const dayLabels = DAY_SHORT_BY_LANG[lang];
  const series: DailyFocusPoint[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dateKey = shiftDateKey(todayKey, offset);
    const date = parseLocalDateKey(dateKey);
    const entry = history[dateKey];
    series.push({
      dateKey,
      shortLabel: dayLabels[date.getDay()],
      minutes: entry && Number.isFinite(entry.minutes) ? Math.max(0, Math.round(entry.minutes)) : 0,
      sessions:
        entry && Number.isFinite(entry.sessions) ? Math.max(0, Math.round(entry.sessions)) : 0,
      isToday: offset === 0,
    });
  }
  return series;
}

/**
 * Bugünden (veya bugün henüz odak yoksa dünden) geriye doğru kesintisiz odak seri gün sayısını hesaplar.
 */
export function computeStreakDays(history: FocusHistoryMap, todayKey: string): number {
  const hasFocusOn = (key: string): boolean => {
    const entry = history[key];
    return Boolean(entry && (entry.minutes > 0 || entry.sessions > 0));
  };

  let cursorOffset = hasFocusOn(todayKey) ? 0 : -1;
  let streak = 0;

  for (let i = 0; i < MAX_HISTORY_DAYS; i += 1) {
    const key = shiftDateKey(todayKey, cursorOffset);
    if (!hasFocusOn(key)) {
      break;
    }
    streak += 1;
    cursorOffset -= 1;
  }

  return streak;
}

/**
 * Belirli bir güne odak dakikası ve oturum ekler; saklama süresinden eski kayıtları budar.
 */
export function recordFocusHistoryEntry(
  history: FocusHistoryMap,
  dateKey: string,
  addedMinutes: number,
  addedSessions: number = 1
): FocusHistoryMap {
  const safeMinutes = Number.isFinite(addedMinutes) ? Math.max(0, Math.round(addedMinutes)) : 0;
  const safeSessions = Number.isFinite(addedSessions) ? Math.max(0, Math.round(addedSessions)) : 0;
  if (safeMinutes <= 0 && safeSessions <= 0) {
    return history;
  }

  const existing = history[dateKey] ?? { minutes: 0, sessions: 0 };
  const next: FocusHistoryMap = {
    ...history,
    [dateKey]: {
      ...existing,
      minutes: existing.minutes + safeMinutes,
      sessions: existing.sessions + safeSessions,
    },
  };

  const cutoffKey = shiftDateKey(dateKey, -(MAX_HISTORY_DAYS - 1));
  const pruned: FocusHistoryMap = {};
  for (const [key, val] of Object.entries(next)) {
    if (key >= cutoffKey && val && (val.minutes > 0 || val.sessions > 0)) {
      pruned[key] = {
        ...val,
        minutes: Math.max(0, Math.round(val.minutes)),
        sessions: Math.max(0, Math.round(val.sessions)),
      };
    }
  }
  return pruned;
}

export function sanitizeFocusHistory(parsed: unknown): FocusHistoryMap {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const clean: FocusHistoryMap = {};
  for (const [key, val] of Object.entries(parsed as Record<string, Partial<FocusHistoryEntry>>)) {
    if (val && typeof val === 'object') {
      const minutes = typeof val.minutes === 'number' && Number.isFinite(val.minutes) ? Math.max(0, Math.round(val.minutes)) : 0;
      const sessions = typeof val.sessions === 'number' && Number.isFinite(val.sessions) ? Math.max(0, Math.round(val.sessions)) : 0;
      if (minutes > 0 || sessions > 0) {
        clean[key] = { minutes, sessions,
          ...(typeof val.lastPomodoroReceiptId === 'string' ? { lastPomodoroReceiptId: val.lastPomodoroReceiptId } : {}) };
      }
    }
  }
  return clean;
}

export async function loadFocusHistory(): Promise<FocusHistoryMap> {
  const result = await localJson.read(FOCUS_HISTORY_STORAGE_KEY);
  return result.status === 'ok' ? sanitizeFocusHistory(result.value) : {};
}
