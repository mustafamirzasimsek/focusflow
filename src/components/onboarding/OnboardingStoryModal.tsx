import { useMascotName, withMascotName } from '@/context/MascotContext';
import { GuidedTour } from './GuidedTour';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Pressable,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { MemoryCardIcon, ThemeConsoleIcon, TimerPixelIcon } from '@/components/icons/RetroIcons';
import { MascotAvatar } from '@/components/onboarding/MascotAvatar';
import { getOnboardingScenes, type OnboardingScene } from '@/components/onboarding/onboardingData';
import { SceneVisuals } from '@/components/onboarding/SceneVisuals';
import { StoryProgressBar } from '@/components/onboarding/StoryProgressBar';
import { BevelButton } from '@/components/ui/BevelBox';
import { useOnboarding } from '@/context/OnboardingContext';
import { useI18n } from '@/i18n/useI18n';
import {
  GESTURE_THRESHOLDS,
  MOTION_CURVES,
  MOTION_DURATIONS,
  MOTION_SPRINGS,
  useMotionPreference,
} from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import {
  FONTS,
  NUMERIC_TEXT_STYLE,
  RADIUS,
  SPACING,
} from '@/theme/tokens';
import { feel } from '@/utils/feel';
import { triggerSelectHaptic } from '@/utils/haptics';

const STORY_SWIPE_DISTANCE = 56;
const PAGE_MS = 340;
const FINISH_DELAY_MS = 260;

/** Tanıtımın bir sayfası: komşularıyla birlikte, ekranın kenarına kadar kayar. */
function StoryPage({ index, track, distance, active, children }: {
  index: number; track: SharedValue<number>; distance: number; active: boolean; children: React.ReactNode;
}) {
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: (index - track.get()) * distance }] }), [distance, index]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, place]} pointerEvents={active ? 'auto' : 'none'} aria-hidden={!active || undefined}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'} accessibilityElementsHidden={!active}>
      {children}
    </Animated.View>
  );
}

