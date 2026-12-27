import { useEffect, useMemo, useRef, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { ReduceMotion, type SharedValue, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { MOTION_CURVES, MOTION_DURATIONS, MOTION_SPRINGS } from '@/theme/motion';
import { useStableCallback } from '@/utils/useStableCallback';

/** Parmak kalktıktan sonra seçilen gün okunacak kadar ekranda kalır. */
const LINGER_MS = 1100;

export interface WeekScrub {
  /** Parmağın sütun olarak yeri; iki sütunun arasında kesirlidir. */
  at: SharedValue<number>;
  /** 0: hiçbir gün seçili değil, 1: parmak çubukların üstünde. */
  on: SharedValue<number>;
}

/** Çubukların üstünde gezinme: parmağın altındaki gün öne çıkar, bırakınca hafta geri gelir. */
export function useWeekScrub(columns: number, reducedMotion: boolean, onDay: () => void) {
  const [day, setDay] = useState<number | null>(null);
  const at = useSharedValue(columns - 1);
  const on = useSharedValue(0);
  const width = useSharedValue(0);
  const under = useSharedValue(-1);
  const rest = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(rest.current), []);

  const pick = useStableCallback((index: number) => {
    clearTimeout(rest.current);
    if (index !== day) onDay();
    setDay(index);
  });
  const release = useStableCallback(() => {
    clearTimeout(rest.current);
    rest.current = setTimeout(() => {
      setDay(null);
      under.set(-1);
      on.set(withTiming(0, { duration: MOTION_DURATIONS.reveal, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }));
    }, LINGER_MS);
  });

  const gesture = useMemo(() => {
    const column = (x: number) => {
      'worklet';
      return Math.max(0, Math.min(columns - 1, x / Math.max(1, width.get() / columns) - 0.5));
    };
    const show = (x: number, follow: boolean) => {
      'worklet';
      const place = column(x);
      const index = Math.round(place);
      const first = on.get() < 0.05;
      at.set(follow ? place : first || reducedMotion ? index
        : withSpring(index, { ...MOTION_SPRINGS.snappy, reduceMotion: ReduceMotion.Never }));
      on.set(reducedMotion ? 1 : withTiming(1, { duration: MOTION_DURATIONS.select, easing: MOTION_CURVES.enter, reduceMotion: ReduceMotion.Never }));
      if (index === under.get()) return;
      under.set(index);
      scheduleOnRN(pick, index);
    };
    const slide = Gesture.Pan()
      .activeOffsetX([-5, 5])
      .failOffsetY([-12, 12])
      .onStart((event) => { show(event.x, !reducedMotion); })
      .onUpdate((event) => { show(event.x, !reducedMotion); })
      .onFinalize((_event, success) => {
        if (under.get() < 0) return;
        // Parmak iki günün arasında kalktıysa ışık okunan güne oturur.
        if (success && !reducedMotion) at.set(withSpring(under.get(), { ...MOTION_SPRINGS.snappy, reduceMotion: ReduceMotion.Never }));
        scheduleOnRN(release);
      });
    const tap = Gesture.Tap().onEnd((event) => { show(event.x, false); scheduleOnRN(release); });
    return Gesture.Exclusive(slide, tap);
  }, [at, columns, on, pick, reducedMotion, release, under, width]);

  return { day, gesture, scrub: { at, on }, measure: (next: number) => { width.set(next); } };
}
