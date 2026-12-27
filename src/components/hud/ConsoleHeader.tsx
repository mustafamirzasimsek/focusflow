import { lightLayer, useMaterial } from '@/theme/material';
import { ultraSurface } from '@/theme/ultraMaterial';
import { useTourAnchor } from '@/components/onboarding/tourAnchor';
import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  SearchPixelIcon,
  SettingsPixelIcon,
  ThemeConsoleIcon,
} from '@/components/icons/RetroIcons';
import { MascotAvatar } from '@/components/onboarding/MascotAvatar';
import { companionName } from '@/components/onboarding/mascotChoices';
import { finishedATask, MOMENT_PRAISE_MS } from '@/components/onboarding/mascotMoments';
import { useMascotMoments } from '@/components/onboarding/useMascotMoments';
import { useCompanion, useMascot } from '@/context/MascotContext';
import { BevelButton } from '@/components/ui/BevelBox';
import { RollingText } from '@/components/ui/RollingText';
import { useAppData } from '@/context/AppDataContext';
import { useI18n } from '@/i18n/useI18n';
import { MOTION_CURVES, MOTION_DURATIONS, MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { useGel } from '@/theme/openAir/gel';
import { bubbleFront, bubbleLook } from '@/theme/openAir/Bubbles';
import { isOpenAir } from '@/types/todo';
import { airRadius, FONTS, NUMERIC_TEXT_STYLE, MIN_TOUCH_TARGET, RADIUS, SPACING, tracking } from '@/theme/tokens';
import { getGreetingTr, type MemoryStats } from '@/utils/todoHelpers';

interface ConsoleHeaderProps {
  stats: MemoryStats;
  searchOpen: boolean;
  onToggleSearch: () => void;
  onOpenSettings: () => void;
  scrollY?: SharedValue<number>;
  isActive?: boolean;
  /** Yan yatırılmış telefonda başlık dar bir sütunda durur. */
  narrow?: boolean;
}

const COMPACT_SCROLL_DISTANCE = 56;
const BUBBLE = 50;
const GLINT_WIDTH = 72;
/** Ortası parlak, iki ucu yumuşak; düz bir parça dolguda delik gibi dururdu. */
const GLINT_LIGHT = lightLayer('linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.8) 50%, rgba(255, 255, 255, 0) 100%)');

/** Günün ilerlemesi: dolgu yeni orana kayar, son görev bitince üstünden bir kez ışık geçer. */
function DayProgressFill({ ratio, color, motionActive }: {
  ratio: number; color: string; motionActive: boolean;
}) {
  const { reducedMotion } = useMotionPreference();
  const still = reducedMotion || !motionActive;
  const fill = useSharedValue(ratio);
  const glint = useSharedValue(1);
  const track = useSharedValue(0);
  const before = useRef(ratio);

  useEffect(() => {
    const completedNow = ratio >= 1 && before.current < 1;
    before.current = ratio;
    fill.set(still ? ratio : withTiming(ratio, {
      duration: MOTION_DURATIONS.slow, easing: MOTION_CURVES.glide, reduceMotion: ReduceMotion.Never,
    }));
    if (completedNow && !still) {
      glint.set(0);
      glint.set(withDelay(MOTION_DURATIONS.normal, withTiming(1, {
        duration: 720, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never,
      })));
    }
  }, [fill, glint, ratio, still]);

  const gel = useGel();
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  const glintStyle = useAnimatedStyle(() => ({
    opacity: glint.get() >= 1 ? 0 : 0.85,
    transform: [{ translateX: interpolate(glint.get(), [0, 1], [-GLINT_WIDTH, track.get()]) }],
  }));
  return (
    <View style={styles.progressLane} onLayout={(event) => { track.set(event.nativeEvent.layout.width); }}>
      <Animated.View style={[styles.progressFill, gel.fill, { backgroundColor: color }, fillStyle]} />
      <Animated.View pointerEvents="none" style={[styles.progressGlint, GLINT_LIGHT, glintStyle]} />
    </View>
  );
}

/** Biten görev maskotu yerinde hoplatır; son görev bitince iki kez hoplar. Boşta kıpırdamaz. */
function MascotHop({ done, all, still, children }: { done: number; all: boolean; still: boolean; children: React.ReactNode }) {
  const hop = useSharedValue(0);
  const before = useRef(done);
  useEffect(() => {
    const finished = done > before.current;
    before.current = done;
    if (!finished || still) return;
    const rise = (height: number) => withSequence(
      withTiming(-0.35, { duration: 80, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }),
      withTiming(height, { duration: 170, easing: MOTION_CURVES.enter, reduceMotion: ReduceMotion.Never }),
      withTiming(0, { duration: 150, easing: MOTION_CURVES.exit, reduceMotion: ReduceMotion.Never }),
      withTiming(-0.22, { duration: 60, easing: MOTION_CURVES.enter, reduceMotion: ReduceMotion.Never }),
      withSpring(0, { ...MOTION_SPRINGS.tactile, reduceMotion: ReduceMotion.Never }),
    );
    hop.set(all ? withSequence(withDelay(120, rise(1.25)), rise(0.8)) : withDelay(60, rise(1)));
  }, [all, done, hop, still]);
  const pose = useAnimatedStyle(() => {
    const height = Math.max(0, hop.get());
    const squash = Math.max(0, -hop.get());
    return { transform: [
      { translateY: -7 * height + 3 * squash },
      { scaleX: 1 + 0.16 * squash - 0.04 * height }, { scaleY: 1 - 0.2 * squash + 0.05 * height },
      { rotateZ: `${4 * height}deg` },
    ] };
  });
  return <Animated.View pointerEvents="none" aria-hidden style={pose}>{children}</Animated.View>;
}

/**
 * Butino Görevler ekranı için editoryal, kaydırmaya duyarlı Grafit / Fildişi üst şerit.
 */
export function ConsoleHeader({
  stats,
  searchOpen,
  onToggleSearch,
  onOpenSettings,
  scrollY,
  isActive = true,
  narrow = false,
}: ConsoleHeaderProps) {
  const { palette, settings, toggleThemeMode } = useAppTheme();
  const material = useMaterial();
  const air = isOpenAir(palette.mode);
  const gel = useGel();
  const mascotAnchor = useTourAnchor('mascot');
  const headerAnchor = useTourAnchor('list-header');
  const { lang, t } = useI18n();
  const { openMascotPicker } = useMascot();
  const mascotId = useCompanion();
  const mascotName = companionName(mascotId, lang);
  const { pose: mascotPose, nudge: nudgeMascot } = useMascotMoments(mascotId, isActive);
  const { completedCount, totalCount } = stats;
  const counted = useRef({ completedCount, totalCount });
  useEffect(() => {
    const before = counted.current;
    counted.current = { completedCount, totalCount };
    if (finishedATask(before, counted.current)) nudgeMascot(MOMENT_PRAISE_MS);
  }, [completedCount, nudgeMascot, totalCount]);
  const { syncStatus } = useAppData();
  const { reducedMotion } = useMotionPreference();
  const { width, fontScale } = useWindowDimensions();
  const compactHeader = narrow || width < 470 || fontScale > 1.1;
  const stackedHeader = fontScale > 1.25 || width < 345;

  const fallbackScrollY = useSharedValue(0);
  const activeScrollY = scrollY ?? fallbackScrollY;
  const isDark = palette.isDark;
  const outerAnimStyle = useAnimatedStyle(() => {
    const y = activeScrollY.value;
    const shadowOpacity = interpolate(
      y,
      [0, COMPACT_SCROLL_DISTANCE],
      [0, isDark ? 0.36 : 0.1],
      Extrapolation.CLAMP
    );
    const elevation = interpolate(
      y,
      [0, COMPACT_SCROLL_DISTANCE],
      [0, isDark ? 5 : 3],
      Extrapolation.CLAMP
    );

    if (reducedMotion) {
      return {
        marginBottom: SPACING.sm,
        shadowOpacity,
        elevation,
      };
    }

    return {
      marginBottom: interpolate(
        y,
        [0, COMPACT_SCROLL_DISTANCE],
        [SPACING.sm, 4],
        Extrapolation.CLAMP
      ),
      shadowOpacity,
      elevation,
      transform: [
        {
          translateY: interpolate(
            y,
            [0, COMPACT_SCROLL_DISTANCE],
            [0, -1],
            Extrapolation.CLAMP
          ),
        },
      ],
    };
  });

  const innerAnimStyle = useAnimatedStyle(() => {
    if (reducedMotion) {
      return {
        paddingVertical: 11,
        gap: 10,
      };
    }

    const y = activeScrollY.value;
    return {
      paddingVertical: interpolate(
        y,
        [0, COMPACT_SCROLL_DISTANCE],
        [11, 7],
        Extrapolation.CLAMP
      ),
      gap: interpolate(y, [0, COMPACT_SCROLL_DISTANCE], [10, 6], Extrapolation.CLAMP),
    };
  });

  const brandAnimStyle = useAnimatedStyle(() => {
    if (reducedMotion) {
      return {
        transform: [{ scale: 1 }, { translateX: 0 }],
      };
    }

    const y = activeScrollY.value;
    return {
      transform: [
        {
          scale: interpolate(
            y,
            [0, COMPACT_SCROLL_DISTANCE],
            [1, 0.93],
            Extrapolation.CLAMP
          ),
        },
        {
          translateX: interpolate(
            y,
            [0, COMPACT_SCROLL_DISTANCE],
            [0, -4],
            Extrapolation.CLAMP
          ),
        },
      ],
    };
  });

  const scrollDockLineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(activeScrollY.value, [8, 44], [0, 0.9], Extrapolation.CLAMP),
  }));

  const ledColor =
    syncStatus === 'synced'
      ? palette.success
      : syncStatus === 'syncing'
      ? palette.warning
      : syncStatus === 'error'
      ? palette.danger
      : palette.inkSubtle;

  const allCompleted = stats.totalCount > 0 && stats.completedCount === stats.totalCount;
  const greetingText = getGreetingTr(new Date().getHours(), lang);
  const completionRatio =
    stats.totalCount > 0 ? Math.min(1, Math.max(0, stats.completedCount / stats.totalCount)) : 0;

  return (
    <Animated.View
      style={[
        styles.container,
        { shadowColor: palette.bevelDark },
        outerAnimStyle,
      ]}
    >
      <Animated.View ref={headerAnchor} collapsable={false} {...ultraSurface(palette.mode, 'card')} testID={settings.liquidGlass ? 'crystal-task-header' : undefined} style={[styles.panel, material.card, { backgroundColor: palette.surface, borderColor: palette.borderSubtle }]}>
        <Animated.View style={[styles.inner, innerAnimStyle]}>
          <View style={[styles.topRow, stackedHeader && styles.topRowStacked]}>
            <Animated.View style={[styles.brandRow, !stackedHeader && styles.brandRowBeside, brandAnimStyle]}>
              <Pressable
                ref={mascotAnchor}
                testID={`list-mascot-${mascotId}-${settings.themeMode}`}
                accessibilityRole="button"
                accessibilityLabel={air ? t('Puf’a selam ver', 'Say hi to Puf') : t(`Maskotu değiştir: ${mascotName}`, `Change mascot: ${mascotName}`)}
                onPressIn={() => { nudgeMascot(); }}
                onPress={air ? () => { nudgeMascot(); } : openMascotPicker}
                style={({ pressed }) => [
                  styles.mascotSlot,
                  air ? [styles.bubbleSlot, pressed && styles.bubblePressed] : { backgroundColor: pressed ? palette.surfaceInteractive : palette.surfaceSecondary,
                    borderColor: palette.borderSubtle },
                ]}
              >
                {/* Açık Hava'da Puf bir sabun baloncuğunun içindedir. */}
                {air && <View pointerEvents="none" aria-hidden style={[styles.bubble, bubbleLook(BUBBLE)]} />}
                <MascotHop done={stats.completedCount} all={allCompleted} still={!isActive || reducedMotion}>
                  <MascotAvatar id={mascotId} size={air ? 52 : 40} pose={mascotPose} />
                </MascotHop>
                {air && <View pointerEvents="none" aria-hidden style={[styles.bubble, bubbleFront(BUBBLE)]} />}
              </Pressable>
              {/* Dar sütunda ad düğmelerin altına girmez; maskot yeter. */}
              {narrow && width < 740 ? null : <View style={styles.brandTextWrap}>
                <View style={styles.brandTitleRow}>
                  <Text style={[styles.title, { color: palette.ink, fontFamily: FONTS.displayBold }, air && styles.airTitle]}>
                    {air ? 'Butino' : 'BUTINO'}
                  </Text>
                  {narrow ? null : <View style={[styles.syncLed, gel.dot, { backgroundColor: gel.tint(ledColor) }]} />}
                </View>
                <View style={styles.pulseRow}>
                  {!compactHeader ? (<>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.pulseText,
                      { color: palette.inkMuted, fontFamily: FONTS.uiMedium },
                    ]}
                  >
                    {greetingText}
                  </Text>
                  <Text
                    style={[
                      styles.pulseSep,
                      { color: palette.inkSubtle, fontFamily: FONTS.uiMedium },
                    ]}
                  >
                    ·
                  </Text>
                  </>) : null}
                  {stats.activeCount > 0 ? (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.pulseCount,
                        NUMERIC_TEXT_STYLE,
                        { color: palette.inkMuted, fontFamily: FONTS.numeric },
                      ]}
                    >
                      {compactHeader
                        ? t(`${stats.activeCount} görev`, `${stats.activeCount} ${stats.activeCount === 1 ? 'task' : 'tasks'}`)
                        : t(`${stats.activeCount} açık görev`, `${stats.activeCount} open ${stats.activeCount === 1 ? 'task' : 'tasks'}`)}
                    </Text>
                  ) : (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.pulseText,
                        {
                          color: allCompleted ? palette.text.success : palette.inkSubtle,
                          fontFamily: FONTS.uiMedium,
                        },
                      ]}
                    >
                      {allCompleted
                        ? t('Tümü tamam', 'All done')
                        : t('Görev yok', 'No tasks')}
                    </Text>
                  )}
                </View>
              </View>}
            </Animated.View>

            <View style={[styles.actions, stackedHeader && styles.actionsStacked]}>
              <BevelButton
                tourAnchor="search"
                accessibilityLabel={t('Ara ve sırala', 'Search and sort')}
                accessibilityState={{ expanded: searchOpen }} aria-expanded={searchOpen}
                active={searchOpen}
                backgroundColor={searchOpen ? palette.brand.primarySoft : palette.surfaceSecondary}
                pressedBackgroundColor={
                  searchOpen ? palette.brand.primarySoft : palette.surfaceInteractive
                }
                style={
                  searchOpen ? { borderColor: palette.brand.primaryBorder } : undefined
                }
                onPress={onToggleSearch}
                contentStyle={styles.iconBtn}
              >
                <SearchPixelIcon
                  size={16}
                  color={searchOpen ? palette.brand.primary : palette.inkMuted}
                />
              </BevelButton>
              <BevelButton
                tourAnchor="theme"
                accessibilityLabel={t('Temayı değiştir', 'Switch theme')}
                backgroundColor={palette.surfaceSecondary}
                pressedBackgroundColor={palette.surfaceInteractive}
                onPress={toggleThemeMode}
                contentStyle={styles.iconBtn}
              >
                <ThemeConsoleIcon size={17} color={palette.ink} />
              </BevelButton>
              <BevelButton
                tourAnchor="settings"
                accessibilityLabel={t('Ayarlar', 'Settings')}
                backgroundColor={palette.surfaceSecondary}
                pressedBackgroundColor={palette.surfaceInteractive}
                onPress={onOpenSettings}
                contentStyle={styles.iconBtn}
              >
                <SettingsPixelIcon size={17} color={palette.ink} />
              </BevelButton>
            </View>
          </View>

          <View style={[styles.dividerLine, { backgroundColor: palette.divider }]} />

          {/* Sade Günlük İlerleme Çubuğu */}
          <View style={styles.memoryRow}>
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={t(
                `Günlük ilerleme: ${stats.totalCount} görevden ${stats.completedCount} tamamlandı`,
                `Daily progress: ${stats.completedCount} of ${stats.totalCount} tasks completed`
              )}
              accessibilityValue={{
                min: 0,
                max: Math.max(1, stats.totalCount),
                now: stats.completedCount,
              }}
              style={[
                styles.progressTrack, air && [styles.airTrack, material.well],
                {
                  backgroundColor: palette.bgSecondary,
                  borderColor: palette.borderSubtle,
                },
              ]}
            >
              <DayProgressFill ratio={completionRatio} motionActive={isActive}
                color={air ? '#5DBB2A' : allCompleted ? palette.success : palette.brand.primary} />
            </View>

            <View style={styles.ratioWrap}>
              <RollingText value={`${stats.completedCount}/${stats.totalCount}`} height={17} still={!isActive}
                textStyle={[styles.ratioText, NUMERIC_TEXT_STYLE, {
                  color: allCompleted ? palette.text.success : palette.ink, fontFamily: FONTS.numeric,
                }]} />
              <Text
                style={[
                  styles.ratioSuffix,
                  {
                    color: allCompleted ? palette.text.success : palette.inkMuted,
                    fontFamily: FONTS.uiMedium,
                  },
                ]}
              >
                {allCompleted ? t('tümü tamam', 'all done') : t('tamamlandı', 'done')}
              </Text>
            </View>
          </View>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[
            styles.scrollDockLine,
            scrollDockLineStyle,
            { backgroundColor: palette.brand.primary },
          ]}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.sm,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    zIndex: 10,
  },
  panel: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    position: 'relative',
  },
  inner: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    gap: 10,
  },
  scrollDockLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 1.5,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  topRowStacked: { flexDirection: 'column', alignItems: 'stretch' },
  // Üst üste dizilince kendi boyunda kalır; `flex: 0` web'de satırı sıfıra indirip adı kartın dışına iterdi.
  brandRowBeside: { flex: 1 },
  brandRow: {
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  airTitle: { letterSpacing: -0.1, lineHeight: 26 },
  airTrack: { height: 14, borderRadius: 9999 },
  bubbleSlot: { width: 50, height: 50, borderRadius: 25, borderColor: 'transparent', ...lightLayer('radial-gradient(circle at 50% 100%, rgba(150, 226, 255, 0.95) 0%, rgba(70, 168, 232, 0.72) 62%, rgba(46, 142, 214, 0.8) 100%)') },
  bubblePressed: { transform: [{ scale: 0.94 }] },
  bubble: { position: 'absolute', left: -1, top: -1 },
  mascotSlot: { width: 44, height: 44, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  brandTextWrap: {
    minWidth: 0,
    flexShrink: 1,
    justifyContent: 'center',
    gap: 1,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  pulseRow: {
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pulseText: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 15,
  },
  pulseSep: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 15,
  },
  pulseCount: {
    flexShrink: 1,
    fontSize: 12,
    lineHeight: 15,
  },
  title: {
    fontSize: 21,
    letterSpacing: tracking(1.2),
    lineHeight: 24,
  },
  syncLed: {
    width: 6,
    height: 6,
    borderRadius: 1.5,
  },
  actions: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionsStacked: { alignSelf: 'flex-end', flexWrap: 'wrap', justifyContent: 'flex-end' },
  iconBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dividerLine: {
    height: 1,
    width: '100%',
  },
  memoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressTrack: {
    flex: 1,
    height: 7,
    borderWidth: 1,
    borderRadius: airRadius('key'),
    overflow: 'hidden',
  },
  progressLane: { flex: 1, overflow: 'hidden' },
  progressFill: {
    height: '100%',
    borderRadius: airRadius('key'),
  },
  progressGlint: { position: 'absolute', top: 0, bottom: 0, left: 0, width: GLINT_WIDTH },
  ratioWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ratioText: {
    fontSize: 12,
    letterSpacing: 0.2,
  },
  ratioSuffix: {
    fontSize: 12,
    fontWeight: '500',
  },
});
