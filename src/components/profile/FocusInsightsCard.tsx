import { ultraSurface } from '@/theme/ultraMaterial';
import { useTourAnchor } from '@/components/onboarding/tourAnchor';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useWeekScrub, type WeekScrub } from '@/components/profile/useWeekScrub';
import { Collapsible } from '@/components/ui/Collapsible';
import { DisclosureGlyph } from '@/components/ui/DisclosureGlyph';
import { RollingText } from '@/components/ui/RollingText';
import { RollLabel } from '@/components/ui/RollLabel';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { ProBadge } from '@/components/pro/ProBadge';
import { useSubscription } from '@/context/SubscriptionContext';
import { useI18n } from '@/i18n/useI18n';
import {
  computeStreakDays,
  getLast7DaysSeries,
  type FocusHistoryMap,
} from '@/storage/focusHistoryStorage';
import {
  type FocusSessionLogEntry,
} from '@/storage/sessionLogStorage';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { lightLayer, useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, NUMERIC_TEXT_STYLE, RADIUS, SPACING } from '@/theme/tokens';
import { triggerSelectHaptic } from '@/utils/haptics';
import { getLocalDateKey } from '@/utils/pomodoroHelpers';

interface FocusInsightsCardProps {
  history: FocusHistoryMap;
  entries: FocusSessionLogEntry[];
  dailyGoalMinutes?: number;
  onOpenFocus?: () => void;
  isActive?: boolean;
}

/** Çubukların da ışığı yukarıdan gelir. */
const BAR_LIGHT = lightLayer('linear-gradient(180deg, rgba(255, 255, 255, 0.3) 0%, rgba(255, 255, 255, 0) 60%)');

/** Parmak gezinirken altındaki gün tam ışıkta kalır, uzaklaştıkça öbürleri geri çekilir. */
function DayColumn({ order, scrub, label, children }: { order: number; scrub: WeekScrub; label: string; children: React.ReactNode }) {
  const focus = useAnimatedStyle(() => {
    const near = Math.max(0, 1 - Math.abs(scrub.at.get() - order));
    return { opacity: 1 - 0.58 * scrub.on.get() * (1 - near), transform: [{ translateY: -3 * scrub.on.get() * near }] };
  }, [order]);
  return <Animated.View accessible accessibilityLabel={label} style={[styles.barCol, focus]}>{children}</Animated.View>;
}

function RhythmBar({ height, order, color, visible, reducedMotion }: {
  height: number;
  /** Haftanın kaçıncı günü; çubuklar soldan sağa sırayla yükselir. */
  order: number;
  color: string;
  visible: boolean;
  reducedMotion: boolean;
}) {
  const currentHeight = useSharedValue(reducedMotion ? height : 0);
  useEffect(() => {
    cancelAnimation(currentHeight);
    if (reducedMotion) {
      currentHeight.set(height);
    } else if (visible && currentHeight.get() !== height) {
      currentHeight.set(withDelay(order * 34, withTiming(height, {
        duration: MOTION_DURATIONS.reorder, easing: MOTION_CURVES.glide, reduceMotion: ReduceMotion.Never,
      })));
    }
    return () => cancelAnimation(currentHeight);
  }, [currentHeight, height, order, reducedMotion, visible]);
  const growthStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: reducedMotion ? (height > 0 ? 1 : 0) : currentHeight.get() / Math.max(1, height) }],
  }), [height, reducedMotion]);
  return (
    <Animated.View
      testID="weekly-rhythm-bar"
      style={[styles.barFill, BAR_LIGHT, { backgroundColor: color, height: Math.max(1, height) }, growthStyle]}
    />
  );
}

