import { Platform, type ViewStyle } from 'react-native';

/** Açık Hava'da alt şeridin zemini yoktur; kayan içerik onun üstünde kesilmez, havada söner (yalnız web). */
export const SOFT_FOOT = (Platform.OS === 'web'
  ? { maskImage: 'linear-gradient(to top, transparent 0px, #000 16px)' }
  : null) as ViewStyle | null;
