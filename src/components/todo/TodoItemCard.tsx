import { ultraSurface } from '@/theme/ultraMaterial';
import React, { useCallback, useEffect, useMemo, memo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { RollingText } from '@/components/ui/RollingText';
import { STRIKE_DELAY_MS, StrikeText } from '@/components/ui/StrikeText';
import { arrivalOf, FLIGHT_CONTACT_MS, FLIGHT_LIFT, FLIGHT_OVER_MS } from '@/utils/arrivals';
import { contactMs, feel } from '@/utils/feel';
import { OWN_SOUND, PRESS_AT_ONCE } from '@/utils/uiTapPolicy';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  FadeInDown,
  FadeOut,
  type EntryAnimationsValues,
  SlideInLeft,
  LinearTransition,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { FlightNode } from '@/components/nav/FocusTaskFlight';
import { listRowMarker } from '@/components/todo/ListMotion';
import { Collapsible } from '@/components/ui/Collapsible';
import { DisclosureGlyph } from '@/components/ui/DisclosureGlyph';
import { StampCheck } from '@/components/ui/StampCheck';
import { TactilePressable } from '@/components/ui/TactilePressable';
import {
  CheckPixelIcon,
  ClosePixelIcon,
  PlayPixelIcon,
  TrashPixelIcon,
  UndoPixelIcon,
} from '@/components/icons/RetroIcons';
import { getCategoryLabel, getScheduleLabel } from '@/i18n/core';
import { useI18n } from '@/i18n/useI18n';
import {
  GESTURE_THRESHOLDS,
  MOTION_CURVES,
  MOTION_DURATIONS,
  MOTION_SPRINGS,
  useMotionPreference,
} from '@/theme/motion';
import { useMaterial } from '@/theme/material';
import { scrollEdge } from '@/theme/scrollEdge';
import { useAppTheme } from '@/theme/ThemeContext';
import { useGel } from '@/theme/openAir/gel';
import {
  airRadius,
  FONTS,
  MIN_TOUCH_TARGET,
  NUMERIC_TEXT_STYLE,
  RADIUS,
} from '@/theme/tokens';
import { CATEGORY_MAP, hasOwnFinish, PRIORITY_MAP, type TodoItem } from '@/types/todo';
import { triggerImpactHaptic, triggerSelectHaptic } from '@/utils/haptics';
import { getSubtaskProgress } from '@/utils/todoHelpers';
import { resolveTodoSwipe } from '@/utils/todoSwipe';
import { useStableCallback } from '@/utils/useStableCallback';

/** Üstü çizili yazı ve onay işareti zaten "bitti" der; yazı okunur kalsın. */
const DONE_OPACITY = 0.92;
/** Görev metni: dokunuş altındaki düzenleme tuşuna geçer, ekran okuyucu metni zaten o tuşun adında duyar. */
const SEEN_ONLY = {
  pointerEvents: 'none', 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants',
} as const;
/** Damgadan ve çizgiden sonra kart zemine iner. */
const SINK_MS = 160;
const SOFT_SWIPE_LIMIT = 116;
const MAX_SWIPE_OFFSET = 164;
const DELETE_EXIT_OFFSET = -440;

interface TodoItemCardProps {
  item: TodoItem;
  motionActive?: boolean;
  isFocusLinked?: boolean;
  /** Kart odak ekranına uçuyor; yerinde ikincisi görünmez. */
  away?: boolean;
  onToggle: (id: string) => void;
  onEdit: (item: TodoItem) => void;
  /** Kayıt başarısızsa false döner; kart yerine geri gelir. */
  onDelete: (id: string) => Promise<boolean>;
  onFocus?: (item: TodoItem, source: FlightNode | null) => void;
  onToggleSubtask?: (todoId: string, subtaskId: string) => void;
}

/**
 * Grafit Premium / Sıcak Fildişi yüzey hiyerarşisine sahip, ferah ve parmak takipli
 * yatay kaydırmalı (sağa: Tamamla / Geri Al, sola: Sil) Butino görev satırı.
 */
export const TodoItemCard = memo(function TodoItemCard({
  item,
  motionActive = true,
  isFocusLinked = false,
  away = false,
  onToggle,
  onEdit,
  onDelete,
  onFocus,
  onToggleSubtask,
}: TodoItemCardProps) {
  const { palette, settings } = useAppTheme();
  const { lang, t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const [subtasksExpanded, setSubtasksExpanded] = useState(false);
  const flightSource = useRef<FlightNode>(null);

  const subtaskProgress = getSubtaskProgress(item);
  const subtasksComplete = subtaskProgress.total > 0 && subtaskProgress.done === subtaskProgress.total;
  const subtaskInk = subtasksComplete ? palette.text.success
    : subtasksExpanded ? palette.text.primary : palette.inkMuted;
  const scheduleBadgeLabel =
    item.schedule === 'tomorrow' || item.schedule === 'someday'
      ? getScheduleLabel(item.schedule, lang)
      : null;

  const category = CATEGORY_MAP[item.category];
  const priority = PRIORITY_MAP[item.priority];
  const categoryColor = palette[category.colorKey];
  const priorityColor = palette[priority.colorKey];

  const contentOpacity = useSharedValue(item.completed ? DONE_OPACITY : 1);
  const completionFrame = useSharedValue(0);
  const sink = useSharedValue(item.completed ? 1 : 0);
  // Kart zemine indikten sonra gerçekten zemindir; inerken yüzeyi, gölgesi ve oynat tuşu birlikte söner.
  const [sunk, setSunk] = useState(item.completed);
  const [railDone, setRailDone] = useState(item.completed);
  const [arrival] = useState(() => arrivalOf(item.id));
  const previousCompletion = useRef({ id: item.id, completed: item.completed });

  const translateX = useSharedValue(0);
  const armedDirection = useSharedValue(0); // -1 = sil, 0 = nötr, 1 = tamamla/geri al
  const settleDirection = useSharedValue(0);
  const isCommittingDelete = useSharedValue(0);
  const didPanActivate = useSharedValue(0);
  const bodyPress = useSharedValue(0);

  useEffect(() => {
    const before = previousCompletion.current;
    const changed = before.id === item.id && before.completed !== item.completed;
    previousCompletion.current = { id: item.id, completed: item.completed };

    cancelAnimation(contentOpacity);
    cancelAnimation(completionFrame);
    const animate = changed && motionActive && !reducedMotion;
    const bodyTarget = item.completed ? DONE_OPACITY : 1;
    const settle = (target: number) => (item.completed
      ? withDelay(STRIKE_DELAY_MS, withTiming(target, { duration: SINK_MS, easing: MOTION_CURVES.move }))
      : withTiming(target, { duration: MOTION_DURATIONS.reveal, easing: MOTION_CURVES.glide }));
    contentOpacity.set(animate ? settle(bodyTarget) : bodyTarget);
    sink.set(animate ? settle(item.completed ? 1 : 0) : item.completed ? 1 : 0);
    completionFrame.set(0);
    const grounded = setTimeout(() => setSunk(item.completed), animate && item.completed ? STRIKE_DELAY_MS + SINK_MS + 20 : 0);
    // Kaydırma etiketi kart kapanana kadar değişmez.
    const relabel = setTimeout(() => setRailDone(item.completed), changed ? 360 : 0);

    if (animate && item.completed) {
      // The item arrives here only after local storage confirms completion.
      completionFrame.set(withDelay(contactMs('stamp'), withSequence(
        withTiming(0.76, { duration: 60, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 235, easing: Easing.inOut(Easing.quad) })
      )));
    }

    return () => {
      clearTimeout(grounded);
      clearTimeout(relabel);
      cancelAnimation(sink);
      cancelAnimation(contentOpacity);
      cancelAnimation(completionFrame);
    };
  }, [item.id, item.completed, contentOpacity, completionFrame, motionActive, reducedMotion, sink]);

  const fireThresholdHaptic = useCallback(
    (direction: 'left' | 'right') => {
      if (direction === 'left') {
        void triggerImpactHaptic(settings.hapticsEnabled);
      } else {
        void triggerSelectHaptic(settings.hapticsEnabled);
      }
    },
    [settings.hapticsEnabled]
  );

  const commitSwipeToggle = useCallback(() => {
    onToggle(item.id);
  }, [item.id, onToggle]);

  // Kart kayarken satır ekrandan kalkarsa (süzgeç değişti gibi) silme yine de yapılır, bir kez.
  const pendingDelete = useRef<(() => void) | null>(null);
  const commitSwipeDelete = useStableCallback(() => {
    pendingDelete.current = null;
    void onDelete(item.id).then((deleted) => {
      if (deleted) return;
      isCommittingDelete.set(0);
      settleDirection.set(0);
      translateX.set(reducedMotion ? 0 : withSpring(0, MOTION_SPRINGS.cardReturn));
    });
  });
  useEffect(() => () => { pendingDelete.current?.(); }, []);

  // Düğmeyle silme, kaydırarak silmeyle aynı yoldan çıkar: kart sola kayar, altından "Sil" görünür.
  const soundDelete = useCallback(() => feel('remove', settings), [settings]);
  const handleDeletePress = useCallback(() => {
    if (isCommittingDelete.get() === 1) return;
    soundDelete();
    isCommittingDelete.set(1);
    if (reducedMotion) {
      commitSwipeDelete();
      return;
    }
    pendingDelete.current = () => { void onDelete(item.id); };
    settleDirection.set(-1);
    translateX.set(withTiming(
      DELETE_EXIT_OFFSET,
      { duration: MOTION_DURATIONS.normal, easing: MOTION_CURVES.exit },
      (finished) => {
        if (finished) scheduleOnRN(commitSwipeDelete);
      }
    ));
  }, [commitSwipeDelete, isCommittingDelete, item.id, onDelete, reducedMotion, settleDirection, soundDelete, translateX]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-14, 14])
        .failOffsetY([-12, 12])
        .onStart(() => {
          'worklet';
          if (isCommittingDelete.get() === 1) return;
          didPanActivate.set(1);
          bodyPress.set(withTiming(0, { duration: MOTION_DURATIONS.pressOut }));
          cancelAnimation(translateX);
          settleDirection.set(0);
          armedDirection.set(0);
        })
        .onUpdate((event) => {
          'worklet';
          if (isCommittingDelete.get() === 1) return;

          const rawX = event.translationX;
          const absX = Math.abs(rawX);
          let nextX = rawX;

          if (absX > SOFT_SWIPE_LIMIT) {
            const extra = (absX - SOFT_SWIPE_LIMIT) * GESTURE_THRESHOLDS.rubberBandFactor;
            nextX = (rawX < 0 ? -1 : 1) * Math.min(MAX_SWIPE_OFFSET, SOFT_SWIPE_LIMIT + extra);
          }

          translateX.set(nextX);

          const threshold = GESTURE_THRESHOLDS.swipeDistance;
          if (nextX >= threshold && armedDirection.get() !== 1) {
            armedDirection.set(1);
            scheduleOnRN(fireThresholdHaptic, 'right');
          } else if (nextX <= -threshold && armedDirection.get() !== -1) {
            armedDirection.set(-1);
            scheduleOnRN(fireThresholdHaptic, 'left');
          } else if (Math.abs(nextX) < threshold - 12 && armedDirection.get() !== 0) {
            armedDirection.set(0);
          }
        })
        .onEnd((event, success) => {
          'worklet';
          // A cancelled pan goes through onFinalize to restore the card.
          if (!success || isCommittingDelete.get() === 1) return;

          const tx = translateX.get();
          const vx = event.velocityX;
          const action = resolveTodoSwipe(success, tx, GESTURE_THRESHOLDS.swipeDistance);
          const shouldDelete = action === 'delete';
          const shouldToggle = action === 'complete';

          if (shouldDelete) {
            settleDirection.set(-1);
            isCommittingDelete.set(1);
            scheduleOnRN(soundDelete);
            if (reducedMotion) {
              translateX.set(
                withTiming(
                  DELETE_EXIT_OFFSET,
                  { duration: MOTION_DURATIONS.instant },
                  (finished) => {
                    if (finished) {
                      scheduleOnRN(commitSwipeDelete);
                    }
                  }
                )
              );
            } else {
              translateX.set(
                // Parmağın hızıyla gider; kart çıkınca ray beklemeden kapanır.
                withTiming(
                  DELETE_EXIT_OFFSET,
                  {
                    duration: Math.max(90, Math.min(150, (1000 * (tx - DELETE_EXIT_OFFSET)) / Math.max(-vx, 1))),
                    easing: Easing.linear,
                  },
                  (finished) => {
                    if (finished) {
                      scheduleOnRN(commitSwipeDelete);
                    }
                  }
                )
              );
            }
            return;
          }

          armedDirection.set(0);
          settleDirection.set(shouldToggle ? 1 : Math.sign(tx));

          if (shouldToggle) {
            scheduleOnRN(commitSwipeToggle);
          }

          if (reducedMotion) {
            translateX.set(withTiming(0, { duration: MOTION_DURATIONS.instant }));
          } else {
            translateX.set(
              withSpring(0, {
                ...MOTION_SPRINGS.cardReturn,
                velocity: vx,
                overshootClamping: true,
              })
            );
          }
        })
        .onFinalize((_event, success) => {
          'worklet';
          const wasActive = didPanActivate.get() === 1;
          didPanActivate.set(0);
          if (success || !wasActive || isCommittingDelete.get() === 1) return;
          if (translateX.get() !== 0) {
            settleDirection.set(Math.sign(translateX.get()));
            armedDirection.set(0);
            translateX.set(
              reducedMotion
                ? withTiming(0, { duration: MOTION_DURATIONS.instant })
                : withSpring(0, { ...MOTION_SPRINGS.cardReturn, overshootClamping: true })
            );
          }
        }),
    [
      armedDirection,
      commitSwipeDelete,
      commitSwipeToggle,
      didPanActivate,
      fireThresholdHaptic,
      bodyPress,
      isCommittingDelete,
      reducedMotion,
      settleDirection,
      soundDelete,
      translateX,
    ]
  );

  const cardSwipeStyle = useAnimatedStyle(() => {
    const tx = translateX.get();
    if (reducedMotion) {
      return {
        transform: [{ translateX: tx }],
      };
    }

    const tiltDeg = interpolate(tx, [-140, 0, 140], [-2, 0, 2], Extrapolation.CLAMP);
    const liftScale = interpolate(Math.abs(tx), [0, 28], [1, 1.015], Extrapolation.CLAMP);

    return {
      transform: [
        { translateX: tx },
        { rotateZ: `${tiltDeg}deg` },
        { scale: liftScale },
      ],
    };
  });

  const rightActionRailStyle = useAnimatedStyle(() => {
    const tx = translateX.get();
    if (settleDirection.get() < 0 || tx <= 0) return { opacity: 0 };
    const opacity = interpolate(
      tx,
      [6, 36, GESTURE_THRESHOLDS.swipeDistance],
      [0, 0.82, 1],
      Extrapolation.CLAMP
    );
    return { opacity };
  });

  const rightActionBadgeStyle = useAnimatedStyle(() => {
    const tx = translateX.get();
    const scale = reducedMotion
      ? 1
      : interpolate(
          tx,
          [20, GESTURE_THRESHOLDS.swipeDistance, SOFT_SWIPE_LIMIT],
          [0.88, 1.06, 1.02],
          Extrapolation.CLAMP
        );
    return { transform: [{ scale }] };
  });

  const leftDeleteRailStyle = useAnimatedStyle(() => {
    const tx = translateX.get();
    if (settleDirection.get() > 0 || tx >= 0) return { opacity: 0 };
    const opacity = interpolate(
      tx,
      [-6, -36, -GESTURE_THRESHOLDS.swipeDistance],
      [0, 0.82, 1],
      Extrapolation.CLAMP
    );
    return { opacity };
  });

  const leftDeleteBadgeStyle = useAnimatedStyle(() => {
    const tx = translateX.get();
    const scale = reducedMotion
      ? 1
      : interpolate(
          tx,
          [-20, -GESTURE_THRESHOLDS.swipeDistance, -SOFT_SWIPE_LIMIT],
          [0.88, 1.06, 1.02],
          Extrapolation.CLAMP
        );
    return { transform: [{ scale }] };
  });

  const completionFrameStyle = useAnimatedStyle(() => ({ opacity: completionFrame.get() }));

  const washStyle = useAnimatedStyle(() => ({ opacity: sink.get() }));
  const liftStyle = useAnimatedStyle(() => ({ opacity: 1 - sink.get() }));
  const bodyPressStyle = useAnimatedStyle(() => ({ opacity: bodyPress.get() }));
  const bodyAnimStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.get(),
  }));

  // The thin task edge follows the gesture instead of carrying the resting
  // task-priority color into the completion preview.
  const gel = useGel();
  const sunkFace = gel.done ?? palette.bgSecondary;
  const restingPriorityColor = gel.tint(item.completed ? palette.success : priorityColor);
  const priorityEdgeStyle = useAnimatedStyle(() => {
    const distance = translateX.get();
    const settled = settleDirection.get();
    return {
      backgroundColor: distance > 8 && settled >= 0
        ? palette.success
        : distance < -8 && settled <= 0 ? palette.danger : restingPriorityColor,
    };
  }, [palette.danger, palette.success, restingPriorityColor, settleDirection, translateX]);
  const material = useMaterial();
  const raisedLinked = !settings.liquidGlass && isFocusLinked && !item.completed;
  // A virtualized web row is remounted by scrolling. Do not treat that as a new task.
  // Keep swipe and completion motion; those are driven by the user, not virtualization.
  const animateCellLifecycle = Platform.OS !== 'web' && !reducedMotion;

  return (
    <Animated.View
      entering={!animateCellLifecycle ? undefined
        : arrival?.from === 'left' ? SlideInLeft.springify().damping(MOTION_SPRINGS.cardHome.damping).stiffness(MOTION_SPRINGS.cardHome.stiffness).mass(MOTION_SPRINGS.cardHome.mass)
        : arrival?.from === 'sheet' ? flyFrom(arrival.y)
        : FadeInDown.duration(MOTION_DURATIONS.fast + 20)}
      exiting={animateCellLifecycle ? FadeOut.duration(MOTION_DURATIONS.instant) : undefined}
      layout={
        animateCellLifecycle
          ? LinearTransition.duration(MOTION_DURATIONS.reorder).easing(MOTION_CURVES.glide)
          : undefined
      }
      {...listRowMarker(item.id)}
      style={[styles.cardMargin, away && styles.away]}
    >
      <View {...scrollEdge(reducedMotion, settings.liquidGlass || hasOwnFinish(palette.mode))} style={styles.swipeContainer}>
        {/* Arka eylem rayları: yumuşak anlamsal successSoft / dangerSoft tonları */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.railsLayer]}>
          <Animated.View
            testID="task-complete-rail"
            style={[
              StyleSheet.absoluteFill,
              styles.railBase,
              styles.completeRail,
              {
                backgroundColor: palette.successSoft,
                borderColor: palette.success,
              },
              rightActionRailStyle,
            ]}
          >
            <Animated.View style={[styles.railBadge, rightActionBadgeStyle]}>
              {railDone ? (
                <UndoPixelIcon size={15} color={palette.success} />
              ) : (
                <CheckPixelIcon size={16} color={palette.success} />
              )}
              <Text
                style={[
                  styles.railLabel,
                  { color: palette.text.success, fontFamily: FONTS.uiBold },
                ]}
              >
                {railDone ? t('Geri al', 'Undo') : t('Tamamla', 'Done')}
              </Text>
            </Animated.View>
          </Animated.View>

          <Animated.View
            testID="task-delete-rail"
            style={[
              StyleSheet.absoluteFill,
              styles.railBase,
              styles.deleteRail,
              {
                backgroundColor: palette.dangerSoft,
                borderColor: palette.danger,
              },
              leftDeleteRailStyle,
            ]}
          >
            <Animated.View style={[styles.railBadge, leftDeleteBadgeStyle]}>
              <Text
                style={[
                  styles.railLabel,
                  { color: palette.text.danger, fontFamily: FONTS.uiBold },
                ]}
              >
                {t('Sil', 'Delete')}
              </Text>
              <TrashPixelIcon size={15} color={palette.danger} />
            </Animated.View>
          </Animated.View>
        </View>

        {/* 1:1 parmak takipli rafine editöryal kart yüzeyi */}
        <GestureDetector gesture={panGesture} touchAction="pan-y">
          <Animated.View style={[styles.cardShadowWrap, cardSwipeStyle]}>
            {sunk ? null : <Animated.View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, styles.lift, material.rowLift, liftStyle]} />}
            <View
              ref={flightSource}
              {...ultraSurface(palette.mode, sunk ? 'row-rest' : 'row')} testID={raisedLinked ? 'task-linked-material' : 'task-normal-material'}
              collapsable={false}
              style={[
                styles.cardSurface,
                sunk ? null : material.rowFace,
                {
                  backgroundColor: sunk ? sunkFace : raisedLinked ? palette.surfaceElevated : palette.surface,
                  borderColor: sunk ? palette.divider : raisedLinked ? palette.brand.primaryBorder : palette.borderSubtle,
                },
              ]}
            >
              {sunk ? null : <Animated.View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, { backgroundColor: sunkFace }, washStyle]} />}
              {/* Dokunuş bütün satırı aydınlatır; vurgu kartın köşelerini izler. */}
              <Animated.View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, { backgroundColor: palette.surfaceInteractive }, bodyPressStyle]} />
              <Animated.View
                testID="task-completion-frame"
                pointerEvents="none"
                accessible={false}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                aria-hidden
                style={[styles.completionFrame, { borderColor: palette.success }, completionFrameStyle]}
              />
              {/* Ölçülü 3px anlamsal öncelik kenar çizgisi */}
              <Animated.View
                testID="task-priority-edge"
                style={[styles.priorityEdge, gel.tube, gel.tube && styles.gelEdge, { opacity: item.completed ? 0.55 : 0.9 }, priorityEdgeStyle]}
              />

              <View style={styles.cardMainColumn}>
                <View style={styles.rowBody}>
                  {/* Ergonomik onay kutusu */}
                  <Pressable
                    {...OWN_SOUND}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: item.completed }} aria-checked={item.completed}
                    accessibilityLabel={item.title}
                    onPress={() => onToggle(item.id)}
                    style={styles.checkboxHit}
                  >
                    {({ pressed }) => <StampCheck checked={item.completed} pressed={pressed} motionActive={motionActive} />}
                  </Pressable>

                  {/* Görev metni: düzenleme tuşu yazının altında bütün alanı kaplar, alt adım tuşu onun üstünde ayrı durur. */}
                  <View style={styles.textArea}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t(`Görevi düzenle: ${item.title}`, `Edit task: ${item.title}`)}
                      onPress={() => onEdit(item)}
                      onPressIn={() => bodyPress.set(withTiming(1, { duration: MOTION_DURATIONS.pressIn }))}
                      onPressOut={() => bodyPress.set(withTiming(0, { duration: MOTION_DURATIONS.pressOut }))}
                      style={StyleSheet.absoluteFill}
                    />
                    <Animated.View pointerEvents="box-none" style={[styles.textBlock, bodyAnimStyle]}>
                      <View {...SEEN_ONLY} style={styles.textBlock}>
                        <StrikeText done={item.completed} motionActive={motionActive} color={item.completed ? palette.inkMuted : palette.ink}
                          style={[styles.title, { fontFamily: FONTS.uiSemiBold }]}>
                          {item.title}
                        </StrikeText>

                        {item.note ? (
                          <Text
                            numberOfLines={2}
                            style={[styles.note, { color: palette.inkMuted, fontFamily: FONTS.ui }]}
                          >
                            {item.note}
                          </Text>
                        ) : null}
                      </View>

                      <View pointerEvents="box-none" style={styles.microMeta}>
                        <View {...SEEN_ONLY} style={styles.metaCategory}>
                          <View style={[styles.catDot, gel.dot, { backgroundColor: gel.tint(categoryColor) }]} />
                          <Text
                            style={[
                              styles.metaText,
                              { color: item.completed ? palette.inkMuted : palette.inkSubtle, fontFamily: FONTS.uiMedium },
                            ]}
                          >
                            {getCategoryLabel(category.id, lang)}
                          </Text>
                        </View>

                        {scheduleBadgeLabel ? (
                          <View
                            {...SEEN_ONLY}
                            style={[
                              styles.schedulePill,
                              {
                                backgroundColor: palette.surfaceSecondary,
                                borderColor: palette.borderSubtle,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.schedulePillText,
                                { color: palette.inkMuted, fontFamily: FONTS.uiMedium },
                              ]}
                            >
                              {scheduleBadgeLabel}
                            </Text>
                          </View>
                        ) : null}

                        {subtaskProgress.total > 0 ? (
                          <Pressable
                            {...PRESS_AT_ONCE}
                            accessibilityRole="button"
                            accessibilityState={{ expanded: subtasksExpanded }} aria-expanded={subtasksExpanded}
                            accessibilityLabel={t(
                              `Alt adımlar: ${subtaskProgress.done}/${subtaskProgress.total}`,
                              `Subtasks: ${subtaskProgress.done}/${subtaskProgress.total}`
                            )}
                            onPress={() => {
                              void triggerSelectHaptic(settings.hapticsEnabled);
                              setSubtasksExpanded((prev) => !prev);
                            }}
                            style={styles.subtaskPillHit}
                          >
                            <View
                              style={[
                                styles.subtaskPill,
                                {
                                  backgroundColor: subtasksComplete ? palette.successSoft
                                    : subtasksExpanded ? palette.brand.primarySoft : palette.surfaceSecondary,
                                  borderColor: subtasksComplete ? palette.success
                                    : subtasksExpanded ? palette.brand.primaryBorder : palette.borderSubtle,
                                },
                              ]}
                            >
                              <RollingText silent height={16} still={!motionActive} value={`${subtaskProgress.done}/${subtaskProgress.total}`}
                                textStyle={[styles.subtaskPillText, NUMERIC_TEXT_STYLE, { color: subtaskInk, fontFamily: FONTS.numeric }]} />
                              <DisclosureGlyph open={subtasksExpanded} color={subtaskInk} />
                            </View>
                          </Pressable>
                        ) : null}

                        {typeof item.pomodoroCount === 'number' && item.pomodoroCount > 0 ? (
                          <View
                            {...SEEN_ONLY}
                            style={[
                              styles.focusPill,
                              {
                                backgroundColor: palette.warningSoft,
                                borderColor: palette.warning,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.focusPillText,
                                NUMERIC_TEXT_STYLE,
                                { color: palette.text.warning, fontFamily: FONTS.numeric },
                              ]}
                            >
                              {item.pomodoroCount}×
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </Animated.View>
                  </View>

                  {/* Sakin sağ eylemler: Odaklan + Sil (aksan yalnızca birincil CTA'da) */}
                  <View style={styles.rightActions}>
                    {/* Yeri hep durur: görev bitince yazı yeniden satırlara bölünmez. */}
                    {onFocus ? (
                      <Animated.View style={[styles.actionSlot, liftStyle]} pointerEvents={item.completed ? 'none' : 'auto'} aria-hidden={item.completed || undefined}
                        importantForAccessibility={item.completed ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={item.completed}>
                      <TactilePressable
                        disabled={item.completed}
                        accessibilityRole="button"
                        accessibilityLabel={t(
                          `Odak’a taşı: ${item.title}`,
                          `Send to Focus: ${item.title}`
                        )}
                        onPress={() => onFocus(item, flightSource.current)}
                        sink={0.1}
                        style={styles.actionHit}
                      >
                        <View style={[styles.actionBtn, gel.dot && [styles.roundKey, material.key], { backgroundColor: palette.surfaceSecondary, borderColor: palette.borderSubtle }]}>
                          <PlayPixelIcon size={gel.dot ? 17 : 13} color={gel.dot ? palette.brand.primary : palette.inkMuted} />
                        </View>
                      </TactilePressable>
                      </Animated.View>
                    ) : null}

                    <TactilePressable
                      accessibilityRole="button"
                      accessibilityLabel={t(`Görevi sil: ${item.title}`, `Delete task: ${item.title}`)}
                      {...OWN_SOUND}
                      onPress={handleDeletePress}
                      sink={0.14}
                      style={styles.deleteHit}
                    >
                      <ClosePixelIcon size={13} color={palette.inkSubtle} />
                    </TactilePressable>
                  </View>
                </View>

                {item.subtasks && item.subtasks.length > 0 ? (
                  <Collapsible open={subtasksExpanded} animateHeight={Platform.OS === 'web'}
                    style={[styles.subtasksDrawer, { borderTopColor: palette.divider, backgroundColor: palette.bgSecondary }]}>
                    {item.subtasks.map((sub) => (
                      <TactilePressable
                        key={sub.id}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: sub.done }} aria-checked={sub.done}
                        accessibilityLabel={t(`Alt adım: ${sub.title}`, `Subtask: ${sub.title}`)}
                        {...OWN_SOUND}
                        onPress={() => onToggleSubtask?.(item.id, sub.id)}
                        sink={0.012}
                        backgroundColor={palette.bgSecondary}
                        pressedBackgroundColor={palette.surfaceInteractive}
                        style={styles.subtaskCheckRow}
                      >
                        <StampCheck checked={sub.done} size={18} contact={SUBTASK_CONTACT_MS} motionActive={motionActive} restBackground={palette.surface} />
                        <StrikeText done={sub.done} motionActive={motionActive} color={sub.done ? palette.inkMuted : palette.ink}
                          style={[styles.subtaskTitle, { fontFamily: FONTS.uiMedium }]}>
                          {sub.title}
                        </StrikeText>
                      </TactilePressable>
                    ))}
                  </Collapsible>
                ) : null}
              </View>
            </View>
          </Animated.View>
        </GestureDetector>
      </View>
    </Animated.View>
  );
});

