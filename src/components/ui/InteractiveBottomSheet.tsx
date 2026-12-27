import { ultraSurface } from '@/theme/ultraMaterial';
import { LIQUID_GLASS_FILL } from '@/theme/glassTokens';
import { glassTint, useGlassSurface } from '@/theme/useGlassSurface';
import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  cancelAnimation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { ClosePixelIcon } from '@/components/icons/RetroIcons';
import { focusTitle } from '@/components/onboarding/dialogKeys';
import { shieldTaps } from '@/components/ui/TapShield';
import { useI18n } from '@/i18n/useI18n';
import {
  MOTION_CURVES,
  GESTURE_THRESHOLDS,
  MOTION_DURATIONS,
  MOTION_SPRINGS,
  useMotionPreference,
} from '@/theme/motion';
import { sceneDepth } from '@/theme/sceneDepth';
import { useAppTheme } from '@/theme/ThemeContext';
import { isOpenAir } from '@/types/todo';
import { SheetSky } from '@/components/openAir/Backdrop';
import { airRadius, FONTS, MIN_TOUCH_TARGET, SHEET_RADIUS, SPACING, THEME_SHADOWS } from '@/theme/tokens';
import { triggerSelectHaptic } from '@/utils/haptics';
import { useStableCallback } from '@/utils/useStableCallback';

const UPWARD_RUBBER_BAND = 0.25;
const MAX_UPWARD_PULL = -40;
const BOTTOM_SKIRT_HEIGHT = 48;
const DEFAULT_SHEET_HEIGHT = 440;

export interface InteractiveBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Sayfa düğmeyle ya da üstünden kapatılıyor; inmeye başladığı an. Parmakla indirilince çağrılmaz. */
  onLeave?: () => void;
  title: string;
  headerIcon?: React.ReactNode;
  maxWidth?: number;
  maxHeightRatio?: number;
  accessibilityLabel?: string;
  children: React.ReactNode;
}

/**
 * Parmak hareketini 1:1 UI thread üzerinde takip eden Grafit Premium alt çekmece (bottom sheet).
 * Yükseltilmiş yüzey katmanı (surfaceElevated), ince kenar çizgisi (borderSubtle),
 * yukarı çekmede kauçuk direnci ve hız + mesafe bazlı kapanış fiziği sunar.
 */
