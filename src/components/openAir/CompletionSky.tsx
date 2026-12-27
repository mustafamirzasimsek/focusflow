import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { interpolate, type SharedValue, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { lightLayer } from '@/theme/material';
import { ART } from '@/theme/openAir/art';
import { PufLeap } from './PufBuddy';

const CLOUD = { width: 116, height: 50 } as const;

/** Gökkuşağının renkleri, içten dışa. Gece kuzey ışığının renkleridir. */
const BOW = {
  day: ['168, 142, 246', '92, 196, 250', '136, 224, 118', '255, 236, 122', '255, 184, 92', '255, 128, 140'],
  night: ['178, 152, 255', '116, 190, 255', '104, 238, 236', '132, 255, 202', '196, 255, 176'],
} as const;

/** Karenin yarıçapına oranla kuşağın yeri: %84 ile %100 arası, iki kenarı da havaya karışır. */
function bowLayer(colors: readonly string[], strength: number): string {
  const from = 85;
  const span = 13;
  const bands = colors.map((color, index) => `rgba(${color}, ${strength}) ${(from + (span * (index + 0.5)) / colors.length).toFixed(1)}%`);
  return `radial-gradient(closest-side circle at 50% 50%, rgba(${colors[0]}, 0) ${from - 1.5}%, ${bands.join(', ')}, rgba(${colors[colors.length - 1]}, 0) 100%)`;
}

const SKY = {
  day: 'linear-gradient(180deg, rgba(74, 176, 242, 0.95) 0%, rgba(128, 206, 250, 0.8) 38%, rgba(198, 236, 254, 0.5) 76%, rgba(236, 249, 255, 0) 100%)',
  night: 'radial-gradient(circle at 14% 22%, rgba(255, 255, 255, 0.95) 0px, rgba(255, 255, 255, 0) 1.8px), radial-gradient(circle at 26% 46%, rgba(214, 240, 255, 0.8) 0px, rgba(214, 240, 255, 0) 1.4px), '
    + 'radial-gradient(circle at 80% 18%, rgba(255, 255, 255, 0.9) 0px, rgba(255, 255, 255, 0) 1.6px), radial-gradient(circle at 91% 44%, rgba(255, 255, 255, 0.85) 0px, rgba(255, 255, 255, 0) 1.9px), '
    + 'radial-gradient(circle at 68% 9%, rgba(214, 240, 255, 0.8) 0px, rgba(214, 240, 255, 0) 1.3px), linear-gradient(180deg, rgba(10, 26, 74, 0.9) 0%, rgba(20, 62, 116, 0.5) 60%, rgba(23, 63, 107, 0) 100%)',
} as const;

const GLOW = {
  day: 'radial-gradient(closest-side circle at 50% 50%, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0.86) 40%, rgba(255, 246, 208, 0.42) 66%, rgba(255, 246, 208, 0) 100%)',
  night: 'radial-gradient(closest-side circle at 50% 50%, rgba(125, 235, 210, 0.4) 0%, rgba(125, 235, 210, 0.24) 50%, rgba(125, 235, 210, 0) 100%)',
} as const;

/** Gök, pencerenin kâğıdına çizgi bırakmadan karışır. Gece kâğıt saydamdır; örtü orada kendi de söner. */
const GROUND = {
  day: 'linear-gradient(180deg, rgba(252, 254, 255, 0) 0%, rgba(252, 254, 255, 0.7) 60%, #FCFEFF 100%)',
  night: 'linear-gradient(180deg, rgba(18, 58, 104, 0) 0%, rgba(18, 58, 104, 0.66) 58%, rgba(18, 58, 104, 0.5) 80%, rgba(18, 58, 104, 0) 100%)',
} as const;

/**
 * Bitiş anının göğü. Küre güneşe dönünce arkasında buluttan buluta bir gökkuşağı açılır: suyun altında geçen
 * emeğin ardından gelen açık hava. `dawn` 0'dan 1'e, damga değdiği anda yürür.
 */
export const CompletionSky = React.memo(function CompletionSky({ dark, sun, base, dawn }: {
  dark: boolean;
  /** Kürenin ortasının ve bulutların tabanının pencere tepesine uzaklığı. */
  sun: number;
  base: number;
  dawn: SharedValue<number>;
}) {
  const key = dark ? 'night' : 'day';
  const radius = base - 9;
  const glow = useAnimatedStyle(() => ({ opacity: dawn.get(), transform: [{ scale: 0.72 + 0.28 * dawn.get() }] }));
  const bow = useAnimatedStyle(() => ({ opacity: interpolate(dawn.get(), [0, 0.2, 1], [0, 0, 1]), transform: [{ scale: 0.93 + 0.07 * dawn.get() }] }));
  const land = useSharedValue(0);
  const west = useAnimatedStyle(() => ({ opacity: Math.min(1, dawn.get() * 1.6), transform: [{ translateX: (dawn.get() - 1) * 30 }, { translateY: 4 * land.get() }] }));
  const east = useAnimatedStyle(() => ({ opacity: Math.min(1, dawn.get() * 1.6), transform: [{ translateX: (1 - dawn.get()) * 30 }] }));
  const cloud = { top: base - CLOUD.height + 6, width: CLOUD.width, height: CLOUD.height };
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="completion-sky"
      style={[styles.sky, { height: base + 8 }]}>
      <View style={[styles.air, { height: base }, lightLayer(SKY[key])]}>
        <Animated.View style={[styles.round, { top: sun - 150, width: 300, height: 300, marginLeft: -150 }, lightLayer(GLOW[key]), glow]} />
        <Animated.View style={[styles.round, { top: base - radius, width: radius * 2, height: radius * 2, marginLeft: -radius },
          lightLayer(bowLayer(BOW[key], dark ? 0.62 : 0.86)), bow]} />
        <View style={[styles.ground, lightLayer(GROUND[key])]} />
      </View>
      <PufLeap dark={dark} base={base} radius={radius} dawn={dawn} land={land} />
      <Animated.View style={[styles.cloud, cloud, { marginLeft: -radius - CLOUD.width * 0.34 }, west]}>
        <Image source={ART.cloudB} resizeMode="stretch" style={[StyleSheet.absoluteFill, CLOUD, dark && styles.moonlit]} />
      </Animated.View>
      <Animated.View style={[styles.cloud, cloud, { marginLeft: radius - CLOUD.width * 0.58 }, east]}>
        <Image source={ART.cloudB} resizeMode="stretch" style={[StyleSheet.absoluteFill, CLOUD, styles.mirrored, dark && styles.moonlit]} />
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  sky: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  air: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 56 },
  round: { position: 'absolute', left: '50%' },
  cloud: { position: 'absolute', left: '50%' },
  mirrored: { transform: [{ scaleX: -1 }] },
  moonlit: { opacity: 0.34 },
});
