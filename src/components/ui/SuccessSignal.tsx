import React, { useEffect, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { MOTION_CURVES, useMotionPreference } from '@/theme/motion';

/** A one-shot instrument pulse, not a state change or a repeating effect. */
export function SuccessSignal({ tint, children }: { tint: string; children: ReactNode }) {
  const { reducedMotion } = useMotionPreference();
  const ring = useSharedValue(1);
  const face = useSharedValue(1);

  useEffect(() => {
    ring.set(reducedMotion ? 1 : 0);
    face.set(reducedMotion ? 1 : 0.92);
    if (!reducedMotion) {
      ring.set(withTiming(1, { duration: 370, easing: MOTION_CURVES.enter }));
      face.set(withSequence(
        withTiming(1.065, { duration: 130, easing: MOTION_CURVES.enter }),
        withTiming(1, { duration: 150, easing: MOTION_CURVES.move }),
      ));
    }
    return () => { cancelAnimation(ring); cancelAnimation(face); };
  }, [face, reducedMotion, ring]);

  const ringMotion = useAnimatedStyle(() => ({
    opacity: reducedMotion ? 0 : interpolate(ring.get(), [0, 0.2, 1], [0, 0.45, 0]),
    transform: [{ scale: 1 + 0.22 * ring.get() }],
  }));
  const faceMotion = useAnimatedStyle(() => ({
    transform: [{ scale: reducedMotion ? 1 : face.get() }],
  }));

  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View aria-hidden style={[styles.ring, { borderColor: tint }, ringMotion]} />
      <Animated.View style={faceMotion}>{children}</Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderWidth: 1, borderRadius: 16 },
});
