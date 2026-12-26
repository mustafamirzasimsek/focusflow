import type { GestureResponderEvent } from 'react-native';

export interface PressPoint {
  /** Tuşun sol üst köşesinden piksel. */
  x: number;
  y: number;
  /** Ortada 0, sol kenarda -1, sağ kenarda 1. */
  side: number;
}

const MIDDLE: PressPoint = { x: 0, y: 0, side: 0 };

/** Bir noktanın tuşun ortasına göre yeri. Ölçüsü bilinmeyen tuşa ortadan basılmış sayılır. */
export function pointIn(x: number, y: number, width: number): PressPoint {
  if (!(width > 0) || !Number.isFinite(x) || !Number.isFinite(y)) return MIDDLE;
  return { x, y, side: Math.max(-1, Math.min(1, (x / width) * 2 - 1)) };
}

/** Basılan tarafın kaç derece yatacağı: kenar en çok `drop` piksel iner, küçük tuşta açı `most` ile sınırlıdır. */
export function leanDegrees(side: number, width: number, drop: number, most: number): number {
  if (!(width > 0)) return 0;
  return side * Math.min(most, (Math.atan(drop / (width / 2)) * 180) / Math.PI);
}

/** Parmağın ya da farenin tuşun neresine değdiği. Klavyeyle basınca yer yoktur, tuş ortadan iner. */
export function pressPoint(event: GestureResponderEvent, measured: number): PressPoint & { width: number } {
  const target: unknown = event.currentTarget;
  if (typeof HTMLElement !== 'undefined' && target instanceof HTMLElement) {
    const { pageX, pageY, changedTouches } = event.nativeEvent;
    const at = changedTouches?.[0] ?? { pageX, pageY };
    const box = target.getBoundingClientRect();
    return { ...pointIn(at.pageX - window.scrollX - box.left, at.pageY - window.scrollY - box.top, box.width), width: box.width };
  }
  return { ...pointIn(event.nativeEvent.locationX, event.nativeEvent.locationY, measured), width: measured };
}
