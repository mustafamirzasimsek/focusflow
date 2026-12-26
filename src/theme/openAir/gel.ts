import type { ViewStyle } from 'react-native';
import { lightLayer } from '@/theme/material';
import { useOpenAir } from './useOpenAir';

interface Gel {
  /** Küçük nokta: boncuk. */
  dot: ViewStyle | null;
  /** Yatay dolgu: üstünden ışık geçen dolu bir boru. */
  fill: ViewStyle | null;
  /** Dikey dolgu ve kenar çubuğu. */
  tube: ViewStyle | null;
}

const PLAIN: Gel = { dot: null, fill: null, tube: null };
const GEL: Gel = {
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
