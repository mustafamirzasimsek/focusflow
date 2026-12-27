import React, { useEffect, useState } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MOTION_CURVES, useMotionPreference } from '@/theme/motion';

export const BLEND_MS = 300;

/**
 * Bir yüzeyin rengi anlamı değiştiği için (odaktan molaya) değişince eski renk üstünde söner. Yalnız `blendKey`
 * değişince çalışır: tema değişiminde renkler aynı karede yenilenir, arada karışık renk kalmaz.
 */
export function ColorBlend({ blendKey, color, style }: { blendKey: string; color: string; style?: StyleProp<ViewStyle> }) {
  const { reducedMotion } = useMotionPreference();
  const [state, setState] = useState<{ key: string; color: string; from: string | null; turn: number }>({ key: blendKey, color, from: null, turn: 0 });
  if (state.key !== blendKey) setState({ key: blendKey, color, from: state.color === color || reducedMotion ? null : state.color, turn: state.turn + 1 });
  else if (state.color !== color) setState({ ...state, color, from: null });
  const { from, turn } = state;
  const settled = useSharedValue(turn);
  useEffect(() => {
    settled.set(withTiming(turn, { duration: BLEND_MS, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }));
  }, [settled, turn]);
  const fade = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, turn - settled.get())) }), [turn]);
  if (from === null) return null;
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: from }, style, fade]} />;
}