export function FocusInsightsCard({
  history,
  entries,
  dailyGoalMinutes = 60,
  onOpenFocus,
  isActive = true,
}: FocusInsightsCardProps) {
  const { palette, settings } = useAppTheme();
  const material = useMaterial();
  const weeklyAnchor = useTourAnchor('weekly');
  const { lang, t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const { isPro, openPaywall } = useSubscription();

  const [showSessions, setShowSessions] = useState(false);

  const todayKey = getLocalDateKey();
  const series = useMemo(
    () => getLast7DaysSeries(history, todayKey, lang),
    [history, todayKey, lang]
  );
  const streakDays = useMemo(() => computeStreakDays(history, todayKey), [history, todayKey]);

  const weeklyMinutes = useMemo(
    () => series.reduce((sum, item) => sum + item.minutes, 0),
    [series]
  );
  const locale = lang === 'tr' ? 'tr-TR' : 'en-US';
  const durationOf = (total: number) => {
    const hours = Math.floor(total / 60);
    const minutes = total % 60;
    return hours > 0
      ? `${hours} ${t('sa', 'h')}${minutes ? ` ${minutes} ${t('dk', 'min')}` : ''}`
      : `${minutes} ${t('dk', 'min')}`;
  };
  const { day: pickedDay, gesture, scrub, measure } = useWeekScrub(series.length, reducedMotion,
    () => { void triggerSelectHaptic(settings.hapticsEnabled); });
  const picked = pickedDay === null ? null : series[pickedDay] ?? null;
  const dayName = ({ dateKey, isToday }: { dateKey: string; isToday: boolean }) => {
    if (isToday) return t('Bugün', 'Today');
    const [year, month, date] = dateKey.split('-').map(Number);
    return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(year, month - 1, date));
  };
  const dateRange = useMemo(() => {
    const format = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
    const day = (key: string) => {
      const [year, month, date] = key.split('-').map(Number);
      return format.format(new Date(year, month - 1, date));
    };
    return `${day(series[0]?.dateKey ?? todayKey)} – ${day(todayKey)}`;
  }, [locale, series, todayKey]);
  const maxMinutes = useMemo(() => {
    const peak = series.reduce((max, item) => Math.max(max, item.minutes), 0);
    return Math.max(dailyGoalMinutes, peak, 25);
  }, [series, dailyGoalMinutes]);

  const visibleEntries = entries.slice(0, 8);

  const handleUnlockPress = () => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    openPaywall('analytics');
  };

  return (
    <View>
      <View {...ultraSurface(palette.mode, 'hero')}
        style={[
          styles.card,
          material.card,
          {
            backgroundColor: palette.surface,
            borderColor: palette.borderSubtle,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text
              style={[
                styles.eyebrow,
                { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
              ]}
            >
              {t('ODAK ANALİZİ', 'FOCUS INSIGHTS')}
            </Text>
            {!isPro ? <ProBadge size="xs" /> : null}
          </View>

          {isPro ? (
            <View
              accessible
              accessibilityLabel={t(`${streakDays} gün odak serisi`, `${streakDays}-day focus streak`)}
              style={[
                styles.streakPill,
                {
                  backgroundColor:
                    streakDays > 0 ? palette.successSoft : palette.bgSecondary,
                  borderColor:
                    streakDays > 0 ? palette.success : palette.borderSubtle,
                },
              ]}
            >
              <Text
                style={[
                  styles.streakText,
                  NUMERIC_TEXT_STYLE,
                  {
                    color: streakDays > 0 ? palette.success : palette.inkMuted,
                    fontFamily: FONTS.numeric,
                  },
                ]}
              >
                {t(`${streakDays} gün seri`, `${streakDays}d streak`)}
              </Text>
            </View>
          ) : (
            <Text
              style={[
                styles.metaHint,
                NUMERIC_TEXT_STYLE,
                { color: palette.inkSubtle, fontFamily: FONTS.mono },
              ]}
            >
              {t('7 gün & günlük', '7-day & log')}
            </Text>
          )}
        </View>

            <View style={[styles.summaryRow, { borderBottomColor: palette.divider }]}>
              <View style={styles.summaryCopy}>
                <View accessibilityRole="header">
                <RollLabel quick={picked !== null} height={16} align="flex-start" style={styles.weeklyLabel} text={picked ? dayName(picked) : t('7 günlük odak', '7-day focus')}
                  textStyle={[styles.weeklyUnit, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]} />
                </View>
                {/* Gün seçiliyken çubuğun üstündeki dakika okunur; saat hanesi açılıp kapanmaz. */}
                <RollingText testID="weekly-focus-duration" height={28} still={!isActive} quick={picked !== null} cells={12}
                  value={picked ? `${picked.minutes} ${t('dk', 'min')}` : durationOf(weeklyMinutes)}
                  textStyle={[styles.weeklyValue, NUMERIC_TEXT_STYLE, { color: palette.ink, fontFamily: FONTS.numericBold }]} />
              </View>
              <Text style={[styles.goalHint, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>{dateRange}</Text>
            </View>
                <View ref={weeklyAnchor} collapsable={false} testID="weekly-focus-chart"
                  style={[
                    styles.chartWell,
                    material.well,
                    {
                      backgroundColor: palette.bgSecondary,
                      borderColor: palette.borderSubtle,
                    },
                  ]}
                >
                  <Text style={[styles.goalHint, { color: palette.inkMuted, marginBottom: 10, fontFamily: FONTS.ui }]}>
                    {t(`Günlük odak (dk) · Hedef ${dailyGoalMinutes} dk`, `Focus per day (min) · Goal ${dailyGoalMinutes} min`)}
                  </Text>
                  <GestureDetector gesture={gesture} touchAction="pan-y">
                  <View testID="weekly-bars" collapsable={false} style={styles.barsRow} onLayout={(event) => measure(event.nativeEvent.layout.width)}>
                    {series.map((day, order) => {
                      const ratio =
                        day.minutes > 0 ? Math.max(0.1, day.minutes / maxMinutes) : 0;
                      const barHeight = Math.round(ratio * 76);
                      const reachedGoal = day.minutes >= dailyGoalMinutes;
                      const fillColor = reachedGoal
                        ? palette.success
                        : day.isToday
                        ? palette.brand.primary
                        : palette.brand.primaryMuted;

                      return (
                        <DayColumn
                          key={day.dateKey}
                          order={order}
                          scrub={scrub}
                          label={t(
                            `${day.isToday ? 'Bugün' : day.shortLabel}: ${day.minutes} dakika`,
                            `${day.isToday ? 'Today' : day.shortLabel}: ${day.minutes} minutes`
                          )}
                        >
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.barTopLabel,
                              NUMERIC_TEXT_STYLE,
                              {
                                color: day.minutes > 0 ? palette.inkMuted : palette.inkSubtle,
                                fontFamily: FONTS.numeric,
                              },
                            ]}
                          >
                            {day.minutes}
                          </Text>

                          <View
                            style={[
                              styles.barTrack,
                              {
                                backgroundColor: palette.surfaceSecondary,
                                borderColor: day.isToday
                                  ? palette.brand.primaryBorder
                                  : palette.divider,
                              },
                            ]}
                          >
                            <RhythmBar height={barHeight} order={order} color={fillColor}
                              visible={isActive}
                              reducedMotion={reducedMotion} />
                          </View>

                          <Text
                            style={[
                              styles.dayLabel,
                              {
                                color: day.isToday ? palette.ink : palette.inkMuted,
                                fontFamily: day.isToday ? FONTS.uiSemiBold : FONTS.ui,
                                fontWeight: day.isToday ? '600' : '400',
                              },
                            ]}
                          >
                            {day.shortLabel}
                          </Text>
                        </DayColumn>
                      );
                    })}
                  </View>
                  </GestureDetector>
                </View>
            {weeklyMinutes === 0 ? (
              <View style={[styles.emptyWell, { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle }]}>
                <Text style={[styles.emptyTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>
                  {t('Son 7 günde odak kaydı yok', 'No focus recorded in the last 7 days')}
                </Text>
                <Text style={[styles.emptySub, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
                  {t('Bir seans tamamladığında ilerlemen burada görünecek.', 'Your progress appears here after you complete a session.')}
                </Text>
                {onOpenFocus ? (
                  <TactilePressable accessibilityRole="button" onPress={onOpenFocus}
                    backgroundColor={palette.surface} pressedBackgroundColor={palette.surfaceInteractive}
                    style={[styles.emptyAction, { borderColor: palette.brand.primaryBorder }]}>
                    <Text style={{ color: palette.brand.primary, fontFamily: FONTS.uiBold, fontWeight: '700' }}>{t('Odak ekranını aç', 'Open Focus')}</Text>
                  </TactilePressable>
                ) : null}
              </View>
            ) : null}
            {isPro ? (
              <View>
              <TactilePressable accessibilityRole="button" accessibilityState={{ expanded: showSessions }} aria-expanded={showSessions}
                onPress={() => { void triggerSelectHaptic(settings.hapticsEnabled); setShowSessions((value) => !value); }}
                sink={0.012} backgroundColor={palette.bgSecondary} pressedBackgroundColor={palette.surfaceInteractive}
                style={[styles.sessionsToggle, { borderColor: palette.borderSubtle }]}>
                <Text style={{ color: palette.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }}>
                  {t('Son oturumlar', 'Recent Sessions')}{entries.length ? ` · ${entries.length}` : ''}
                </Text>
                <DisclosureGlyph open={showSessions} color={palette.inkMuted} />
              </TactilePressable>
              <Collapsible open={showSessions} style={styles.sessionsBody}>
            {visibleEntries.length === 0 ? (
              <View
                style={[
                  styles.emptyWell,
                  {
                    backgroundColor: palette.bgSecondary,
                    borderColor: palette.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.emptyTitle,
                    { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold },
                  ]}
                >
                  {t('Henüz kayıtlı odak oturumu yok.', 'No focus sessions logged yet.')}
                </Text>
                <Text
                  style={[
                    styles.emptySub,
                    { color: palette.inkSubtle, fontFamily: FONTS.ui },
                  ]}
                >
                  {t(
                    'Bir Pomodoro veya Kronometre oturumu tamamladığında burada listelenir.',
                    'Completed Pomodoro or Stopwatch sessions will appear here.'
                  )}
                </Text>
              </View>
            ) : (
              <View
                style={[
                  styles.listWell,
                  {
                    backgroundColor: palette.bgSecondary,
                    borderColor: palette.borderSubtle,
                  },
                ]}
              >
                {visibleEntries.map((entry, idx) => {
                  const isStopwatch = entry.mode === 'stopwatch';
                  const modeLabel = isStopwatch
                    ? t('Kronometre', 'Stopwatch')
                    : t('Odak', 'Focus');
                  const titleText = entry.todoTitle?.trim() || modeLabel;
                  const timeText = new Date(entry.completedAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });

                  return (
                    <React.Fragment key={entry.id}>
                      {idx > 0 ? (
                        <View style={[styles.divider, { backgroundColor: palette.divider }]} />
                      ) : null}
                      <View
                        accessible
                        accessibilityLabel={t(
                          `${entry.minutes} dakika, ${titleText}, saat ${timeText}`,
                          `${entry.minutes} minutes, ${titleText}, at ${timeText}`
                        )}
                        style={styles.logRow}
                      >
                        <View
                          style={[
                            styles.modeDot,
                            {
                              backgroundColor: isStopwatch
                                ? palette.success
                                : palette.brand.primary,
                            },
                          ]}
                        />

                        <Text
                          style={[
                            styles.durationText,
                            NUMERIC_TEXT_STYLE,
                            { color: palette.ink, fontFamily: FONTS.numericBold },
                          ]}
                        >
                          {entry.minutes} {t('dk', 'min')}
                        </Text>

                        <Text
                          style={[
                            styles.sepDot,
                            { color: palette.inkSubtle, fontFamily: FONTS.ui },
                          ]}
                        >
                          ·
                        </Text>

                        <Text
                          numberOfLines={1}
                          style={[
                            styles.titleText,
                            { color: palette.inkMuted, fontFamily: FONTS.uiMedium },
                          ]}
                        >
                          {titleText}
                        </Text>

                        <Text
                          style={[
                            styles.timeText,
                            NUMERIC_TEXT_STYLE,
                            { color: palette.inkSubtle, fontFamily: FONTS.numeric },
                          ]}
                        >
                          {timeText}
                        </Text>
                      </View>
                    </React.Fragment>
                  );
                })}
              </View>
            )}
              </Collapsible>
              </View>
            ) : null}
        {!isPro ? (
          <View
            style={[
              styles.lockedWell,
              {
                backgroundColor: palette.bgSecondary,
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            <View style={styles.lockedContent}>
              <Text
                style={[
                  styles.lockedTitle,
                  { color: palette.ink, fontFamily: FONTS.uiBold },
                ]}
              >
                {t('Geçmiş oturumları gör', 'See past focus sessions')}
              </Text>
              <Text
                style={[
                  styles.lockedDesc,
                  { color: palette.inkMuted, fontFamily: FONTS.ui },
                ]}
              >
                {t('Son odak oturumlarını ayrıntılı incele.', 'Review your recent focus sessions in detail.')}
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Odak Analizini Aç', 'Unlock Focus Insights')}
                onPress={handleUnlockPress}
                style={({ pressed }) => [
                  styles.unlockBtn,
                  {
                    backgroundColor: pressed
                      ? palette.brand.primaryPressed
                      : palette.brand.primary,
                    borderColor: palette.brand.primaryBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.unlockBtnText,
                    { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold },
                  ]}
                >
                  {t('Odak Analizini Aç', 'Unlock Focus Insights')}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    gap: 12,
  },
  sessionsToggle: {
    minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderRadius: RADIUS.md,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
  },
  sessionsBody: { paddingTop: 8 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 1.1,
  },
  metaHint: {
    fontSize: 11,
  },
  streakPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
  },
  streakText: {
    fontSize: 12,
    letterSpacing: 0.2,
  },
  segmentOuter: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 3,
  },
  segmentTrack: {
    flexDirection: 'row',
    position: 'relative',
    minHeight: 44,
    overflow: 'hidden',
  },
  segmentIndicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '50%',
    borderWidth: 1,
    borderRadius: RADIUS.sm,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  segmentLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  segmentLabel: {
    fontSize: 12,
    letterSpacing: 0.1,
  },
  segmentCount: {
    fontSize: 10.5,
  },
  summaryRow: {
    borderBottomWidth: 1,
    paddingBottom: 12,
    flexWrap: 'wrap',
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryCopy: { flexShrink: 1, minWidth: 0, gap: 3 },
  emptyAction: { minHeight: 44, alignSelf: 'center', marginTop: 8, paddingHorizontal: 12,
    paddingVertical: 9, justifyContent: 'center', borderWidth: 1, borderRadius: RADIUS.md },
  weeklyValue: {
    fontSize: 24,
    lineHeight: 28,
  },
  weeklyLabel: { minWidth: 172 },
  weeklyUnit: {
    fontSize: 12,
    fontWeight: '500',
  },
  goalHint: {
    fontSize: 12,
  },
  hiddenChart: { display: 'none' },
  chartWell: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  barTopLabel: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  barTrack: {
    width: '100%',
    maxWidth: 26,
    height: 76,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    transformOrigin: 'bottom center',
    width: '100%',
    borderRadius: 2,
  },
  dayLabel: {
    fontSize: 11,
  },
  emptyWell: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 4,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: 'center',
  },
  listWell: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 7,
  },
  modeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  durationText: {
    fontSize: 12,
    minWidth: 42,
  },
  sepDot: {
    fontSize: 12,
  },
  titleText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
  },
  timeText: {
    fontSize: 11,
  },
  divider: {
    height: 1,
    marginHorizontal: 12,
  },
  lockedWell: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 12,
  },
  previewSilhouetteRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 54,
    gap: 8,
    paddingHorizontal: 8,
    opacity: 0.55,
  },
  previewCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  previewBar: {
    width: '100%',
    maxWidth: 24,
    borderRadius: RADIUS.sm,
  },
  lockedContent: {
    alignItems: 'center',
    gap: 6,
  },
  lockedTitle: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  lockedDesc: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  unlockBtn: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderWidth: 1,
    borderRadius: RADIUS.md,
  },
  unlockBtnText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});
