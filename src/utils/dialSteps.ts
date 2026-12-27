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

/** Kurulan süre kadranda kaç dilim tutar. Tam saatlerde kadran doludur. */
export function windedSegments(minutes: number): number {
  if (minutes <= 0) return 0;
  const inTurn = minutes % 60 || 60;
  return Math.max(1, Math.round((inTurn / 60) * DIAL_SEGMENTS));
}

/**
 * Kadranın içindeki bütün yazıların büyüyebileceği sınır. Kadranın boyu sabittir: sistem yazısı ne kadar
 * büyük olursa olsun rakamlar dilimlere değmez.
 */
export const DIAL_TEXT_MAX_SCALE = 1.05;

const DIAL_MAX = 224;
const DIAL_MIN = 156;

/**
 * Kadran, odak ekranının geri kalanına yer bırakacak kadar büyür. Kısa ekranda küçülür; Başlat ve
 * altındaki satır kadranın arkasında kalmaz. Yüzen alt çubuk ekrandan biraz daha yer alır.
 * `room`, çevresinde gövde olmayan kadranın kazandığı boydur; kısa ekranda ilk ondan vazgeçilir.
 */
export function fitDial(windowHeight: number, floatingDock: boolean, room = 0): number {
  const missing = Math.max(0, (floatingDock ? 856 : 836) - windowHeight);
  return Math.max(DIAL_MIN, DIAL_MAX + room - missing);
}
