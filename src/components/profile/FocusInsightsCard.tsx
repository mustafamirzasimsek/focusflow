import { ultraSurface } from '@/theme/ultraMaterial';
import { useTourAnchor } from '@/components/onboarding/tourAnchor';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
import { BAR_LIGHT, SessionLogCard } from '@/components/profile/SessionLogCard';
import { useSubscription } from '@/context/SubscriptionContext';
import { useI18n } from '@/i18n/useI18n';
import {
  computeStreak,
  getLast7DaysSeries,
  getRestDayKeys,
  type FocusHistoryMap,
} from '@/storage/focusHistoryStorage';
import {
  type FocusSessionLogEntry,
} from '@/storage/sessionLogStorage';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { useGel } from '@/theme/openAir/gel';
import { airRadius, FONTS, NUMERIC_TEXT_STYLE, RADIUS, SPACING, tracking } from '@/theme/tokens';
import { triggerSelectHaptic } from '@/utils/haptics';
import { getLocalDateKey } from '@/utils/pomodoroHelpers';
import { isOpenAir } from '@/types/todo';
import { formatFocusMinutes } from '@/utils/weeklySplit';

interface FocusInsightsCardProps {
  history: FocusHistoryMap;
  entries: FocusSessionLogEntry[];
  dailyGoalMinutes?: number;
  onOpenFocus?: () => void;
  isActive?: boolean;
}

/** Dinlenme günü: yuvası olmayan, altta yatan kısa dilim. */
const REST_SEGMENT = { width: 14, height: 4, borderRadius: 2 } as const;
/** 360 pt genişlikte ve normal yazı boyunda özetin sağına ikinci satır sığar; daha darında grafiği iterdi. */
const ACTIVE_DAYS_MIN_WIDTH = 350;

/** Parmak gezinirken altındaki gün tam ışıkta kalır, uzaklaştıkça öbürleri geri çekilir. */
function DayColumn({ order, scrub, label, children }: { order: number; scrub: WeekScrub; label: string; children: React.ReactNode }) {
  const focus = useAnimatedStyle(() => {
    const near = Math.max(0, 1 - Math.abs(scrub.at.get() - order));
    return { opacity: 1 - 0.58 * scrub.on.get() * (1 - near), transform: [{ translateY: -3 * scrub.on.get() * near }] };
  }, [order]);
  return <Animated.View accessible accessibilityLabel={label} style={[styles.barCol, focus]}>{children}</Animated.View>;
}

