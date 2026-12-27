import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Platform, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import {
  CheckPixelIcon,
  Ps2SegmentDial,
  ResetPixelIcon,
  TimerPixelIcon,
} from '@/components/icons/RetroIcons';
import { ProBadge } from '@/components/pro/ProBadge';
import { BevelBox, BevelButton } from '@/components/ui/BevelBox';
import { HeldInk } from '@/components/pomodoro/DialClock';
import { STIR_ON_TOUCH } from '@/theme/openAir/awake';
import { FocusDial } from '@/components/pomodoro/FocusDial';
import { ScreenTexture } from '@/components/pomodoro/ScreenTexture';
import { Collapsible } from '@/components/ui/Collapsible';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { useQuestionTime } from '@/components/ui/useQuestionTime';
import { PlayPauseIcon } from '@/components/icons/PlayPauseIcon';
import { RollLabel } from '@/components/ui/RollLabel';
import { timerStorage } from '@/storage/timerStorage';
import { useSubscription } from '@/context/SubscriptionContext';
import { useI18n } from '@/i18n/useI18n';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import {
  FONTS,
  NUMERIC_TEXT_STYLE,
  RADIUS,
  tracking,
} from '@/theme/tokens';
import { useMotionPreference } from '@/theme/motion';
import { GLOBE_ASK, GLOBE_INK } from '@/theme/openAir/airRecipes';
import { hasOwnFinish, isOpenAir } from '@/types/todo';
import { DIAL_TEXT_MAX_SCALE } from '@/utils/dialSteps';
import { moveEase, REWIND_MS } from '@/utils/dialTurn';
import { feel } from '@/utils/feel';
import { triggerSelectHaptic } from '@/utils/haptics';
import { followClock } from '@/utils/pomodoroHelpers';
import { useKeepScreenOn } from '@/utils/useKeepScreenOn';
import {
  elapsedMsToFocusMinutes,
  EMPTY_STOPWATCH,
  findExtremeLapIds,
  formatStopwatchMs,
  markLap,
  pauseStopwatch,
  readStopwatch,
  startStopwatch,
  stopwatchElapsedMs,
  type StopwatchState,
} from '@/utils/stopwatchHelpers';

export interface StopwatchPanelProps {
  displayActive: boolean;
  focusedTodoTitle?: string | null;
  onOpenTaskPicker: () => void;
  onSaveFocusMinutes: (minutes: number) => boolean;
  dialRef?: React.Ref<React.ComponentRef<typeof View>>;
  /** Pomodoro'dan geçerken kadranın gövdesi kayar, çevresi sonra belirir. */
  heroStyle?: React.ComponentProps<typeof Animated.View>['style'];
  aroundStyle?: React.ComponentProps<typeof Animated.View>['style'];
}

/** Kadranın gövdesi. Açık Hava'da gövde yoktur; küre doğrudan gökyüzünde durur. */
function DialCase({ bare, innerStyle, children, ...box }: React.ComponentProps<typeof BevelBox> & { bare: boolean }) {
  return bare ? <View style={innerStyle}>{children}</View> : <BevelBox innerStyle={innerStyle} {...box}>{children}</BevelBox>;
}

const STOPWATCH_KEY = '@butino/stopwatch_v1';
const STOPWATCH_TICK_MS = 50;
const DIAL_SWEEP_MS = 60_000;
/** Bir dakikayı bulan ölçüm tek dokunuşla silinmez. */
const RESET_ASKS_FROM_MS = 60_000;

