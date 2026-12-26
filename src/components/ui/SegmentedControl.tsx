import React, { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  interpolate,
  interpolateColor,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { MOTION_CURVES, MOTION_DURATIONS, MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, insetRadius, MIN_TOUCH_TARGET, RADIUS } from '@/theme/tokens';
import { triggerSelectHaptic } from '@/utils/haptics';
import { useStableCallback } from '@/utils/useStableCallback';

export interface Segment<Id extends string> {
  id: Id;
  label: string;
  accessibilityLabel?: string;
  /** Yazının sağında duran sayı veya rozet. */
  trailing?: ReactNode;
  ref?: React.Ref<React.ComponentRef<typeof View>>;
}

function SegmentLabel({ index, position, label }: { index: number; position: SharedValue<number>; label: string }) {
  const { palette } = useAppTheme();
  const rest = palette.inkMuted;
  const chosen = palette.ink;
  // Yazı rengi kayan kapsülü izler; seçim atlamaz, kapsül üstünden geçerken aydınlanır.
  const color = useAnimatedStyle(() => ({
    color: interpolateColor(Math.max(0, 1 - Math.abs(position.get() - index)), [0, 1], [rest, chosen]),
  }), [chosen, index, rest]);
  return (
    <Animated.Text numberOfLines={1} style={[styles.label, { fontFamily: FONTS.uiBold }, color]}>{label}</Animated.Text>
  );
}

/** Kapsül parmağın altındayken ucun ötesine en çok bu kadar bölme esner. */
const STRETCH = 0.16;
/** Dokunuş anında okunur, çizim sırasında değil. */
const sinceStart = () => performance.now();

/**
 * Liste durumu, Pomodoro/Kronometre ve süre türü için tek bölmeli anahtar. Basılabilir ya da kapsülü
 * parmakla kaydırılabilir: kapsül parmağı birebir izler, bırakılınca parmağın hızıyla en yakın bölmeye oturur.
 */
export function SegmentedControl<Id extends string>({ items, value, onChange, role = 'button', slim = false, trackRef, testID, accessibilityLabel }: {
  items: readonly Segment<Id>[];
  value: Id;
  onChange: (id: Id) => void;
  role?: 'button' | 'tab';
  /** İkinci derece anahtar: daha ince görünür, dokunma alanı aynı kalır. */
  slim?: boolean;
  trackRef?: React.Ref<React.ComponentRef<typeof View>>;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const { palette, settings } = useAppTheme();
  const material = useMaterial();
  const { reducedMotion } = useMotionPreference();
  const count = items.length;
  const selectedIndex = Math.max(0, items.findIndex((item) => item.id === value));
  const position = useSharedValue(selectedIndex);
  const width = useSharedValue(0);
  const press = useSharedValue(0);
  const dragFrom = useSharedValue(0);
  const dragging = useSharedValue(false);
  const over = useSharedValue(selectedIndex);
  // Kaydırma bitince tarayıcı aynı parmaktan bir de dokunuş üretir; o dokunuş seçimi değiştirmez.
  const draggedAt = useRef(-1000);

  const detent = useStableCallback(() => { void triggerSelectHaptic(settings.hapticsEnabled); });
  const hold = useStableCallback(() => { draggedAt.current = sinceStart(); });
  const settle = useStableCallback((index: number) => {
    draggedAt.current = sinceStart();
    const item = items[index];
    if (item && item.id !== value) onChange(item.id);
  });
  const choose = (id: Id) => { if (sinceStart() - draggedAt.current > 120) onChange(id); };

  const slide = useMemo(() => Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onStart((event) => {
      cancelAnimation(position);
      dragging.set(true);
      dragFrom.set(position.get() - event.translationX / Math.max(1, width.get() / count));
      over.set(Math.round(position.get()));
      press.set(withTiming(1, { duration: MOTION_DURATIONS.pressIn, easing: MOTION_CURVES.enter }));
      scheduleOnRN(hold);
    })
    .onUpdate((event) => {
      const raw = dragFrom.get() + event.translationX / Math.max(1, width.get() / count);
      const inside = Math.max(0, Math.min(count - 1, raw));
      const past = raw - inside;
      position.set(inside + Math.sign(past) * STRETCH * (1 - Math.exp(-Math.abs(past) / 0.5)));
      const under = Math.round(inside);
      if (under === over.get()) return;
      over.set(under);
      scheduleOnRN(detent);
    })
    .onFinalize((event) => {
      if (!dragging.get()) return;
      dragging.set(false);
      press.set(withTiming(0, { duration: MOTION_DURATIONS.pressOut, easing: MOTION_CURVES.enter }));
      const speed = event.velocityX / Math.max(1, width.get() / count);
      const target = Math.max(0, Math.min(count - 1, Math.round(position.get() + Math.max(-0.45, Math.min(0.45, speed * 0.09)))));
      position.set(reducedMotion ? target
        : withSpring(target, { ...MOTION_SPRINGS.snappy, velocity: Math.max(-9, Math.min(9, speed)), reduceMotion: ReduceMotion.Never }));
      scheduleOnRN(settle, target);
    }), [count, detent, dragFrom, dragging, hold, over, position, press, reducedMotion, settle, width]);

  useEffect(() => {
    if (dragging.get()) return;
    position.set(reducedMotion ? selectedIndex
      : withSpring(selectedIndex, { ...MOTION_SPRINGS.snappy, reduceMotion: ReduceMotion.Never }));
  }, [dragging, position, reducedMotion, selectedIndex]);

  const thumb = useAnimatedStyle(() => {
    const segment = width.get() / count;
    const at = position.get();
    // Yolun ortasında hafifçe uzar, yerine otururken eski boyuna döner.
    const travel = Math.min(0.5, Math.abs(at - Math.round(at)));
    return {
      opacity: segment > 0 ? 1 : 0,
      width: segment,
      transform: [
        { translateX: at * segment },
        { scaleX: reducedMotion ? 1 : 1 + travel * 0.1 },
        { scaleY: reducedMotion ? 1 : interpolate(press.get(), [0, 1], [1, 0.95]) - travel * 0.08 },
      ],
    };
  }, [count, reducedMotion]);

  return (
    <View
      testID={testID}
      accessibilityRole={role === 'tab' ? 'tablist' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[styles.outer, slim ? styles.bare : [material.well, { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle }]]}
    >
      {slim && <View pointerEvents="none" style={[styles.plate, material.well, { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle }]} />}
      <GestureDetector gesture={slide} touchAction="pan-y">
      <View
        ref={trackRef}
        collapsable={false}
        style={styles.track}
        onLayout={(event: LayoutChangeEvent) => { width.set(event.nativeEvent.layout.width); }}
      >
        <Animated.View
          pointerEvents="none"
          style={[styles.thumb, slim && styles.slimThumb, material.thumb, { backgroundColor: palette.surfaceElevated }, thumb]}
        />
        {items.map((item, index) => {
          const selected = index === selectedIndex;
          return (
            <Pressable
              key={item.id}
              ref={item.ref}
              accessibilityRole={role}
              accessibilityState={{ selected }}
              // Web, accessibilityState'i taşımaz: sekme "seçili", düğme "basılı" der.
              aria-selected={role === 'tab' ? selected : undefined}
              aria-pressed={role === 'button' ? selected : undefined}
              accessibilityLabel={item.accessibilityLabel}
              onPress={() => choose(item.id)}
              onPressIn={() => { if (selected) press.set(withTiming(1, { duration: MOTION_DURATIONS.pressIn, easing: MOTION_CURVES.enter })); }}
              onPressOut={() => { press.set(withTiming(0, { duration: MOTION_DURATIONS.pressOut, easing: MOTION_CURVES.enter })); }}
              style={styles.item}
            >
              <SegmentLabel index={index} position={position} label={item.label} />
              {item.trailing}
            </Pressable>
          );
        })}
      </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  // Dikey boşluk düğmelerin içindedir: kapsül küçük görünür, dokunma alanı bütün yüksekliktir.
  outer: { borderWidth: 1, borderRadius: RADIUS.md, paddingHorizontal: 3 },
  bare: { borderColor: 'transparent' },
  plate: { position: 'absolute', left: -1, right: -1, top: 3, bottom: 3, borderWidth: 1, borderRadius: RADIUS.md },
  slimThumb: { top: 7, bottom: 7 },
  track: { flexDirection: 'row', position: 'relative', minHeight: MIN_TOUCH_TARGET, overflow: 'hidden' },
  thumb: { position: 'absolute', top: 3, bottom: 3, left: 0, borderRadius: insetRadius('md', 4) },
  item: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 3,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  label: { flexShrink: 1, textAlign: 'center', fontSize: 13, letterSpacing: 0.1, fontWeight: '700' },
});
