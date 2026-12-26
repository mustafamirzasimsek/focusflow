import { Platform } from 'react-native';
import { LIQUID_DOCK_CLEARANCE } from '@/theme/glassTokens';

/**
 * Listenin üst ve alt kenarı. Satır başlığın altına girerken bir parça geride kalır, küçülür ve söner; alttan
 * gelen satır yerine oturarak belirir. Hareket kaydırmanın kendisine bağlıdır: parmak durunca durur, geri
 * çekince geri gelir. Tarayıcı bunu sayfanın betiğinden ayrı çizer; ekran meşgulken de takılmaz. Bilmeyen
 * tarayıcıda satırlar eskisi gibi kayar.
 */
export const SCROLL_EDGE_CSS = `
  @supports (animation-timeline: view()) {
    @keyframes butino-edge-under { to { transform: translateY(20px) scale(0.93); opacity: 0.12; } }
    @keyframes butino-edge-rise { from { transform: translateY(-12px) scale(0.955); opacity: 0.3; } }
    @keyframes butino-edge-rise-glass { from { transform: translateY(-12px) scale(0.955); opacity: 0.08; } }
    [data-scroll-edge] {
      animation: butino-edge-rise linear both, butino-edge-under linear forwards;
      animation-timeline: view(block), view(block);
      animation-range: entry 0% entry 110%, exit 0% exit 100%;
    }
    /* Cam alt çubuk listenin üstünde durur: satır çubuğun altındayken sönüktür, harfleri sekme adlarına karışmaz. */
    [data-scroll-edge="glass"] {
      animation-name: butino-edge-rise-glass, butino-edge-under;
      animation-timeline: view(block 0px ${LIQUID_DOCK_CLEARANCE - 12}px), view(block);
    }
  }
`;

/** Kaydırılan listenin satırına verilir. */
export function scrollEdge(still: boolean, glass: boolean): object {
  return Platform.OS === 'web' && !still ? { dataSet: { scrollEdge: glass ? 'glass' : 'solid' } } : {};
}
