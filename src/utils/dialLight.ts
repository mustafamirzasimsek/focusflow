import { DIAL_SEGMENTS } from './dialSteps.ts';

/** Duraklayınca yanan dilimin kalan ışığı. */
export const HELD_LIGHT = 0.42;
/** İkinci turda ilk saatin kalan ışığı. */
const HOUR_LIGHT = 0.4;
const WAVE_MS = 120;
const WAVE_STAGGER_MS = 14;
const WAVE_SPREAD_MS = 240;
/** Kuyruklu ışık bir dilimi geçince dilim bu kadar dilimlik yolda söner. */
const TRAIL_SLICES = 3;

const unit = (value: number) => {
  'worklet';
  return value < 0 ? 0 : value > 1 ? 1 : value;
};

/** Duraklama dalgasının toplam süresi: dilim sayısı artsa da 360 ms'yi geçmez. */
export function heldWaveMs(lit: number): number {
  'worklet';
  const count = Math.max(1, lit);
  return WAVE_MS + Math.min(WAVE_STAGGER_MS, WAVE_SPREAD_MS / count) * (count - 1);
}

/** `wave` 0-1. Dalga ışığın başından 12'ye iner; geri giderken 12'den başa döner. */
export function heldShare(index: number, lit: number, wave: number): number {
  'worklet';
  const count = Math.max(1, Math.ceil(lit));
  const stagger = Math.min(WAVE_STAGGER_MS, WAVE_SPREAD_MS / count);
  const local = unit((wave * heldWaveMs(count) - (count - 1 - index) * stagger) / WAVE_MS);
  return local * (2 - local);
}

export interface DialLight {
  /** Dolu yanan dilim sayısı. Kesirli değer son dilimi kısmen yakar. */
  lit: number;
  /** Kurulmuş süre, dilim olarak. */
  wound: number;
  /** Dolmuş ilk saat: kadran ikinci turdayken bütün dilimler geride hafifçe yanık kalır. */
  hour?: number;
  /** Kurulmuş dilimin ışığı. */
  level: number;
  /** Duraklama dalgası. */
  wave: number;
  /** Kadranı dolaşan ışığın başı, dilim olarak; dolaşmıyorsa -1. */
  comet: number;
  /** Sıfırlarken dolu dilimlerin kurulu ışığa inmesi. */
  melt: number;
}

/**
 * Bir dilimin ışığı, 0-1. Kadrandaki bütün geçişler bu tek kurala uyar; hiçbir karede ışık iki yöne birden
 * gitmez.
 */
export function sliceLight(index: number, light: DialLight): number {
  'worklet';
  const passed = light.comet < 0 ? 1 : 1 - unit((light.comet - index) / TRAIL_SLICES);
  const set = Math.max(unit(light.wound - index), (light.hour ?? 0) * HOUR_LIGHT) * light.level * passed;
  const held = 1 - (1 - HELD_LIGHT) * heldShare(index, light.lit, light.wave);
  const solid = unit(light.lit - index) * held * (1 - light.melt);
  return Math.max(set, solid);
}

/** Aşama değişince yeni renk 12'den başlayarak kolla birlikte ilerler: bu dilim artık yeni renkte mi. */
export function repainted(index: number, paint: number): number {
  'worklet';
  return unit(paint * DIAL_SEGMENTS - index);
}
