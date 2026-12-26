import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CheckPixelIcon,
  ClosePixelIcon,
  MemoryCardIcon,
  ThemeConsoleIcon,
  TimerPixelIcon,
} from '@/components/icons/RetroIcons';
import { MascotAvatar } from '@/components/onboarding/MascotAvatar';
import { focusTitle } from '@/components/onboarding/dialogKeys';
import { ProBadge } from '@/components/pro/ProBadge';
import { BevelBox, BevelButton } from '@/components/ui/BevelBox';
import { useSubscription } from '@/context/SubscriptionContext';
import { MOTION_DURATIONS, MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import {
  airRadius,
  FONTS,
  NUMERIC_TEXT_STYLE,
  type Palette,
  RADIUS,
  SPACING,
  THEME_SHADOWS,
} from '@/theme/tokens';
import {
  PRO_PLANS,
  type PaywallTriggerSource,
  type SubscriptionPlanId,
  type SubscriptionPlanSpec,
} from '@/types/subscription';
import { attempt } from '@/utils/attempt';
import { feel } from '@/utils/feel';
import { triggerSelectHaptic } from '@/utils/haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function getHeadlineForSource(source: PaywallTriggerSource): string {
  switch (source) {
    case 'stopwatch':
      return 'Kronometre ve tur kaydını aç.';
    case 'themes':
      return 'Özel koleksiyon temalarını keşfet.';
    case 'analytics':
      return '7 günlük odak ritmini gör.';
    default:
      return 'Odağını bir üst seviyeye taşı.';
  }
}

function getCtaLabel(plan: SubscriptionPlanSpec): string {
  if (plan.id === 'lifetime') {
    return `Ömür Boyu Pro'yu Başlat · ${plan.priceLabel}`;
  }
  if (plan.id === 'yearly') {
    return `Yıllık Pro'yu Başlat · ${plan.priceLabel}`;
  }
  return `Aylık Pro'yu Başlat · ${plan.priceLabel}`;
}

function getActivatedBadgeLabel(planId: SubscriptionPlanId): string {
  if (planId === 'lifetime') return 'ÖMÜR BOYU PRO';
  if (planId === 'yearly') return 'YILLIK PRO';
  return 'AYLIK PRO';
}

interface PlanOptionCardProps {
  plan: SubscriptionPlanSpec;
  selected: boolean;
  disabled: boolean;
  palette: Palette;
  reducedMotion: boolean;
  onSelect: () => void;
}