/** Alt adımın sesi dosyasının başında; işaret de hemen iner. */
const SUBTASK_CONTACT_MS = 30;

/** Yerel uygulamada yeni görev, yazıldığı kutunun yüksekliğinden satırına iner. */
function flyFrom(y: number) {
  return (values: EntryAnimationsValues) => {
    'worklet';
    const over = { duration: FLIGHT_OVER_MS, easing: MOTION_CURVES.move };
    const down = { duration: FLIGHT_CONTACT_MS - FLIGHT_OVER_MS, easing: MOTION_CURVES.exit };
    return {
      initialValues: { opacity: 0, transform: [{ translateY: y - values.targetGlobalOriginY }] },
      animations: {
        opacity: withTiming(1, { duration: 80 }),
        transform: [{ translateY: withSequence(withTiming(-FLIGHT_LIFT, over), withTiming(0, down)) }],
      },
    };
  };
}

const styles = StyleSheet.create({
  lift: { borderRadius: RADIUS.md },
  away: { opacity: 0 },
  completionFrame: {
    position: 'absolute',
    top: 0, right: 0, bottom: 0, left: 0,
    borderWidth: 2,
    borderRadius: RADIUS.md,
    zIndex: 1,
  },
  cardMargin: {
    marginBottom: 9,
    width: '100%',
    minWidth: 0,
  },
  swipeContainer: {
    position: 'relative',
    width: '100%',
    minWidth: 0,
  },
  railsLayer: {
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  railBase: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  completeRail: {
    justifyContent: 'flex-start',
  },
  deleteRail: {
    justifyContent: 'flex-end',
  },
  railBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  railLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  cardShadowWrap: {
    width: '100%',
    minWidth: 0,
    borderRadius: RADIUS.md,
  },
  cardSurface: {
    width: '100%',
    minWidth: 0,
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  // Kartın kenarını boyamak yerine içeride duran ince bir ışık.
  priorityEdge: {
    width: 3,
    flexShrink: 0,
    marginLeft: 5,
    marginVertical: 11,
    borderRadius: 2,
  },
  cardMainColumn: {
    flex: 1,
    minWidth: 0,
  },
  rowBody: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  // Kutu 22 piksel görünür; dokunma alanı kartın sol kenarından metne kadar bütün yükseklik.
  checkboxHit: {
    alignSelf: 'stretch',
    minHeight: MIN_TOUCH_TARGET,
    paddingLeft: 10,
    paddingRight: 12,
    justifyContent: 'center',
    flexShrink: 0,
  },
  textArea: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 13,
  },
  textBlock: {
    minWidth: 0,
    gap: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
    flexShrink: 1,
  },
  note: {
    fontSize: 12.5,
    fontWeight: '400',
    lineHeight: 18,
    flexShrink: 1,
  },
  microMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  metaCategory: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  schedulePill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  schedulePillText: {
    fontSize: 12,
    fontWeight: '500',
  },
  // 22 piksel yer tutar; dokunma alanı üstteki yazıya değmeden daha çok aşağıya, kartın boş kenarına taşar.
  subtaskPillHit: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    marginTop: -9,
    marginBottom: -13,
    paddingBottom: 4,
    paddingHorizontal: 2,
    justifyContent: 'center',
  },
  subtaskPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  subtaskPillText: {
    fontSize: 12,
  },
  subtasksDrawer: {
    borderTopWidth: 1,
    paddingVertical: 3,
  },
  subtaskCheckRow: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 47,
    paddingRight: 14,
    gap: 11,
  },
  subtaskTitle: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 19,
    flexShrink: 1,
  },
  catDot: {
    width: 6,
    height: 6,
    borderRadius: 2,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  focusPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  focusPillText: {
    fontSize: 12,
  },
  rightActions: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'stretch',
    flexShrink: 0,
  },
  // Düğme, onay kutusu ve silme işaretiyle aynı eksende durur.
  actionSlot: { justifyContent: 'center' },
  actionHit: {
    width: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtn: {
    width: 34,
    height: 34,
    borderWidth: 1,
    borderRadius: airRadius('key'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundKey: { width: 38, height: 38, borderRadius: 19 },
  gelEdge: { width: 5 },
  deleteHit: {
    width: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
