import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { CheckPixelIcon, MemoryCardIcon, UndoPixelIcon } from '@/components/icons/RetroIcons';
import { BevelBox } from '@/components/ui/BevelBox';
import { useI18n } from '@/i18n/useI18n';
import {
  GESTURE_THRESHOLDS,
  MOTION_DURATIONS,
  MOTION_SPRINGS,
  useMotionPreference,
} from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import type { ToastAction } from '@/utils/toastDeck';
import { getToastLayout, toastMs } from '@/utils/toastLayout';
import { playNativeUiTap } from '@/utils/soundEffects';
import { OWN_SOUND } from '@/utils/uiTapPolicy';
import { airRadius, FONTS, MIN_TOUCH_TARGET, RADIUS, THEME_SHADOWS } from '@/theme/tokens';

export interface ToastState {
  id: number;
  message: string;
  canUndo?: boolean;
  action?: ToastAction;
}

export interface SaveToastProps {
  toast: ToastState | null;
  onUndo?: () => void;
  onDismiss?: () => void;
  hasFab?: boolean;
  /** Alta sabitlenmiş denetimlerin yüksekliği; bildirim onların üstünde durur. */
  deck?: number;
}

const TOAST_DISMISS_DISTANCE = Math.round(GESTURE_THRESHOLDS.swipeDistance * 0.5);
const TOAST_DISMISS_TRAVEL = 112;

/** Düğmeye basmak için kalan süre. Tarayıcıda da yerelde de betikten ayrı çizilir. */
const TIME_LEFT = {
  animationName: { from: { transform: [{ scaleX: 1 }] }, to: { transform: [{ scaleX: 0 }] } },
  animationDuration: toastMs(true),
  animationTimingFunction: 'linear',
  animationFillMode: 'forwards',
} as const;

