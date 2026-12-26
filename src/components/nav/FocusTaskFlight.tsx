import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, interpolate, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { StampCheck } from '@/components/ui/StampCheck';
import { MOTION_CURVES, MOTION_DURATIONS } from '@/theme/motion';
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


/**
 * Kartın o anki görüntüsü (yalnız web). Başlık uçan yazıdadır; kopyada boş bırakılır ki iki başlık üst üste binmesin.
 */
export function copyCard(node: FlightNode | null, title: string): HTMLElement | null {
  if (Platform.OS !== 'web' || !(node instanceof HTMLElement)) return null;
  const copy = node.cloneNode(true) as HTMLElement;
  for (const box of copy.querySelectorAll<HTMLElement>('*')) {
    if (box.childElementCount === 0 && box.textContent === title) box.style.visibility = 'hidden';
    box.removeAttribute('id');
    box.removeAttribute('data-testid');
    box.removeAttribute('tabindex');
  }
  copy.removeAttribute('data-testid');
  Object.assign(copy.style, { position: 'absolute', inset: '0', margin: '0', background: 'none', borderColor: 'transparent', boxShadow: 'none', backdropFilter: 'none' });
  return copy;
}

export function FocusTaskFlight({ title, tint, source, destination, copy, onLand, onDone }: {
  title: string;
  /** Kartın ayrıntıları; kart kalkarken söner. */
  copy: HTMLElement | null;
  tint: string;
  source: FlightRect;
  destination: FlightRect | null;
  /** Kart satıra değdi; yolun kalan binde on beşi yalnız durulmadır. */
  onLand: () => void;
  onDone: () => void;
}) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const progress = useSharedValue(0);
  useEffect(() => {
    if (!destination) return;
    progress.set(withTiming(1, { duration: 420, easing: MOTION_CURVES.glide }, (done) => {
      if (done) scheduleOnRN(onDone);
    }));
    return () => cancelAnimation(progress);
  }, [destination, onDone, progress]);
  useAnimatedReaction(() => progress.get() > 0.985, (landed, before) => {
    if (landed && before === false) scheduleOnRN(onLand);
  });
  const details = useSharedValue(1);
  const detailBox = useRef<React.ComponentRef<typeof Animated.View>>(null);
  useLayoutEffect(() => {
    const box: unknown = detailBox.current;
    if (copy && box instanceof HTMLElement) box.replaceChildren(copy);
    details.set(withTiming(0, { duration: MOTION_DURATIONS.instant, easing: MOTION_CURVES.enter }));
    return () => cancelAnimation(details);
  }, [copy, details]);
  const leaving = useAnimatedStyle(() => ({ opacity: details.get() }));
  const frame = useAnimatedStyle(() => {
    const p = progress.get();
    const target = destination ?? source;
    const sx = target.w / source.w;
    const sy = target.h / source.h;
    return {
      opacity: 1,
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
      <Animated.View ref={detailBox} style={[StyleSheet.absoluteFill, leaving]} />
    </Animated.View>
    <Animated.View style={[styles.caption, { left: landed.x, top: landed.y, width: landed.w, height: landed.h }, caption]}>
      <View style={[styles.dot, { backgroundColor: tint }]} />
      <Text style={[styles.eyebrow, { color: palette.inkMuted }]}>{t('ODAK GÖREVİ', 'FOCUS TASK')}</Text>
      <View style={styles.box}><StampCheck checked={false} size={24} /></View>
    </Animated.View>
    <Animated.View style={[styles.words, { left: source.x + CARD.left, top: source.y + CARD.middle - 10.5, width: landed.w - 84 }, label]}>
      <Text numberOfLines={1} style={[styles.title, { color: palette.ink }]}>{title}</Text>
    </Animated.View>
  </View>;
}

/** Görev kartında başlığın yeri: kenar çizgisi, kutu ve boşlukları. */
const CARD = { left: 53, middle: 24.5 };
/** Odak satırında başlığın yeri: nokta, boşluk ve üstündeki küçük yazı. */
const LANDED = { left: 26, fromMiddle: 9, scale: 0.9 };

const styles = StyleSheet.create({
  plane: { ...StyleSheet.absoluteFill, zIndex: 48 },
  frame: { position: 'absolute', borderRadius: RADIUS.md, borderWidth: 1, overflow: 'hidden' },
  edge: { position: 'absolute', left: 5, top: 11, bottom: 11, width: 3, borderRadius: 2 },
  caption: { position: 'absolute' },
  // Odak satırındaki onay kutusunun yeri; satır devralınca kutu birden belirmez.
  box: { position: 'absolute', right: 21, top: '50%', marginTop: -12 },
  dot: { position: 'absolute', left: 11, top: '50%', marginTop: -3.5, width: 7, height: 7, borderRadius: 1.5 },
  eyebrow: { position: 'absolute', left: LANDED.left, top: '50%', marginTop: -18.5, fontSize: 12, letterSpacing: 0.2, fontFamily: FONTS.uiSemiBold, fontWeight: '500' },
  words: { position: 'absolute', height: 21, justifyContent: 'center', transformOrigin: 'left center' },
  title: { fontSize: 15, lineHeight: 21, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
});
