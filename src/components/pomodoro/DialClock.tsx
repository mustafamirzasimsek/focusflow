import React, { useEffect, useState, type ReactNode } from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { RollingText } from '@/components/ui/RollingText';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { DIAL_TEXT_MAX_SCALE } from '@/utils/dialSteps';
import { moveEase, REWIND_MS } from '@/utils/dialTurn';

/** Rakamlar `from` saniyesinden kurulu süreye akar. `id` değişince oynar. */
export interface ClockRewind { id: number; from: number }

const HELD_INK = 0.62;

/** Duraklatılınca rakamlar da kadranın ışığıyla birlikte bir ton çekilir. */
export function HeldInk({ held, children }: { held: boolean; children: ReactNode }) {
  const { reducedMotion } = useMotionPreference();
  const dim = useSharedValue(held ? HELD_INK : 1);
  useEffect(() => {
    const next = held ? HELD_INK : 1;
    dim.set(reducedMotion ? next : withTiming(next, { duration: MOTION_DURATIONS.fast, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }));
  }, [dim, held, reducedMotion]);
  const ink = useAnimatedStyle(() => ({ opacity: dim.get() }));
  return <Animated.View style={ink}>{children}</Animated.View>;
}

/**
 * Kadranın ortasındaki süre. Sıfırlayınca rakamlar bir anda değişmez; kolla aynı hızda geri kurulur.
 * Yalnız bu parça yeniden çizilir.
 */
export function DialClock({ seconds, rewind, held, still, ghost, format, compact, regular, style }: {
  seconds: number;
  rewind: ClockRewind | null;
  /** Duraklatılmış: rakamlar da kadranla birlikte bir ton çekilir. */
  held: boolean;
  still: boolean;
  ghost: boolean;
  format: (seconds: number) => string;
  /** Saatli gösterim daha küçük yazılır. */
  compact: { height: number; fontSize: number; letterSpacing?: number };
  regular: { height: number; fontSize: number; letterSpacing?: number };
  style: StyleProp<TextStyle>;
}) {
  const { reducedMotion } = useMotionPreference();
  const [run, setRun] = useState<{ id: number | undefined; from: number; to: number; shown: number | null }>({ id: rewind?.id, from: 0, to: 0, shown: null });
  if (rewind && rewind.id !== run.id) setRun({ id: rewind.id, from: rewind.from, to: seconds, shown: reducedMotion ? null : rewind.from });
  const rewinding = run.shown !== null;
  const { from, to } = run;

  useEffect(() => {
    if (!rewinding) return;
    let frame = 0;
    let started: number | undefined;
    const tick = (now: number) => {
      if (started === undefined) started = now;
      const time = (now - started) / REWIND_MS;
      setRun((state) => ({ ...state, shown: time >= 1 ? null : Math.round(from + (to - from) * moveEase(time)) }));
      if (time < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [from, rewinding, run.id, to]);

  const text = format(run.shown ?? seconds);
  const measure = text.length > 5 ? compact : regular;
  return (
    <HeldInk held={held}>
      <RollingText silent ghost={ghost} value={text} still={still || rewinding} height={measure.height} maxScale={DIAL_TEXT_MAX_SCALE}
        textStyle={[style, { fontSize: measure.fontSize }, measure.letterSpacing === undefined ? null : { letterSpacing: measure.letterSpacing }]} />
    </HeldInk>
  );
}
