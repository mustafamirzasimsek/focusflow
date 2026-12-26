import type { ViewStyle } from 'react-native';
import { lightLayer } from '@/theme/material';
import { PALETTES } from '@/theme/tokens';
import { useOpenAir } from './useOpenAir';

interface Gel {
  /** Küçük nokta: boncuk. */
  dot: ViewStyle | null;
  /** Yatay dolgu: üstünden ışık geçen dolu bir boru. */
  fill: ViewStyle | null;
  /** Dikey dolgu ve kenar çubuğu. */
  tube: ViewStyle | null;
  /** Yazı için koyu seçilen rengin boncuk ve dolgu hali. */
  tint: (color: string) => string;
  /** Seçili çip ve ana tuş: seçilen rengin parlak yüzü ve üstündeki yazı. */
  candy: (color: string) => Candy | null;
}

interface Candy { face: string; ink: string }

/** Gündüz paletinin yazı renkleri koyudur; şeker gibi parlayan parçalar aynı ailenin canlı tonunu alır. */
const DAY = PALETTES['open-air'];
const VIVID: Record<string, string> = {
  [DAY.brand.primary]: '#1E94E4', [DAY.brand.primaryMuted]: '#6CBDF0', [DAY.success]: '#58B82A', [DAY.danger]: '#F2435A',
  [DAY.warning]: '#FF9F1A', [DAY.violet]: '#9668F0', [DAY.inkSubtle]: '#78AFD6', [DAY.inkMuted]: '#78AFD6',
};

/** Mavi jelin yazısı beyazdır; öbür tatlar açık renktir ve lacivert yazı taşır. */
const CANDY: Record<string, string> = {
  [DAY.success]: '#A9E45F', [DAY.danger]: '#FFA0AD', [DAY.warning]: '#FFCB62', [DAY.violet]: '#CDBBFC',
};

const PLAIN: Gel = { dot: null, fill: null, tube: null, tint: (color) => color, candy: () => null };
const GEL: Gel = {
  tint: (color) => VIVID[color] ?? color,
  candy: (color) => color in CANDY ? { face: CANDY[color], ink: DAY.ink } : null,
  dot: {
    width: 10, height: 10, borderRadius: 5,
    ...lightLayer('radial-gradient(ellipse 66% 44% at 46% 24%, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0) 100%), '
      + 'radial-gradient(ellipse 80% 60% at 50% 104%, rgba(255, 255, 255, 0.6) 0%, rgba(255, 255, 255, 0) 100%)'),
    boxShadow: '0px 0px 0px 0.7px rgba(4, 42, 84, 0.55), 0px 1px 2px rgba(4, 50, 100, 0.3)',
  },
  fill: {
    borderRadius: 9999,
    ...lightLayer('linear-gradient(180deg, rgba(255, 255, 255, 0.3) 0%, rgba(255, 255, 255, 0.78) 24%, rgba(255, 255, 255, 0.2) 46%, rgba(255, 255, 255, 0) 52%, rgba(255, 255, 255, 0.5) 100%)'),
    boxShadow: 'inset 0px 0px 0px 0.7px rgba(4, 42, 84, 0.32)',
  },
  tube: {
    borderRadius: 9999,
    ...lightLayer('linear-gradient(90deg, rgba(255, 255, 255, 0.2) 0%, rgba(255, 255, 255, 0.72) 26%, rgba(255, 255, 255, 0.12) 52%, rgba(255, 255, 255, 0.34) 100%)'),
    boxShadow: 'inset 0px 0px 0px 0.7px rgba(4, 42, 84, 0.3)',
  },
};

/** Renkli küçük parçaların Açık Hava'daki jeli; öbür temalarda hiçbir şey eklemez. */
export function useGel(): Gel {
  return useOpenAir() ? GEL : PLAIN;
}
