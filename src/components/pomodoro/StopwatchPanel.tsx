import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import {
  CheckPixelIcon,
  PausePixelIcon,
  PlayPixelIcon,
  Ps2SegmentDial,
  ResetPixelIcon,
  TimerPixelIcon,
} from '@/components/icons/RetroIcons';
import { ProBadge } from '@/components/pro/ProBadge';
import { BevelBox, BevelButton } from '@/components/ui/BevelBox';
import { FocusDial } from '@/components/pomodoro/FocusDial';
import { Collapsible } from '@/components/ui/Collapsible';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { playSoundEffect } from '@/utils/soundEffects';
import { useSubscription } from '@/context/SubscriptionContext';
import { useI18n } from '@/i18n/useI18n';
import { useAppTheme } from '@/theme/ThemeContext';
import {
  FONTS,
  NUMERIC_TEXT_STYLE,
  RADIUS,
  THEME_SHADOWS,
} from '@/theme/tokens';
import {
  triggerImpactHaptic,
  triggerSelectHaptic,
} from '@/utils/haptics';
import {
  elapsedMsToFocusMinutes,
  findExtremeLapIds,
  formatStopwatchMs,
  type StopwatchLap,
} from '@/utils/stopwatchHelpers';

export interface StopwatchPanelProps {
  displayActive: boolean;
  focusedTodoTitle?: string | null;
  onOpenTaskPicker: () => void;
  onSaveFocusMinutes: (minutes: number) => boolean;
}

const STOPWATCH_TICK_MS = 50;
const DIAL_SWEEP_MS = 60_000;

/**
 * Butino Pro için Apple Watch Ultra hassasiyetinde mat kronometre ve tur kaydı enstrümanı.
 */
