import type { PomodoroPhase } from '../../types/todo.ts';
import { DIAL_SEGMENTS } from '../../utils/dialSteps.ts';

/** Suyun rengi: odakta deniz, kısa molada çimen, uzun molada akşam, bitince güneş. */
export type WaterTone = 'focus' | 'short' | 'long' | 'done';

export function toneOf(phase: PomodoroPhase | 'bitti' | string | undefined): WaterTone {
  if (phase === 'kisa_mola') return 'short';
  if (phase === 'uzun_mola') return 'long';
  return phase === 'bitti' ? 'done' : 'focus';
}

const FULL = 0.93;
const EMPTY = 0.07;

/**
 * Küredeki su. Süre kurulurken dakikayla yükselir, Başlat'ta küre dolar, süre geçtikçe su iner. Kronometrede
 * (`fills`) tersine her dakika dolar.
 */
export function waterLevel({ stage, wound, pastHour, progress, fills }: {
  stage: 'set' | 'running' | 'held'; wound: number; pastHour: boolean; progress: number; fills: boolean;
}): number {
  const share = Math.max(0, Math.min(1, progress));
  if (fills) return stage === 'set' ? 0.16 : 0.16 + (FULL - 0.16) * share;
  if (stage === 'set') return pastHour ? FULL : 0.16 + 0.66 * Math.max(0, Math.min(1, wound / DIAL_SEGMENTS));
  return FULL - (FULL - EMPTY) * share;
}