function PlanOptionCard({
  plan,
  selected,
  disabled,
  palette,
  reducedMotion,
  onSelect,
}: PlanOptionCardProps) {
  const pressProgress = useSharedValue(0);

  const cardAnimatedStyle = useAnimatedStyle(() => {
    const p = pressProgress.get();
    const scale = reducedMotion ? 1 : interpolate(p, [0, 1], [1, 0.985]);
    return {
      transform: [{ scale }],
    };
  }, [pressProgress, reducedMotion]);

  const badgeLabel =
    plan.id === 'lifetime' ? 'EN AVANTAJLI · TEK SEFERLİK' : plan.badge;

  return (
    <AnimatedPressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }} aria-checked={selected}
      accessibilityLabel={`${plan.title} planı, ${plan.priceLabel} ${plan.cadenceLabel}`}
      disabled={disabled}
      onPress={onSelect}
      onPressIn={() => {
        if (!disabled) {
          pressProgress.set(
            reducedMotion
              ? withTiming(1, { duration: MOTION_DURATIONS.instant })
              : withSpring(1, MOTION_SPRINGS.tactile)
          );
        }
      }}
      onPressOut={() => {
        pressProgress.set(
          reducedMotion
            ? withTiming(0, { duration: MOTION_DURATIONS.instant })
            : withSpring(0, MOTION_SPRINGS.tactile)
        );
      }}
      style={[
        styles.planCard,
        cardAnimatedStyle,
        {
          backgroundColor: selected ? palette.surfaceElevated : palette.surface,
          borderColor: selected ? palette.brand.primary : palette.borderSubtle,
          borderWidth: selected ? 1.5 : 1,
        },
        selected ? THEME_SHADOWS[palette.mode].card : undefined,
      ]}
    >
      {selected ? (
        <View
          pointerEvents="none"
          style={[styles.planTopHighlight, { backgroundColor: palette.brand.primary }]}
        />
      ) : null}

      <View style={styles.planTopRow}>
        <View style={styles.planLeftCol}>
          <View style={styles.planTitleRow}>
            <View
              style={[
                styles.radioOuter,
                {
                  borderColor: selected ? palette.brand.primary : palette.borderSubtle,
                  backgroundColor: selected ? palette.brand.primary : palette.bgSecondary,
                },
              ]}
            >
              {selected ? (
                <View
                  style={[
                    styles.radioInner,
                    { backgroundColor: palette.brand.onPrimary },
                  ]}
                />
              ) : null}
            </View>

            <Text
              style={[
                styles.planTitle,
                { color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700' },
              ]}
            >
              {plan.title}
            </Text>

            {badgeLabel ? (
              <View
                style={[
                  styles.planBadge,
                  {
                    backgroundColor:
                      plan.highlight && selected
                        ? palette.brand.primary
                        : palette.brand.primarySoft,
                    borderColor:
                      plan.highlight && selected
                        ? palette.brand.primary
                        : palette.brand.primaryBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.planBadgeText,
                    NUMERIC_TEXT_STYLE,
                    {
                      color:
                        plan.highlight && selected
                          ? palette.brand.onPrimary
                          : palette.text.primary,
                      fontFamily: FONTS.numericBold,
                    },
                  ]}
                >
                  {badgeLabel}
                </Text>
              </View>
            ) : null}
          </View>

          <Text
            style={[
              styles.planSubtitle,
              { color: palette.inkMuted, fontFamily: FONTS.ui },
            ]}
          >
            {plan.subtitle}
          </Text>
        </View>

        <View style={styles.planPriceCol}>
          <Text
            style={[
              styles.planPrice,
              NUMERIC_TEXT_STYLE,
              { color: palette.ink, fontFamily: FONTS.numericBold },
            ]}
          >
            {plan.priceLabel}
          </Text>
          <Text
            style={[
              styles.planCadence,
              { color: palette.inkSubtle, fontFamily: FONTS.mono },
            ]}
          >
            {plan.cadenceLabel}
          </Text>
          {plan.perMonthHint ? (
            <Text
              style={[
                styles.planHint,
                NUMERIC_TEXT_STYLE,
                { color: palette.text.primary, fontFamily: FONTS.numeric },
              ]}
            >
              {plan.perMonthHint}
            </Text>
          ) : null}
        </View>
      </View>
    </AnimatedPressable>
  );
}

