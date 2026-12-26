import { MEADOW_RATIO, PARALLAX } from './worldScale.ts';

export interface MeadowPlace { width: number; height: number; left: number; bottom: number; shown: number }

/**
 * Çayır ekranın altına oturur; geniş ve alçak ekranda çimenin altı kırpılır ama çayır üçte ikiye yükselir: göl ve tepeler
 * kartların arkasında kaybolmaz.
 */
export function meadowPlace(width: number, height: number): MeadowPlace {
  const wide = Math.max(560, width + PARALLAX * 3 + 80);
  const tall = wide * MEADOW_RATIO;
  const shown = Math.min(tall, Math.max(150, height * (width > height ? 0.64 : 0.4)));
  return { width: wide, height: tall, left: (width - wide) / 2, bottom: shown - tall, shown };
}
