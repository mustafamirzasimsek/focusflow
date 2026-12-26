import type { ViewStyle } from 'react-native';
import { lightLayer } from '@/theme/material';

/**
 * 2048'in şekerleri: berrak damla suya, su çimene, çimen güneşe döner. Birleşen taş bir sonraki tadı alır.
 * Hepsi lacivert yazıyı en az 4,5:1 taşır.
 */
export const JELLY: Record<number, string> = {
  2: '#F4FCFF', 4: '#C2EEFD', 8: '#8CE2F6', 16: '#5CCBF3', 32: '#48AEEC', 64: '#C5EE84',
  128: '#8FDB49', 256: '#FFE98A', 512: '#FFCB4A', 1024: '#FFAC6B', 2048: '#FF9FBE',
};
export const JELLY_INK = '#06284A';

/** Bir taşın yüzü; `value` 0 ise tahtadaki boş yuva. */
export function jellyTile(value: number, cell: number, dark: boolean): ViewStyle {
  const borderRadius = cell * 0.3;
  if (!value) {
    return {
      borderRadius, borderWidth: 0, backgroundColor: dark ? 'rgba(4, 18, 48, 0.42)' : 'rgba(10, 96, 160, 0.13)',
      boxShadow: dark ? 'inset 0px 2px 5px rgba(0, 6, 24, 0.55), 0px 1px 0px rgba(170, 224, 255, 0.16)'
        : 'inset 0px 2px 5px rgba(6, 70, 126, 0.3), 0px 1px 0px rgba(255, 255, 255, 0.85)',
    };
  }
  return {
    borderRadius, borderWidth: 0, backgroundColor: JELLY[value] ?? JELLY[2048],
    ...lightLayer('radial-gradient(ellipse 72% 34% at 50% 12%, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0.62) 58%, rgba(255, 255, 255, 0) 100%), '
      + 'radial-gradient(ellipse 90% 56% at 50% 108%, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0) 100%)'),
    boxShadow: 'inset 0px 0px 0px 1px rgba(4, 62, 116, 0.34), inset 0px 1.5px 0px rgba(255, 255, 255, 0.9), 0px 3px 7px -1px rgba(2, 44, 92, 0.4)',
  };
}
