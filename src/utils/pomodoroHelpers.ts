import type { PomodoroDailyStats, PomodoroPhase, PomodoroPreset } from '../types/todo';

export const POMODORO_CYCLE_LENGTH = 4;
export const MIN_CUSTOM_MINUTES = 1;
export const MAX_CUSTOM_MINUTES = 180;

/**
 * Kullanıcının girdiği özel süreyi (1–180 dk tam sayı) doğrular ve üst sınıra sabitler.
 * Boş, sayısal olmayan veya 1'den küçük girdiler için null döndürür.
 */
export function clampCustomMinutes(raw: number | string): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    const rounded = Math.round(raw);
    if (rounded < MIN_CUSTOM_MINUTES) return null;
    return Math.min(MAX_CUSTOM_MINUTES, rounded);
  }

  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed < MIN_CUSTOM_MINUTES) return null;
  return Math.min(MAX_CUSTOM_MINUTES, parsed);
}

/**
 * Saniyeyi sabit genişlikli "MM:SS" dijital saat biçimine çevirir.
 */
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Bitiş zaman damgasına göre kalan saniyeyi kayma olmadan hesaplar.
 */
export function computeRemainingSeconds(endTimestamp: number, now: number = Date.now()): number {
  if (endTimestamp <= now) return 0;
  return Math.ceil((endTimestamp - now) / 1000);
}

const RETRY_MS = 250;

/**
 * Ekrandaki saniyenin değişeceği ana kalan süre. Sayaç saniyede bir kez, tam değişirken uyanır; son uyanış
 * bitiş anıdır. Bir saniyeyi hiç geçmez, geri alınan saat de böyle fark edilir.
 */
export function msUntilNextSecond(endTimestamp: number, now: number): number {
  const left = endTimestamp - now;
  // Süre dolmuş ama tur kapanmamışsa az sonra yeniden bakılır.
  if (!Number.isFinite(left) || left <= 0) return RETRY_MS;
  return Math.min(1000, left % 1000 || 1000);
}

/** Odakta geride kalan tam dakika. Saat geri alınmışsa kalan süre toplamı aşabilir; sonuç sıfırın altına inmez. */
export function elapsedFocusMinutes(totalSeconds: number, remainingSeconds: number): number {
  const elapsed = Math.floor((totalSeconds - Math.max(0, remainingSeconds)) / 60);
  return Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
}

/**
 * Saat geri alınırsa bitiş anı da o kadar geri gelir; yoksa kalan süre uzar.
 * İleri sıçrama uyuyan telefon da olabilir, o yüzden dokunulmaz. Bir saniyeden küçük düzeltmeler sayılmaz.
 */
export function followClock(deadline: number, seenAt: number, now: number): number {
  return now < seenAt - 1000 ? deadline - (seenAt - now) : deadline;
}

/** Duraklatınca ekrandaki saniye yukarı yuvarlanır; gerçek kalan süre `spare` içinde saklanır. */
export function pauseDeadline(deadline: number, now: number): { seconds: number; spare: number } {
  return { seconds: computeRemainingSeconds(deadline, now), spare: deadline - now };
}

/** Devam ederken yuvarlanan kısmı geri vermez. Süre bu arada değiştiyse yeni süre tam başlar. */
export function resumeDeadline(seconds: number, spare: number | null, now: number): number {
  return now + (spare !== null && Math.ceil(spare / 1000) === seconds ? spare : seconds * 1000);
}

/**
 * Seçili faz, önayar ve varsa özel dakikaya göre toplam saniye süresini döndürür.
 */
export function getPhaseDurationSeconds(
  phase: PomodoroPhase,
  preset: PomodoroPreset,
  customMinutes?: number | null
): number {
  if (customMinutes != null) {
    const clamped = clampCustomMinutes(customMinutes);
    if (clamped !== null) return clamped * 60;
  }
  if (phase === 'odak') return preset.focusMinutes * 60;
  if (phase === 'kisa_mola') return preset.shortBreakMinutes * 60;
  return preset.longBreakMinutes * 60;
}

/**
 * Odak süresi seçmek hazır ayarın tamamını seçer. Mola süresi seçmek yalnız o molayı değiştirir:
 * 50 dakikalık odakla 5 dakika mola isteyen biri odağını kaybetmesin.
 */
export function presetForMinutes(
  phase: PomodoroPhase,
  minutes: number,
  current: PomodoroPreset,
  presets: readonly PomodoroPreset[]
): PomodoroPreset | null {
  if (phase !== 'odak') return null;
  return [current, ...presets].find((item) => item.focusMinutes === minutes) ?? null;
}

/** Bir evrenin süresini kurar; hazır ayarın kendi süresi özel süre sayılmaz. */
export function withPhaseMinutes(
  durations: Partial<Record<PomodoroPhase, number>>,
  phase: PomodoroPhase,
  minutes: number,
  preset: PomodoroPreset
): Partial<Record<PomodoroPhase, number>> {
  const next = { ...durations, [phase]: minutes };
  if (getPhaseDurationSeconds(phase, preset) === minutes * 60) delete next[phase];
  return next;
}

/**
 * 15 bloklu PS1 ilerleme çubuğunda kaç bloğun dolduğunu hesaplar.
 */
