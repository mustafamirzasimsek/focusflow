import { OpticalTrial } from '@/theme/OpticalTrial';
import { isUltraTheme } from '@/types/todo';
import { ultraSurface } from '@/theme/ultraMaterial';
import { useTourAnchor } from '@/components/onboarding/tourAnchor';
import { playNativeUiTap } from '@/utils/soundEffects';
import React, { useEffect } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { type Palette, RADIUS } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type BevelBoxVariant = 'raised' | 'inset' | 'flat' | 'elevated';

export interface BevelBoxProps {
  children: React.ReactNode;
  variant?: BevelBoxVariant;
  backgroundColor?: string;
  style?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
}

const SURFACE_TOKEN_KEYS = [
  'surface',
  'surfaceElevated',
  'surfaceSecondary',
  'bgSecondary',
  'surfaceAlt',
  'bg',
  'surfaceInteractive',
  'surfacePressed',
  'primarySoft',
] as const;

function resolveAnimatedColorPair(
  explicitColor: string | undefined,
  currentPalette: Palette,
  lightPalette: Palette,
  darkPalette: Palette,
  fallbackLight: string,
  fallbackDark: string
): [string, string] | null {
  if (!explicitColor) {
    return [fallbackLight, fallbackDark];
  }
  for (const key of SURFACE_TOKEN_KEYS) {
    if (explicitColor === currentPalette[key]) {
      return [lightPalette[key], darkPalette[key]];
    }
  }
  return null;
}

/**
 * Graphite Premium, Sıcak Fildişi ve Pro koleksiyon temaları için rafine donanım kapsayıcısı.
 * Desteklenen varyantlar: raised (varsayılan), inset, flat, elevated.
 */