function StoryScene({ scene, compact, finishing }: { scene: OnboardingScene; compact: boolean; finishing: boolean }) {
  const { palette } = useAppTheme();
  const mascotName = useMascotName();
  return (
    <ScrollView bounces={false} showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.stageScrollContent, compact && styles.stageScrollContentCompact]}>
      <View style={styles.stageCard}>
        {scene.id === 'launch' ? <LaunchFinale scene={scene} compact={compact} finishing={finishing} /> : <>
          <View accessible accessibilityRole="image" accessibilityLabel={withMascotName(scene.mascotAccessibilityLabel, mascotName)}
            style={[styles.mascotWrap, compact && styles.mascotWrapCompact]}>
            <MascotAvatar scene={scene.id} size={compact ? 84 : 112} celebrating={finishing} />
          </View>
          <View style={[styles.copyBlock, compact && styles.copyBlockCompact]}>
            <Text style={[styles.eyebrow, { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold }]}>{scene.eyebrow}</Text>
            <Text accessibilityRole="header"
              style={[styles.title, compact && styles.titleCompact, { color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700' }]}>
              {withMascotName(scene.title, mascotName)}
            </Text>
            <Text style={[styles.description, compact && styles.descriptionCompact, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
              {scene.description}
            </Text>
          </View>
          <View style={[styles.visualWrap, compact && styles.visualWrapCompact]}>
            <SceneVisuals scene={scene.id} compact={compact} />
          </View>
        </>}
      </View>
    </ScrollView>
  );
}

interface OnboardingStoryContentProps {
  initialSceneIndex: number;
}

function LaunchFinale({ scene, compact, finishing }: { scene: OnboardingScene; compact: boolean; finishing: boolean }) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const mascotName = useMascotName();
  const size = compact ? 152 : 190;
  return (
    <View style={styles.finaleLayout}>
      <View accessible accessibilityRole="image" accessibilityLabel={withMascotName(scene.mascotAccessibilityLabel, mascotName)}
        style={[styles.finaleOrbit, { width: size, height: size, borderRadius: size / 2, borderColor: palette.borderSubtle }]}>
        <View style={[styles.finaleHalo, { backgroundColor: palette.brand.primarySoft, borderColor: palette.borderSubtle, borderRadius: size / 2 }]} />
        <View style={[styles.finalePixel, styles.finalePixelTop, { backgroundColor: palette.brand.primary }]} />
        <View style={[styles.finalePixel, styles.finalePixelBottom, { backgroundColor: palette.brand.primary }]} />
        <MascotAvatar scene="launch" size={compact ? 98 : 124} celebrating={finishing} />
      </View>

      <View style={styles.finaleCopy}>
        <Text style={[styles.eyebrow, { color: palette.inkMuted, fontFamily: FONTS.monoSemiBold }]}>{scene.eyebrow}</Text>
        <Text accessibilityRole="header" style={[styles.finaleTitle, compact && styles.finaleTitleCompact, { color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700' }]}>{withMascotName(scene.title, mascotName)}</Text>
        <Text style={[styles.description, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>{scene.description}</Text>
      </View>

      <View style={[styles.finalePath, { backgroundColor: palette.surface, borderColor: palette.borderSubtle }]}>
        <View style={styles.finaleStep}>
          <MemoryCardIcon size={17} color={palette.brand.primary} />
          <Text style={[styles.finaleStepText, { color: palette.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }]}>{t('Görevini seç', 'Choose a task')}</Text>
        </View>
        <Text accessible={false} style={[styles.finaleArrow, { color: palette.inkMuted }]}>›</Text>
        <View style={styles.finaleStep}>
          <TimerPixelIcon size={17} color={palette.brand.primary} />
          <Text style={[styles.finaleStepText, { color: palette.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }]}>{t('Sayacı başlat', 'Start the timer')}</Text>
        </View>
      </View>
    </View>
  );
}

function OnboardingStoryContent({ initialSceneIndex }: OnboardingStoryContentProps) {
  const { palette, settings, toggleThemeMode } = useAppTheme();
  const { lang, t } = useI18n();
  const mascotName = useMascotName();
  const { reducedMotion } = useMotionPreference();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const {
    isPreviewMode,
    isReplay,
    isDevToolsEnabled,
    completeOnboarding,
    startGuidedTour,
    skipOnboarding,
    restartPreview,
    closePreview,
    resetCompletion,
  } = useOnboarding();

  const scenes = useMemo(() => getOnboardingScenes(lang), [lang]);
  const totalScenes = scenes.length;
  const lastIndex = totalScenes - 1;
  const clampedInitial = Math.max(0, Math.min(lastIndex, initialSceneIndex));
  const compact = height < 720;

  const [currentIndex, setCurrentIndex] = useState(clampedInitial);
  const [isFinishing, setIsFinishing] = useState(false);

  const storyRoot = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const root = storyRoot.current as unknown as HTMLElement | null;
    if (!root) return;
    root.setAttribute('tabindex', '-1');
    root.focus({ preventScroll: true });
    return () => {
      if (!isReplay) return;
      requestAnimationFrame(() => {
        if (!document.querySelector('[data-testid="buti-guided-tour"]')) {
          document.querySelector<HTMLElement>('[aria-current="page"]')?.focus({ preventScroll: true });
        }
      });
    };
  }, [isReplay]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isFinishing) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (isPreviewMode) closePreview();
        else skipOnboarding();
        return;
      }
      if (event.key !== 'Tab') return;
      const root = storyRoot.current as unknown as HTMLElement | null;
      if (!root) return;
      const controls = Array.from(root.querySelectorAll<HTMLElement>(
        'button, a[href], [tabindex="0"]'
      )).filter((control) => control.tabIndex >= 0 && control.getClientRects().length > 0
        && !control.hasAttribute('disabled') && control.getAttribute('aria-disabled') !== 'true');
      const active = document.activeElement;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!first || !last || !root.contains(active) || (event.shiftKey ? active === first || active === root : active === last)) {
        event.preventDefault();
        (event.shiftKey ? last ?? root : first ?? root).focus({ preventScroll: true });
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [closePreview, isFinishing, isPreviewMode, skipOnboarding]);

  const finishTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const overlayOpacity = useSharedValue(reducedMotion ? 1 : 0);
  // Sayfaların yeri tek değerdir: 1.4, birinci ile ikincinin arasında demek. Parmak da düğme de onu yürütür.
  const track = useSharedValue(clampedInitial);
  const grabbed = useSharedValue(clampedInitial);
  const [onStage, setOnStage] = useState<readonly number[]>([clampedInitial]);
  const settleStage = useCallback((index: number) => setOnStage([index]), []);
  const showNeighbours = useCallback(() => {
    setOnStage([currentIndex - 1, currentIndex, currentIndex + 1].filter((index) => index >= 0 && index <= lastIndex));
  }, [currentIndex, lastIndex]);

  useEffect(() => {
    if (reducedMotion) {
      overlayOpacity.set(1);
    } else {
      overlayOpacity.set(
        withTiming(1, {
          duration: MOTION_DURATIONS.fast,
          easing: Easing.out(Easing.cubic),
        })
      );
    }

  }, [overlayOpacity, reducedMotion]);

  useEffect(() => () => {
    if (finishTimeoutRef.current) clearTimeout(finishTimeoutRef.current);
  }, []);

  const turnTo = useCallback((index: number) => {
    cancelAnimation(track);
    if (reducedMotion) {
      track.set(index);
      setOnStage([index]);
      return;
    }
    setOnStage((shown) => shown.includes(index) ? shown : [...shown, index]);
    track.set(withTiming(index, { duration: PAGE_MS, easing: MOTION_CURVES.enter, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished) scheduleOnRN(settleStage, index);
    }));
  }, [reducedMotion, settleStage, track]);

  const goToScene = useCallback(
    (nextIndex: number) => {
      if (isFinishing) return;
      const bounded = Math.max(0, Math.min(lastIndex, nextIndex));
      if (bounded === currentIndex) return;

      void triggerSelectHaptic(settings.hapticsEnabled);
      setCurrentIndex(bounded);
      turnTo(bounded);
    },
    [
      currentIndex,
      isFinishing,
      lastIndex,
      settings.hapticsEnabled,
      turnTo,
    ]
  );

  const stepScene = useCallback(
    (delta: 1 | -1) => {
      goToScene(currentIndex + delta);
    },
    [currentIndex, goToScene]
  );

  const handleFinish = useCallback(() => {
    if (isFinishing) return;
    setIsFinishing(true);
    feel('saved', settings);

    const finalize = () => {
      if (isPreviewMode) {
        closePreview();
      } else {
        completeOnboarding();
      }
    };

    if (reducedMotion) {
      finalize();
      return;
    }

    overlayOpacity.set(
      withTiming(0, {
        duration: FINISH_DELAY_MS,
        easing: Easing.inOut(Easing.cubic),
      })
    );

    finishTimeoutRef.current = setTimeout(() => {
      finalize();
    }, FINISH_DELAY_MS);
  }, [
    closePreview,
    completeOnboarding,
    isFinishing,
    isPreviewMode,
    overlayOpacity,
    reducedMotion,
    settings,
  ]);

  const handleSkipOrClose = useCallback(() => {
    if (isFinishing) return;
    void triggerSelectHaptic(settings.hapticsEnabled);
    if (isPreviewMode) {
      closePreview();
    } else {
      skipOnboarding();
    }
  }, [
    closePreview,
    isFinishing,
    isPreviewMode,
    settings.hapticsEnabled,
    skipOnboarding,
  ]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (currentIndex > 0) {
        stepScene(-1);
        return true;
      }
      if (isPreviewMode) {
        closePreview();
        return true;
      }
      return true;
    });

    return () => subscription.remove();
  }, [closePreview, currentIndex, isPreviewMode, stepScene]);

  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex < lastIndex;
  const isFinalScene = currentIndex === lastIndex;
  const scene = scenes[currentIndex] ?? scenes[0];
  const offersTour = isFinalScene && (!isPreviewMode || isReplay);
  const primaryLabel = offersTour ? t(`${mascotName} ile gez`, `Take the tour with ${mascotName}`) : scene.primaryLabel;

  const panGesture = useMemo(() => {
    const back = (velocity: number) => {
      'worklet';
      track.set(reducedMotion ? withTiming(currentIndex, { duration: MOTION_DURATIONS.instant })
        : withSpring(currentIndex, { ...MOTION_SPRINGS.cardReturn, velocity: -velocity / width }, (finished) => {
          if (finished) scheduleOnRN(settleStage, currentIndex);
        }));
    };
    return Gesture.Pan()
      .activeOffsetX([-14, 14])
      .failOffsetY([-12, 12])
      .onStart(() => {
        cancelAnimation(track);
        grabbed.set(track.get());
        scheduleOnRN(showNeighbours);
      })
      .onUpdate((event) => {
        const at = grabbed.get() - event.translationX / width;
        const edge = Math.max(0, Math.min(lastIndex, at));
        track.set(edge + (at - edge) * GESTURE_THRESHOLDS.rubberBandFactor);
      })
      .onEnd((event) => {
        const tx = event.translationX;
        const vx = event.velocityX;
        const swipeNext = canGoNext && (tx <= -STORY_SWIPE_DISTANCE || (vx <= -GESTURE_THRESHOLDS.swipeVelocity && tx < -14));
        const swipePrev = canGoPrev && (tx >= STORY_SWIPE_DISTANCE || (vx >= GESTURE_THRESHOLDS.swipeVelocity && tx > 14));
        if (swipeNext) scheduleOnRN(stepScene, 1);
        else if (swipePrev) scheduleOnRN(stepScene, -1);
        else back(vx);
      })
      .onFinalize((_event, success) => {
        if (!success && track.get() !== currentIndex) back(0);
      });
  }, [canGoNext, canGoPrev, currentIndex, grabbed, lastIndex, reducedMotion, settleStage, showNeighbours, stepScene, track, width]);

  const rootAnimatedStyle = useAnimatedStyle(() => ({ opacity: overlayOpacity.get() }));

  const topPad = Math.max(insets.top, compact ? 12 : 18);
  const bottomPad = Math.max(insets.bottom, compact ? 12 : 18);
  const stepCounterLabel = `${String(currentIndex + 1).padStart(2, '0')} / ${String(
    totalScenes
  ).padStart(2, '0')}`;

  return (
    <Animated.View
      ref={storyRoot}
      role="dialog"
      aria-modal
      accessibilityLabel={t('Butino tanıtımı', 'Butino tour')}
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        styles.overlayRoot,
        rootAnimatedStyle,
        { backgroundColor: palette.bg, paddingTop: topPad, paddingBottom: bottomPad },
      ]}
    >
      <View style={[styles.shell, compact && styles.shellCompact]}>
        {/* Üst Çubuk: İlerleme + Adım Sayacı + Tema / Atla */}
        <View style={styles.topSection}>
          <StoryProgressBar total={totalScenes} currentIndex={currentIndex} />

          <View style={[styles.topMetaRow, compact && styles.topMetaRowCompact]}>
            <View style={styles.topLeftGroup}>
              <Text
                style={[
                  styles.stepCounter,
                  NUMERIC_TEXT_STYLE,
                  { color: palette.inkSubtle, fontFamily: FONTS.numeric },
                ]}
              >
                {stepCounterLabel}
              </Text>

              {isPreviewMode && !isReplay ? (
                <View
                  style={[
                    styles.previewTag,
                    {
                      backgroundColor: palette.surfaceSecondary,
                      borderColor: palette.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.previewTagText,
                      NUMERIC_TEXT_STYLE,
                      { color: palette.inkMuted, fontFamily: FONTS.numeric },
                    ]}
                  >
                    {`${t('ÖNİZLEME', 'PREVIEW')} · ${currentIndex + 1}/${totalScenes}`}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.topRightGroup}>
              {!isReplay && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Temayı değiştir', 'Switch theme')}
                onPress={toggleThemeMode}
                style={({ pressed }) => [
                  styles.iconActionBtn,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderSubtle,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <ThemeConsoleIcon size={15} color={palette.inkMuted} />
              </Pressable>
              )}

              {!isFinalScene || isPreviewMode ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    isReplay
                      ? t('Tanıtımı kapat', 'Close tour')
                      : isPreviewMode
                      ? t('Önizlemeyi kapat', 'Close preview')
                      : t('Tanıtımı atla', 'Skip onboarding')
                  }
                  onPress={handleSkipOrClose}
                  style={({ pressed }) => [
                    styles.skipBtn,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderSubtle,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.skipText,
                      { color: palette.inkMuted, fontFamily: FONTS.uiMedium, fontWeight: '500' },
                    ]}
                  >
                    {isPreviewMode ? t('Kapat', 'Close') : t('Atla', 'Skip')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>

        {/* Orta Sahne: Yatay Kaydırma + Maskot + Metin + Mini Önizleme */}
        <GestureDetector gesture={panGesture}>
          <View style={styles.stageGestureArea}>
            {onStage.map((index) => (
              <StoryPage key={scenes[index].id} index={index} track={track} distance={width} active={index === currentIndex}>
                <StoryScene scene={scenes[index]} compact={compact} finishing={isFinishing} />
              </StoryPage>
            ))}
          </View>
        </GestureDetector>

        {/* Alt Aksiyonlar: Geri + Ana CTA */}
        <View style={[styles.bottomDock, compact && styles.bottomDockCompact]}>
          <View style={styles.ctaRow}>
            {canGoPrev ? (
              <BevelButton
                accessibilityRole="button"
                accessibilityLabel={t('Önceki sahne', 'Previous scene')}
                disabled={isFinishing}
                onPress={() => stepScene(-1)}
                backgroundColor={palette.surfaceSecondary}
                pressedBackgroundColor={palette.surfaceInteractive}
                style={styles.backBtn}
                contentStyle={[styles.ctaContent, compact && styles.ctaContentCompact]}
              >
                <Text
                  style={[
                    styles.backBtnText,
                    { color: palette.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
                  ]}
                >
                  {t('Geri', 'Back')}
                </Text>
              </BevelButton>
            ) : null}

            <BevelButton
              accessibilityRole="button"
              accessibilityLabel={primaryLabel}
              accessibilityState={{ busy: isFinishing }}
              disabled={isFinishing}
              onPress={offersTour ? () => { void startGuidedTour(); } : isFinalScene ? handleFinish : () => stepScene(1)}
              backgroundColor={palette.brand.primary}
              pressedBackgroundColor={palette.brand.primaryPressed}
              style={styles.primaryBtn}
              contentStyle={[styles.ctaContent, compact && styles.ctaContentCompact]}
            >
              <Text
                style={[
                  styles.primaryBtnText,
                  { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold, fontWeight: '700' },
                ]}
              >
                {primaryLabel}
              </Text>
            </BevelButton>
          </View>

          {offersTour && (
            <Pressable accessibilityRole="button" disabled={isFinishing} onPress={handleFinish}
              style={({ pressed }) => ({ minHeight: 44, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 14, opacity: pressed ? 0.75 : 1 })}>
              <Text style={{ color: palette.inkMuted, fontFamily: FONTS.uiSemiBold, fontWeight: '600', fontSize: 13 }}>
                {scene.primaryLabel}
              </Text>
            </Pressable>
          )}

          {/* Yalnızca Geliştirme Ortamında Görünür Önizleme Kontrol Çubuğu */}
          {isDevToolsEnabled && !isReplay ? (
            <View
              style={[
                styles.devBar,
                {
                  backgroundColor: palette.bgSecondary,
                  borderColor: palette.borderSubtle,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Geliştirici önceki sahne"
                accessibilityState={{ disabled: !canGoPrev }}
                disabled={!canGoPrev || isFinishing}
                onPress={() => stepScene(-1)}
                style={({ pressed }) => [
                  styles.devBtn,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderSubtle,
                    opacity: !canGoPrev ? 0.42 : pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.devBtnText,
                    { color: palette.inkMuted, fontFamily: FONTS.monoMedium },
                  ]}
                >
                  {t('‹ Önceki', '‹ Prev')}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Geliştirici sonraki sahne"
                accessibilityState={{ disabled: !canGoNext }}
                disabled={!canGoNext || isFinishing}
                onPress={() => stepScene(1)}
                style={({ pressed }) => [
                  styles.devBtn,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderSubtle,
                    opacity: !canGoNext ? 0.42 : pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.devBtnText,
                    { color: palette.inkMuted, fontFamily: FONTS.monoMedium },
                  ]}
                >
                  {t('Sonraki ›', 'Next ›')}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tanıtımı baştan başlat"
                disabled={isFinishing}
                onPress={() => {
                  void triggerSelectHaptic(settings.hapticsEnabled);
                  if (isPreviewMode) {
                    restartPreview();
                  } else {
                    goToScene(0);
                  }
                }}
                style={({ pressed }) => [
                  styles.devBtn,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderSubtle,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.devBtnText,
                    { color: palette.inkMuted, fontFamily: FONTS.monoMedium },
                  ]}
                >
                  {t('Baştan', 'Restart')}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tanıtım tamamlanma durumunu sıfırla"
                disabled={isFinishing}
                onPress={() => {
                  void triggerSelectHaptic(settings.hapticsEnabled);
                  resetCompletion();
                }}
                style={({ pressed }) => [
                  styles.devBtn,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderSubtle,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.devBtnText,
                    { color: palette.inkMuted, fontFamily: FONTS.monoMedium },
                  ]}
                >
                  {t('Sıfırla', 'Reset')}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}

/**
 * Butino tam ekran, maskot rehberli etkileşimli tanıtım hikayesi.
 * `OnboardingContext` üzerinden otomatik veya geliştirici önizlemesiyle açılır.
 */
export function OnboardingStoryModal() {
  const { isVisible, flow, guidedInitialStage, previewNonce, initialSceneIndex } = useOnboarding();

  if (!isVisible) {
    return null;
  }

  if (flow === 'tour') return <GuidedTour key={previewNonce} initialStage={guidedInitialStage} />;

  return (
    <OnboardingStoryContent
      key={`onboarding-story-${previewNonce}-${initialSceneIndex}`}
      initialSceneIndex={initialSceneIndex}
    />
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    zIndex: 100,
    elevation: 100,
    overflow: 'hidden',
  },
  shell: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: SPACING.lg,
  },
  shellCompact: {
    paddingHorizontal: SPACING.md,
  },
  topSection: {
    width: '100%',
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    gap: 8,
  },
  topMetaRowCompact: {
    marginTop: 8,
  },
  topLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  stepCounter: {
    fontSize: 11,
    letterSpacing: 0.4,
  },
  previewTag: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
  },
  previewTagText: {
    fontSize: 10,
    letterSpacing: 0.3,
  },
  topRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionBtn: {
    width: 32,
    height: 30,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtn: {
    height: 30,
    paddingHorizontal: 11,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    fontSize: 12,
  },
  stageGestureArea: {
    flex: 1,
    width: '100%',
  },
  stageScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: SPACING.md,
  },
  stageScrollContentCompact: {
    paddingVertical: SPACING.sm,
  },
  stageCard: {
    width: '100%',
    alignItems: 'center',
  },
  finaleLayout: {
    width: '100%',
    alignItems: 'center',
    gap: 20,
  },
  finaleOrbit: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  finaleHalo: {
    position: 'absolute',
    top: 12,
    right: 12,
    bottom: 12,
    left: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  finalePixel: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 1,
    transform: [{ rotate: '45deg' }],
  },
  finalePixelTop: { right: 23, top: 23 },
  finalePixelBottom: { left: 23, bottom: 23, opacity: 0.55 },
  finaleCopy: { alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  finaleTitle: { fontSize: 34, lineHeight: 39, letterSpacing: -0.85, textAlign: 'center', maxWidth: 360 },
  finaleTitleCompact: { fontSize: 28, lineHeight: 33, letterSpacing: -0.65 },
  finalePath: {
    alignSelf: 'stretch',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderWidth: 1,
    borderRadius: RADIUS.lg,
  },
  finaleStep: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7 },
  finaleStepText: { flex: 1, fontSize: 12, lineHeight: 17 },
  finaleArrow: { fontSize: 21, lineHeight: 25 },
  mascotWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  mascotWrapCompact: {
    marginBottom: 10,
  },
  copyBlock: {
    width: '100%',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.xs,
  },
  copyBlockCompact: {
    gap: 5,
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 25,
    lineHeight: 31,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  titleCompact: {
    fontSize: 21,
    lineHeight: 26,
  },
  description: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 340,
  },
  descriptionCompact: {
    fontSize: 12,
    lineHeight: 18,
  },
  visualWrap: {
    width: '100%',
    marginTop: 22,
  },
  visualWrapCompact: {
    marginTop: 14,
  },
  bottomDock: {
    width: '100%',
    paddingTop: 12,
    gap: 10,
  },
  bottomDockCompact: {
    paddingTop: 8,
    gap: 7,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  backBtn: {
    flex: 0.36,
  },
  primaryBtn: {
    flex: 1,
  },
  ctaContent: {
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  ctaContentCompact: {
    height: 42,
  },
  backBtnText: {
    fontSize: 14,
    letterSpacing: 0.3,
  },
  primaryBtnText: {
    fontSize: 15,
    letterSpacing: 0.4,
  },
  devBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    padding: 6,
    borderWidth: 1,
    borderRadius: RADIUS.md,
  },
  devBtn: {
    flex: 1,
    height: 28,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  devBtnText: {
    fontSize: 11,
  },
});
