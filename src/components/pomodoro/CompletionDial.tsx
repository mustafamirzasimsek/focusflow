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
import Svg, { Path } from 'react-native-svg';
import { CheckPixelIcon } from '@/components/icons/RetroIcons';
import { MOTION_CURVES, MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { isUltraTheme } from '@/types/todo';
import { DIAL_SEGMENTS } from '@/utils/dialSteps';
import { LightTrail, prismTrail, SegmentDial, spectrum } from './SegmentDial';

const START_MS = 180;
const STEP_MS = 25;
const BURST_MS = 620;
const PRISM_BURST_MS = 1150;
const DEGREES = 360 / DIAL_SEGMENTS;

/** Prizmadan çıkan ışınlar: her dilimin önünde, dışarı doğru incelen kendi renginde bir ışın. */
const Rays = React.memo(function Rays({ size, colors }: { size: number; colors: readonly string[] }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 400 400">
      {colors.map((color, index) => (
        <React.Fragment key={color}>
          <Path d="M196.4 104L198.6 26L201.4 26L203.6 104Z" fill={color} opacity={0.5}
            transform={`rotate(${index * DEGREES}, 200, 200)`} />
          <Path d="M198.6 104L199.6 4L200.4 4L201.4 104Z" fill={color} opacity={0.9}
            transform={`rotate(${index * DEGREES}, 200, 200)`} />
        </React.Fragment>
      ))}
    </Svg>
  );
});

/**
 * Biten turun anı. Kadran sayaçtaki gibi dolu başlar; ışık son bir tur atar, geçtiği dilimler tamamlandı
 * rengine döner, tur kapanınca onay işareti damga gibi iner. Ultra'da o anda ışık renklerine ayrılıp dağılır.
 */
export function CompletionDial({ size }: { size: number }) {
  const { palette } = useAppTheme();
  const { reducedMotion } = useMotionPreference();
  const prism = isUltraTheme(palette.mode);
  const [step, setStep] = useState(0);
  const passed = reducedMotion ? DIAL_SEGMENTS : step;
  const full = passed >= DIAL_SEGMENTS;
  const stamp = useSharedValue(0);
  const burst = useSharedValue(0);
  const { idle } = palette.display;
  const { isDark, success } = palette;
  const before = palette.brand.primary;
  const colors = useMemo(() => ({
    lit: prism ? spectrum(isDark)
      : Array.from({ length: DIAL_SEGMENTS }, (_, index) => index < passed ? success : before),
    idle, light: '#FFFFFF', dark: isDark,
  }), [before, idle, isDark, passed, prism, success]);
  const trail = useMemo(() => prism ? prismTrail(isDark) : ['#FFFFFF', success], [isDark, prism, success]);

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
  const flare = useAnimatedStyle(() => ({
    opacity: interpolate(burst.get(), [0, 0.05, 0.35, 1], [0, prism ? 1 : 0.85, prism ? 0.8 : 0.6, 0]),
    transform: [
      { scale: prism ? 0.72 + burst.get() * 0.5 : 1 + burst.get() * 0.34 },
      { rotate: `${prism ? burst.get() * 9 : 0}deg` },
    ],
  }), [prism]);
  const core = size * 0.56;
  const spread = size * 2;

  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      {full && !reducedMotion && (
        <Animated.View pointerEvents="none" style={[
          prism ? { position: 'absolute', left: -size / 2, top: -size / 2, width: spread, height: spread } : StyleSheet.absoluteFill,
          flare,
        ]}>
          {prism ? <Rays size={spread} colors={colors.lit} />
            : <SegmentDial size={size} lit={DIAL_SEGMENTS} wound={0} colors={colors} />}
        </Animated.View>
      )}
      <SegmentDial size={size} lit={DIAL_SEGMENTS} wound={0} cut={prism} colors={colors} />
      {step > 0 && !full && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${step * DEGREES}deg` }] }]}>
          <LightTrail size={size} colors={trail} long={prism} />
        </View>
      )}
      <View style={styles.center}>
        <Animated.View style={[{ width: core, height: core, borderRadius: core / 2, backgroundColor: prism ? (isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.7)') : palette.successSoft }, styles.core, face]} />
        <Animated.View style={[styles.mark, mark]}>
          <CheckPixelIcon size={Math.round(size * 0.3)} color={prism ? palette.ink : success} />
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
