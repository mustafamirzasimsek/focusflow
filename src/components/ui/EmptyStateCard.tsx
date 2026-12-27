import { useCompanion, useMascotName, withMascotName } from '@/context/MascotContext';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MascotAvatar } from '@/components/onboarding/MascotAvatar';
import type { OnboardingSceneId } from '@/components/onboarding/onboardingData';
import { useMascotMoments } from '@/components/onboarding/useMascotMoments';
import { BevelButton } from '@/components/ui/BevelBox';
import type { AppLanguage } from '@/i18n/core';
import { useI18n } from '@/i18n/useI18n';
import { calmCase } from '@/i18n/calmCase';
import { lightLayer, useMaterial } from '@/theme/material';
import { bubbleFront, bubbleLook } from '@/theme/openAir/Bubbles';
import { useAppTheme } from '@/theme/ThemeContext';
import { isOpenAir } from '@/types/todo';
import { FONTS, RADIUS, SPACING, tracking } from '@/theme/tokens';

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
      eyebrow: 'HEPSİ TAMAM',
      title: 'Açık görevin kalmadı.',
      description: 'İstersen biraz dinlen ya da yarın için bir görev ekle.',
      mascotLabel: 'Buti maskotu dinlenerek günün tamamlanmasını kutluyor',
    },
    empty: {
      scene: 'welcome',
      eyebrow: 'BAŞLANGIÇ',
      title: 'İlk görevini ekle.',
      description: 'Yapacağın işi yaz. Bitince kutusuna dokun.',
      mascotLabel: 'Buti maskotu ilk görevini eklemen için seni karşılıyor',
    },
    search_empty: {
      scene: 'tasks',
      eyebrow: 'SONUÇ YOK',
      title: 'Buna uyan görev yok.',
      description: 'Başka bir kelime dene ya da filtreleri temizle.',
      mascotLabel: 'Buti maskotu arama sonucunun boş olduğunu gösteriyor',
    },
  },
  en: {
    all_done: {
      scene: 'breaks',
      eyebrow: 'ALL DONE',
      title: 'No open tasks left.',
      description: 'Take a rest, or add a task for tomorrow.',
      mascotLabel: 'Buti mascot relaxing to celebrate completing your day',
    },
    empty: {
      scene: 'welcome',
      eyebrow: 'START HERE',
      title: 'Add your first task.',
      description: 'Write down what you need to do. Tap its box when it’s done.',
      mascotLabel: 'Buti mascot welcoming you to add your first task',
    },
    search_empty: {
      scene: 'tasks',
      eyebrow: 'NO MATCHES',
      title: 'No tasks match.',
      description: 'Try another word or clear the filters.',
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
  const mascotId = useCompanion();
  const { pose } = useMascotMoments(mascotId, isActive);
  const air = isOpenAir(palette.mode);
  const content = VARIANT_CONTENT[lang][variant];
  const isPrimaryCta = variant === 'empty';

  return (
    <View>
      <View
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
            air ? styles.airWell : material.well,
            air ? null : {
              backgroundColor: palette.bgSecondary,
              borderColor: palette.borderSubtle,
            },
          ]}
        >
          {air && <View pointerEvents="none" aria-hidden style={[styles.airBubble, bubbleLook(BUBBLE)]} />}
          <MascotAvatar id={mascotId} scene={content.scene} size={air ? 118 : 86} pose={pose} />
          {air && <View pointerEvents="none" aria-hidden style={[styles.airBubble, bubbleFront(BUBBLE)]} />}
        </View>

        {/* Yazılar tek durakta okunur. Kart bütün olsaydı ekran okuyucu altındaki düğmeye ulaşamazdı. */}
        <View accessible style={styles.copyStack}>
          <Text
            style={[
              styles.eyebrow,
              {
                color: variant === 'all_done' ? palette.text.success : palette.inkSubtle,
                fontFamily: FONTS.monoSemiBold,
              },
            ]}
          >
            {air ? calmCase(content.eyebrow, lang) : content.eyebrow}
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

const BUBBLE = 132;

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  // Açık Hava: maskot, içine gökyüzü dolmuş büyük bir baloncuğun içinde bekler.
  airWell: { width: BUBBLE, height: BUBBLE, borderRadius: BUBBLE / 2, borderColor: 'transparent',
    ...lightLayer('radial-gradient(circle at 50% 108%, rgba(176, 238, 255, 0.95) 0%, rgba(82, 178, 238, 0.66) 66%, rgba(46, 142, 214, 0.74) 100%)') },
  airBubble: { position: 'absolute', left: -1, top: -1 },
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
    letterSpacing: tracking(0.8),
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