export function StopwatchPanel({
  displayActive,
  focusedTodoTitle,
  onOpenTaskPicker,
  onSaveFocusMinutes,
}: StopwatchPanelProps) {
  const { palette, settings } = useAppTheme();
  const { t } = useI18n();
  const { isPro, openPaywall } = useSubscription();

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [laps, setLaps] = useState<StopwatchLap[]>([]);

  const startedAtRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef(0);
  const lastLapTotalMsRef = useRef(0);

  useEffect(() => {
    if (!isRunning || !displayActive) return;

    const isWeb = Platform.OS === 'web' && typeof document !== 'undefined';
    let appState = AppState.currentState;
    let timer: ReturnType<typeof setInterval> | undefined;
    function stopDisplay() {
      if (timer === undefined) return;
      clearInterval(timer);
      timer = undefined;
    }

    function tick() {
      const startedAt = startedAtRef.current;
      if (startedAt === null) return;
      const nowTotal = accumulatedMsRef.current + (Date.now() - startedAt);
      setElapsedMs(nowTotal);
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
      timer ??= setInterval(tick, STOPWATCH_TICK_MS);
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
  }, [displayActive, isRunning]);

  const getCurrentElapsedMs = useCallback(() => {
    if (isRunning && startedAtRef.current !== null) {
      return accumulatedMsRef.current + (Date.now() - startedAtRef.current);
    }
    return accumulatedMsRef.current;
  }, [isRunning]);

  const handleToggleRun = useCallback(() => {
    void triggerSelectHaptic(settings.hapticsEnabled);

    if (isRunning) {
      const currentTotal = getCurrentElapsedMs();
      accumulatedMsRef.current = currentTotal;
      startedAtRef.current = null;
      setElapsedMs(currentTotal);
      setIsRunning(false);
    } else {
      startedAtRef.current = Date.now();
      setIsRunning(true);
    }
  }, [getCurrentElapsedMs, isRunning, settings.hapticsEnabled]);

  const handleRecordLap = useCallback(() => {
    if (!isRunning) return;
    void triggerSelectHaptic(settings.hapticsEnabled);
    if (displayActive) void playSoundEffect('lapMarked', settings.soundEnabled);

    const currentTotal = getCurrentElapsedMs();
    const splitMs = Math.max(0, currentTotal - lastLapTotalMsRef.current);
    lastLapTotalMsRef.current = currentTotal;

    setElapsedMs(currentTotal);
    setLaps((prev) => [
      {
        id: prev.length + 1,
        totalMs: currentTotal,
        splitMs,
      },
      ...prev,
    ]);
  }, [displayActive, getCurrentElapsedMs, isRunning, settings.hapticsEnabled, settings.soundEnabled]);

  const handleReset = useCallback(() => {
    void triggerImpactHaptic(settings.hapticsEnabled);
    startedAtRef.current = null;
    accumulatedMsRef.current = 0;
    lastLapTotalMsRef.current = 0;
    setIsRunning(false);
    setElapsedMs(0);
    setLaps([]);
  }, [settings.hapticsEnabled]);

  const saveableMinutes = elapsedMsToFocusMinutes(elapsedMs);

  const handleSaveSession = useCallback(() => {
    const currentTotal = getCurrentElapsedMs();
    const minutes = elapsedMsToFocusMinutes(currentTotal);
    if (minutes <= 0) return;

    if (!onSaveFocusMinutes(minutes)) return;

    startedAtRef.current = null;
    accumulatedMsRef.current = 0;
    lastLapTotalMsRef.current = 0;
    setIsRunning(false);
    setElapsedMs(0);
    setLaps([]);
  }, [
    getCurrentElapsedMs,
    onSaveFocusMinutes,
  ]);

  const extremeLaps = useMemo(() => findExtremeLapIds(laps), [laps]);

  if (!isPro) {
    return (
      <View style={styles.root}>
        <BevelBox
          variant="raised"
          backgroundColor={palette.surface}
          style={THEME_SHADOWS[palette.mode].card}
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
                SERBEST KRONOMETRE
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
                  style={[
                    styles.previewClock,
                    NUMERIC_TEXT_STYLE,
                    { color: palette.ink, fontFamily: FONTS.numericBold },
                  ]}
                >
                  00:00.00
                </Text>
                <Text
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
  const dialProgress = isRunning
    ? Math.max(sweepRatio, 1 / 24)
    : elapsedMs > 0
    ? Math.max(sweepRatio, 1 / 24)
    : 0;

  const statusText = isRunning
    ? t('ÖLÇÜLÜYOR', 'RUNNING')
    : elapsedMs > 0
    ? t('DURAKLATILDI', 'PAUSED')
    : t('HAZIR', 'READY');
  const statusColor = isRunning
    ? palette.brand.primary
    : elapsedMs > 0
    ? palette.warning
    : palette.inkSubtle;

  return (
    <View style={styles.root}>
      {/* Ana Kronometre Kasası */}
      <BevelBox
        variant="raised"
        backgroundColor={palette.surface}
        style={THEME_SHADOWS[palette.mode].card}
        innerStyle={styles.instrumentInner}
      >
        <BevelBox
          variant="inset"
          backgroundColor={palette.bgSecondary}
          innerStyle={styles.dialWell}
        >
          <View style={styles.dialContainer}>
            <FocusDial
              size={216}
              progressRatio={dialProgress}
              running={isRunning}
              activeColor={isRunning ? palette.brand.primary : palette.inkMuted}
              idleColor={palette.inkSubtle}
              highlightColor={palette.surfaceElevated}
              precisionFinish={{ rim: palette.bevelOutline, tickEdge: palette.bevelLight, dark: palette.isDark }}
            />
            <View pointerEvents="none" style={styles.dialOverlay}>
              <Text
                accessibilityLiveRegion="none"
                style={[
                  styles.clockText,
                  isLongFormat && styles.clockTextLong,
                  NUMERIC_TEXT_STYLE,
                  {
                    color: isRunning ? palette.brand.primary : palette.ink,
                    fontFamily: FONTS.numericBold,
                  },
                ]}
              >
                {formattedClock}
              </Text>
              <Text
                style={[
                  styles.dialStatus,
                  { color: statusColor, fontFamily: FONTS.monoSemiBold },
                ]}
              >
                {statusText}
              </Text>
            </View>
          </View>
        </BevelBox>

        {/* Kontroller: Tur/Sıfırla + Başlat/Duraklat */}
        <View style={styles.controlsRow}>
          <BevelButton
            accessibilityRole="button"
            accessibilityLabel={
              isRunning ? t('Tur kaydet', 'Record lap') : t('Kronometreyi sıfırla', 'Reset stopwatch')
            }
            disabled={!isRunning && elapsedMs === 0 && laps.length === 0}
            onPress={isRunning ? handleRecordLap : handleReset}
            backgroundColor={palette.surfaceSecondary}
            pressedBackgroundColor={palette.surfaceInteractive}
            style={styles.secondaryControl}
            contentStyle={[
              styles.controlContent,
              !isRunning && elapsedMs === 0 && laps.length === 0
                ? styles.disabledControl
                : undefined,
            ]}
          >
            {isRunning ? (
              <TimerPixelIcon size={15} color={palette.ink} />
            ) : (
              <ResetPixelIcon size={15} color={palette.inkMuted} />
            )}
            <Text
              style={[
                styles.secondaryBtnText,
                { color: palette.ink, fontFamily: FONTS.uiBold },
              ]}
            >
              {isRunning ? t('Tur', 'Lap') : t('Sıfırla', 'Reset')}
            </Text>
          </BevelButton>

          <BevelButton
            accessibilityRole="button"
            accessibilityLabel={isRunning ? t('Duraklat', 'Pause') : t('Başlat', 'Start')}
            onPress={handleToggleRun}
            backgroundColor={isRunning ? palette.warning : palette.brand.primary}
            pressedBackgroundColor={
              isRunning ? palette.warning : palette.brand.primaryPressed
            }
            style={styles.primaryControl}
            contentStyle={styles.controlContent}
          >
            {isRunning ? (
              <PausePixelIcon size={15} color={palette.brand.onPrimary} />
            ) : (
              <PlayPixelIcon size={15} color={palette.brand.onPrimary} />
            )}
            <Text
              style={[
                styles.primaryBtnText,
                { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold },
              ]}
            >
              {isRunning
                ? t('Duraklat', 'Pause')
                : elapsedMs > 0
                ? t('Devam Et', 'Resume')
                : t('Başlat', 'Start')}
            </Text>
          </BevelButton>
        </View>

        {/* Odak Süresine Kaydet */}
        <Collapsible open={saveableMinutes > 0}>
          <BevelButton
            accessibilityRole="button"
            accessibilityLabel={t(
              `Odak süresine ${saveableMinutes} dakika kaydet`,
              `Log ${saveableMinutes} minutes to focus time`
            )}
            onPress={handleSaveSession}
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
                { color: palette.success, fontFamily: FONTS.numericBold },
              ]}
            >
              {t(
                `Odak Süresine Kaydet · +${saveableMinutes} dk`,
                `Log Focus Time · +${saveableMinutes} min`
              )}
            </Text>
          </BevelButton>
        </Collapsible>
      </BevelBox>

      {/* Görev Bağlantı Kartı */}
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
              { color: palette.brand.primary, fontFamily: FONTS.uiBold },
            ]}
          >
            {focusedTodoTitle ? t('Değiştir', 'Change') : t('Seç', 'Select')}
          </Text>
        </TactilePressable>
      </BevelBox>

      {/* Tur Kaydı Listesi */}
      {laps.length > 0 ? (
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

          {laps.map((lap, idx) => {
            const isFastest = lap.id === extremeLaps.fastestId;
            const isSlowest = lap.id === extremeLaps.slowestId;
            const splitColor = isFastest
              ? palette.success
              : isSlowest
              ? palette.danger
              : palette.ink;

            return (
              <Collapsible key={lap.id} open appear>
              <View
                style={[
                  styles.lapRow,
                  idx > 0
                    ? { borderTopWidth: 1, borderTopColor: palette.divider }
                    : undefined,
                ]}
              >
                <View style={styles.lapColLeft}>
                  <View style={styles.lapIdWrap}>
                    <Text
                      style={[
                        styles.lapIndexText,
                        NUMERIC_TEXT_STYLE,
                        { color: palette.inkMuted, fontFamily: FONTS.numeric },
                      ]}
                    >
                      {t(`Tur ${lap.id}`, `Lap ${lap.id}`)}
                    </Text>
                    {isFastest ? (
                      <Text
                        style={[
                          styles.lapExtremeTag,
                          { color: palette.success, fontFamily: FONTS.monoSemiBold },
                        ]}
                      >
                        {t('EN HIZLI', 'FASTEST')}
                      </Text>
                    ) : isSlowest ? (
                      <Text
                        style={[
                          styles.lapExtremeTag,
                          { color: palette.danger, fontFamily: FONTS.monoSemiBold },
                        ]}
                      >
                        {t('EN YAVAŞ', 'SLOWEST')}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <Text
                  style={[
                    styles.lapSplitText,
                    styles.lapColMid,
                    NUMERIC_TEXT_STYLE,
                    { color: splitColor, fontFamily: FONTS.numericBold },
                  ]}
                >
                  {formatStopwatchMs(lap.splitMs)}
                </Text>

                <Text
                  style={[
                    styles.lapTotalText,
                    styles.lapColRight,
                    NUMERIC_TEXT_STYLE,
                    { color: palette.inkMuted, fontFamily: FONTS.numeric },
                  ]}
                >
                  {formatStopwatchMs(lap.totalMs)}
                </Text>
              </View>
              </Collapsible>
            );
          })}
        </BevelBox>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
    gap: 12,
  },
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
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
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
    letterSpacing: 0.4,
  },
  clockText: {
    fontSize: 30,
    letterSpacing: 0.4,
  },
  clockTextLong: {
    fontSize: 24,
  },
  dialStatus: {
    fontSize: 11,
    letterSpacing: 1,
  },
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
    height: 40,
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
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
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
    fontSize: 11,
    letterSpacing: 0.7,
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
    fontSize: 11,
    letterSpacing: 0.4,
  },
  lapSplitText: {
    fontSize: 12.5,
  },
  lapTotalText: {
    fontSize: 12,
  },
});
