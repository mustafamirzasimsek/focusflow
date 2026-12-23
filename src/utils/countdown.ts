import { salvageList, type Salvaged } from '../storage/guardedJson.ts';

export const COUNTDOWN_KINDS = ['exam', 'deadline', 'event', 'special_day', 'other'] as const;
export type CountdownKind = (typeof COUNTDOWN_KINDS)[number];
export type CountdownEvent = { id: string; title: string; kind: CountdownKind; targetMs: number };
export type ClockField = 'day' | 'month' | 'year' | 'hour' | 'minute' | 'second';
export type ClockFields = Record<ClockField, string>;

export function clockFieldsFor(timestamp: number): ClockFields {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { day: pad(d.getDate()), month: pad(d.getMonth() + 1), year: String(d.getFullYear()),
    hour: pad(d.getHours()), minute: pad(d.getMinutes()), second: pad(d.getSeconds()) };
}

export function dateShortcut(now: number, addDays: 0 | 1): Pick<ClockFields, 'day' | 'month' | 'year'> {
  const d = new Date(now);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + addDays);
  const { day, month, year } = clockFieldsFor(d.getTime());
  return { day, month, year };
}

/** Interpret the chosen date in the device time zone. Reject rollover and skipped local times. */
export function localTargetMs(fields: ClockFields): number | null {
  if (!/^\d{4}$/.test(fields.year) || !['day', 'month', 'hour', 'minute', 'second'].every(
    (key) => /^\d{1,2}$/.test(fields[key as ClockField])
  )) return null;
  const { day, month, year, hour, minute, second } = fields;
  const values = [year, month, day, hour, minute, second].map(Number);
  const [y, m, d, h, min, sec] = values;
  if (y < 2000 || m < 1 || m > 12 || d < 1 || d > 31 || h > 23 || min > 59 || sec > 59) return null;
  const local = new Date(y, m - 1, d, h, min, sec, 0);
  const roundTrip = [local.getFullYear(), local.getMonth() + 1, local.getDate(), local.getHours(), local.getMinutes(), local.getSeconds()];
  return values.every((v, i) => v === roundTrip[i]) ? local.getTime() : null;
}

export function countdownParts(targetMs: number, now: number) {
  const remaining = Math.max(0, Math.ceil((targetMs - now) / 1000));
  return { days: Math.floor(remaining / 86400), hours: Math.floor(remaining / 3600) % 24,
    minutes: Math.floor(remaining / 60) % 60, seconds: remaining % 60, ended: now >= targetMs };
}

export function sortCountdowns(events: readonly CountdownEvent[], now: number) {
  return [...events].sort((a, b) => {
    const aDone = a.targetMs <= now, bDone = b.targetMs <= now;
    return aDone !== bDone ? Number(aDone) - Number(bDone) : aDone ? b.targetMs - a.targetMs : a.targetMs - b.targetMs;
  });
}

export function readCountdowns(raw: string | null): CountdownEvent[] {
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error('Invalid countdown storage');
  const ids = new Set<string>();
  const events: CountdownEvent[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry.id !== 'string' || typeof entry.title !== 'string' ||
        entry.title.trim().length === 0 || entry.title.length > 64 || !COUNTDOWN_KINDS.includes(entry.kind) ||
        typeof entry.targetMs !== 'number' || !Number.isFinite(new Date(entry.targetMs).getTime()) || ids.has(entry.id)) {
      throw new Error('Invalid countdown entry');
    }
    ids.add(entry.id);
    events.push({ id: entry.id, title: entry.title, kind: entry.kind, targetMs: entry.targetMs });
  }
  return events;
}

/** Like readCountdowns, but one damaged entry does not hide the others. Null when none can be read. */
export function salvageCountdowns(raw: string | null): Salvaged<CountdownEvent> | null {
  if (!raw) return { items: [], damaged: false };
  const intact = () => { try { readCountdowns(raw); return true; } catch { return false; } };
  return salvageList(raw, intact, ({ id, title, kind, targetMs }) => {
    if (typeof id !== 'string' || typeof title !== 'string' || !title.trim() ||
        typeof targetMs !== 'number' || !Number.isFinite(new Date(targetMs).getTime())) return null;
    return { id, title: title.slice(0, 64), kind: COUNTDOWN_KINDS.find((item) => item === kind) ?? 'other', targetMs };
  });
}

export function calendarMonth(year: number, month: number) {
  const weekday = (new Date(year, month - 1, 1, 12).getDay() + 6) % 7;
  const length = new Date(year, month, 0, 12).getDate();
  return Array.from({ length: 42 }, (_, i) => i >= weekday && i < weekday + length ? i - weekday + 1 : null);
}

export function to24Hour(value: string, period: 'AM' | 'PM'): string | null {
  if (!/^(?:0?[1-9]|1[0-2])$/.test(value)) return null;
  return String(Number(value) % 12 + (period === 'PM' ? 12 : 0)).padStart(2, '0');
}

export function countdownMinuteParts(targetMs: number, now: number) {
  const remaining = Math.max(0, Math.ceil((targetMs - now) / 60000));
  return { days: Math.floor(remaining / 1440), hours: Math.floor(remaining / 60) % 24,
    minutes: remaining % 60, ended: now >= targetMs };
}

/** New / changed wall times use minute precision. Renaming old events preserves their exact instant. */
export function minuteTargetMs(clock: ClockFields, previous?: number) {
  const target = localTargetMs({ ...clock, second: '00' });
  if (target !== null && previous !== undefined) {
    const before = clockFieldsFor(previous);
    const after = clockFieldsFor(target);
    if ((['year', 'month', 'day', 'hour', 'minute'] as const).every((part) => before[part] === after[part])) return previous;
  }
  return target;
}

type CountdownScheduleError = 'hour' | 'minute' | 'date' | 'past';

/** Keep invalid drafts intact; report the first field that needs correction. */
export function validateCountdownSchedule(
  clock: ClockFields,
  period: 'AM' | 'PM' | null,
  now: number,
  previous?: number
): { ok: true; targetMs: number } | { ok: false; field: CountdownScheduleError } {
  const hour = period === null ? clock.hour : to24Hour(clock.hour, period);
  if (hour === null || !/^\d{1,2}$/.test(hour) || Number(hour) > 23) {
    return { ok: false, field: 'hour' };
  }
  if (!/^\d{1,2}$/.test(clock.minute) || Number(clock.minute) > 59) {
    return { ok: false, field: 'minute' };
  }
  const targetMs = minuteTargetMs({ ...clock, hour }, previous);
  if (targetMs === null) return { ok: false, field: 'date' };
  if (targetMs <= now && targetMs !== previous) return { ok: false, field: 'past' };
  return { ok: true, targetMs };
}
