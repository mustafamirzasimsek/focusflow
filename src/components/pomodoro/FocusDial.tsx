import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Ps2SegmentDial } from '@/components/icons/RetroIcons';
import { MOTION_CURVES, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { DIAL_SEGMENTS, litSegments, nextDialStep } from '@/utils/dialSteps';

const STEP_MS = 20;
const SWEEP_MS = 680;
const TRAIL = [1, 0.52, 0.24] as const;
const DEGREES = 360 / DIAL_SEGMENTS;

/** Başlat'a basınca kadranı bir tur dolaşan ışık. Dilimlere oturarak ilerler, bir kez çalışır. */
function IgnitionSweep({ size, color, running }: { size: number; color: string; running: boolean }) {
  const { reducedMotion } = useMotionPreference();
  const lap = useSharedValue(1);
  const before = useRef(running);
  useEffect(() => {
    const started = running && !before.current;
    before.current = running;
    cancelAnimation(lap);
    if (!started || reducedMotion) {
      lap.set(1);
      return;
    }
    lap.set(0);
    lap.set(withTiming(1, { duration: SWEEP_MS, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }));
  }, [lap, reducedMotion, running]);

  const orbit = useAnimatedStyle(() => {
    const value = lap.get();
    return {
      opacity: interpolate(value, [0, 0.06, 0.8, 1], [0, 1, 1, 0]),
      transform: [{ rotate: `${Math.round(value * DIAL_SEGMENTS) * DEGREES}deg` }],
    };
  });
  const unit = size / 200;
  const bar = { width: 5.4 * unit, height: 16 * unit, top: (17 - 8) * unit, backgroundColor: color };
  return (
    <Animated.View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, orbit]}>
      {TRAIL.map((opacity, index) => (
        <View key={opacity} style={[StyleSheet.absoluteFill, styles.spoke, { transform: [{ rotate: `${-index * DEGREES}deg` }] }]}>
          <View style={[styles.bar, bar, { opacity }]} />
        </View>
      ))}
    </Animated.View>
  );
}

type DialLook = Omit<React.ComponentProps<typeof Ps2SegmentDial>, 'progressRatio' | 'size' | 'precisionFinish'>;

/** 24 dilimli kadran: Başlat'ta bir tur ışık, sıfırlama ve süre değişiminde dilim dilim geçiş. */
export function FocusDial({ size, progressRatio, running, ...look }: DialLook & {
  size: number;
  progressRatio: number;
  running: boolean;
}) {
  const { reducedMotion } = useMotionPreference();
  const { palette } = useAppTheme();
  // Kadran yalnızca dilim değişince yeniden çizilir; kronometre saniyede yirmi kez yenilenir.
  const finish = useMemo(() => ({ rim: palette.bevelOutline, tickEdge: palette.bevelLight, dark: palette.isDark }),
    [palette.bevelLight, palette.bevelOutline, palette.isDark]);
  const target = litSegments(progressRatio);
  const [shown, setShown] = useState(target);
  if (shown !== target && (reducedMotion || Math.abs(shown - target) === 1)) setShown(target);

  useEffect(() => {
    if (shown === target) return;
    const timer = setTimeout(() => setShown((current) => nextDialStep(current, target)), STEP_MS);
    return () => clearTimeout(timer);
  }, [shown, target]);

  return (
    <View style={{ width: size, height: size }}>
      <Ps2SegmentDial {...look} precisionFinish={finish} size={size} progressRatio={shown / DIAL_SEGMENTS} />
      <IgnitionSweep size={size} color={look.activeColor} running={running} />
    </View>
  );
}

const styles = StyleSheet.create({
  spoke: { alignItems: 'center' },
  bar: { position: 'absolute', borderRadius: 1.5 },
});
