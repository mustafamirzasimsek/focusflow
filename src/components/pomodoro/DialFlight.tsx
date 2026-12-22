import React, { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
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

/** Tur bitince sayacın kadranı kaybolmaz: küçülerek bitiş penceresindeki yerine uçar. */
export function DialFlight({ from, to, onLand }: { from: DialSpot; to: DialSpot; onLand: () => void }) {
  const { palette } = useAppTheme();
  const prism = isUltraTheme(palette.mode);
  const { isDark } = palette;
  const { idle } = palette.display;
  const lit = palette.brand.primary;
  const colors = useMemo(() => ({ lit: prism ? spectrum(isDark) : lit, idle, light: '#FFFFFF', dark: isDark }), [idle, isDark, lit, prism]);
  const way = useSharedValue(0);
  useEffect(() => {
    way.set(withTiming(1, { duration: FLIGHT_MS, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished) scheduleOnRN(onLand);
    }));
    return () => cancelAnimation(way);
  }, [onLand, way]);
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
  return (
    <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.dial, { left: to.x - from.size / 2, top: to.y - from.size / 2, width: from.size, height: from.size }, place]}>
      <SegmentDial size={from.size} lit={DIAL_SEGMENTS} wound={0} cut={prism} colors={colors} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ dial: { position: 'absolute' } });
