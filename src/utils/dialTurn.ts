import { DIAL_SEGMENTS } from './dialSteps';

/** Bir tur 60 dakikadır; daha uzun süreler ikinci ve üçüncü turda kurulur. */
export const DEGREES_PER_MINUTE = 6;
const DETENT = 5;
const DETENT_PULL = 0.62;

/** Dokunulan noktanın kadran üzerindeki açısı: tepe 0, saat yönünde 360'a kadar. */
export function dialAngle(x: number, y: number): number {
  'worklet';
  const degrees = (Math.atan2(x, -y) * 180) / Math.PI;
  return degrees < 0 ? degrees + 360 : degrees;
}

/** İki açı arasındaki en kısa dönüş. Tepeden geçerken 359 derece geri sarmaz. */
export function turnBetween(from: number, to: number): number {
  'worklet';
  const raw = (to - from) % 360;
  if (raw > 180) return raw - 360;
  return raw < -180 ? raw + 360 : raw;
}

/** Çevrilen açının dakika karşılığı. Kol beşin katlarında hafifçe tutunur. */
export function minuteAt(turned: number, min: number, max: number): number {
  'worklet';
  const minutes = turned / DEGREES_PER_MINUTE;
  const detent = Math.round(minutes / DETENT) * DETENT;
  const value = Math.abs(minutes - detent) < DETENT_PULL ? detent : Math.round(minutes);
  return Math.max(min, Math.min(max, value));
}

/** Kurulan süre kadranda kaç dilim tutar. Tam saatlerde kadran doludur. */
export function windedSegments(minutes: number): number {
  if (minutes <= 0) return 0;
  const inTurn = minutes % 60 || 60;
  return Math.max(1, Math.round((inTurn / 60) * DIAL_SEGMENTS));
}
