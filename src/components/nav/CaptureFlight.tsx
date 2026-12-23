import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, PALETTES, RADIUS } from '@/theme/tokens';

/** Bir noktanın yeri. Çıkışta `x`, yazı alanının sol kenarıdır. */
export interface CaptureSpot { x: number; y: number }

const WIDTH = 190;
const HEIGHT = 36;
const RISE = 30;
/** Pencere çekilmeye başlar başlamaz fiş yola çıkar. */
const WAIT_MS = 30;
const TRAVEL_MS = 470;
/** Fiş sekmeye bu anda girer; sonrası yalnız sönmesidir. */
const CONTACT = 0.93;
export const CAPTURE_CONTACT_MS = WAIT_MS + Math.round(TRAVEL_MS * CONTACT);

/** Odaktayken yakalanan fikir kaybolmaz: küçük bir fiş olur, Liste sekmesine düşer. */
export function CaptureFlight({ title, from, to, onLand }: { title: string; from: CaptureSpot; to: CaptureSpot; onLand: () => void }) {
  const { palette } = useAppTheme();
  const material = useMaterial();
  const way = useSharedValue(0);
  useEffect(() => {
    way.set(withDelay(WAIT_MS, withTiming(1, { duration: TRAVEL_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished) scheduleOnRN(onLand);
    })));
    return () => cancelAnimation(way);
  }, [onLand, way]);
  const place = useAnimatedStyle(() => {
    const p = Math.min(1, way.get() / CONTACT);
    // Önce biraz yükselir, sonra hızlanarak yuvaya düşer; ancak içine girerken küçülür.
    const across = p * p * (3 - 2 * p);
    return {
      // Pencerenin arkasında hazır bekler; pencere inerken yazının durduğu yerde görünür.
      opacity: interpolate(way.get(), [0, CONTACT, 1], [1, 1, 0]),
      transform: [
        { translateX: (to.x - from.x - WIDTH / 2) * across },
        { translateY: (to.y - from.y) * p * p - RISE * Math.sin(Math.PI * Math.min(1, p * 1.25)) },
        { scale: interpolate(p, [0, 0.55, 1], [1, 0.84, 0.2]) },
      ],
    };
  }, [from, to]);
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.plane}>
      <Animated.View testID="capture-flight" style={[styles.slip, material.float,
        { left: from.x, top: from.y - HEIGHT / 2, backgroundColor: PALETTES[palette.mode].surfaceElevated, borderColor: palette.brand.primaryBorder }, place]}>
        <View style={[styles.dot, { backgroundColor: palette.brand.primary }]} />
        <Text numberOfLines={1} style={[styles.text, { color: palette.ink }]}>{title}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Cam alt çubuğun da üstünden geçer.
  plane: { ...StyleSheet.absoluteFill, zIndex: 75 },
  slip: {
    position: 'absolute', width: WIDTH, height: HEIGHT, borderRadius: RADIUS.md, borderWidth: 1,
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12,
  },
  dot: { width: 7, height: 7, borderRadius: 1.5 },
  text: { flex: 1, fontSize: 13, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
});
