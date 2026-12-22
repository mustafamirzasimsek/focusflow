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

/** Açılışta kadranın kendini kurma süresi. */
export const WIND_UP_MS = 640;

/** Kurulurken kol yavaş kalkar, ortada hızlanır, yerine yavaş oturur. */
export function windUpEase(time: number): number {
  'worklet';
  return time < 0.5 ? 2 * time * time : 1 - 2 * (1 - time) * (1 - time);
}

/** Kol yolun bu kadarını ne zaman geçer (0-1). Dilimler kolla aynı anda yanar. */
export function windUpTime(place: number): number {
  const at = Math.max(0, Math.min(1, place));
  return at < 0.5 ? Math.sqrt(at / 2) : 1 - Math.sqrt((1 - at) / 2);
}
