import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useI18n } from '@/i18n/useI18n';
import type { FocusHistoryMap } from '@/storage/focusHistoryStorage';
import type { FocusSessionLogEntry } from '@/storage/sessionLogStorage';
import { lightLayer } from '@/theme/material';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { useGel } from '@/theme/openAir/gel';
import { FONTS, NUMERIC_TEXT_STYLE, RADIUS, SPACING } from '@/theme/tokens';
import { formatFocusMinutes, plannedMinutesOf, weeklySplit } from '@/utils/weeklySplit';

const RECENT_SESSIONS = 5;

/** Çubukların da ışığı yukarıdan gelir. */
export const BAR_LIGHT = lightLayer('linear-gradient(180deg, rgba(255, 255, 255, 0.3) 0%, rgba(255, 255, 255, 0) 60%)');

function SplitBar({ ratio, order, color, reducedMotion }: {
  /** En uzun satıra göre uzunluk, 0 ile 1 arası. */
  ratio: number;
  order: number;
  color: string;
  reducedMotion: boolean;
}) {
  const currentRatio = useSharedValue(reducedMotion ? ratio : 0);
  useEffect(() => {
    cancelAnimation(currentRatio);
    if (reducedMotion) {
      currentRatio.set(ratio);
    } else if (currentRatio.get() !== ratio) {
      currentRatio.set(withDelay(order * 34, withTiming(ratio, {
        duration: MOTION_DURATIONS.reorder, easing: MOTION_CURVES.enter, reduceMotion: ReduceMotion.Never,
      })));
    }
    return () => cancelAnimation(currentRatio);
  }, [currentRatio, order, ratio, reducedMotion]);
  const growthStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: reducedMotion ? 1 : currentRatio.get() / ratio }],
  }), [ratio, reducedMotion]);
  const gel = useGel();
  return (
    <Animated.View
      testID="weekly-split-bar"
      style={[styles.splitBar, gel.fill ? [gel.fill, styles.gelBar] : BAR_LIGHT, { backgroundColor: gel.tint(color), width: `${ratio * 100}%` }, growthStyle]}
    />
  );
}

interface SessionLogCardProps {
  entries: FocusSessionLogEntry[];
  history: FocusHistoryMap;
  todayKey: string;
}

/**
 * Odak analizinin açılan bölümü: önce haftanın görevlere dağılımı, sonra son oturumlar.
 * Yalnız bölüm açılınca kurulur; çubuklar o anda uzar. Pro denetimi FocusInsightsCard'dadır.
 */
