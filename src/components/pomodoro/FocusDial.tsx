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
import { lightLayer } from '@/theme/material';
import { MOTION_CURVES, useMotionPreference } from '@/theme/motion';
import { withAlpha } from '@/theme/surfaceRecipes';
import { useAppTheme } from '@/theme/ThemeContext';
import { isUltraTheme } from '@/types/todo';
import { DIAL_SEGMENTS, litSegments, nextDialStep } from '@/utils/dialSteps';
import { SegmentDial, spectrum } from './SegmentDial';

const STEP_MS = 20;
const SWEEP_MS = 680;
const PRISM_SWEEP_MS = 1050;
const TRAIL = [1, 0.52, 0.24] as const;
const PRISM_TRAIL = [1, 0.86, 0.7, 0.54, 0.38, 0.22, 0.1] as const;
const DEGREES = 360 / DIAL_SEGMENTS;

/**
 * Başlat'a basınca kadranı bir tur dolaşan ışık. Dilimlere oturarak ilerler, bir kez çalışır.
 * Ultra'da beyaz ışık yolda renklerine ayrılır: kuyruk daha uzun ve renklidir.
 */
function IgnitionSweep({ size, colors, running, prism }: {
  size: number; colors: readonly string[]; running: boolean; prism: boolean;
}) {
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
    lap.set(withTiming(1, {
      duration: prism ? PRISM_SWEEP_MS : SWEEP_MS, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never,
    }));
  }, [lap, prism, reducedMotion, running]);

  const orbit = useAnimatedStyle(() => {
    const value = lap.get();
    return {
      opacity: interpolate(value, [0, 0.06, 0.8, 1], [0, 1, 1, 0]),
      transform: [{ rotate: `${prism ? value * 360 : Math.round(value * DIAL_SEGMENTS) * DEGREES}deg` }],
    };
  }, [prism]);
  const unit = size / 200;
  const bar = { width: 7 * unit, height: 17.5 * unit, top: 7.5 * unit };
  return (
    <Animated.View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, orbit]}>
      {(prism ? PRISM_TRAIL : TRAIL).map((opacity, index) => (
        <View key={opacity} style={[StyleSheet.absoluteFill, styles.spoke, { transform: [{ rotate: `${-index * DEGREES}deg` }] }]}>
          <View style={[styles.bar, bar, { opacity, backgroundColor: colors[Math.min(index, colors.length - 1)] }]} />
        </View>
      ))}
    </Animated.View>
  );
}

/** Ultra: oda kısılınca ışık kadranda toplanır ve seans ilerledikçe güçlenir. */
function PrismPool({ running, progress, color }: { running: boolean; progress: number; color: string }) {
  const { reducedMotion } = useMotionPreference();
  const level = useSharedValue(0);
  const target = running ? 0.5 + progress * 0.5 : 0;
  useEffect(() => {
    level.set(reducedMotion ? target : withTiming(target, { duration: 1400, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }));
  }, [level, reducedMotion, target]);
  const style = useAnimatedStyle(() => ({ opacity: level.get() }));
  return (
    <Animated.View pointerEvents="none" aria-hidden style={[
      StyleSheet.absoluteFill,
      lightLayer(`radial-gradient(circle at 50% 50%, ${withAlpha(color, 0.34)} 0%, ${withAlpha(color, 0.13)} 42%, ${withAlpha(color, 0)} 70%)`),
      style,
    ]} />
  );
}

/** Sayaç kadranı: Başlat'ta bir tur ışık, sıfırlama ve süre değişiminde dilim dilim geçiş. */
export const FocusDial = React.memo(function FocusDial({ size, progressRatio, running, wound = 0, activeColor }: {
  size: number;
  progressRatio: number;
  running: boolean;
  /** Kurulu süre, dilim olarak. Sayaç işlerken 0 verilir. */
  wound?: number;
  activeColor: string;
}) {
  const { reducedMotion } = useMotionPreference();
  const { palette } = useAppTheme();
  const prism = isUltraTheme(palette.mode);
  const { isDark } = palette;
  const { idle } = palette.display;
  // Kadran yalnızca dilim değişince yeniden çizilir; kronometre saniyede yirmi kez yenilenir.
  const colors = useMemo(() => ({
    lit: prism ? spectrum(isDark) : activeColor, idle, light: '#FFFFFF', dark: isDark,
  }), [activeColor, idle, isDark, prism]);
  const sweep = useMemo(() => prism ? ['#FFFFFF', ...[1, 4, 8, 12, 17, 22].map((at) => colors.lit[at])] : [activeColor],
    [activeColor, colors, prism]);
  const target = litSegments(progressRatio);
  const [shown, setShown] = useState(target);
  if (shown !== target && (reducedMotion || Math.abs(shown - target) === 1)) setShown(target);
  const [armed, setArmed] = useState(wound);
  if (armed !== wound && (reducedMotion || Math.abs(armed - wound) === 1)) setArmed(wound);

  useEffect(() => {
    if (shown === target && armed === wound) return;
    const timer = setTimeout(() => {
      setShown((current) => nextDialStep(current, target));
      setArmed((current) => nextDialStep(current, wound));
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [armed, shown, target, wound]);

  return (
    <View style={{ width: size, height: size }}>
      {prism && <PrismPool running={running} progress={shown / DIAL_SEGMENTS} color={palette.primary} />}
      <SegmentDial size={size} lit={shown} wound={armed} cut={prism} colors={colors} />
      <IgnitionSweep size={size} colors={sweep} running={running} prism={prism} />
    </View>
  );
});

const styles = StyleSheet.create({
  spoke: { alignItems: 'center' },
  bar: { position: 'absolute', borderRadius: 1.5 },
});
