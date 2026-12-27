import { Platform, type ViewStyle } from 'react-native';

const fade = (from: number, to: number) => (Platform.OS === 'web'
  ? { maskImage: `linear-gradient(to top, transparent ${from}px, #000 ${to}px)` }
  : null) as ViewStyle | null;

/** Açık Hava'da alt şeridin zemini yoktur; kayan içerik onun üstünde kesilmez, havada söner (yalnız web). */
export const SOFT_FOOT = fade(0, 16);
/** Yüzen alt çubuğun ardında yarım satır görünmez: liste çubuğun hemen üstünde söner, altında çimen kalır. */
export const SOFT_DOCK = fade(76, 108);
