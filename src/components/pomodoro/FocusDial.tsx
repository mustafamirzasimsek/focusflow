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
import { WIND_UP_MS, windUpTime } from '@/utils/dialTurn';
import { LightTrail, prismTrail, SegmentDial, spectrum } from './SegmentDial';

const STEP_MS = 20;
const SWEEP_MS = 680;
const PRISM_SWEEP_MS = 1050;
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
  return (
    <Animated.View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, orbit]}>
      <LightTrail size={size} colors={colors} long={prism} />
    </Animated.View>
  );
}

/** Ultra: oda kısılınca ışık kadranda toplanır ve seans ilerledikçe güçlenir. */
function PrismPool({ running, progress, color, strength }: { running: boolean; progress: number; color: string; strength: number }) {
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
      lightLayer(`radial-gradient(circle at 50% 50%, ${withAlpha(color, strength)} 0%, ${withAlpha(color, strength * 0.4)} 42%, ${withAlpha(color, 0)} 70%)`),
      style,
    ]} />
  );
}

/** Sayaç kadranı: Başlat'ta bir tur ışık, sıfırlama ve süre değişiminde dilim dilim geçiş. */
export const FocusDial = React.memo(function FocusDial({ size, progressRatio, running, wound = 0, windingUp = false, activeColor }: {
  size: number;
  progressRatio: number;
  running: boolean;
  /** Kurulu süre, dilim olarak. Sayaç işlerken 0 verilir. */
  wound?: number;
  /** Açılıştaki ilk kurulum: dilimler kolun hızına uyar. */
  windingUp?: boolean;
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
  const sweep = useMemo(() => prism ? prismTrail(isDark) : [activeColor], [activeColor, isDark, prism]);
  const target = litSegments(progressRatio);
  const [shown, setShown] = useState(target);
  if (shown !== target && (reducedMotion || Math.abs(shown - target) === 1)) setShown(target);
  const [armed, setArmed] = useState(wound);
  if (armed !== wound && (reducedMotion || (!windingUp && Math.abs(armed - wound) === 1))) setArmed(wound);

  useEffect(() => {
    if (shown === target && armed === wound) return;
    const next = nextDialStep(armed, wound);
    const pause = windingUp && wound > 0
      ? WIND_UP_MS * (windUpTime(next / wound) - windUpTime(armed / wound)) : STEP_MS;
    const timer = setTimeout(() => {
      setShown((current) => nextDialStep(current, target));
      setArmed(next);
    }, pause);
    return () => clearTimeout(timer);
  }, [armed, shown, target, windingUp, wound]);

  return (
    <View style={{ width: size, height: size }}>
      {prism && <PrismPool running={running} progress={shown / DIAL_SEGMENTS} color={palette.primary} strength={isDark ? 0.34 : 0.17} />}
      <SegmentDial size={size} lit={shown} wound={armed} cut={prism} colors={colors} />
      <IgnitionSweep size={size} colors={sweep} running={running} prism={prism} />
    </View>
  );
});
