import React, { type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { PRESS_AT_ONCE } from '@/utils/uiTapPolicy';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface TactilePressableProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Dinlenme ve basılı zemin. İkisi birlikte verilirse arada yumuşak geçilir. */
  backgroundColor?: string;
  pressedBackgroundColor?: string;
  /** Basılınca ne kadar küçüleceği. Geniş satırlar için küçük, ikonlar için büyük değer. */
  sink?: number;
  ref?: React.Ref<React.ComponentRef<typeof Pressable>>;
}

/** Uygulamadaki düz dokunma yüzeylerinin ortak tepkisi: hızlı batar, biraz daha yavaş kalkar. */
export function TactilePressable({
  children, style, backgroundColor, pressedBackgroundColor, sink = 0.03, disabled, onPressIn, onPressOut, ref, ...rest
}: TactilePressableProps) {
  const { reducedMotion } = useMotionPreference();
  const press = useSharedValue(0);
  const surface = useAnimatedStyle(() => {
    const value = press.get();
    const transform = [{ scale: reducedMotion ? 1 : 1 - sink * value }];
    return backgroundColor && pressedBackgroundColor
      ? { transform, backgroundColor: interpolateColor(value, [0, 1], [backgroundColor, pressedBackgroundColor]) }
      // Hareket kapalıyken ve zemin rengi verilmemişken dokunuş saydamlıkla bellidir.
      : { transform, opacity: reducedMotion ? 1 - 0.22 * value : 1 };
  }, [backgroundColor, pressedBackgroundColor, reducedMotion, sink]);

  return (
    <AnimatedPressable
      {...PRESS_AT_ONCE}
      {...rest}
      ref={ref}
      disabled={disabled}
      onPressIn={(event) => {
        if (!disabled) press.set(withTiming(1, { duration: MOTION_DURATIONS.pressIn, easing: MOTION_CURVES.enter }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        press.set(withTiming(0, { duration: MOTION_DURATIONS.pressOut, easing: MOTION_CURVES.enter }));
        onPressOut?.(event);
      }}
      style={[style, surface]}
    >
      {children}
    </AnimatedPressable>
  );
}
