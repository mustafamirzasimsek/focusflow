import React, { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Extrapolation,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';

/**
 * Açılır bölüm: içeriği ölçer, yüksekliği birlikte açar ve kapatır; alttaki öğeler sıçramaz.
 * Tam açıkken yükseklik serbesttir, içerik sonradan büyüyebilir.
 *
 * `animateHeight={false}`: satırları zaten bir liste geçişi taşıyorsa (yerel uygulamadaki görev
 * listesi) yalnızca içerik belirir, yüksekliği liste geçişi yönetir.
 */
export function Collapsible({ open, children, style, animateHeight = true, appear = false, onClosed }: {
  open: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  animateHeight?: boolean;
  /** İlk kez kurulurken de açılarak gelir; listeye yeni eklenen satır için. */
  appear?: boolean;
  onClosed?: () => void;
}) {
  const { reducedMotion } = useMotionPreference();
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  if (!open && mounted && reducedMotion) setMounted(false);

  const progress = useSharedValue(open && (!appear || reducedMotion) ? 1 : 0);
  const contentHeight = useSharedValue(0);
  const generation = useRef(0);
  const wanted = useRef(open);

  const finishClose = useCallback((run: number) => {
    if (generation.current !== run) return;
    setMounted(false);
    onClosed?.();
  }, [onClosed]);

  const animateTo = useCallback((target: 0 | 1) => {
    const run = ++generation.current;
    cancelAnimation(progress);
    progress.set(withTiming(target, {
      duration: target ? MOTION_DURATIONS.expand : MOTION_DURATIONS.collapse,
      easing: target ? MOTION_CURVES.glide : MOTION_CURVES.move,
      reduceMotion: ReduceMotion.Never,
    }, (finished) => {
      if (finished && target === 0) scheduleOnRN(finishClose, run);
    }));
  }, [finishClose, progress]);

  useEffect(() => {
    if (wanted.current === open) return;
    wanted.current = open;
    if (reducedMotion) {
      generation.current += 1;
      cancelAnimation(progress);
      progress.set(open ? 1 : 0);
      if (!open) contentHeight.set(0);
      return;
    }
    if (!open) {
      animateTo(0);
      return;
    }
    // İlk açılışta yükseklik henüz bilinmiyor; açılış ölçüm gelince başlar.
    if (contentHeight.get() > 0) animateTo(1);
  }, [animateTo, contentHeight, open, progress, reducedMotion]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.height;
    if (measured <= 0) return;
    const first = contentHeight.get() === 0;
    contentHeight.set(measured);
    if (first && wanted.current && !reducedMotion && progress.get() < 1) animateTo(1);
  }, [animateTo, contentHeight, progress, reducedMotion]);

  useEffect(() => {
    if (!mounted) contentHeight.set(0);
  }, [contentHeight, mounted]);

  const frame = useAnimatedStyle(() => {
    const value = progress.get();
    return { height: reducedMotion || !animateHeight || value >= 1 ? 'auto' : contentHeight.get() * value };
  }, [animateHeight, reducedMotion]);
  const content = useAnimatedStyle(() => {
    const value = reducedMotion ? 1 : progress.get();
    return {
      opacity: interpolate(value, [0, 0.35, 1], [0, 0.45, 1], Extrapolation.CLAMP),
      transform: [{ translateY: (1 - value) * -8 }],
    };
  }, [reducedMotion]);

  if (!mounted) return null;
  return (
    <Animated.View
      style={[styles.frame, frame]}
      pointerEvents={open ? 'auto' : 'none'}
      aria-hidden={!open || undefined}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
    >
      <View onLayout={handleLayout} style={styles.content}>
        <Animated.View style={[style, content]}>{children}</Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Web'de 'clip': içindeki alan odaklanınca tarayıcı bu kutuyu kaydıramaz.
  frame: { width: '100%', overflow: (Platform.OS === 'web' ? 'clip' : 'hidden') as 'hidden' },
  content: { width: '100%', flexShrink: 0 },
});
