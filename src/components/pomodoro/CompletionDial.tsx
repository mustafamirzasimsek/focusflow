import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { CheckPixelIcon, Ps2SegmentDial } from '@/components/icons/RetroIcons';
import { MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { DIAL_SEGMENTS } from '@/utils/dialSteps';

const START_MS = 150;
const STEP_MS = 22;

/** Biten turun anı: odak kadranı dilim dilim tamamlanır, son dilimde onay işareti damga gibi iner. */
export function CompletionDial({ size }: { size: number }) {
  const { palette } = useAppTheme();
  const { reducedMotion } = useMotionPreference();
  const [step, setStep] = useState(0);
  const lit = reducedMotion ? DIAL_SEGMENTS : step;
  const full = lit >= DIAL_SEGMENTS;
  const stamp = useSharedValue(0);

  useEffect(() => {
    if (full) return;
    const timer = setTimeout(() => setStep((current) => current + 1), step === 0 ? START_MS : STEP_MS);
    return () => clearTimeout(timer);
  }, [full, step]);

  useEffect(() => {
    if (!full) return;
    if (reducedMotion) stamp.set(1);
    else stamp.set(withSpring(1, { ...MOTION_SPRINGS.tactile, reduceMotion: ReduceMotion.Never }));
    return () => cancelAnimation(stamp);
  }, [full, reducedMotion, stamp]);

  const mark = useAnimatedStyle(() => ({
    opacity: Math.min(1, stamp.get() * 1.5),
    transform: [{ scale: interpolate(stamp.get(), [0, 1], [2.1, 1]) }],
  }));
  const face = useAnimatedStyle(() => ({ opacity: Math.min(1, stamp.get()) }));
  const core = size * 0.56;

  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Ps2SegmentDial size={size} progressRatio={lit / DIAL_SEGMENTS} activeColor={palette.success} idleColor={palette.inkSubtle} />
      <View style={styles.center}>
        <Animated.View style={[{ width: core, height: core, borderRadius: core / 2, backgroundColor: palette.successSoft }, styles.core, face]} />
        <Animated.View style={[styles.mark, mark]}>
          <CheckPixelIcon size={Math.round(size * 0.34)} color={palette.success} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  core: { position: 'absolute' },
  mark: { alignItems: 'center', justifyContent: 'center' },
});
