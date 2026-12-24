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

/** Serinin payı: herhangi 7 günde 2 güne kadar ara verilebilir, seri bozulmaz. */
const STREAK_WINDOW_DAYS = 7;
const STREAK_REST_DAYS = 2;

export interface FocusStreak {
  /** Yalnız odaklanılan günler; ara günler sayıyı ne artırır ne düşürür. */
  days: number;
  /** Serinin içinde kalan boş günler, yeniden eskiye. */
  restKeys: string[];
  /** Grafiğin gösterdiği son 7 günün (bugün dahil) kaçında odak var. */
  activeLast7: number;
}

function hasFocus(entry: FocusHistoryEntry | undefined): boolean {
  return Boolean(entry && (entry.minutes > 0 || entry.sessions > 0));
}

/**
 * Bugünden geriye yürür; bugün henüz odak yoksa dünden başlar, bugün de ara sayılmaz.
 * Boş gün, içinde bulunduğu her 7 günlük pencerede en çok 2 boş gün kalıyorsa seriyi sürdürür.
 */
export function computeStreak(history: FocusHistoryMap, todayKey: string): FocusStreak {
  const start = hasFocus(history[todayKey]) ? 0 : 1;
  const rests: { back: number; key: string }[] = [];
  let days = 0;
  let restsInside = 0;
  for (let back = start; back < start + MAX_HISTORY_DAYS; back += 1) {
    const key = shiftDateKey(todayKey, -back);
    if (hasFocus(history[key])) {
      days += 1;
      // Ara gün ancak daha eski bir odak gününe bağlanınca serinin parçası olur.
      restsInside = rests.length;
      continue;
    }
    const earlier = rests[rests.length - STREAK_REST_DAYS];
    if (earlier && back - earlier.back < STREAK_WINDOW_DAYS) break;
    rests.push({ back, key });
  }

  let activeLast7 = 0;
  for (let back = 0; back < 7; back += 1) {
    if (hasFocus(history[shiftDateKey(todayKey, -back)])) activeLast7 += 1;
  }
  return { days, restKeys: rests.slice(0, restsInside).map(({ key }) => key), activeLast7 };
}

export function computeStreakDays(history: FocusHistoryMap, todayKey: string): number {
  return computeStreak(history, todayKey).days;
}

/**
 * Grafikte dinlenme olarak çizilen günler: ilk kayıttan sonra boş geçen her gün, bugün hariç.
 * Serinin payını aşan günler ayrılmaz; işaret bir ceza değildir.
 */
export function getRestDayKeys(history: FocusHistoryMap, series: readonly DailyFocusPoint[]): string[] {
  let firstKey: string | null = null;
  for (const [key, entry] of Object.entries(history)) {
    if (hasFocus(entry) && /^\d{4}-\d{2}-\d{2}$/.test(key) && (firstKey === null || key < firstKey)) firstKey = key;
  }
  if (firstKey === null) return [];
  const first = firstKey;
  return series
    .filter(({ dateKey, isToday }) => !isToday && dateKey > first && !hasFocus(history[dateKey]))
    .map(({ dateKey }) => dateKey);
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
