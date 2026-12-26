import { ultraSurface } from '@/theme/ultraMaterial';
import React, { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  ReduceMotion,
  cancelAnimation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { UltraRole } from '@/theme/ultraMaterial';
import { sceneDepth } from '@/theme/sceneDepth';
import { useAppTheme } from '@/theme/ThemeContext';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';

/** Keep dialogs mounted through the exit, even on browsers where Modal has no native animation. */
export function useDialogMotion(open: boolean, treatment: 'standard' | 'settings' = 'standard',
  /** Pencere kurulur ama açılışı bekler (uçan kadranın yeri bulunana kadar). */
  waiting = false) {
  const { reducedMotion } = useMotionPreference();
  const [retained, setRetained] = useState(open);
  const progress = useSharedValue(reducedMotion ? Number(open) : 0);
  const settingsTreatment = treatment === 'settings';
  const version = useRef(0);
  const finishExit = useCallback((generation: number) => {
    if (version.current === generation) setRetained(false);
  }, []);
  if (open && !retained) setRetained(true);
  if (reducedMotion && !open && retained) setRetained(false);

  useEffect(() => {
    if (waiting) return;
    const generation = ++version.current;
    cancelAnimation(progress);
    if (reducedMotion) {
      progress.set(Number(open));
      return;
    }
    progress.set(withTiming(Number(open), {
      duration: open ? (settingsTreatment ? 420 : MOTION_DURATIONS.reveal)
        : (settingsTreatment ? 200 : MOTION_DURATIONS.dismiss),
      easing: open ? MOTION_CURVES.glide : MOTION_CURVES.exit,
      reduceMotion: ReduceMotion.Never,
    }, (finished) => {
      if (finished && !open) scheduleOnRN(finishExit, generation);
    }));
  }, [finishExit, open, progress, reducedMotion, settingsTreatment, waiting]);

  useAnimatedReaction(() => progress.get(), (value, before) => {
    if (before !== null && value !== before) sceneDepth.set(value);
  });

  const scrim = useAnimatedStyle(() => ({ opacity: reducedMotion ? 1 : progress.get() }));
  const panel = useAnimatedStyle(() => {
    const value = reducedMotion ? 1 : progress.get();
    return {
      opacity: interpolate(value, [0, 0.3, 1], [0, 1, 1]),
      // Ayarlar, basılan dişlinin durduğu köşeden büyür ve oraya çekilir.
      ...(settingsTreatment ? { transformOrigin: '88% 2%' } : {}),
      transform: [
        { translateY: interpolate(value, [0, 1], [settingsTreatment ? 0 : 18, 0]) },
        { scale: interpolate(value, [0, 1], [settingsTreatment ? 0.93 : 0.986, 1]) },
      ],
    };
  });
  // Yüzey önce kapanır, yazılar sonra gelir; çıkarken önce yazılar söner. Alttaki ekranın yazısıyla üst üste binmez.
  const content = useAnimatedStyle(() => ({ opacity: reducedMotion ? 1 : interpolate(progress.get(), [0, 0.3, 0.85, 1], [0, 0, 1, 1]) }));
  return { mounted: open || (retained && !reducedMotion), panel, content, scrim, reducedMotion };
}

/** Reveal a new content layer without disturbing surrounding layout or navigation. */
export function MotionReveal({ children, delay = 0, duration = MOTION_DURATIONS.reveal, travel = 10, from = 0.55, gone = false, style, ultraRole }: {
  children: ReactNode;
  delay?: number;
  duration?: number;
  travel?: number;
  /** Başlangıç görünürlüğü. Gecikmeli gelen içerik 0'dan başlar. */
  from?: number;
  /** Yüzeyinden önce çekilir; altındaki ekranın yazılarıyla üst üste binmez. */
  gone?: boolean;
  style?: StyleProp<ViewStyle>;
  ultraRole?: UltraRole;
}) {
  const { reducedMotion } = useMotionPreference();
  const { palette } = useAppTheme();
  const progress = useSharedValue(reducedMotion ? 1 : 0);
  useEffect(() => {
    cancelAnimation(progress);
    if (reducedMotion) {
      progress.set(1);
      return;
    }
    progress.set(0);
    const reveal = withTiming(1, { duration, easing: MOTION_CURVES.glide });
    progress.set(delay > 0 ? withDelay(delay, reveal) : reveal);
    return () => cancelAnimation(progress);
  }, [delay, duration, progress, reducedMotion]);
  const away = useSharedValue(0);
  useEffect(() => { away.set(gone ? withTiming(1, { duration: MOTION_DURATIONS.instant, easing: MOTION_CURVES.enter }) : 0); }, [away, gone]);
  const motion = useAnimatedStyle(() => ({
    opacity: reducedMotion ? 1 : interpolate(progress.get(), [0, 1], [from, 1]) * (1 - away.get()),
    transform: [{ translateY: reducedMotion ? 0 : travel * (1 - progress.get()) }],
  }));
  return <Animated.View {...(ultraRole ? ultraSurface(palette.mode, ultraRole) : {})} style={[style, motion]}>{children}</Animated.View>;
}
