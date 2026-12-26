import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { beadLook, BEADS } from '@/components/openAir/Beads';
import { useOpenAir } from '@/theme/openAir/useOpenAir';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';

const HEIGHTS = [11, 15, 19, 23];
/** Açık Hava: her tur bir su damlasıdır. */
const DROP = 14;

function Tower({ air, height, lit, delay, activeColor, idleColor, surfaceColor, highlightColor }: {
  air: boolean; height: number; lit: boolean; delay: number; activeColor: string; idleColor: string; surfaceColor: string; highlightColor: string;
}) {
  const { reducedMotion } = useMotionPreference();
  const level = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    const next = lit ? 1 : 0;
    if (level.get() === next) return;
    level.set(reducedMotion ? next : withDelay(delay, withTiming(next, {
      duration: MOTION_DURATIONS.slow, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never,
    })));
  }, [delay, level, lit, reducedMotion]);
  const fill = useAnimatedStyle(() => ({ transform: [{ translateY: height * (1 - level.get()) }] }), [height]);
  const drop = useAnimatedStyle(() => ({ opacity: level.get(), transform: [{ scale: 0.5 + 0.5 * level.get() }] }));
  if (air) {
    return (
      <View style={beadLook(DROP, null)}>
        <Animated.View style={[beadLook(DROP, BEADS.lit), drop]} />
      </View>
    );
  }
  return (
    <View style={[styles.tower, { height }]}>
      <View style={[styles.shell, { backgroundColor: surfaceColor, borderColor: idleColor }]} />
      <Animated.View style={[styles.fill, { backgroundColor: activeColor }, fill]}>
        <View style={[styles.shine, { backgroundColor: highlightColor }]} />
      </Animated.View>
    </View>
  );
}

/** Dört turluk döngü: biten tur kulesini alttan doldurur. */
export function CycleTowers({ completed, total, ...colors }: {
  completed: number; total: number; activeColor: string; idleColor: string; surfaceColor: string; highlightColor: string;
}) {
  const air = useOpenAir();
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.row, air && styles.airRow]}>
      {Array.from({ length: total }, (_, index) => (
        <Tower key={index} air={air} height={HEIGHTS[index % HEIGHTS.length]} lit={index < completed} delay={completed ? 0 : (total - 1 - index) * 40} {...colors} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: 26, flexDirection: 'row', alignItems: 'flex-end', gap: 3.4, paddingHorizontal: 1.4, paddingBottom: 0.4 },
  airRow: { alignItems: 'center', gap: 6 },
  tower: { width: 8.6, borderRadius: 1.8, overflow: 'hidden' },
  shell: { ...StyleSheet.absoluteFill, borderWidth: 1.2, borderRadius: 1.8, opacity: 0.55 },
  fill: { ...StyleSheet.absoluteFill, borderRadius: 1.8 },
  shine: { position: 'absolute', left: 1.8, top: 1.8, bottom: 1.8, width: 1.6, borderRadius: 0.8, opacity: 0.28 },
});