/** Süre saniyede yirmi kez yenilenir; biten turların satırları yeniden çizilmez. */
const LapRow = React.memo(function LapRow({ id, splitMs, totalMs, divided, mark }: {
  id: number;
  splitMs: number;
  totalMs: number;
  divided: boolean;
  mark: 'fastest' | 'slowest' | null;
}) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const tint = mark === 'fastest' ? palette.text.success : mark === 'slowest' ? palette.text.danger : palette.ink;
  return (
    <Collapsible open appear>
      <View style={[styles.lapRow, divided && { borderTopWidth: 1, borderTopColor: palette.divider }]}>
        <View style={styles.lapColLeft}>
          <View style={styles.lapIdWrap}>
            <Text style={[styles.lapIndexText, NUMERIC_TEXT_STYLE, { color: palette.inkMuted, fontFamily: FONTS.numeric }]}>
              {t(`Tur ${id}`, `Lap ${id}`)}
            </Text>
            {mark ? (
              <Text style={[styles.lapExtremeTag, { color: tint, fontFamily: FONTS.monoSemiBold }]}>
                {mark === 'fastest' ? t('EN HIZLI', 'FASTEST') : t('EN YAVAŞ', 'SLOWEST')}
              </Text>
            ) : null}
          </View>
        </View>
        <Text style={[styles.lapSplitText, styles.lapColMid, NUMERIC_TEXT_STYLE, { color: tint, fontFamily: FONTS.numericBold }]}>
          {formatStopwatchMs(splitMs)}
        </Text>
        <Text style={[styles.lapTotalText, styles.lapColRight, NUMERIC_TEXT_STYLE, { color: palette.inkMuted, fontFamily: FONTS.numeric }]}>
          {formatStopwatchMs(totalMs)}
        </Text>
      </View>
    </Collapsible>
  );
});

/**
 * Butino Pro için Apple Watch Ultra hassasiyetinde mat kronometre ve tur kaydı enstrümanı.
 */
