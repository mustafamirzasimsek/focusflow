import { isUltraTheme } from '@/types/todo';
import { ultraSurface } from '@/theme/ultraMaterial';
import { useTourAnchor } from '@/components/onboarding/tourAnchor';
import { LIQUID_DOCK_CLEARANCE } from '@/theme/glassTokens';
import { usePathname } from 'expo-router';
import { Game2048Modal } from '@/components/games/Game2048Modal';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ClosePixelIcon,
  PausePixelIcon,
  PlayPixelIcon,
  Ps2CycleTowers,
  ResetPixelIcon,
  SettingsPixelIcon,
  SkipPixelIcon,
  ThemeConsoleIcon,
  TileMergeIcon,
} from '@/components/icons/RetroIcons';
import { ModuleBadge } from '@/components/icons/ModuleBadge';
import { FocusCompleteModal } from '@/components/pomodoro/FocusCompleteModal';
import { DialCrown } from '@/components/pomodoro/DialCrown';
import type { DialSpot } from '@/components/pomodoro/DialFlight';
import { FocusDial } from '@/components/pomodoro/FocusDial';
import { fitDial, windedSegments } from '@/utils/dialSteps';
import { WIND_UP_MS } from '@/utils/dialTurn';
import { ScreenTexture } from '@/components/pomodoro/ScreenTexture';
import { StopwatchPanel } from '@/components/pomodoro/StopwatchPanel';
import type { FlightNode } from '@/components/nav/FocusTaskFlight';
import { TaskPickerModal } from '@/components/pomodoro/TaskPickerModal';
import { ProBadge } from '@/components/pro/ProBadge';
import { QuickCaptureSheet } from '@/components/todo/QuickCaptureSheet';
import { MotionReveal } from '@/components/ui/MotionReveal';
import { BevelButton } from '@/components/ui/BevelBox';
import { Collapsible } from '@/components/ui/Collapsible';
import { FRAMED_FIELD } from '@/components/ui/framedField';
import { RollingText } from '@/components/ui/RollingText';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SelectChip } from '@/components/ui/SelectChip';
import { StampCheck } from '@/components/ui/StampCheck';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { useAppData, usePomodoroSeconds } from '@/context/AppDataContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { useI18n } from '@/i18n/useI18n';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import {
  FONTS,
  NUMERIC_TEXT_STYLE,
  MIN_TOUCH_TARGET,
  RADIUS,
  SPACING,
  insetRadius,
} from '@/theme/tokens';
import {
  CATEGORY_MAP,
  POMODORO_PRESETS,
  type PomodoroPhase,
  type PomodoroPreset,
} from '@/types/todo';
import { triggerGlassHaptic, triggerImpactHaptic, triggerSelectHaptic } from '@/utils/haptics';
import { playDialTick, playSoundEffect } from '@/utils/soundEffects';
import {
  clampCustomMinutes,
  formatCountdown,
  MAX_CUSTOM_MINUTES,
  MIN_CUSTOM_MINUTES,
  POMODORO_CYCLE_LENGTH,
  presetForMinutes,
} from '@/utils/pomodoroHelpers';

const PHASE_TABS: {
  id: PomodoroPhase;
  labelTr: string;
  labelEn: string;
  idleTr: string;
  idleEn: string;
  activeTr: string;
  activeEn: string;
}[] = [
  {
    id: 'odak',
    labelTr: 'Odak',
    labelEn: 'Focus',
    idleTr: 'Hazır',
    idleEn: 'Ready',
    activeTr: 'Odakta',
    activeEn: 'Focusing',
  },
  {
    id: 'kisa_mola',
    labelTr: 'Kısa',
    labelEn: 'Short',
    idleTr: 'Kısa Mola',
    idleEn: 'Short Break',
    activeTr: 'Molada',
    activeEn: 'On Break',
  },
  {
    id: 'uzun_mola',
    labelTr: 'Uzun',
    labelEn: 'Long',
    idleTr: 'Uzun Mola',
    idleEn: 'Long Break',
    activeTr: 'Dinlenme',
    activeEn: 'Resting',
  },
];


type FocusInstrumentMode = 'pomodoro' | 'stopwatch';

/** Kadran, uygulama her açıldığında bir kez kendini kurar. Sekmeler arasında gezinmek yeniden başlatmaz. */
let woundUp = false;

function getPresetMinutesForPhase(preset: PomodoroPreset, phase: PomodoroPhase): number {
  if (phase === 'odak') return preset.focusMinutes;
  if (phase === 'kisa_mola') return preset.shortBreakMinutes;
  return preset.longBreakMinutes;
}