function RhythmBar({ height, order, color, visible, reducedMotion, rest = false }: {
  height: number;
  /** Haftanın kaçıncı günü; çubuklar soldan sağa sırayla yükselir. */
  order: number;
  color: string;
  visible: boolean;
  reducedMotion: boolean;
  rest?: boolean;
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
  const gel = useGel();
  return (
    <Animated.View
      testID={rest ? 'weekly-rest-day' : 'weekly-rhythm-bar'}
      style={[styles.barFill, rest ? REST_SEGMENT : gel.tube ?? BAR_LIGHT, { backgroundColor: rest ? color : gel.tint(color), height: Math.max(1, height) }, growthStyle]}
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
  // Boş günün izi camda kaybolmasın: Açık Hava'da soluk su rengi taşır.
  const restColor = isOpenAir(palette.mode) ? palette.brand.primaryMuted : palette.inkSubtle;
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
  const { days: streakDays, activeLast7 } = useMemo(() => computeStreak(history, todayKey), [history, todayKey]);
  const restKeys = useMemo(() => getRestDayKeys(history, series), [history, series]);
  const { width, fontScale } = useWindowDimensions();
  const onStreak = streakDays >= 2;
  const activeLabel = t(`Odaklı gün ${activeLast7}/7`, `Focus days ${activeLast7}/7`);

  const weeklyMinutes = useMemo(
    () => series.reduce((sum, item) => sum + item.minutes, 0),
    [series]
  );
  const locale = lang === 'tr' ? 'tr-TR' : 'en-US';
  const { day: pickedDay, gesture, scrub, measure } = useWeekScrub(series.length, reducedMotion,
    () => { void triggerSelectHaptic(settings.hapticsEnabled); });
  const picked = pickedDay === null ? null : series[pickedDay] ?? null;
  const fullDayName = ({ dateKey, isToday }: { dateKey: string; isToday: boolean }) => {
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
            activeLast7 > 0 ? (
              <View
                accessible
                accessibilityLabel={onStreak
                  ? t(`${streakDays} gün odak serisi`, `${streakDays}-day focus streak`)
                  : t(`Son 7 günde ${activeLast7} gün odaklandın`, `Focused on ${activeLast7} of the last 7 days`)}
                style={[
                  styles.streakPill,
                  {
                    backgroundColor: onStreak ? palette.successSoft : palette.bgSecondary,
                    borderColor: onStreak ? palette.success : palette.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.streakText,
                    NUMERIC_TEXT_STYLE,
                    {
                      color: onStreak ? palette.text.success : palette.inkMuted,
                      fontFamily: FONTS.numeric,
                    },
                  ]}
                >
                  {onStreak ? t(`${streakDays} gün seri`, `${streakDays}-day streak`) : activeLabel}
                </Text>
              </View>
            ) : null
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
                <RollLabel quick={picked !== null} height={16} align="flex-start" style={styles.weeklyLabel} text={picked ? fullDayName(picked) : t('7 günlük odak', '7-day focus')}
                  textStyle={[styles.weeklyUnit, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]} />
                </View>
                {/* Gün seçiliyken çubuğun üstündeki dakika okunur; saat hanesi açılıp kapanmaz. */}
                <RollingText testID="weekly-focus-duration" height={28} still={!isActive} quick={picked !== null} cells={12}
                  value={picked ? `${picked.minutes} ${t('dk', 'min')}` : formatFocusMinutes(weeklyMinutes, lang)}
                  textStyle={[styles.weeklyValue, NUMERIC_TEXT_STYLE, { color: palette.ink, fontFamily: FONTS.numericBold }]} />
              </View>
              <View style={styles.summaryAside}>
                <Text style={[styles.goalHint, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>{dateRange}</Text>
                {isPro && onStreak && width / fontScale >= ACTIVE_DAYS_MIN_WIDTH ? (
                  <Text style={[styles.goalHint, { color: palette.inkSubtle, fontFamily: FONTS.ui }]}>{activeLabel}</Text>
                ) : null}
              </View>
            </View>
            {isPro && onStreak ? (
              <Text style={[styles.goalHint, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
                {t('Haftada iki gün dinlensen de seri bozulmaz.', 'You can rest two days a week and keep your streak.')}
              </Text>
            ) : null}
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
                  {restKeys.length > 0 ? (
                    <View
                      accessible
                      accessibilityLabel={t(`Hedef ${dailyGoalMinutes} dakika. Alttaki kısa çizgi dinlenme günü.`,
                        `Goal ${dailyGoalMinutes} minutes. A short line at the bottom is a rest day.`)}
                      style={styles.chartCaption}
                    >
                      <Text style={[styles.goalHint, styles.captionText, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
                        {t(`Günlük odak (dk) · Hedef ${dailyGoalMinutes} dk`, `Focus per day (min) · Goal ${dailyGoalMinutes} min`)}
                      </Text>
                      <View style={styles.captionGap} />
                      <View style={[REST_SEGMENT, { backgroundColor: restColor }]} />
                      <Text style={[styles.goalHint, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
                        {t('dinlenme', 'rest')}
                      </Text>
                    </View>
                  ) : (
                    <Text style={[styles.goalHint, { color: palette.inkMuted, marginBottom: 10, fontFamily: FONTS.ui }]}>
                      {t(`Günlük odak (dk) · Hedef ${dailyGoalMinutes} dk`, `Focus per day (min) · Goal ${dailyGoalMinutes} min`)}
                    </Text>
                  )}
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
                      const rest = restKeys.includes(day.dateKey);
                      const dayName = day.isToday ? t('Bugün', 'Today') : day.shortLabel;

                      return (
                        <DayColumn
                          key={day.dateKey}
                          order={order}
                          scrub={scrub}
                          label={rest ? t(`${dayName}: dinlenme`, `${dayName}: rest day`)
                            : day.minutes > 0 ? t(`${dayName}: ${day.minutes} dakika`, `${dayName}: ${day.minutes} minutes`)
                            : day.isToday ? t(`${dayName}: henüz odak yok`, `${dayName}: no focus yet`)
                            : t(`${dayName}: kayıt yok`, `${dayName}: no record`)}
                        >
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.barTopLabel,
                              NUMERIC_TEXT_STYLE,
                              {
                                color: palette.inkMuted,
                                fontFamily: FONTS.numeric,
                              },
                            ]}
                          >
                            {day.minutes > 0 ? day.minutes : ''}
                          </Text>

                          <View
                            style={[
                              styles.barTrack,
                              rest && styles.restTrack,
                              {
                                backgroundColor: palette.surfaceSecondary,
                                borderColor: day.isToday
                                  ? palette.brand.primaryBorder
                                  : palette.divider,
                              },
                            ]}
                          >
                            <RhythmBar rest={rest} order={order}
                              height={rest ? REST_SEGMENT.height : barHeight}
                              color={rest ? restColor : fillColor}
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
                  {t('Odaklandığın her dakika burada birikir.', 'Every minute you focus adds up here.')}
                </Text>
                {onOpenFocus ? (
                  <TactilePressable accessibilityRole="button" onPress={onOpenFocus}
                    backgroundColor={palette.surface} pressedBackgroundColor={palette.surfaceInteractive}
                    style={[styles.emptyAction, { borderColor: palette.brand.primaryBorder }]}>
                    <Text style={{ color: palette.text.primary, fontFamily: FONTS.uiBold, fontWeight: '700' }}>{t('Odak ekranını aç', 'Open Focus')}</Text>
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
                  {t('Haftanın dağılımı', 'Where your week went')}
                </Text>
                <DisclosureGlyph open={showSessions} color={palette.inkMuted} />
              </TactilePressable>
              <Collapsible open={showSessions} style={styles.sessionsBody}>
                <SessionLogCard entries={entries} history={history} todayKey={todayKey} />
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
    fontSize: 12,
    letterSpacing: tracking(0.9),
  },
  metaHint: {
    fontSize: 12,
  },
  streakPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderRadius: airRadius('key'),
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
    borderRadius: airRadius('key'),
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
    fontSize: 12,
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
  summaryAside: { alignItems: 'flex-end', gap: 3 },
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
  chartCaption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 10,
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
    fontSize: 12,
    lineHeight: 15,
    minHeight: 15,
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
  /** Dinlenme günü de haftanın günüdür: yuvası durur, dibinde kısa bir çizgi vardır. */
  restTrack: { alignItems: 'center', paddingBottom: 3 },
  captionText: { flexShrink: 1 },
  captionGap: { flex: 1 },
  barFill: {
    transformOrigin: 'bottom center',
    width: '100%',
    borderRadius: 2,
  },
  dayLabel: {
    fontSize: 12,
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
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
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
    minHeight: 44,
    justifyContent: 'center',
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
