import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import { lightLayer } from '@/theme/material';
import { CALM_MS } from './awake';

/**
 * Sabun baloncuğu: sol üstte pencere ışığı, sağ altta onun yansıması, kenarda ince renk. Küçük baloncukta
 * renkli kenar seçilmez, yalnız ışık kalır.
 */
export function bubbleLook(size: number): ViewStyle {
  const film = size >= 26
    ? 'inset 0px 0px 12px rgba(255, 196, 248, 0.5), inset 4px -4px 14px rgba(140, 255, 236, 0.5), 0px 0px 0px 0.5px rgba(255, 255, 255, 0.65)'
    : 'inset 0px 0px 4px rgba(255, 255, 255, 0.55), 0px 0px 0px 0.5px rgba(255, 255, 255, 0.6)';
  return {
    width: size, height: size, borderRadius: size / 2, boxShadow: film,
    ...lightLayer('radial-gradient(circle at 32% 26%, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.9) 7%, rgba(255, 255, 255, 0) 21%), '
      + 'radial-gradient(circle at 69% 78%, rgba(255, 255, 255, 0.6) 0%, rgba(255, 255, 255, 0) 24%), '
      + 'radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0) 56%, rgba(255, 255, 255, 0.28) 78%, rgba(255, 255, 255, 0.78) 97%)'),
  };
}

/** Puf'un önünden geçen cam: yalnız kenar ışığı ve küçük bir parıltı. Asıl baloncuk arkasındadır, yüzü sisin altında kalmaz. */
export function bubbleFront(size: number): ViewStyle {
  return {
    width: size, height: size, borderRadius: size / 2,
    boxShadow: 'inset 0px 0px 0px 1px rgba(255, 255, 255, 0.55)',
    ...lightLayer('radial-gradient(circle at 23% 20%, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0.86) 4%, rgba(255, 255, 255, 0) 10%), '
      + 'radial-gradient(circle at 76% 84%, rgba(255, 255, 255, 0.5) 0%, rgba(255, 255, 255, 0) 13%)'),
  };
}

interface Seed { x: number; size: number; wait: number; ms: number; sway: number }

/** Dalınca ve moda girince bir kez yükselen baloncuklar. Yerleri hep aynıdır; rastgele değil, bestelenmiş bir andır. */
const BURST: readonly Seed[] = [
  { x: 0.12, size: 22, wait: 60, ms: 1900, sway: 14 }, { x: 0.2, size: 10, wait: 260, ms: 1500, sway: -8 },
  { x: 0.31, size: 34, wait: 0, ms: 2300, sway: -18 }, { x: 0.4, size: 12, wait: 420, ms: 1600, sway: 10 },
  { x: 0.5, size: 16, wait: 150, ms: 1750, sway: -12 }, { x: 0.58, size: 44, wait: 90, ms: 2500, sway: 20 },
  { x: 0.67, size: 9, wait: 520, ms: 1400, sway: 8 }, { x: 0.75, size: 26, wait: 300, ms: 2100, sway: -14 },
  { x: 0.86, size: 14, wait: 40, ms: 1700, sway: 10 }, { x: 0.93, size: 30, wait: 380, ms: 2300, sway: -16 },
];
/** Son baloncuk da çıkınca katman kalkar. */
export const BURST_MS = 2800;

export const BubbleBurst = React.memo(function BubbleBurst({ width, height }: { width: number; height: number }) {
  return BURST.map(({ x, size, wait, ms, sway }) => (
    <Animated.View key={x} style={[styles.bubble, { left: x * width - size / 2, top: height + size }, {
      animationName: {
        '0%': { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 0.5 }] },
        '12%': { opacity: 1 },
        '50%': { transform: [{ translateX: sway }, { translateY: -height * 0.56 }, { scale: 0.92 }] },
        '82%': { opacity: 0.9 },
        '100%': { opacity: 0, transform: [{ translateX: -sway * 0.4 }, { translateY: -height * 1.02 - size }, { scale: 1.12 }] },
      },
      animationDuration: ms, animationDelay: wait, animationTimingFunction: cubicBezier(0.3, 0.12, 0.45, 0.95), animationFillMode: 'both',
    }]}>
      <View style={bubbleLook(size)} />
    </Animated.View>
  ));
});

const SLOW: readonly (Seed & { y: number })[] = [
  { x: 0.07, y: 0.74, size: 17, wait: 0, ms: 0, sway: 9 }, { x: 0.93, y: 0.79, size: 24, wait: 0, ms: 0, sway: -11 },
  { x: 0.14, y: 0.9, size: 9, wait: 0, ms: 0, sway: 7 }, { x: 0.88, y: 0.95, size: 11, wait: 0, ms: 0, sway: -6 },
];

/** Suyun altında ağır ağır yükselen birkaç baloncuk. Ekranın kenarında kalır, yazının üstünden geçmez. */
export const SlowBubbles = React.memo(function SlowBubbles({ width, height, turn }: { width: number; height: number; turn: number }) {
  return SLOW.map(({ x, y, size, sway }, index) => (
    <Animated.View key={`${x}:${turn}`} style={[styles.bubble, { left: x * width - size / 2, top: y * height }, {
      animationName: {
        '0%': { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }] },
        '4%': { opacity: 0.85 },
        '50%': { transform: [{ translateX: sway }, { translateY: -height * 0.5 }] },
        '90%': { opacity: 0.85 },
        '100%': { opacity: 0, transform: [{ translateX: -sway }, { translateY: -height * 0.94 }] },
      },
      animationDuration: CALM_MS * (0.46 + index * 0.13), animationDelay: 900 + index * 1700,
      animationTimingFunction: 'linear', animationFillMode: 'both',
    }]}>
      <View style={bubbleLook(size)} />
    </Animated.View>
  ));
});

const styles = StyleSheet.create({ bubble: { position: 'absolute' } });
