export function clampPage(value: number, last: number) {
  'worklet';
  return Math.max(0, Math.min(last, value));
}

/** A drag commits at most one tab, even on a very narrow screen or a fast fling. */
export function finishPageDrag(start: number, visual: number, velocityX: number, last: number) {
  'worklet';
  const origin = clampPage(Math.round(start), last);
  const preferred = velocityX < -420 ? origin + 1 : velocityX > 420 ? origin - 1 : Math.round(visual);
  return clampPage(Math.max(origin - 1, Math.min(origin + 1, preferred)), last);
}

const LONG_TAB_CURVE = [0.31, 0.10, 0.28, 1] as const;

/** Only taps beyond a neighbor have the longer glide; retarget from the live position. */
export function getLongTabTiming(from: number, to: number) {
  const distance = Math.abs(to - from);
  if (distance <= 1.36) return null;
  const duration = Math.max(309, Math.min(390, Math.round(228 + distance * 53)));
  return { duration, curve: LONG_TAB_CURVE };
}

/** Uzak sekmeye atlayış. `key` her yeni harekette değişir: yarıda kesilen hareket yenisini kapatmaz. */
export interface TabLeap { from: number; to: number; key: number }

/**
 * Uzak sekmeye dokununca aradaki ekranlar önden geçmez: yalnız çıkan ve gelen ekran, tek ekran boyu kayar.
 * `shift` ekranın kendi yerine göre kaç ekran boyu kaydırılacağıdır; `offset` 0 tam karşıda, 1 dışarıda.
 */
export function leapPane(index: number, progress: number, { from, to }: { from: number; to: number }) {
  'worklet';
  const span = to - from;
  const gone = Math.max(0, Math.min(1, (progress - from) / span));
  const skipped = span - Math.sign(span);
  if (index === from) return { seen: true, offset: gone, shift: skipped * gone };
  if (index === to) return { seen: true, offset: 1 - gone, shift: -skipped * (1 - gone) };
  return { seen: false, offset: 1, shift: 0 };
}