export function computePhaseProgressBlocks(
  remainingSeconds: number,
  totalSeconds: number,
  blockCount: number = 15
): number {
  if (totalSeconds <= 0) return 0;
  const elapsed = Math.max(0, totalSeconds - remainingSeconds);
  const ratio = Math.min(1, elapsed / totalSeconds);
  return Math.round(ratio * blockCount);
}

/**
 * 4 odak oturumu sonrası otomatik Uzun Mola'ya geçecek şekilde bir sonraki fazı belirler.
 */
export function getNextPomodoroPhase(
  currentPhase: PomodoroPhase,
  completedInCycle: number
): { nextPhase: PomodoroPhase; nextCycleCount: number } {
  if (currentPhase === 'odak') {
    const nextCount = completedInCycle + 1;
    if (nextCount >= POMODORO_CYCLE_LENGTH) {
      return { nextPhase: 'uzun_mola', nextCycleCount: POMODORO_CYCLE_LENGTH };
    }
    return { nextPhase: 'kisa_mola', nextCycleCount: nextCount };
  }

  if (currentPhase === 'uzun_mola') {
    return { nextPhase: 'odak', nextCycleCount: 0 };
  }

  return { nextPhase: 'odak', nextCycleCount: completedInCycle };
}

/** Atlanan aşamadan sonrası. Yarıda bırakılan odak kısa molaya geçer ama kule doldurmaz. */
export function skipPomodoroPhase(
  currentPhase: PomodoroPhase,
  completedInCycle: number
): { nextPhase: PomodoroPhase; nextCycleCount: number } {
  return currentPhase === 'odak'
    ? { nextPhase: 'kisa_mola', nextCycleCount: completedInCycle }
    : getNextPomodoroPhase(currentPhase, completedInCycle);
}

/**
 * Yerel takvim günü anahtarını (YYYY-MM-DD) üretir.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Uygulama gece yarısını açık geçirirse günlük sayaçları yeni güne taşır.
 * Gün değişmediyse aynı nesneyi döndürür, böylece gereksiz render olmaz.
 */
export function rollDailyStatsToToday(
  stats: PomodoroDailyStats,
  todayKey: string
): PomodoroDailyStats {
  if (stats.dateKey === todayKey) return stats;
  return { dateKey: todayKey, completedSessions: 0, totalFocusMinutes: 0 };
}

/** Bir sonraki yerel gece yarısına kalan milisaniye (en az 1 sn). */
export function msUntilNextLocalMidnight(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return Math.max(1000, next.getTime() - now.getTime());
}

export interface PomodoroTimerSnapshot {
  phase: PomodoroPhase;
  presetId: string;
  customDurations: Partial<Record<PomodoroPhase, number>>;
  cycleCount: number;
  focusedTodoId: string | null;
  endTimestamp: number | null;
  pausedSeconds: number | null;
}

export function restorePomodoroTimer(
  raw: string | null,
  presets: readonly PomodoroPreset[],
  now: number = Date.now()
) {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PomodoroTimerSnapshot> | null;
    if (!value) return null;
    const { phase, presetId, cycleCount, focusedTodoId, endTimestamp, pausedSeconds } = value;
    if (phase !== 'odak' && phase !== 'kisa_mola' && phase !== 'uzun_mola') return null;
    const preset = presets.find((item) => item.id === presetId);
    if (!preset || typeof cycleCount !== 'number' || !Number.isInteger(cycleCount) ||
      cycleCount < 0 || cycleCount > POMODORO_CYCLE_LENGTH) return null;
    if (focusedTodoId !== null && typeof focusedTodoId !== 'string') return null;
    if (endTimestamp !== null && (typeof endTimestamp !== 'number' ||
      !Number.isFinite(endTimestamp) || endTimestamp <= 0)) return null;
    const customDurations: PomodoroTimerSnapshot['customDurations'] = {};
    for (const key of ['odak', 'kisa_mola', 'uzun_mola'] as const) {
      const minutes = value.customDurations?.[key];
      if (typeof minutes === 'number' && clampCustomMinutes(minutes) === minutes) {
        customDurations[key] = minutes;
      }
    }
    const total = getPhaseDurationSeconds(phase, preset, customDurations[phase]);
    if (endTimestamp === null && (typeof pausedSeconds !== 'number' ||
      !Number.isInteger(pausedSeconds) || pausedSeconds < 0 || pausedSeconds > total)) return null;
    // Kalan süre toplamdan uzunsa saat geri alınmıştır; tur en fazla kurulduğu kadar sürer.
    const deadline = endTimestamp === null ? null : Math.min(endTimestamp, now + total * 1000);
    const remainingSeconds = deadline === null
      ? (pausedSeconds ?? total)
      : computeRemainingSeconds(deadline, now);
    return { phase, preset, customDurations, cycleCount, focusedTodoId, endTimestamp: deadline, remainingSeconds };
  } catch {
    return null;
  }
}

/** Produce the durable, idle phase that replaces a completed deadline, or a skipped phase. */
export function advancePomodoroCheckpoint(
  snapshot: PomodoroTimerSnapshot,
  preset: PomodoroPreset,
  { nextPhase, nextCycleCount } = getNextPomodoroPhase(snapshot.phase, snapshot.cycleCount)
): PomodoroTimerSnapshot {
  return {
    ...snapshot,
    phase: nextPhase,
    cycleCount: nextCycleCount,
    endTimestamp: null,
    pausedSeconds: getPhaseDurationSeconds(nextPhase, preset, snapshot.customDurations[nextPhase]),
  };
}
