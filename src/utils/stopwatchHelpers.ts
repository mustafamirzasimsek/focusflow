export interface StopwatchLap {
  id: number;
  totalMs: number;
  splitMs: number;
}

const MIN_FOCUS_SAVE_MS = 10_000;
const MS_PER_MINUTE = 60_000;

/**
 * Milisaniye cinsinden kronometre süresini sabit genişlikli "MM:SS.cc"
 * (1 saat ve üzerinde "H:MM:SS.cc") biçimine dönüştürür.
 */
export function formatStopwatchMs(ms: number): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, Math.floor(ms)) : 0;
  const centiseconds = Math.floor((safeMs % 1000) / 10);
  const totalSeconds = Math.floor(safeMs / 1000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);

  const cc = centiseconds.toString().padStart(2, '0');
  const ss = seconds.toString().padStart(2, '0');

  if (totalMinutes >= 60) {
    const hours = Math.floor(totalMinutes / 60);
    const mm = (totalMinutes % 60).toString().padStart(2, '0');
    return `${hours}:${mm}:${ss}.${cc}`;
  }

  const mm = totalMinutes.toString().padStart(2, '0');
  return `${mm}:${ss}.${cc}`;
}

/**
 * Geçen kronometre süresini odak istatistiğine kaydedilecek dakika değerine çevirir.
 * 10 saniyeden kısa oturumlar kaydedilmez (0); 10–59 sn arası 1 dk olarak kaydedilir.
 */
export function elapsedMsToFocusMinutes(ms: number): number {
  if (!Number.isFinite(ms) || ms < MIN_FOCUS_SAVE_MS) {
    return 0;
  }
  if (ms < MS_PER_MINUTE) {
    return 1;
  }
  return Math.max(1, Math.round(ms / MS_PER_MINUTE));
}

/**
 * En az 2 tur varsa en hızlı (minimum splitMs) ve en yavaş (maksimum splitMs)
 * tur kimliklerini döndürür. Tüm turlar eşitse null döner.
 */
export function findExtremeLapIds(laps: StopwatchLap[]): {
  fastestId: number | null;
  slowestId: number | null;
} {
  if (laps.length < 2) {
    return { fastestId: null, slowestId: null };
  }

  let fastest = laps[0];
  let slowest = laps[0];

  for (let i = 1; i < laps.length; i += 1) {
    const lap = laps[i];
    if (lap.splitMs < fastest.splitMs) {
      fastest = lap;
    }
    if (lap.splitMs > slowest.splitMs) {
      slowest = lap;
    }
  }

  if (fastest.splitMs === slowest.splitMs) {
    return { fastestId: null, slowestId: null };
  }

  return {
    fastestId: fastest.id,
    slowestId: slowest.id,
  };
}

/** Everything the stopwatch needs to carry on after the app was closed. Laps are newest first. */
export interface StopwatchState {
  startedAt: number | null;
  accumulatedMs: number;
  laps: StopwatchLap[];
}

export const EMPTY_STOPWATCH: StopwatchState = { startedAt: null, accumulatedMs: 0, laps: [] };

export function stopwatchElapsedMs({ startedAt, accumulatedMs }: StopwatchState, now: number): number {
  return accumulatedMs + (startedAt === null ? 0 : Math.max(0, now - startedAt));
}

export function startStopwatch(state: StopwatchState, now: number): StopwatchState {
  return state.startedAt === null ? { ...state, startedAt: now } : state;
}

export function pauseStopwatch(state: StopwatchState, now: number): StopwatchState {
  return state.startedAt === null ? state : { ...state, startedAt: null, accumulatedMs: stopwatchElapsedMs(state, now) };
}

export function markLap(state: StopwatchState, now: number): StopwatchState {
  if (state.startedAt === null) return state;
  const totalMs = stopwatchElapsedMs(state, now);
  const splitMs = Math.max(0, totalMs - (state.laps[0]?.totalMs ?? 0));
  return { ...state, laps: [{ id: state.laps.length + 1, totalMs, splitMs }, ...state.laps] };
}

/** A start later than now means the clock was set back, so the run goes on from this moment. */
export function readStopwatch(raw: string | null, now: number): StopwatchState {
  let value: Partial<StopwatchState> | null = null;
  try { value = raw ? JSON.parse(raw) as Partial<StopwatchState> | null : null; } catch { /* starts at zero */ }
  const isMs = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  if (!value || !isMs(value.accumulatedMs) || (value.startedAt !== null && !isMs(value.startedAt))) return EMPTY_STOPWATCH;
  const laps = Array.isArray(value.laps) && value.laps.every((lap) => lap && isMs(lap.id) && isMs(lap.totalMs) && isMs(lap.splitMs))
    ? value.laps : [];
  return { startedAt: value.startedAt === null ? null : Math.min(value.startedAt, now), accumulatedMs: value.accumulatedMs, laps };
}
