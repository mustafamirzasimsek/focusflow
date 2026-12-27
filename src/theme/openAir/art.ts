import type { ImageSourcePropType } from 'react-native';

/** Açık Hava'nın resimleri. Hepsi bu uygulama için kodla çizildi; hazır resim yoktur. */
export const ART = {
  meadow: require('../../../assets/open-air/meadow.webp') as ImageSourcePropType,
  meadowNight: require('../../../assets/open-air/meadow-night.webp') as ImageSourcePropType,
  aurora: require('../../../assets/open-air/aurora.webp') as ImageSourcePropType,
  cloudA: require('../../../assets/open-air/cloud-a.webp') as ImageSourcePropType,
  cloudB: require('../../../assets/open-air/cloud-b.webp') as ImageSourcePropType,
  rays: require('../../../assets/open-air/rays.webp') as ImageSourcePropType,
  caustic: require('../../../assets/open-air/caustic.webp') as ImageSourcePropType,
} as const;