export function SessionLogCard({ entries, history, todayKey }: SessionLogCardProps) {
  const { palette } = useAppTheme();
  const gel = useGel();
  const { lang, t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const rows = useMemo(() => weeklySplit(entries, history, todayKey), [entries, history, todayKey]);
  // Yalnız 'other' varsa hangi işe gittiği hiç bilinmiyordur; satır yerine ne görüneceği yazar.
  const splitRows = rows.some(({ kind }) => kind !== 'other') ? rows : [];
  const longest = Math.max(1, ...splitRows.map(({ minutes }) => minutes));
  const recent = entries.slice(0, RECENT_SESSIONS);
  const hasPlanned = recent.some((entry) => plannedMinutesOf(entry) !== null);
  const locale = lang === 'tr' ? 'tr-TR' : 'en-US';
  const well = { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle };

  return (
    <View style={styles.body}>
      {splitRows.length === 0 ? (
        <View style={[styles.emptyWell, well]}>
          <Text style={[styles.emptyText, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
            {t('Göreve bağlı oturumların burada görünür.', 'Sessions linked to a task show up here.')}
          </Text>
        </View>
      ) : (
        <View testID="weekly-split" style={[styles.splitWell, well]}>
          {splitRows.map(({ key, kind, minutes, title }, order) => {
            const label = kind === 'none' ? t('Görev bağlamadan', 'No task linked')
              : kind === 'other' ? t('Diğer', 'Other') : title;
            return (
              <View
                key={key}
                accessible
                accessibilityLabel={t(`${label}: ${minutes} dakika`, `${label}: ${minutes} minutes`)}
                style={styles.splitRow}
              >
                <View style={styles.splitHead}>
                  <Text
                    numberOfLines={1}
                    style={[styles.splitTitle, {
                      color: kind === 'task' ? palette.ink : palette.inkMuted, fontFamily: FONTS.uiMedium,
                    }]}
                  >
                    {label}
                  </Text>
                  <Text style={[styles.splitTime, NUMERIC_TEXT_STYLE, { color: palette.inkMuted, fontFamily: FONTS.numeric }]}>
                    {formatFocusMinutes(minutes, lang)}
                  </Text>
                </View>
                <View style={[styles.splitTrack, gel.fill && styles.gelBar, { backgroundColor: palette.surfaceSecondary }]}>
                  <SplitBar ratio={minutes / longest} order={order} reducedMotion={reducedMotion}
                    color={order === 0 ? palette.brand.primary : palette.brand.primaryMuted} />
                </View>
              </View>
            );
          })}
        </View>
      )}

      {recent.length > 0 ? (
        <View style={styles.recent}>
          <Text accessibilityRole="header" style={[styles.recentHeading, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]}>
            {t('Son oturumlar', 'Recent sessions')}
          </Text>
          <View style={[styles.listWell, well]}>
            {recent.map((entry, idx) => {
              const isStopwatch = entry.mode === 'stopwatch';
              const modeLabel = isStopwatch ? t('Kronometre', 'Stopwatch') : t('Odak', 'Focus');
              const titleText = entry.todoTitle?.trim() || modeLabel;
              const timeText = new Date(entry.completedAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
              const planned = plannedMinutesOf(entry);

              return (
                <React.Fragment key={entry.id}>
                  {idx > 0 ? (
                    <View style={[styles.divider, { backgroundColor: palette.divider }]} />
                  ) : null}
                  <View
                    accessible
                    accessibilityLabel={planned === null
                      ? t(`${entry.minutes} dakika, ${titleText}, saat ${timeText}`,
                        `${entry.minutes} minutes, ${titleText}, at ${timeText}`)
                      : t(`${planned} dakikalık odaktan ${entry.minutes} dakika, ${titleText}, saat ${timeText}`,
                        `${entry.minutes} of ${planned} minutes, ${titleText}, at ${timeText}`)}
                    style={styles.logRow}
                  >
                    <View
                      style={[styles.modeDot, gel.dot, { backgroundColor: isStopwatch ? palette.success : palette.brand.primary }]}
                    />
                    <Text
                      style={[
                        styles.durationText,
                        // "12/25 dk" varsa bütün satırların adı aynı yerde başlasın.
                        hasPlanned && styles.durationTextWide,
                        NUMERIC_TEXT_STYLE,
                        { color: palette.ink, fontFamily: FONTS.numericBold },
                      ]}
                    >
                      {planned === null ? entry.minutes : `${entry.minutes}/${planned}`} {t('dk', 'min')}
                    </Text>
                    <Text style={[styles.sepDot, { color: palette.inkSubtle, fontFamily: FONTS.ui }]}>·</Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.titleText, { color: palette.inkMuted, fontFamily: FONTS.uiMedium }]}
                    >
                      {titleText}
                    </Text>
                    <Text
                      style={[styles.timeText, NUMERIC_TEXT_STYLE, { color: palette.inkSubtle, fontFamily: FONTS.numeric }]}
                    >
                      {timeText}
                    </Text>
                  </View>
                </React.Fragment>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12 },
  emptyWell: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  splitWell: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  splitRow: {
    minHeight: 36,
    justifyContent: 'center',
    gap: 4,
  },
  splitHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  splitTitle: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
  },
  splitTime: {
    fontSize: 12,
    lineHeight: 17,
  },
  splitTrack: {
    height: 6,
    borderRadius: 2,
    overflow: 'hidden',
  },
  splitBar: {
    transformOrigin: 'left center',
    minWidth: 4,
    height: 6,
    borderRadius: 2,
  },
  gelBar: { height: 11, borderRadius: 9999 },
  recent: { gap: 6 },
  recentHeading: {
    fontSize: 12,
    fontWeight: '600',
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
  durationTextWide: { minWidth: 66 },
  sepDot: {
    fontSize: 12,
  },
  titleText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
  },
  timeText: {
    fontSize: 12,
  },
  divider: {
    height: 1,
    marginHorizontal: 12,
  },
});
