import React, { useEffect } from 'react';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useOpenAir } from '@/theme/openAir/useOpenAir';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';

/** Açılır bölümlerin tek işareti. Bölüm açılırken aynı sürede ters yüz olur. */
export function DisclosureGlyph({ open, color, size = 9 }: { open: boolean; color: string; size?: number }) {
  const { reducedMotion } = useMotionPreference();
  const air = useOpenAir();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.set(reducedMotion ? Number(open) : withTiming(Number(open), {
      duration: open ? MOTION_DURATIONS.expand : MOTION_DURATIONS.collapse,
      easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never,
    }));
  }, [open, reducedMotion, turn]);
  // Piksel ok döndürülünce ara karelerde dağılır; bunun yerine ekseninde çevrilir.
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 - 2 * turn.get() }] }));
  return (
    <Animated.View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={style}>
      <Svg width={size} height={size} viewBox="0 0 9 9">
        {air ? <Path d="M1.2 3l3.3 3.3L7.8 3" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
          : <Path d="M0 2h2v2h2v2h1V4h2V2h2v2H7v2H5v2H4V6H2V4H0z" fill={color} />}
      </Svg>
    </Animated.View>
  );
}