export default function PomodoroScreen({
  countdownFocusRequest = null,
  onConsumeCountdownFocus,
  flightAnchor,
  hiddenFlightTask,
}: {
  countdownFocusRequest?: number | null;
  onConsumeCountdownFocus?: (id: number) => void;
  flightAnchor?: (node: FlightNode | null) => void;
  hiddenFlightTask?: string;
}) {
  const isFocusTabActive = usePathname() === '/pomodoro';
  const { palette, settings, toggleThemeMode } = useAppTheme();
  const ultra = isUltraTheme(settings.themeMode);
  const liquidWeb = Platform.OS === 'web' && (settings.liquidGlass || ultra);
  const seeThrough = settings.liquidGlass || ultra;
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const dialSize = fitDial(windowHeight, liquidWeb);
  const digitScale = dialSize / 224;
  const material = useMaterial();
  const { display } = palette;
  const matte = !settings.liquidGlass && !ultra;
  const modeAnchor = useTourAnchor('focus-mode');
  const watchAnchor = useTourAnchor('stopwatch');
  const taskAnchor = useTourAnchor('focus-task');
  const dialAnchor = useTourAnchor('focus-dial');
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const { isPro } = useSubscription();
  const {
    todos,
    addTodo,
    openSettings,
    timerReady,
    timerStorageWarning,
    preset,
    phase,
    customDurationMinutes,
    isRunning,
    hasActiveTimerProgress,
    totalPhaseSeconds,
    cycleCount,
    focusedTodo,
    dailyStats,
    completedSessionPrompt,
    dismissCompletedSessionPrompt,
    startBreakFromPrompt,
    startOrPause,
    resetTimer,
    skipPhase,
    selectPhase,
    selectPreset,
    setCustomPhaseDuration,
    logManualFocusMinutes,
    setFocusedTodoId,
    toggleTodo,
  } = useAppData();

  const [instrumentMode, setInstrumentMode] = useState<FocusInstrumentMode>('pomodoro');
  const focusTaskAnchor = useCallback((node: FlightNode | null) => {
    taskAnchor(node);
    if (instrumentMode !== 'pomodoro') return;
    flightAnchor?.(node);
  }, [flightAnchor, instrumentMode, taskAnchor]);
  const remainingSeconds = usePomodoroSeconds(isFocusTabActive && instrumentMode === 'pomodoro');
  const [pickerSource, setPickerSource] = useState<'manual' | 'countdown' | null>(null);
  const lastCountdownFocus = useRef<number | null>(null);
  const openManualPicker = useCallback(() => setPickerSource('manual'), []);
  const closeTaskPicker = useCallback(() => setPickerSource(null), []);



  useEffect(() => {
    if (pickerSource !== 'countdown' || (isFocusTabActive && !hasActiveTimerProgress)) return;
    let valid = true;
    queueMicrotask(() => {
      if (valid) setPickerSource((current) => current === 'countdown' ? null : current);
    });
    return () => { valid = false; };
  }, [hasActiveTimerProgress, isFocusTabActive, pickerSource]);

  const handleFocusedTaskSelection = useCallback((id: string | null) => {
    if (pickerSource === 'countdown' && (!isFocusTabActive || hasActiveTimerProgress)) return;
    setFocusedTodoId(id);
  }, [hasActiveTimerProgress, isFocusTabActive, pickerSource, setFocusedTodoId]);
  // Sıfırlama ilerlemeyi siler: ilerleme varsa ikinci dokunuşla onayla.
  const [resetArmed, setResetArmed] = useState(false);
  const resetArmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (resetArmTimer.current) clearTimeout(resetArmTimer.current);
  }, []);
  const resetConfirming = resetArmed && hasActiveTimerProgress;
  const handleResetPress = useCallback(() => {
    if (resetArmTimer.current) clearTimeout(resetArmTimer.current);
    resetArmTimer.current = null;
    if (!hasActiveTimerProgress || resetConfirming) {
      setResetArmed(false);
      resetTimer();
      return;
    }
    void triggerSelectHaptic(settings.hapticsEnabled);
    setResetArmed(true);
    resetArmTimer.current = setTimeout(() => setResetArmed(false), 3500);
  }, [hasActiveTimerProgress, resetConfirming, resetTimer, settings.hapticsEnabled]);
  const [gameOpen, setGameOpen] = useState(false);
  const closeGame = useCallback(() => setGameOpen(false), []);
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [customEditorOpen, setCustomEditorOpen] = useState(false);
  const [windingMinutes, setWindingMinutes] = useState<number | null>(null);
  const [customInputText, setCustomInputText] = useState('');
  const [customError, setCustomError] = useState(false);
  const customInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Tur bitince kadran buradan kalkıp bitiş penceresine uçar; pencere kapanınca yerine döner.
  const dialNode = useRef<React.ComponentRef<typeof View> | null>(null);
  const holdDial = useCallback((node: React.ComponentRef<typeof View> | null) => {
    dialNode.current = node;
    dialAnchor(node);
  }, [dialAnchor]);
  const dialSeat = useSharedValue(1);
  const findDial = useCallback((found: (spot: DialSpot | null) => void) => {
    if (!isFocusTabActive || instrumentMode !== 'pomodoro' || !dialNode.current) { found(null); return; }
    dialNode.current.measureInWindow((x, y, width, height) => {
      const spot = { x: x + width / 2, y: y + height / 2, size: width };
      const seen = width > 0 && spot.x > 0 && spot.x < windowWidth && spot.y > 0 && spot.y < windowHeight;
      found(seen ? spot : null);
    });
  }, [instrumentMode, isFocusTabActive, windowHeight, windowWidth]);
  const liftDial = useCallback(() => { dialSeat.set(0); }, [dialSeat]);
  useEffect(() => {
    if (completedSessionPrompt) return;
    dialSeat.set(reducedMotion ? 1 : withTiming(1, { duration: MOTION_DURATIONS.reveal, easing: MOTION_CURVES.enter }));
  }, [completedSessionPrompt, dialSeat, reducedMotion]);

  const instrumentArrival = useSharedValue(1);
  const modeRef = useRef<FocusInstrumentMode>('pomodoro');
  const selectInstrument = useCallback((next: FocusInstrumentMode, feedback = true) => {
    if (modeRef.current === next) return;
    modeRef.current = next;
    cancelAnimation(instrumentArrival);
    instrumentArrival.set(reducedMotion ? 1 : 0);
    if (!reducedMotion) instrumentArrival.set(withTiming(1, { duration: MOTION_DURATIONS.reveal, easing: MOTION_CURVES.enter }));
    if (feedback) {
      void triggerSelectHaptic(settings.hapticsEnabled);
    }
    setInstrumentMode(next);
  }, [instrumentArrival, reducedMotion, settings.hapticsEnabled]);

  useEffect(() => {
    if (!isFocusTabActive || countdownFocusRequest === null || lastCountdownFocus.current === countdownFocusRequest) {
      return;
    }
    lastCountdownFocus.current = countdownFocusRequest;
    onConsumeCountdownFocus?.(countdownFocusRequest);
    selectInstrument('pomodoro', false);
    // Never redirect an existing focus session to a different task.
    setPickerSource(hasActiveTimerProgress ? null : 'countdown');
  }, [countdownFocusRequest, hasActiveTimerProgress, isFocusTabActive, onConsumeCountdownFocus, selectInstrument]);

  const dialBreath = useSharedValue(0);

  const sortedPresets = useMemo(
    () => [...POMODORO_PRESETS].sort((a, b) => a.focusMinutes - b.focusMinutes),
    []
  );

  const pomodoroPanelMotion = useAnimatedStyle(() => {
    const progress = reducedMotion ? 1 : instrumentArrival.get();
    return { opacity: 0.2 + progress * 0.8, transform: [{ translateX: (1 - progress) * -22 }] };
  });
  const stopwatchPanelMotion = useAnimatedStyle(() => {
    const progress = reducedMotion ? 1 : instrumentArrival.get();
    return { opacity: 0.2 + progress * 0.8, transform: [{ translateX: (1 - progress) * 22 }] };
  });

  useEffect(() => {
    cancelAnimation(dialBreath);
    if (reducedMotion) {
      dialBreath.set(isRunning ? 0.55 : 0);
    } else if (isRunning) {
      dialBreath.set(withSequence(
        withTiming(1, { duration: 170, easing: MOTION_CURVES.enter }),
        withTiming(0.55, { duration: 280, easing: MOTION_CURVES.enter }),
      ));
    } else {
      dialBreath.set(withTiming(0, { duration: MOTION_DURATIONS.fast }));
    }
    return () => cancelAnimation(dialBreath);
  }, [isRunning, reducedMotion, dialBreath]);

  // Odak başlayınca seçenekler geri çekilir, kadran öne çıkar. Basılabilir kalırlar.
  const quiet = useSharedValue(isRunning ? 1 : 0);
  useEffect(() => {
    const next = isRunning && instrumentMode === 'pomodoro' ? 1 : 0;
    quiet.set(reducedMotion ? next : withTiming(next, { duration: next ? 900 : MOTION_DURATIONS.reveal, easing: MOTION_CURVES.move }));
  }, [instrumentMode, isRunning, quiet, reducedMotion]);
  const quietStyle = useAnimatedStyle(() => ({ opacity: 1 - 0.36 * quiet.get() }));

  useEffect(() => {
    if (!customEditorOpen) return;
    const focusTimer = setTimeout(() => {
      customInputRef.current?.focus();
    }, 40);
    return () => clearTimeout(focusTimer);
  }, [customEditorOpen]);

  const dialPulseStyle = useAnimatedStyle(() => ({
    opacity: dialSeat.get(),
    transform: [
      {
        scale: reducedMotion
          ? 1
          : interpolate(dialBreath.value, [0, 0.55, 1], [1, 1, 1.012], Extrapolation.CLAMP),
      },
    ],
  }));

  const dialPerimeterStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      dialBreath.value,
      [0, 1],
      [0, palette.isDark ? 0.32 : 0.24],
      Extrapolation.CLAMP
    ),
    transform: [
      {
        scale: reducedMotion
          ? 1
          : interpolate(dialBreath.value, [0, 1], [0.992, 1.016], Extrapolation.CLAMP),
      },
    ],
  }));

  // Tur bitince sayaç arkada molaya geçer. Bitiş penceresi açıkken ekran biten turda durur.
  const ended = completedSessionPrompt !== null;
  const stage = completedSessionPrompt?.completedPhase ?? phase;
  const currentTab = PHASE_TABS.find((p) => p.id === stage) ?? PHASE_TABS[0];

  const phaseAccent =
    stage === 'odak'
      ? palette.brand.primary
      : stage === 'kisa_mola'
      ? palette.success
      : palette.violet;

  const phasePressedAccent =
    stage === 'odak' ? palette.brand.primaryPressed : phaseAccent;

  const phaseSoft =
    stage === 'odak'
      ? palette.brand.primarySoft
      : stage === 'kisa_mola'
      ? palette.successSoft
      : palette.violetSoft;

  const phaseBorder = stage === 'odak' ? palette.brand.primaryBorder : phaseAccent;
  // Koyu temada seçili yazı bir ton açılır; renkli zeminin üstünde de okunur.
  const phaseInk = stage === 'odak' && palette.isDark ? palette.brand.primaryMuted : phaseAccent;

  const elapsedRatio = ended ? 1
    : totalPhaseSeconds > 0
      ? Math.max(0, Math.min(1, (totalPhaseSeconds - remainingSeconds) / totalPhaseSeconds))
      : 0;

  const dialProgress = isRunning ? Math.max(elapsedRatio, 1 / 24) : elapsedRatio;
  // Kadranın kolu yalnız sayaç başlamadan önce durur. Çevirirken rakamlar ve dilimler kolu izler.
  const windable = timerReady && !ended && !isRunning && !hasActiveTimerProgress;
  const setMinutes = Math.max(MIN_CUSTOM_MINUTES, Math.round(totalPhaseSeconds / 60));
  const [parked, setParked] = useState(!woundUp);
  const [arriving, setArriving] = useState(false);
  useEffect(() => {
    if (!parked || !timerReady || !isFocusTabActive) return;
    woundUp = true;
    // Sekme yerine oturduktan sonra başlar; geçişle üst üste binmez.
    const start = setTimeout(() => { setParked(false); setArriving(true); }, reducedMotion ? 0 : 260);
    return () => clearTimeout(start);
  }, [isFocusTabActive, parked, reducedMotion, timerReady]);
  useEffect(() => {
    if (!arriving) return;
    const end = setTimeout(() => setArriving(false), WIND_UP_MS + 200);
    return () => clearTimeout(end);
  }, [arriving]);
  const turningMinutes = windable ? windingMinutes : null;
  // Hazır sürelerden birine denk gelen dakika o tuşu seçili gösterir; kol çevrilirken de, bırakılınca da.
  const chosenMinutes = turningMinutes ?? customDurationMinutes;
  const chosenPreset = chosenMinutes === null ? preset
    // Odakta elle yazılan süre özel kalır; molada tuşlar yalnız dakikayı gösterir.
    : turningMinutes === null && stage === 'odak' ? undefined
    : [preset, ...sortedPresets].find((item) => getPresetMinutesForPhase(item, stage) === chosenMinutes);
  const customMinutes = chosenPreset ? null : chosenMinutes;
  const formattedTime = formatCountdown(ended ? 0 : turningMinutes === null ? remainingSeconds : turningMinutes * 60);
  const isLongDuration = formattedTime.length > 5;
  const focusedCategory = focusedTodo ? CATEGORY_MAP[focusedTodo.category] : null;
  const focusedAccent = focusedCategory
    ? focusedCategory.colorKey === 'primary'
      ? palette.brand.primary
      : palette[focusedCategory.colorKey]
    : palette.brand.primary;

  const openCustomEditor = () => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    setCustomInputText('');
    setCustomError(false);
    setCustomEditorOpen(true);
  };

  const closeCustomEditor = () => {
    setCustomEditorOpen(false);
    setCustomError(false);
    Keyboard.dismiss();
  };

  const handleToggleCustomEditor = () => {
    if (customEditorOpen) {
      void triggerSelectHaptic(settings.hapticsEnabled);
      closeCustomEditor();
    } else {
      openCustomEditor();
    }
  };

  const handleClockPress = () => {
    if (isRunning) return;
    handleToggleCustomEditor();
  };

  const handleApplyCustomDuration = () => {
    const validMinutes = clampCustomMinutes(customInputText);
    if (validMinutes === null) {
      setCustomError(true);
      return;
    }
    setCustomPhaseDuration(validMinutes);
    setCustomError(false);
    setCustomEditorOpen(false);
    Keyboard.dismiss();
  };

  const handlePhaseSelect = (nextPhase: PomodoroPhase) => {
    if (customEditorOpen) {
      setCustomEditorOpen(false);
      setCustomError(false);
    }
    selectPhase(nextPhase);
  };

  const handlePresetSelect = (nextPreset: PomodoroPreset) => {
    if (customEditorOpen) {
      setCustomEditorOpen(false);
      setCustomError(false);
    }
    if (stage === 'odak') selectPreset(nextPreset);
    else setCustomPhaseDuration(getPresetMinutesForPhase(nextPreset, stage), true);
  };

  const handleTurn = useCallback((minutes: number) => {
    setWindingMinutes(minutes);
    playDialTick(settings.soundEnabled);
    if (minutes % 5 === 0) void triggerImpactHaptic(settings.hapticsEnabled);
    else void triggerSelectHaptic(settings.hapticsEnabled);
  }, [settings.hapticsEnabled, settings.soundEnabled]);

  const handleTurnEnd = (minutes: number) => {
    setWindingMinutes(null);
    if (minutes === setMinutes) return;
    const match = presetForMinutes(stage, minutes, preset, sortedPresets);
    if (match) handlePresetSelect(match);
    else {
      if (customEditorOpen) closeCustomEditor();
      setCustomPhaseDuration(minutes, true);
    }
  };

  const handleStartOrPause = () => {
    if (customEditorOpen) {
      setCustomEditorOpen(false);
      setCustomError(false);
      Keyboard.dismiss();
    }
    if (ultra && !isRunning) {
      void playSoundEffect('focusStart', settings.soundEnabled);
      void triggerGlassHaptic(settings.hapticsEnabled);
    }
    startOrPause();
  };

  const isCustomActive = customMinutes !== null || customEditorOpen;

  return (
    <View style={[styles.safeArea, !seeThrough && { backgroundColor: palette.bg }]}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.scrollContent, liquidWeb && instrumentMode === 'stopwatch' && { paddingBottom: 24 + LIQUID_DOCK_CLEARANCE }]}
        >
          {/* Minimalist Donanım-Enstrüman Üst Çubuğu (Liste başlığından ayrışan açık düzen) */}
          <View style={styles.instrumentTopBar}>
            <View style={styles.brandRow}>
              <ModuleBadge kind="focus" palette={palette} accent={phaseAccent} running={isRunning} />
              <View style={styles.titleBlock}>
                <Text style={[styles.title, { color: palette.ink, fontFamily: FONTS.displayBold }]}>
                  BUTINO
                </Text>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.subtitleTag,
                    { color: palette.inkSubtle, fontFamily: FONTS.monoMedium },
                  ]}
                >
                  {instrumentMode === 'stopwatch'
                    ? t('SERBEST KRONOMETRE', 'FREE STOPWATCH')
                    : t('ODAK ZAMANLAYICI', 'FOCUS TIMER')}
                </Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              <BevelButton
                accessibilityRole="button"
                tourAnchor="2048"
                accessibilityLabel={t('2048 mola oyununu aç', 'Open 2048 break game')}
                backgroundColor={palette.surface}
                pressedBackgroundColor={palette.surfaceInteractive}
                onPress={() => setGameOpen(true)}
                contentStyle={styles.iconBtn}
              >
                <TileMergeIcon size={18} color={palette.ink} accentColor={palette.brand.primary}
                  accentInk={palette.brand.onPrimary} />
              </BevelButton>
              <BevelButton
                accessibilityLabel={t('Temayı değiştir', 'Switch theme')}
                backgroundColor={palette.surface}
                pressedBackgroundColor={palette.surfaceInteractive}
                onPress={toggleThemeMode}
                contentStyle={styles.iconBtn}
              >
                <ThemeConsoleIcon size={17} color={palette.ink} />
              </BevelButton>
              <BevelButton
                accessibilityLabel={t('Sistem ayarları', 'Settings')}
                backgroundColor={palette.surface}
                pressedBackgroundColor={palette.surfaceInteractive}
                onPress={openSettings}
                contentStyle={styles.iconBtn}
              >
                <SettingsPixelIcon size={17} color={palette.ink} />
              </BevelButton>
            </View>
          </View>

          {/* Apple Tarzı Üst Enstrüman Seçici: Pomodoro | Kronometre + PRO */}
          <Animated.View style={quietStyle}>
            <SegmentedControl
              role="tab"
              trackRef={modeAnchor}
              value={instrumentMode}
              onChange={selectInstrument}
              items={[
                { id: 'pomodoro', label: 'Pomodoro' },
                { id: 'stopwatch', label: t('Kronometre', 'Stopwatch'), ref: watchAnchor, trailing: <ProBadge active={isPro} size="xs" /> },
              ]}
            />
          </Animated.View>

          <Animated.View
            testID="stopwatch-motion-panel"
            style={[
              styles.modePanel,
              instrumentMode === 'stopwatch' ? styles.modePanelVisible : styles.modePanelHidden,
              stopwatchPanelMotion,
            ]}
          >
            <StopwatchPanel
              displayActive={isFocusTabActive && instrumentMode === 'stopwatch'}
              focusedTodoTitle={focusedTodo?.title ?? null}
              onOpenTaskPicker={openManualPicker}
              onSaveFocusMinutes={logManualFocusMinutes}
            />
          </Animated.View>

          <Animated.View
            testID="pomodoro-motion-panel"
            style={[
              styles.modePanel,
              instrumentMode === 'pomodoro' ? styles.modePanelVisible : styles.modePanelHidden,
              pomodoroPanelMotion,
            ]}
          >
          {/* Faz Seçici (Odak · Kısa · Uzun) */}
          <Animated.View style={quietStyle}>
            <SegmentedControl
              slim
              value={stage}
              onChange={handlePhaseSelect}
              items={PHASE_TABS.map((item) => ({ id: item.id, label: t(item.labelTr, item.labelEn) }))}
            />
          </Animated.View>

          {/* Çalışılan görev sayacın üstünde görünür; yeni seans tetiklemez. */}
          <View
            ref={focusTaskAnchor}
            collapsable={false}
            {...ultraSurface(palette.mode, 'card')} testID="focus-linked-task"
            style={[
              styles.focusRow,
              material.row,
              focusedTodo && focusedTodo.id === hiddenFlightTask ? { opacity: 0 } : null,
              {
                backgroundColor: matte && focusedTodo && !focusedTodo.completed ? palette.surfaceElevated : palette.surface,
                borderColor: matte && focusedTodo && !focusedTodo.completed ? palette.brand.primaryBorder : palette.borderSubtle,
              },
            ]}
          >
            {focusedTodo ? (
              <>
                <Pressable accessibilityRole="button"
                  accessibilityLabel={t(`Odak görevi: ${focusedTodo.title}. Değiştir.`, `Focus task: ${focusedTodo.title}. Change task.`)}
                  onPress={openManualPicker} style={styles.focusTextHit}>
                  <View style={[styles.catDot, { backgroundColor: focusedAccent }]} />
                  <View style={styles.focusCopy}>
                  <Text style={[styles.focusEyebrow, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]}>
                    {t('ODAK GÖREVİ', 'FOCUS TASK')}
                  </Text>
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.linkedTitle,
                      {
                        color: palette.ink,
                        fontFamily: FONTS.uiSemiBold,
                        textDecorationLine: focusedTodo.completed ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {focusedTodo.title}
                  </Text>
                  </View>
                </Pressable>

                <TactilePressable
                  accessibilityRole="button"
                  accessibilityLabel={focusedTodo.completed ? t('Görevi açık olarak işaretle', 'Mark linked task incomplete') : t('Odaklanılan görevi tamamla', 'Complete linked task')}
                  onPress={() => toggleTodo(focusedTodo.id)}
                  sink={0.08}
                  style={styles.quickDoneBtn}
                >
                  <StampCheck key={focusedTodo.id} checked={focusedTodo.completed} size={24} motionActive={isFocusTabActive} />
                </TactilePressable>
              </>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Odaklanılacak görev bağla', 'Link a focus task')}
                onPress={openManualPicker}
                style={styles.emptyFocusHit}
              >
                <Text
                  style={[
                    styles.emptyFocusLabel,
                    { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold },
                  ]}
                >
                  {t('+ Görev bağla', '+ Link task')}
                </Text>
              </Pressable>
            )}
          </View>

          {/* Mat Grafit / Fildişi Donanım Kadran Gövdesi */}
          <View {...ultraSurface(palette.mode, 'hero')}
            style={[
              styles.heroChassis,
              material.card,
              {
                backgroundColor: palette.surface,
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            {/* Gömülü Mat Kadran Kuyusu (bgSecondary inside surface) */}
            <View {...ultraSurface(palette.mode, 'recessed')}
              style={[
                styles.dialWell,
                material.well,
                { backgroundColor: display.face },
              ]}
            >
              {settings.crtEnabled && <ScreenTexture display={display} radius={insetRadius('lg', 6)} />}
              <View ref={holdDial} collapsable={false} style={[styles.dialContainer, { width: dialSize, height: dialSize }]}>
                {/* Çalışırken sade, neon parıltısız hassas çevre halkası */}
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.dialPerimeterRing,
                    { width: dialSize - 8, height: dialSize - 8, borderRadius: (dialSize - 8) / 2 },
                    dialPerimeterStyle,
                    { borderColor: phaseAccent },
                  ]}
                />

                <Animated.View style={[styles.dialRingWrap, dialPulseStyle]}>
                  <FocusDial
                    size={dialSize}
                    progressRatio={dialProgress}
                    running={isRunning}
                    wound={windable && !parked ? windedSegments(turningMinutes ?? setMinutes) : 0}
                    windingUp={arriving}
                    activeColor={phaseAccent}
                  />
                </Animated.View>

                <Pressable
                  disabled={isRunning}
                  onPress={handleClockPress}
                  accessibilityRole={isRunning ? 'timer' : 'button'}
                  accessibilityLabel={
                    isRunning
                      ? t(`Kalan süre ${formattedTime}`, `Time remaining ${formattedTime}`)
                      : t(
                          `Süre ${formattedTime}, özel dakika belirlemek için dokunun`,
                          `Duration ${formattedTime}, tap to set custom minutes`
                        )
                  }
                  style={({ pressed }) => [
                    styles.clockOverlay,
                    !isRunning && pressed ? styles.clockOverlayPressed : null,
                  ]}
                >
                  {/* Süre seçerken basamaklar döner; sayaç işlerken her saniye dönmez, anında değişir. */}
                  <RollingText
                    silent
                    ghost={settings.crtEnabled && display.texture === 'ghost'}
                    value={formattedTime}
                    still={isRunning || turningMinutes !== null || !isFocusTabActive}
                    height={Math.round((isLongDuration ? 40 : 52) * digitScale)}
                    textStyle={[
                      styles.clockDigits,
                      NUMERIC_TEXT_STYLE,
                      isLongDuration ? styles.clockDigitsCompact : null,
                      { fontSize: Math.round((isLongDuration ? 34 : 45) * digitScale) },
                      material.digits,
                      { color: display.ink, fontFamily: FONTS.numericBold },
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusTag,
                      { color: isRunning ? phaseAccent : display.ink, opacity: isRunning ? 1 : 0.78, fontFamily: FONTS.monoMedium },
                    ]}
                  >
                    {ended ? t('Bitti', 'Done') : isRunning
                      ? t(currentTab.activeTr, currentTab.activeEn)
                      : hasActiveTimerProgress ? t('Duraklatıldı', 'Paused') : t(currentTab.idleTr, currentTab.idleEn)}
                  </Text>
                </Pressable>

                <DialCrown
                  size={dialSize}
                  minutes={setMinutes}
                  min={MIN_CUSTOM_MINUTES}
                  max={MAX_CUSTOM_MINUTES}
                  color={phaseAccent}
                  available={windable}
                  parked={parked}
                  onTurn={handleTurn}
                  onSet={handleTurnEnd}
                />
              </View>
            </View>

            {/* Tuşlar ekranın dışında, gövdededir. Süre önayarları (15 / 25 / 50 dk) + Özel süre çipi */}
            <Animated.View style={[styles.presetRow, quietStyle]}>
              {sortedPresets.map((p) => {
                const isSelected = chosenPreset?.id === p.id;
                const chipMinutes = getPresetMinutesForPhase(p, stage);
                return (
                  <SelectChip
                    key={p.id}
                    label={`${chipMinutes} ${t('dk', 'min')}`}
                    selected={isSelected}
                    accessibilityLabel={t(`${chipMinutes} dakika`, `${chipMinutes} minutes`)}
                    onPress={() => handlePresetSelect(p)}
                    accent={phaseInk}
                    accentSoft={phaseSoft}
                    accentBorder={phaseBorder}
                    style={styles.presetChip}
                    textStyle={[styles.presetText, NUMERIC_TEXT_STYLE, { fontFamily: FONTS.numeric }]}
                  />
                );
              })}

              <SelectChip
                label={customMinutes !== null
                  ? t(`Özel · ${customMinutes} dk`, `Custom · ${customMinutes} min`)
                  : t('Özel', 'Custom')}
                selected={isCustomActive}
                accessibilityLabel={t('Özel süre gir', 'Enter custom duration')}
                onPress={handleToggleCustomEditor}
                accent={phaseInk}
                accentSoft={phaseSoft}
                accentBorder={phaseBorder}
                style={[styles.presetChip, styles.customChip]}
                textStyle={[styles.presetText, NUMERIC_TEXT_STYLE, { fontFamily: FONTS.numeric }]}
              />
            </Animated.View>

            {/* Satır içi Özel Süre Giriş Alanı */}
            <Collapsible open={customEditorOpen} style={styles.customEditorWrap}>
                <View style={styles.customEditorRow}>
                  <View
                    style={[
                      styles.customInputBox,
                      {
                        backgroundColor: palette.surface,
                        borderColor: customError ? palette.danger : phaseAccent,
                      },
                    ]}
                  >
                    <TextInput {...FRAMED_FIELD}
                      ref={customInputRef}
                      value={customInputText}
                      onChangeText={(text) => {
                        setCustomInputText(text.replace(/[^0-9]/g, '').slice(0, 3));
                        if (customError) setCustomError(false);
                      }}
                      placeholder={t('dk (1-180)', 'min (1-180)')}
                      placeholderTextColor={palette.inkSubtle}
                      keyboardType="number-pad"
                      returnKeyType="done"
                      maxLength={3}
                      onSubmitEditing={handleApplyCustomDuration}
                      accessibilityLabel={t('Özel süre dakika girişi', 'Custom duration in minutes')}
                      style={[
                        styles.customInput,
                        NUMERIC_TEXT_STYLE,
                        { color: palette.ink, fontFamily: FONTS.numericBold },
                      ]}
                    />
                  </View>

                  <BevelButton
                    accessibilityLabel={t('Özel süreyi uygula', 'Apply custom duration')}
                    onPress={handleApplyCustomDuration}
                    backgroundColor={phaseAccent}
                    pressedBackgroundColor={phasePressedAccent}
                    style={{ borderColor: phaseBorder }}
                    contentStyle={styles.applyBtnContent}
                  >
                    <Text
                      style={[
                        styles.applyBtnText,
                        { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold },
                      ]}
                    >
                      {t('Uygula', 'Apply')}
                    </Text>
                  </BevelButton>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('Özel süre girişini kapat', 'Close custom duration input')}
                    onPress={closeCustomEditor}
                    hitSlop={6}
                    style={[
                      styles.closeCustomBtn,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderSubtle,
                      },
                    ]}
                  >
                    <ClosePixelIcon size={12} color={palette.inkMuted} />
                  </Pressable>
                </View>

                {customError ? (
                  <Text
                    style={[
                      styles.customErrorText,
                      NUMERIC_TEXT_STYLE,
                      { color: palette.danger, fontFamily: FONTS.numeric },
                    ]}
                  >
                    {t(
                      `${MIN_CUSTOM_MINUTES}–${MAX_CUSTOM_MINUTES} dk arası bir sayı girin`,
                      `Enter a number between ${MIN_CUSTOM_MINUTES}–${MAX_CUSTOM_MINUTES} min`
                    )}
                  </Text>
                ) : null}
            </Collapsible>

            <View style={[styles.chassisDivider, { backgroundColor: palette.divider }]} />

            {/* 4'lü Mimari Döngü Kuleleri + Bugünkü Süre */}
            <View style={styles.cycleFooter}>
              <View style={styles.towersWrap}>
                <Ps2CycleTowers
                  completed={cycleCount}
                  total={POMODORO_CYCLE_LENGTH}
                  activeColor={palette.success}
                  idleColor={palette.inkSubtle}
                  surfaceColor={palette.bgSecondary}
                  highlightColor={palette.surfaceElevated}
                />
                <Text
                  style={[
                    styles.cycleCountText,
                    NUMERIC_TEXT_STYLE,
                    { color: palette.inkMuted, fontFamily: FONTS.numeric },
                  ]}
                >
                  {cycleCount}/{POMODORO_CYCLE_LENGTH}
                </Text>
              </View>

              <View style={styles.todayWrap}>
                <Text
                  style={[
                    styles.todayLabel,
                    { color: palette.inkMuted, fontFamily: FONTS.monoMedium },
                  ]}
                >
                  {t('Bugün ·', 'Today ·')}
                </Text>
                <Text
                  style={[
                    styles.todayValue,
                    NUMERIC_TEXT_STYLE,
                    { color: palette.ink, fontFamily: FONTS.numeric },
                  ]}
                >
                  {dailyStats.totalFocusMinutes} {t('dk', 'min')}
                </Text>
              </View>
            </View>
          </View>

          {timerStorageWarning ? (
            <Text accessibilityLiveRegion="polite" style={{ color: palette.inkMuted, fontFamily: FONTS.ui, paddingVertical: 6 }}>
              {t('Sayaç cihazda kaydedilemiyor. Uygulamayı kapatırsan süre kaybolabilir.', 'The timer can’t be saved on this device. Closing the app may lose your progress.')}
            </Text>
          ) : null}
          </Animated.View>

          {/* Dikkat Dağıtmayan Hızlı Fikir Yakalama Çipi */}
          <TactilePressable
            accessibilityRole="button"
            accessibilityLabel={t(
              'Aklına gelen fikri hızlıca görev olarak yakala',
              'Quickly capture a thought as a task'
            )}
            onPress={() => {
              void triggerSelectHaptic(settings.hapticsEnabled);
              setQuickCaptureOpen(true);
            }}
            sink={0.015}
            backgroundColor={palette.surface}
            pressedBackgroundColor={palette.surfaceInteractive}
            style={[styles.quickCapturePill, { borderColor: palette.borderSubtle }]}
          >
            <Text
              style={[
                styles.quickCaptureText,
                { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold },
              ]}
            >
              {t('+ Aklına gelen fikri yakala', '+ Quick capture an idea')}
            </Text>
          </TactilePressable>
        </ScrollView>

        {/* Kontroller kaydırılan içeriğin dışında: ekran kısa olsa da başparmağın altında kalır. */}
        <Collapsible open={instrumentMode === 'pomodoro'} style={[styles.controlDeck, { borderTopColor: palette.borderSubtle }, liquidWeb && { paddingBottom: 8 + LIQUID_DOCK_CLEARANCE }]}>
        <View style={styles.controlsRow}>
          <BevelButton
            accessibilityLabel={resetConfirming ? t('Sıfırlamayı onayla', 'Confirm reset') : t('Sayacı sıfırla', 'Reset timer')}
            disabled={!timerReady}
            backgroundColor={resetConfirming ? palette.dangerSoft : palette.surface}
            pressedBackgroundColor={palette.surfaceInteractive}
            onPress={handleResetPress}
            contentStyle={styles.sideControlBtn}
          >
            <ResetPixelIcon size={18} color={resetConfirming ? palette.danger : palette.ink} />
          </BevelButton>

          <BevelButton
            accessibilityLabel={
              !timerReady ? t('Sayaç yükleniyor', 'Loading timer') : isRunning ? t('Sayacı duraklat', 'Pause timer') : hasActiveTimerProgress ? t('Sayaca devam et', 'Resume timer') : t('Sayacı başlat', 'Start timer')
            }
            onPress={handleStartOrPause}
            testID="focus-primary-control"
            tourAnchor="focus-start"
            disabled={!timerReady}
            backgroundColor={phaseAccent}
            pressedBackgroundColor={phasePressedAccent}
            style={[
              styles.primaryBtnWrap,
              { borderColor: phaseBorder },
            ]}
            contentStyle={styles.primaryBtn}
          >
            <MotionReveal key={isRunning ? 'pause' : 'play'} duration={140} travel={3}>
              {isRunning ? <PausePixelIcon size={17} color={palette.brand.onPrimary} />
                : <PlayPixelIcon size={17} color={palette.brand.onPrimary} />}
            </MotionReveal>
            <Text
              style={[
                styles.primaryBtnText,
                { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold },
              ]}
            >
              {!timerReady ? t('Yükleniyor', 'Loading') : isRunning ? t('Duraklat', 'Pause') : hasActiveTimerProgress ? t('Devam et', 'Resume') : t('Başlat', 'Start')}
            </Text>
          </BevelButton>

          <BevelButton
            accessibilityLabel={t('Sonraki aşamaya geç', 'Skip to next phase')}
            disabled={!timerReady}
            backgroundColor={palette.surface}
            pressedBackgroundColor={palette.surfaceInteractive}
            onPress={skipPhase}
            contentStyle={styles.sideControlBtn}
          >
            <SkipPixelIcon size={18} color={palette.ink} />
          </BevelButton>
        </View>
          <Collapsible open={resetConfirming}>
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.resetHint, { color: palette.danger, fontFamily: FONTS.uiMedium }]}>
              {t('Bu süre silinecek. Sıfırlamak için tekrar dokun.', 'This progress will be lost. Tap again to reset.')}
            </Text>
          </Collapsible>
        </Collapsible>

        <Game2048Modal visible={gameOpen} onClose={closeGame} />

        <TaskPickerModal
          visible={pickerSource === 'manual' || (pickerSource === 'countdown' && isFocusTabActive && !hasActiveTimerProgress)}
          todos={todos}
          selectedId={focusedTodo?.id ?? null}
          onSelect={handleFocusedTaskSelection}
          onClose={closeTaskPicker}
        />

        <QuickCaptureSheet
          visible={quickCaptureOpen}
          onClose={() => setQuickCaptureOpen(false)}
          onCapture={(title) => {
            return addTodo({
              title,
              category: 'genel',
              priority: 'orta',
              schedule: 'today',
            });
          }}
        />

        <FocusCompleteModal
          summary={completedSessionPrompt}
          onDismiss={dismissCompletedSessionPrompt}
          onStartBreak={startBreakFromPrompt}
          onCompleteLinkedTodo={(id) => toggleTodo(id, true)}
          dialOnScreen={isFocusTabActive && instrumentMode === 'pomodoro'}
          findDial={findDial}
          onDialLift={liftDial}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: 16,
    gap: 12,
  },
  instrumentTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: SPACING.sm,
  },
  brandRow: {
    flexShrink: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleBlock: {
    flexShrink: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 1,
  },
  title: {
    fontSize: 19,
    letterSpacing: 1.2,
    lineHeight: 21,
  },
  subtitleTag: {
    fontSize: 11,
    letterSpacing: 0.9,
    lineHeight: 14,
  },
  headerActions: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePanel: {
    gap: 12,
  },
  modePanelVisible: {
    display: 'flex',
  },
  modePanelHidden: {
    display: 'none',
  },
  heroChassis: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: 10,
    gap: 12,
  },
  dialWell: {
    alignItems: 'center',
    borderRadius: insetRadius('lg', 6),
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  dialContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dialPerimeterRing: {
    position: 'absolute',
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  dialRingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  clockOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    gap: 3,
  },
  clockOverlayPressed: {
    opacity: 0.72,
  },
  clockDigits: {
    letterSpacing: 1,
  },
  clockDigitsCompact: {
    letterSpacing: 0.5,
  },
  statusTag: {
    fontSize: 11,
    letterSpacing: 0.5,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  presetChip: { paddingHorizontal: 9 },
  // Kalan yeri doldurur: kol çevrilirken yazısı uzasa da yanındaki tuşlar yerinden oynamaz.
  customChip: { flexGrow: 1 },
  presetText: { fontSize: 13 },
  customEditorWrap: {
    width: '100%',
    alignSelf: 'center',
    maxWidth: 292,
    gap: 6,
  },
  customEditorRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 7,
  },
  customInputBox: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1.5,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
  },
  customInput: {
    width: '100%',
    minHeight: MIN_TOUCH_TARGET - 3,
    borderRadius: insetRadius('md', 1),
    fontSize: 16,
    lineHeight: 20,
    paddingHorizontal: 11,
    paddingVertical: 6,
    letterSpacing: 0.5,
    outlineWidth: 0,
    outlineColor: 'transparent',
  },
  applyBtnContent: {
    paddingHorizontal: 14,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  closeCustomBtn: {
    width: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customErrorText: {
    fontSize: 11,
    textAlign: 'center',
  },
  chassisDivider: {
    height: 1,
    width: '100%',
  },
  cycleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  towersWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cycleCountText: {
    fontSize: 12,
    lineHeight: 16,
  },
  todayWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  todayLabel: {
    fontSize: 12,
    lineHeight: 16,
  },
  todayValue: {
    fontSize: 12,
    lineHeight: 16,
  },
  focusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    paddingVertical: 3,
    gap: 8,
  },
  focusTextHit: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: 0,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  catDot: {
    width: 7,
    height: 7,
    borderRadius: 1.5,
  },
  focusCopy: { flex: 1, minWidth: 0, gap: 2, paddingVertical: 4 },
  focusEyebrow: { fontSize: 11, letterSpacing: 0.4 },
  linkedTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  quickDoneBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyFocusHit: {
    minHeight: MIN_TOUCH_TARGET,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  emptyFocusLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  controlDeck: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm + 2,
    paddingBottom: SPACING.sm,
    borderTopWidth: 1,
  },
  resetHint: { fontSize: 13, lineHeight: 18, textAlign: 'center', paddingTop: 7 },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
  },
  sideControlBtn: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnWrap: {
    flex: 1,
  },
  primaryBtn: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  quickCapturePill: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickCaptureText: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
});
