import { hasOwnFinish, isOpenAir } from '@/types/todo';
import { useTourAnchor } from '@/components/onboarding/tourAnchor';
import { LIQUID_DOCK_CLEARANCE } from '@/theme/glassTokens';
import React, { useEffect, useState } from 'react';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmailWebCard } from '@/components/auth/EmailWebCard';
import { emailWebAccounts, emailWebRedirect, isSupabaseConfigured } from '@/lib/supabase';
import { AuthTerminalCard } from '@/components/auth/AuthTerminalCard';
import {
  LogoutPixelIcon,
  LowPolyCrystal,
  MemoryCardIcon,
  SettingsPixelIcon,
  ShieldPixelIcon,
  ThemeConsoleIcon,
  TimerPixelIcon,
} from '@/components/icons/RetroIcons';
import { ModuleBadge } from '@/components/icons/ModuleBadge';
import { ProBadge } from '@/components/pro/ProBadge';
import { DeleteAccountCard } from '@/components/profile/DeleteAccountCard';
import { FocusInsightsCard } from '@/components/profile/FocusInsightsCard';
import { BevelButton } from '@/components/ui/BevelBox';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { useI18n } from '@/i18n/useI18n';
import { getPlanLabel } from '@/storage/subscriptionStorage';
import { SHOW_SUBSCRIPTIONS } from '@/types/subscription';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { useGel } from '@/theme/openAir/gel';
import { SOFT_DOCK } from '@/theme/openAir/softFoot';
import {
  airRadius,
  FONTS,
  NUMERIC_TEXT_STYLE,
  MIN_TOUCH_TARGET,
  RADIUS,
  SPACING,
  THEME_SHADOWS,
  type Palette,
  tracking,
} from '@/theme/tokens';
import { AVATAR_PRESETS, type AvatarPresetId } from '@/types/auth';
import { attempt } from '@/utils/attempt';
import { feel } from '@/utils/feel';
import { triggerSelectHaptic } from '@/utils/haptics';
import { sumRecentFocusMinutes } from '@/utils/focusSummary';

type ProfileField = 'displayName' | 'username';

interface StatCardSpec {
  id: string;
  label: string;
  numberText: string;
  unitText?: string;
  dotColor: string;
  accessibilityLabel: string;
}

function renderAvatarIcon(
  presetId: AvatarPresetId,
  size: number,
  selected: boolean,
  palette: Palette,
  motionActive: boolean
) {
  const iconColor = selected ? palette.brand.primary : palette.inkMuted;
  if (presetId === 'crystal') {
    return (
      <LowPolyCrystal
        size={size}
        motionActive={motionActive}
        primaryColor={iconColor}
        lightColor={selected ? palette.brand.primaryMuted : palette.inkSubtle}
        darkColor={selected ? palette.brand.primaryPressed : palette.borderSubtle}
      />
    );
  }
  if (presetId === 'memory_card') return <MemoryCardIcon size={size} color={iconColor} />;
  if (presetId === 'hourglass') return <TimerPixelIcon size={size} color={iconColor} />;
  return <ShieldPixelIcon size={size} color={iconColor} />;
}

