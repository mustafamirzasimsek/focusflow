import React, { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { ColorBlend } from '@/components/ui/ColorBlend';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { isOpenAir } from '@/types/todo';
import { CANDY_LIGHT, useGel } from '@/theme/openAir/gel';
import { FONTS, insetRadius, MIN_TOUCH_TARGET, RADIUS } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface SelectChipProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  selected: boolean;
  /** Seçiliyken yazı rengi; palette.text tonlarından biri. */
  accent?: string;
  accentSoft?: string;
  accentBorder?: string;
  restBackground?: string;
  restColor?: string;
  dotColor?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Yazı değişince (25 dk → 5 dk) basamak gibi döner. */
  rolls?: boolean;
  /** Seçili rengin anlamı değişince eski renk söner. */
  blendKey?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  ref?: React.Ref<React.ComponentRef<typeof Pressable>>;
}

/** Yerinde değişen çip yazısı: eskisi yukarı çıkar, yenisi alttan gelir. */
function RollingLabel({ label, style }: { label: string; style: React.ComponentProps<typeof Animated.Text>['style'] }) {
  const { reducedMotion } = useMotionPreference();
  const [face, setFace] = useState({ label, previous: '', turn: 0 });
  if (face.label !== label) setFace({ label, previous: face.label, turn: face.turn + 1 });
  const { previous, turn } = face;
  const settled = useSharedValue(turn);
  useEffect(() => {
    settled.set(reducedMotion ? turn : withTiming(turn, { duration: MOTION_DURATIONS.roll, easing: MOTION_CURVES.glide, reduceMotion: ReduceMotion.Never }));
  }, [reducedMotion, settled, turn]);
  const incoming = useAnimatedStyle(() => {
    const left = reducedMotion ? 0 : Math.max(0, Math.min(1, turn - settled.get()));
    return { opacity: 1 - left, transform: [{ translateY: left * 14 }] };
  }, [reducedMotion, turn]);
  const outgoing = useAnimatedStyle(() => {
    const left = reducedMotion ? 0 : Math.max(0, Math.min(1, turn - settled.get()));
    return { opacity: left * left, transform: [{ translateY: (left - 1) * 14 }] };
  }, [reducedMotion, turn]);
  return (
    <View style={styles.window}>
      <Animated.View style={incoming}><Animated.Text numberOfLines={1} style={style}>{label}</Animated.Text></Animated.View>
      {previous !== '' ? (
        <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.leaving, outgoing]}>
          <Animated.Text numberOfLines={1} style={style}>{previous}</Animated.Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

/**
 * Filtre, süre, kategori ve takvim seçimlerinin ortak çipi. Yazı ağırlığı seçimle değişmez;
 * çip genişliği aynı kalır ve yanındaki çipler yerinden oynamaz.
 */
export function SelectChip({
  label, selected, accent, accentSoft, accentBorder, restBackground, restColor, dotColor, leading, trailing, rolls = false, blendKey,
  style, textStyle, disabled, onPressIn, onPressOut, ref, ...rest
}: SelectChipProps) {
  const { palette } = useAppTheme();
  const gel = useGel();
  const material = useMaterial();
  const { reducedMotion } = useMotionPreference();
  const on = useSharedValue(selected ? 1 : 0);
  const press = useSharedValue(0);
  useEffect(() => {
    on.set(reducedMotion ? Number(selected) : withTiming(Number(selected), {
      duration: MOTION_DURATIONS.select, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never,
    }));
  }, [on, reducedMotion, selected]);

  // Açık Hava'da seçili çip, içi dolu bir jeldir: rengi kenarınki, yazısı ana tuşunki.
  const air = isOpenAir(palette.mode);
  const flavor = accentBorder === undefined || accentBorder === palette.brand.primaryBorder ? palette.brand.primary : accentBorder;
  const candy = gel.candy(flavor);
  const ink = air ? candy?.ink ?? palette.brand.onPrimary : accent ?? (palette.isDark ? palette.brand.primaryMuted : palette.text.primary);
  const soft = accentSoft ?? palette.brand.primarySoft;
  const edge = candy?.edge ?? accentBorder ?? palette.brand.primaryBorder;
  const restBg = restBackground ?? palette.surface;
  const restInk = restColor ?? palette.inkMuted;
  const pressedBg = palette.surfaceInteractive;
  const restEdge = palette.borderSubtle;

  const surface = useAnimatedStyle(() => {
    const chosen = on.get();
    const held = press.get() * (1 - chosen);
    return {
      backgroundColor: held > 0
        ? interpolateColor(held, [0, 1], [restBg, pressedBg])
        : interpolateColor(chosen, [0, 1], [restBg, soft]),
      borderColor: interpolateColor(chosen, [0, 1], [restEdge, edge]),
      transform: [{ scale: reducedMotion ? 1 : 1 - 0.035 * press.get() }],
    };
  }, [edge, pressedBg, reducedMotion, restBg, restEdge, soft]);
  const text = useAnimatedStyle(() => ({
    color: interpolateColor(on.get(), [0, 1], [restInk, ink]),
  }), [ink, restInk]);
  const lit = useAnimatedStyle(() => ({ opacity: on.get() }));
  const dot = useAnimatedStyle(() => ({
    opacity: 0.72 + 0.28 * on.get(),
    transform: [{ scale: reducedMotion ? 1 : 1 + 0.34 * on.get() }],
  }), [reducedMotion]);

  // Web, accessibilityState'i taşımaz. Radyo "işaretli", düğme "basılı" der; bölüm açan çip yalnız açık mı kapalı mı söyler.
  const radio = rest.accessibilityRole === 'radio';
  const opensMore = rest['aria-expanded'] !== undefined;
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={radio ? { checked: selected } : { selected }}
      aria-checked={radio ? selected : undefined}
      aria-pressed={radio || opensMore ? undefined : selected}
      {...rest}
      ref={ref}
      disabled={disabled}
      onPressIn={(event) => {
        press.set(withTiming(1, { duration: MOTION_DURATIONS.pressIn, easing: MOTION_CURVES.enter }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        press.set(withTiming(0, { duration: MOTION_DURATIONS.pressOut, easing: MOTION_CURVES.enter }));
        onPressOut?.(event);
      }}
      style={[styles.chip, material.key, style, surface]}
    >
      {air && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.blend, candy ? CANDY_LIGHT : material.accent, { backgroundColor: candy?.face ?? flavor }, lit]} />}
      {blendKey !== undefined && selected && !air ? <ColorBlend blendKey={blendKey} color={soft} style={styles.blend} /> : null}
      {leading}
      {dotColor ? <Animated.View style={[styles.dot, gel.dot, { backgroundColor: gel.tint(dotColor) }, dot]} /> : null}
      {rolls ? <RollingLabel label={label} style={[styles.label, { fontFamily: FONTS.uiSemiBold }, textStyle, text]} />
        : <Animated.Text style={[styles.label, { fontFamily: FONTS.uiSemiBold }, textStyle, text]}>{label}</Animated.Text>}
      {trailing}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: RADIUS.md,
  },
  window: { flexShrink: 1, overflow: 'hidden' },
  leaving: { position: 'absolute', left: -20, right: -20, top: 0, alignItems: 'center' },
  blend: { zIndex: -1, borderRadius: insetRadius('md', 1) },
  dot: { width: 6, height: 6, borderRadius: 1.5 },
  label: { flexShrink: 1, fontSize: 13, letterSpacing: 0.1, fontWeight: '600' },
});
