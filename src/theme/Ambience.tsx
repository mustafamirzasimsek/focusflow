import React, { useEffect, useLayoutEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, type SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useAppData } from '@/context/AppDataContext';
import { AMBIENCE_ALPHA, ambienceLayers, sunPosition, ultraRoom } from './ambienceField';
import { finishOf, lightLayer } from './material';
import { MOTION_CURVES, useMotionPreference } from './motion';
import { World } from './openAir/World';
import { useAppTheme } from './ThemeContext';
import { PALETTES } from './tokens';

const HIDDEN = {
  pointerEvents: 'none', 'aria-hidden': true, accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;
const REFRESH_MS = 5 * 60 * 1000;

const readHour = () => {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
};

/** Saat, uygulama açıkken beş dakikada bir ve uygulamaya dönüldüğünde okunur. */
function useHour(): number {
  const [hour, setHour] = useState(readHour);
  useEffect(() => {
    const read = () => setHour(readHour());
    const timer = setInterval(read, REFRESH_MS);
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') read(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, []);
  return hour;
}

/** Ultra: oda ışığı saate göre değişir; odak başlayınca kısılır, kadran öne çıkar. */
function UltraRoom({ dark, bg }: { dark: boolean; bg: string }) {
  const hour = useHour();
  const { isRunning } = useAppData();
  const { reducedMotion } = useMotionPreference();
  const quiet = useSharedValue(isRunning ? 1 : 0);
  const sun = sunPosition(hour);

  useEffect(() => {
    const next = isRunning ? 1 : 0;
    quiet.set(reducedMotion ? next : withTiming(next, {
      duration: isRunning ? 1400 : 700, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never,
    }));
  }, [isRunning, quiet, reducedMotion]);

  // Cam kenarları da ışığı aynı yönden alır.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const root = document.documentElement;
    root.style.setProperty('--ulg-sun', `${Math.round(135 + ((sun - 14) / 72) * 90)}deg`);
    return () => { root.style.removeProperty('--ulg-sun'); };
  }, [sun]);

  const shade = useAnimatedStyle(() => ({ opacity: quiet.get() * (dark ? 0.52 : 0.42) }));
  return (
    <View {...HIDDEN} testID="ulg-canvas" style={[StyleSheet.absoluteFill, { backgroundColor: bg }]}>
      <View style={[StyleSheet.absoluteFill, lightLayer(ultraRoom(hour, dark))]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: bg }, shade]} />
    </View>
  );
}

function OpenAirWorld({ dark, progress }: { dark: boolean; progress?: SharedValue<number> }) {
  return <World dark={dark} hour={useHour()} progress={progress} />;
}

/** Bütün sekmelerin arkasındaki ortak zemin. Mat görünümde zemin düzdür. `progress` sekmelerin yeridir. */
export function Ambience({ progress }: { progress?: SharedValue<number> }) {
  const { palette, settings } = useAppTheme();
  const finish = finishOf(palette.mode, settings.liquidGlass);
  if (finish === 'matte') return null;
  if (finish === 'air') return <OpenAirWorld dark={palette.isDark} progress={progress} />;
  const bg = PALETTES[palette.mode].bg;
  if (finish === 'ultra') return <UltraRoom dark={palette.isDark} bg={bg} />;
  const alpha = AMBIENCE_ALPHA.glass[palette.isDark ? 'dark' : 'light'];
  return (
    <View {...HIDDEN} testID="butino-ambience" style={[
      StyleSheet.absoluteFill, { backgroundColor: bg },
      lightLayer(ambienceLayers(palette.ambient, palette.isDark, alpha)),
    ]} />
  );
}