export default function ProfileScreen({ isActive = true }: { isActive?: boolean } = {}) {
  const { palette, settings, toggleThemeMode } = useAppTheme();
  const gel = useGel();
  const material = useMaterial();
  const ultra = hasOwnFinish(settings.themeMode);
  const liquidWeb = Platform.OS === 'web' && (settings.liquidGlass || ultra);
  const air = isOpenAir(settings.themeMode);
  const seeThrough = settings.liquidGlass || ultra;
  const profileHeaderAnchor = useTourAnchor('profile-header');
  const accountAnchor = useTourAnchor('account');
  const { lang, t } = useI18n();
  const { user, profile, authLoading, signOut, updateProfile, recoveringPassword } = useAuth();
  const { isPro, tier, activatedAt, openPaywall } = useSubscription();
  const {
    stats,
    dailyStats,
    focusHistory,
    sessionLog,
    syncStatus,
    openSettings,
    showToast,
  } = useAppData();
  const router = useRouter();
  const callbackParams = useLocalSearchParams();
  const hasCallbackCode = !!callbackParams.code;
  const hasCallbackError = !!(callbackParams.error || callbackParams.error_code);
  useEffect(() => {
    if (!emailWebAccounts || authLoading || !(hasCallbackCode || hasCallbackError)) return;
    // Expo Router also retains its initial query params after the Auth SDK
    // removes the one-time code from window.history.
    router.replace('/profile');
    if (hasCallbackError || (hasCallbackCode && !user)) {
      showToast(t('Bağlantı kullanılamadı. Aynı tarayıcıda yeni bir bağlantı iste.',
        'The link could not be used. Request a new link in the same browser.'));
    }
  }, [authLoading, hasCallbackCode, hasCallbackError, router, showToast, t, user]);

  const shadows = THEME_SHADOWS[palette.mode];

  const [draftDisplayName, setDraftDisplayName] = useState<string | null>(null);
  const [draftUsername, setDraftUsername] = useState<string | null>(null);
  const [draftAvatar, setDraftAvatar] = useState<AvatarPresetId | null>(null);
  const [draftGoal, setDraftGoal] = useState<number | null>(null);
  const [focusedField, setFocusedField] = useState<ProfileField | null>(null);
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const displayName = draftDisplayName ?? profile?.display_name ?? '';
  const username = draftUsername ?? profile?.username ?? '';
  const avatarPreset = draftAvatar ?? profile?.avatar_preset ?? 'crystal';
  const { width, fontScale } = useWindowDimensions();
  const stackIdentity = width / Math.max(1, fontScale) <= 360;
  const dailyGoal = draftGoal ?? profile?.daily_goal_sessions ?? 4;

  const hasChanges =
    draftDisplayName !== null ||
    draftUsername !== null ||
    draftAvatar !== null ||
    draftGoal !== null;

  const handleSaveProfile = async () => {
    setProfileError(null);
    const trimmedUsername = username.trim();
    if (trimmedUsername.length > 0 && trimmedUsername.length < 3) {
      setProfileError(
        t('Kullanıcı adı en az 3 karakter olmalı.', 'Username must be at least 3 characters.')
      );
      return;
    }

    setSaving(true);
    await attempt(async () => {
      const res = await updateProfile({
        display_name: displayName.trim() || null,
        username: trimmedUsername || null,
        avatar_preset: avatarPreset,
        daily_goal_sessions: dailyGoal,
      });

      if (!res.ok) {
        setProfileError(res.error ?? t('Profil güncellenemedi.', 'Could not update profile.'));
      } else {
        feel('saved', settings);
        setDraftDisplayName(null);
        setDraftUsername(null);
        setDraftAvatar(null);
        setDraftGoal(null);
        showToast(t('Profil kaydedildi', 'Profile saved'));
      }
    }, () => setSaving(false));
  };

  const resetProfileDrafts = () => {
    setDraftDisplayName(null);
    setDraftUsername(null);
    setDraftAvatar(null);
    setDraftGoal(null);
  };

  const handleSignOut = async () => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    resetProfileDrafts();
    const didSignOut = await signOut();
    showToast(didSignOut
      ? t('Çıkış yapıldı', 'Signed out')
      : t('Çıkış yapılamadı. Tekrar dene.', 'Could not sign out. Please try again.'));
  };

  const goalProgressBlocks = Math.min(
    10,
    Math.round((dailyStats.completedSessions / Math.max(1, dailyGoal)) * 10)
  );
  const goalReached = dailyStats.completedSessions >= dailyGoal;

  const syncColor =
    syncStatus === 'synced'
      ? palette.success
      : syncStatus === 'syncing'
      ? palette.warning
      : syncStatus === 'error'
      ? palette.danger
      : palette.inkMuted;

  const syncLabel =
    syncStatus === 'synced'
      ? t('Bulut', 'Cloud')
      : syncStatus === 'syncing'
      ? t('Eşitleniyor', 'Syncing')
      : syncStatus === 'error'
      ? t('Hata', 'Error')
      : t('Cihazda', 'On device');

  const recordedMinutes = sumRecentFocusMinutes(focusHistory, new Date());
  const onlyMinutesToday = dailyStats.completedSessions === 0 && dailyStats.totalFocusMinutes > 0;
  const statRows: [StatCardSpec, StatCardSpec][] = [
    [
      {
        id: 'active',
        label: t('Açık görev', 'Open tasks'),
        numberText: String(stats.activeCount),
        dotColor: palette.brand.primary,
        accessibilityLabel: t(
          `Açık görev sayısı: ${stats.activeCount}`,
          `Open tasks: ${stats.activeCount}`
        ),
      },
      {
        id: 'completed',
        label: t('Tamamlanan', 'Completed'),
        numberText: String(stats.completedCount),
        dotColor: palette.success,
        accessibilityLabel: t(
          `Tamamlanan görev sayısı: ${stats.completedCount}`,
          `Completed tasks: ${stats.completedCount}`
        ),
      },
    ],
    [
      {
        id: 'today',
        label: t('Bugünkü odak', 'Focus today'),
        // Erken bitirilen odağın dakikaları sayılır ama oturum sayılmaz: "0 oturum" yerine çalışılan süre yazar.
        numberText: String(onlyMinutesToday ? dailyStats.totalFocusMinutes : dailyStats.completedSessions),
        unitText: onlyMinutesToday ? t('dk', 'min') : t('oturum', dailyStats.completedSessions === 1 ? 'session' : 'sessions'),
        dotColor: palette.warning,
        accessibilityLabel: onlyMinutesToday
          ? t(`Bugünkü odak süresi: ${dailyStats.totalFocusMinutes} dakika`, `Focus time today: ${dailyStats.totalFocusMinutes} minutes`)
          : t(
            `Bugün tamamlanan odak oturumu: ${dailyStats.completedSessions}`,
            `Focus sessions completed today: ${dailyStats.completedSessions}`
          ),
      },
      {
        id: 'total',
        label: t('Son 14 gün', 'Last 14 days'),
        numberText: String(recordedMinutes),
        unitText: t('dk', 'min'),
        dotColor: palette.violet,
        accessibilityLabel: t(
          `Son 14 günde cihazda kayıtlı odak süresi: ${recordedMinutes} dakika`,
          `Focus time recorded on this device in the last 14 days: ${recordedMinutes} minutes`
        ),
      },
    ],
  ];

  const formattedActivatedDate = activatedAt
    ? new Date(activatedAt).toLocaleDateString(lang === 'en' ? 'en-US' : 'tr-TR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

  const renderProFlagshipCard = () => (
    <View style={shadows.card}>
      <View
        style={[
          styles.proCard,
          {
            backgroundColor: palette.surface,
            borderColor: palette.brand.primaryBorder,
          },
        ]}
      >
        <View style={[styles.proTopRim, { backgroundColor: palette.brand.primary }]} />
        {isPro ? (
          <View style={styles.proCardBody}>
            <View style={styles.proHeaderRow}>
              <ProBadge
                label={
                  tier === 'lifetime'
                    ? 'ÖMÜR BOYU ÜYE'
                    : getPlanLabel(tier).toUpperCase()
                }
                active
                size="sm"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Butino Pro planını yönet"
                onPress={() => {
                  void triggerSelectHaptic(settings.hapticsEnabled);
                  openPaywall('profile');
                }}
                style={({ pressed }) => [
                  styles.managePlanBtn,
                  {
                    backgroundColor: pressed
                      ? palette.surfaceInteractive
                      : palette.bgSecondary,
                    borderColor: palette.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.managePlanText,
                    { color: palette.ink, fontFamily: FONTS.uiSemiBold },
                  ]}
                >
                  Planı Yönet
                </Text>
              </Pressable>
            </View>

            <Text
              style={[
                styles.proTitle,
                { color: palette.ink, fontFamily: FONTS.uiBold },
              ]}
            >
              Butino Pro Aktif
            </Text>
            <Text
              style={[
                styles.proSubtitle,
                NUMERIC_TEXT_STYLE,
                { color: palette.inkMuted, fontFamily: FONTS.ui },
              ]}
            >
              {formattedActivatedDate
                ? `Aktivasyon: ${formattedActivatedDate} · Tüm Pro araçları açık`
                : 'Kronometre, özel temalar ve odak analizi aktif'}
            </Text>
          </View>
        ) : (
          <View style={styles.proCardBody}>
            <View style={styles.proHeaderRow}>
              <ProBadge label="BUTINO PRO" size="sm" />
              <Text
                style={[
                  styles.proEyebrowHint,
                  { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
                ]}
              >
                ÖMÜR BOYU SEÇENEĞİ
              </Text>
            </View>

            <Text
              style={[
                styles.proTitle,
                { color: palette.ink, fontFamily: FONTS.uiBold },
              ]}
            >
              Odağını bir üst seviyeye taşı.
            </Text>
            <Text
              style={[
                styles.proSubtitle,
                { color: palette.inkMuted, fontFamily: FONTS.ui },
              ]}
            >
              Kronometre ve tur kaydı, koleksiyon temaları ve odak analizi.
            </Text>

            <BevelButton
              accessibilityRole="button"
              accessibilityLabel="Butino Pro planlarını incele"
              onPress={() => {
                void triggerSelectHaptic(settings.hapticsEnabled);
                openPaywall('profile');
              }}
              backgroundColor={palette.brand.primary}
              pressedBackgroundColor={palette.brand.primaryPressed}
              style={{ borderColor: palette.brand.primaryBorder }}
              contentStyle={styles.proCtaContent}
            >
              <Text
                style={[
                  styles.proCtaText,
                  { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold },
                ]}
              >
                Butino Pro&apos;yu Keşfet
              </Text>
            </BevelButton>
          </View>
        )}
      </View>
    </View>
  );

  const renderTonalMetrics = () => (
    <View style={styles.statsSection}>
      <View style={styles.sectionHeaderRow}>
        <Text
          style={[
            styles.sectionEyebrow,
            { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
          ]}
        >
          {t('ÖZET', 'OVERVIEW')}
        </Text>
        <Text
          style={[
            styles.sectionMeta,
            NUMERIC_TEXT_STYLE,
            { color: palette.inkMuted, fontFamily: FONTS.mono },
          ]}
        >
          {stats.completedCount}/{stats.totalCount} {t('görev', 'tasks')}
        </Text>
      </View>

      <View style={styles.statsStack}>
        {statRows.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.statsRow}>
            {row.map((stat) => (
              <View
                key={stat.id}
                accessible
                accessibilityLabel={stat.accessibilityLabel}
                style={[
                  styles.statTile,
                  material.row,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderSubtle,
                  },
                ]}
              >
                <View style={styles.statTopRow}>
                  <Text
                    style={[
                      styles.statLabel,
                      { color: palette.inkMuted, fontFamily: FONTS.uiMedium },
                    ]}
                  >
                    {stat.label}
                  </Text>
                  <View style={[styles.statDot, gel.dot, { backgroundColor: gel.tint(stat.dotColor) }]} />
                </View>

                <View style={styles.statValueRow}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.statValue,
                      NUMERIC_TEXT_STYLE,
                      { color: palette.ink, fontFamily: FONTS.numericBold },
                    ]}
                  >
                    {stat.numberText}
                  </Text>
                  {stat.unitText ? (
                    <Text
                      style={[
                        styles.statUnit,
                        NUMERIC_TEXT_STYLE,
                        { color: palette.inkMuted, fontFamily: FONTS.numeric },
                      ]}
                    >
                      {stat.unitText}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <View style={[styles.safeArea, !seeThrough && { backgroundColor: palette.bg }]}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={air && SOFT_DOCK}
          contentContainerStyle={[styles.scrollContent, air && styles.airTop, liquidWeb && { paddingBottom: SPACING.xxl + LIQUID_DOCK_CLEARANCE }]}
        >
          {/* Asimetrik Editoryal Profil Üst Bandı */}
          <View style={[styles.editorialMasthead, air && styles.airMasthead]}>
            <View style={[styles.mastheadBrand, air && styles.airBrand]}>
              <ModuleBadge kind="profile" palette={palette} />
              <View ref={profileHeaderAnchor} collapsable={false} style={styles.mastheadLeft}>
              <Text
                style={[
                  styles.mastheadEyebrow,
                  { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
                ]}
              >
                  {t('HESAP', 'ACCOUNT')}
              </Text>
              <View style={styles.mastheadTitleRow}>
                <Text
                  accessibilityRole="header"
                  style={[styles.mastheadTitle, { color: palette.ink, fontFamily: FONTS.displayBold }]}
                >
                  {t('Profil', 'Profile')}
                </Text>
                {isPro ? <ProBadge active size="sm" /> : null}
              </View>
              </View>
            </View>

          <View style={styles.headerActions}>
            <BevelButton
              accessibilityLabel={t('Temayı değiştir', 'Switch theme')}
              backgroundColor={palette.surface}
              pressedBackgroundColor={palette.surfaceInteractive}
              onPress={toggleThemeMode}
              contentStyle={styles.utilityBtn}
            >
              <ThemeConsoleIcon size={17} color={palette.ink} />
            </BevelButton>

            <BevelButton
              accessibilityLabel={t('Ayarlar', 'Settings')}
              backgroundColor={palette.surface}
              pressedBackgroundColor={palette.surfaceInteractive}
              onPress={openSettings}
              contentStyle={styles.utilityBtn}
            >
              <SettingsPixelIcon size={17} color={palette.ink} />
            </BevelButton>
          </View>
        </View>



        {!authLoading && recoveringPassword ? <EmailWebCard recovery /> : null}
        {!authLoading && !recoveringPassword && !user && !emailWebAccounts && Platform.OS === 'web' &&
          process.env.EXPO_PUBLIC_BUTINO_PRIVATE_PREVIEW === 'true' ? (
          <View ref={accountAnchor} collapsable={false} style={[styles.storageNote, material.row, { backgroundColor: palette.surface, borderColor: palette.borderSubtle }]}>
            <View aria-hidden style={[styles.storageGlyph, { backgroundColor: palette.brand.primarySoft }]}>
              <ShieldPixelIcon size={17} color={palette.brand.primary} />
            </View>
            <View style={styles.storageCopy}>
              <Text accessibilityRole="header" style={{ color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700', fontSize: 14 }}>
                {t('E-posta hesabı', 'Email account')}
              </Text>
              <Text style={{ color: palette.inkMuted, fontFamily: FONTS.ui, fontSize: 13, lineHeight: 19 }}>
                {t('Bu özel sürüm misafir modunda. Mevcut hesabınla canlı demoda giriş yapabilirsin. İki sürümün cihaz kayıtları ayrı.',
                  'This private preview uses guest mode. You can sign in to your existing account on the live demo. Local data stays separate.')}
              </Text>
              <Link href={emailWebRedirect} target="_blank" rel="noopener noreferrer"
                style={{
                  display: 'flex', minHeight: MIN_TOUCH_TARGET, paddingHorizontal: 10, paddingVertical: 10,
                  alignItems: 'center', marginTop: 5, borderStyle: 'solid', borderWidth: 1, borderRadius: RADIUS.md,
                  borderColor: palette.brand.primaryBorder, backgroundColor: palette.brand.primarySoft,
                  color: palette.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600',
                }}>
                {t('Canlı demoda giriş yap', 'Sign in on the live demo')}
              </Link>
            </View>
          </View>
        ) : null}

        <FocusInsightsCard
          isActive={isActive}
          history={focusHistory}
          entries={sessionLog}
          dailyGoalMinutes={dailyGoal * 25}
          onOpenFocus={() => router.navigate('/pomodoro')}
        />

        {authLoading ? (
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={t('Hesap durumu yükleniyor', 'Loading account status')}
            style={styles.loadingState}
          >
            <ActivityIndicator size="small" color={palette.brand.primary} />
          </View>
        ) : recoveringPassword ? null : !user ? (
          <View style={styles.signedOutStack}>
            {renderTonalMetrics()}
        <View style={[styles.storageNote, material.row, { backgroundColor: palette.surface, borderColor: palette.borderSubtle }]}>
          <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
            style={[styles.storageGlyph, { backgroundColor: palette.brand.primarySoft }]}>
            <ShieldPixelIcon size={17} color={palette.brand.primary} />
          </View>
          <View style={styles.storageCopy}>
            <Text style={{ color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700', fontSize: 14 }}>
              {t('Bu cihazda saklanıyor', 'Stored on this device')}
            </Text>
            <Text style={{ color: palette.inkMuted, fontFamily: FONTS.ui, fontSize: 13, lineHeight: 19 }}>
              {user
                ? t('Görevlerin ve odak geçmişin bu cihazda kalır. Hesabın giriş ve profil içindir.',
                    'Your tasks and focus history stay on this device. Your account is for sign-in and profile.')
                : t('Hesap açmadan kullanabilirsin. Görevler, geri sayımlar ve odak geçmişi bu cihazda kalır.',
                    'No account needed. Tasks, countdowns and focus history stay on this device.')}
            </Text>
          </View>
        </View>
            {emailWebAccounts ? <EmailWebCard /> : null}
            {SHOW_SUBSCRIPTIONS ? renderProFlagshipCard() : null}
            {/* A build without Supabase keys has no account server: show no sign-in form that can only fail. */}
            {!emailWebAccounts && isSupabaseConfigured ? <AuthTerminalCard /> : null}
          </View>
        ) : (
          <View style={styles.dashboard}>
            {/* Tonal 2x2 İstatistik Karoları */}
            {renderTonalMetrics()}
        <View style={[styles.storageNote, material.row, { backgroundColor: palette.surface, borderColor: palette.borderSubtle }]}>
          <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
            style={[styles.storageGlyph, { backgroundColor: palette.brand.primarySoft }]}>
            <ShieldPixelIcon size={17} color={palette.brand.primary} />
          </View>
          <View style={styles.storageCopy}>
            <Text style={{ color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700', fontSize: 14 }}>
              {t('Bu cihazda saklanıyor', 'Stored on this device')}
            </Text>
            <Text style={{ color: palette.inkMuted, fontFamily: FONTS.ui, fontSize: 13, lineHeight: 19 }}>
              {user
                ? t('Görevlerin ve odak geçmişin bu cihazda kalır. Hesabın giriş ve profil içindir.',
                    'Your tasks and focus history stay on this device. Your account is for sign-in and profile.')
                : t('Hesap açmadan kullanabilirsin. Görevler, geri sayımlar ve odak geçmişi bu cihazda kalır.',
                    'No account needed. Tasks, countdowns and focus history stay on this device.')}
            </Text>
          </View>
        </View>
            {SHOW_SUBSCRIPTIONS ? renderProFlagshipCard() : null}
            {/* Asimetrik Kimlik & Tercih Kartı */}
            <View>
              <View
                style={[
                  styles.identityCard,
                  material.card,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderSubtle,
                  },
                ]}
              >
                <View style={[styles.identityHeader, stackIdentity && styles.identityStacked, { borderBottomColor: palette.divider }]}>
                  <View
                    style={[
                      styles.avatarHeroFrame,
                      {
                        backgroundColor: palette.surfaceSecondary,
                        borderColor: palette.borderSubtle,
                      },
                    ]}
                  >
                    {renderAvatarIcon(avatarPreset, 26, true, palette, isActive)}
                  </View>

                  <View style={[styles.identityText, stackIdentity && styles.identityTextStacked]}>
                    <Text
                      numberOfLines={stackIdentity ? 2 : 1}
                      style={[
                        styles.userTitle,
                        { color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700' },
                      ]}
                    >
                      {displayName || t('Butino kullanıcısı', 'Butino user')}
                    </Text>
                    <Text
                      numberOfLines={stackIdentity ? 2 : 1}
                      style={[
                        styles.userEmail,
                        NUMERIC_TEXT_STYLE,
                        { color: palette.inkMuted, fontFamily: FONTS.mono },
                      ]}
                    >
                      {username ? `@${username} · ${user.email}` : user.email}
                    </Text>
                  </View>

                  <View
                    accessible
                    accessibilityLabel={t(`Eşitleme durumu: ${syncLabel}`, `Sync status: ${syncLabel}`)}
                    style={[
                      styles.syncBadge,
                      stackIdentity && styles.syncStacked,
                      {
                        backgroundColor: palette.bgSecondary,
                        borderColor: palette.borderSubtle,
                      },
                    ]}
                  >
                    <View style={[styles.syncLed, { backgroundColor: syncColor }]} />
                    <Text
                      style={[
                        styles.syncText,
                        { color: palette.inkMuted, fontFamily: FONTS.monoSemiBold },
                      ]}
                    >
                      {syncLabel}
                    </Text>
                  </View>
                </View>

                {/* 4 Seçilebilir Piksel Rozet */}
                <View style={styles.blockSection}>
                  <Text
                    style={[
                      styles.sectionEyebrow,
                      { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
                    ]}
                  >
                    {t('ROZET', 'BADGE')}
                  </Text>
                  <View
                    accessibilityRole="radiogroup"
                    accessibilityLabel={t('Profil rozeti', 'Profile badge')}
                    style={styles.avatarGrid}
                  >
                    {AVATAR_PRESETS.map((item) => {
                      const selected = avatarPreset === item.id;
                      const badgeLabel =
                        item.id === 'crystal'
                          ? t('Kristal', 'Crystal')
                          : item.id === 'memory_card'
                          ? t('Kart', 'Card')
                          : item.id === 'hourglass'
                          ? t('Sayaç', 'Timer')
                          : t('Kalkan', 'Shield');
                      return (
                        <Pressable
                          key={item.id}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: selected }} aria-checked={selected}
                          accessibilityLabel={t(`${badgeLabel} rozetini seç`, `Select ${badgeLabel} badge`)}
                          onPress={() => {
                            void triggerSelectHaptic(settings.hapticsEnabled);
                            setDraftAvatar(item.id);
                          }}
                          style={({ pressed }) => [
                            styles.avatarOption,
                            {
                              backgroundColor: selected
                                ? palette.brand.primarySoft
                                : pressed
                                ? palette.surfaceInteractive
                                : palette.bgSecondary,
                              borderColor: selected
                                ? palette.brand.primary
                                : palette.borderSubtle,
                            },
                          ]}
                        >
                          {renderAvatarIcon(item.id, 20, selected, palette, false)}
                          <Text
                            style={[
                              styles.avatarLabel,
                              {
                                color: selected ? palette.text.primary : palette.inkMuted,
                                fontFamily: selected ? FONTS.uiBold : FONTS.uiSemiBold,
                                fontWeight: selected ? '700' : '600',
                              },
                            ]}
                          >
                            {badgeLabel}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Ad & Etiket Alanları */}
                <View style={styles.inputsRow}>
                  <View style={styles.inputCol}>
                    <Text
                      style={[
                        styles.label,
                        { color: palette.inkMuted, fontFamily: FONTS.monoSemiBold },
                      ]}
                    >
                      {t('Ad', 'Name')}
                    </Text>
                    <View
                      style={[
                        styles.inputFrame,
                        material.well,
                        {
                          backgroundColor: palette.bgSecondary,
                          borderColor:
                            focusedField === 'displayName'
                              ? palette.brand.primary
                              : palette.borderSubtle,
                        },
                      ]}
                    >
                      <TextInput
                        accessibilityLabel={t('Görünen ad', 'Display name')}
                        value={displayName}
                        onChangeText={(val) => {
                          setDraftDisplayName(val);
                          if (profileError) setProfileError(null);
                        }}
                        onFocus={() => setFocusedField('displayName')}
                        onBlur={() =>
                          setFocusedField((prev) => (prev === 'displayName' ? null : prev))
                        }
                        placeholder={t('Adın', 'Your name')}
                        placeholderTextColor={palette.inkSubtle}
                        maxLength={40}
                        style={[
                          styles.input,
                          NUMERIC_TEXT_STYLE,
                          { color: palette.ink, fontFamily: FONTS.monoMedium },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.inputCol}>
                    <Text
                      style={[
                        styles.label,
                        { color: palette.inkMuted, fontFamily: FONTS.monoSemiBold },
                      ]}
                    >
                      {t('Kullanıcı adı', 'Username')}
                    </Text>
                    <View
                      style={[
                        styles.inputFrame,
                        material.well,
                        {
                          backgroundColor: palette.bgSecondary,
                          borderColor:
                            focusedField === 'username'
                              ? palette.brand.primary
                              : palette.borderSubtle,
                        },
                      ]}
                    >
                      <TextInput
                        accessibilityLabel={t('Kullanıcı adı', 'Username')}
                        value={username}
                        onChangeText={(val) => {
                          setDraftUsername(val.replace(/\s+/g, '').toLowerCase());
                          if (profileError) setProfileError(null);
                        }}
                        onFocus={() => setFocusedField('username')}
                        onBlur={() =>
                          setFocusedField((prev) => (prev === 'username' ? null : prev))
                        }
                        placeholder={t('@kullanici', '@username')}
                        placeholderTextColor={palette.inkSubtle}
                        autoCapitalize="none"
                        autoCorrect={false}
                        maxLength={24}
                        style={[
                          styles.input,
                          NUMERIC_TEXT_STYLE,
                          { color: palette.ink, fontFamily: FONTS.mono },
                        ]}
                      />
                    </View>
                  </View>
                </View>

                {/* Günlük Odak Hedefi */}
                <View style={styles.goalSection}>
                  <View style={styles.goalHeader}>
                    <View style={styles.goalTitleRow}>
                      <Text
                        style={[
                          styles.label,
                          { color: palette.inkMuted, fontFamily: FONTS.monoSemiBold },
                        ]}
                      >
                        {t('Günlük hedef', 'Daily goal')}
                      </Text>
                      {goalReached ? (
                        <View
                          style={[
                            styles.goalDoneTag,
                            {
                              backgroundColor: palette.successSoft,
                              borderColor: palette.success,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.goalDoneTagText,
                              { color: palette.text.success, fontFamily: FONTS.monoSemiBold },
                            ]}
                          >
                            {t('TAMAM', 'DONE')}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.goalControls}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('Günlük hedefi azalt', 'Decrease daily goal')}
                        accessibilityState={{ disabled: dailyGoal <= 1 }}
                        disabled={dailyGoal <= 1}
                        onPress={() => {
                          void triggerSelectHaptic(settings.hapticsEnabled);
                          setDraftGoal(Math.max(1, dailyGoal - 1));
                        }}
                        style={({ pressed }) => [
                          styles.stepBtn,
                          {
                            backgroundColor: pressed
                              ? palette.surfaceInteractive
                              : palette.bgSecondary,
                            borderColor: palette.borderSubtle,
                            opacity: dailyGoal <= 1 ? 0.42 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.stepBtnText,
                            NUMERIC_TEXT_STYLE,
                            { color: palette.ink, fontFamily: FONTS.numericBold },
                          ]}
                        >
                          -
                        </Text>
                      </Pressable>

                      <View
                        accessible
                        accessibilityLabel={t(`Günlük hedef: ${dailyStats.completedSessions} / ${dailyGoal} oturum`, `Daily goal: ${dailyStats.completedSessions} of ${dailyGoal} sessions`)}
                        style={[
                          styles.goalValuePill,
                          {
                            backgroundColor: palette.bgSecondary,
                            borderColor: palette.borderSubtle,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.goalValueCurrent,
                            NUMERIC_TEXT_STYLE,
                            {
                              color: goalReached ? palette.text.success : palette.ink,
                              fontFamily: FONTS.numericBold,
                            },
                          ]}
                        >
                          {dailyStats.completedSessions}
                        </Text>
                        <Text
                          style={[
                            styles.goalValueSlash,
                            { color: palette.inkSubtle, fontFamily: FONTS.numeric },
                          ]}
                        >
                          /
                        </Text>
                        <Text
                          style={[
                            styles.goalValueTarget,
                            NUMERIC_TEXT_STYLE,
                            { color: palette.inkMuted, fontFamily: FONTS.numericBold },
                          ]}
                        >
                          {dailyGoal}
                        </Text>
                      </View>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('Günlük hedefi artır', 'Increase daily goal')}
                        accessibilityState={{ disabled: dailyGoal >= 12 }}
                        disabled={dailyGoal >= 12}
                        onPress={() => {
                          void triggerSelectHaptic(settings.hapticsEnabled);
                          setDraftGoal(Math.min(12, dailyGoal + 1));
                        }}
                        style={({ pressed }) => [
                          styles.stepBtn,
                          {
                            backgroundColor: pressed
                              ? palette.surfaceInteractive
                              : palette.bgSecondary,
                            borderColor: palette.borderSubtle,
                            opacity: dailyGoal >= 12 ? 0.42 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.stepBtnText,
                            NUMERIC_TEXT_STYLE,
                            { color: palette.ink, fontFamily: FONTS.numericBold },
                          ]}
                        >
                          +
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  <View
                    accessible
                    accessibilityRole="progressbar"
                    accessibilityLabel={t(`Günlük hedef ilerlemesi: ${dailyStats.completedSessions} / ${dailyGoal} oturum`, `Daily goal progress: ${dailyStats.completedSessions} of ${dailyGoal} sessions`)}
                    accessibilityValue={{
                      min: 0,
                      max: dailyGoal,
                      now: Math.min(dailyGoal, dailyStats.completedSessions),
                    }}
                    style={[
                      styles.goalTrack,
                      material.well,
                      {
                        backgroundColor: palette.bgSecondary,
                        borderColor: palette.borderSubtle,
                      },
                    ]}
                  >
                    {Array.from({ length: 10 }).map((_, idx) => {
                      const filled = idx < goalProgressBlocks;
                      return (
                        <View
                          key={idx}
                          style={[
                            styles.goalBlockCell, gel.fill && styles.gelCell, filled && gel.fill,
                            {
                              backgroundColor: filled
                                ? goalReached
                                  ? palette.success
                                  : palette.brand.primary
                                : palette.surfaceSecondary,
                              borderColor: filled
                                ? goalReached
                                  ? palette.success
                                  : palette.brand.primaryBorder
                                : palette.divider,
                            },
                          ]}
                        />
                      );
                    })}
                  </View>
                </View>

                {profileError ? (
                  <View
                    accessibilityRole="alert"
                    accessibilityLiveRegion="polite"
                    style={[
                      styles.errorBox,
                      { backgroundColor: palette.dangerSoft, borderColor: palette.danger },
                    ]}
                  >
                    <Text
                      style={[
                        styles.errorText,
                        NUMERIC_TEXT_STYLE,
                        { color: palette.text.danger, fontFamily: FONTS.monoMedium },
                      ]}
                    >
                      {profileError}
                    </Text>
                  </View>
                ) : null}

                {hasChanges ? (
                  <BevelButton
                    accessibilityRole="button"
                    accessibilityLabel={t('Profil değişikliklerini kaydet', 'Save profile changes')}
                    accessibilityState={{ disabled: saving, busy: saving }} aria-busy={saving}
                    disabled={saving}
                    onPress={() => void handleSaveProfile()}
                    backgroundColor={palette.brand.primary}
                    pressedBackgroundColor={palette.brand.primaryPressed}
                    style={{ borderColor: palette.brand.primaryBorder }}
                    contentStyle={styles.saveBtnContent}
                  >
                    <Text
                      style={[
                        styles.saveBtnText,
                        { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold, fontWeight: '700' },
                      ]}
                    >
                      {saving ? t('Kaydediliyor…', 'Saving…') : t('Değişiklikleri kaydet', 'Save changes')}
                    </Text>
                  </BevelButton>
                ) : null}
              </View>
            </View>

            {/* Hesap Eylemleri */}
            <View style={styles.footerActions}>
              <View style={styles.flexBtn}>
                <BevelButton
                  accessibilityRole="button"
                  accessibilityLabel={t('Hesaptan çıkış yap', 'Sign out')}
                  onPress={() => void handleSignOut()}
                  backgroundColor={palette.dangerSoft}
                  pressedBackgroundColor={palette.dangerSoft}
                  style={{ borderColor: palette.danger }}
                  contentStyle={styles.footerBtnContent}
                >
                  <LogoutPixelIcon size={15} color={palette.danger} />
                  <Text
                    style={[
                      styles.footerBtnText,
                      { color: palette.text.danger, fontFamily: FONTS.uiBold, fontWeight: '700' },
                    ]}
                  >
                    {t('Çıkış yap', 'Sign out')}
                  </Text>
                </BevelButton>
              </View>
            </View>
            <DeleteAccountCard onDeleted={resetProfileDrafts} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxl,
    gap: SPACING.lg,
  },
  // Açık Hava: tuşların ortası ve başlığın solu bütün sekmelerde aynı yerdedir.
  airTop: { paddingTop: 8 },
  airMasthead: { height: 54, alignItems: 'center', paddingHorizontal: 0 },
  airBrand: { gap: 10 },
  editorialMasthead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingHorizontal: 2,
  },
  mastheadBrand: { flexDirection: 'row', alignItems: 'center', gap: 9, minWidth: 0, flexShrink: 1 },
  mastheadLeft: {
    minWidth: 0,
    flexShrink: 1,
    gap: 2,
  },
  mastheadEyebrow: {
    fontSize: 12,
    letterSpacing: tracking(1.1),
  },
  mastheadTitle: {
    fontSize: 27,
    lineHeight: 32,
  },
  mastheadTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  proCard: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  proTopRim: {
    height: 2,
    width: '100%',
    opacity: 0.85,
  },
  proCardBody: {
    padding: SPACING.md,
    gap: 8,
  },
  proHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  proEyebrowHint: {
    fontSize: 12,
    letterSpacing: tracking(0.6),
  },
  proTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.1,
    lineHeight: 22,
  },
  proSubtitle: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  proCtaContent: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proCtaText: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  managePlanBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  managePlanText: {
    fontSize: 12,
    fontWeight: '600',
  },
  headerActions: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  utilityBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storageNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderWidth: 1, borderRadius: RADIUS.md, padding: 12 },
  storageGlyph: { width: 31, height: 31, borderRadius: airRadius('key'), alignItems: 'center', justifyContent: 'center' },
  storageCopy: { flex: 1, minWidth: 0, gap: 3 },
  loadingState: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  signedOutStack: {
    gap: SPACING.lg,
  },
  dashboard: {
    gap: SPACING.lg,
  },
  identityCard: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: 16,
  },
  identityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  identityStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  identityTextStacked: { flex: 0, alignSelf: 'stretch' },
  syncStacked: { alignSelf: 'flex-start' },
  avatarHeroFrame: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityText: {
    flex: 1,
    gap: 3,
  },
  userTitle: {
    fontSize: 18,
    letterSpacing: 0.2,
  },
  userEmail: {
    fontSize: 12,
  },
  syncBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  syncLed: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  syncText: {
    fontSize: 12,
    letterSpacing: 0.2,
  },
  blockSection: {
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  sectionEyebrow: {
    fontSize: 12,
    letterSpacing: tracking(0.9),
  },
  sectionMeta: {
    fontSize: 12,
  },
  avatarGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  avatarOption: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    minHeight: 60,
    gap: 5,
    borderWidth: 1,
    borderRadius: RADIUS.md,
  },
  avatarLabel: {
    fontSize: 12,
  },
  inputsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inputCol: {
    flex: 1,
    gap: 6,
  },
  label: {
    fontSize: 12,
    letterSpacing: 0.2,
  },
  inputFrame: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  input: {
    paddingHorizontal: 11,
    paddingVertical: 10,
    minHeight: 40,
    fontSize: 12.5,
    ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null),
  },
  goalSection: {
    gap: 9,
  },
  goalHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    maxWidth: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  goalTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    maxWidth: '100%',
    alignItems: 'center',
    gap: 8,
  },
  goalDoneTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  goalDoneTagText: {
    fontSize: 12,
    letterSpacing: tracking(0.4),
  },
  goalControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    maxWidth: '100%',
    alignItems: 'center',
    gap: 6,
  },
  stepBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: airRadius('key'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 15,
    lineHeight: 17,
  },
  goalValuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 56,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: airRadius('key'),
    gap: 2,
  },
  goalValueCurrent: {
    fontSize: 13,
    lineHeight: 17,
  },
  goalValueSlash: {
    fontSize: 12,
    lineHeight: 16,
  },
  goalValueTarget: {
    fontSize: 13,
    lineHeight: 17,
  },
  goalTrack: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: airRadius('key'),
    padding: 4,
    gap: 4,
  },
  gelCell: { height: 12, borderRadius: 9999 },
  goalBlockCell: {
    flex: 1,
    height: 8,
    borderWidth: 1,
    borderRadius: 2,
  },
  errorBox: {
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
  },
  saveBtnContent: {
    minHeight: 44,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 13.5,
    letterSpacing: 0.3,
  },
  statsSection: {
    gap: 9,
  },
  statsStack: {
    gap: 10,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statTile: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 8,
  },
  statTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  statLabel: {
    fontSize: 12,
    letterSpacing: 0.1,
  },
  statDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  statValue: {
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  statUnit: {
    fontSize: 13,
    lineHeight: 18,
  },
  footerActions: {
    flexDirection: 'row',
    gap: 10,
  },
  flexBtn: {
    flex: 1,
  },
  footerBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 44,
    paddingVertical: 11,
  },
  footerBtnText: {
    fontSize: 13,
    letterSpacing: 0.2,
  },
});
