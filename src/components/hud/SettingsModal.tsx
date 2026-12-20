import { useOpticalDemo } from '@/theme/OpticalDemoContext';
import { isUltraTheme } from '@/types/todo';
import Constants from 'expo-constants';
import { UltraJewel, ultraSurface } from '@/theme/ultraMaterial';
import { useMascot, useMascotName, withMascotName } from '@/context/MascotContext';
import { LIQUID_GLASS_FILL } from '@/theme/glassTokens';
import { glassTint, useGlassSurface } from '@/theme/useGlassSurface';
import { MascotAvatar } from '@/components/onboarding/MascotAvatar';
import React, { useEffect, useRef, useState } from 'react';
import {
  AppState,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { MotionReveal, useDialogMotion } from '@/components/ui/MotionReveal';
import { ClosePixelIcon, SettingsPixelIcon, TrashPixelIcon } from '@/components/icons/RetroIcons';
import { ProBadge } from '@/components/pro/ProBadge';
import { BevelButton } from '@/components/ui/BevelBox';
import { useAppData } from '@/context/AppDataContext';
import { useOnboarding } from '@/context/OnboardingContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { getThemeDisplay } from '@/i18n/core';
import { useI18n } from '@/i18n/useI18n';
import { useAppTheme } from '@/theme/ThemeContext';
import {
  FONTS,
  NUMERIC_TEXT_STYLE,
  PALETTES,
  MIN_TOUCH_TARGET,
  RADIUS,
  SPACING,
  THEME_SHADOWS,
} from '@/theme/tokens';
import { SHOW_SUBSCRIPTIONS, type SubscriptionTier } from '@/types/subscription';
import { isProThemeMode, THEME_MODES, type ThemeMode } from '@/types/todo';
import { triggerSelectHaptic } from '@/utils/haptics';
import { playSoundEffect, type SoundEffectKey } from '@/utils/soundEffects';
import type { MemoryStats } from '@/utils/todoHelpers';
import { openPrivacyNotice } from '@/utils/legalLinks';
import {
  enableNativePomodoroAlerts, enableNativePreciseAlarm,
  getNativePomodoroAlertState, subscribeNativePomodoroAlerts,
} from '@/utils/nativePomodoroAlert';
import type { NativePomodoroAlertState } from '@/utils/nativePomodoroAlertTypes';
import { getWebPomodoroNotifications, requestWebPomodoroNotifications } from '@/utils/webPomodoroAlert';

type Section = 'appearance' | 'language' | 'experience' | 'data';

function WebPomodoroNotificationSetting() {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const [status, setStatus] = useState<ReturnType<typeof getWebPomodoroNotifications>>('unsupported');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const refresh = () => setStatus(getWebPomodoroNotifications());
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);
  if (status === 'unsupported') return null;
  const label = t('Pomodoro bitiş bildirimi', 'Pomodoro finish notification');
  const detail = status === 'granted'
    ? t('İzin açık. Tarayıcı uykuya geçerse bildirim gecikebilir.', 'Allowed. If the browser goes to sleep, the alert may be delayed.')
    : status === 'denied'
      ? t('İzin kapalı. Tarayıcının site ayarlarından açabilirsin.', 'Blocked. You can allow it in the browser site settings.')
      : t('Başka bir sekmedeyken, tarayıcı çalışıyorsa bildirim gösterir.', 'Shows an alert in another tab while the browser is running.');
  const enable = () => {
    if (busy || status !== 'default') return;
    setBusy(true);
    void requestWebPomodoroNotifications().then(setStatus).finally(() => setBusy(false));
  };
  return (
    <>
      <View style={[styles.divider, { backgroundColor: palette.divider }]} />
      <View style={styles.toggleRow}>
        <View style={styles.toggleMeta}>
          <Text style={[styles.toggleTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>{label}</Text>
          <Text accessibilityLiveRegion="polite"
            style={[styles.toggleDesc, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>{detail}</Text>
        </View>
        {status === 'default' ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('Pomodoro bildirimlerine izin ver', 'Allow Pomodoro notifications')}
            disabled={busy} accessibilityState={{ disabled: busy, busy }} onPress={enable}
            style={({ pressed }) => [styles.motionChoice, {
              backgroundColor: pressed ? palette.surfaceInteractive : palette.surfaceSecondary,
              borderColor: palette.borderSubtle,
            }]}>
            <Text style={[styles.toggleTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>
              {t('İzin ver', 'Allow')}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </>
  );
}


function NativePomodoroNotificationSetting() {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const [status, setStatus] = useState<NativePomodoroAlertState>('unsupported');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    const refresh = () => { void getNativePomodoroAlertState().then((next) => { if (active) setStatus(next); }); };
    refresh();
    const unsubscribe = subscribeNativePomodoroAlerts(refresh);
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    return () => { active = false; unsubscribe(); subscription.remove(); };
  }, []);
  if (status === 'unsupported') return null;
  const detail = status === 'allowed'
    ? t('Ekran kapalıyken uyarı cihazın bildirim ayarlarına göre gelir.', 'When the screen locks, alerts follow your device notification settings.')
    : status === 'approximate'
      ? t('İzin açık. Kesin alarm izni olmadan bildirim gecikebilir.', 'Notifications are allowed, but may arrive late without exact-alarm access.')
      : status === 'blocked'
        ? t('İzin kapalı. Telefonunun Butino bildirim ayarlarından açabilirsin.', 'Blocked. Allow notifications in your phone’s Butino settings.')
        : t('Ekran kilitliyken de süre bitişinde bildirim al.', 'Get a notification when the timer ends with the screen locked.');
  const actionLabel = status === 'approximate' ? t('Kesin alarm', 'Exact alarm') : t('İzin ver', 'Allow');
  const enable = () => {
    if (busy) return;
    setBusy(true);
    const task = status === 'approximate' ? enableNativePreciseAlarm() : enableNativePomodoroAlerts();
    void task.then(setStatus).finally(() => setBusy(false));
  };
  return (
    <>
      <View style={[styles.divider, { backgroundColor: palette.divider }]} />
      <View style={styles.toggleRow}>
        <View style={styles.toggleMeta}>
          <Text style={[styles.toggleTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>
            {t('Pomodoro bitiş bildirimi', 'Pomodoro finish notification')}
          </Text>
          <Text accessibilityLiveRegion="polite"
            style={[styles.toggleDesc, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>{detail}</Text>
        </View>
        {status === 'ask' || status === 'approximate' ? (
          <Pressable accessibilityRole="button" accessibilityLabel={actionLabel} disabled={busy}
            accessibilityState={{ disabled: busy, busy }} onPress={enable}
            style={({ pressed }) => [styles.motionChoice, {
              backgroundColor: pressed ? palette.surfaceInteractive : palette.surfaceSecondary,
              borderColor: palette.borderSubtle,
            }]}>
            <Text style={[styles.toggleTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </>
  );
}


const SOUND_PREVIEWS: readonly [SoundEffectKey, string, string][] = [
  ['uiTap', 'Tuş sesi', 'Button tap'],
  ['pomodoroDone', 'Odak bitişi', 'Focus finished'],
  ['breakDone', 'Mola bitişi', 'Break finished'],
  ['complete', 'Görev tamamlama', 'Task completed'],
  ['countdownSaved', 'Geri sayım kaydı', 'Countdown saved'],
  ['countdownDone', 'Geri sayım bitişi', 'Countdown finished'],
  ['lapMarked', 'Kronometre turu', 'Stopwatch lap'],
];

function SoundPreviews() {
  const { palette, settings } = useAppTheme();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<'started' | 'blocked' | null>(null);
  const previewId = useRef(0);
  const preview = async (sound: SoundEffectKey) => {
    const id = ++previewId.current;
    const started = await playSoundEffect(sound, settings.soundEnabled, true);
    if (id === previewId.current) setResult(started ? 'started' : 'blocked');
  };
  return (
    <>
      <View style={[styles.divider, { backgroundColor: palette.divider }]} />
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
        onPress={() => { previewId.current++; setResult(null); setOpen(!open); }}
        style={({ pressed }) => [styles.toggleRow, pressed && { backgroundColor: palette.surfaceInteractive }]}>
        <Text style={[styles.toggleTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>
          {t('Sesleri dene', 'Preview sounds')}
        </Text>
        <Text aria-hidden style={{ color: palette.inkMuted, fontSize: 18 }}>{open ? '−' : '+'}</Text>
      </Pressable>
      {open && <MotionReveal duration={165} travel={4}>
        {SOUND_PREVIEWS.map(([key, tr, en]) => (
          <Pressable key={key} accessibilityRole="button" onPress={() => void preview(key)}
            accessibilityLabel={t(`${tr} sesini çal`, `Play ${en.toLowerCase()} sound`)}
            style={({ pressed }) => [styles.toggleRow, { minHeight: MIN_TOUCH_TARGET },
              pressed && { backgroundColor: palette.surfaceInteractive }]}>
            <Text style={[styles.toggleTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>{t(tr, en)}</Text>
            <Text aria-hidden style={{ color: palette.inkMuted }}>▶</Text>
          </Pressable>
        ))}
        {result && <Text accessibilityRole="status" accessibilityLiveRegion="polite"
          style={[styles.toggleDesc, { paddingHorizontal: 12, paddingBottom: 9, color: result === 'started' ? palette.success : palette.inkMuted, fontFamily: FONTS.ui }]}>
          {result === 'started' ? t('Ses başlatıldı.', 'Sound started.')
            : t('Ses başlatılamadı. Bir saniye bekleyip tekrar dene.', 'Sound could not start. Wait a second and try again.')}
        </Text>}
      </MotionReveal>}
    </>
  );
}


interface SettingsModalProps {
  visible: boolean;
  stats: MemoryStats;
  onClose: () => void;
  onClearCompleted: () => Promise<boolean>;
}

export function SettingsModal({
  visible,
  stats,
  onClose,
  onClearCompleted,
}: SettingsModalProps) {
  const { palette, settings, settingsLoaded, setThemeMode, toggleCrt, toggleHaptics, toggleSound, setMotionMode } = useAppTheme();
  const { lang, setLanguage, t } = useI18n();
  const supportsGlass = useGlassSurface();
  const { available: demoAvailable, enabled: demoEnabled, setEnabled: setDemoEnabled } = useOpticalDemo();
  const crystal = settings.liquidGlass;
  const glass = crystal && supportsGlass;
  const {
    completed: onboardingCompleted,
    devForceShow,
    isDevToolsEnabled,
    openPreview,
    openGuidedTour,
    restartPreview,
    resetCompletion,
    toggleDevForceShow,
  } = useOnboarding();
  const { isPro, tier, openPaywall, setDevTier } = useSubscription();
  const { exportBackupJson, showToast } = useAppData();
  const { height: windowHeight, width, fontScale } = useWindowDimensions();
  const stackSettings = Math.min(416, width - SPACING.lg * 2) / Math.max(1, fontScale) < 270;
  const bodyRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Partial<Record<Section, number>>>({});
  const headings = useRef<Partial<Record<Section, React.ComponentRef<typeof Text> | null>>>({});
  const sectionNames: Record<Section, string> = {
    appearance: t('Görünüm', 'Appearance'),
    language: t('Dil', 'Language'),
    experience: t('Deneyim', 'Experience'),
    data: t('Veri ve hesap', 'Data & account'),
  };
  const shadows = THEME_SHADOWS[palette.mode];
  const dialogMaxHeight = Math.max(360, Math.round(windowHeight * 0.86));

  const [devExpanded, setDevExpanded] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearBusy, setClearBusy] = useState(false);
  const [clearFailed, setClearFailed] = useState(false);
  const clearPending = useRef(false);

  const handleClose = () => {
    setDevExpanded(false);
    setConfirmClearOpen(false);
    setClearFailed(false);
    onClose();
  };

  const toggleItems = [
    {
      id: 'crt',
      title: t('İnce Tarama Dokusu', 'Fine Scanline Texture'),
      description: t('Ultra hafif mat ekran dokusu', 'Ultra-subtle matte display grain'),
      enabled: settings.crtEnabled,
      onPress: toggleCrt,
    },
    {
      id: 'haptics',
      title: t('Titreşim', 'Haptics'),
      description: t('Dokunsal tuş geri bildirimi', 'Tactile hardware feedback'),
      enabled: settings.hapticsEnabled,
      onPress: toggleHaptics,
    },
    {
      id: 'sound',
      title: t('Ses Efektleri', 'Sound Effects'),
      description: t('Görev ve süre bitişlerinde kısa sesler', 'Short sounds when tasks and timers finish'),
      enabled: settings.soundEnabled,
      onPress: toggleSound,
    },
  ];

  const themeOptions: {
    mode: ThemeMode;
    title: string;
    subtitle: string;
    preview: (typeof PALETTES)[ThemeMode];
    isProTheme: boolean;
  }[] = THEME_MODES.map((mode) => {
    const display = getThemeDisplay(mode, lang);
    return {
      mode,
      title: display.label,
      subtitle: display.desc,
      preview: PALETTES[mode],
      isProTheme: isProThemeMode(mode),
    };
  });

  const devTierOptions: { id: SubscriptionTier; label: string }[] = [
    { id: 'free', label: t('Ücretsiz', 'Free') },
    { id: 'monthly', label: t('Aylık', 'Monthly') },
    { id: 'yearly', label: t('Yıllık', 'Yearly') },
    { id: 'lifetime', label: t('Ömür Boyu', 'Lifetime') },
  ];

  const handleSelectTheme = (mode: ThemeMode, isProOnly: boolean, liquidGlass?: boolean) => {
    if (isProOnly && !isPro) {
      void triggerSelectHaptic(settings.hapticsEnabled);
      onClose();
      openPaywall('themes');
      return;
    }
    setThemeMode(mode, liquidGlass);
  };

  const handleExportBackup = async () => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    if (!isPro) {
      onClose();
      openPaywall('settings');
      return;
    }

    try {
      // Throws while the task list is unreadable; that must end in the failure toast, not a crash.
      const json = exportBackupJson();
      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `butino-yedek-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else {
        await Share.share({
          title: t('Butino Veri Yedeği', 'Butino Data Backup'),
          message: json,
        });
      }
      showToast(t('Yedek oluşturuldu', 'Backup exported'));
    } catch {
      showToast(t('Yedek oluşturulamadı', 'Backup export failed'));
    }
  };

  const hasCompleted = stats.completedCount > 0;
  const motion = useDialogMotion(visible, 'settings');
  const { mascot, openMascotPicker } = useMascot();
  const mascotName = useMascotName();
  const pendingReplay = useRef<'tour' | 'mascot' | null>(null);
  useEffect(() => {
    if (motion.mounted || !pendingReplay.current) return;
    const replay = pendingReplay.current;
    pendingReplay.current = null;
    if (replay === 'tour') openGuidedTour();
    else openMascotPicker();
  }, [motion.mounted, openGuidedTour, openMascotPicker]);
  const renderOnboardingEntry = (key: 'mascot' | 'tour', title: string, description: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={description}
      onPress={() => { pendingReplay.current = key; handleClose(); }}
      style={({ pressed }) => [styles.toggleRow, pressed && { backgroundColor: palette.surfaceInteractive }]}>
      <View style={styles.toggleMeta}>
        <Text style={[styles.toggleTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>{title}</Text>
        <Text style={[styles.toggleDesc, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>{description}</Text>
      </View>
      <Text aria-hidden style={{ color: palette.inkMuted, fontSize: 18 }}>›</Text>
    </Pressable>
  );
  const sectionLabel = (id: Section) => (
    <Text ref={(node) => { headings.current[id] = node; }} accessibilityRole="header"
      style={[styles.sectionEyebrow, { color: palette.ink, fontFamily: FONTS.uiBold }]}>
      {sectionNames[id]}
    </Text>
  );
  const jumpTo = (id: Section) => {
    const y = offsets.current[id];
    if (y === undefined) return;
    if (Platform.OS === 'web') {
      const node = headings.current[id] as unknown as HTMLElement | null;
      if (node && typeof node.setAttribute === 'function') {
        node.setAttribute('tabindex', '-1');
        node.focus({ preventScroll: true });
      }
    }
    bodyRef.current?.scrollTo({ y: Math.max(0, y - SPACING.sm), animated: !motion.reducedMotion });
  };

  return (
    <Modal
      visible={motion.mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop} pointerEvents={visible ? 'auto' : 'none'}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }, motion.scrim]} />
        <Pressable
          accessible={false}
          focusable={false}
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          style={StyleSheet.absoluteFill}
          onPress={handleClose}
        />

        <Animated.View testID="settings-motion-panel" style={[styles.dialogWrapper, shadows.floating, motion.panel]}>
          <View {...ultraSurface(palette.mode, 'modal')} testID={crystal ? (glass ? 'crystal-settings' : 'crystal-settings-solid') : (glass ? 'glass-settings' : 'opaque-settings')}
            style={[
              styles.dialogSurface,
              {
                maxHeight: dialogMaxHeight,
                backgroundColor: crystal && glass ? LIQUID_GLASS_FILL : glassTint(palette.surfaceElevated, palette.isDark, glass),
                ...(crystal && { borderRadius: 30 }),
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            {/* Üst Başlık Bandı */}
            <View
              style={[
                styles.headerBar,
                {
                  backgroundColor: crystal && glass ? 'transparent' : glassTint(palette.surfaceSecondary, palette.isDark, glass),
                  borderBottomColor: palette.borderSubtle,
                },
              ]}
            >
              <View style={styles.headerLeft}>
                <SettingsPixelIcon size={15} color={palette.inkMuted} />
                <Text
                  accessibilityRole="header"
                  style={[styles.headerTitle, { color: palette.ink, fontFamily: FONTS.uiBold }]}
                >
                  {t('Ayarlar', 'Settings')}
                </Text>
                <View
                  style={[
                    styles.modeTag,
                    {
                      backgroundColor: palette.bgSecondary,
                      borderColor: palette.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.modeTagText,
                      NUMERIC_TEXT_STYLE,
                      { color: palette.inkMuted, fontFamily: FONTS.monoSemiBold },
                    ]}
                  >
                    {getThemeDisplay(settings.themeMode, lang).badge}
                  </Text>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Ayarları kapat', 'Close settings')}
                onPress={handleClose}
                hitSlop={10}
                style={({ pressed }) => [
                  styles.closeBtn,
                  {
                    backgroundColor: pressed
                      ? palette.surfaceInteractive
                      : palette.surfaceElevated,
                    borderColor: palette.borderSubtle,
                  },
                ]}
              >
                <ClosePixelIcon size={13} color={palette.ink} />
              </Pressable>
            </View>

            <ScrollView
              ref={bodyRef}
              showsVerticalScrollIndicator
              style={styles.bodyScroll}
              contentContainerStyle={styles.body}
            >
              <View role="group" accessibilityLabel={t('Ayarlar bölümleri', 'Settings sections')} style={styles.sectionLinks}>
                {(Object.keys(sectionNames) as Section[]).map((id) => (
                  <Pressable key={id} accessibilityRole="button"
                    accessibilityLabel={t(`${sectionNames[id]} bölümüne git`, `Go to ${sectionNames[id]}`)}
                    onPress={() => jumpTo(id)}
                    style={({ pressed }) => [styles.sectionLink, {
                      borderColor: palette.borderSubtle,
                      backgroundColor: pressed ? palette.surfacePressed : palette.surfaceSecondary,
                    }]}>
                    <Text style={[styles.sectionLinkText, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>{sectionNames[id]}</Text>
                  </Pressable>
                ))}
              </View>

              {/* Each palette offers both finishes in one card. */}
              <View style={styles.section} onLayout={(event) => { offsets.current.appearance = event.nativeEvent.layout.y; }}>
                {sectionLabel('appearance')}

                {demoAvailable ? (
                  <View style={[styles.demoAppearanceCard, { backgroundColor: palette.dangerSoft, borderColor: palette.danger }]}>
                    <Text accessibilityRole="header" style={[styles.toggleTitle, { color: palette.ink, fontFamily: FONTS.uiBold }]}>
                      {t('Demo arayüz', 'Demo interface')}
                    </Text>
                    <Text style={[styles.toggleDesc, { color: palette.danger, fontFamily: FONTS.uiSemiBold }]}>
                      {t('Uyarı: Deneysel optik cam kararsız çalışabilir ve performansı düşürebilir.',
                        'Warning: Experimental optical glass may be unstable or reduce performance.')}
                    </Text>
                    <Text style={[styles.toggleDesc, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
                      {t('Kapattığında veya sayfayı yenilediğinde normal arayüz geri gelir.',
                        'Switch off or reload to return to the normal interface.')}
                    </Text>
                    <Pressable
                      testID="optical-demo-toggle"
                      accessibilityRole="switch"
                      accessibilityLabel={t('Demo arayüz', 'Demo interface')}
                      accessibilityState={{ checked: demoEnabled }}
                      aria-checked={demoEnabled}
                      onPress={() => setDemoEnabled(!demoEnabled)}
                      style={[styles.demoAppearanceToggle, { backgroundColor: demoEnabled ? palette.brand.primary : palette.surface, borderColor: palette.borderSubtle }]}
                    >
                      <Text style={[styles.toggleTitle, { color: demoEnabled ? palette.brand.onPrimary : palette.ink, fontFamily: FONTS.uiSemiBold }]}>
                        {demoEnabled ? t('Demo arayüzü kapat', 'Turn off demo interface') : t('Demo arayüzü aç', 'Turn on demo interface')}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                <View accessibilityRole="radiogroup" accessibilityLabel={t('Tema ve görünüm', 'Theme and finish')} style={styles.themeGrid}>
                  {themeOptions.filter((_, index) => index % 2 === 0).map((_, rowIdx) => (
                    <View key={rowIdx} style={[styles.themeRow, stackSettings && styles.stackedRow]}>
                      {themeOptions.slice(rowIdx * 2, rowIdx * 2 + 2).map((opt) => {
                        const selected = settings.themeMode === opt.mode;
                        const locked = opt.isProTheme && !isPro;
                        return (
                          <View
                            key={opt.mode}
                            testID={`theme-card-${opt.mode}`}
                            style={[styles.themeCard, {
                              backgroundColor: selected ? palette.brand.primarySoft : palette.surfaceSecondary,
                              borderColor: selected ? palette.brand.primary : palette.borderSubtle,
                            }]}
                          >
                            <Pressable
                              testID={`theme-select-${opt.mode}`}
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              accessibilityLabel={locked
                                ? t(`${opt.title}: Pro teması, kilitli`, `${opt.title}: locked Pro theme`)
                                : t(`${opt.title} temasını seç`, `Select ${opt.title} theme`)}
                              accessibilityHint={!locked && !isUltraTheme(opt.mode)
                                ? t('Son kullanılan Mat veya Cam görünümüyle açar.', 'Restores the last used Matte or Glass finish.')
                                : undefined}
                              onPress={() => { if (!selected) handleSelectTheme(opt.mode, opt.isProTheme); }}
                              style={({ pressed }) => [styles.themeCardChoice, pressed && { backgroundColor: palette.surfaceInteractive }]}
                            >
                              <View style={styles.themeCardTop}>
                                <View
                                  aria-hidden
                                  testID={selected && crystal && opt.mode === 'liquid' ? 'crystal-swatch' : undefined}
                                  style={[
                                    styles.swatchCanvas,
                                    {
                                      backgroundColor: opt.preview.bg,
                                      borderColor: opt.preview.borderSubtle,
                                    },
                                  ]}
                                >
                                  {isUltraTheme(opt.mode) ? <UltraJewel light={!opt.preview.isDark} /> : <View
                                    style={[
                                      styles.swatchCard,
                                      {
                                        backgroundColor: opt.preview.surface,
                                        borderColor: opt.preview.borderSubtle,
                                      },
                                    ]}
                                  >
                                    <View style={styles.swatchLines}>
                                      <View style={[styles.swatchLine, { backgroundColor: opt.preview.inkMuted }]} />
                                      <View style={[styles.swatchLine, styles.swatchShortLine, { backgroundColor: opt.preview.inkSubtle }]} />
                                    </View>
                                    <View style={[styles.swatchAccent, { backgroundColor: opt.preview.brand.primary }]} />
                                  </View>}
                                </View>

                                {selected ? (
                                  <View aria-hidden pointerEvents="none" style={styles.themeMascotPreview}>
                                    <MascotAvatar id={mascot ?? 'buti'} size={47} still />
                                  </View>
                                ) : null}
                                {SHOW_SUBSCRIPTIONS && opt.isProTheme ? <ProBadge active={!locked} size="xs" /> : (
                                  <View aria-hidden style={[styles.radioDotOuter, {
                                    borderColor: selected ? palette.brand.primary : palette.inkMuted,
                                  }]}>
                                    {selected ? <View style={[styles.radioDotInner, { backgroundColor: palette.brand.primary }]} /> : null}
                                  </View>
                                )}
                              </View>

                              <View aria-hidden style={styles.themeCardLabels}>
                                <Text
                                  style={[
                                    styles.themeBtnText,
                                    {
                                      color: selected ? palette.brand.primary : palette.ink,
                                      fontFamily: FONTS.uiBold,
                                    },
                                  ]}
                                >
                                  {opt.title}
                                </Text>
                                <Text
                                  numberOfLines={1}
                                  style={[
                                    styles.themeBtnSub,
                                    { color: palette.inkMuted, fontFamily: FONTS.ui },
                                  ]}
                                >
                                  {locked ? `${opt.subtitle} · ${t('Kilitli', 'Locked')}` : opt.subtitle}
                                </Text>
                              </View>
                            </Pressable>

                            <View style={[styles.themeFinishRow, stackSettings && styles.themeFinishWide]}>
                              {isUltraTheme(opt.mode) ? <Pressable
                                testID={`choose-${opt.mode}`} accessibilityRole="radio" accessibilityLabel={opt.title}
                                accessibilityState={{ checked: selected }} aria-checked={selected}
                                onPress={() => setThemeMode(opt.mode)}
                                style={({ pressed }) => [styles.themeFinishButton, { backgroundColor: selected ? palette.brand.primary : pressed ? palette.surfaceInteractive : palette.surface, borderColor: selected ? palette.brand.primary : palette.borderSubtle }]}>
                                <Text style={[styles.themeFinishLabel, { color: selected ? palette.brand.onPrimary : palette.ink, fontFamily: FONTS.uiBold }]}>
                                  {selected ? t('✓  Seçili', '✓  Selected') : t('Temayı kullan', 'Use theme')}
                                </Text>
                              </Pressable> : ([false, true] as const).map((liquidGlass) => {
                                const active = selected && settings.liquidGlass === liquidGlass;
                                const finish = liquidGlass ? t('Cam', 'Glass') : t('Mat', 'Matte');
                                const spoken = liquidGlass ? 'Liquid Glass' : finish;
                                return (
                                  <Pressable
                                    key={finish}
                                    testID={`theme-finish-${opt.mode}-${liquidGlass ? 'glass' : 'matte'}`}
                                    accessibilityRole="radio"
                                    accessibilityState={{ checked: active }}
                                    aria-checked={active}
                                    accessibilityLabel={`${opt.title}: ${spoken}${locked ? ` · ${t('Pro kilitli', 'Pro locked')}` : ''}`}
                                    onPress={() => handleSelectTheme(opt.mode, opt.isProTheme, liquidGlass)}
                                    style={({ pressed }) => [styles.themeFinishButton, {
                                      backgroundColor: active ? palette.brand.primary : pressed ? palette.surfaceInteractive : palette.surface,
                                      borderColor: active ? palette.brand.primary : palette.borderSubtle,
                                    }]}
                                  >
                                    <Text style={[styles.themeFinishLabel, {
                                      color: active ? palette.brand.onPrimary : palette.inkMuted,
                                      fontFamily: active ? FONTS.uiBold : FONTS.uiSemiBold,
                                    }]}>
                                      {finish}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </View>

              {/* Dil Seçici — English & Türkçe */}
              <View style={styles.section} onLayout={(event) => { offsets.current.language = event.nativeEvent.layout.y; }}>
                {sectionLabel('language')}

                <View
                  style={[
                    styles.togglesContainer,
                    {
                      backgroundColor: palette.bgSecondary,
                      borderColor: palette.borderSubtle,
                    },
                  ]}
                >
                  <View style={[styles.toggleRow, stackSettings && styles.stackedSetting]}>
                    <View style={styles.toggleMeta}>
                      <Text
                        style={[
                          styles.toggleTitle,
                          { color: palette.ink, fontFamily: FONTS.uiSemiBold },
                        ]}
                      >
                        {t('Uygulama Dili', 'App Language')}
                      </Text>
                      <Text
                        style={[
                          styles.toggleDesc,
                          { color: palette.inkMuted, fontFamily: FONTS.ui },
                        ]}
                      >
                        {t('Türkçe veya English anında geçiş', 'Switch between English and Turkish')}
                      </Text>
                    </View>

                    <View accessibilityRole="radiogroup" accessibilityLabel={t('Uygulama dili', 'App language')} style={styles.langSwitchRow}>
                      {(['en', 'tr'] as const).map((code) => {
                        const active = lang === code;
                        return (
                          <Pressable
                            key={code}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: active }}
                            aria-checked={active}
                            accessibilityLabel={code === 'en' ? 'English' : 'Türkçe'}
                            onPress={() => setLanguage(code)}
                            style={[
                              styles.langPillBtn,
                              {
                                backgroundColor: active
                                  ? palette.brand.primarySoft
                                  : palette.surfaceSecondary,
                                borderColor: active
                                  ? palette.brand.primary
                                  : palette.borderSubtle,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.langPillText,
                                {
                                  color: active ? palette.brand.primary : palette.inkMuted,
                                  fontFamily: FONTS.monoSemiBold,
                                },
                              ]}
                            >
                              {code.toUpperCase()}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </View>
              </View>

              {/* Donanım Tercihleri */}
              <View style={styles.section} onLayout={(event) => { offsets.current.experience = event.nativeEvent.layout.y; }}>
                {sectionLabel('experience')}

                <View
                  style={[
                    styles.togglesContainer,
                    {
                      backgroundColor: palette.bgSecondary,
                      borderColor: palette.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.motionPreference}>
                    <Text style={[styles.toggleTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>
                      {t('Animasyonlar', 'Animations')}
                    </Text>
                    <Text style={[styles.toggleDesc, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
                      {t('Akıcı animasyonları kullan veya cihazının hareket ayarını izle.', 'Use smooth animations or follow your device’s motion setting.')}
                    </Text>
                    <View accessibilityRole="radiogroup" accessibilityLabel={t('Animasyon tercihi', 'Animation preference')} style={styles.motionChoices}>
                      {(['smooth', 'system'] as const).map((mode) => {
                        const active = settings.motionMode === mode;
                        const label = mode === 'smooth' ? t('Akıcı', 'Smooth') : t('Sisteme göre', 'Follow system');
                        return (
                          <Pressable key={mode} accessibilityRole="radio" accessibilityLabel={label}
                            accessibilityState={{ checked: active }} aria-checked={active}
                            disabled={!settingsLoaded} onPress={() => setMotionMode(mode)}
                            style={({ pressed }) => [styles.motionChoice, {
                              backgroundColor: active ? palette.brand.primarySoft : pressed ? palette.surfaceInteractive : palette.surfaceSecondary,
                              borderColor: active ? palette.brand.primaryBorder : palette.borderSubtle,
                            }]}>
                            <Text style={[styles.toggleTitle, { color: active ? palette.brand.primary : palette.ink, fontFamily: FONTS.uiSemiBold }]}>{label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                  <View style={[styles.divider, { backgroundColor: palette.divider }]} />
                  {toggleItems.map((item, idx) => (
                    <React.Fragment key={item.id}>
                      {idx > 0 ? (
                        <View style={[styles.divider, { backgroundColor: palette.divider }]} />
                      ) : null}
                      <Pressable
                        accessibilityRole="switch"
                        accessibilityState={{ checked: item.enabled }} aria-checked={item.enabled}
                        accessibilityLabel={item.title}
                        onPress={item.onPress}
                        style={({ pressed }) => [
                          styles.toggleRow,
                          stackSettings && styles.stackedSetting,
                          pressed && { backgroundColor: palette.surfaceInteractive },
                        ]}
                      >
                        <View style={styles.toggleMeta}>
                          <Text
                            style={[
                              styles.toggleTitle,
                              { color: palette.ink, fontFamily: FONTS.uiSemiBold },
                            ]}
                          >
                            {item.title}
                          </Text>
                          <Text
                            style={[
                              styles.toggleDesc,
                              { color: palette.inkMuted, fontFamily: FONTS.ui },
                            ]}
                          >
                            {item.description}
                          </Text>
                        </View>

                        <View
                          style={[
                            styles.statusPill,
                            {
                              backgroundColor: item.enabled
                                ? palette.successSoft
                                : palette.surfaceSecondary,
                              borderColor: item.enabled
                                ? palette.success
                                : palette.borderSubtle,
                            },
                          ]}
                        >
                          <MotionReveal key={item.enabled ? 'on' : 'off'} duration={135} travel={2}>
                          <View
                            style={[
                              styles.statusLed,
                              {
                                backgroundColor: item.enabled
                                  ? palette.success
                                  : palette.inkSubtle,
                              },
                            ]}
                          />
                          </MotionReveal>
                          <Text
                            style={[
                              styles.statusPillText,
                              {
                                color: item.enabled ? palette.success : palette.inkMuted,
                                fontFamily: FONTS.monoSemiBold,
                              },
                            ]}
                          >
                            {item.enabled ? t('AÇIK', 'ON') : t('KAPALI', 'OFF')}
                          </Text>
                        </View>
                      </Pressable>
                    </React.Fragment>
                  ))}
                  {Platform.OS === 'web' ? <WebPomodoroNotificationSetting /> : <NativePomodoroNotificationSetting />}
                  <View style={[styles.divider, { backgroundColor: palette.divider }]} />
                  {renderOnboardingEntry('mascot', t('Maskotu değiştir', 'Change mascot'),
                    t('Listenin sol üstünde sana eşlik edecek karakteri seç.', 'Choose the companion in the top corner of your list.'))}
                </View>
              </View>

              {/* Veri & Hakkında */}
              <View style={styles.section} onLayout={(event) => { offsets.current.data = event.nativeEvent.layout.y; }}>
                {sectionLabel('data')}
                <Text style={{ color: palette.inkMuted, fontFamily: FONTS.ui, fontSize: 13, lineHeight: 19 }}>
                  {t(
                    'Görevler, geri sayımlar ve odak geçmişi bu cihazda kalır. Hesaba giriş bunları buluta taşımaz. Hesabını Profil’den yönetebilirsin.',
                    'Tasks, countdowns and focus history stay on this device. Signing in does not upload them. Manage your account from Profile.'
                  )}
                </Text>

                <View
                  style={[
                    styles.togglesContainer,
                    {
                      backgroundColor: palette.bgSecondary,
                      borderColor: palette.borderSubtle,
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('Verileri JSON olarak yedekle', 'Export data as JSON')}
                    onPress={() => void handleExportBackup()}
                    style={({ pressed }) => [
                      styles.toggleRow,
                      pressed && { backgroundColor: palette.surfaceInteractive },
                    ]}
                  >
                    <View style={styles.toggleMeta}>
                      <Text
                        style={[
                          styles.toggleTitle,
                          { color: palette.ink, fontFamily: FONTS.uiSemiBold },
                        ]}
                      >
                        {t('Verileri Yedekle (JSON)', 'Backup Data (JSON)')}
                      </Text>
                      <Text
                        style={[
                          styles.toggleDesc,
                          { color: palette.inkMuted, fontFamily: FONTS.ui },
                        ]}
                      >
                        {t(
                          'Görevler, odak geçmişi ve oturum günlüğü',
                          'Tasks, focus history, and session log'
                        )}
                      </Text>
                    </View>

                    {isPro ? (
                      <View
                        style={[
                          styles.devStatusBadge,
                          {
                            backgroundColor: palette.brand.primarySoft,
                            borderColor: palette.brand.primaryBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.devStatusBadgeText,
                            { color: palette.brand.primary, fontFamily: FONTS.monoSemiBold },
                          ]}
                        >
                          {t('DIŞA AKTAR', 'EXPORT')}
                        </Text>
                      </View>
                    ) : (
                      <ProBadge size="xs" />
                    )}
                  </Pressable>

                  <View style={[styles.divider, { backgroundColor: palette.divider }]} />

                  <View style={styles.aboutRow}>
                    <Text
                      style={[
                        styles.aboutBrand,
                        { color: palette.inkMuted, fontFamily: FONTS.uiMedium },
                      ]}
                    >
                      Butino
                    </Text>
                    <Text
                      style={[
                        styles.aboutVersion,
                        NUMERIC_TEXT_STYLE,
                        { color: palette.inkSubtle, fontFamily: FONTS.numeric },
                      ]}
                    >
                      v{Constants.expoConfig?.version ?? '2.0.2'}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={t('Aydınlatma metnini aç', 'Open the privacy notice')}
                    onPress={openPrivacyNotice}
                    style={styles.aboutRow}
                  >
                    <Text style={[styles.aboutBrand, { color: palette.brand.primary, fontFamily: FONTS.uiMedium }]}>
                      {t('Aydınlatma Metni ve gizlilik', 'Privacy Notice')}
                    </Text>
                  </Pressable>
                </View>
                {/* Tamamlananları Temizle (Satır içi 1 adımlı onay ile güvenli) */}
                {confirmClearOpen && hasCompleted ? (
                  <View
                    style={[
                      styles.confirmClearBox,
                      {
                        backgroundColor: palette.dangerSoft,
                        borderColor: palette.danger,
                      },
                    ]}
                  >
                    {clearFailed ? (
                      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: palette.danger, fontFamily: FONTS.ui }}>
                        {t('Temizleme kaydedilemedi. Görevler değişmedi.', 'Could not save this change. Tasks were not modified.')}
                      </Text>
                    ) : null}
                    <Text
                      style={[
                        styles.confirmClearPrompt,
                        NUMERIC_TEXT_STYLE,
                        { color: palette.ink, fontFamily: FONTS.uiSemiBold },
                      ]}
                    >
                      {t(
                        `Tamamlanan ${stats.completedCount} görev silinsin mi?`,
                        `Delete ${stats.completedCount} completed ${
                          stats.completedCount === 1 ? 'task' : 'tasks'
                        }?`
                      )}
                    </Text>
                    <View style={[styles.confirmClearActions, stackSettings && styles.stackedRow]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('Temizlemeyi iptal et', 'Cancel clear')}
                        onPress={() => {
                          void triggerSelectHaptic(settings.hapticsEnabled);
                          setConfirmClearOpen(false);
                        }}
                        style={({ pressed }) => [
                          styles.confirmActionBtn,
                          {
                            backgroundColor: pressed
                              ? palette.surfaceInteractive
                              : palette.surfaceElevated,
                            borderColor: palette.borderSubtle,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.confirmActionText,
                            { color: palette.ink, fontFamily: FONTS.uiSemiBold },
                          ]}
                        >
                          {t('Vazgeç', 'Cancel')}
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t(
                          'Tamamlanan görevleri kalıcı olarak temizle',
                          'Permanently clear completed tasks'
                        )}
                        disabled={clearBusy}
                        accessibilityState={{ busy: clearBusy }}
                        onPress={() => {
                          if (clearPending.current) return;
                          clearPending.current = true;
                          setClearBusy(true);
                          setClearFailed(false);
                          void onClearCompleted().then((ok) => {
                            if (ok) handleClose();
                            else setClearFailed(true);
                          }).finally(() => {
                            clearPending.current = false;
                            setClearBusy(false);
                          });
                        }}
                        style={({ pressed }) => [
                          styles.confirmActionBtn,
                          {
                            backgroundColor: palette.danger,
                            borderColor: palette.danger,
                            opacity: pressed ? 0.85 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.confirmActionText,
                            { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold },
                          ]}
                        >
                          {t('Temizle', 'Clear')}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <BevelButton
                    accessibilityRole="button"
                    accessibilityLabel={
                      hasCompleted
                        ? t(
                            `Tamamlanan ${stats.completedCount} görevi temizle`,
                            `Clear ${stats.completedCount} completed tasks`
                          )
                        : t('Temizlenecek tamamlanmış görev yok', 'No completed tasks to clear')
                    }
                    accessibilityState={{ disabled: !hasCompleted }}
                    disabled={!hasCompleted}
                    onPress={() => {
                      void triggerSelectHaptic(settings.hapticsEnabled);
                      setClearFailed(false);
                      setConfirmClearOpen(true);
                    }}
                    backgroundColor={hasCompleted ? palette.dangerSoft : palette.bgSecondary}
                    pressedBackgroundColor={palette.dangerSoft}
                    style={[styles.clearBtn, {
                      borderColor: hasCompleted ? palette.danger : palette.borderSubtle,
                    }]}
                    contentStyle={[
                      styles.clearBtnContent,
                      { opacity: hasCompleted ? 1 : 0.48 },
                    ]}
                  >
                    <TrashPixelIcon size={14} color={palette.danger} />
                    <Text
                      style={[
                        styles.clearBtnText,
                        { color: palette.danger, fontFamily: FONTS.uiBold },
                      ]}
                    >
                      {t('Tamamlananları Temizle', 'Clear Completed')}
                    </Text>
                    <View
                      style={[
                        styles.countBadge,
                        {
                          backgroundColor: palette.surfaceElevated,
                          borderColor: hasCompleted ? palette.danger : palette.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.countBadgeText,
                          NUMERIC_TEXT_STYLE,
                          { color: palette.danger, fontFamily: FONTS.numericBold },
                        ]}
                      >
                        {stats.completedCount}
                      </Text>
                    </View>
                  </BevelButton>
                )}
              </View>

              {/* Geliştirici Araçları (Tekil açılır-kapanır akordeon — varsayılan kapalı) */}
              {isDevToolsEnabled ? (
                <View style={styles.section}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: devExpanded }}
                    accessibilityLabel={t('Geliştirici araçlarını aç veya kapat', 'Toggle developer tools')}
                    onPress={() => {
                      void triggerSelectHaptic(settings.hapticsEnabled);
                      setDevExpanded((prev) => !prev);
                    }}
                    style={({ pressed }) => [
                      styles.devAccordionHeader,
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
                        styles.devAccordionTitle,
                        { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold },
                      ]}
                    >
                      {t('Geliştirici Araçları', 'Developer Tools')}
                    </Text>
                    <Text
                      style={[
                        styles.devAccordionChevron,
                        { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
                      ]}
                    >
                      {devExpanded ? '▴' : '▾'}
                    </Text>
                  </Pressable>

                  {devExpanded ? (
                    <View
                      style={[
                        styles.togglesContainer,
                        {
                          backgroundColor: palette.bgSecondary,
                          borderColor: palette.borderSubtle,
                        },
                      ]}
                    >
                      {settings.soundEnabled ? <SoundPreviews /> : null}
                      {renderOnboardingEntry('tour', t('Tanıtım turunu önizle', 'Preview the guided tour'),
                        withMascotName(t('Temanı seç ve Buti ile dört ekranı gez.', 'Pick a theme and explore all four screens with Buti.'), mascotName))}
                      {/* Tanıtım Hikayesi Kontrolleri */}
                      <View style={styles.devSubHeader}>
                        <Text
                          style={[
                            styles.sectionEyebrow,
                            { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
                          ]}
                        >
                          {t('TANITIM HİKAYESİ', 'ONBOARDING STORY')}
                        </Text>
                      </View>

                      <View style={styles.devActionsRow}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Tanıtım hikayesini önizle"
                          onPress={() => {
                            void triggerSelectHaptic(settings.hapticsEnabled);
                            onClose();
                            openPreview(0);
                          }}
                          style={({ pressed }) => [
                            styles.devActionBtn,
                            {
                              backgroundColor: pressed
                                ? palette.surfaceInteractive
                                : palette.brand.primarySoft,
                              borderColor: palette.brand.primaryBorder,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.devActionText,
                              { color: palette.brand.primary, fontFamily: FONTS.uiSemiBold },
                            ]}
                          >
                            {t('Hikayeyi Önizle', 'Preview Story')}
                          </Text>
                        </Pressable>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Tanıtım hikayesini baştan başlat"
                          onPress={() => {
                            void triggerSelectHaptic(settings.hapticsEnabled);
                            onClose();
                            restartPreview();
                          }}
                          style={({ pressed }) => [
                            styles.devActionBtn,
                            {
                              backgroundColor: pressed
                                ? palette.surfaceInteractive
                                : palette.surfaceSecondary,
                              borderColor: palette.borderSubtle,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.devActionText,
                              { color: palette.ink, fontFamily: FONTS.uiSemiBold },
                            ]}
                          >
                            {t('Baştan Başlat', 'Restart')}
                          </Text>
                        </Pressable>
                      </View>

                      <View style={[styles.divider, { backgroundColor: palette.divider }]} />

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Tanıtım durumunu sıfırla, mevcut durum: ${
                          onboardingCompleted ? 'Tamamlandı' : 'İlk Giriş'
                        }`}
                        onPress={() => {
                          void triggerSelectHaptic(settings.hapticsEnabled);
                          resetCompletion();
                        }}
                        style={({ pressed }) => [
                          styles.toggleRow,
                          pressed && { backgroundColor: palette.surfaceInteractive },
                        ]}
                      >
                        <View style={styles.toggleMeta}>
                          <Text
                            style={[
                              styles.toggleTitle,
                              { color: palette.ink, fontFamily: FONTS.uiSemiBold },
                            ]}
                          >
                            {t('Durumu Sıfırla', 'Reset State')}
                          </Text>
                          <Text
                            style={[
                              styles.toggleDesc,
                              { color: palette.inkMuted, fontFamily: FONTS.ui },
                            ]}
                          >
                            {t('İlk açılış durumuna döndür', 'Restore first-launch state')}
                          </Text>
                        </View>

                        <View
                          style={[
                            styles.devStatusBadge,
                            {
                              backgroundColor: onboardingCompleted
                                ? palette.successSoft
                                : palette.brand.primarySoft,
                              borderColor: onboardingCompleted
                                ? palette.success
                                : palette.brand.primaryBorder,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.devStatusBadgeText,
                              {
                                color: onboardingCompleted
                                  ? palette.success
                                  : palette.brand.primary,
                                fontFamily: FONTS.monoSemiBold,
                              },
                            ]}
                          >
                            {onboardingCompleted ? t('Tamamlandı', 'Completed') : t('İlk Giriş', 'First Launch')}
                          </Text>
                        </View>
                      </Pressable>

                      <View style={[styles.divider, { backgroundColor: palette.divider }]} />

                      <Pressable
                        accessibilityRole="switch"
                        accessibilityState={{ checked: devForceShow }}
                        accessibilityLabel={`Açılışta Zorla Göster: ${
                          devForceShow ? 'Açık' : 'Kapalı'
                        }`}
                        onPress={() => {
                          void triggerSelectHaptic(settings.hapticsEnabled);
                          toggleDevForceShow();
                        }}
                        style={({ pressed }) => [
                          styles.toggleRow,
                          pressed && { backgroundColor: palette.surfaceInteractive },
                        ]}
                      >
                        <View style={styles.toggleMeta}>
                          <Text
                            style={[
                              styles.toggleTitle,
                              { color: palette.ink, fontFamily: FONTS.uiSemiBold },
                            ]}
                          >
                            {t('Açılışta Zorla Göster', 'Force Show on Boot')}
                          </Text>
                          <Text
                            style={[
                              styles.toggleDesc,
                              { color: palette.inkMuted, fontFamily: FONTS.ui },
                            ]}
                          >
                            {t('Her yenilemede hikayeyi otomatik aç', 'Auto-open story on reload')}
                          </Text>
                        </View>

                        <View
                          style={[
                            styles.statusPill,
                            {
                              backgroundColor: devForceShow
                                ? palette.successSoft
                                : palette.surfaceSecondary,
                              borderColor: devForceShow
                                ? palette.success
                                : palette.borderSubtle,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.statusLed,
                              {
                                backgroundColor: devForceShow
                                  ? palette.success
                                  : palette.inkSubtle,
                              },
                            ]}
                          />
                          <Text
                            style={[
                              styles.statusPillText,
                              {
                                color: devForceShow ? palette.success : palette.inkMuted,
                                fontFamily: FONTS.monoSemiBold,
                              },
                            ]}
                          >
                            {devForceShow ? t('AÇIK', 'ON') : t('KAPALI', 'OFF')}
                          </Text>
                        </View>
                      </Pressable>

                      {SHOW_SUBSCRIPTIONS ? (
                        <>
                          <View style={[styles.divider, { backgroundColor: palette.divider }]} />

                          {/* Üyelik Testi Kontrolleri */}
                          <View style={styles.devSubHeader}>
                            <Text
                              style={[
                                styles.sectionEyebrow,
                                { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
                              ]}
                            >
                              ÜYELİK TESTİ
                            </Text>
                          </View>

                          <View style={styles.devActionsRow}>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Butino Pro üyelik ekranını aç"
                              onPress={() => {
                                void triggerSelectHaptic(settings.hapticsEnabled);
                                onClose();
                                openPaywall('settings');
                              }}
                              style={({ pressed }) => [
                                styles.devActionBtn,
                                {
                                  backgroundColor: pressed
                                    ? palette.surfaceInteractive
                                    : palette.brand.primarySoft,
                                  borderColor: palette.brand.primaryBorder,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.devActionText,
                                  { color: palette.brand.primary, fontFamily: FONTS.uiSemiBold },
                                ]}
                              >
                                Üyelik Ekranını Aç
                              </Text>
                            </Pressable>
                          </View>

                          <View style={[styles.divider, { backgroundColor: palette.divider }]} />

                          <View style={styles.devTierGrid}>
                            {devTierOptions.map((item) => {
                              const active = tier === item.id;
                              return (
                                <Pressable
                                  key={item.id}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected: active }}
                                  accessibilityLabel={`Üyelik seviyesini ${item.label} yap`}
                                  onPress={() => {
                                    void triggerSelectHaptic(settings.hapticsEnabled);
                                    setDevTier(item.id);
                                  }}
                                  style={({ pressed }) => [
                                    styles.devTierPill,
                                    {
                                      backgroundColor: active
                                        ? palette.brand.primarySoft
                                        : pressed
                                        ? palette.surfaceInteractive
                                        : palette.surfaceSecondary,
                                      borderColor: active
                                        ? palette.brand.primary
                                        : palette.borderSubtle,
                                    },
                                  ]}
                                >
                                  <Text
                                    numberOfLines={1}
                                    style={[
                                      styles.devTierPillText,
                                      {
                                        color: active ? palette.brand.primary : palette.inkMuted,
                                        fontFamily: FONTS.uiSemiBold,
                                      },
                                    ]}
                                  >
                                    {item.label}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </ScrollView>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  langSwitchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  langPillBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langPillText: {
    fontSize: 11,
    letterSpacing: 0.6,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  dialogWrapper: {
    width: '100%',
    maxWidth: 416,
    alignSelf: 'center',
    borderRadius: RADIUS.lg,
  },
  dialogSurface: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 13,
    borderBottomWidth: 1,
    gap: SPACING.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    minWidth: 0,
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  modeTag: {
    maxWidth: '100%',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
  },
  modeTagText: {
    fontSize: 9.5,
    letterSpacing: 0.6,
  },
  closeBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    flexShrink: 1,
  },
  body: {
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  section: {
    gap: 9,
  },
  sectionEyebrow: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 21,
  },
  sectionLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sectionLink: {
    flexGrow: 1, flexBasis: '45%', minWidth: MIN_TOUCH_TARGET, minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1, borderRadius: RADIUS.sm, paddingVertical: 7, paddingHorizontal: 8, justifyContent: 'center',
  },
  sectionLinkText: { fontSize: 13, lineHeight: 17, fontWeight: '600' },
  stackedRow: { flexDirection: 'column' },
  stackedSetting: { flexDirection: 'column', alignItems: 'stretch' },
  themeGrid: {
    gap: 8,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeCard: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 10,
  },
  themeFinishRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  themeFinishWide: { maxWidth: 224 },
  themeFinishButton: {
    flexGrow: 1, flexBasis: MIN_TOUCH_TARGET, minWidth: MIN_TOUCH_TARGET, minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 3, paddingVertical: 5, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderRadius: RADIUS.sm,
  },
  themeFinishLabel: { fontSize: 12, lineHeight: 16, textAlign: 'center' },
  themeMascotPreview: { position: 'absolute', right: 25, top: -5 },
  themeCardTop: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  swatchCanvas: {
    width: 52,
    height: 31,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: 3,
    justifyContent: 'center',
  },
  swatchCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  swatchLines: { gap: 3 },
  swatchLine: { width: 12, height: 2, borderRadius: 1, opacity: 0.68 },
  swatchShortLine: { width: 7 },
  swatchAccent: { width: 8, height: 8, borderRadius: 2 },
  themeCardChoice: { minHeight: 44, borderRadius: 8, gap: 8 },
  radioDotOuter: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDotInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  demoAppearanceCard: { borderWidth: 1, borderRadius: RADIUS.md, padding: 12, gap: 6, marginBottom: 8 },
  demoAppearanceToggle: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: RADIUS.sm, minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 },
  themeCardLabels: {
    gap: 2,
  },
  themeBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  themeBtnSub: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  togglesContainer: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  motionPreference: { gap: 7, padding: 13 },
  motionChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  motionChoice: {
    minHeight: MIN_TOUCH_TARGET, minWidth: MIN_TOUCH_TARGET, maxWidth: '100%', justifyContent: 'center',
    borderWidth: 1, borderRadius: RADIUS.sm, paddingHorizontal: 11, paddingVertical: 7,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    paddingVertical: 11,
    minHeight: 54,
    gap: 10,
  },
  toggleMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  toggleTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  toggleDesc: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  divider: {
    height: 1,
    marginHorizontal: 13,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    minWidth: 72,
    justifyContent: 'center',
  },
  statusLed: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusPillText: {
    fontSize: 10,
    letterSpacing: 0.5,
  },
  clearBtn: { minHeight: MIN_TOUCH_TARGET },
  clearBtnContent: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  clearBtnText: {
    flexShrink: 1,
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  confirmClearBox: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 10,
  },
  confirmClearPrompt: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  confirmClearActions: {
    flexDirection: 'row',
    gap: 8,
  },
  confirmActionBtn: {
    minHeight: MIN_TOUCH_TARGET,
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmActionText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  devAccordionHeader: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  devAccordionTitle: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  devAccordionChevron: {
    fontSize: 12,
  },
  devSubHeader: {
    paddingHorizontal: 13,
    paddingTop: 10,
    paddingBottom: 2,
  },
  countBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    minWidth: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    fontSize: 12,
    lineHeight: 15,
  },
  devActionsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  devActionBtn: {
    minHeight: MIN_TOUCH_TARGET,
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingVertical: 9,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  devActionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  devStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  devStatusBadgeText: {
    fontSize: 10,
    letterSpacing: 0.3,
  },
  devTierGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  devTierPill: {
    minHeight: MIN_TOUCH_TARGET,
    flexGrow: 1,
    minWidth: '45%',
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  devTierPillText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  aboutBrand: {
    fontSize: 12,
    fontWeight: '500',
  },
  aboutVersion: {
    fontSize: 11,
    letterSpacing: 0.2,
  },
});