function PaywallContent() {
  const { palette, settings } = useAppTheme();
  const { reducedMotion } = useMotionPreference();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const {
    paywallSource,
    purchasingPlanId,
    closePaywall,
    purchasePlan,
    restorePurchases,
  } = useSubscription();

  const compact = height < 720;
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlanId>('lifetime');
  const [showSuccess, setShowSuccess] = useState(false);
  const [activatedPlanId, setActivatedPlanId] = useState<SubscriptionPlanId>('lifetime');
  const [restoreNote, setRestoreNote] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => focusTitle(rootRef.current), []);

  const overlayOpacity = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      overlayOpacity.set(1);
      return;
    }
    overlayOpacity.set(
      withTiming(1, {
        duration: MOTION_DURATIONS.fast,
        easing: Easing.out(Easing.cubic),
      })
    );
  }, [overlayOpacity, reducedMotion]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!purchasingPlanId) {
        closePaywall();
      }
      return true;
    });
    return () => sub.remove();
  }, [closePaywall, purchasingPlanId]);

  const selectedPlan =
    PRO_PLANS.find((plan) => plan.id === selectedPlanId) ?? PRO_PLANS[0];
  const isBusy = purchasingPlanId !== null || isRestoring;

  const handleSelectPlan = useCallback(
    (planId: SubscriptionPlanId) => {
      if (isBusy || planId === selectedPlanId) return;
      void triggerSelectHaptic(settings.hapticsEnabled);
      setRestoreNote(null);
      setSelectedPlanId(planId);
    },
    [isBusy, selectedPlanId, settings.hapticsEnabled]
  );

  const handlePurchase = useCallback(async () => {
    if (isBusy) return;
    setRestoreNote(null);
    void triggerSelectHaptic(settings.hapticsEnabled);
    const ok = await purchasePlan(selectedPlanId);
    if (ok) {
      feel('saved', settings);
      setActivatedPlanId(selectedPlanId);
      setShowSuccess(true);
    }
  }, [
    isBusy,
    purchasePlan,
    selectedPlanId,
    settings,
  ]);

  const handleRestore = useCallback(async () => {
    if (isBusy) return;
    setIsRestoring(true);
    setRestoreNote(null);
    await attempt(async () => {
      const restored = await restorePurchases();
      if (restored) {
        feel('saved', settings);
        setShowSuccess(true);
      } else {
        void triggerSelectHaptic(settings.hapticsEnabled);
        setRestoreNote('Aktif satın alım kaydı bulunamadı.');
      }
    }, () => setIsRestoring(false));
  }, [isBusy, restorePurchases, settings]);

  const rootAnimatedStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.get(),
  }));

  const topPad = Math.max(insets.top, compact ? 10 : 16);
  const bottomPad = Math.max(insets.bottom, compact ? 12 : 18);

  const valueItems = [
    {
      id: 'stopwatch',
      title: 'Kronometre + Tur Kaydı',
      desc: 'Milisaniye hassasiyeti, en hızlı/yavaş tur analizi',
      icon: <TimerPixelIcon size={15} color={palette.brand.primary} />,
    },
    {
      id: 'themes',
      title: 'Özel Pro Temalar',
      desc: 'Obsidyen Kehribar ve Stüdyo Adaçayı koleksiyonları',
      icon: <ThemeConsoleIcon size={15} color={palette.brand.primary} />,
    },
    {
      id: 'analytics',
      title: '7 Günlük Aktivite & Seri',
      desc: 'Haftalık odak ritmi ve haftada iki gün dinlenmeye yer açan seri',
      icon: <MemoryCardIcon size={15} color={palette.brand.primary} />,
    },
    {
      id: 'lifetime',
      title: 'Ömür Boyu Tek Seferlik Erişim',
      desc: 'Abonelik olmadan tüm Pro araçlara kalıcı sahiplik',
      icon: <CheckPixelIcon size={15} color={palette.brand.primary} />,
    },
  ];

  return (
    <Animated.View
      ref={rootRef}
      role="dialog"
      aria-modal
      accessibilityLabel="Butino Pro"
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        styles.overlayRoot,
        rootAnimatedStyle,
        {
          backgroundColor: palette.bg,
          paddingTop: topPad,
          paddingBottom: bottomPad,
        },
      ]}
    >
      <View style={styles.shell}>
        {/* Üst Bar */}
        <View style={styles.headerRow}>
          <ProBadge
            label={showSuccess ? getActivatedBadgeLabel(activatedPlanId) : 'BUTINO PRO'}
            active
            size="sm"
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Butino Pro penceresini kapat"
            disabled={purchasingPlanId !== null}
            onPress={closePaywall}
            style={styles.closeHit}
          >
            {({ pressed }) => (
              <View
                style={[
                  styles.closeBtn,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderSubtle,
                    opacity: purchasingPlanId !== null ? 0.45 : pressed ? 0.75 : 1,
                  },
                ]}
              >
                <ClosePixelIcon size={14} color={palette.inkMuted} />
              </View>
            )}
          </Pressable>
        </View>

        {showSuccess ? (
          <View style={styles.successWrap}>
            <View style={styles.successHero}>
              <MascotAvatar scene="finish" size={compact ? 92 : 108} proCrown celebrating />

              <Text
                accessibilityRole="header"
                style={[
                  styles.successTitle,
                  { color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700' },
                ]}
              >
                Butino Pro Aktif!
              </Text>

              <Text
                style={[
                  styles.successSubtitle,
                  { color: palette.inkMuted, fontFamily: FONTS.ui },
                ]}
              >
                Kronometre, koleksiyon temaları ve 7 günlük odak analizi artık hazır.
              </Text>
            </View>

            <View style={styles.successPills}>
              {['Kronometre', 'Pro Temalar', '7 Günlük Seri'].map((item) => (
                <View
                  key={item}
                  style={[
                    styles.successPill,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderSubtle,
                    },
                  ]}
                >
                  <CheckPixelIcon size={12} color={palette.success} />
                  <Text
                    style={[
                      styles.successPillText,
                      NUMERIC_TEXT_STYLE,
                      { color: palette.ink, fontFamily: FONTS.uiMedium, fontWeight: '500' },
                    ]}
                  >
                    {item}
                  </Text>
                </View>
              ))}
            </View>

            <BevelButton
              accessibilityRole="button"
              accessibilityLabel="Uygulamaya Dön"
              onPress={closePaywall}
              backgroundColor={palette.brand.primary}
              pressedBackgroundColor={palette.brand.primaryPressed}
              style={styles.fullWidthBtn}
              contentStyle={styles.primaryCtaContent}
            >
              <Text
                style={[
                  styles.primaryCtaText,
                  { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold, fontWeight: '700' },
                ]}
              >
                Uygulamaya Dön
              </Text>
            </BevelButton>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContent,
              compact && styles.scrollContentCompact,
            ]}
          >
            {/* Hero */}
            <View style={[styles.heroBlock, compact && styles.heroBlockCompact]}>
              <MascotAvatar
                scene="finish"
                size={compact ? 74 : 88}
                proCrown
                celebrating={false}
              />

              <Text
                accessibilityRole="header"
                style={[
                  styles.headline,
                  compact && styles.headlineCompact,
                  NUMERIC_TEXT_STYLE,
                  { color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700' },
                ]}
              >
                {getHeadlineForSource(paywallSource)}
              </Text>

              <Text
                style={[
                  styles.subheadline,
                  { color: palette.inkMuted, fontFamily: FONTS.ui },
                ]}
              >
                Hassas kronometre, koleksiyon temaları ve haftalık odak analizi tek pakette.
              </Text>
            </View>

            {/* 4 Değer Satırı */}
            <BevelBox
              variant="raised"
              backgroundColor={palette.surface}
              innerStyle={styles.valueCardInner}
            >
              {valueItems.map((item, idx) => (
                <React.Fragment key={item.id}>
                  {idx > 0 ? (
                    <View
                      style={[styles.valueDivider, { backgroundColor: palette.divider }]}
                    />
                  ) : null}
                  <View style={styles.valueRow}>
                    <View
                      style={[
                        styles.valueIconBox,
                        {
                          backgroundColor: palette.brand.primarySoft,
                          borderColor: palette.brand.primaryBorder,
                        },
                      ]}
                    >
                      {item.icon}
                    </View>
                    <View style={styles.valueCopy}>
                      <Text
                        style={[
                          styles.valueTitle,
                          NUMERIC_TEXT_STYLE,
                          { color: palette.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
                        ]}
                      >
                        {item.title}
                      </Text>
                      <Text
                        style={[
                          styles.valueDesc,
                          { color: palette.inkMuted, fontFamily: FONTS.ui },
                        ]}
                      >
                        {item.desc}
                      </Text>
                    </View>
                  </View>
                </React.Fragment>
              ))}
            </BevelBox>

            {/* 3 Plan Seçici */}
            <View accessibilityRole="radiogroup" style={styles.planList}>
              {PRO_PLANS.map((plan) => (
                <PlanOptionCard
                  key={plan.id}
                  plan={plan}
                  selected={selectedPlanId === plan.id}
                  disabled={isBusy}
                  palette={palette}
                  reducedMotion={reducedMotion}
                  onSelect={() => handleSelectPlan(plan.id)}
                />
              ))}
            </View>

            {/* Ana CTA + Sandbox Notu */}
            <View style={styles.footerBlock}>
              <BevelButton
                accessibilityRole="button"
                accessibilityLabel={getCtaLabel(selectedPlan)}
                accessibilityState={{ busy: purchasingPlanId !== null }} aria-busy={purchasingPlanId !== null}
                disabled={isBusy}
                onPress={() => {
                  void handlePurchase();
                }}
                backgroundColor={palette.brand.primary}
                pressedBackgroundColor={palette.brand.primaryPressed}
                style={styles.fullWidthBtn}
                contentStyle={styles.primaryCtaContent}
              >
                {purchasingPlanId !== null ? (
                  <ActivityIndicator size="small" color={palette.brand.onPrimary} />
                ) : (
                  <Text
                    style={[
                      styles.primaryCtaText,
                      NUMERIC_TEXT_STYLE,
                      { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold, fontWeight: '700' },
                    ]}
                  >
                    {getCtaLabel(selectedPlan)}
                  </Text>
                )}
              </BevelButton>

              {restoreNote ? (
                <Text
                  style={[
                    styles.restoreNote,
                    { color: palette.inkMuted, fontFamily: FONTS.mono },
                  ]}
                >
                  {restoreNote}
                </Text>
              ) : null}

              <View style={styles.metaFooterRow}>
                <Text
                  style={[
                    styles.sandboxNote,
                    { color: palette.inkSubtle, fontFamily: FONTS.ui },
                  ]}
                >
                  Deneme modu — Gerçek ücret alınmaz
                </Text>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Satın Alımları Geri Yükle"
                  disabled={isBusy}
                  onPress={() => {
                    void handleRestore();
                  }}
                  style={({ pressed }) => [
                    styles.restoreBtn,
                    { opacity: isBusy ? 0.45 : pressed ? 0.7 : 1 },
                  ]}
                >
                  <Text
                    style={[
                      styles.restoreBtnText,
                      { color: palette.inkMuted, fontFamily: FONTS.uiMedium, fontWeight: '500' },
                    ]}
                  >
                    {isRestoring ? 'Kontrol ediliyor...' : 'Satın Alımları Geri Yükle'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        )}
      </View>
    </Animated.View>
  );
}

