import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { CheckPixelIcon } from '@/components/icons/RetroIcons';
import { MOTION_CURVES, MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { BeadRing, BEADS, BeadTrail } from '@/components/openAir/Beads';
import { Splash } from '@/components/openAir/Splash';
import { WaterGlobe } from '@/components/openAir/WaterGlobe';
import { isOpenAir, isUltraTheme } from '@/types/todo';
import { DIAL_SEGMENTS } from '@/utils/dialSteps';
import { AIR_CHECK, sealFace } from './DialFlight';
import { LightTrail, prismTrail, SegmentDial, spectrum } from './SegmentDial';

const START_MS = 180;
const STEP_MS = 25;
const BURST_MS = 620;
const PRISM_BURST_MS = 1150;
/** Onay işaretinin kadrana inişi. */
const STAMP_MS = 110;
const DEGREES = 360 / DIAL_SEGMENTS;

/** Prizmadan çıkan ışınlar: her dilimin önünde, dışarı doğru açılıp sönen kendi renginde bir ışın. */
const Rays = React.memo(function Rays({ size, colors }: { size: number; colors: readonly string[] }) {
  const id = `ray-${useId().replace(/[^a-z0-9]/gi, '')}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 400 400">
      <Defs>
        {colors.map((color, index) => (
          <LinearGradient key={color} id={`${id}-${index}`} x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={color} stopOpacity={0.95} />
            <Stop offset="0.45" stopColor={color} stopOpacity={0.42} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        ))}
      </Defs>
      {colors.map((color, index) => (
        <Path key={color} d="M195.6 104L190 6L210 6L204.4 104Z" fill={`url(#${id}-${index})`}
          transform={`rotate(${index * DEGREES}, 200, 200)`} />
      ))}
    </Svg>
  );
});

/**
 * Biten turun anı. Kadran sayaçtaki gibi dolu başlar; ışık son bir tur atar, geçtiği dilimler tamamlandı
 * rengine döner, tur kapanınca onay işareti damga gibi iner. Ultra'da o anda ışık renklerine ayrılıp dağılır.
 */
export function CompletionDial({ size, held = false, prompt = false, onSeal }: {
  size: number;
  /** Damganın indiği an. */
  onSeal?: () => void;
  /** Sayacın kadranı buraya uçarken bekler; konunca aynı yerden devam eder. */
  held?: boolean;
  /** Uçuştan sonra ışık beklemeden yola çıkar. */
  prompt?: boolean;
}) {
  const { palette } = useAppTheme();
  const { reducedMotion } = useMotionPreference();
  const prism = isUltraTheme(palette.mode);
  const air = isOpenAir(palette.mode);
  const [step, setStep] = useState(0);
  const passed = reducedMotion ? DIAL_SEGMENTS : step;
  const full = passed >= DIAL_SEGMENTS;
  const sealed = useRef(onSeal);
  useEffect(() => { sealed.current = onSeal; }, [onSeal]);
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
  const trail = useMemo(() => prism ? prismTrail(isDark) : [isDark ? '#FFFFFF' : '#35C78C', success], [isDark, prism, success]);

  useEffect(() => {
    if (full || held) return;
    const timer = setTimeout(() => setStep((current) => current + 1), step === 0 && !prompt ? START_MS : STEP_MS);
    return () => clearTimeout(timer);
  }, [full, held, prompt, step]);

  useEffect(() => {
    if (!full) return;
    if (reducedMotion) {
      stamp.set(1);
      sealed.current?.();
      return;
    }
    // Damga hızlanarak iner; ses, titreşim ve ışık değdiği anda gelir. Sonra bir an ezilip yerine oturur.
    const never = { reduceMotion: ReduceMotion.Never };
    stamp.set(withSequence(ReduceMotion.Never,
      withTiming(1, { duration: STAMP_MS, easing: MOTION_CURVES.exit, ...never }),
      withTiming(1.07, { duration: 45, easing: MOTION_CURVES.enter, ...never }),
      withSpring(1, { ...MOTION_SPRINGS.tactile, ...never })));
    burst.set(withDelay(STAMP_MS, withTiming(1, { duration: prism ? PRISM_BURST_MS : BURST_MS, easing: MOTION_CURVES.enter, ...never })));
    const contact = setTimeout(() => sealed.current?.(), STAMP_MS);
    return () => { clearTimeout(contact); cancelAnimation(stamp); cancelAnimation(burst); };
  }, [burst, full, prism, reducedMotion, stamp]);

  const mark = useAnimatedStyle(() => ({
    opacity: Math.min(1, stamp.get() * 1.5),
    transform: [{ scale: interpolate(stamp.get(), [0, 1], [2.1, 1]) }],
  }));
  const face = useAnimatedStyle(() => ({ opacity: Math.min(1, stamp.get()) }));
  const flare = useAnimatedStyle(() => ({
    opacity: interpolate(burst.get(), [0, 0.05, 0.35, 1], [0, prism ? 1 : 0.85, prism ? 0.8 : 0.6, 0]),
    transform: [{ scale: prism ? 0.72 + burst.get() * 0.5 : 1 + burst.get() * 0.34 }],
  }), [prism]);
  const core = size * 0.56;
  const spread = size * 2;

  if (air) {
    // Boşalan küre gün ışığıyla dolar; onay değdiği anda damlalar saçılır.
    return (
      <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, opacity: held ? 0 : 1 }}>
        <WaterGlobe size={size} level={passed > 0 ? 1 : 0.07} tone={passed > 0 ? 'done' : 'focus'} dark={palette.isDark} />
        <View style={StyleSheet.absoluteFill}>
          <BeadRing size={size} tones={Array.from({ length: DIAL_SEGMENTS }, (_, index) => index < passed ? BEADS.done : BEADS.lit)} />
        </View>
        {step > 0 && !full && (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${step * DEGREES}deg` }] }]}><BeadTrail size={size} /></View>
        )}
        {full && !reducedMotion && <Splash size={size} delay={STAMP_MS} />}
        <View style={styles.center}>
          <Animated.View style={[styles.mark, mark]}><CheckPixelIcon size={Math.round(size * 0.36)} color={AIR_CHECK} /></Animated.View>
        </View>
      </View>
    );
  }

  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, opacity: held ? 0 : 1 }}>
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
        <Animated.View style={[{ width: core, height: core, borderRadius: core / 2, backgroundColor: sealFace(palette, prism) }, styles.core, face]} />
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
