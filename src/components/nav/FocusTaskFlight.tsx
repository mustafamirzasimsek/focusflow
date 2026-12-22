import React, { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MOTION_CURVES } from '@/theme/motion';
import { scheduleOnRN } from 'react-native-worklets';
import { TimerPixelIcon } from '@/components/icons/RetroIcons';
import { useI18n } from '@/i18n/useI18n';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, RADIUS } from '@/theme/tokens';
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
  const label = useAnimatedStyle(() => {
    const p = progress.get();
    const target = destination ?? source;
    return {
      opacity: interpolate(p, [0, .93, 1], [1, 1, .82]),
      transform: [
        { translateX: (target.x - source.x) * p },
        { translateY: (target.y + target.h / 2 - source.y - source.h / 2) * p },
        { scale: interpolate(p, [0, 1], [1, .97]) },
      ],
    };
  }, [destination, source]);

  const layout = { left: source.x, top: source.y, width: source.w, height: source.h };
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={styles.plane} testID="focus-task-flight">
    <Animated.View testID="focus-task-flight-shell" style={[
      styles.frame, layout, { backgroundColor: palette.surface, borderColor: palette.borderSubtle }, frame,
    ]}>
      <View style={[styles.edge, { backgroundColor: tint }]} />
    </Animated.View>
    <Animated.View style={[styles.caption, layout, label]}>
      <View style={[styles.icon, { backgroundColor: palette.primarySoft }]}><TimerPixelIcon size={13} color={palette.ink} /></View>
      <View style={styles.copy}>
        <Text style={[styles.eyebrow, { color: palette.inkMuted }]}>{t('ODAK GÖREVİ', 'FOCUS TASK')}</Text>
        <Text numberOfLines={1} style={[styles.title, { color: palette.ink }]}>{title}</Text>
      </View>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  plane: { ...StyleSheet.absoluteFill, zIndex: 48 },
  frame: { position: 'absolute', borderRadius: RADIUS.md, borderWidth: 1, overflow: 'hidden' },
  edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 },
  caption: { position: 'absolute', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, gap: 8, overflow: 'hidden' },
  icon: { width: 26, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  eyebrow: { fontSize: 9.5, letterSpacing: .5, fontFamily: FONTS.uiSemiBold },
  title: { fontSize: 13.5, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
});
