import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';

const ROOM = 400;

/**
 * Yerinde değişen kısa yazı: eskisi yukarı çıkar, yenisi alttan gelir. `fit` verilirse kutu yeni yazının
 * genişliğine birlikte kayar; yanındaki simge sıçramaz.
 */
export function RollLabel({ text, textStyle, height, maxScale, fit = false, quick = false, align = 'center', style }: {
  text: string;
  textStyle?: StyleProp<TextStyle>;
  height: number;
  /** Sabit boyutlu bir kabın içindeyse yazının büyüyebileceği sınır. */
  maxScale?: number;
  fit?: boolean;
  /** Parmağın altında değişen yazı: beklemeden döner. */
  quick?: boolean;
  align?: 'center' | 'flex-start';
  style?: StyleProp<ViewStyle>;
}) {
  const { reducedMotion } = useMotionPreference();
  const { fontScale } = useWindowDimensions();
  const tall = height * Math.min(fontScale, maxScale ?? fontScale);
  const [state, setState] = useState({ text, previous: '', turn: 0 });
  if (state.text !== text) setState({ text, previous: state.text, turn: state.turn + 1 });
  const { previous, turn } = state;
  const settled = useSharedValue(turn);
  useEffect(() => {
    settled.set(reducedMotion ? turn : withTiming(turn, { duration: quick ? MOTION_DURATIONS.fast : 300, easing: MOTION_CURVES.glide, reduceMotion: ReduceMotion.Never }));
  }, [quick, reducedMotion, settled, turn]);

  const width = useSharedValue(0);
  const [measured, setMeasured] = useState(false);
  const measure = (next: number) => {
    if (next <= 0) return;
    width.set(!measured || reducedMotion ? next : withTiming(next, { duration: 300, easing: MOTION_CURVES.glide, reduceMotion: ReduceMotion.Never }));
    if (!measured) setMeasured(true);
  };

  const incoming = useAnimatedStyle(() => {
    const left = reducedMotion ? 0 : Math.max(0, Math.min(1, turn - settled.get()));
    return { opacity: interpolate(left, [0, 0.7, 1], [1, 0.25, 0]), transform: [{ translateY: left * tall * 0.7 }] };
  }, [reducedMotion, tall, turn]);
  const outgoing = useAnimatedStyle(() => {
    const left = reducedMotion ? 0 : Math.max(0, Math.min(1, turn - settled.get()));
    return { opacity: interpolate(left, [0, 0.45, 1], [0, 0, 1]), transform: [{ translateY: -(1 - left) * tall * 0.7 }] };
  }, [reducedMotion, tall, turn]);
  const box = useAnimatedStyle(() => (measured ? { width: width.get() } : {}), [measured]);
  const line = [textStyle, { lineHeight: height }];

  if (!fit) {
    return (
      <View style={[{ height: tall, alignItems: align, overflow: 'hidden' }, style]}>
        <Animated.View style={incoming}><Text maxFontSizeMultiplier={maxScale} numberOfLines={1} style={line}>{text}</Text></Animated.View>
        {previous !== '' ? (
          <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.over, { alignItems: align }, outgoing]}>
            <Text maxFontSizeMultiplier={maxScale} numberOfLines={1} style={line}>{previous}</Text>
          </Animated.View>
        ) : null}
      </View>
    );
  }
  return (
    <Animated.View style={[{ height: tall }, box, style]}>
      {measured ? null : <Text maxFontSizeMultiplier={maxScale} aria-hidden style={[line, styles.sizer]}>{text}</Text>}
      {/* Yazı yalnız üstten ve alttan kesilir; kutu genişlerken son harfi yarım görünmez. */}
      <View style={[styles.room, { height: tall }]}>
        <Animated.View style={incoming}>
          <Text maxFontSizeMultiplier={maxScale} onLayout={(event) => measure(event.nativeEvent.layout.width)} style={line}>{text}</Text>
        </Animated.View>
        {previous !== '' ? (
          <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.over, styles.start, outgoing]}>
            <Text maxFontSizeMultiplier={maxScale} style={line}>{previous}</Text>
          </Animated.View>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  over: { position: 'absolute', left: 0, right: 0, top: 0 },
  start: { alignItems: 'flex-start' },
  room: { position: 'absolute', left: 0, top: 0, width: ROOM, alignItems: 'flex-start', overflow: 'hidden' },
  sizer: { opacity: 0 },
});
