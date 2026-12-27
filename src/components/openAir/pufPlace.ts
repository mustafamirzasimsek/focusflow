import type { WaterTone } from './waterLevel.ts';

/**
 * Puf'un kürenin yanındaki yeri, kadranın boyuna oranla ve kadranın ortasından ölçülerek. Halkanın sol üst ve
 * sol alt köşesindeki boşlukta durur: güneş kolunun ve rakamların üstüne gelmez.
 */
export const PUF_X = -0.575;
export const PUF_SKY = -0.385;
export const PUF_DEEP = 0.385;
/** İki yer arasında halkanın dışından dolanır. */
export const PUF_SWERVE = 0.045;
/** Çizimin karesine göre yarı eni. */
const HALF = 0.43;
const SMALLEST = 46;
const LARGEST = 100;

/** Kadranın yanında kalan yere sığan boy; sığmıyorsa 0 ve Puf görünmez. */
export function pufSize(dial: number, windowWidth: number): number {
  const room = (windowWidth / 2 - 5 + PUF_X * dial) / HALF;
  const size = Math.floor(Math.min(dial * 0.43, room, LARGEST));
  return size < SMALLEST ? 0 : size;
}

export type PufStage = 'set' | 'running' | 'held';
/** Odakta suyun altındadır; duraklayınca başını çıkarıp bakar, molada uyur. Kronometrede dünya dalmaz, Puf da dalmaz. */
export function pufScene(stage: PufStage, tone: WaterTone, dives = true): { deep: boolean; mood: 'open' | 'focus' | 'asleep' | 'happy' | 'curious' } {
  if (tone === 'done') return { deep: false, mood: 'happy' };
  if (tone === 'focus') return stage === 'running' ? { deep: dives, mood: dives ? 'focus' : 'open' } : { deep: false, mood: stage === 'held' ? 'curious' : 'open' };
  return { deep: false, mood: stage === 'running' ? 'asleep' : 'open' };
}

/** Dalış yolunun bir noktası: `depth` 0 gökte, 1 dipte; 0'ın altı dalmadan önceki küçük sıçrayıştır. */
export function pufAt(depth: number, dial: number) {
  'worklet';
  return {
    x: (PUF_X - PUF_SWERVE * Math.sin(Math.PI * Math.max(0, Math.min(1, depth)))) * dial,
    y: (PUF_SKY + (PUF_DEEP - PUF_SKY) * depth) * dial,
  };
}

/** Burnunun gittiği yön, derece: dalarken aşağı, çıkarken yukarı bakar; iki uçta düzdür. */
export function pufNose(depth: number, down: boolean): number {
  'worklet';
  if (!down) return -58 * Math.max(0, Math.sin(Math.PI * Math.min(1, depth)));
  // Su yetişmeden burnunu aşağı çevirir: dalan odur, suyun altında kalmaz.
  return 62 * (depth < 0 ? Math.sin(Math.PI * Math.max(-0.5, depth)) : Math.sin(Math.PI * Math.min(1, depth) ** 0.55));
}

/** Yoldayken kuyruk vurur, yüzgeç açılır; iki uçta ikisi de sıfırdır. Derece olarak. */
export function pufStroke(depth: number): { tail: number; fin: number } {
  'worklet';
  const d = Math.max(0, Math.min(1, depth));
  const way = Math.sin(Math.PI * d);
  return { tail: 16 * Math.sin(Math.PI * 7 * d) * way, fin: 14 * way };
}