/**
 * Butino Pro tam ekran üyelik ve yükseltme paywall ekranı.
 */
export function PaywallModal() {
  const { paywallVisible, paywallSource } = useSubscription();

  if (!paywallVisible) {
    return null;
  }

  return <PaywallContent key={`paywall-${paywallSource}`} />;
}

const styles = StyleSheet.create({
  overlayRoot: {
    zIndex: 110,
    elevation: 110,
  },
  shell: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: SPACING.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  closeHit: { width: 44, height: 44, margin: -6, alignItems: 'center', justifyContent: 'center' },
  closeBtn: {
    width: 32,
    height: 32,
    borderWidth: 1,
    borderRadius: airRadius('key'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: SPACING.lg,
    gap: 14,
  },
  scrollContentCompact: {
    gap: 10,
    paddingBottom: SPACING.md,
  },
  heroBlock: {
    alignItems: 'center',
    gap: 8,
    paddingTop: 2,
  },
  heroBlockCompact: {
    gap: 5,
  },
  headline: {
    fontSize: 23,
    lineHeight: 29,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  headlineCompact: {
    fontSize: 20,
    lineHeight: 25,
  },
  subheadline: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 336,
  },
  valueCardInner: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  valueDivider: {
    height: 1,
    width: '100%',
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  valueIconBox: {
    width: 28,
    height: 28,
    borderWidth: 1,
    borderRadius: airRadius('key'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueCopy: {
    flex: 1,
    gap: 1,
  },
  valueTitle: {
    fontSize: 13,
    lineHeight: 17,
  },
  valueDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  planList: {
    gap: 8,
  },
  planCard: {
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    position: 'relative',
    overflow: 'hidden',
  },
  planTopHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
  },
  planTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  planLeftCol: {
    flex: 1,
    gap: 4,
  },
  planTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  radioOuter: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  planTitle: {
    fontSize: 14,
  },
  planBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  planBadgeText: {
    fontSize: 9.5,
    letterSpacing: 0.3,
  },
  planSubtitle: {
    fontSize: 12,
    lineHeight: 16,
    paddingLeft: 22,
  },
  planPriceCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    minWidth: 74,
  },
  planPrice: {
    fontSize: 15,
    lineHeight: 19,
  },
  planCadence: {
    fontSize: 12,
    lineHeight: 15,
  },
  planHint: {
    fontSize: 12,
    lineHeight: 15,
    marginTop: 1,
  },
  footerBlock: {
    gap: 10,
    paddingTop: 2,
  },
  fullWidthBtn: {
    width: '100%',
  },
  primaryCtaContent: {
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  primaryCtaText: {
    fontSize: 13.5,
    letterSpacing: 0.2,
  },
  restoreNote: {
    fontSize: 12,
    textAlign: 'center',
  },
  metaFooterRow: {
    alignItems: 'center',
    gap: 6,
  },
  sandboxNote: {
    fontSize: 12,
    textAlign: 'center',
  },
  restoreBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  restoreBtnText: {
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  successWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
    paddingBottom: 24,
  },
  successHero: {
    alignItems: 'center',
    gap: 10,
  },
  successTitle: {
    fontSize: 26,
    lineHeight: 32,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 320,
  },
  successPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  successPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  successPillText: {
    fontSize: 12,
  },
});