export function InteractiveBottomSheet({
  visible,
  onClose,
  onLeave,
  title,
  headerIcon,
  maxWidth = 480,
  maxHeightRatio = 0.88,
  accessibilityLabel,
  children,
}: InteractiveBottomSheetProps) {
  const supportsGlass = useGlassSurface();
  const { palette, settings } = useAppTheme();
  const air = isOpenAir(palette.mode);
  const crystal = settings.liquidGlass;
  const glass = crystal && supportsGlass;
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) {
    setMounted(true);
  }

  const titleRef = useRef<React.ComponentRef<typeof Text>>(null);
  useEffect(() => { if (mounted) focusTitle(titleRef.current); }, [mounted]);

  const initialOffscreenY = Math.max(Math.round(windowHeight * 0.62), DEFAULT_SHEET_HEIGHT);
  const translateY = useSharedValue(initialOffscreenY);
  const backdropProgress = useSharedValue(0);
  const sheetHeight = useSharedValue(DEFAULT_SHEET_HEIGHT);
  const passedThreshold = useSharedValue(0);
  const isDismissing = useSharedValue(0);
  const didPanActivate = useSharedValue(0);
  const lifecycleToken = useSharedValue(0);

  const fireThresholdTick = useCallback(() => {
    void triggerSelectHaptic(settings.hapticsEnabled);
  }, [settings.hapticsEnabled]);

  // Sayfa açıkken üst bileşen yeniden çizilebilir (işleyen sayaç, açılan klavye). Kapanış işlevi yenilenir,
  // açılış hareketi baştan oynamaz.
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  const leave = useStableCallback(() => onLeave?.());
  const shown = useRef(false);

  const finishCloseIfCurrent = useCallback(
    (token: number, notifyParent: boolean) => {
      if (token !== lifecycleToken.get()) return;
      isDismissing.set(0);
      passedThreshold.set(0);
      setMounted(false);
      if (notifyParent) {
        close.current();
      }
    },
    [isDismissing, lifecycleToken, passedThreshold]
  );

  const finishGestureDismiss = useStableCallback((token: number) => finishCloseIfCurrent(token, true));

  const animateClosed = useCallback(
    (notifyParent: boolean) => {
      if (isDismissing.get() === 1) return;
      isDismissing.set(1);
      leave();
      shieldTaps();
      const token = lifecycleToken.get();
      const targetY = Math.max(sheetHeight.get() + BOTTOM_SKIRT_HEIGHT, DEFAULT_SHEET_HEIGHT);

      cancelAnimation(translateY);
      cancelAnimation(backdropProgress);

      backdropProgress.set(
        withTiming(0, {
          duration: reducedMotion ? MOTION_DURATIONS.instant : MOTION_DURATIONS.fast,
        })
      );

      if (reducedMotion) {
        translateY.set(
          withTiming(
            targetY,
            { duration: MOTION_DURATIONS.instant, easing: MOTION_CURVES.enter },
            (finished) => {
              if (finished) {
                scheduleOnRN(finishCloseIfCurrent, token, notifyParent);
              }
            }
          )
        );
      } else {
        translateY.set(
          withTiming(
            targetY,
            { duration: MOTION_DURATIONS.fast + 30, easing: MOTION_CURVES.exit },
            (finished) => {
              if (finished) {
                scheduleOnRN(finishCloseIfCurrent, token, notifyParent);
              }
            }
          )
        );
      }
    },
    [
      backdropProgress,
      finishCloseIfCurrent,
      isDismissing,
      leave,
      lifecycleToken,
      reducedMotion,
      sheetHeight,
      translateY,
    ]
  );

  const requestClose = useCallback(() => {
    animateClosed(true);
  }, [animateClosed]);

  useEffect(() => {
    if (visible) {
      if (shown.current) return;
      shown.current = true;
      lifecycleToken.set(lifecycleToken.get() + 1);
      isDismissing.set(0);
      passedThreshold.set(0);

      cancelAnimation(translateY);
      cancelAnimation(backdropProgress);

      if (reducedMotion) {
        translateY.set(0);
        backdropProgress.set(
          withTiming(1, { duration: MOTION_DURATIONS.instant })
        );
      } else {
        const startY = Math.max(sheetHeight.get(), Math.round(windowHeight * 0.55), 320);
        translateY.set(startY);
        backdropProgress.set(0);

        backdropProgress.set(
          withTiming(1, { duration: MOTION_DURATIONS.fast + 40 })
        );
        translateY.set(withSpring(0, MOTION_SPRINGS.sheet));
      }
    } else {
      shown.current = false;
      if (mounted) animateClosed(false);
    }
  }, [
    animateClosed,
    backdropProgress,
    isDismissing,
    lifecycleToken,
    mounted,
    passedThreshold,
    reducedMotion,
    sheetHeight,
    translateY,
    visible,
    windowHeight,
  ]);

  const handleSheetLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const measured = event.nativeEvent.layout.height;
      if (measured > 0) {
        sheetHeight.set(measured);
      }
    },
    [sheetHeight]
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-6, 6])
        .onStart(() => {
          'worklet';
          if (isDismissing.get() === 1) return;
          didPanActivate.set(1);
          cancelAnimation(translateY);
          passedThreshold.set(0);
        })
        .onUpdate((event) => {
          'worklet';
          if (isDismissing.get() === 1) return;

          const rawY = event.translationY;
          const nextY =
            rawY < 0
              ? Math.max(MAX_UPWARD_PULL, rawY * UPWARD_RUBBER_BAND)
              : rawY;

          translateY.set(nextY);

          if (
            nextY >= GESTURE_THRESHOLDS.sheetCloseDistance &&
            passedThreshold.get() === 0
          ) {
            passedThreshold.set(1);
            scheduleOnRN(fireThresholdTick);
          } else if (
            nextY < GESTURE_THRESHOLDS.sheetCloseDistance - 14 &&
            passedThreshold.get() === 1
          ) {
            passedThreshold.set(0);
          }
        })
        .onEnd((event) => {
          'worklet';
          if (isDismissing.get() === 1) return;

          const shouldClose =
            (event.translationY > GESTURE_THRESHOLDS.sheetCloseDistance &&
              event.velocityY >= -300) ||
            (event.velocityY > GESTURE_THRESHOLDS.sheetCloseVelocity &&
              event.translationY > 12);

          if (shouldClose) {
            isDismissing.set(1);
            const token = lifecycleToken.get();
            const targetY = Math.max(
              sheetHeight.get() + BOTTOM_SKIRT_HEIGHT,
              DEFAULT_SHEET_HEIGHT
            );

            backdropProgress.set(
              withTiming(0, {
                duration: reducedMotion
                  ? MOTION_DURATIONS.instant
                  : MOTION_DURATIONS.fast,
              })
            );

            if (reducedMotion) {
              translateY.set(
                withTiming(
                  targetY,
                  { duration: MOTION_DURATIONS.instant },
                  (finished) => {
                    if (finished) {
                      scheduleOnRN(finishGestureDismiss, token);
                    }
                  }
                )
              );
            } else {
              translateY.set(
                withSpring(
                  targetY,
                  {
                    ...MOTION_SPRINGS.swipeDismiss,
                    velocity: Math.max(event.velocityY, 420),
                    overshootClamping: true,
                  },
                  (finished) => {
                    if (finished) {
                      scheduleOnRN(finishGestureDismiss, token);
                    }
                  }
                )
              );
            }
          } else {
            passedThreshold.set(0);
            if (reducedMotion) {
              translateY.set(
                withTiming(0, { duration: MOTION_DURATIONS.instant })
              );
            } else {
              translateY.set(
                withSpring(0, {
                  ...MOTION_SPRINGS.sheet,
                  velocity: event.velocityY,
                })
              );
            }
          }
        })
        .onFinalize((_event, success) => {
          'worklet';
          const wasActive = didPanActivate.get() === 1;
          didPanActivate.set(0);
          if (success || !wasActive || isDismissing.get() === 1) return;
          if (translateY.get() !== 0) {
            passedThreshold.set(0);
            translateY.set(
              reducedMotion
                ? withTiming(0, { duration: MOTION_DURATIONS.instant })
                : withSpring(0, MOTION_SPRINGS.sheet)
            );
          }
        }),
    [
      backdropProgress,
      didPanActivate,
      finishGestureDismiss,
      fireThresholdTick,
      isDismissing,
      lifecycleToken,
      passedThreshold,
      reducedMotion,
      sheetHeight,
      translateY,
    ]
  );

  const backdropMaxOpacity = palette.isDark ? 0.74 : 0.42;

  // Karartma ve arkadaki ekranın geri çekilmesi aynı değerden gelir: sayfa ne kadar açıksa o kadar.
  const openness = useDerivedValue(() => backdropProgress.get() * interpolate(
    translateY.get(), [0, Math.max(sheetHeight.get(), 280)], [1, 0], Extrapolation.CLAMP
  ), [backdropProgress, sheetHeight, translateY]);
  useAnimatedReaction(() => openness.get(), (value, before) => {
    if (before !== null && value !== before) sceneDepth.set(value);
  });
  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: openness.get() * backdropMaxOpacity,
  }), [backdropMaxOpacity, openness]);

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.get() }],
  }));

  if (!mounted) {
    return null;
  }

  const maxSheetHeight = Math.round(windowHeight * maxHeightRatio);
  const bottomPadding = Math.max(insets.bottom, SPACING.sm) + BOTTOM_SKIRT_HEIGHT;
  const backdropTint = palette.isDark ? palette.bevelDark : palette.ink;
  const floatingShadow = THEME_SHADOWS[palette.mode].floating;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={requestClose}
      {...(Platform.OS === 'web' ? { accessibilityLabel: accessibilityLabel ?? title } : {})}
    >
      <GestureHandlerRootView style={styles.root}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: backdropTint },
            backdropAnimatedStyle,
          ]}
        />

        <Pressable
          accessible={false}
          focusable={false}
          tabIndex={-1}
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          onPress={requestClose}
          style={StyleSheet.absoluteFill}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          enabled={Platform.OS !== 'web'}
          pointerEvents="box-none"
          style={styles.kav}
        >
          <Animated.View
            onLayout={handleSheetLayout}
            accessibilityViewIsModal
            accessibilityLabel={accessibilityLabel ?? title}
            style={[
              styles.sheetPositioner,
              floatingShadow,
              { maxWidth, maxHeight: maxSheetHeight + BOTTOM_SKIRT_HEIGHT },
              sheetAnimatedStyle,
            ]}
          >
            <View {...ultraSurface(palette.mode, 'modal')} testID={crystal ? (glass ? 'crystal-sheet' : 'crystal-sheet-solid') : (glass ? 'glass-sheet' : 'opaque-sheet')}
              style={[
                styles.sheetSurface,
                {
                  backgroundColor: crystal && glass ? LIQUID_GLASS_FILL : glassTint(palette.surfaceElevated, palette.isDark, glass),
                  borderColor: palette.borderSubtle,
                  paddingBottom: bottomPadding,
                },
              ]}
            >
              <SheetSky />
              {/* 1:1 parmak takipli tutamak + rafine başlık şeridi */}
              <GestureDetector gesture={panGesture} touchAction="none">
                <View
                  style={[
                    styles.dragZone,
                    {
                      backgroundColor: glass || air ? 'transparent' : palette.surfaceElevated,
                      borderBottomColor: air ? 'transparent' : palette.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.handleRow}>
                    <View
                      style={[
                        styles.handleBar,
                        { backgroundColor: palette.inkSubtle },
                      ]}
                    />
                  </View>

                  <View style={styles.headerBar}>
                    <View style={styles.headerLeft}>
                      {headerIcon ? (
                        <View
                          style={[
                            styles.headerIconBadge,
                            {
                              backgroundColor: palette.surfaceSecondary,
                              borderColor: palette.borderSubtle,
                            },
                          ]}
                        >
                          {headerIcon}
                        </View>
                      ) : null}
                      <Text
                        ref={titleRef}
                        accessibilityRole="header"
                        style={[
                          styles.headerTitle,
                          {
                            color: palette.ink,
                            fontFamily: FONTS.displayBold,
                          },
                        ]}
                      >
                        {title}
                      </Text>
                    </View>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('Kapat', 'Close')}
                      onPress={requestClose}
                      hitSlop={10}
                      style={({ pressed }) => [
                        styles.closeBtn,
                        {
                          backgroundColor: pressed
                            ? palette.surfaceInteractive
                            : palette.surfaceSecondary,
                          borderColor: palette.borderSubtle,
                        },
                      ]}
                    >
                      <ClosePixelIcon size={13} color={palette.inkMuted} />
                    </Pressable>
                  </View>
                </View>
              </GestureDetector>

              <View style={styles.contentWrap}>{children}</View>
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  kav: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 0,
  },
  sheetPositioner: {
    width: '100%',
    // Klavye açılınca sayfa kısalır; içerik kayar, alttaki düğmeler görünür kalır.
    flexShrink: 1,
    alignSelf: 'center',
    marginBottom: -BOTTOM_SKIRT_HEIGHT,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
  },
  sheetSurface: {
    flexShrink: 1,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    overflow: 'hidden',
  },
  dragZone: {
    borderBottomWidth: 1,
  },
  handleRow: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    opacity: 0.45,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: 6,
    paddingBottom: 12,
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBadge: {
    width: 28,
    height: 28,
    borderRadius: airRadius('key'),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flexShrink: 1,
    fontSize: 17,
    letterSpacing: 0.3,
  },
  closeBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: airRadius('key'),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentWrap: {
    flexShrink: 1,
  },
});
