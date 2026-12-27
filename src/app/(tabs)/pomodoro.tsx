import { GLOBE_ASK, GLOBE_INK } from '@/theme/openAir/airRecipes';
import { hasOwnFinish, isOpenAir } from '@/types/todo';
import { ultraSurface } from '@/theme/ultraMaterial';
import { useTourAnchor, useTourVisit } from '@/components/onboarding/tourAnchor';
import { LIQUID_DOCK_CLEARANCE } from '@/theme/glassTokens';
import { Game2048Modal } from '@/components/games/Game2048Modal';
import { GameKey } from '@/components/games/GameKey';
import { useBreakGame } from '@/components/games/useBreakGame';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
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
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ClosePixelIcon,
  ResetPixelIcon,
  SettingsPixelIcon,
  SkipPixelIcon,
  ThemeConsoleIcon,
} from '@/components/icons/RetroIcons';
import { ModuleBadge } from '@/components/icons/ModuleBadge';
import { PlayPauseIcon } from '@/components/icons/PlayPauseIcon';
import { CycleTowers } from '@/components/pomodoro/CycleTowers';
import { FocusCompleteModal } from '@/components/pomodoro/FocusCompleteModal';
import { type CrownHandle, DialCrown } from '@/components/pomodoro/DialCrown';
import type { DialSpot } from '@/components/pomodoro/DialFlight';
import { lapArrivalMs } from '@/components/pomodoro/FocusDial';
import { DurationChips, LiveClock, LiveRing } from '@/components/pomodoro/LiveDial';
import { DIAL_TEXT_MAX_SCALE, fitDial } from '@/utils/dialSteps';
import { WIND_UP_MS } from '@/utils/dialTurn';
import { ScreenTexture } from '@/components/pomodoro/ScreenTexture';
import { StopwatchPanel } from '@/components/pomodoro/StopwatchPanel';
import { type FlightNode, readFlightRect } from '@/components/nav/FocusTaskFlight';
import { fadeCopy, revealWords, takeCopy, type LeavingCopy } from '@/utils/leavingCopy';
import type { FlightRect } from '@/components/nav/focusFlightGeometry';
import { TaskPickerModal } from '@/components/pomodoro/TaskPickerModal';
import { ProBadge } from '@/components/pro/ProBadge';
import { QuickCaptureSheet } from '@/components/todo/QuickCaptureSheet';
import { BevelButton } from '@/components/ui/BevelBox';
import { useQuestionTime } from '@/components/ui/useQuestionTime';
import { Collapsible } from '@/components/ui/Collapsible';
import { FRAMED_FIELD } from '@/components/ui/framedField';
import { RollingText } from '@/components/ui/RollingText';
import { RollLabel } from '@/components/ui/RollLabel';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StampCheck } from '@/components/ui/StampCheck';
import { StrikeText } from '@/components/ui/StrikeText';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { useAppData, usePomodoroSecondsReader, usePomodoroSecondsValue } from '@/context/AppDataContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { useI18n } from '@/i18n/useI18n';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useMaterial } from '@/theme/material';
import { darken } from '@/theme/surfaceRecipes';
import { useAppTheme } from '@/theme/ThemeContext';
import { useGel } from '@/theme/openAir/gel';
import { STIR_ON_TOUCH } from '@/theme/openAir/awake';
import { SOFT_FOOT } from '@/theme/openAir/softFoot';
import {
  FONTS,
  NUMERIC_TEXT_STYLE,
  MIN_TOUCH_TARGET,
  RADIUS,
  SPACING,
  insetRadius,
  tracking,
} from '@/theme/tokens';
import {
  CATEGORY_MAP,
  POMODORO_PRESETS,
  type PomodoroPhase,
  type PomodoroPreset,
} from '@/types/todo';
import { BREAK_NAME_SECONDS, BREAK_TIPS, breakTip, type DialLine, dialLine } from '@/utils/dialLine';
import { feel } from '@/utils/feel';
import { triggerSelectHaptic } from '@/utils/haptics';
import { OWN_SOUND } from '@/utils/uiTapPolicy';
import { useStableCallback } from '@/utils/useStableCallback';
import { createWinding } from '@/utils/winding';
import {
  clampCustomMinutes,
  elapsedFocusMinutes,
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
const PANEL_ID: Record<FocusInstrumentMode, string> = { pomodoro: 'pomodoro-motion-panel', stopwatch: 'stopwatch-motion-panel' };
/** Küreyi saran gövde kalkınca kazanılan boy. */
const GLOBE_ROOM = 30;
const MAX_GLOBE = 254;
const ROW_SAVED = 62;
/** Giden sayaç bu sürede söner; gelenin yazıları ondan sonra belirir. */
const LEAVING_MS = 100;

/** Kadran, uygulama her açıldığında bir kez kendini kurar. Sekmeler arasında gezinmek yeniden başlatmaz. */
let woundUp = false;

function getPresetMinutesForPhase(preset: PomodoroPreset, phase: PomodoroPhase): number {
  if (phase === 'odak') return preset.focusMinutes;
  if (phase === 'kisa_mola') return preset.shortBreakMinutes;
  return preset.longBreakMinutes;
}

export default function PomodoroScreen({
  isActive: isFocusTabActive = true,
  countdownFocusRequest = null,
  onConsumeCountdownFocus,
  flightAnchor,
  hiddenFlightTask,
  onCaptured,
}: {
  isActive?: boolean;
  countdownFocusRequest?: number | null;
  onConsumeCountdownFocus?: (id: number) => void;
  flightAnchor?: (node: FlightNode | null) => void;
  hiddenFlightTask?: string;
  /** Yakalanan fikir kaydedildi; `spot` yazının ekrandaki yeri. */
  onCaptured?: (title: string, spot: FlightRect) => void;
}) {
  const { palette, settings, toggleThemeMode } = useAppTheme();
  const ultra = hasOwnFinish(settings.themeMode);
  const air = isOpenAir(settings.themeMode);
  const liquidWeb = Platform.OS === 'web' && (settings.liquidGlass || ultra);
  const seeThrough = settings.liquidGlass || ultra;
  const { height: liveHeight, width: windowWidth, fontScale } = useWindowDimensions();
  const material = useMaterial();
  const { display } = palette;
  const gel = useGel();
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
    keepFromPrompt,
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
  // Web'de klavye pencereyi kısaltır. Bitiş penceresinde not yazılırken arkadaki kadran küçülmez,
  // dolu kadranın döneceği yer de değişmez.
  const [rest, setRest] = useState({ width: windowWidth, height: liveHeight });
  if (rest.width !== windowWidth || rest.height < liveHeight || (rest.height > liveHeight && completedSessionPrompt === null)) {
    setRest({ width: windowWidth, height: liveHeight });
  }
  const windowHeight = rest.height;
  // Açık Hava'da kadranın çevresinde gövde yoktur; kalan yer küreye gider.
  const sideways = windowWidth >= 640 && windowHeight < 480;
  // Geniş ekranda aşamalar ile görev yan yana durur; kazanılan satır küreye gider.
  const abreast = air && !sideways && windowWidth >= 700;
  const dialSize = air ? Math.min(MAX_GLOBE, fitDial(windowHeight, liquidWeb, GLOBE_ROOM + (abreast ? ROW_SAVED : 0))) : fitDial(windowHeight, liquidWeb);
  const digitScale = dialSize / 224;

  const [instrumentMode, setInstrumentMode] = useState<FocusInstrumentMode>('pomodoro');
  const focusTaskAnchor = useCallback((node: FlightNode | null) => {
    taskAnchor(node);
    if (instrumentMode !== 'pomodoro') return;
    flightAnchor?.(node);
  }, [flightAnchor, instrumentMode, taskAnchor]);
  // Saniyeyi yalnız kadran ve rakamlar dinler; ekran, dokunuş anında okur.
  const readSeconds = usePomodoroSecondsReader();
  const dialLive = isFocusTabActive && instrumentMode === 'pomodoro';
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
  // Çalışılan süreyi bırakan dokunuş önce kadranın ortasında sorulur; aynı yere ikinci dokunuş onaylar.
  // Tek soru vardır. Duraklatınca, başlatınca ya da süre dolunca kalkar.
  const worked = usePomodoroSecondsValue(dialLive, (seconds) => phase === 'odak' ? elapsedFocusMinutes(totalPhaseSeconds, seconds) : 0);
  const questionTime = useQuestionTime();
  const [asked, setAsked] = useState<{ key: string; phase: PomodoroPhase; running: boolean } | null>(null);
  const askTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (askTimer.current) clearTimeout(askTimer.current);
  }, []);
  const question = asked && asked.phase === phase && asked.running === isRunning &&
    (asked.key === 'reset' ? hasActiveTimerProgress : worked > 0) ? asked.key : null;
  const resetConfirming = question === 'reset';
  const skipConfirming = question === 'skip';
  const resetQuestion = t('Sayaç başa dönecek. Sıfırlamak için tekrar dokun.', 'The timer will go back to the start. Tap again to reset.');
  const skipQuestion = t(`${worked} dakikan kaydedilecek ve sıra molaya gelecek. Onaylamak için tekrar dokun.`,
    `Your ${worked} minutes will be saved and the break comes next. Tap again to confirm.`);
  const dropQuestion = () => {
    if (askTimer.current) clearTimeout(askTimer.current);
    askTimer.current = null;
    setAsked(null);
  };
  /** Bu yere ikinci dokunuşsa `true`; ilkiyse sorar. */
  const confirms = (key: string) => {
    dropQuestion();
    if (question === key) return true;
    void triggerSelectHaptic(settings.hapticsEnabled);
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(key === 'skip' ? skipQuestion : resetQuestion);
    setAsked({ key, phase, running: isRunning });
    askTimer.current = setTimeout(() => setAsked(null), questionTime());
    return false;
  };
  // Kol, rakamlar ve ışık aynı anda geri kurulur; hepsi bu tek işareti izler.
  const [rewind, setRewind] = useState<{ id: number; degrees: number; from: number } | null>(null);
  const windBack = useCallback((degrees: number, from: number) => {
    setRewind((last) => ({ id: (last?.id ?? 0) + 1, degrees, from }));
  }, []);
  /** Kolu, sayacın durduğu yerden geri kurar. */
  const windBackFrom = (seconds = readSeconds()) => {
    windBack(totalPhaseSeconds > 0 ? 360 * Math.max(0, Math.min(1, 1 - seconds / totalPhaseSeconds)) : 0, seconds);
  };
  const handleResetPress = () => {
    if (hasActiveTimerProgress) {
      if (!confirms('reset')) return;
      windBackFrom();
    } else dropQuestion();
    resetTimer();
  };
  const handleSkipPress = () => {
    if (worked > 0 && !confirms('skip')) return;
    const seconds = readSeconds();
    if (skipPhase() && worked > 0) windBackFrom(seconds);
  };
  const game = useBreakGame({ phase, isRunning, dialShown: instrumentMode === 'pomodoro' });
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [customEditorOpen, setCustomEditorOpen] = useState(false);
  const [winding] = useState(createWinding);
  const crown = useRef<CrownHandle>(null);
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
  const findDial = useStableCallback((found: (spot: DialSpot | null) => void) => {
    if (!isFocusTabActive || instrumentMode !== 'pomodoro' || !dialNode.current) { found(null); return; }
    dialNode.current.measureInWindow((x, y, width, height) => {
      // Pencere açıkken ekran biraz geri çekilidir; kadranın, ekran yerine dönünce duracağı yer aranır.
      const shrunk = width > 0 ? width / dialSize : 1;
      const spot = {
        x: windowWidth / 2 + (x + width / 2 - windowWidth / 2) / shrunk,
        y: windowHeight / 2 + (y + height / 2 - windowHeight / 2) / shrunk,
        size: dialSize,
      };
      const seen = width > 0 && spot.x > 0 && spot.x < windowWidth && spot.y > 0 && spot.y < windowHeight;
      found(seen ? spot : null);
    });
  });
  // Kadran yoldayken yuvadaki rakamlar da görünmez; dönen dilimler yazının üstünden geçmez.
  const digitsIn = useSharedValue(1);
  const digitsStyle = useAnimatedStyle(() => ({ opacity: digitsIn.get() }));
  const [dialAway, setDialAway] = useState(false);
  const liftDial = useCallback(() => {
    dialSeat.set(0);
    digitsIn.set(withTiming(0, { duration: MOTION_DURATIONS.instant, easing: MOTION_CURVES.enter }));
    setDialAway(true);
  }, [dialSeat, digitsIn]);
  // Dönen kadran tam yerine oturunca sayaçtaki kadran altında belirir, sonra uçan kopya kalkar.
  const seatDial = useCallback(() => {
    cancelAnimation(dialSeat);
    dialSeat.set(1);
    digitsIn.set(withDelay(34, withTiming(1, { duration: MOTION_DURATIONS.fast, easing: MOTION_CURVES.enter })));
  }, [dialSeat, digitsIn]);
  const landDial = useCallback((starting: boolean) => {
    setDialAway(false);
    windBack(360, 0);
    if (!starting) feel('rewind', settings);
  }, [settings, windBack]);
  useEffect(() => {
    if (completedSessionPrompt || dialSeat.get() === 1) return;
    dialSeat.set(reducedMotion ? 1 : withTiming(1, { duration: MOTION_DURATIONS.reveal, easing: MOTION_CURVES.glide }));
    digitsIn.set(1);
  }, [completedSessionPrompt, dialSeat, digitsIn, reducedMotion]);

  // İki sayaç, tek kadran: gelen kadran öbürünün durduğu yerden kendi yerine kayar, çevresi sonra belirir.
  const watchDial = useRef<React.ComponentRef<typeof View> | null>(null);
  const leavingTop = useRef<number | null>(null);
  /** Giden sayacın son görüntüsü: rakamları, kolu ve tuşları tek karede kaybolmaz, kadranla kayarken söner. */
  const leavingFace = useRef<LeavingCopy[]>([]);
  const [glide, setGlide] = useState({ turn: 0, from: 0 });
  const glided = useSharedValue(0);
  const modeRef = useRef<FocusInstrumentMode>('pomodoro');
  const selectInstrument = useCallback((next: FocusInstrumentMode, feedback = true) => {
    if (modeRef.current === next) return;
    readFlightRect(modeRef.current === 'pomodoro' ? dialNode.current : watchDial.current, (rect) => { leavingTop.current = rect?.y ?? null; });
    leavingFace.current = Platform.OS === 'web' && !reducedMotion
      ? [PANEL_ID[modeRef.current], 'focus-capture']
        .map((id) => takeCopy(document.querySelector(`[data-testid="${id}"]`))).filter((copy) => copy !== null) : [];
    modeRef.current = next;
    if (feedback) {
      void triggerSelectHaptic(settings.hapticsEnabled);
    }
    setInstrumentMode(next);
  }, [reducedMotion, settings.hapticsEnabled]);
  // Kısa tur kadranı anlatır: Kronometre açıksa yerine Pomodoro görünür, tur bitince geri gelir. Kronometre arkada işler.
  useTourVisit('/pomodoro', useCallback(() => {
    const left = modeRef.current;
    selectInstrument('pomodoro', false);
    return () => selectInstrument(left, false);
  }, [selectInstrument]));
  useLayoutEffect(() => {
    const from = leavingTop.current;
    const face = leavingFace.current;
    leavingTop.current = null;
    leavingFace.current = [];
    if (from === null || reducedMotion) return;
    readFlightRect(instrumentMode === 'pomodoro' ? dialNode.current : watchDial.current, (rect) => {
      if (!rect || rect.h <= 0) return;
      setGlide((last) => ({ turn: last.turn + 1, from: from - rect.y }));
      for (const copy of face) fadeCopy(copy, LEAVING_MS, rect.y - from);
      if (face.length > 0) revealWords(document.querySelector(`[data-testid="${PANEL_ID[instrumentMode]}"]`), LEAVING_MS);
    });
  }, [instrumentMode, reducedMotion]);
  useEffect(() => {
    glided.set(withTiming(glide.turn, { duration: MOTION_DURATIONS.reorder, easing: MOTION_CURVES.glide, reduceMotion: ReduceMotion.Never }));
  }, [glide.turn, glided]);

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

  const heroGlide = useAnimatedStyle(() => ({
    transform: [{ translateY: glide.from * Math.max(0, Math.min(1, glide.turn - glided.get())) }],
  }), [glide]);
  const aroundHero = useAnimatedStyle(() => ({
    opacity: interpolate(glide.turn - glided.get(), [0.05, 0.45, 1], [1, 0, 0], Extrapolation.CLAMP),
  }), [glide]);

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

  // Odak başlayınca seçenekler hafifçe geri çekilir, kadran öne çıkar. Basılabilir ve okunur kalırlar.
  const quiet = useSharedValue(isRunning ? 1 : 0);
  useEffect(() => {
    const next = isRunning && instrumentMode === 'pomodoro' ? 1 : 0;
    quiet.set(reducedMotion ? next : withTiming(next, { duration: next ? MOTION_DURATIONS.quiet : MOTION_DURATIONS.reveal, easing: MOTION_CURVES.move }));
  }, [instrumentMode, isRunning, quiet, reducedMotion]);
  const quietStyle = useAnimatedStyle(() => ({ opacity: 1 - 0.1 * quiet.get() }));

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
  // Kadran penceredeyken yerinde bitiş renginde bekler; döndüğünde renk oradan yola çıkar.
  const paintKey = dialAway ? 'bitti' : stage;
  const held = !ended && !isRunning && hasActiveTimerProgress;
  const totals = { cycle: cycleCount, minutes: dailyStats.totalFocusMinutes };
  const [settledTotals, setSettledTotals] = useState(totals);
  // Biten turun kulesi ve bugünkü süre, kadran yerine dönünce sayılır.
  if (!ended && !dialAway && (settledTotals.cycle !== totals.cycle || settledTotals.minutes !== totals.minutes)) setSettledTotals(totals);
  const shownTotals = ended || dialAway ? settledTotals : totals;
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

  // Açık Hava'da molanın ana tuşu ve çipi şeker rengindedir; yazısı laciverte döner.
  const phaseCandy = gel.candy(phaseAccent);
  const phaseFace = phaseCandy?.face ?? phaseAccent;
  const phaseFaceInk = phaseCandy?.ink ?? palette.brand.onPrimary;
  const phaseBorder = stage === 'odak' ? palette.brand.primaryBorder : phaseCandy?.edge ?? phaseAccent;
  // Koyu temada seçili yazı bir ton açılır; renkli zeminin üstünde de okunur.
  const phaseInk = stage !== 'odak' ? palette.text[stage === 'kisa_mola' ? 'success' : 'violet'] : palette.isDark ? palette.brand.primaryMuted : palette.text.primary;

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
  // Hazır sürelerden birine denk gelen dakika o tuşu seçili gösterir. Kol çevrilirken seçim yerinden oynamaz,
  // geçilen her hazır sürede yanıp sönmez; kol bırakılınca oturur.
  const chosenPreset = customDurationMinutes === null ? preset
    // Odakta elle yazılan süre özel kalır; molada tuşlar yalnız dakikayı gösterir.
    : stage === 'odak' ? undefined
    : [preset, ...sortedPresets].find((item) => getPresetMinutesForPhase(item, stage) === customDurationMinutes);
  // Son turun sonunda yazılan "nerede kaldın" satırı; görev bitince yerini başlığa bırakır.
  const leftOff = focusedTodo && !focusedTodo.completed ? focusedTodo.resumeNote : undefined;
  const focusedCategory = focusedTodo ? CATEGORY_MAP[focusedTodo.category] : null;
  const focusedAccent = focusedCategory
    ? focusedCategory.colorKey === 'primary'
      ? palette.brand.primary
      : palette[focusedCategory.colorKey]
    : palette.brand.primary;

  const openCustomEditor = () => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    // Kol süzülüyorsa burada durur; yoksa yerine oturunca yeni açılan kutuyu kapatırdı.
    crown.current?.settle();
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
    if (worked > 0 && !confirms(`custom:${validMinutes}`)) return;
    crown.current?.drop();
    winding.set(null);
    if (hasActiveTimerProgress) {
      windBackFrom();
      feel('rewind', settings);
    }
    setCustomPhaseDuration(validMinutes, hasActiveTimerProgress);
    setCustomError(false);
    setCustomEditorOpen(false);
    Keyboard.dismiss();
  };

  const handlePhaseSelect = (nextPhase: PomodoroPhase) => {
    if (nextPhase === stage || (worked > 0 && !confirms(`phase:${nextPhase}`))) return;
    if (customEditorOpen) {
      setCustomEditorOpen(false);
      setCustomError(false);
    }
    crown.current?.drop();
    winding.set(null);
    if (hasActiveTimerProgress) {
      windBackFrom();
      feel('rewind', settings);
    }
    selectPhase(nextPhase);
  };

  const handlePresetSelect = (nextPreset: PomodoroPreset, turned = false) => {
    if (worked > 0 && !confirms(`preset:${nextPreset.id}`)) return;
    if (customEditorOpen) {
      setCustomEditorOpen(false);
      setCustomError(false);
    }
    // Süzülen kol, basılan tuşun süresini sonradan değiştirmesin.
    if (!turned) crown.current?.drop();
    winding.set(null);
    if (hasActiveTimerProgress) windBackFrom();
    // Kol parmakla bırakıldıysa sesini zaten verdi; hazır süreye basınca tek bir dişe oturur.
    if (!turned) feel(hasActiveTimerProgress ? 'rewind' : 'detent', settings);
    if (stage === 'odak') selectPreset(nextPreset, true);
    else setCustomPhaseDuration(getPresetMinutesForPhase(nextPreset, stage), true);
  };

  const turnedAt = useRef(0);
  const handleTurn = useCallback((minutes: number) => {
    winding.set(minutes);
    const inFive = minutes % 5;
    const now = performance.now();
    // Kol savrulunca ara dişlerin sesi susar, yalnız beşlikler sayılır; yoksa dişler birbirine karışıp vızıldar.
    const fast = now - turnedAt.current < 45;
    turnedAt.current = now;
    if (inFive === 0) feel('detent', settings, minutes % 15 === 0 ? 1 : 0);
    else feel('tick', fast ? { ...settings, soundEnabled: false } : settings, inFive - 1);
  }, [settings, winding]);
  const handleTurnStop = useCallback(() => feel('stop', settings), [settings]);

  const handleTurnEnd = (minutes: number) => {
    winding.set(null);
    if (minutes === setMinutes || !windable) return;
    const match = presetForMinutes(stage, minutes, preset, sortedPresets);
    if (match) handlePresetSelect(match, true);
    else {
      if (customEditorOpen) closeCustomEditor();
      setCustomPhaseDuration(minutes, true);
    }
  };

  const startLatest = useRef(startOrPause);
  useEffect(() => { startLatest.current = startOrPause; }, [startOrPause]);
  const handleStartOrPause = () => {
    dropQuestion();
    // Kol hâlâ süzülüyorsa gösterdiği dakikada durur, sayaç o dakikayla başlar.
    if (winding.get() !== null) {
      crown.current?.settle();
      setTimeout(() => startLatest.current(), 0);
      return;
    }
    if (customEditorOpen) {
      setCustomEditorOpen(false);
      setCustomError(false);
      Keyboard.dismiss();
    }
    startOrPause();
  };

  const askTone = skipConfirming ? palette.success : palette.danger;
  // Molanın adı ilk saniyelerde durur, sonra yerini öneriye bırakır; ondan ötesini ekran saymaz.
  const breakSeconds = usePomodoroSecondsValue(dialLive, (seconds) => stage === 'odak' ? 0 : Math.min(BREAK_NAME_SECONDS, totalPhaseSeconds - seconds));
  // Kadranın ortasındaki tek satır. Hangi sözün önce geldiği `dialLine` içinde yazılıdır.
  const line = dialLine({
    question, ended, isRunning, phase: stage, elapsedSeconds: breakSeconds,
    gameNote: game.note, started: hasActiveTimerProgress,
  });
  const tip = BREAK_TIPS[breakTip(dailyStats.completedSessions, stage)];
  const lineTexts: Record<DialLine, string> = {
    skip: worked < 100 ? t(`+${worked} dk, mola?`, `+${worked} min, break?`) : t('Kaydet, mola?', 'Save, break?'),
    reset: t('Sıfırlansın mı?', 'Reset?'),
    done: t('Bitti', 'Done'),
    gameLocked: t('Molada açılır', 'Opens on break'),
    tip: t(tip.tr, tip.en),
    active: t(currentTab.activeTr, currentTab.activeEn),
    paused: t('Duraklatıldı', 'Paused'),
    idle: t(currentTab.idleTr, currentTab.idleEn),
  };

  // Minimalist donanım üst çubuğu
  const header = (
    <View style={styles.instrumentTopBar}>
      <View style={styles.brandRow}>
        <ModuleBadge kind="focus" palette={palette} accent={phaseAccent} running={isRunning} />
        {/* Çok dar ekranda ad iki satıra bölünmez; simge ve altta yanan sekme yeter. */}
        {windowWidth / fontScale < 300 ? null : <View style={styles.titleBlock}>
          <Text style={[styles.title, { color: palette.ink, fontFamily: FONTS.displayBold }, air && styles.airTitle]}>
            {air ? 'Butino' : 'BUTINO'}
          </Text>
          <Text
            numberOfLines={1}
            style={[
              styles.subtitleTag,
              { color: palette.inkSubtle, fontFamily: FONTS.monoMedium },
              air && [styles.airSubtitle, windowWidth < 350 && styles.airSubtitleSmall],
            ]}
          >
            {instrumentMode === 'stopwatch'
              ? t('KRONOMETRE', 'STOPWATCH')
              : air && windowWidth < 350 ? t('ZAMANLAYICI', 'TIMER') : t('ODAK ZAMANLAYICI', 'FOCUS TIMER')}
          </Text>
        </View>}
      </View>

      <View style={styles.headerActions}>
        <GameKey locked={game.locked} onPress={game.press} />
        <BevelButton
          ownSound
          accessibilityLabel={t('Temayı değiştir', 'Switch theme')}
          backgroundColor={palette.surface}
          pressedBackgroundColor={palette.surfaceInteractive}
          onPress={toggleThemeMode}
          contentStyle={styles.iconBtn}
        >
          <ThemeConsoleIcon size={17} color={palette.ink} />
        </BevelButton>
        <BevelButton
          accessibilityLabel={t('Ayarlar', 'Settings')}
          backgroundColor={palette.surface}
          pressedBackgroundColor={palette.surfaceInteractive}
          onPress={openSettings}
          contentStyle={styles.iconBtn}
        >
          <SettingsPixelIcon size={17} color={palette.ink} />
        </BevelButton>
      </View>
    </View>
  );
  // Pomodoro | Kronometre
  const modeSwitch = (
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
  );
  const watchPanel = (
    <View
      testID={PANEL_ID.stopwatch}
      style={[
        styles.modePanel,
        instrumentMode === 'stopwatch' ? styles.modePanelVisible : styles.modePanelHidden,
      ]}
    >
      <StopwatchPanel
        dialRef={watchDial}
        heroStyle={heroGlide}
        aroundStyle={aroundHero}
        displayActive={isFocusTabActive && instrumentMode === 'stopwatch'}
        focusedTodoTitle={focusedTodo?.title ?? null}
        onOpenTaskPicker={openManualPicker}
        onSaveFocusMinutes={logManualFocusMinutes}
      />
    </View>
  );
  // Aşama ve çalışılan görev
  const aroundDial = (
    <Animated.View style={[styles.modePanel, abreast && styles.abreast, aroundHero]}>
    {/* Faz Seçici (Odak · Kısa · Uzun) */}
    <Animated.View style={[abreast && styles.half, quietStyle]}>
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
        abreast && styles.half,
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
            accessibilityLabel={leftOff
              ? t(`Odak görevi: ${focusedTodo.title}. Kaldığın yer: ${leftOff}. Değiştir.`, `Focus task: ${focusedTodo.title}. Left off: ${leftOff}. Change task.`)
              : t(`Odak görevi: ${focusedTodo.title}. Değiştir.`, `Focus task: ${focusedTodo.title}. Change task.`)}
            onPress={openManualPicker} style={styles.focusTextHit}>
            <View style={[styles.catDot, gel.dot, { backgroundColor: gel.tint(focusedAccent) }]} />
            <View style={styles.focusCopy}>
            <Text numberOfLines={1} style={[styles.focusEyebrow, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold, fontWeight: '500' }]}>
              {leftOff ? t(`Kaldığın yer: ${leftOff}`, `Left off: ${leftOff}`) : t('ODAK GÖREVİ', 'FOCUS TASK')}
            </Text>
            <StrikeText key={focusedTodo.id} numberOfLines={2} done={focusedTodo.completed} motionActive={isFocusTabActive}
              color={palette.ink} style={[styles.linkedTitle, { fontFamily: FONTS.uiSemiBold }]}>
              {focusedTodo.title}
            </StrikeText>
            </View>
          </Pressable>

          <TactilePressable
            accessibilityRole="button"
            accessibilityLabel={focusedTodo.completed ? t('Görevi yeniden aç', 'Reopen the task') : t('Odak görevini tamamla', 'Complete the focus task')}
            {...OWN_SOUND}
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
          accessibilityLabel={t('Görev bağla', 'Link task')}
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

    </Animated.View>
  );
  // Mat Grafit / Fildişi donanım kadran gövdesi
  const hero = (
    <Animated.View {...(air ? null : ultraSurface(palette.mode, 'hero'))}
      style={air ? [styles.airHero, heroGlide] : [
        styles.heroChassis,
        heroGlide,
        material.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.borderSubtle,
        },
      ]}
    >
      {/* Gömülü Mat Kadran Kuyusu (bgSecondary inside surface) */}
      <View {...(air ? null : ultraSurface(palette.mode, 'recessed'))}
        style={air ? styles.airWell : [
          styles.dialWell,
          material.well,
          { backgroundColor: display.face },
        ]}
      >
        {settings.crtEnabled && !air && <ScreenTexture display={display} radius={insetRadius('lg', 6)} />}
        <View ref={holdDial} collapsable={false} style={[styles.dialContainer, { width: dialSize, height: dialSize }]} {...(air ? STIR_ON_TOUCH : null)}>
          {/* Çalışırken sade, neon parıltısız hassas çevre halkası */}
          {!air && <Animated.View
            pointerEvents="none"
            style={[
              styles.dialPerimeterRing,
              { width: dialSize - 8, height: dialSize - 8, borderRadius: (dialSize - 8) / 2 },
              dialPerimeterStyle,
              { borderColor: phaseAccent },
            ]}
          />}

          <Animated.View style={[styles.dialRingWrap, dialPulseStyle]}>
            <LiveRing
              winding={winding}
              windable={windable}
              parked={parked}
              setMinutes={setMinutes}
              totalSeconds={totalPhaseSeconds}
              ended={ended}
              live={dialLive}
              size={dialSize}
              running={isRunning || ended}
              held={held}
              windingUp={arriving}
              away={dialAway}
              activeColor={dialAway ? palette.success : phaseAccent}
              paintKey={paintKey}
            />
          </Animated.View>

          <LiveClock
            winding={winding}
            windable={windable}
            ended={ended}
            live={dialLive}
            running={isRunning}
            held={held}
            rewind={rewind}
            ghost={settings.crtEnabled && !air && display.texture === 'ghost'}
            scale={digitScale}
            digits={[styles.clockDigits, NUMERIC_TEXT_STYLE, material.digits, { color: air ? GLOBE_INK : display.ink, fontFamily: FONTS.numericBold }, air && styles.airDigits]}
            faceStyle={digitsStyle}
            onPress={handleClockPress}
          >
            <RollLabel
              height={air ? 19 : 15} maxScale={DIAL_TEXT_MAX_SCALE}
              style={{ minWidth: Math.round(dialSize * 0.62) }}
              text={lineTexts[line]}
              textStyle={air ? [styles.airStatus, { color: resetConfirming ? GLOBE_ASK : GLOBE_INK, fontFamily: FONTS.monoSemiBold }] : [
                styles.statusTag,
                line === 'tip' || line === 'gameLocked' ? { letterSpacing: 0 } : null,
                // Harf arası kapanır: en küçük kadranda da soru dilimlere değmez.
                question ? { color: palette.isDark ? askTone : darken(askTone, 0.25), fontFamily: FONTS.monoSemiBold, letterSpacing: skipConfirming ? 0 : 0.5 }
                  : { color: isRunning ? phaseInk : display.ink, opacity: isRunning ? 1 : 0.78, fontFamily: FONTS.monoMedium },
              ]}
            />
          </LiveClock>

          <DialCrown
            ref={crown}
            size={dialSize}
            minutes={setMinutes}
            min={MIN_CUSTOM_MINUTES}
            max={MAX_CUSTOM_MINUTES}
            color={phaseAccent}
            blendKey={stage}
            available={windable}
            absorbMs={isRunning && !reducedMotion ? lapArrivalMs(setMinutes, ultra && !air) : null}
            parked={parked}
            rewind={rewind}
            onTurn={handleTurn}
            onSet={handleTurnEnd}
            onStop={handleTurnStop}
          />
        </View>
      </View>

      {/* Tuşlar ekranın dışında, gövdededir. Süre önayarları (15 / 25 / 50 dk) + Özel süre çipi */}
      <DurationChips
        winding={winding}
        windable={windable}
        presets={sortedPresets}
        minutesOf={(item) => getPresetMinutesForPhase(item, stage)}
        selected={chosenPreset?.id}
        custom={chosenPreset ? null : customDurationMinutes}
        editing={customEditorOpen}
        asks={(item) => worked > 0 && question !== `preset:${item.id}`}
        onPreset={handlePresetSelect}
        onCustom={handleToggleCustomEditor}
        blendKey={stage}
        accent={phaseInk}
        accentSoft={phaseSoft}
        accentBorder={phaseBorder}
        style={[styles.presetRow, quietStyle]}
        chipStyle={styles.presetChip}
        customStyle={styles.customChip}
        textStyle={styles.presetText}
      />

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
                submitBehavior="submit"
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
              ownSound={question?.startsWith('custom:')}
              onPress={handleApplyCustomDuration}
              backgroundColor={phaseFace}
              pressedBackgroundColor={phaseCandy ? phaseFace : phasePressedAccent}
              style={{ borderColor: phaseBorder }}
              contentStyle={styles.applyBtnContent}
            >
              <Text
                style={[
                  styles.applyBtnText,
                  { color: phaseFaceInk, fontFamily: FONTS.uiBold },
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
                { color: palette.text.danger, fontFamily: FONTS.numeric },
              ]}
            >
              {t(
                `${MIN_CUSTOM_MINUTES} ile ${MAX_CUSTOM_MINUTES} arasında bir sayı yaz.`,
                `Type a number from ${MIN_CUSTOM_MINUTES} to ${MAX_CUSTOM_MINUTES}.`
              )}
            </Text>
          ) : null}
      </Collapsible>

      {!air && <View style={[styles.chassisDivider, { backgroundColor: palette.divider }]} />}

      {/* 4'lü Mimari Döngü Kuleleri + Bugünkü Süre */}
      <View {...(air ? ultraSurface(palette.mode, 'card') : null)}
        style={[styles.cycleFooter, air && [styles.airFooter, material.row, { backgroundColor: palette.surface, borderColor: palette.borderSubtle }]]}>
        <View style={styles.towersWrap}>
          <CycleTowers
            completed={shownTotals.cycle}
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
            {shownTotals.cycle}/{POMODORO_CYCLE_LENGTH}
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
          <RollingText
            value={`${shownTotals.minutes} ${t('dk', 'min')}`}
            height={16}
            still={!isFocusTabActive}
            textStyle={[styles.todayValue, NUMERIC_TEXT_STYLE, { color: palette.ink, fontFamily: FONTS.numeric }]}
          />
        </View>
      </View>
    </Animated.View>
  );
  const storageWarning = (
    timerStorageWarning ? (
      <Text accessibilityLiveRegion="polite" style={{ color: palette.inkMuted, fontFamily: FONTS.ui, paddingVertical: 6 }}>
        {t('Sayaç cihazda kaydedilemiyor. Uygulamayı kapatırsan süre kaybolabilir.', 'The timer can’t be saved on this device. Closing the app may lose your progress.')}
      </Text>
    ) : null
  );
  // Dikkat dağıtmayan hızlı fikir yakalama
  const capture = (
    <Animated.View testID="focus-capture" style={aroundHero}>
    <TactilePressable
      accessibilityRole="button"
      accessibilityLabel={t(
        'Aklına gelen fikri yakala',
        'Capture an idea'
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
        {t('+ Aklına gelen fikri yakala', '+ Capture an idea')}
      </Text>
    </TactilePressable>
    </Animated.View>
  );
  // Kontroller kaydırılan içeriğin dışında: ekran kısa olsa da başparmağın altında kalır.
  const deck = (
    <Collapsible open={instrumentMode === 'pomodoro'} style={[styles.controlDeck, { borderTopColor: air ? 'transparent' : palette.borderSubtle }, liquidWeb && { paddingBottom: 8 + LIQUID_DOCK_CLEARANCE }]}>
    <View style={styles.controlsRow}>
      <BevelButton
        ownSound={resetConfirming}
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
        onPressIn={() => crown.current?.settle()}
        onPress={handleStartOrPause}
        ownSound
        blendKey={stage}
        testID="focus-primary-control"
        tourAnchor="focus-start"
        disabled={!timerReady}
        backgroundColor={phaseFace}
        pressedBackgroundColor={phaseCandy ? phaseFace : phasePressedAccent}
        style={[
          abreast ? styles.primaryWide : styles.primaryBtnWrap,
          { borderColor: phaseBorder },
        ]}
        contentStyle={styles.primaryBtn}
      >
        <PlayPauseIcon playing={isRunning} size={17} color={phaseFaceInk} />
        <RollLabel
          fit
          height={20}
          text={!timerReady ? t('Yükleniyor', 'Loading') : isRunning ? t('Duraklat', 'Pause') : hasActiveTimerProgress ? t('Devam et', 'Resume') : t('Başlat', 'Start')}
          textStyle={[styles.primaryBtnText, { color: phaseFaceInk, fontFamily: FONTS.uiBold }]}
        />
      </BevelButton>

      <BevelButton
        ownSound={skipConfirming}
        accessibilityLabel={skipConfirming ? t(`${worked} dakikayı kaydet ve molaya geç`, `Save ${worked} minutes and go to the break`)
          : t('Sonraki aşamaya geç', 'Skip to next phase')}
        disabled={!timerReady}
        backgroundColor={skipConfirming ? palette.successSoft : palette.surface}
        pressedBackgroundColor={palette.surfaceInteractive}
        onPress={handleSkipPress}
        contentStyle={styles.sideControlBtn}
      >
        <SkipPixelIcon size={18} color={skipConfirming ? palette.success : palette.ink} />
      </BevelButton>
    </View>
      {/* Soru kadranın ortasında; ekran okuyucu tam cümleyi buradan duyar. */}
      {question ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.spoken}>{skipConfirming ? skipQuestion : resetQuestion}</Text>
        : line === 'gameLocked' ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.spoken}>{t('2048 oyunu molada açılır.', 'The 2048 game opens on your break.')}</Text> : null}
    </Collapsible>
  );

  return (
    <View style={[styles.safeArea, !seeThrough && { backgroundColor: palette.bg }]}>
      <SafeAreaView style={styles.safeArea} edges={sideways ? ['top', 'left', 'right'] : ['top']}>
        {/* Telefon yatayken kadran solda, düğmeler sağda: ikisi de kaydırmadan görünür. Çevirince hiçbir parça yeniden kurulmaz. */}
        <View style={sideways ? styles.sideways : styles.safeArea}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={[sideways && styles.sideScroll, air && SOFT_FOOT]}
            contentContainerStyle={sideways ? [styles.sideDial, liquidWeb && styles.aboveDock]
              : [styles.scrollContent, liquidWeb && instrumentMode === 'stopwatch' && { paddingBottom: 24 + LIQUID_DOCK_CLEARANCE }]}
          >
            {!sideways && header}
            {!sideways && modeSwitch}
            {watchPanel}
            <View testID={PANEL_ID.pomodoro}
              style={[styles.modePanel, instrumentMode === 'pomodoro' ? styles.modePanelVisible : styles.modePanelHidden]}>
              {!sideways && aroundDial}
              {hero}
              {!sideways && storageWarning}
            </View>
            {!sideways && capture}
          </ScrollView>
          {sideways ? (
            <View style={styles.sideKeys}>
              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={air && SOFT_FOOT} contentContainerStyle={styles.sideKeysContent}>
                {header}
                {modeSwitch}
                {instrumentMode === 'pomodoro' && aroundDial}
                {storageWarning}
                {capture}
              </ScrollView>
              {deck}
            </View>
          ) : deck}
        </View>

        <Game2048Modal visible={game.open} breakRunning={game.onBreak} onClose={game.close} />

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
          onCapture={async (title, spot) => {
            const flies = spot !== null && onCaptured !== undefined && !reducedMotion;
            const saved = await addTodo({ title, category: 'genel', priority: 'orta', schedule: 'today' }, flies ? 'tab' : undefined);
            if (saved && flies) onCaptured(title, spot);
            return saved;
          }}
        />

        <FocusCompleteModal
          summary={completedSessionPrompt}
          onDismiss={dismissCompletedSessionPrompt}
          onStartBreak={startBreakFromPrompt}
          onKeep={keepFromPrompt}
          onCompleteLinkedTodo={(id) => toggleTodo(id, true)}
          dialOnScreen={isFocusTabActive && instrumentMode === 'pomodoro'}
          findDial={findDial}
          onDialLift={liftDial}
          onDialSeat={seatDial}
          onDialHome={landDial}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  abreast: { flexDirection: 'row', alignItems: 'center' },
  half: { flex: 1, minWidth: 0 },
  primaryWide: { width: 320 },
  sideways: { flex: 1, flexDirection: 'row', width: '100%', maxWidth: 940, alignSelf: 'center' },
  sideScroll: { flex: 1 },
  sideDial: { flexGrow: 1, justifyContent: 'center', paddingLeft: SPACING.lg, paddingVertical: SPACING.sm },
  // Yatayda yüzen alt çubuk ortada durur; kadranın altındaki satır onun üstünde biter.
  aboveDock: { paddingBottom: LIQUID_DOCK_CLEARANCE - 4 },
  sideKeys: { flex: 1.1 },
  sideKeysContent: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm, gap: 10 },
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
    letterSpacing: tracking(1.2),
    lineHeight: 21,
  },
  subtitleTag: {
    fontSize: 12,
    letterSpacing: tracking(0.4),
    lineHeight: 15,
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
  // Açık Hava: gövde yok, küre doğrudan gökyüzünde durur.
  airTitle: { fontSize: 21, letterSpacing: -0.1, lineHeight: 25 },
  airSubtitle: { fontSize: 12.5, letterSpacing: 0, lineHeight: 16 },
  airSubtitleSmall: { fontSize: 12, letterSpacing: -0.15 },
  airHero: { gap: 12 },
  airWell: { alignItems: 'center', paddingVertical: 2 },
  airDigits: { letterSpacing: -0.6 },
  airStatus: { fontSize: 13.5, letterSpacing: 0 },
  airFooter: { minHeight: 42, borderWidth: 1, borderRadius: 21, paddingHorizontal: 16, paddingVertical: 6 },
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
  clockDigits: {
    letterSpacing: tracking(1),
  },
  statusTag: {
    fontSize: 11,
    letterSpacing: tracking(0.5),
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
    letterSpacing: tracking(0.5),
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
    fontSize: 13,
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
  focusEyebrow: { fontSize: 12, letterSpacing: 0.2 },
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
  spoken: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.01 },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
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
