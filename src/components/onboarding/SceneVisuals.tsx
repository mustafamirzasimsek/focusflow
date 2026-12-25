import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import {
  CheckPixelIcon,
  MemoryCardIcon,
  ProfilePixelIcon,
  Ps2CycleTowers,
  Ps2SegmentDial,
  TimerPixelIcon,
} from '@/components/icons/RetroIcons';
import { ModuleBadge } from '@/components/icons/ModuleBadge';
import { getThemeDisplay } from '@/i18n/core';
import { useI18n } from '@/i18n/useI18n';
import { useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, NUMERIC_TEXT_STYLE, RADIUS, SPACING } from '@/theme/tokens';
import type { OnboardingSceneId } from './onboardingData';

interface SceneVisualsProps {
  scene: OnboardingSceneId;
  compact?: boolean;
}

function WelcomeVisual({ compact }: { compact: boolean }) {
  const { palette, settings } = useAppTheme();
  const { lang, t } = useI18n();

  const pillars = [
    {
      id: 'liste',
      label: t('Liste', 'Tasks'),
      meta: t('Görevler', 'Checklist'),
      icon: <MemoryCardIcon size={15} color={palette.brand.primary} />,
      active: true,
    },
    {
      id: 'odak',
      label: t('Odak', 'Focus'),
      meta: t('Sayaç', 'Timer'),
      icon: <TimerPixelIcon size={15} color={palette.inkMuted} />,
      active: false,
    },
    {
      id: 'profil',
      label: t('Profil', 'Profile'),
      meta: t('Özet', 'Insights'),
      icon: <ProfilePixelIcon size={15} color={palette.inkMuted} />,
      active: false,
    },
  ];

  return (
    <View
      style={[
        styles.stageCard,
        compact && styles.stageCardCompact,
        { backgroundColor: palette.surface, borderColor: palette.borderSubtle },
      ]}
    >
      <View style={[styles.welcomeTopBar, { borderBottomColor: palette.divider }]}>
        <Text style={[styles.brandWord, { color: palette.ink, fontFamily: FONTS.displayBold }]}>
          BUTINO
        </Text>
        <View
          style={[
            styles.modeBadge,
            { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle },
          ]}
        >
          <Text
            style={[
              styles.modeBadgeText,
              NUMERIC_TEXT_STYLE,
              { color: palette.inkMuted, fontFamily: FONTS.monoSemiBold },
            ]}
          >
            {getThemeDisplay(settings.themeMode, lang).badge}
          </Text>
        </View>
      </View>

      <View style={styles.pillarsRow}>
        {pillars.map((item) => (
          <View
            key={item.id}
            style={[
              styles.pillarTile,
              compact && styles.pillarTileCompact,
              {
                backgroundColor: item.active ? palette.brand.primarySoft : palette.surfaceSecondary,
                borderColor: item.active ? palette.brand.primaryBorder : palette.borderSubtle,
              },
            ]}
          >
            {item.icon}
            <Text
              style={[
                styles.pillarLabel,
                {
                  color: item.active ? palette.text.primary : palette.ink,
                  fontFamily: FONTS.displayBold,
                },
              ]}
            >
              {item.label}
            </Text>
            <Text
              style={[
                styles.pillarMeta,
                { color: palette.inkMuted, fontFamily: FONTS.mono },
              ]}
            >
              {item.meta}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function TasksVisual({ compact }: { compact: boolean }) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const [toggled, setToggled] = useState(false);

  useEffect(() => {
    if (reducedMotion) return;
    const interval = setInterval(() => {
      setToggled((prev) => !prev);
    }, 2200);
    return () => clearInterval(interval);
  }, [reducedMotion]);

  const completed = reducedMotion ? true : toggled;

  return (
    <View
      style={[
        styles.stageCard,
        compact && styles.stageCardCompact,
        { backgroundColor: palette.surface, borderColor: palette.borderSubtle },
      ]}
    >
      {/* Canlı tamamlanan görev önizlemesi */}
      <View
        style={[
          styles.miniTaskRow,
          {
            backgroundColor: completed ? palette.bgSecondary : palette.surfaceSecondary,
            borderColor: completed ? palette.divider : palette.borderSubtle,
          },
        ]}
      >
        <View
          style={[
            styles.priorityEdge,
            { backgroundColor: completed ? palette.success : palette.brand.primary },
          ]}
        />
        <View
          style={[
            styles.miniCheck,
            {
              backgroundColor: completed ? palette.success : palette.bgSecondary,
              borderColor: completed ? palette.success : palette.borderSubtle,
            },
          ]}
        >
          {completed ? <CheckPixelIcon size={11} color={palette.brand.onPrimary} /> : null}
        </View>

        <View style={styles.miniTaskBody}>
          <Text
            numberOfLines={1}
            style={[
              styles.miniTaskTitle,
              {
                color: completed ? palette.inkMuted : palette.ink,
                fontFamily: FONTS.monoSemiBold,
                textDecorationLine: completed ? 'line-through' : 'none',
              },
            ]}
          >
            {t('Haftalık planı tamamla', 'Finish weekly plan')}
          </Text>
          <View style={styles.miniTaskMetaRow}>
            <View style={[styles.catDot, { backgroundColor: palette.violet }]} />
            <Text style={[styles.miniTaskMeta, { color: palette.inkSubtle, fontFamily: FONTS.mono }]}>
              {t('İş · Yüksek öncelik', 'Work · High priority')}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.swipeCuePill,
            {
              backgroundColor: completed ? palette.successSoft : palette.brand.primarySoft,
              borderColor: completed ? palette.success : palette.brand.primaryBorder,
            },
          ]}
        >
          <Text
            style={[
              styles.swipeCueText,
              {
                color: completed ? palette.text.success : palette.text.primary,
                fontFamily: FONTS.monoSemiBold,
              },
            ]}
          >
            {completed ? t('Bitti', 'Done') : t('Kaydır', 'Swipe')}
          </Text>
        </View>
      </View>

      {/* İkinci sakin görev satırı */}
      <View
        style={[
          styles.miniTaskRow,
          {
            backgroundColor: palette.surfaceSecondary,
            borderColor: palette.borderSubtle,
          },
        ]}
      >
        <View style={[styles.priorityEdge, { backgroundColor: palette.warning }]} />
        <View
          style={[
            styles.miniCheck,
            { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle },
          ]}
        />
        <View style={styles.miniTaskBody}>
          <Text
            numberOfLines={1}
            style={[styles.miniTaskTitle, { color: palette.ink, fontFamily: FONTS.monoMedium }]}
          >
            {t('Notları düzenle', 'Organize notes')}
          </Text>
          <View style={styles.miniTaskMetaRow}>
            <View style={[styles.catDot, { backgroundColor: palette.success }]} />
            <Text style={[styles.miniTaskMeta, { color: palette.inkSubtle, fontFamily: FONTS.mono }]}>
              {t('Kişisel · Orta', 'Personal · Medium')}
            </Text>
          </View>
        </View>
        <View
          style={[
            styles.countTag,
            { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle },
          ]}
        >
          <Text
            style={[
              styles.countTagText,
              NUMERIC_TEXT_STYLE,
              { color: palette.inkMuted, fontFamily: FONTS.numeric },
            ]}
          >
            2×
          </Text>
        </View>
      </View>
    </View>
  );
}

function FocusVisual({ compact }: { compact: boolean }) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const [step, setStep] = useState(6);

  useEffect(() => {
    if (reducedMotion) return;
    const interval = setInterval(() => {
      setStep((prev) => (prev >= 18 ? 4 : prev + 2));
    }, 950);
    return () => clearInterval(interval);
  }, [reducedMotion]);

  const activeStep = reducedMotion ? 8 : step;
  const dialSize = compact ? 106 : 124;
  const unit = t('dk', 'm');
  const presets = [`15 ${unit}`, `25 ${unit}`, `50 ${unit}`, t('Özel', 'Custom')];

  return (
    <View
      style={[
        styles.stageCard,
        compact && styles.stageCardCompact,
        { backgroundColor: palette.surface, borderColor: palette.borderSubtle },
      ]}
    >
      <View
        style={[
          styles.dialWell,
          compact && styles.dialWellCompact,
          { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle },
        ]}
      >
        <View style={[styles.dialWrap, { width: dialSize, height: dialSize }]}>
          <Ps2SegmentDial
            size={dialSize}
            progressRatio={activeStep / 24}
            activeColor={palette.brand.primary}
            idleColor={palette.borderSubtle}
            highlightColor={palette.brand.primaryMuted}
          />
          <View pointerEvents="none" style={styles.dialOverlay}>
            <Text
              style={[
                styles.miniClock,
                compact && styles.miniClockCompact,
                NUMERIC_TEXT_STYLE,
                { color: palette.ink, fontFamily: FONTS.numericBold },
              ]}
            >
              25:00
            </Text>
            <Text style={[styles.miniClockLabel, { color: palette.inkMuted, fontFamily: FONTS.mono }]}>
              {t('ODAK', 'FOCUS')}
            </Text>
          </View>
        </View>

        <View style={styles.presetRow}>
          {presets.map((label, idx) => {
            const active = idx === 1;
            return (
              <View
                key={label}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: active ? palette.brand.primarySoft : palette.surfaceSecondary,
                    borderColor: active ? palette.brand.primary : palette.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.presetChipText,
                    NUMERIC_TEXT_STYLE,
                    {
                      color: active ? palette.text.primary : palette.inkMuted,
                      fontFamily: active ? FONTS.numericBold : FONTS.numeric,
                    },
                  ]}
                >
                  {label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function BreaksVisual({ compact }: { compact: boolean }) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const breath = useSharedValue(1);

  useEffect(() => {
    cancelAnimation(breath);
    if (reducedMotion) {
      breath.set(1);
      return;
    }
    breath.set(
      withRepeat(
        withTiming(1.06, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
        -1,
        true
      )
    );
  }, [breath, reducedMotion]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breath.get() }],
  }));

  return (
    <View
      style={[
        styles.stageCard,
        compact && styles.stageCardCompact,
        { backgroundColor: palette.surface, borderColor: palette.borderSubtle },
      ]}
    >
      <View style={styles.breakStage}>
        <View style={styles.breathCenter}>
          <Animated.View
            style={[
              styles.breathRingOuter,
              compact && styles.breathRingOuterCompact,
              ringStyle,
              {
                borderColor: palette.success,
                backgroundColor: palette.successSoft,
              },
            ]}
          />
          <View
            style={[
              styles.breathCore,
              compact && styles.breathCoreCompact,
              {
                backgroundColor: palette.bgSecondary,
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            <Text
              style={[
                styles.breakClock,
                NUMERIC_TEXT_STYLE,
                { color: palette.ink, fontFamily: FONTS.numericBold },
              ]}
            >
              05:00
            </Text>
            <Text
              style={[
                styles.breakSub,
                { color: palette.text.success, fontFamily: FONTS.monoSemiBold },
              ]}
            >
              {t('MOLA', 'BREAK')}
            </Text>
          </View>
        </View>

        <View style={styles.breakPillsCol}>
          <View
            style={[
              styles.breakPill,
              { backgroundColor: palette.successSoft, borderColor: palette.success },
            ]}
          >
            <Text
              style={[
                styles.breakPillTitle,
                { color: palette.text.success, fontFamily: FONTS.displayBold },
              ]}
            >
              {t('Kısa Mola', 'Short Break')}
            </Text>
            <Text
              style={[
                styles.breakPillVal,
                NUMERIC_TEXT_STYLE,
                { color: palette.ink, fontFamily: FONTS.numericBold },
              ]}
            >
              {t('5 dk', '5 min')}
            </Text>
          </View>

          <View
            style={[
              styles.breakPill,
              { backgroundColor: palette.surfaceSecondary, borderColor: palette.borderSubtle },
            ]}
          >
            <Text
              style={[
                styles.breakPillTitle,
                { color: palette.inkMuted, fontFamily: FONTS.displayBold },
              ]}
            >
              {t('Uzun Mola', 'Long Break')}
            </Text>
            <Text
              style={[
                styles.breakPillVal,
                NUMERIC_TEXT_STYLE,
                { color: palette.inkMuted, fontFamily: FONTS.numeric },
              ]}
            >
              {t('15 dk', '15 min')}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function ProgressVisual({ compact }: { compact: boolean }) {
  const { palette } = useAppTheme();
  const { t } = useI18n();

  const metrics = [
    { label: t('Aktif', 'Active'), value: '3', dot: palette.brand.primary },
    { label: t('Biten', 'Done'), value: '5', dot: palette.success },
    { label: t('Odak', 'Focus'), value: '3/4', dot: palette.warning },
    { label: t('Toplam', 'Total'), value: t('75 dk', '75 min'), dot: palette.violet },
  ];

  return (
    <View
      style={[
        styles.stageCard,
        compact && styles.stageCardCompact,
        { backgroundColor: palette.surface, borderColor: palette.borderSubtle },
      ]}
    >
      <View style={styles.metricsGrid}>
        {metrics.map((m) => (
          <View
            key={m.label}
            style={[
              styles.metricTile,
              compact && styles.metricTileCompact,
              { backgroundColor: palette.surfaceSecondary, borderColor: palette.borderSubtle },
            ]}
          >
            <View style={styles.metricTop}>
              <Text style={[styles.metricLabel, { color: palette.inkMuted, fontFamily: FONTS.mono }]}>
                {m.label}
              </Text>
              <View style={[styles.metricDot, { backgroundColor: m.dot }]} />
            </View>
            <Text
              style={[
                styles.metricValue,
                NUMERIC_TEXT_STYLE,
                { color: palette.ink, fontFamily: FONTS.numericBold },
              ]}
            >
              {m.value}
            </Text>
          </View>
        ))}
      </View>

      <View
        style={[
          styles.towerBar,
          { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle },
        ]}
      >
        <Text style={[styles.towerLabel, { color: palette.inkMuted, fontFamily: FONTS.monoMedium }]}>
          {t('Günlük döngü', 'Daily cycle')}
        </Text>
        <View style={styles.towerRight}>
          <Ps2CycleTowers
            completed={3}
            total={4}
            activeColor={palette.brand.primary}
            idleColor={palette.borderSubtle}
            highlightColor={palette.brand.primaryMuted}
          />
          <Text
            style={[
              styles.towerCount,
              NUMERIC_TEXT_STYLE,
              { color: palette.ink, fontFamily: FONTS.numericBold },
            ]}
          >
            3/4
          </Text>
        </View>
      </View>
    </View>
  );
}

function FinishVisual({ compact }: { compact: boolean }) {
  const { palette } = useAppTheme();
  const { t } = useI18n();

  const items = [
    t('Görev listen ve önceliklerin hazır', 'Your task list and priorities are ready'),
    t('15 / 25 / 50 dk ve özel odak süreleri', '15 / 25 / 50 min & custom focus durations'),
    t('Fildişi Açık ve Grafit Gece temaları', 'Warm Ivory Light & Graphite Dark themes'),
  ];

  return (
    <View
      style={[
        styles.stageCard,
        compact && styles.stageCardCompact,
        { backgroundColor: palette.surface, borderColor: palette.borderSubtle },
      ]}
    >
      <View style={styles.finishList}>
        {items.map((text) => (
          <View
            key={text}
            style={[
              styles.finishRow,
              compact && styles.finishRowCompact,
              { backgroundColor: palette.surfaceSecondary, borderColor: palette.borderSubtle },
            ]}
          >
            <View
              style={[
                styles.finishCheck,
                {
                  backgroundColor: palette.brand.primarySoft,
                  borderColor: palette.brand.primaryBorder,
                },
              ]}
            >
              <CheckPixelIcon size={11} color={palette.brand.primary} />
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.finishText,
                NUMERIC_TEXT_STYLE,
                { color: palette.ink, fontFamily: FONTS.monoMedium },
              ]}
            >
              {text}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function DatesVisual({ compact }: { compact: boolean }) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  return (
    <View testID="onboarding-countdown-example" style={[styles.stageCard, compact && styles.stageCardCompact,
      { backgroundColor: palette.surface, borderColor: palette.borderSubtle }]}>
      <View style={styles.dateDemoRow}>
        <ModuleBadge kind="countdown" palette={palette} />
        <View style={styles.dateDemoCopy}>
          <Text style={{ color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700' }}>{t('Örnek: Sınav', 'Example: Exam')}</Text>
          <Text style={{ color: palette.inkMuted, fontFamily: FONTS.ui }}>{t('24 Haziran · 09.00', 'Jun 24 · 9:00 AM')}</Text>
        </View>
      </View>
      <View style={[styles.dateDemoCounter, { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle }]}>
        <Text style={{ color: palette.inkMuted, fontFamily: FONTS.ui }}>{t('Kalan süre', 'Time left')}</Text>
        <Text style={{ color: palette.text.primary, fontFamily: FONTS.numericBold }}>{t('12 gün · 4 sa', '12 days · 4 h')}</Text>
      </View>
    </View>
  );
}

export function SceneVisuals({ scene, compact = false }: SceneVisualsProps) {
  if (scene === 'welcome') return <WelcomeVisual compact={compact} />;
  if (scene === 'tasks') return <TasksVisual compact={compact} />;
  if (scene === 'focus') return <FocusVisual compact={compact} />;
  if (scene === 'dates') return <DatesVisual compact={compact} />;
  if (scene === 'breaks') return <BreaksVisual compact={compact} />;
  if (scene === 'progress') return <ProgressVisual compact={compact} />;
  return <FinishVisual compact={compact} />;
}

const styles = StyleSheet.create({
  dateDemoRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  dateDemoCopy: { flex: 1, minWidth: 0, gap: 3 },
  dateDemoCounter: { borderWidth: 1, borderRadius: RADIUS.md, padding: 9, gap: 3 },
  stageCard: {
    width: '100%',
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    gap: 10,
  },
  stageCardCompact: {
    padding: 10,
    gap: 8,
  },
  welcomeTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 9,
    borderBottomWidth: 1,
  },
  brandWord: {
    fontSize: 15,
    letterSpacing: 1.1,
  },
  modeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
  },
  modeBadgeText: {
    fontSize: 9.5,
    letterSpacing: 0.5,
  },
  pillarsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pillarTile: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
  },
  pillarTileCompact: {
    paddingVertical: 8,
    gap: 3,
  },
  pillarLabel: {
    fontSize: 13,
  },
  pillarMeta: {
    fontSize: 10.5,
  },
  miniTaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
    paddingRight: 10,
    paddingLeft: 12,
    gap: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  priorityEdge: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
  },
  miniCheck: {
    width: 20,
    height: 20,
    borderWidth: 1.5,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniTaskBody: {
    flex: 1,
    gap: 3,
  },
  miniTaskTitle: {
    fontSize: 12.5,
  },
  miniTaskMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  catDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  miniTaskMeta: {
    fontSize: 10.5,
  },
  swipeCuePill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
  },
  swipeCueText: {
    fontSize: 10,
  },
  countTag: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
  },
  countTagText: {
    fontSize: 10.5,
  },
  dialWell: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 10,
  },
  dialWellCompact: {
    paddingVertical: 8,
    gap: 8,
  },
  dialWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dialOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  miniClock: {
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.3,
  },
  miniClockCompact: {
    fontSize: 19,
    lineHeight: 22,
  },
  miniClockLabel: {
    fontSize: 9.5,
    letterSpacing: 0.9,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  presetChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
  },
  presetChipText: {
    fontSize: 11,
  },
  breakStage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  breathCenter: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  breathRingOuter: {
    position: 'absolute',
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 1.5,
  },
  breathRingOuterCompact: {
    width: 82,
    height: 82,
    borderRadius: 41,
  },
  breathCore: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  breathCoreCompact: {
    width: 68,
    height: 68,
    borderRadius: 34,
  },
  breakClock: {
    fontSize: 15,
    lineHeight: 19,
  },
  breakSub: {
    fontSize: 9,
    letterSpacing: 0.8,
  },
  breakPillsCol: {
    flex: 1,
    gap: 8,
  },
  breakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  breakPillTitle: {
    fontSize: 13,
  },
  breakPillVal: {
    fontSize: 12,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricTile: {
    width: '48%',
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 4,
  },
  metricTileCompact: {
    paddingVertical: 7,
    gap: 2,
  },
  metricTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metricLabel: {
    fontSize: 10.5,
  },
  metricDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  metricValue: {
    fontSize: 17,
    lineHeight: 21,
  },
  towerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  towerLabel: {
    fontSize: 11.5,
  },
  towerRight: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  towerCount: {
    fontSize: 12,
    lineHeight: 15,
  },
  finishList: {
    gap: 8,
  },
  finishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  finishRowCompact: {
    paddingVertical: 7,
  },
  finishCheck: {
    width: 22,
    height: 22,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishText: {
    flex: 1,
    fontSize: 11.5,
  },
});
