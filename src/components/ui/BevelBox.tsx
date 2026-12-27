import { OpticalTrial } from '@/theme/OpticalTrial';
import { ultraSurface } from '@/theme/ultraMaterial';
import { useTourAnchor } from '@/components/onboarding/tourAnchor';
import { playNativeUiTap } from '@/utils/soundEffects';
import { PRESS_AT_ONCE, withOwnSound } from '@/utils/uiTapPolicy';
import React, { useEffect, useRef } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { MOTION_CURVES, MOTION_DURATIONS, MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { lightLayer, useMaterial } from '@/theme/material';
import { ColorBlend } from '@/components/ui/ColorBlend';
import { useAppTheme } from '@/theme/ThemeContext';
import { darken } from '@/theme/surfaceRecipes';
import { insetRadius, type Palette, RADIUS } from '@/theme/tokens';
import { CANDY_LIGHT } from '@/theme/openAir/gel';
import { isOpenAir } from '@/types/todo';
import { leanDegrees, pressPoint } from '@/utils/pressPoint';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Camda parmağın altında toplanan ışığın çapı. */
const GLOW = 132;
const GLOW_LIGHT = lightLayer('radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.5) 0%, rgba(255, 255, 255, 0.16) 38%, rgba(255, 255, 255, 0) 70%)');

export type BevelBoxVariant = 'raised' | 'inset' | 'flat' | 'elevated';

export interface BevelBoxProps {
  children: React.ReactNode;
  variant?: BevelBoxVariant;
  backgroundColor?: string;
  style?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
}

/** Gövde parçası: kalkık kart, gömülü oyuk ya da düz yüzey. Işık ve gölge temanın malzemesinden gelir. */
export function BevelBox({
  children,
  variant = 'raised',
  backgroundColor,
  style,
  innerStyle,
}: BevelBoxProps) {
  const { palette } = useAppTheme();
  const material = useMaterial();
  const depth = variant === 'flat' ? null : variant === 'inset' ? material.well : material.card;
  const fill = backgroundColor
    ?? (variant === 'elevated' ? palette.surfaceElevated : variant === 'inset' ? palette.bgSecondary : palette.surface);
  return (
    <View {...ultraSurface(palette.mode, variant === 'inset' ? 'recessed' : variant === 'elevated' ? 'modal' : 'card')}
      style={[styles.outer, depth, { backgroundColor: fill, borderColor: palette.borderSubtle }, style]}>
      <View style={[styles.inner, innerStyle]}>{children}</View>
    </View>
  );
}

export interface BevelButtonProps extends Omit<PressableProps, 'style'> {
  children: React.ReactNode;
  variant?: 'raised' | 'flat' | 'elevated';
  backgroundColor?: string;
  pressedBackgroundColor?: string;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  active?: boolean;
  tourAnchor?: import('@/components/onboarding/guidedTour').TourAnchorId;
  /** Tuşun yaptığı işin kendi sesi var; genel tuş sesi üstüne binmez. */
  ownSound?: boolean;
  /** Değişince eski renk `BLEND_MS` boyunca söner. Tema değişiminde aynı kalır, o zaman renk beklemez. */
  blendKey?: string;
}

/**
 * Uygulamanın tuşu. Mat temada altından kenarı görünen kalıp bir tuştur: basınca kenarına gömülür ve gerçek
 * bir tuş gibi basılan tarafa hafifçe yatar. Camda kenar yoktur; tuş parmağın altında hafifçe küçülür ve ışık
 * parmağın değdiği yerde toplanır. Hareket bütünüyle UI iş parçacığındadır.
 */
export function BevelButton({
  children,
  variant = 'raised',
  backgroundColor,
  pressedBackgroundColor,
  style,
  contentStyle,
  active = false,
  tourAnchor,
  ownSound = false,
  blendKey,
  disabled,
  onPressIn,
  onPressOut,
  onPress,
  ...rest
}: BevelButtonProps) {
  const { palette, settings } = useAppTheme();
  const material = useMaterial();
  const { reducedMotion } = useMotionPreference();
  const tourRef = useTourAnchor(tourAnchor);
  const press = useSharedValue(0);
  const lean = useSharedValue(0);
  const touchX = useSharedValue(0);
  const touchY = useSharedValue(0);
  const glow = useSharedValue(0);
  const measured = useRef(0);

  useEffect(() => {
    if (disabled) press.set(0);
  }, [disabled, press]);

  const accent = isAccentFill(palette, backgroundColor);
  const neutral = isNeutralFill(palette, backgroundColor);
  const restFill = backgroundColor ?? (variant === 'elevated' ? palette.surfaceElevated : palette.surface);
  const heldFill = pressedBackgroundColor ?? (accent ? palette.brand.primaryPressed : palette.surfacePressed);
  const lip = material.lip;
  const travel = Math.max(0, lip - 1);

  const face = useAnimatedStyle(() => {
    const held = active ? Math.max(1, press.get()) : press.get();
    if (reducedMotion) return { transform: [{ translateY: active ? travel : 0 }, { scale: 1 }] };
    return { transform: [
      { translateY: travel * held }, { scale: 1 - (travel ? 0 : 0.035) * press.get() }, { rotateZ: `${lean.get() * press.get()}deg` },
    ] };
  }, [active, reducedMotion, travel]);
  const held = useAnimatedStyle(() => ({ opacity: active ? 1 : Math.min(1, Math.max(0, press.get())) }), [active]);

  const spot = useAnimatedStyle(() => ({
    opacity: glow.get(),
    transform: [{ translateX: touchX.get() - GLOW / 2 }, { translateY: touchY.get() - GLOW / 2 }, { scale: 0.6 + 0.4 * glow.get() }],
  }));

  const handlePressIn: PressableProps['onPressIn'] = (event) => {
    if (!disabled && !reducedMotion) {
      const at = pressPoint(event, measured.current);
      lean.set(travel ? leanDegrees(at.side, at.width, 1.3, 1.6) : 0);
      if (!lip && at.width > 0) {
        touchX.set(at.x || at.width / 2);
        touchY.set(at.y);
        glow.set(withTiming(1, { duration: MOTION_DURATIONS.instant, easing: MOTION_CURVES.enter }));
      }
    }
    if (!disabled) press.set(withTiming(1, { duration: MOTION_DURATIONS.pressIn, easing: MOTION_CURVES.enter }));
    onPressIn?.(event);
  };
  const handlePressOut: PressableProps['onPressOut'] = (event) => {
    press.set(reducedMotion
      ? withTiming(0, { duration: MOTION_DURATIONS.pressOut, easing: MOTION_CURVES.enter })
      : withSpring(0, { ...MOTION_SPRINGS.tactile, reduceMotion: ReduceMotion.Never }));
    if (!lip) glow.set(withTiming(0, { duration: MOTION_DURATIONS.reveal, easing: MOTION_CURVES.move }));
    onPressOut?.(event);
  };

  const opticalKind = rest.testID === 'focus-primary-control' || tourAnchor === 'task-add'
    ? 'action' : tourAnchor === 'search' || tourAnchor === 'settings' ? 'utility' : null;
  const opticalId = rest.testID ?? (opticalKind ? `butino-optical-${tourAnchor}` : undefined);
  // Açık Hava'da ana renk dışındaki dolu tuş şekerdir; suyun mavisini değil kendi ışığını yansıtır.
  const raised = accent ? material.accent : neutral ? material.key : isOpenAir(palette.mode) && !palette.isDark ? CANDY_LIGHT : material.accent;
  const edge = accent || !neutral ? darken(restFill, 0.2) : palette.borderSubtle;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      {...PRESS_AT_ONCE}
      testID={opticalId}
      {...withOwnSound(ownSound, neutral || accent || isOpenAir(palette.mode)
        ? ultraSurface(palette.mode, rest.testID === 'focus-primary-control' || rest.testID === 'ultra-add-task' ? 'hero-pill' : 'pill', accent)
        : {})}
      ref={tourAnchor ? tourRef : undefined}
      disabled={disabled}
      onPress={onPress ? (event) => { if (!ownSound) playNativeUiTap(settings.soundEnabled); onPress(event); } : undefined}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onLayout={Platform.OS === 'web' ? rest.onLayout : (event) => { measured.current = event.nativeEvent.layout.width; rest.onLayout?.(event); }}
      style={[styles.outer, lip
        ? { backgroundColor: neutral && !accent ? palette.bevelDark : darken(restFill, 0.42), borderColor: edge }
        : [raised, { backgroundColor: restFill, borderColor: edge }], style]}
    >
      {opticalKind && <OpticalTrial kind={opticalKind} tint={restFill} dark={palette.isDark} triggerId={opticalId} disabled={disabled ?? false} />}
      <Animated.View style={[styles.face, lip ? [{ backgroundColor: restFill, marginBottom: lip }, raised] : null, contentStyle, face]}>
        {blendKey !== undefined && <ColorBlend blendKey={blendKey} color={restFill} style={styles.blend} />}
        <Animated.View pointerEvents="none" style={[styles.held, { backgroundColor: heldFill }, held]} />
        {lip || reducedMotion ? null : <Animated.View pointerEvents="none" style={[styles.glow, GLOW_LIGHT, spot]} />}
        {children}
      </Animated.View>
    </AnimatedPressable>
  );
}

function isAccentFill(palette: Palette, fill: string | undefined): boolean {
  return fill !== undefined && (fill === palette.brand.primary || fill === palette.primary);
}

function isNeutralFill(palette: Palette, fill: string | undefined): boolean {
  return !fill || [palette.surface, palette.surfaceElevated, palette.surfaceSecondary, palette.surfaceAlt,
    palette.bgSecondary, palette.brand.primarySoft, palette.dangerSoft, palette.successSoft].includes(fill);
}

const styles = StyleSheet.create({
  outer: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  inner: { borderRadius: insetRadius('md', 1) },
  face: { borderRadius: insetRadius('md', 1), overflow: 'hidden' },
  // Web'de konumlu katman, konumsuz simgenin üstüne çizilir; tuşun yüzeyi her zaman simgenin altında kalır.
  held: { ...StyleSheet.absoluteFill, zIndex: -1, borderRadius: insetRadius('md', 1) },
  blend: { zIndex: -1, borderRadius: insetRadius('md', 1) },
  glow: { position: 'absolute', left: 0, top: 0, width: GLOW, height: GLOW, zIndex: -1 },
});
