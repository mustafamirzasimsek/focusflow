import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  cancelAnimation, ReduceMotion, type SharedValue, useAnimatedStyle, useSharedValue, withDelay, withTiming,
} from 'react-native-reanimated';
import { MOTION_CURVES, useMotionPreference } from '@/theme/motion';

/** Damga indikten hemen sonra çizgi soldan sağa çekilir; geri alınca sağdan sola silinir. */
export const STRIKE_DELAY_MS = 90;
const STRIKE_MS = 180;
const ERASE_MS = 120;
const THICKNESS = 1.5;

interface Line { x: number; y: number; width: number; before: number; total: number }

function Bar({ line, drawn, color }: { line: Line; drawn: SharedValue<number>; color: string }) {
  const shape = useAnimatedStyle(() => ({
    transform: [{ scaleX: Math.max(0, Math.min(1, (drawn.get() * line.total - line.before) / Math.max(1, line.width))) }],
  }), [line]);
  return <Animated.View style={[styles.bar, { left: line.x, top: line.y, width: line.width, backgroundColor: color }, shape]} />;
}

/** Biten işin üstünü çizen yazı. Çizgi birden belirmez, satır satır çekilir. */
export function StrikeText({ children, done, color, motionActive = true, style, numberOfLines }: {
  children: string;
  done: boolean;
  color: string;
  motionActive?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const { reducedMotion } = useMotionPreference();
  const drawn = useSharedValue(done ? 1 : 0);
  const before = useRef(done);
  useEffect(() => {
    if (before.current === done) return;
    before.current = done;
    cancelAnimation(drawn);
    if (!motionActive || reducedMotion) { drawn.set(done ? 1 : 0); return; }
    drawn.set(done
      ? withDelay(STRIKE_DELAY_MS, withTiming(1, { duration: STRIKE_MS, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }))
      : withTiming(0, { duration: ERASE_MS, easing: MOTION_CURVES.exit, reduceMotion: ReduceMotion.Never }));
  }, [done, drawn, motionActive, reducedMotion]);

  const [lines, setLines] = useState<Line[]>([]);
  const stroke = useAnimatedStyle(() => (Platform.OS === 'web' ? { backgroundSize: `${drawn.get() * 100}% ${THICKNESS}px` } as object : {}));

  if (Platform.OS === 'web') {
    return (
      <Text numberOfLines={numberOfLines} style={[style, { color }]}>
        <Animated.Text style={[WEB_STROKE, stroke]}>{children}</Animated.Text>
      </Text>
    );
  }
  return (
    <View style={styles.wrap}>
      <Text
        numberOfLines={numberOfLines}
        accessibilityState={{ checked: done }}
        onTextLayout={({ nativeEvent }) => {
          const total = nativeEvent.lines.reduce((sum, line) => sum + line.width, 0);
          let passed = 0;
          setLines(nativeEvent.lines.map((line) => {
            const place = { x: line.x, y: line.y + line.ascender - line.xHeight / 2 - THICKNESS / 2, width: line.width, before: passed, total };
            passed += line.width;
            return place;
          }));
        }}
        style={[style, { color }]}
      >
        {children}
      </Text>
      {lines.map((line, index) => <Bar key={index} line={line} drawn={drawn} color={color} />)}
    </View>
  );
}

/** Tarayıcıda çizgi yazının arka planıdır; birden çok satırda sırayla ilerler. */
const WEB_STROKE = {
  backgroundImage: 'linear-gradient(currentColor, currentColor)',
  backgroundRepeat: 'no-repeat',
  backgroundPosition: '0% 56%',
} as object;

const styles = StyleSheet.create({
  wrap: { flexShrink: 1, minWidth: 0 },
  bar: { position: 'absolute', height: THICKNESS, borderRadius: THICKNESS / 2, transformOrigin: 'left center' },
});
