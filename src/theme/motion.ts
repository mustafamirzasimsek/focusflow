import { Easing, type WithSpringConfig } from 'react-native-reanimated';
import { useAppReducedMotion } from '@/theme/ThemeContext';

/**
 * Tema geçiş süresi (Fildişi Açık <-> Grafit Gece, milisaniye).
 */
export const THEME_TRANSITION_MS = 220;

/**
 * Butino Graphite Premium için sakin, hassas ve aşırı sıçramasız fiziksel yay (spring) profilleri.
 * Tüm etkileşimli animasyonlar bu ortak sözleşmeden beslenir.
 */
export const MOTION_SPRINGS = {
  tactile: { damping: 21, stiffness: 400, mass: 0.72 },
  snappy: { damping: 27, stiffness: 262, mass: 0.84 },
  gentle: { damping: 26, stiffness: 190, mass: 1 },
  sheet: { damping: 28, stiffness: 232, mass: 0.9 },
  cardReturn: { damping: 22, stiffness: 280, mass: 0.85 },
  /** Ekran dışından yerine dönen satır; kenardan taşacak kadar sekmez. */
  cardHome: { damping: 26, stiffness: 280, mass: 0.85 },
  swipeDismiss: { damping: 26, stiffness: 340, mass: 0.8 },
} as const satisfies Record<string, WithSpringConfig>;

export type MotionSpringKey = keyof typeof MOTION_SPRINGS;

/**
 * Zamanlama (timing) tabanlı mikro geçiş süreleri (milisaniye).
 */
export const MOTION_DURATIONS = {
  instant: 90,
  fast: 160,
  theme: THEME_TRANSITION_MS,
  normal: 240,
  slow: 520,
  pressIn: 65,
  pressOut: 150,
  reveal: 380,
  dismiss: 200,
  select: 220,
  expand: 380,
  collapse: 260,
  roll: 380,
  reorder: 460,
  /** Odak başlayınca seçeneklerin geri çekilmesi. */
  quiet: 900,
} as const;

export type MotionDurationKey = keyof typeof MOTION_DURATIONS;

/**
 * Ortak hareket eğrileri. Yeni bir geçiş kendi eğrisini tanımlamaz, buradan alır.
 *
 * `glide` sönümlü bir yayın eğrisidir: duran nesne bir anda fırlamaz, hızlanır ve uzun bir kuyrukla durur.
 * Ekranda yol alan her şey (açılan pencere, dönen basamak, yer değiştiren satır) bununla gider. `enter` ilk
 * karede yolun beşte birini alır; yalnız renk ve kısa belirmeler içindir. Çıkan öğe hızlanarak gider,
 * yer değiştiren öğe iki uçta da yumuşar.
 */
export const MOTION_CURVES = {
  glide: Easing.bezier(0.28, 0.25, 0.08, 1),
  enter: Easing.bezier(0.22, 1, 0.36, 1),
  exit: Easing.bezier(0.4, 0, 1, 1),
  move: Easing.bezier(0.3, 0.1, 0.2, 1),
} as const;

/** Aynı eğriler, tarayıcının kendi animasyon motoru için. */
export const MOTION_CURVES_CSS = {
  glide: 'cubic-bezier(0.28, 0.25, 0.08, 1)',
  enter: 'cubic-bezier(0.22, 1, 0.36, 1)',
  exit: 'cubic-bezier(0.4, 0, 1, 1)',
  move: 'cubic-bezier(0.3, 0.1, 0.2, 1)',
} as const;

/**
 * Parmak takipli kaydırma ve alt çekmece (bottom sheet) eşikleri.
 */
export const GESTURE_THRESHOLDS = {
  swipeDistance: 84,
  swipeVelocity: 550,
  sheetCloseDistance: 110,
  sheetCloseVelocity: 650,
  rubberBandFactor: 0.28,
} as const;

export interface MotionPreference {
  reducedMotion: boolean;
}

/**
 * Butino uses smooth motion by default and can follow the device preference.
 */
export function useMotionPreference(): MotionPreference {
  const reducedMotion = useAppReducedMotion();
  return { reducedMotion };
}