export function SaveToast({
  toast,
  onUndo,
  onDismiss,
  hasFab = false,
  deck = 0,
}: SaveToastProps) {
  const { palette, settings } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();

  const [dismissedToastId, setDismissedToastId] = useState<number | null>(null);
  const activeToast = toast && toast.id !== dismissedToastId ? toast : null;
  const activeToastId = activeToast?.id ?? null;

  const [displayedToast, setDisplayedToast] = useState<ToastState | null>(activeToast);
  if (activeToast && displayedToast?.id !== activeToast.id) {
    setDisplayedToast(activeToast);
  }
  const displayedToastId = displayedToast?.id ?? null;

  const enterProgress = useSharedValue(0);
  const dragY = useSharedValue(0);
  const isSwipingOut = useSharedValue(false);
  const lastAnimatedToastIdRef = useRef<number | null>(null);
  const ranToastId = useRef<number | null>(null);

  const clearDisplayedToast = useCallback((targetId: number) => {
    setDisplayedToast((current) => (current?.id === targetId ? null : current));
  }, []);

  const completeGestureDismiss = useCallback(
    (targetId: number) => {
      setDismissedToastId(targetId);
      setDisplayedToast((current) => (current?.id === targetId ? null : current));
      onDismiss?.();
    },
    [onDismiss]
  );

  useEffect(() => {
    if (activeToastId !== null) {
      if (lastAnimatedToastIdRef.current !== activeToastId) {
        lastAnimatedToastIdRef.current = activeToastId;
        isSwipingOut.set(false);
        cancelAnimation(dragY);
        cancelAnimation(enterProgress);
        dragY.set(0);
        enterProgress.set(0);
        enterProgress.set(
          reducedMotion
            ? withTiming(1, { duration: MOTION_DURATIONS.instant })
            : withSpring(1, MOTION_SPRINGS.snappy)
        );
      }
      return;
    }

    lastAnimatedToastIdRef.current = null;
    if (displayedToastId === null) {
      return;
    }

    if (isSwipingOut.get()) {
      return;
    }

    cancelAnimation(enterProgress);
    enterProgress.set(
      withTiming(
        0,
        {
          duration: reducedMotion ? MOTION_DURATIONS.instant : MOTION_DURATIONS.fast,
        },
        (finished) => {
          if (finished) {
            scheduleOnRN(clearDisplayedToast, displayedToastId);
          }
        }
      )
    );
  }, [
    activeToastId,
    clearDisplayedToast,
    displayedToastId,
    dragY,
    enterProgress,
    isSwipingOut,
    reducedMotion,
  ]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-6, 6])
        .failOffsetX([-24, 24])
        .onBegin(() => {
          if (isSwipingOut.get()) return;
          cancelAnimation(dragY);
        })
        .onUpdate((event) => {
          if (isSwipingOut.get()) return;
          if (event.translationY >= 0) {
            dragY.set(event.translationY);
          } else {
            dragY.set(event.translationY * GESTURE_THRESHOLDS.rubberBandFactor);
          }
        })
        .onEnd((event, success) => {
          if (!success || isSwipingOut.get()) return;

          const shouldDismiss =
            event.translationY >= TOAST_DISMISS_DISTANCE ||
            (event.velocityY >= GESTURE_THRESHOLDS.swipeVelocity &&
              event.translationY > 8);

          if (shouldDismiss && displayedToastId !== null) {
            isSwipingOut.set(true);
            if (reducedMotion) {
              enterProgress.set(
                withTiming(0, { duration: MOTION_DURATIONS.instant }, (finished) => {
                  if (finished) {
                    scheduleOnRN(completeGestureDismiss, displayedToastId);
                  }
                })
              );
            } else {
              dragY.set(
                withSpring(TOAST_DISMISS_TRAVEL, {
                  ...MOTION_SPRINGS.swipeDismiss,
                  velocity: Math.max(event.velocityY, 0),
                })
              );
              enterProgress.set(
                withTiming(0, { duration: MOTION_DURATIONS.fast }, (finished) => {
                  if (finished) {
                    scheduleOnRN(completeGestureDismiss, displayedToastId);
                  }
                })
              );
            }
            return;
          }

          dragY.set(
            reducedMotion
              ? withTiming(0, { duration: MOTION_DURATIONS.instant })
              : withSpring(0, {
                  ...MOTION_SPRINGS.cardReturn,
                  velocity: event.velocityY,
                })
          );
        })
        .onFinalize((_event, success) => {
          if (success || isSwipingOut.get()) return;
          dragY.set(
            reducedMotion
              ? withTiming(0, { duration: MOTION_DURATIONS.instant })
              : withSpring(0, MOTION_SPRINGS.cardReturn)
          );
        }),
    [
      completeGestureDismiss,
      displayedToastId,
      dragY,
      enterProgress,
      isSwipingOut,
      reducedMotion,
    ]
  );

  const animatedToastStyle = useAnimatedStyle(() => {
    const progress = enterProgress.get();
    const yDrag = dragY.get();

    const enterOffsetY = reducedMotion
      ? 0
      : interpolate(progress, [0, 1], [24, 0]);
    const enterScale = reducedMotion
      ? 1
      : interpolate(progress, [0, 1], [0.96, 1]);

    const dragOpacity = interpolate(
      yDrag,
      [0, TOAST_DISMISS_TRAVEL * 0.85],
      [1, 0.25],
      Extrapolation.CLAMP
    );
    const dragScale = reducedMotion
      ? 1
      : interpolate(
          yDrag,
          [-24, 0, TOAST_DISMISS_TRAVEL],
          [1.01, 1, 0.96],
          Extrapolation.CLAMP
        );

    return {
      // Çabuk katılaşır: altındaki yazıyla üst üste binen ara kareler kalmaz.
      opacity: interpolate(progress, [0, 0.12], [0, 1], Extrapolation.CLAMP) * dragOpacity,
      transform: [
        { translateY: enterOffsetY + yDrag },
        { scale: enterScale * dragScale },
      ],
    };
  }, [dragY, enterProgress, reducedMotion]);

  if (!displayedToast) return null;

  const toastShadow = THEME_SHADOWS[palette.mode].floating;
  const button = displayedToast.action ?? (displayedToast.canUndo && onUndo ? { label: t('Geri al', 'Undo'), run: onUndo, undo: true } : null);
  const { right, bottom, stacked } = getToastLayout(width, fontScale, hasFab, button !== null, deck);
  const handleButton = () => {
    if (!button) return;
    if (displayedToast.action) {
      // Hızlı ikinci dokunuş ya da çekilen bildirime dokunuş işi bir daha yapmaz.
      if (activeToastId !== displayedToast.id || ranToastId.current === displayedToast.id) return;
      ranToastId.current = displayedToast.id;
    } else playNativeUiTap(settings.soundEnabled);
    button.run();
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { right, bottom }]}
    >
      <GestureDetector gesture={panGesture}>
        <Animated.View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[styles.toastFrame, toastShadow, animatedToastStyle]}
        >
          <BevelBox
            variant="elevated"
            backgroundColor={palette.surfaceElevated}
            style={{ borderColor: palette.borderSubtle }}
            innerStyle={[styles.inner, deck > 0 && styles.innerDeck, stacked && styles.innerStacked]}
          >
            {deck > 0 ? null : (
              <View
                pointerEvents="none"
                style={[styles.dragPip, { backgroundColor: palette.inkSubtle }]}
              />
            )}

            {button && !reducedMotion ? (
              <Animated.View key={displayedToast.id} testID="undo-time" pointerEvents="none" aria-hidden
                style={[styles.timeLeft, { backgroundColor: palette.brand.primary }, TIME_LEFT]} />
            ) : null}

            <View style={[styles.left, stacked && styles.leftStacked]}>
              <MemoryCardIcon size={16} color={palette.brand.primary} />
              <Text
                numberOfLines={button ? undefined : 2}
                style={[
                  styles.message,
                  { color: palette.ink, fontFamily: FONTS.uiSemiBold },
                ]}
              >
                {displayedToast.message}
              </Text>
            </View>

            {button ? (
              <Pressable
                {...(displayedToast.action ? OWN_SOUND : {})}
                accessibilityRole="button"
                accessibilityLabel={displayedToast.action ? undefined : t('Son silme işlemini geri al', 'Undo last deletion')}
                onPress={handleButton}
                hitSlop={deck > 0 ? 6 : undefined}
                style={({ pressed }) => [
                  styles.undoBtn,
                  deck > 0 && styles.deckBtn,
                  stacked && { alignSelf: 'flex-end' },
                  {
                    backgroundColor: palette.brand.primarySoft,
                    borderColor: palette.brand.primaryBorder,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                {button.undo ? <UndoPixelIcon size={13} color={palette.brand.primary} />
                  : <CheckPixelIcon size={13} color={palette.brand.primary} />}
                <Text
                  style={[
                    styles.undoText,
                    { color: palette.text.primary, fontFamily: FONTS.uiBold },
                  ]}
                >
                  {button.label}
                </Text>
              </Pressable>
            ) : null}
          </BevelBox>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    zIndex: 40,
  },
  toastFrame: {
    width: '100%',
    borderRadius: RADIUS.md,
  },
  inner: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 11,
    paddingBottom: 9,
    gap: 8,
  },
  // Odak ekranında bildirim, fikir yakalama satırının tam üstüne oturur; altından kenarı görünmez.
  innerDeck: { minHeight: MIN_TOUCH_TARGET, paddingTop: 3, paddingBottom: 3 },
  deckBtn: { minHeight: MIN_TOUCH_TARGET - 8 },
  innerStacked: { flexDirection: 'column', alignItems: 'stretch' },
  leftStacked: { flex: 0 },
  dragPip: {
    position: 'absolute',
    top: 3,
    left: '50%',
    width: 24,
    height: 2,
    marginLeft: -12,
    borderRadius: 1,
    opacity: 0.4,
  },
  timeLeft: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, opacity: 0.6, transformOrigin: 'left' },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  message: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  undoBtn: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  undoText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});
