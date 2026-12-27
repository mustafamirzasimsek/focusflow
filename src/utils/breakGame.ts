import type { PomodoroPhase } from '../types/todo.ts';

export interface TimerMoment {
  phase: PomodoroPhase;
  isRunning: boolean;
}

/** 2048 molanın oyunudur: yalnız odak işlerken kapalıdır. Yoksa oyunda geçen süre odak diye yazılır. */
export function gameAvailable({ phase, isRunning }: TimerMoment): boolean {
  return phase !== 'odak' || !isRunning;
}

/** Süren mola. Duraklatılmış mola sayılmaz: akmayan bir süre oyunun başlığında durmaz. */
export function breakRunning({ phase, isRunning }: TimerMoment): boolean {
  return phase !== 'odak' && isRunning;
}

export type GameEnd = 'breakOver' | 'focusStarted';

/**
 * Açık duran oyunu kapatan an. Oyun bütün ekranı örter, arkadaki düğmelere basılamaz; süren mola o sırada
 * odağa geçtiyse süresi dolmuştur.
 */
export function gameEnd(before: TimerMoment, now: TimerMoment): GameEnd | null {
  if (!gameAvailable(now)) return 'focusStarted';
  return breakRunning(before) && now.phase === 'odak' ? 'breakOver' : null;
}
