import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProBadge } from '@/components/pro/ProBadge';
import { useSubscription } from '@/context/SubscriptionContext';
import {
  computeStreakDays,
  getLast7DaysSeries,
  type FocusHistoryMap,
} from '@/storage/focusHistoryStorage';
import { useAppTheme } from '@/theme/ThemeContext';
import { useGel } from '@/theme/openAir/gel';
import { airRadius, FONTS, NUMERIC_TEXT_STYLE, RADIUS, SPACING, THEME_SHADOWS, tracking } from '@/theme/tokens';
import { triggerSelectHaptic } from '@/utils/haptics';
import { getLocalDateKey } from '@/utils/pomodoroHelpers';

interface FocusHistoryCardProps {
  history: FocusHistoryMap;
  dailyGoalMinutes?: number;
}

const PREVIEW_BAR_HEIGHTS = [24, 48, 36, 62, 42, 76, 54] as const;

export function FocusHistoryCard({ history, dailyGoalMinutes = 60 }: FocusHistoryCardProps) {
  const { palette, settings } = useAppTheme();
  const gel = useGel();
  const { isPro, openPaywall } = useSubscription();
  const shadows = THEME_SHADOWS[palette.mode];

  const todayKey = getLocalDateKey();
  const series = useMemo(() => getLast7DaysSeries(history, todayKey), [history, todayKey]);
  const streakDays = useMemo(() => computeStreakDays(history, todayKey), [history, todayKey]);

  const weeklyMinutes = useMemo(
    () => series.reduce((sum, item) => sum + item.minutes, 0),
    [series]
  );
  const maxMinutes = useMemo(() => {
    const peak = series.reduce((max, item) => Math.max(max, item.minutes), 0);
    return Math.max(dailyGoalMinutes, peak, 25);
  }, [series, dailyGoalMinutes]);

  const handleUnlockPress = () => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    openPaywall('analytics');
  };

  return (
    <View style={shadows.card}>
      <View
        style={[
          styles.card,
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
              7 GÜNLÜK ODAK
            </Text>
            {!isPro ? <ProBadge size="xs" /> : null}
          </View>

          {isPro ? (
            <View
              accessible
              accessibilityLabel={`${streakDays} gün odak serisi`}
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
                    color: streakDays > 0 ? palette.text.success : palette.inkMuted,
                    fontFamily: FONTS.numeric,
                  },
                ]}
              >
                {streakDays} gün seri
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
              Son 7 gün
            </Text>
          )}
        </View>

        {isPro ? (
          <>
            <View style={styles.summaryRow}>
              <View style={styles.summaryValueWrap}>
                <Text
                  style={[
                    styles.weeklyValue,
                    NUMERIC_TEXT_STYLE,
                    { color: palette.ink, fontFamily: FONTS.numericBold },
                  ]}
                >
                  {weeklyMinutes}
                </Text>
                <Text
                  style={[
                    styles.weeklyUnit,
                    { color: palette.inkMuted, fontFamily: FONTS.monoMedium },
                  ]}
                >
                  dk bu hafta
                </Text>
              </View>
              <Text
                style={[
                  styles.goalHint,
                  NUMERIC_TEXT_STYLE,
                  { color: palette.inkSubtle, fontFamily: FONTS.mono },
                ]}
              >
                Hedef {dailyGoalMinutes} dk/gün
              </Text>
            </View>

            <View
              style={[
                styles.chartWell,
                {
                  backgroundColor: palette.bgSecondary,
                  borderColor: palette.borderSubtle,
                },
              ]}
            >
              <View style={styles.barsRow}>
                {series.map((day) => {
                  const ratio = day.minutes > 0 ? Math.max(0.1, day.minutes / maxMinutes) : 0;
                  const barHeight = Math.round(ratio * 76);
                  const reachedGoal = day.minutes >= dailyGoalMinutes;
                  const fillColor = reachedGoal
                    ? palette.success
                    : day.isToday
                    ? palette.brand.primary
                    : palette.brand.primaryMuted;

                  return (
                    <View
                      key={day.dateKey}
                      accessible
                      accessibilityLabel={`${day.shortLabel}: ${day.minutes} dakika`}
                      style={styles.barCol}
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
                        {day.minutes > 0 ? day.minutes : '·'}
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
                        {barHeight > 0 ? (
                          <View
                            style={[
                              styles.barFill, gel.tube,
                              {
                                height: barHeight,
                                backgroundColor: gel.tint(fillColor),
                              },
                            ]}
                          />
                        ) : null}
                      </View>

                      <Text
                        style={[
                          styles.dayLabel,
                          {
                            color: day.isToday ? palette.ink : palette.inkMuted,
                            fontFamily: day.isToday ? FONTS.monoSemiBold : FONTS.mono,
                          },
                        ]}
                      >
                        {day.shortLabel}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </>
        ) : (
          <View
            style={[
              styles.lockedWell,
              {
                backgroundColor: palette.bgSecondary,
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            <View pointerEvents="none" style={styles.previewSilhouetteRow}>
              {PREVIEW_BAR_HEIGHTS.map((h, idx) => (
                <View key={idx} style={styles.previewCol}>
                  <View
                    style={[
                      styles.previewBar,
                      {
                        height: Math.round(h * 0.72),
                        backgroundColor:
                          idx === 5 ? palette.brand.primaryBorder : palette.surfaceInteractive,
                      },
                    ]}
                  />
                </View>
              ))}
            </View>

            <View style={styles.lockedContent}>
              <Text
                style={[
                  styles.lockedTitle,
                  { color: palette.ink, fontFamily: FONTS.displayBold },
                ]}
              >
                7 günlük odak ritmi ve seri takibi
              </Text>
              <Text
                style={[
                  styles.lockedDesc,
                  { color: palette.inkMuted, fontFamily: FONTS.mono },
                ]}
              >
                Haftalık odak süreni, günlük dağılımını ve kesintisiz serini takip et.
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="7 Günlük Analizi Aç"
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
                    { color: palette.brand.onPrimary, fontFamily: FONTS.displayBold },
                  ]}
                >
                  7 Günlük Analizi Aç
                </Text>
              </Pressable>
            </View>
          </View>
        )}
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
    fontSize: 10,
    letterSpacing: tracking(1.1),
  },
  metaHint: {
    fontSize: 11,
  },
  streakPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  streakText: {
    fontSize: 11,
    letterSpacing: 0.2,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryValueWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  weeklyValue: {
    fontSize: 24,
    lineHeight: 28,
  },
  weeklyUnit: {
    fontSize: 12,
  },
  goalHint: {
    fontSize: 11,
  },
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
    fontSize: 10,
    lineHeight: 13,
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
    width: '100%',
    borderRadius: 2,
  },
  dayLabel: {
    fontSize: 10.5,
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
    height: 58,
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
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  lockedDesc: {
    fontSize: 11.5,
    lineHeight: 16,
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
    fontSize: 12.5,
    letterSpacing: 0.3,
  },
});
