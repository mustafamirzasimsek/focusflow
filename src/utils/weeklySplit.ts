import type { AppLanguage } from '../i18n/core';
import { getLast7DaysSeries, type FocusHistoryMap } from '../storage/focusHistoryStorage.ts';
import type { FocusSessionLogEntry } from '../storage/sessionLogStorage.ts';
import { getLocalDateKey } from './pomodoroHelpers.ts';

export interface WeeklySplitRow {
  key: string;
  /** Yalnız 'task' satırında dolu. */
  title: string | null;
  kind: 'task' | 'none' | 'other';
  minutes: number;
}

const titleOf = ({ todoTitle }: FocusSessionLogEntry): string | null =>
  typeof todoTitle === 'string' ? todoTitle.trim() || null : null;

/**
 * Haftalık grafiğin 7 günündeki dakikaların görevlere dağılımı; satırların toplamı grafiğin
 * toplamına eşittir. Dakikayı geçmiş, görevi oturum günlüğü bilir. Günlükte olmayan dakikalar
 * (eski sürümler 30 satır tutuyordu) ve `limit` sonrasındaki satırlar 'other' satırında birleşir.
 */
export function weeklySplit(
  log: readonly FocusSessionLogEntry[],
  history: FocusHistoryMap,
  todayKey: string,
  limit: number = 4
): WeeklySplitRow[] {
  const week = getLast7DaysSeries(history, todayKey);
  const total = week.reduce((sum, { minutes }) => sum + minutes, 0);
  const sessions = log
    .filter(({ completedAt }) => {
      const key = getLocalDateKey(new Date(completedAt));
      return key >= week[0].dateKey && key <= todayKey;
    })
    .sort((a, b) => b.completedAt - a.completedAt);
  const keyFor = groupKeys(sessions);

  // Günlük geçmişten fazlasını biliyorsa (telefonun saat dilimi değişmiş olabilir) en eski oturumlar kırpılır.
  let left = total;
  const titles = new Map<string, string>();
  const spentOn = new Map<string, number>();
  for (const session of sessions) {
    const key = keyFor(session);
    const title = titleOf(session);
    // Adı değişen görev en son oturumundaki adıyla görünür.
    if (title && !titles.has(key)) titles.set(key, title);
    const spent = Math.min(left, Number.isFinite(session.minutes) ? Math.max(0, Math.round(session.minutes)) : 0);
    if (spent === 0) continue;
    left -= spent;
    spentOn.set(key, (spentOn.get(key) ?? 0) + spent);
  }

  const rows = [...spentOn]
    .map(([key, minutes]): WeeklySplitRow => ({ key, title: titles.get(key) ?? null, kind: key === 'none' ? 'none' : 'task', minutes }))
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, Math.max(0, Math.floor(limit)));
  const other = total - rows.reduce((sum, { minutes }) => sum + minutes, 0);
  return other > 0 ? [...rows, { key: 'other', title: null, kind: 'other', minutes: other }] : rows;
}

/**
 * Bir oturum görevinin kimliğiyle, kimliği yoksa adıyla gruplanır. Eski sürümün kimliksiz satırı,
 * adını tek bir görev taşıyorsa o göreve katılır; güncelleme haftasında aynı ad iki kez görünmez.
 * Adı hiç yazılmamış görev (silinmiş olabilir) ekranda görevsiz odakla aynıdır.
 */
function groupKeys(sessions: readonly FocusSessionLogEntry[]): (session: FocusSessionLogEntry) => string {
  const named = new Set<string>();
  const tasksByTitle = new Map<string, Set<string>>();
  for (const session of sessions) {
    const title = titleOf(session);
    if (!session.taskId || !title) continue;
    named.add(session.taskId);
    tasksByTitle.set(title, (tasksByTitle.get(title) ?? new Set<string>()).add(session.taskId));
  }
  return (session) => {
    if (session.taskId && named.has(session.taskId)) return `task:${session.taskId}`;
    const title = titleOf(session);
    if (!title) return 'none';
    const owners = [...(tasksByTitle.get(title) ?? [])];
    return owners.length === 1 ? `task:${owners[0]}` : `title:${title}`;
  };
}

/** Yarıda bitirilen odağın kurulduğu süre; bilinmiyorsa null. */
export function plannedMinutesOf({ partial, plannedMinutes }: FocusSessionLogEntry): number | null {
  return partial && typeof plannedMinutes === 'number' && Number.isFinite(plannedMinutes) && plannedMinutes > 0
    ? Math.round(plannedMinutes) : null;
}

/** "2 sa 10 dk", "45 dk", "2 h 10 min". */
export function formatFocusMinutes(total: number, lang: AppLanguage): string {
  const [hourUnit, minuteUnit] = lang === 'tr' ? ['sa', 'dk'] : ['h', 'min'];
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes} ${minuteUnit}`;
  return minutes ? `${hours} ${hourUnit} ${minutes} ${minuteUnit}` : `${hours} ${hourUnit}`;
}
