import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { CheckPixelIcon } from '@/components/icons/RetroIcons';
import { MOTION_CURVES, MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { isUltraTheme } from '@/types/todo';
import { DIAL_SEGMENTS } from '@/utils/dialSteps';
import { SegmentDial, spectrum } from './SegmentDial';

const START_MS = 150;
const STEP_MS = 24;
const BURST_MS = 620;
const PRISM_BURST_MS = 980;

/**
 * Biten turun anı: kadran dilim dilim tamamlanır, son dilimde onay işareti damga gibi iner ve dilimler
 * bir kez dışarı parlar. Ultra'da parlama beyaz ışığın renklerine ayrılmasıdır.
 */
export function CompletionDial({ size }: { size: number }) {
  const { palette } = useAppTheme();
  const { reducedMotion } = useMotionPreference();
  const prism = isUltraTheme(palette.mode);
  const [step, setStep] = useState(0);
  const lit = reducedMotion ? DIAL_SEGMENTS : step;
  const full = lit >= DIAL_SEGMENTS;
  const stamp = useSharedValue(0);
  const burst = useSharedValue(0);
  const colors = useMemo(() => ({
    lit: prism ? spectrum(palette.isDark) : palette.success, idle: palette.inkSubtle, light: '#FFFFFF', dark: palette.isDark,
  }), [palette, prism]);

  useEffect(() => {
    if (full) return;
    const timer = setTimeout(() => setStep((current) => current + 1), step === 0 ? START_MS : STEP_MS);
    return () => clearTimeout(timer);
  }, [full, step]);

  useEffect(() => {
    if (!full) return;
    if (reducedMotion) stamp.set(1);
    else {
      stamp.set(withSpring(1, { ...MOTION_SPRINGS.tactile, reduceMotion: ReduceMotion.Never }));
      burst.set(withTiming(1, { duration: prism ? PRISM_BURST_MS : BURST_MS, easing: MOTION_CURVES.enter, reduceMotion: ReduceMotion.Never }));
    }
    return () => { cancelAnimation(stamp); cancelAnimation(burst); };
  }, [burst, full, prism, reducedMotion, stamp]);

  const mark = useAnimatedStyle(() => ({
    opacity: Math.min(1, stamp.get() * 1.5),
    transform: [{ scale: interpolate(stamp.get(), [0, 1], [2.1, 1]) }],
  }));
  const face = useAnimatedStyle(() => ({ opacity: Math.min(1, stamp.get()) }));
  const rays = useAnimatedStyle(() => ({
    opacity: interpolate(burst.get(), [0, 0.04, 0.3, 1], [0, 0.85, 0.6, 0]),
    transform: [{ scale: 1 + burst.get() * (prism ? 0.72 : 0.34) }, { rotate: `${prism ? burst.get() * 15 : 0}deg` }],
  }), [prism]);
  const core = size * 0.56;

  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, rays]}>
        <SegmentDial size={size} lit={DIAL_SEGMENTS} wound={0} cut={prism} colors={colors} />
      </Animated.View>
      <SegmentDial size={size} lit={lit} wound={0} cut={prism} colors={colors} />
      <View style={styles.center}>
        <Animated.View style={[{ width: core, height: core, borderRadius: core / 2, backgroundColor: prism ? (palette.isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.7)') : palette.successSoft }, styles.core, face]} />
        <Animated.View style={[styles.mark, mark]}>
          <CheckPixelIcon size={Math.round(size * 0.3)} color={prism ? palette.ink : palette.success} />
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
