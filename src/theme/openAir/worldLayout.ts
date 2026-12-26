import { MEADOW_RATIO, PARALLAX } from './worldScale.ts';

export interface MeadowPlace { width: number; height: number; left: number; bottom: number; shown: number }

/** Çayır ekranın altına oturur; geniş ve alçak ekranda çimenin alt yarısı kırpılır, göl ve tepeler hep görünür. */
export function meadowPlace(width: number, height: number): MeadowPlace {
  const wide = Math.max(560, width + PARALLAX * 3 + 80);
  const tall = wide * MEADOW_RATIO;
  const shown = Math.min(tall, Math.max(150, height * 0.4));
  return { width: wide, height: tall, left: (width - wide) / 2, bottom: shown - tall, shown };
}
