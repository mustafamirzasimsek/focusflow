export const DIAL_SEGMENTS = 24;

export function litSegments(progressRatio: number): number {
  const ratio = Number.isFinite(progressRatio) ? Math.max(0, Math.min(1, progressRatio)) : 0;
  return Math.round(ratio * DIAL_SEGMENTS);
}

/**
 * Sayaç işlerken dilimler birer birer ve anında yanar. Sıfırlama, faz veya süre değişimi gibi
 * büyük farklarda kadran aradaki dilimlerden geçer; süre kaç dilim olursa olsun sınırlı kalır.
 */
export function nextDialStep(shown: number, target: number): number {
  const gap = target - shown;
  if (Math.abs(gap) <= 1) return target;
  return shown + Math.sign(gap) * Math.max(1, Math.ceil(Math.abs(gap) / 14));
}
