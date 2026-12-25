import { useMascot, useMascotName, withMascotName } from '@/context/MascotContext';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MascotAvatar } from '@/components/onboarding/MascotAvatar';
import type { OnboardingSceneId } from '@/components/onboarding/onboardingData';
import { useMascotMoments } from '@/components/onboarding/useMascotMoments';
import { BevelButton } from '@/components/ui/BevelBox';
import type { AppLanguage } from '@/i18n/core';
import { useI18n } from '@/i18n/useI18n';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, RADIUS, SPACING } from '@/theme/tokens';

export type EmptyStateVariant = 'all_done' | 'empty' | 'search_empty';

export interface EmptyStateCardProps {
  variant: EmptyStateVariant;
  /** Kartın bulunduğu sekme açık mı; değilse maskot kıpırdamaz. */
  isActive?: boolean;
  onAction?: () => void;
  actionLabel?: string;
}

const VARIANT_CONTENT: Record<
  AppLanguage,
  Record<
    EmptyStateVariant,
    {
      scene: OnboardingSceneId;
      eyebrow: string;
      title: string;
      description: string;
      mascotLabel: string;
    }
  >
> = {
  tr: {
    all_done: {
      scene: 'breaks',
      eyebrow: 'ZİHNİN TEMİZ',
      title: 'Bugünkü tüm görevler tamamlandı.',
      description:
        'Zihnin temiz. Kısa bir mola verebilir ya da yarın için sakin bir adım ekleyebilirsin.',
      mascotLabel: 'Buti maskotu dinlenerek günün tamamlanmasını kutluyor',
    },
    empty: {
      scene: 'welcome',
      eyebrow: 'SADE BAŞLANGIÇ',
      title: 'İlk görevini ekleyerek gününü sadeleştir.',
      description: 'Önemli adımlarını tek bir yerde topla, gerisini zihninden bırak.',
      mascotLabel: 'Buti maskotu ilk görevini eklemen için seni karşılıyor',
    },
    search_empty: {
      scene: 'tasks',
      eyebrow: 'SONUÇ YOK',
      title: 'Bu aramayla eşleşen görev yok.',
      description:
        'Farklı bir kelime deneyebilir ya da filtreleri temizleyerek tüm listeyi görebilirsin.',
      mascotLabel: 'Buti maskotu arama sonucunun boş olduğunu gösteriyor',
    },
  },
  en: {
    all_done: {
      scene: 'breaks',
      eyebrow: 'CLEAR MIND',
      title: "All of today's tasks are done.",
      description:
        'Your mind is clear. Take a short break or calmly plan one step for tomorrow.',
      mascotLabel: 'Buti mascot relaxing to celebrate completing your day',
    },
    empty: {
      scene: 'welcome',
      eyebrow: 'CLEAN START',
      title: 'Simplify your day by adding your first task.',
      description: 'Capture your key steps in one place and clear your headspace.',
      mascotLabel: 'Buti mascot welcoming you to add your first task',
    },
    search_empty: {
      scene: 'tasks',
      eyebrow: 'NO MATCHES',
      title: 'No tasks match this filter.',
      description: 'Try a different keyword or reset your filters to view the full list.',
      mascotLabel: 'Buti mascot showing there are no matching tasks',
    },
  },
};

/**
 * Grace-over-Guilt felsefesiyle tasarlanmış, sakin ve Buti eşlikli boş durum kartı.
 */
export function EmptyStateCard({ variant, isActive = true, onAction, actionLabel }: EmptyStateCardProps) {
  const { palette } = useAppTheme();
  const material = useMaterial();
  const { lang } = useI18n();
  const mascotName = useMascotName();
  const mascotId = useMascot().mascot ?? 'buti';
  const { pose } = useMascotMoments(mascotId, isActive);
  const content = VARIANT_CONTENT[lang][variant];
  const isPrimaryCta = variant === 'empty';

  return (
    <View>
      <View
        accessible
        accessibilityLabel={`${content.title} ${content.description}`}
        style={[
          styles.card,
          material.card,
          {
            backgroundColor: palette.surface,
            borderColor: palette.borderSubtle,
          },
        ]}
      >
        <View
          accessibilityRole="image"
          accessibilityLabel={withMascotName(content.mascotLabel, mascotName)}
          style={[
            styles.mascotWell,
            material.well,
            {
              backgroundColor: palette.bgSecondary,
              borderColor: palette.borderSubtle,
            },
          ]}
        >
          <MascotAvatar id={mascotId} scene={content.scene} size={86} pose={pose} />
        </View>

        <View style={styles.copyStack}>
          <Text
            style={[
              styles.eyebrow,
              {
                color: variant === 'all_done' ? palette.text.success : palette.inkSubtle,
                fontFamily: FONTS.monoSemiBold,
              },
            ]}
          >
            {content.eyebrow}
          </Text>
          <Text
            style={[
              styles.title,
              { color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700' },
            ]}
          >
            {content.title}
          </Text>
          <Text style={[styles.description, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
            {content.description}
          </Text>
        </View>

        {onAction && actionLabel ? (
          <BevelButton
            tourAnchor={isPrimaryCta ? "task-add" : undefined}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={onAction}
            backgroundColor={isPrimaryCta ? palette.brand.primary : palette.surfaceSecondary}
            pressedBackgroundColor={
              isPrimaryCta ? palette.brand.primaryPressed : palette.surfaceInteractive
            }
            style={[
              styles.actionBtn,
              {
                borderColor: isPrimaryCta ? palette.brand.primaryBorder : palette.borderSubtle,
              },
            ]}
            contentStyle={styles.actionBtnContent}
          >
            <Text
              style={[
                styles.actionBtnText,
                {
                  color: isPrimaryCta ? palette.brand.onPrimary : palette.ink,
                  fontFamily: FONTS.uiBold,
                  fontWeight: '700',
                },
              ]}
            >
              {actionLabel}
            </Text>
          </BevelButton>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  mascotWell: {
    width: 108,
    height: 108,
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyStack: {
    alignItems: 'center',
    gap: 6,
    maxWidth: 300,
  },
  eyebrow: {
    fontSize: 12,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 17,
    lineHeight: 22,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  description: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  actionBtn: {
    marginTop: 4,
    minWidth: 168,
  },
  actionBtnContent: {
    minHeight: 42,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    fontSize: 13,
    letterSpacing: 0.2,
  },
});
