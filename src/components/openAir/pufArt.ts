import type { ImageSourcePropType } from 'react-native';

/** Puf'un bir parçası ve 1 birimlik karedeki yeri: sol, üst, en, boy. */
export interface PufPart { source: ImageSourcePropType; box: readonly [number, number, number, number] }

/** Parçaların döndüğü yerler. */
export const PUF_JOINTS = { tail: [0.306, 0.357], fin: [0.396, 0.617] } as const;

/**
 * Üç ışıkta çizilmiş Puf: gündüz, gece ve suyun altı. Kendi çizim betiğimizle üretildi; hazır resim yoktur.
 * Suyun altındaki gövdenin gözleri zaten odaktadır, oraya ayrı yüz gerekmez.
 */
export const PUF_ART = {
  day: {
    body: { source: require('../../../assets/open-air/puf/day-body.webp') as ImageSourcePropType, box: [0.2667, 0.175, 0.6639, 0.65] },
    tail: { source: require('../../../assets/open-air/puf/day-tail.webp') as ImageSourcePropType, box: [0.0694, 0.3, 0.3361, 0.2583] },
    fin: { source: require('../../../assets/open-air/puf/day-fin.webp') as ImageSourcePropType, box: [0.2, 0.6055, 0.2694, 0.2194] },
    closed: { source: require('../../../assets/open-air/puf/day-closed.webp') as ImageSourcePropType, box: [0.4833, 0.4389, 0.4444, 0.2361] },
    happy: { source: require('../../../assets/open-air/puf/day-happy.webp') as ImageSourcePropType, box: [0.4833, 0.4389, 0.4472, 0.3472] },
    focus: { source: require('../../../assets/open-air/puf/day-focus.webp') as ImageSourcePropType, box: [0.4833, 0.4389, 0.4444, 0.2306] },
    curious: { source: require('../../../assets/open-air/puf/day-curious.webp') as ImageSourcePropType, box: [0.4833, 0.4472, 0.4444, 0.2194] },
    dot1: { source: require('../../../assets/open-air/puf/day-dot1.webp') as ImageSourcePropType, box: [0.5111, 0.2694, 0.3333, 0.2556] },
    dot2: { source: require('../../../assets/open-air/puf/day-dot2.webp') as ImageSourcePropType, box: [0.5444, 0.2666, 0.3306, 0.2556] },
    dot3: { source: require('../../../assets/open-air/puf/day-dot3.webp') as ImageSourcePropType, box: [0.7083, 0.2889, 0.1861, 0.2111] },
  },
  night: {
    body: { source: require('../../../assets/open-air/puf/night-body.webp') as ImageSourcePropType, box: [0.2667, 0.175, 0.6639, 0.65] },
    tail: { source: require('../../../assets/open-air/puf/night-tail.webp') as ImageSourcePropType, box: [0.0694, 0.3, 0.3361, 0.2583] },
    fin: { source: require('../../../assets/open-air/puf/night-fin.webp') as ImageSourcePropType, box: [0.2, 0.6055, 0.2694, 0.2194] },
    closed: { source: require('../../../assets/open-air/puf/night-closed.webp') as ImageSourcePropType, box: [0.4833, 0.4416, 0.4444, 0.2333] },
    happy: { source: require('../../../assets/open-air/puf/night-happy.webp') as ImageSourcePropType, box: [0.4833, 0.4416, 0.4472, 0.3444] },
    focus: { source: require('../../../assets/open-air/puf/night-focus.webp') as ImageSourcePropType, box: [0.4833, 0.4389, 0.4444, 0.2306] },
    curious: { source: require('../../../assets/open-air/puf/night-curious.webp') as ImageSourcePropType, box: [0.4833, 0.4472, 0.4444, 0.2194] },
    dot1: { source: require('../../../assets/open-air/puf/night-dot1.webp') as ImageSourcePropType, box: [0.4889, 0.2666, 0.3556, 0.2583] },
    dot2: { source: require('../../../assets/open-air/puf/night-dot2.webp') as ImageSourcePropType, box: [0.525, 0.2639, 0.35, 0.2583] },
    dot3: { source: require('../../../assets/open-air/puf/night-dot3.webp') as ImageSourcePropType, box: [0.7, 0.2861, 0.1944, 0.2139] },
  },
  sea: {
    body: { source: require('../../../assets/open-air/puf/sea-body.webp') as ImageSourcePropType, box: [0.2667, 0.175, 0.6639, 0.65] },
    tail: { source: require('../../../assets/open-air/puf/sea-tail.webp') as ImageSourcePropType, box: [0.0694, 0.3, 0.3361, 0.2583] },
    fin: { source: require('../../../assets/open-air/puf/sea-fin.webp') as ImageSourcePropType, box: [0.2, 0.6055, 0.2694, 0.2194] },
    closed: { source: require('../../../assets/open-air/puf/sea-closed.webp') as ImageSourcePropType, box: [0.4833, 0.4416, 0.4444, 0.2333] },
    dot1: { source: require('../../../assets/open-air/puf/sea-dot1.webp') as ImageSourcePropType, box: [0.5111, 0.2694, 0.3333, 0.2528] },
    dot2: { source: require('../../../assets/open-air/puf/sea-dot2.webp') as ImageSourcePropType, box: [0.5472, 0.2666, 0.3278, 0.2556] },
    dot3: { source: require('../../../assets/open-air/puf/sea-dot3.webp') as ImageSourcePropType, box: [0.7139, 0.2889, 0.1806, 0.2111] },
  },
} as const;
