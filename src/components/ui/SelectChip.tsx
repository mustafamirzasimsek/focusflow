import React, { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, MIN_TOUCH_TARGET, RADIUS } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface SelectChipProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  selected: boolean;
  /** Seçiliyken yazı ve nokta rengi. */
  accent?: string;
  accentSoft?: string;
  accentBorder?: string;
  restBackground?: string;
  restColor?: string;
  dotColor?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  ref?: React.Ref<React.ComponentRef<typeof Pressable>>;
}

/**
 * Filtre, süre, kategori ve takvim seçimlerinin ortak çipi. Yazı ağırlığı seçimle değişmez;
 * çip genişliği aynı kalır ve yanındaki çipler yerinden oynamaz.
 */
export function SelectChip({
  label, selected, accent, accentSoft, accentBorder, restBackground, restColor, dotColor, leading, trailing,
  style, textStyle, disabled, onPressIn, onPressOut, ref, ...rest
}: SelectChipProps) {
  const { palette } = useAppTheme();
  const material = useMaterial();
  const { reducedMotion } = useMotionPreference();
  const on = useSharedValue(selected ? 1 : 0);
  const press = useSharedValue(0);
  useEffect(() => {
    on.set(reducedMotion ? Number(selected) : withTiming(Number(selected), {
      duration: MOTION_DURATIONS.select, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never,
    }));
  }, [on, reducedMotion, selected]);

  const ink = accent ?? (palette.isDark ? palette.brand.primaryMuted : palette.brand.primary);
  const soft = accentSoft ?? palette.brand.primarySoft;
  const edge = accentBorder ?? palette.brand.primaryBorder;
  const restBg = restBackground ?? palette.surface;
  const restInk = restColor ?? palette.inkMuted;
  const pressedBg = palette.surfaceInteractive;
  const restEdge = palette.borderSubtle;

  const surface = useAnimatedStyle(() => {
    const chosen = on.get();
    const held = press.get() * (1 - chosen);
    return {
      backgroundColor: held > 0
        ? interpolateColor(held, [0, 1], [restBg, pressedBg])
        : interpolateColor(chosen, [0, 1], [restBg, soft]),
      borderColor: interpolateColor(chosen, [0, 1], [restEdge, edge]),
      transform: [{ scale: reducedMotion ? 1 : 1 - 0.035 * press.get() }],
    };
  }, [edge, pressedBg, reducedMotion, restBg, restEdge, soft]);
  const text = useAnimatedStyle(() => ({
    color: interpolateColor(on.get(), [0, 1], [restInk, ink]),
  }), [ink, restInk]);
  const dot = useAnimatedStyle(() => ({
    opacity: 0.72 + 0.28 * on.get(),
    transform: [{ scale: reducedMotion ? 1 : 1 + 0.34 * on.get() }],
  }), [reducedMotion]);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      {...rest}
      ref={ref}
      disabled={disabled}
      onPressIn={(event) => {
        press.set(withTiming(1, { duration: MOTION_DURATIONS.pressIn, easing: MOTION_CURVES.enter }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        press.set(withTiming(0, { duration: MOTION_DURATIONS.pressOut, easing: MOTION_CURVES.enter }));
        onPressOut?.(event);
      }}
      style={[styles.chip, material.key, style, surface]}
    >
      {leading}
      {dotColor ? <Animated.View style={[styles.dot, { backgroundColor: dotColor }, dot]} /> : null}
      <Animated.Text style={[styles.label, { fontFamily: FONTS.uiSemiBold }, textStyle, text]}>{label}</Animated.Text>
      {trailing}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: RADIUS.md,
  },
  dot: { width: 6, height: 6, borderRadius: 1.5 },
  label: { flexShrink: 1, fontSize: 13, letterSpacing: 0.1, fontWeight: '600' },
});
