import { OpticalTrial } from '@/theme/OpticalTrial';
import { isUltraTheme } from '@/types/todo';
import { useMaterial } from '@/theme/material';
import { ultraSurface } from '@/theme/ultraMaterial';
import { glassTint, useGlassSurface } from '@/theme/useGlassSurface';
import { playNativeUiTap } from '@/utils/soundEffects';
import React, { useCallback, useEffect, useRef } from 'react';
import {
  type LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { EdgeInsets } from 'react-native-safe-area-context';
import {
  ChronoHourglassIcon,
  MemoryCardIcon,
  ProfilePixelIcon,
  TimerPixelIcon,
} from '@/components/icons/RetroIcons';
import { useAppData, usePomodoroSeconds } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/useI18n';
import {
  MOTION_CURVES,
  MOTION_DURATIONS,
  MOTION_SPRINGS,
  useMotionPreference,
} from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import {
  PALETTES,
  FONTS,
  NUMERIC_TEXT_STYLE,
  type Palette,
  RADIUS,
  SPACING,
} from '@/theme/tokens';
import type { SyncStatus } from '@/types/auth';
import { triggerSelectHaptic } from '@/utils/haptics';
import { formatCountdown } from '@/utils/pomodoroHelpers';
import { useDockScrub } from './useDockScrub';

export interface ConsoleTabBarProps {
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  onScrubCommit: (index: number) => void;
  /** Liste sekmesinin simgesi; yakalanan fikir buraya düşer. */
  catchAnchor?: React.Ref<React.ComponentRef<typeof View>>;
  /** Her artışta simge, düşen fişi alıp hafifçe esner. */
  caught?: number;
  activeIndexSV: SharedValue<number>;
  pagerProgress: SharedValue<number>;
  insets: EdgeInsets;
}

const TAB_GAP = 8;

const TAB_ITEMS = [
  {
    key: 'index',
    routeName: 'index',
    labelTr: 'Liste',
    labelEn: 'Tasks',
    a11yTr: 'Liste sekmesi',
    a11yEn: 'Tasks tab',
  },
  {
    key: 'pomodoro',
    routeName: 'pomodoro',
    labelTr: 'Odak',
    labelEn: 'Focus',
    a11yTr: 'Odak sekmesi',
    a11yEn: 'Focus tab',
  },
  {
    key: 'countdown',
    routeName: 'countdown',
    labelTr: 'Geri Sayım',
    labelEn: 'Countdowns',
    a11yTr: 'Geri Sayım sekmesi',
    a11yEn: 'Countdowns tab',
  },
  {
    key: 'profile',
    routeName: 'profile',
    labelTr: 'Profil',
    labelEn: 'Profile',
    a11yTr: 'Profil sekmesi',
    a11yEn: 'Profile tab',
  },
] as const;

const SIGNATURE_MS = 460;

/**
 * Seçilen sekmenin simgesi kendi işini bir kez yapar: kart yuvasına oturur, saat kurulur,
 * kum saati döner, profil başını eğer. Sonunda her simge başladığı yerdedir.
 */
function iconSignature(routeName: string, v: number) {
  'worklet';
  const fade = 1 - v;
  if (routeName === 'countdown') return { y: 0, turn: 180 * v };
  if (routeName === 'pomodoro') return { y: 0, turn: Math.sin(v * Math.PI * 3) * 20 * fade };
  if (routeName === 'index') return { y: Math.sin(v * Math.PI) * 3.5, turn: 0 };
  return { y: Math.sin(v * Math.PI * 2) * -2.4 * fade, turn: Math.sin(v * Math.PI * 2) * 7 * fade };
}

interface ConsoleTabItemProps {
  routeName: string;
  label: string;
  accessibilityLabel: string;
  isFocused: boolean;
  palette: Palette;
  reducedMotion: boolean;
  crystal: boolean;
  activeTaskCount: number;
  compact: boolean;
  hasActiveTimerProgress: boolean;
  isRunning: boolean;
  hasUser: boolean;
  syncStatus: SyncStatus;
  onPress: () => void;
  anchor?: React.Ref<React.ComponentRef<typeof View>>;
  caught: number;
}

function ConsoleTabItem({
  routeName,
  label,
  accessibilityLabel,
  isFocused,
  palette,
  reducedMotion,
  crystal,
  activeTaskCount,
  compact,
  hasActiveTimerProgress,
  isRunning,
  hasUser,
  syncStatus,
  onPress,
  anchor,
  caught,
}: ConsoleTabItemProps) {
  const isPomodoro = routeName === 'pomodoro';
  const remainingSeconds = usePomodoroSeconds(isPomodoro && hasActiveTimerProgress);
  const isProfile = routeName === 'profile';
  const isCountdown = routeName === 'countdown';
  const isTasks = routeName === 'index';

  const iconScale = useSharedValue(isFocused ? 1.03 : 1);
  const focusProgress = useSharedValue(isFocused ? 1 : 0);
  const pressProgress = useSharedValue(0);
  const signature = useSharedValue(0);
  const prevFocusedRef = useRef(isFocused);

  useEffect(() => {
    const justFocused = isFocused && !prevFocusedRef.current;
    prevFocusedRef.current = isFocused;

    if (reducedMotion) {
      cancelAnimation(signature);
      signature.set(0);
      focusProgress.set(isFocused ? 1 : 0);
      iconScale.set(1);
      return;
    }

    focusProgress.set(withSpring(isFocused ? 1 : 0, MOTION_SPRINGS.snappy));

    if (justFocused) {
      signature.set(0);
      signature.set(withTiming(1, { duration: SIGNATURE_MS, easing: MOTION_CURVES.move }));
      iconScale.set(
        withSequence(
          withSpring(1.12, MOTION_SPRINGS.tactile),
          withSpring(1.03, MOTION_SPRINGS.snappy)
        )
      );
    } else {
      iconScale.set(withSpring(isFocused ? 1.03 : 1, MOTION_SPRINGS.snappy));
    }
  }, [focusProgress, iconScale, isFocused, reducedMotion, signature]);

  const give = useSharedValue(0);
  useEffect(() => {
    if (!caught || reducedMotion) return;
    give.set(withSequence(
      withTiming(1, { duration: 60, easing: MOTION_CURVES.enter }),
      withSpring(0, MOTION_SPRINGS.tactile),
    ));
  }, [caught, give, reducedMotion]);

  const contentAnimatedStyle = useAnimatedStyle(() => {
    const press = pressProgress.get();
    const scale = reducedMotion ? 1 : interpolate(press, [0, 1], [1, 0.97]);
    const opacity = reducedMotion ? interpolate(press, [0, 1], [1, 0.84]) : 1;

    return {
      opacity,
      transform: [{ scale }],
    };
  }, [pressProgress, reducedMotion]);

  const iconAnimatedStyle = useAnimatedStyle(() => {
    const liftY = reducedMotion
      ? 0
      : interpolate(focusProgress.get(), [0, 1], [0, -0.75]);

    const act = iconSignature(routeName, reducedMotion ? 0 : signature.get());

    return {
      transform: [{ translateY: liftY + act.y + give.get() * 2.5 }, { rotate: `${act.turn}deg` }, { scale: iconScale.get() * (1 + give.get() * 0.1) }],
    };
  }, [focusProgress, give, iconScale, reducedMotion, routeName, signature]);

  const crystalInk = Platform.OS === 'web' && crystal ? palette.ink : undefined;
  const iconColor = isFocused ? palette.brand.primary : crystalInk ?? palette.inkMuted;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}} aria-current={isFocused ? 'page' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={compact && isPomodoro && hasActiveTimerProgress ? formatCountdown(remainingSeconds) : undefined}
      onPress={onPress}
      onPressIn={() => {
        pressProgress.set(
          reducedMotion
            ? withTiming(1, { duration: MOTION_DURATIONS.instant })
            : withSpring(1, MOTION_SPRINGS.tactile)
        );
      }}
      onPressOut={() => {
        pressProgress.set(
          reducedMotion
            ? withTiming(0, { duration: MOTION_DURATIONS.instant })
            : withSpring(0, MOTION_SPRINGS.tactile)
        );
      }}
      style={[styles.tabButton, compact && styles.compactButton, crystal && styles.crystalPill]}
    >
      <Animated.View style={[styles.tabContent, compact && styles.compactContent, contentAnimatedStyle]}>
        <View ref={anchor} collapsable={false}>
        <Animated.View style={iconAnimatedStyle}>
          {isPomodoro ? (
            <TimerPixelIcon size={17} color={iconColor} />
          ) : isCountdown ? (
            <ChronoHourglassIcon size={17} primaryColor={iconColor} accentColor={iconColor} running={false} />
          ) : isProfile ? (
            <ProfilePixelIcon size={17} color={iconColor} />
          ) : (
            <MemoryCardIcon size={17} color={iconColor} />
          )}
        </Animated.View>
        </View>

        <Text
          style={[
            styles.tabLabel,
            compact && styles.compactLabel,
            {
              color: crystalInk ?? (isFocused ? palette.ink : palette.inkMuted),
              fontFamily: isFocused ? FONTS.uiBold : FONTS.uiMedium,
              fontWeight: isFocused ? '700' : '500',
            },
          ]}
        >
          {label}
        </Text>

        {isTasks && !compact && activeTaskCount > 0 ? (
          <View
            style={[
              styles.badgePill,
              {
                backgroundColor: isFocused
                  ? palette.brand.primarySoft
                  : palette.surface,
                borderColor: isFocused
                  ? palette.brand.primaryBorder
                  : palette.borderSubtle,
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                NUMERIC_TEXT_STYLE,
                {
                  color: isFocused ? palette.text.primary : palette.inkMuted,
                  fontFamily: FONTS.numericBold,
                },
              ]}
            >
              {activeTaskCount}
            </Text>
          </View>
        ) : null}

        {isPomodoro && hasActiveTimerProgress && !compact ? (
          <View
            style={[
              styles.badgePill,
              styles.timerBadgePill,
              {
                backgroundColor: isRunning
                  ? palette.warningSoft
                  : palette.brand.primarySoft,
                borderColor: isRunning
                  ? palette.warning
                  : palette.brand.primaryBorder,
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                NUMERIC_TEXT_STYLE,
                {
                  color: isRunning ? palette.text.warning : palette.text.primary,
                  fontFamily: FONTS.numericBold,
                },
              ]}
            >
              {formatCountdown(remainingSeconds)}
            </Text>
          </View>
        ) : null}

        {compact && isPomodoro && hasActiveTimerProgress && (
          <View pointerEvents="none" style={[styles.compactLed, { backgroundColor: isRunning ? palette.warning : palette.brand.primary }]} />
        )}
        {isProfile && hasUser ? (
          <View
            style={[
              styles.statusLed,
              compact && styles.compactLed,
              {
                backgroundColor:
                  syncStatus === 'error'
                    ? palette.danger
                    : syncStatus === 'syncing'
                    ? palette.warning
                    : palette.success,
              },
            ]}
          />
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Butino'nun dört ana ekranını başparmak bölgesinde tutan alt menü.
 */
export function ConsoleTabBar({
  activeIndex,
  onSelectIndex,
  onScrubCommit,
  catchAnchor,
  caught = 0,
  activeIndexSV,
  pagerProgress,
  insets,
}: ConsoleTabBarProps) {
  const { palette, settings } = useAppTheme();
  const material = useMaterial();
  const supportsGlass = useGlassSurface();
  const ultra = isUltraTheme(palette.mode);
  const crystal = settings.liquidGlass;
  const floating = crystal || ultra;
  const glass = crystal && supportsGlass;
  const solid = PALETTES[palette.mode];
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const { user } = useAuth();
  const { stats, syncStatus, isRunning, hasActiveTimerProgress, settingsOpen } =
    useAppData();

  const tabCount = TAB_ITEMS.length;
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const compact = windowWidth < 515 || fontScale > 1.15;
  const tabWidthSV = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const track = useRef<React.ComponentRef<typeof View>>(null);
  const select = useCallback((index: number) => {
    if (index !== activeIndex) {
      void triggerSelectHaptic(settings.hapticsEnabled);
    }
    onSelectIndex(index);
  }, [activeIndex, onSelectIndex, settings.hapticsEnabled]);
  const { nativeGesture, scrubbing } = useDockScrub({
    track, width, height, tabWidth: tabWidthSV, gap: TAB_GAP, count: tabCount,
    enabled: !settingsOpen, onCommit: onScrubCommit, onTap: select,
    pagerProgress, activeIndex: activeIndexSV, reducedMotion,
  });

  const handleTrackLayout = (event: LayoutChangeEvent) => {
    const { width: trackWidth, height: trackHeight } = event.nativeEvent.layout;
    width.set(trackWidth);
    height.set(trackHeight);
    if (trackWidth <= 0) return;
    const singleTabWidth = (trackWidth - TAB_GAP * (tabCount - 1)) / tabCount;
    tabWidthSV.set(singleTabWidth);
  };

  const slidingPillStyle = useAnimatedStyle(() => {
    const width = tabWidthSV.get();
    if (width <= 0) {
      return {
        opacity: 0,
        width: 0,
        height: 0,
        transform: [{ translateX: 0 }],
      };
    }

    const progress = pagerProgress.get();
    const place = Math.max(0, Math.min(tabCount - 1, progress));
    // Yoldayken uzar, yerine otururken toplanır: iki sekmenin arasında en geniştir.
    const between = reducedMotion ? 0 : Math.abs(place - Math.round(place)) * 2;
    const stretch = width * 0.2 * between;

    return {
      opacity: 1,
      width: width + stretch,
      height: height.get(),
      transform: [{ translateX: place * (width + TAB_GAP) - stretch / 2 }],
    };
  }, [reducedMotion]);

  const indicatorBarStyle = useAnimatedStyle(() => ({ opacity: scrubbing.get() ? 0 : 1 }), [scrubbing]);

  const dockTrack = (
    <View
      ref={track}
      testID="dock-track"
      style={[styles.tabsTrack, Platform.OS === 'web' && styles.touchTrack]}
      onLayout={handleTrackLayout}
    >
      <Animated.View
        pointerEvents="none"
        testID="dock-selection-pill" {...ultraSurface(palette.mode, 'indicator')}
        style={[styles.slidingPill, material.thumb, crystal && styles.crystalPill,
          { backgroundColor: palette.surfaceElevated, borderColor: palette.borderSubtle }, slidingPillStyle]}
      >
        <OpticalTrial kind="dock" tint={palette.isDark ? palette.surfaceElevated : '#fff5df'} dark={palette.isDark} />
        {!floating && <Animated.View style={[styles.activeBar, { backgroundColor: palette.brand.primary }, indicatorBarStyle]} />}
      </Animated.View>
      {TAB_ITEMS.map((item, index) => (
        <ConsoleTabItem
          key={item.key}
          routeName={item.routeName}
          label={t(item.labelTr, item.labelEn)}
          accessibilityLabel={t(item.a11yTr, item.a11yEn)}
          isFocused={activeIndex === index}
          palette={palette}
          crystal={crystal}
          reducedMotion={reducedMotion}
          activeTaskCount={stats.activeCount}
          compact={compact}
          hasActiveTimerProgress={hasActiveTimerProgress}
          isRunning={isRunning}
          hasUser={Boolean(user)}
          syncStatus={syncStatus}
          anchor={index === 0 ? catchAnchor : undefined}
          caught={index === 0 ? caught : 0}
          onPress={() => { playNativeUiTap(settings.soundEnabled); select(index); }}
        />
      ))}
    </View>
  );

  return (
    <Animated.View {...ultraSurface(palette.mode, 'dock')} testID={ultra ? 'ultra-dock' : crystal ? (glass ? 'crystal-dock' : 'crystal-dock-solid') : (glass ? 'glass-dock' : 'opaque-dock')}
      style={[
        styles.outerBar,
        { backgroundColor: glassTint(solid.bgSecondary, palette.isDark, glass), borderTopColor: palette.borderSubtle },
        { paddingBottom: Math.max(insets.bottom, 8) },
        floating && (Platform.OS === 'web' ? { paddingBottom: 6, width: '100%' } : [
          styles.crystalNativeDock, { borderColor: palette.bevelLight, marginBottom: Math.max(insets.bottom, 8), paddingBottom: 6 },
        ]),
      ]}
    >
      <View style={[styles.innerRow, floating && { paddingHorizontal: 6, paddingTop: 6 }]}>
        {Platform.OS === 'web' ? dockTrack : (
          <GestureDetector gesture={nativeGesture}>{dockTrack}</GestureDetector>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  crystalPill: { borderRadius: 9999 },
  crystalNativeDock: { borderWidth: 1, borderRadius: 9999, marginHorizontal: 12, elevation: 7 },
  outerBar: {
    borderTopWidth: 1,
  },
  innerRow: {
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: SPACING.md,
    paddingTop: 7,
  },
  tabsTrack: {
    position: 'relative',
    flexDirection: 'row',
    width: '100%',
    gap: TAB_GAP,
  },
  touchTrack: {
    // A press that starts on the dock owns its pointer even above the dock.
    // The surrounding content still scrolls and supports normal pinch zoom.
    touchAction: 'none',
    userSelect: 'none',
  } as object,
  slidingPill: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  tabButton: {
    flex: 1,
    minHeight: 48,
    minWidth: 0,
    paddingVertical: 4,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  activeBar: {
    position: 'absolute',
    top: 0,
    left: 12,
    right: 12,
    height: 2,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  tabContent: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  compactButton: { paddingHorizontal: 2 },
  compactContent: { flexDirection: 'column', gap: 3, width: '100%' },
  compactLabel: { fontSize: 11.5, letterSpacing: 0, maxWidth: '100%' },
  compactLed: { position: 'absolute', width: 6, height: 6, borderRadius: 3, top: 1, right: 7 },
  tabLabel: {
    flexShrink: 1,
    textAlign: 'center',
    fontSize: 12.5,
    letterSpacing: 0.1,
  },
  badgePill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
  },
  timerBadgePill: {
    paddingHorizontal: 5,
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 0.2,
  },
  statusLed: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