export function StopwatchPanel({
  displayActive,
  focusedTodoTitle,
  onOpenTaskPicker,
  onSaveFocusMinutes,
  dialRef,
  heroStyle,
  aroundStyle,
}: StopwatchPanelProps) {
  const { palette, settings } = useAppTheme();
  const material = useMaterial();
  const air = isOpenAir(palette.mode);
  const { t } = useI18n();
  const { isPro, openPaywall } = useSubscription();

  const [watch, setWatch] = useState<StopwatchState>(EMPTY_STOPWATCH);
  const [elapsedMs, setElapsedMs] = useState(0);
  const watchRef = useRef<StopwatchState>(EMPTY_STOPWATCH);
  const touched = useRef(false);
  const { laps } = watch;
  const isRunning = watch.startedAt !== null;
  useKeepScreenOn(isRunning && settings.keepScreenOn === true);

  /** The device keeps the start moment and the laps, so closing the app does not lose them. */
  const change = useCallback((next: StopwatchState, now: number) => {
    touched.current = true;
    if (next === watchRef.current) return;
    watchRef.current = next;
    setWatch(next);
    setElapsedMs(stopwatchElapsedMs(next, now));
    void timerStorage.setItem(STOPWATCH_KEY, JSON.stringify(next)).catch(() => undefined);
  }, []);

  useEffect(() => {
    let active = true;
    void timerStorage.getItem(STOPWATCH_KEY).then((raw) => {
      if (!active || touched.current) return;
      const now = Date.now();
      const stored = readStopwatch(raw, now);
      watchRef.current = stored;
      setWatch(stored);
      setElapsedMs(stopwatchElapsedMs(stored, now));
    }, () => undefined);
    return () => { active = false; };
  }, []);

  const { reducedMotion } = useMotionPreference();

  // Sıfırlayınca süre bir anda silinmez: rakamlar ve ışık 420 ms'de sıfıra akar.
  const [rewindingFrom, setRewindingFrom] = useState<number | null>(null);
  useEffect(() => {
    if (rewindingFrom === null) return;
    let frame = 0;
    let started: number | undefined;
    const tick = (now: number) => {
      if (started === undefined) started = now;
      const time = (now - started) / REWIND_MS;
      setElapsedMs(time >= 1 ? 0 : Math.round(rewindingFrom * (1 - moveEase(time))));
      if (time < 1) frame = requestAnimationFrame(tick);
      else setRewindingFrom(null);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [rewindingFrom]);
  const clear = useCallback((from: number) => {
    change(EMPTY_STOPWATCH, Date.now());
    if (from <= 0 || reducedMotion) return;
    // İlk karede sıfır görünmez; geri sarma kalınan yerden başlar.
    setElapsedMs(from);
    setRewindingFrom(from);
  }, [change, reducedMotion]);

  useEffect(() => {
    if (!isRunning || !displayActive) return;

    const isWeb = Platform.OS === 'web' && typeof document !== 'undefined';
    let appState = AppState.currentState;
    let timer: ReturnType<typeof setInterval> | undefined;
    let seenAt = Date.now();
    function stopDisplay() {
      if (timer === undefined) return;
      clearInterval(timer);
      timer = undefined;
    }

    function tick() {
      const current = watchRef.current;
      if (current.startedAt === null) return;
      const now = Date.now();
      const startedAt = followClock(current.startedAt, seenAt, now);
      seenAt = now;
      if (startedAt !== current.startedAt) change({ ...current, startedAt }, now);
      else setElapsedMs(stopwatchElapsedMs(current, now));
    }

    function syncDisplay() {
      const foreground = isWeb
        ? document.visibilityState === 'visible'
        : appState !== 'background' && appState !== 'inactive';
      if (!foreground) {
        stopDisplay();
        return;
      }
      // Resume the display from the same start instant, not an accumulated tick count.
      tick();
      if (timer === undefined) timer = setInterval(tick, STOPWATCH_TICK_MS);
    }

    if (isWeb) {
      document.addEventListener('visibilitychange', syncDisplay);
      window.addEventListener('pagehide', stopDisplay);
      window.addEventListener('pageshow', syncDisplay);
    }
    const subscription = isWeb ? null : AppState.addEventListener('change', (state) => {
      appState = state;
      syncDisplay();
    });
    syncDisplay();

    return () => {
      stopDisplay();
      subscription?.remove();
      if (isWeb) {
        document.removeEventListener('visibilitychange', syncDisplay);
        window.removeEventListener('pagehide', stopDisplay);
        window.removeEventListener('pageshow', syncDisplay);
      }
    };
  }, [change, displayActive, isRunning]);

  // Soru, Pomodoro'da olduğu gibi kadranın kendi satırında sorulur; başlatınca ya da kaydedince kalkar.
  const [resetArmed, setResetArmed] = useState(false);
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questionTime = useQuestionTime();
  const armReset = useCallback((armed: boolean) => {
    if (armTimer.current) clearTimeout(armTimer.current);
    armTimer.current = armed ? setTimeout(() => setResetArmed(false), questionTime()) : null;
    setResetArmed(armed);
  }, [questionTime]);
  useEffect(() => () => {
    if (armTimer.current) clearTimeout(armTimer.current);
  }, []);
  const resetConfirming = resetArmed && !isRunning && elapsedMs >= RESET_ASKS_FROM_MS && rewindingFrom === null;
  const resetQuestion = t('Ölçülen süre silinecek. Sıfırlamak için tekrar dokun.', 'The measured time will be cleared. Tap again to reset.');

  const handleToggleRun = useCallback(() => {
    armReset(false);
    // Geri sarılırken yeniden başlatılırsa sıfırdan başlar.
    setRewindingFrom(null);
    const now = Date.now();
    const begun = stopwatchElapsedMs(watchRef.current, now) > 0;
    feel(isRunning ? 'pause' : begun ? 'resume' : hasOwnFinish(settings.themeMode) ? 'startGlass' : 'start', settings);
    change((isRunning ? pauseStopwatch : startStopwatch)(watchRef.current, now), now);
  }, [armReset, change, isRunning, settings]);

  const handleRecordLap = useCallback(() => {
    if (!isRunning) return;
    feel('lap', displayActive ? settings : { ...settings, soundEnabled: false });
    const now = Date.now();
    change(markLap(watchRef.current, now), now);
  }, [change, displayActive, isRunning, settings]);

  const handleReset = useCallback(() => {
    const from = stopwatchElapsedMs(watchRef.current, Date.now());
    if (from >= RESET_ASKS_FROM_MS && !resetConfirming) {
      void triggerSelectHaptic(settings.hapticsEnabled);
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(resetQuestion);
      armReset(true);
      return;
    }
    armReset(false);
    if (from > 0) feel('rewind', settings);
    clear(from);
  }, [armReset, clear, resetConfirming, resetQuestion, settings]);

  const saveableMinutes = elapsedMsToFocusMinutes(elapsedMs);

  const handleSaveSession = useCallback(() => {
    const total = stopwatchElapsedMs(watchRef.current, Date.now());
    const minutes = elapsedMsToFocusMinutes(total);
    if (minutes <= 0 || !onSaveFocusMinutes(minutes)) return;
    armReset(false);
    clear(total);
  }, [armReset, clear, onSaveFocusMinutes]);

  // Tablo kapanırken satırları yerinde kalsın diye son turlar tutulur.
  const [shownLaps, setShownLaps] = useState(laps);
  if (laps.length > 0 && shownLaps !== laps) setShownLaps(laps);
  const extremeLaps = useMemo(() => findExtremeLapIds(shownLaps), [shownLaps]);

  if (!isPro) {
    return (
      <View style={styles.root}>
        <BevelBox
          variant="raised"
          backgroundColor={palette.surface}
          innerStyle={styles.lockedHousing}
        >
          <View style={styles.lockedHeader}>
            <View style={styles.lockedTitleRow}>
              <TimerPixelIcon size={16} color={palette.brand.primary} />
              <Text
                style={[
                  styles.lockedEyebrow,
                  { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold },
                ]}
              >
                {t('KRONOMETRE', 'STOPWATCH')}
              </Text>
            </View>
            <ProBadge label="PRO" active size="sm" />
          </View>

          <BevelBox
            variant="inset"
            backgroundColor={palette.bgSecondary}
            innerStyle={styles.lockedDialWell}
          >
            <View style={styles.dialContainer}>
              <Ps2SegmentDial
                size={196}
                progressRatio={0.33}
                activeColor={palette.brand.primary}
                idleColor={palette.surfaceInteractive}
                highlightColor={palette.brand.primaryMuted}
              />
              <View pointerEvents="none" style={styles.dialOverlay}>
                <Text
                  maxFontSizeMultiplier={DIAL_TEXT_MAX_SCALE}
                  style={[
                    styles.previewClock,
                    NUMERIC_TEXT_STYLE,
                    { color: palette.ink, fontFamily: FONTS.numericBold },
                  ]}
                >
                  00:00.00
                </Text>
                <Text
                  maxFontSizeMultiplier={DIAL_TEXT_MAX_SCALE}
                  style={[
                    styles.dialStatus,
                    { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
                  ]}
                >
                  TUR KAYDI · PRO
                </Text>
              </View>
            </View>
          </BevelBox>

          <View style={styles.lockedCopy}>
            <Text
              style={[
                styles.lockedTitle,
                { color: palette.ink, fontFamily: FONTS.uiBold },
              ]}
            >
              Hassas Kronometre & Tur Kaydı
            </Text>
            <Text
              style={[
                styles.lockedDesc,
                { color: palette.inkMuted, fontFamily: FONTS.ui },
              ]}
            >
              Açık uçlu çalışma oturumlarını ölç, turları karşılaştır ve tek dokunuşla odak sürene ekle.
            </Text>
          </View>

          <BevelButton
            accessibilityRole="button"
            accessibilityLabel="Butino Pro ile Kilidi Aç"
            onPress={() => openPaywall('stopwatch')}
            backgroundColor={palette.brand.primary}
            pressedBackgroundColor={palette.brand.primaryPressed}
            style={styles.fullWidthBtn}
            contentStyle={styles.primaryBtnContent}
          >
            <Text
              style={[
                styles.primaryBtnText,
                { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold },
              ]}
            >
              Butino Pro ile Kilidi Aç
            </Text>
          </BevelButton>
        </BevelBox>
      </View>
    );
  }

  const formattedClock = formatStopwatchMs(elapsedMs);
  const isLongFormat = formattedClock.length > 8;
  const sweepRatio = (elapsedMs % DIAL_SWEEP_MS) / DIAL_SWEEP_MS;
  const held = !isRunning && elapsedMs > 0 && rewindingFrom === null;

  const statusText = resetConfirming
    ? t('Sıfırlansın mı?', 'Reset?')
    : isRunning
    ? t('Ölçülüyor', 'Running')
    : held
    ? t('Duraklatıldı', 'Paused')
    : t('Hazır', 'Ready');
  const statusColor = air ? (resetConfirming ? GLOBE_ASK : GLOBE_INK) : resetConfirming ? palette.text.danger
    : isRunning ? palette.text.primary : palette.display.ink;

  return (
    <View style={styles.root}>
      {/* Ana Kronometre Kasası */}
      <Animated.View style={heroStyle}>
      <DialCase
        bare={air}
        variant="raised"
        backgroundColor={palette.surface}
        innerStyle={air ? styles.airInstrument : styles.instrumentInner}
      >
        <DialCase
          bare={air}
          variant="inset"
          backgroundColor={palette.display.face}
          innerStyle={air ? styles.airWell : styles.dialWell}
        >
          {settings.crtEnabled && !air && <ScreenTexture display={palette.display} radius={RADIUS.md} />}
          <View ref={dialRef} collapsable={false} style={styles.dialContainer} {...(air ? STIR_ON_TOUCH : null)}>
            <FocusDial
              size={air ? 254 : 216}
              fills
              live={displayActive}
              progressRatio={sweepRatio}
              running={isRunning}
              held={held}
              activeColor={palette.brand.primary}
            />
            <View pointerEvents="none" style={styles.dialOverlay}>
              <HeldInk held={held}>
                {settings.crtEnabled && !air && palette.display.texture === 'ghost' ? (
                  <Text maxFontSizeMultiplier={DIAL_TEXT_MAX_SCALE} aria-hidden accessibilityElementsHidden importantForAccessibility="no" style={[
                    styles.clockText, isLongFormat && styles.clockTextLong, NUMERIC_TEXT_STYLE, styles.ghostClock,
                    { color: palette.display.ink, fontFamily: FONTS.numericBold },
                  ]}>
                    {formattedClock.replace(/\d/g, '8')}
                  </Text>
                ) : null}
                <Text
                  accessibilityLiveRegion="none"
                  maxFontSizeMultiplier={DIAL_TEXT_MAX_SCALE}
                  style={[
                    styles.clockText,
                    isLongFormat && styles.clockTextLong,
                    NUMERIC_TEXT_STYLE,
                    material.digits,
                    {
                      color: air ? GLOBE_INK : palette.display.ink,
                      fontFamily: FONTS.numericBold,
                    },
                    air && (isLongFormat ? styles.airClockLong : styles.airClock),
                  ]}
                >
                  {formattedClock}
                </Text>
              </HeldInk>
              <RollLabel height={air ? 19 : 15} maxScale={DIAL_TEXT_MAX_SCALE} style={{ minWidth: 134 }} text={statusText}
                textStyle={[air ? styles.airStatus : styles.dialStatus, { color: statusColor, fontFamily: FONTS.monoSemiBold }]} />
            </View>
          </View>
        </DialCase>

        {/* Kontroller: Tur/Sıfırla + Başlat/Duraklat */}
        <Animated.View style={[styles.controlsRow, aroundStyle]}>
          <BevelButton
            accessibilityRole="button"
            accessibilityLabel={
              isRunning ? t('Tur kaydet', 'Record lap') : resetConfirming ? t('Sıfırlamayı onayla', 'Confirm reset') : t('Kronometreyi sıfırla', 'Reset stopwatch')
            }
            disabled={!isRunning && elapsedMs === 0 && laps.length === 0}
            onPress={isRunning ? handleRecordLap : handleReset}
            ownSound={isRunning || resetConfirming || elapsedMs < RESET_ASKS_FROM_MS}
            backgroundColor={resetConfirming ? palette.dangerSoft : palette.surfaceSecondary}
            pressedBackgroundColor={palette.surfaceInteractive}
            style={styles.secondaryControl}
            contentStyle={[
              styles.controlContent,
              !isRunning && elapsedMs === 0 && laps.length === 0
                ? styles.disabledControl
                : undefined,
            ]}
          >
            {isRunning ? <TimerPixelIcon size={15} color={palette.ink} /> : <ResetPixelIcon size={15} color={resetConfirming ? palette.danger : palette.inkMuted} />}
            <RollLabel fit height={19} text={isRunning ? t('Tur', 'Lap') : t('Sıfırla', 'Reset')}
              textStyle={[styles.secondaryBtnText, { color: palette.ink, fontFamily: FONTS.uiBold }]} />
          </BevelButton>

          <BevelButton
            accessibilityRole="button"
            accessibilityLabel={isRunning ? t('Duraklat', 'Pause') : t('Başlat', 'Start')}
            onPress={handleToggleRun}
            ownSound
            backgroundColor={palette.brand.primary}
            pressedBackgroundColor={palette.brand.primaryPressed}
            style={styles.primaryControl}
            contentStyle={styles.controlContent}
          >
            <PlayPauseIcon playing={isRunning} size={15} color={palette.brand.onPrimary} />
            <RollLabel fit height={20} text={isRunning ? t('Duraklat', 'Pause') : held ? t('Devam et', 'Resume') : t('Başlat', 'Start')}
              textStyle={[styles.primaryBtnText, { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold }]} />
          </BevelButton>
        </Animated.View>
        {resetConfirming ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.spoken}>{resetQuestion}</Text> : null}

        {/* Odak Süresine Kaydet */}
        <Collapsible open={saveableMinutes > 0}>
          <BevelButton
            accessibilityRole="button"
            accessibilityLabel={t(
              `Odak süresine ${saveableMinutes} dakika ekle`,
              `Add ${saveableMinutes} minutes to focus time`
            )}
            ownSound onPress={handleSaveSession}
            backgroundColor={palette.successSoft}
            pressedBackgroundColor={palette.surfaceInteractive}
            style={{ borderColor: palette.success }}
            contentStyle={styles.saveSessionContent}
          >
            <CheckPixelIcon size={14} color={palette.success} />
            <Text
              style={[
                styles.saveSessionText,
                NUMERIC_TEXT_STYLE,
                { color: palette.text.success, fontFamily: FONTS.numericBold },
              ]}
            >
              {t(
                `Odak süresine ekle · +${saveableMinutes} dk`,
                `Add to focus time · +${saveableMinutes} min`
              )}
            </Text>
          </BevelButton>
        </Collapsible>
      </DialCase>
      </Animated.View>

      {/* Görev Bağlantı Kartı */}
      <Animated.View style={aroundStyle}>
      <BevelBox
        variant="raised"
        backgroundColor={palette.surface}
        innerStyle={styles.taskBindInner}
      >
        <TactilePressable
          accessibilityRole="button"
          accessibilityLabel={t('Kronometre için odak görevi seç', 'Select focus task for stopwatch')}
          onPress={onOpenTaskPicker}
          sink={0.015}
          backgroundColor={palette.surface}
          pressedBackgroundColor={palette.surfaceInteractive}
          style={styles.taskBindHit}
        >
          <View style={styles.taskBindLeft}>
            <Text
              style={[
                styles.taskBindLabel,
                { color: palette.inkSubtle, fontFamily: FONTS.uiSemiBold },
              ]}
            >
              {t('BAĞLI GÖREV', 'LINKED TASK')}
            </Text>
            <Text
              numberOfLines={1}
              style={[
                styles.taskBindTitle,
                {
                  color: focusedTodoTitle ? palette.ink : palette.inkMuted,
                  fontFamily: FONTS.uiMedium,
                },
              ]}
            >
              {focusedTodoTitle ?? t('Görev seç (isteğe bağlı)', 'Select a task (optional)')}
            </Text>
          </View>
          <Text
            style={[
              styles.taskBindAction,
              { color: palette.text.primary, fontFamily: FONTS.uiBold },
            ]}
          >
            {focusedTodoTitle ? t('Değiştir', 'Change') : t('Seç', 'Select')}
          </Text>
        </TactilePressable>
      </BevelBox>

      {/* Tur Kaydı Listesi */}
      <Collapsible open={laps.length > 0} style={styles.lapsReveal}>
        <BevelBox
          variant="raised"
          backgroundColor={palette.surface}
          innerStyle={styles.lapsCardInner}
        >
          <View style={[styles.lapsHeader, { borderBottomColor: palette.divider }]}>
            <Text
              style={[
                styles.lapsColHead,
                styles.lapColLeft,
                { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
              ]}
            >
              {t('TUR', 'LAP')}
            </Text>
            <Text
              style={[
                styles.lapsColHead,
                styles.lapColMid,
                { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
              ]}
            >
              {t('ARALIK', 'SPLIT')}
            </Text>
            <Text
              style={[
                styles.lapsColHead,
                styles.lapColRight,
                { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
              ]}
            >
              {t('TOPLAM', 'TOTAL')}
            </Text>
          </View>

          {shownLaps.map((lap, idx) => (
            <LapRow key={lap.id} id={lap.id} splitMs={lap.splitMs} totalMs={lap.totalMs} divided={idx > 0}
              mark={lap.id === extremeLaps.fastestId ? 'fastest' : lap.id === extremeLaps.slowestId ? 'slowest' : null} />
          ))}
        </BevelBox>
      </Collapsible>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
    gap: 12,
  },
  lapsReveal: { paddingTop: 12 },
  lockedHousing: {
    padding: 16,
    gap: 14,
  },
  lockedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lockedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  lockedEyebrow: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: tracking(0.4),
  },
  lockedDialWell: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  lockedCopy: {
    alignItems: 'center',
    gap: 6,
  },
  lockedTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  lockedDesc: {
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 19,
    textAlign: 'center',
  },
  fullWidthBtn: {
    width: '100%',
  },
  primaryBtnContent: {
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  instrumentInner: {
    padding: 14,
    gap: 12,
  },
  dialWell: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  airInstrument: { gap: 14 },
  airWell: { alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
  airClock: { fontSize: 35, letterSpacing: -0.4 },
  airClockLong: { fontSize: 30, letterSpacing: -0.4 },
  airStatus: { fontSize: 13.5, letterSpacing: 0 },
  dialContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dialOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  previewClock: {
    fontSize: 28,
    letterSpacing: tracking(0.4),
  },
  clockText: {
    fontSize: 30,
    letterSpacing: tracking(0.4),
  },
  clockTextLong: {
    fontSize: 24,
  },
  ghostClock: { position: 'absolute', left: 0, top: 0, opacity: 0.1 },
  dialStatus: {
    fontSize: 12,
    letterSpacing: tracking(0.8),
  },
  spoken: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.01 },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  secondaryControl: {
    flex: 0.42,
  },
  primaryControl: {
    flex: 0.58,
  },
  controlContent: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
  },
  disabledControl: {
    opacity: 0.45,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  saveSessionContent: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
  },
  saveSessionText: {
    fontSize: 12,
    letterSpacing: 0.2,
  },
  taskBindInner: {},
  taskBindHit: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  taskBindLeft: {
    flex: 1,
    gap: 2,
  },
  taskBindLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: tracking(0.4),
  },
  taskBindTitle: {
    fontSize: 13,
    fontWeight: '500',
  },
  taskBindAction: {
    fontSize: 13,
    fontWeight: '700',
  },
  lapsCardInner: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  lapsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 7,
    borderBottomWidth: 1,
  },
  lapsColHead: {
    fontSize: 12,
    letterSpacing: tracking(0.4),
  },
  lapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  lapColLeft: {
    flex: 1.15,
  },
  lapColMid: {
    flex: 1,
    textAlign: 'right',
  },
  lapColRight: {
    flex: 1,
    textAlign: 'right',
  },
  lapIdWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lapIndexText: {
    fontSize: 12,
  },
  lapExtremeTag: {
    fontSize: 12,
    letterSpacing: 0,
  },
  lapSplitText: {
    fontSize: 12.5,
  },
  lapTotalText: {
    fontSize: 12,
  },
});
