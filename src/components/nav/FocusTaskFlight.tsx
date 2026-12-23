import React, { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MOTION_CURVES } from '@/theme/motion';
import { scheduleOnRN } from 'react-native-worklets';
import { useI18n } from '@/i18n/useI18n';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, PALETTES, RADIUS } from '@/theme/tokens';
import type { FlightRect } from './focusFlightGeometry';

export type FlightNode = React.ComponentRef<typeof View>;

export function readFlightRect(node: FlightNode | null, done: (rect: FlightRect | null) => void) {
  if (!node) return done(null);
  if (Platform.OS === 'web' && node instanceof HTMLElement) {
    const box = node.getBoundingClientRect();
    done({ x: box.left, y: box.top, w: box.width, h: box.height });
    return;
  }
  node.measureInWindow((x, y, w, h) => done({ x, y, w, h }));
}


export function FocusTaskFlight({ title, tint, source, destination, onDone }: {
  title: string;
  tint: string;
  source: FlightRect;
  destination: FlightRect | null;
  onDone: () => void;
}) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const progress = useSharedValue(0);
  useEffect(() => {
    if (!destination) return;
    progress.set(withTiming(1, { duration: 265, easing: MOTION_CURVES.enter }, (done) => {
      if (done) scheduleOnRN(onDone);
    }));
    return () => cancelAnimation(progress);
  }, [destination, onDone, progress]);
  const frame = useAnimatedStyle(() => {
    const p = progress.get();
    const target = destination ?? source;
    const sx = target.w / source.w;
    const sy = target.h / source.h;
    return {
      opacity: interpolate(p, [0, .91, 1], [1, 1, .82]),
      transform: [
        { translateX: (target.x + target.w / 2 - source.x - source.w / 2) * p },
        { translateY: (target.y + target.h / 2 - source.y - source.h / 2) * p },
        { scaleX: interpolate(p, [0, 1], [1, sx]) },
        { scaleY: interpolate(p, [0, 1], [1, sy]) },
      ],
    };
  }, [destination, source]);
  // Yazı, karttaki yerinden kalkar ve odak satırındaki yerine oturur; arada başka bir düzene sıçramaz.
  const label = useAnimatedStyle(() => {
    const p = progress.get();
    const target = destination ?? source;
    return {
      transform: [
        { translateX: (target.x + LANDED.left - source.x - CARD.left) * p },
        { translateY: (target.y + target.h / 2 + LANDED.fromMiddle - source.y - CARD.middle) * p },
        { scale: interpolate(p, [0, 1], [1, LANDED.scale]) },
      ],
    };
  }, [destination, source]);
  const caption = useAnimatedStyle(() => ({ opacity: interpolate(progress.get(), [0, .55, 1], [0, 0, 1]) }));
  const edge = useAnimatedStyle(() => ({ opacity: interpolate(progress.get(), [0, .4], [1, 0], 'clamp') }));

  const layout = { left: source.x, top: source.y, width: source.w, height: source.h };
  const landed = destination ?? source;
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={styles.plane} testID="focus-task-flight">
    {/* Camda bile opaktır: altından geçtiği satırların yazısı görünmez. */}
    <Animated.View testID="focus-task-flight-shell" style={[
      styles.frame, layout, { backgroundColor: PALETTES[palette.mode].surface, borderColor: palette.borderSubtle }, frame,
    ]}>
      <Animated.View style={[styles.edge, { backgroundColor: tint }, edge]} />
    </Animated.View>
    <Animated.View style={[styles.caption, { left: landed.x, top: landed.y, width: landed.w, height: landed.h }, caption]}>
      <View style={[styles.dot, { backgroundColor: tint }]} />
      <Text style={[styles.eyebrow, { color: palette.inkMuted }]}>{t('ODAK GÖREVİ', 'FOCUS TASK')}</Text>
    </Animated.View>
    <Animated.View style={[styles.words, { left: source.x + CARD.left, top: source.y + CARD.middle - 10.5, width: landed.w - 84 }, label]}>
      <Text numberOfLines={1} style={[styles.title, { color: palette.ink }]}>{title}</Text>
    </Animated.View>
  </View>;
}

/** Görev kartında başlığın yeri: kenar çizgisi, kutu ve boşlukları. */
const CARD = { left: 53, middle: 24.5 };
/** Odak satırında başlığın yeri: nokta, boşluk ve üstündeki küçük yazı. */
const LANDED = { left: 26, fromMiddle: 8.5, scale: 0.9 };

const styles = StyleSheet.create({
  plane: { ...StyleSheet.absoluteFill, zIndex: 48 },
  frame: { position: 'absolute', borderRadius: RADIUS.md, borderWidth: 1, overflow: 'hidden' },
  edge: { position: 'absolute', left: 5, top: 11, bottom: 11, width: 3, borderRadius: 2 },
  caption: { position: 'absolute' },
  dot: { position: 'absolute', left: 11, top: '50%', marginTop: -3.5, width: 7, height: 7, borderRadius: 1.5 },
  eyebrow: { position: 'absolute', left: LANDED.left, top: '50%', marginTop: -18, fontSize: 11, letterSpacing: 0.4, fontFamily: FONTS.uiSemiBold, fontWeight: '500' },
  words: { position: 'absolute', height: 21, justifyContent: 'center', transformOrigin: 'left center' },
  title: { fontSize: 15, lineHeight: 21, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
});
