import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { CheckPixelIcon } from '@/components/icons/RetroIcons';
import Animated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { MOTION_CURVES } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { isUltraTheme } from '@/types/todo';
import { DIAL_SEGMENTS } from '@/utils/dialSteps';
import { SegmentDial, spectrum } from './SegmentDial';

/** Kadranın ekrandaki ortası ve çapı. */
export interface DialSpot { x: number; y: number; size: number }

const FLIGHT_MS = 500;
const HOME_MS = 420;
const SEAL_FADE_MS = 120;

/**
 * Tur bitince sayacın kadranı kaybolmaz: küçülerek bitiş penceresindeki yerine uçar. Pencere kapanınca
 * tamamlandı renginde yerine döner (`home`); onay işareti yolda söner.
 */
export function DialFlight({ from, to, home = false, onLand }: { from: DialSpot; to: DialSpot; home?: boolean; onLand: () => void }) {
  const { palette } = useAppTheme();
  const prism = isUltraTheme(palette.mode);
  const { isDark } = palette;
  const { idle } = palette.display;
  const lit = home ? palette.success : palette.brand.primary;
  const colors = useMemo(() => ({ lit: prism ? spectrum(isDark) : lit, idle, light: '#FFFFFF', dark: isDark }), [idle, isDark, lit, prism]);
  const way = useSharedValue(0);
  const seal = useSharedValue(1);
  useEffect(() => {
    way.set(withTiming(1, { duration: home ? HOME_MS : FLIGHT_MS, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished) scheduleOnRN(onLand);
    }));
    if (home) seal.set(withTiming(0, { duration: SEAL_FADE_MS, easing: MOTION_CURVES.exit, reduceMotion: ReduceMotion.Never }));
    return () => cancelAnimation(way);
  }, [home, onLand, seal, way]);
  const place = useAnimatedStyle(() => {
    const left = 1 - way.get();
    return {
      transform: [
        { translateX: (from.x - to.x) * left },
        { translateY: (from.y - to.y) * left },
        { scale: to.size / from.size + (1 - to.size / from.size) * left },
      ],
    };
  }, [from, to]);
  const mark = useAnimatedStyle(() => ({ opacity: seal.get(), transform: [{ scale: 0.6 + seal.get() * 0.4 }] }));
  const core = from.size * 0.56;
  return (
    <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.dial, { left: to.x - from.size / 2, top: to.y - from.size / 2, width: from.size, height: from.size }, place]}>
      <SegmentDial size={from.size} lit={DIAL_SEGMENTS} wound={0} cut={prism} colors={colors} />
      {home && (
        <Animated.View style={[styles.center, mark]}>
          <View style={{ position: 'absolute', width: core, height: core, borderRadius: core / 2, backgroundColor: sealFace(palette, prism) }} />
          <CheckPixelIcon size={Math.round(from.size * 0.3)} color={prism ? palette.ink : palette.success} />
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** Bitiş damgasının arkasındaki yuvarlak yüzey. */
export function sealFace(palette: { isDark: boolean; successSoft: string }, prism: boolean): string {
  if (!prism) return palette.successSoft;
  return palette.isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(46, 80, 142, 0.1)';
}

const styles = StyleSheet.create({
  dial: { position: 'absolute' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