export function BevelBox({
  children,
  variant = 'raised',
  backgroundColor,
  style,
  innerStyle,
}: BevelBoxProps) {
  const { palette, lightPalette, darkPalette, themeProgress } = useAppTheme();

  const defaultLightBg =
    variant === 'elevated'
      ? lightPalette.surfaceElevated
      : variant === 'inset'
      ? lightPalette.bgSecondary
      : lightPalette.surface;
  const defaultDarkBg =
    variant === 'elevated'
      ? darkPalette.surfaceElevated
      : variant === 'inset'
      ? darkPalette.bgSecondary
      : darkPalette.surface;

  const bgPair = resolveAnimatedColorPair(
    backgroundColor,
    palette,
    lightPalette,
    darkPalette,
    defaultLightBg,
    defaultDarkBg
  );
  const bgLight = bgPair ? bgPair[0] : (backgroundColor ?? defaultLightBg);
  const bgDark = bgPair ? bgPair[1] : (backgroundColor ?? defaultDarkBg);
  const animateBg = bgPair !== null;

  const lightBorderSubtle = lightPalette.borderSubtle;
  const lightBevelLight = lightPalette.bevelLight;
  const lightBevelDark = lightPalette.bevelDark;
  const darkBorderSubtle = darkPalette.borderSubtle;
  const darkBevelLight = darkPalette.bevelLight;
  const darkBevelDark = darkPalette.bevelDark;

  const outerAnimatedStyle = useAnimatedStyle(() => {
    const t = themeProgress.get();
    return {
      borderColor: interpolateColor(
        t,
        [0, 1],
        [lightBorderSubtle, darkBorderSubtle]
      ),
      backgroundColor: animateBg
        ? interpolateColor(t, [0, 1], [bgLight, bgDark])
        : bgLight,
    };
  }, [animateBg, bgDark, bgLight, darkBorderSubtle, lightBorderSubtle, themeProgress]);

  const innerAnimatedStyle = useAnimatedStyle(() => {
    if (variant === 'flat') {
      return {};
    }

    const t = themeProgress.get();
    const lightEdge = interpolateColor(
      t,
      [0, 1],
      [lightBevelLight, darkBevelLight]
    );

    if (variant === 'elevated') {
      return {
        borderTopColor: lightEdge,
      };
    }

    const darkEdge = interpolateColor(
      t,
      [0, 1],
      [lightBevelDark, darkBevelDark]
    );

    return variant === 'inset'
      ? {
          borderTopColor: darkEdge,
          borderBottomColor: lightEdge,
        }
      : {
          borderTopColor: lightEdge,
          borderBottomColor: darkEdge,
        };
  }, [darkBevelDark, darkBevelLight, lightBevelDark, lightBevelLight, themeProgress, variant]);

  const innerVariantStyle =
    variant === 'flat'
      ? styles.innerFlat
      : variant === 'elevated'
      ? styles.innerElevated
      : styles.innerSubtleBevel;

  return (
    <Animated.View {...ultraSurface(palette.mode, variant === 'inset' ? 'recessed' : 'card')} style={[styles.outer, outerAnimatedStyle, style]}>
      <Animated.View style={[innerVariantStyle, innerAnimatedStyle, innerStyle]}>
        {children}
      </Animated.View>
    </Animated.View>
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
}

/**
 * Basıldığında kontrollü derinlik ve tok yay animasyonuyla tamamen UI iş parçacığında
 * tepki veren hassas konsol tuşu.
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
  disabled,
  onPressIn,
  onPressOut,
  onPress,
  ...rest
}: BevelButtonProps) {
  const { palette, lightPalette, darkPalette, themeProgress, settings } = useAppTheme();
  const { reducedMotion } = useMotionPreference();
  const tourRef = useTourAnchor(tourAnchor);
  const pressProgress = useSharedValue(0);
  const down = useSharedValue(false);
  const lightBorderSubtle = lightPalette.borderSubtle;
  const lightBevelLight = lightPalette.bevelLight;
  const lightBevelDark = lightPalette.bevelDark;
  const darkBorderSubtle = darkPalette.borderSubtle;
  const darkBevelLight = darkPalette.bevelLight;
  const darkBevelDark = darkPalette.bevelDark;

  useEffect(() => {
    if (disabled) {
      pressProgress.set(0);
      down.set(false);
    }
  }, [disabled, down, pressProgress]);

  const isBrandPrimaryFill =
    backgroundColor === palette.brand.primary || backgroundColor === palette.primary;
  const isNeutralSurfaceFill =
    !backgroundColor ||
    backgroundColor === palette.surface ||
    backgroundColor === palette.surfaceElevated ||
    backgroundColor === palette.surfaceSecondary ||
    backgroundColor === palette.surfaceAlt ||
    backgroundColor === palette.bgSecondary;

  const defaultPressedBg = isBrandPrimaryFill
    ? palette.brand.primaryPressed
    : palette.surfacePressed;

  const restBg = active
    ? (pressedBackgroundColor ?? defaultPressedBg)
    : (backgroundColor ??
      (variant === 'elevated' ? palette.surfaceElevated : palette.surface));
  const activeBg = pressedBackgroundColor ?? defaultPressedBg;

  const brandBorderColor = palette.brand.primaryPressed;
  const brandTopEdge = palette.brand.primaryHover;
  const brandBottomEdge = palette.brand.primaryPressed;

  const outerAnimatedStyle = useAnimatedStyle(() => {
    const t = themeProgress.get();
    const borderColor = isBrandPrimaryFill
      ? brandBorderColor
      : interpolateColor(
          t,
          [0, 1],
          [lightBorderSubtle, darkBorderSubtle]
        );

    return {
      borderColor,
      backgroundColor: down.get() ? activeBg : restBg,
    };
  }, [
    activeBg,
    brandBorderColor,
    down,
    darkBorderSubtle,
    isBrandPrimaryFill,
    lightBorderSubtle,
    restBg,
    themeProgress,
  ]);

  const pressFace = useAnimatedStyle(() => ({
    transform: [
      { translateY: reducedMotion ? 0 : pressProgress.get() },
      { scale: reducedMotion ? 1 : 1 - 0.012 * pressProgress.get() },
    ],
  }));
  const innerAnimatedStyle = useAnimatedStyle(() => {
    if (variant === 'flat' || (!isNeutralSurfaceFill && !isBrandPrimaryFill)) {
      return {};
    }

    const isSunken = active || down.get();

    if (isBrandPrimaryFill) {
      return isSunken
        ? {
            borderTopColor: brandBottomEdge,
            borderBottomColor: brandTopEdge,
          }
        : {
            borderTopColor: brandTopEdge,
            borderBottomColor: brandBottomEdge,
          };
    }

    const t = themeProgress.get();
    const lightEdge = interpolateColor(
      t,
      [0, 1],
      [lightBevelLight, darkBevelLight]
    );

    if (variant === 'elevated') {
      return {
        borderTopColor: lightEdge,
      };
    }

    const darkEdge = interpolateColor(
      t,
      [0, 1],
      [lightBevelDark, darkBevelDark]
    );

    return isSunken
      ? {
          borderTopColor: darkEdge,
          borderBottomColor: lightEdge,
        }
      : {
          borderTopColor: lightEdge,
          borderBottomColor: darkEdge,
        };
  }, [
    active,
    brandBottomEdge,
    brandTopEdge,
    darkBevelDark,
    darkBevelLight,
    isBrandPrimaryFill,
    isNeutralSurfaceFill,
    lightBevelDark,
    lightBevelLight,
    down,
    themeProgress,
    variant,
  ]);

  const handlePressIn: PressableProps['onPressIn'] = (event) => {
    if (!disabled) {
      down.set(true);
      if (!reducedMotion) pressProgress.set(withTiming(1, { duration: MOTION_DURATIONS.pressIn, easing: MOTION_CURVES.enter }));
    }
    onPressIn?.(event);
  };

  const handlePressOut: PressableProps['onPressOut'] = (event) => {
    down.set(false);
    pressProgress.set(reducedMotion ? 0 : withTiming(0, { duration: MOTION_DURATIONS.pressOut, easing: MOTION_CURVES.enter }));
    onPressOut?.(event);
  };

  const opticalKind = rest.testID === 'focus-primary-control' || tourAnchor === 'task-add'
    ? 'action' : tourAnchor === 'search' || tourAnchor === 'settings' ? 'utility' : null;
  const opticalId = rest.testID ?? (opticalKind ? `butino-optical-${tourAnchor}` : undefined);
  const innerVariantStyle =
    variant === 'flat' || (!isNeutralSurfaceFill && !isBrandPrimaryFill)
      ? styles.innerFlat
      : variant === 'elevated'
      ? styles.innerElevated
      : styles.innerSubtleBevel;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      testID={opticalId}
      {...(isNeutralSurfaceFill || isBrandPrimaryFill
        ? ultraSurface(palette.mode, rest.testID === 'focus-primary-control' || rest.testID === 'ultra-add-task' ? 'hero-pill' : 'pill', isBrandPrimaryFill)
        : {})}
      ref={tourAnchor ? tourRef : undefined}
      disabled={disabled}
      onPress={onPress ? (event) => { playNativeUiTap(settings.soundEnabled); onPress(event); } : undefined}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[styles.outer, outerAnimatedStyle, style]}
    >
      {opticalKind && <OpticalTrial kind={opticalKind} tint={restBg} dark={palette.isDark} triggerId={opticalId} disabled={disabled ?? false} />}
      <Animated.View {...(isUltraTheme(palette.mode) && Platform.OS === 'web' ? { dataSet: { ultraFace: 'true' } } : {})} style={[innerVariantStyle, innerAnimatedStyle, contentStyle, pressFace]}>
        {children}
      </Animated.View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  innerSubtleBevel: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderRadius: RADIUS.sm,
  },
  innerElevated: {
    borderTopWidth: 1,
    borderRadius: RADIUS.sm,
  },
  innerFlat: {
    borderRadius: RADIUS.sm,
  },
});
