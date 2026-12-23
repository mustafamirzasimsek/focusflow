import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useMaterial } from '@/theme/material';
import { MOTION_CURVES } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, RADIUS } from '@/theme/tokens';

export interface CaptureSpot { x: number; y: number }

const WIDTH = 190;
const HEIGHT = 36;
/** Pencere çekilmeye başlar başlamaz fiş yola çıkar. */
const WAIT_MS = 110;
const TRAVEL_MS = 360;
export const CAPTURE_CONTACT_MS = WAIT_MS + 340;

/** Odaktayken yakalanan fikir kaybolmaz: küçük bir fiş olur, Liste sekmesine düşer. */
export function CaptureFlight({ title, from, to, onLand }: { title: string; from: CaptureSpot; to: CaptureSpot; onLand: () => void }) {
  const { palette } = useAppTheme();
  const material = useMaterial();
  const way = useSharedValue(0);
  useEffect(() => {
    way.set(withDelay(WAIT_MS, withTiming(1, { duration: TRAVEL_MS, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished) scheduleOnRN(onLand);
    })));
    return () => cancelAnimation(way);
  }, [onLand, way]);
  const place = useAnimatedStyle(() => {
    const p = way.get();
    return {
      opacity: interpolate(p, [0, 0.08, 0.82, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: (to.x - from.x) * p },
        // Önce yana süzülür, sonra yuvaya düşer.
        { translateY: (to.y - from.y) * (p * p * (1.6 - 0.6 * p)) },
        { scale: interpolate(p, [0, 0.35, 1], [1, 0.86, 0.2]) },
      ],
    };
  }, [from, to]);
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.plane}>
      <Animated.View testID="capture-flight" style={[styles.slip, material.float,
        { left: from.x - WIDTH / 2, top: from.y - HEIGHT / 2, backgroundColor: palette.surfaceElevated, borderColor: palette.brand.primaryBorder }, place]}>
        <View style={[styles.dot, { backgroundColor: palette.brand.primary }]} />
        <Text numberOfLines={1} style={[styles.text, { color: palette.ink }]}>{title}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  plane: { ...StyleSheet.absoluteFill, zIndex: 60 },
  slip: {
    position: 'absolute', width: WIDTH, height: HEIGHT, borderRadius: RADIUS.md, borderWidth: 1,
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12,
  },
  dot: { width: 7, height: 7, borderRadius: 1.5 },
  text: { flex: 1, fontSize: 13, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
});
