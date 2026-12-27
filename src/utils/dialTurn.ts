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

/**
 * Kolun duracağı açı: parmağı birebir izler ama her dakikanın ortasına hafifçe çekilir. Diş böyle hissedilir,
 * hızlı çevirirken de kol parmaktan geri kalmaz.
 */
export function seatedAngle(turned: number, minute: number): number {
  'worklet';
  const reach = minute % DETENT === 0 ? DETENT_PULL : 0.5;
  const off = Math.max(-1, Math.min(1, (turned / DEGREES_PER_MINUTE - minute) / reach));
  return (minute + 0.5 * Math.sign(off) * off * off) * DEGREES_PER_MINUTE;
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

/** Uygulamanın yer değiştirme eğrisi, `cubic-bezier(.3, .1, .2, 1)`: zamanın bu anında yolun ne kadarı bitti. */
export function moveEase(time: number): number {
  'worklet';
  if (time <= 0) return 0;
  if (time >= 1) return 1;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 22; i++) {
    const s = (low + high) / 2;
    const at = 3 * (1 - s) * (1 - s) * s * 0.3 + 3 * (1 - s) * s * s * 0.2 + s * s * s;
    if (at < time) low = s; else high = s;
  }
  const s = (low + high) / 2;
  return 3 * (1 - s) * (1 - s) * s * 0.1 + 3 * (1 - s) * s * s + s * s * s;
}

/** Aynı eğrinin tersi: yolun bu kadarı ne zaman bitti. Kadranı dolaşan ışık kola bu anda varır. */
export function moveTime(place: number): number {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 22; i++) {
    const middle = (low + high) / 2;
    if (moveEase(middle) < place) low = middle; else high = middle;
  }
  return (low + high) / 2;
}

/** Sıfırlayınca kolun, rakamların ve dilimlerin birlikte geri kurulma süresi. */
export const REWIND_MS = 420;

/** Kol geçen sürenin ucunda belirir ve kurulu süreye en fazla bir tur çevrilerek gider. */
export function rewindFrom(elapsedDegrees: number, targetDegrees: number): number {
  return elapsedDegrees + 360 * Math.max(0, Math.floor((targetDegrees - elapsedDegrees) / 360));
}

export const COAST = { minSpeed: 240, tau: 0.18, maxMinutes: 30, maxMs: 900, rest: 0.4 } as const;

export interface Coast { target: number; tau: number; duration: number }

/**
 * Bırakılan kolun süzülüşü. `speed` derece/saniyedir. Yavaş bırakışta süzülme olmaz, dakika parmağın
 * bıraktığı yerde kalır. Hedef tam dakikadır, beşin katına yakınsa ona oturur; başlangıç hızı parmağın hızıdır.
 */
export function coastFrom(turned: number, speed: number, min: number, max: number): Coast | null {
  'worklet';
  if (Math.abs(speed) < COAST.minSpeed) return null;
  const from = turned / DEGREES_PER_MINUTE;
  const reach = Math.max(-COAST.maxMinutes, Math.min(COAST.maxMinutes, (speed * COAST.tau) / DEGREES_PER_MINUTE));
  let target = Math.round(from + reach);
  const five = Math.round(target / DETENT) * DETENT;
  if (Math.abs(five - target) <= 2 && (five - from) * reach > 0) target = five;
  target = Math.max(min, Math.min(max, target));
  const path = target * DEGREES_PER_MINUTE - turned;
  if (Math.abs(path) < DEGREES_PER_MINUTE * 0.75 || path * speed <= 0) return null;
  const tau = path / speed;
  const duration = Math.min(COAST.maxMs, 1000 * tau * Math.log(Math.abs(path) / COAST.rest));
  return duration < 90 ? null : { target, tau, duration };
}

/** Süzülmenin eğrisi: hızı parmağın hızıyla başlar, üstel olarak söner, sonunda tam hedeftedir. */
export function coastEase(time: number, coast: Coast): number {
  'worklet';
  const end = 1 - Math.exp(-coast.duration / 1000 / coast.tau);
  return (1 - Math.exp((-time * coast.duration) / 1000 / coast.tau)) / end;
}
