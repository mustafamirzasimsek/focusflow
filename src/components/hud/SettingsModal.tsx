import { ThemeCurtain } from '@/components/ui/ThemeCurtain';
import { useOpticalDemo } from '@/theme/OpticalDemoContext';
import { SheetSky } from '@/components/openAir/Backdrop';
import { OpenAirGate } from '@/components/openAir/OpenAirGate';
import { hasOwnFinish, isOpenAir, isUltraTheme } from '@/types/todo';
import Constants from 'expo-constants';
import { ThemeSwatch } from '@/components/hud/ThemeSwatch';
import { useMaterial } from '@/theme/material';
import { ultraSurface } from '@/theme/ultraMaterial';
import { useMascot, useMascotName, withMascotName } from '@/context/MascotContext';
import { LIQUID_GLASS_FILL } from '@/theme/glassTokens';
import { glassTint, useGlassSurface } from '@/theme/useGlassSurface';
import { MascotAvatar } from '@/components/onboarding/MascotAvatar';
import React, { startTransition, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Linking,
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
import { Collapsible } from '@/components/ui/Collapsible';
import { DisclosureGlyph } from '@/components/ui/DisclosureGlyph';
import { useDialogMotion } from '@/components/ui/MotionReveal';
import { SelectChip } from '@/components/ui/SelectChip';
import { SwitchPlate } from '@/components/ui/SwitchPlate';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { ClosePixelIcon, SettingsPixelIcon, TrashPixelIcon } from '@/components/icons/RetroIcons';
import { ProBadge } from '@/components/pro/ProBadge';
import { RestoreBackup } from '@/components/hud/RestoreBackup';
import { BevelButton } from '@/components/ui/BevelBox';
import { useAppData } from '@/context/AppDataContext';
import { useOnboarding } from '@/context/OnboardingContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { getThemeDisplay } from '@/i18n/core';
import { focusTitle } from '@/components/onboarding/dialogKeys';
import { shieldTaps } from '@/components/ui/TapShield';
import { useI18n } from '@/i18n/useI18n';
import { useAppTheme } from '@/theme/ThemeContext';
import {
  airRadius,
  FONTS,
  NUMERIC_TEXT_STYLE,
  PALETTES,
  MIN_TOUCH_TARGET,
  RADIUS,
  SPACING,
  THEME_SHADOWS,
  tracking,
} from '@/theme/tokens';
import { SHOW_SUBSCRIPTIONS, type SubscriptionTier } from '@/types/subscription';
import { isProThemeMode, THEME_MODES, type ThemeMode } from '@/types/todo';
import { attempt } from '@/utils/attempt';
import { feel } from '@/utils/feel';
import { triggerSelectHaptic } from '@/utils/haptics';
import { getLocalDateKey } from '@/utils/pomodoroHelpers';
import { OWN_SOUND } from '@/utils/uiTapPolicy';
import { playSoundEffect, type SoundEffectKey } from '@/utils/soundEffects';
import { useCanKeepScreenOn } from '@/utils/useKeepScreenOn';
import type { MemoryStats } from '@/utils/todoHelpers';
import { openPrivacyNotice } from '@/utils/legalLinks';
import {
  enableNativePomodoroAlerts, enableNativePreciseAlarm,
  getNativePomodoroAlertState, subscribeNativePomodoroAlerts,
} from '@/utils/nativePomodoroAlert';
import type { NativePomodoroAlertState } from '@/utils/nativePomodoroAlertTypes';
import { getWebPomodoroNotifications, requestWebPomodoroNotifications } from '@/utils/webPomodoroAlert';

/** Seçicideki sıra: iki temel tema, ardından Ultra, sonra renkler. Kayıtlı tema kimlikleri değişmez. Açık Hava kendi kapısındadır. */
const THEME_SHELF: readonly ThemeMode[] = [
  ...THEME_MODES.slice(0, 2),
  ...THEME_MODES.filter((mode) => isUltraTheme(mode)),
  ...THEME_MODES.slice(2).filter((mode) => !hasOwnFinish(mode)),
];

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
            disabled={busy} accessibilityState={{ disabled: busy, busy }} aria-busy={busy} onPress={enable}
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
    ? t('İzin açık. Ekran kapalıyken uyarı cihazın bildirim ayarlarına göre gelir.', 'Allowed. When the screen locks, alerts follow your device notification settings.')
    : status === 'approximate'
      ? t('İzin açık. Kesin alarm izni olmadan bildirim gecikebilir.', 'Notifications are allowed, but may arrive late without exact-alarm access.')
      : status === 'blocked'
        ? t('İzin kapalı. Telefonunun Butino bildirim ayarlarından açabilirsin.', 'Blocked. Allow notifications in your phone’s Butino settings.')
        : t('Henüz izin yok. Ekran kilitliyken de süre bitişinde bildirim al.', 'Not allowed yet. Get a notification when the timer ends with the screen locked.');
  const actionLabel = status === 'approximate' ? t('Kesin alarm', 'Exact alarm')
    : status === 'blocked' ? t('Ayarları aç', 'Open settings') : t('İzin ver', 'Allow');
  const enable = () => {
    if (busy) return;
    if (status === 'blocked') {
      // The phone will not ask again. Coming back from its settings refreshes this row.
      void Linking.openSettings().catch(() => undefined);
      return;
    }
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
        {status !== 'allowed' ? (
          <Pressable accessibilityRole="button" accessibilityLabel={actionLabel} disabled={busy}
            accessibilityState={{ disabled: busy, busy }} aria-busy={busy} onPress={enable}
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
  ['dialDetent', 'Kadran çevirme', 'Dial turn'],
  ['focusStart', 'Odak başlangıcı', 'Focus started'],
  ['timerPause', 'Duraklatma', 'Pause'],
  ['rewind', 'Sıfırlama', 'Reset'],
  ['pomodoroDone', 'Odak bitişi', 'Focus finished'],
  ['breakDone', 'Mola bitişi', 'Break finished'],
  ['complete', 'Görev tamamlama', 'Task completed'],
  ['check', 'Alt adım', 'Subtask done'],
  ['remove', 'Görev silme', 'Task deleted'],
  ['countdownSaved', 'Geri sayım kaydı', 'Countdown saved'],
  ['countdownDone', 'Geri sayım bitişi', 'Countdown finished'],
  ['lapMarked', 'Kronometre turu', 'Stopwatch lap'],
  ['themeScan', 'Tema değişimi', 'Theme change'],
];

function SoundPreviews() {
  const { palette, settings } = useAppTheme();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<'started' | 'blocked' | null>(null);
  const previewId = useRef(0);
  const preview = async (sound: SoundEffectKey) => {
    const id = ++previewId.current;
    const started = await playSoundEffect(sound, settings.soundEnabled, { preview: true });
    if (id === previewId.current) setResult(started ? 'started' : 'blocked');
  };
  return (
    <>
      <View style={[styles.divider, { backgroundColor: palette.divider }]} />
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
        onPress={() => { previewId.current++; setResult(null); setOpen(!open); }}
        style={({ pressed }) => [styles.toggleRow, pressed && { backgroundColor: palette.surfaceInteractive }]}>
        <Text style={[styles.toggleTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>
          {t('Sesleri dene', 'Preview sounds')}
        </Text>
        <DisclosureGlyph open={open} color={palette.inkMuted} />
      </Pressable>
      <Collapsible open={open}>
        {SOUND_PREVIEWS.map(([key, tr, en]) => (
          <Pressable key={key} accessibilityRole="button" {...OWN_SOUND} onPress={() => void preview(key)}
            accessibilityLabel={t(`${tr} sesini çal`, `Play ${en.toLowerCase()} sound`)}
            style={({ pressed }) => [styles.toggleRow, { minHeight: MIN_TOUCH_TARGET },
              pressed && { backgroundColor: palette.surfaceInteractive }]}>
            <Text style={[styles.toggleTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>{t(tr, en)}</Text>
            <Text aria-hidden style={{ color: palette.inkMuted }}>▶</Text>
          </Pressable>
        ))}
        {result && <Text accessibilityRole="status" accessibilityLiveRegion="polite"
          style={[styles.toggleDesc, { paddingHorizontal: 12, paddingBottom: 9, color: result === 'started' ? palette.text.success : palette.inkMuted, fontFamily: FONTS.ui }]}>
          {result === 'started' ? t('Ses başlatıldı.', 'Sound started.')
            : t('Ses başlatılamadı. Bir saniye bekleyip tekrar dene.', 'Sound could not start. Wait a second and try again.')}
        </Text>}
      </Collapsible>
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
  const { palette, settings, settingsLoaded, setThemeMode, toggleCrt, toggleHaptics, toggleSound, toggleTouchSounds, toggleKeepScreenOn, setMotionMode } = useAppTheme();
  const { lang, setLanguage, t } = useI18n();
  const material = useMaterial();
  const supportsGlass = useGlassSurface();
  const { available: demoAvailable, enabled: demoEnabled, setEnabled: setDemoEnabled } = useOpticalDemo();
  const crystal = settings.liquidGlass;
  const glass = crystal && supportsGlass;
  const {
    completed: onboardingCompleted,
    devForceShow,
    isDevToolsEnabled,
    openPreview,
    openReplay,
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
    shieldTaps();
    setDevExpanded(false);
    setConfirmClearOpen(false);
    setClearFailed(false);
    onClose();
  };

  // Dünya baloncuğun içinde görünsün diye pencere, geçiş başladıktan hemen sonra kapanır.
  const gone = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (gone.current) clearTimeout(gone.current); }, []);

  const canKeepScreenOn = useCanKeepScreenOn();
  const toggleItems = [
    {
      id: 'crt',
      title: t('Ekran dokusu', 'Screen texture'),
      description: isOpenAir(settings.themeMode) ? t('Açık Hava’da su küresi dokusuzdur.', 'The water globe in Open Air has no texture.')
        : t('Sayaç ekranında temaya özel ince doku', 'A fine texture on the timer, different in each theme'),
      enabled: settings.crtEnabled,
      disabled: isOpenAir(settings.themeMode),
      onPress: toggleCrt,
    },
    {
      id: 'haptics',
      title: t('Titreşim', 'Vibration'),
      description: t('Dokununca hafif titreşim', 'A light buzz when you tap'),
      enabled: settings.hapticsEnabled,
      onPress: toggleHaptics,
    },
    {
      id: 'sound',
      title: t('Ses efektleri', 'Sound effects'),
      description: t('Tuşlarda, görevlerde ve süre bitince kısa sesler', 'Short sounds for keys, tasks and timers'),
      enabled: settings.soundEnabled,
      onPress: toggleSound,
    },
    {
      id: 'touchSounds',
      title: t('Dokunuş sesleri', 'Touch sounds'),
      description: settings.soundEnabled ? t('Tuşların ve kadranın küçük sesleri', 'The small sounds of keys and the dial')
        : t('Önce ses efektlerini aç.', 'Turn on sound effects first.'),
      enabled: settings.touchSoundsEnabled !== false,
      disabled: !settings.soundEnabled,
      onPress: toggleTouchSounds,
    },
    {
      id: 'keepScreenOn',
      title: t('Sayaç işlerken ekran açık kalsın', 'Keep screen on while timing'),
      description: canKeepScreenOn ? t('Pil biraz daha çabuk biter.', 'Uses a little more battery.')
        : t('Bu tarayıcı desteklemiyor.', 'This browser doesn’t support it.'),
      enabled: canKeepScreenOn && settings.keepScreenOn === true,
      disabled: !canKeepScreenOn,
      onPress: toggleKeepScreenOn,
    },
  ];

  const themeOptions: {
    mode: ThemeMode;
    title: string;
    subtitle: string;
    preview: (typeof PALETTES)[ThemeMode];
    isProTheme: boolean;
  }[] = THEME_SHELF.map((mode) => {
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

    await attempt(async () => {
      // Throws while the task list is unreadable; that must end in the failure toast, not a crash.
      const json = await exportBackupJson();
      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `butino-yedek-${getLocalDateKey()}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else {
        await Share.share({
          title: t('Butino yedeği', 'Butino backup'),
          message: json,
        });
      }
      showToast(t('Yedek oluşturuldu', 'Backup created'));
    }, () => undefined, () => showToast(t('Yedek oluşturulamadı. Tekrar dene.', 'Could not create the backup. Try again.')));
  };

  const hasCompleted = stats.completedCount > 0;
  const motion = useDialogMotion(visible, 'settings');
  const titleRef = useRef<React.ComponentRef<typeof Text>>(null);
  useEffect(() => { if (motion.mounted) focusTitle(titleRef.current); }, [motion.mounted]);
  const { mascot, openMascotPicker } = useMascot();
  const mascotName = useMascotName();
  const pendingReplay = useRef<'story' | 'tour' | 'mascot' | null>(null);
  useEffect(() => {
    if (motion.mounted || !pendingReplay.current) return;
    const replay = pendingReplay.current;
    pendingReplay.current = null;
    if (replay === 'story') openReplay();
    else if (replay === 'tour') openGuidedTour();
    else openMascotPicker();
  }, [motion.mounted, openGuidedTour, openMascotPicker, openReplay]);
  const renderOnboardingEntry = (key: 'mascot' | 'story' | 'tour', title: string, description: string) => (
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
  // Pencere önce görünen üst bölümle açılır. Altta kalan bölümler açılış hareketi bitince kurulur; hareket onları beklemez.
  const [whole, setWhole] = useState(false);
  if (whole && !motion.mounted) setWhole(false);
  const jumpWhenPlaced = useRef<Section | null>(null);
  useEffect(() => {
    if (!motion.mounted) return;
    const rest = setTimeout(() => startTransition(() => setWhole(true)), motion.reducedMotion ? 0 : 460);
    return () => { clearTimeout(rest); offsets.current = {}; jumpWhenPlaced.current = null; };
  }, [motion.mounted, motion.reducedMotion]);
  const jumpTo = (id: Section) => {
    const y = offsets.current[id];
    if (y === undefined) {
      jumpWhenPlaced.current = id;
      setWhole(true);
      return;
    }
    if (Platform.OS === 'web') {
      const node = headings.current[id] as unknown as HTMLElement | null;
      if (node && typeof node.setAttribute === 'function') {
        node.setAttribute('tabindex', '-1');
        node.focus({ preventScroll: true });
      }
    }
    bodyRef.current?.scrollTo({ y: Math.max(0, y - SPACING.sm), animated: !motion.reducedMotion });
  };
  const placeSection = (id: Section, y: number) => {
    offsets.current[id] = y;
    if (jumpWhenPlaced.current !== id) return;
    jumpWhenPlaced.current = null;
    jumpTo(id);
  };

  return (
    <Modal
      visible={motion.mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
      aria-label={t('Ayarlar', 'Settings')}
    >
      <View style={styles.backdrop} pointerEvents={visible ? 'auto' : 'none'}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }, motion.scrim]} />
        <Pressable
          accessible={false}
          focusable={false}
          tabIndex={-1}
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
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            <SheetSky height={170} />
            <Animated.View style={[styles.dialogContent, motion.content]}>
            {/* Üst Başlık Bandı */}
            <View
              style={[
                styles.headerBar,
                {
                  backgroundColor: (crystal && glass) || isOpenAir(palette.mode) ? 'transparent' : glassTint(palette.surfaceSecondary, palette.isDark, glass),
                  borderBottomColor: isOpenAir(palette.mode) ? 'transparent' : palette.borderSubtle,
                },
              ]}
            >
              <View style={styles.headerLeft}>
                <SettingsPixelIcon size={15} color={palette.inkMuted} />
                <Text
                  ref={titleRef}
                  accessibilityRole="header"
                  style={[styles.headerTitle, { color: palette.ink, fontFamily: FONTS.displayBold }]}
                >
                  {t('Ayarlar', 'Settings')}
                </Text>
                <View
                  style={[
                    styles.modeTag,
                    {
                      backgroundColor: palette.surface,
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
                    {getThemeDisplay(settings.themeMode, lang)[isOpenAir(settings.themeMode) ? 'label' : 'badge']}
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
                  material.key,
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
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
              showsVerticalScrollIndicator
              style={styles.bodyScroll}
              contentContainerStyle={styles.body}
            >
              <OpenAirGate ready={whole} onEnter={() => { gone.current = setTimeout(handleClose, 120); }} />
              <View role="group" accessibilityLabel={t('Ayarlar bölümleri', 'Settings sections')} style={styles.sectionLinks}>
                {(Object.keys(sectionNames) as Section[]).map((id) => (
                  <TactilePressable key={id} accessibilityRole="button"
                    accessibilityLabel={t(`${sectionNames[id]} bölümüne git`, `Go to ${sectionNames[id]}`)}
                    onPress={() => jumpTo(id)}
                    backgroundColor={palette.surfaceSecondary} pressedBackgroundColor={palette.surfacePressed}
                    style={[styles.sectionLink, material.key, { borderColor: palette.borderSubtle }]}>
                    <Text style={[styles.sectionLinkText, isOpenAir(palette.mode) && styles.centered, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>{sectionNames[id]}</Text>
                  </TactilePressable>
                ))}
              </View>

              {/* Each palette offers both finishes in one card. */}
              <View style={styles.section} onLayout={(event) => { placeSection('appearance', event.nativeEvent.layout.y); }}>
                {sectionLabel('appearance')}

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
                            style={[styles.themeCard, material.row, {
                              backgroundColor: selected ? palette.brand.primarySoft : palette.surfaceSecondary,
                              borderColor: selected ? palette.brand.primary : palette.borderSubtle,
                            }]}
                          >
                            <Pressable
                              testID={`theme-select-${opt.mode}`}
                              accessibilityRole="button"
                              accessibilityState={{ selected }} aria-pressed={selected}
                              accessibilityLabel={locked
                                ? t(`${opt.title}: Pro teması, kilitli`, `${opt.title}: locked Pro theme`)
                                : t(`${opt.title} temasını seç`, `Select ${opt.title} theme`)}
                              accessibilityHint={!locked && !isUltraTheme(opt.mode)
                                ? t('Son kullanılan Mat veya Cam görünümüyle açar.', 'Restores the last used Matte or Glass finish.')
                                : undefined}
                              onPress={() => { if (!selected) handleSelectTheme(opt.mode, opt.isProTheme); }}
                              style={({ pressed }) => [styles.themeCardChoice, pressed && { backgroundColor: palette.surfaceInteractive }]}
                            >
                              <View>
                                <ThemeSwatch mode={opt.mode} finish={isUltraTheme(opt.mode) ? 'ultra'
                                  : (selected ? settings.liquidGlass : settings.themeFinishHistory?.[opt.mode] ?? opt.mode === 'liquid') ? 'glass' : 'matte'} />
                                {selected ? (
                                  <View aria-hidden pointerEvents="none" style={styles.themeMascotPreview}>
                                    <MascotAvatar id={mascot ?? 'buti'} size={44} still />
                                  </View>
                                ) : null}
                              </View>

                              <View aria-hidden style={styles.themeCardTop}>
                              <View style={styles.themeCardLabels}>
                                <Text
                                  style={[
                                    styles.themeBtnText,
                                    {
                                      color: selected ? palette.text.primary : palette.ink,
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
                                {SHOW_SUBSCRIPTIONS && opt.isProTheme ? <ProBadge active={!locked} size="xs" /> : (
                                  <View style={[styles.radioDotOuter, {
                                    borderColor: selected ? palette.brand.primary : palette.inkMuted,
                                  }]}>
                                    {selected ? <View style={[styles.radioDotInner, { backgroundColor: palette.brand.primary }]} /> : null}
                                  </View>
                                )}
                              </View>
                            </Pressable>

                            <View style={[styles.themeFinishRow, stackSettings && styles.themeFinishWide]}>
                              {isUltraTheme(opt.mode) ? <Pressable
                                testID={`choose-${opt.mode}`} accessibilityRole="radio" accessibilityLabel={opt.title}
                                accessibilityState={{ checked: selected }} aria-checked={selected}
                                onPress={() => setThemeMode(opt.mode)}
                                style={({ pressed }) => [styles.themeFinishButton, { backgroundColor: selected ? palette.brand.primary : pressed ? palette.surfaceInteractive : palette.surface, borderColor: selected ? palette.brand.primary : palette.borderSubtle }]}>
                                <Text style={[styles.themeFinishLabel, { color: selected ? palette.brand.onPrimary : palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700' }]}>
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
                                      fontFamily: active ? FONTS.uiBold : FONTS.uiSemiBold, fontWeight: active ? '700' : '600',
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

                {demoAvailable ? (
                  <View style={[styles.demoAppearanceCard, material.well, { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle }]}>
                    <Text accessibilityRole="header" style={[styles.toggleTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>
                      {t('Demo arayüz', 'Demo interface')}
                    </Text>
                    <Text style={[styles.toggleDesc, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
                      {t('Deneme aşamasında bir cam görünüm. Takılabilir ya da yavaşlatabilir. Kapatınca veya sayfayı yenileyince normal görünüm gelir.',
                        'A glass look we are still trying out. It may stutter or slow things down. Switch it off or reload to go back.')}
                    </Text>
                    <Pressable
                      testID="optical-demo-toggle"
                      {...OWN_SOUND}
                      accessibilityRole="switch"
                      accessibilityLabel={t('Demo arayüz', 'Demo interface')}
                      accessibilityState={{ checked: demoEnabled }}
                      aria-checked={demoEnabled}
                      onPress={() => { feel(demoEnabled ? 'toggleOff' : 'toggleOn', settings); setDemoEnabled(!demoEnabled); }}
                      style={[styles.demoAppearanceToggle, material.key, { backgroundColor: demoEnabled ? palette.brand.primary : palette.surface, borderColor: palette.borderSubtle }]}
                    >
                      <Text style={[styles.toggleTitle, { color: demoEnabled ? palette.brand.onPrimary : palette.ink, fontFamily: FONTS.uiSemiBold }]}>
                        {demoEnabled ? t('Demo arayüzü kapat', 'Turn off demo interface') : t('Demo arayüzü aç', 'Turn on demo interface')}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>

              {!whole ? <View style={{ minHeight: dialogMaxHeight }} /> : (
              <>
              {/* Dil Seçici — English & Türkçe */}
              <View style={styles.section} onLayout={(event) => { placeSection('language', event.nativeEvent.layout.y); }}>
                {sectionLabel('language')}

                <View
                  style={[
                    styles.togglesContainer,
                    material.row,
                    {
                      backgroundColor: palette.surface,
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
                        {t('Uygulama dili', 'App language')}
                      </Text>
                      <Text
                        style={[
                          styles.toggleDesc,
                          { color: palette.inkMuted, fontFamily: FONTS.ui },
                        ]}
                      >
                        {t('Türkçe ya da English. Hemen değişir.', 'English or Türkçe. Changes right away.')}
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
                                  color: active ? palette.text.primary : palette.inkMuted,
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
              <View style={styles.section} onLayout={(event) => { placeSection('experience', event.nativeEvent.layout.y); }}>
                {sectionLabel('experience')}

                <View
                  style={[
                    styles.togglesContainer,
                    material.row,
                    {
                      backgroundColor: palette.surface,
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
                          <SelectChip key={mode} accessibilityRole="radio" accessibilityLabel={label}
                            accessibilityState={{ checked: active }} aria-checked={active}
                            disabled={!settingsLoaded} onPress={() => setMotionMode(mode)}
                            label={label} selected={active} restBackground={palette.surfaceSecondary} />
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
                        {...OWN_SOUND}
                        accessibilityRole="switch"
                        accessibilityState={{ checked: item.enabled, disabled: item.disabled }} aria-checked={item.enabled}
                        accessibilityLabel={item.disabled ? `${item.title}. ${item.description}` : item.title}
                        disabled={item.disabled}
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
                              { color: item.disabled ? palette.inkMuted : palette.ink, fontFamily: FONTS.uiSemiBold },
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

                        <View style={item.disabled && styles.restingSwitch}><SwitchPlate on={item.enabled} /></View>
                      </Pressable>
                    </React.Fragment>
                  ))}
                  {Platform.OS === 'web' ? <WebPomodoroNotificationSetting /> : <NativePomodoroNotificationSetting />}
                  <View style={[styles.divider, { backgroundColor: palette.divider }]} />
                  {renderOnboardingEntry('mascot', t('Maskotu değiştir', 'Change mascot'),
                    isOpenAir(settings.themeMode) ? t('Burada Puf yanında. Seçimin öbür temalarda geçerli.', 'Puf is with you here. Your pick applies in the other themes.')
                      : t('Listenin sol üstünde sana eşlik edecek karakteri seç.', 'Choose the companion in the top corner of your list.'))}
                  <View style={[styles.divider, { backgroundColor: palette.divider }]} />
                  {renderOnboardingEntry('story', t('Tanıtımı izle', 'Watch the introduction'),
                    t('Dört kısa sayfada Butino.', 'Butino in four short pages.'))}
                  <View style={[styles.divider, { backgroundColor: palette.divider }]} />
                  {renderOnboardingEntry('tour', t('Kısa tur', 'Quick tour'),
                    t('Temanı seç, beş adımda ekranları gez.', 'Pick a theme, then see the screens in five steps.'))}
                </View>
              </View>

              {/* Veri & Hakkında */}
              <View style={styles.section} onLayout={(event) => { placeSection('data', event.nativeEvent.layout.y); }}>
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
                    material.row,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderSubtle,
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('Verilerini yedekle', 'Back up your data')}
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
                        {t('Verilerini yedekle', 'Back up your data')}
                      </Text>
                      <Text
                        style={[
                          styles.toggleDesc,
                          { color: palette.inkMuted, fontFamily: FONTS.ui },
                        ]}
                      >
                        {t(
                          'Görevlerin, geri sayımların ve odak geçmişin tek dosyada',
                          'Your tasks, countdowns and focus history in one file'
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
                            { color: palette.text.primary, fontFamily: FONTS.monoSemiBold },
                          ]}
                        >
                          {t('YEDEK AL', 'BACK UP')}
                        </Text>
                      </View>
                    ) : (
                      <ProBadge size="xs" />
                    )}
                  </Pressable>

                  <View style={[styles.divider, { backgroundColor: palette.divider }]} />
                  <RestoreBackup onAdded={handleClose} />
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
                      v{Constants.expoConfig?.version ?? '2.2.0'}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={t('Aydınlatma metnini aç', 'Open the privacy notice')}
                    onPress={openPrivacyNotice}
                    style={styles.aboutRow}
                  >
                    <Text style={[styles.aboutBrand, { color: palette.text.primary, fontFamily: FONTS.uiMedium }]}>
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
                      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: palette.text.danger, fontFamily: FONTS.ui }}>
                        {t('Görevler temizlenemedi. Hiçbir şey silinmedi.', 'Could not clear the tasks. Nothing was deleted.')}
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
                        accessibilityLabel={t('Vazgeç', 'Cancel')}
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
                        accessibilityState={{ busy: clearBusy }} aria-busy={clearBusy}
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
                        { color: palette.text.danger, fontFamily: FONTS.uiBold },
                      ]}
                    >
                      {t('Tamamlananları temizle', 'Clear completed')}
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
                          { color: palette.text.danger, fontFamily: FONTS.numericBold },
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
                    accessibilityState={{ expanded: devExpanded }} aria-expanded={devExpanded}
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
                      {renderOnboardingEntry('tour', t('Kısa turu önizle', 'Preview the quick tour'),
                        withMascotName(t('Temanı seç ve Buti ile dört ekranı gez.', 'Pick a theme and explore all four screens with Buti.'), mascotName))}
                      {/* Tanıtım Hikayesi Kontrolleri */}
                      <View style={styles.devSubHeader}>
                        <Text
                          style={[
                            styles.sectionEyebrow,
                            { color: palette.inkSubtle, fontFamily: FONTS.monoSemiBold },
                          ]}
                        >
                          {t('TANITIM', 'INTRODUCTION')}
                        </Text>
                      </View>

                      <View style={styles.devActionsRow}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Tanıtımı önizle"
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
                              { color: palette.text.primary, fontFamily: FONTS.uiSemiBold },
                            ]}
                          >
                            {t('Tanıtımı önizle', 'Preview introduction')}
                          </Text>
                        </Pressable>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Tanıtımı baştan başlat"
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
                                  ? palette.text.success
                                  : palette.text.primary,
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
                        accessibilityState={{ checked: devForceShow }} aria-checked={devForceShow}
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
                            {t('Her yenilemede ilk sayfayı aç', 'Open the first page on every reload')}
                          </Text>
                        </View>

                        <SwitchPlate on={devForceShow} />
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
                                  { color: palette.text.primary, fontFamily: FONTS.uiSemiBold },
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
                                  accessibilityState={{ selected: active }} aria-pressed={active}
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
                                        color: active ? palette.text.primary : palette.inkMuted,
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
              </>
              )}
            </ScrollView>
            </Animated.View>
          </View>
        </Animated.View>
        <ThemeCurtain />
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
    borderRadius: airRadius('key'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  langPillText: {
    fontSize: 12,
    letterSpacing: tracking(0.4),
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
    fontSize: 17,
    letterSpacing: 0.3,
  },
  modeTag: {
    maxWidth: '100%',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  modeTagText: {
    fontSize: 12,
    letterSpacing: 0.3,
  },
  closeBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: airRadius('key'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogContent: { flexShrink: 1 },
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
    borderWidth: 1, borderRadius: airRadius('key'), paddingVertical: 7, paddingHorizontal: 8, justifyContent: 'center',
  },
  centered: { textAlign: 'center' },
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
    padding: 8,
    gap: 9,
  },
  themeFinishRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  themeFinishWide: { maxWidth: 224 },
  themeFinishButton: {
    flexGrow: 1, flexBasis: MIN_TOUCH_TARGET, minWidth: MIN_TOUCH_TARGET, minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 3, paddingVertical: 5, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderRadius: airRadius('key'),
  },
  themeFinishLabel: { fontSize: 12, lineHeight: 16, textAlign: 'center' },
  themeMascotPreview: { position: 'absolute', right: 6, bottom: -4 },
  themeCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 6,
  },
  themeCardChoice: { flexGrow: 1, minHeight: 44, borderRadius: RADIUS.sm, gap: 9 },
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
  demoAppearanceCard: { borderWidth: 1, borderRadius: RADIUS.md, padding: 12, gap: 6, marginTop: 10 },
  demoAppearanceToggle: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: airRadius('key'), minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 },
  themeCardLabels: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  themeBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  themeBtnSub: {
    fontSize: 12,
    lineHeight: 16,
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
    borderWidth: 1, borderRadius: airRadius('key'), paddingHorizontal: 11, paddingVertical: 7,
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
  restingSwitch: { opacity: 0.45 },
  toggleDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  divider: {
    height: 1,
    marginHorizontal: 13,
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
    borderRadius: airRadius('key'),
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
    borderRadius: airRadius('key'),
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
    borderRadius: airRadius('key'),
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
    borderRadius: airRadius('key'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  devStatusBadgeText: {
    fontSize: 12,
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
    borderRadius: airRadius('key'),
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  devTierPillText: {
    fontSize: 12,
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
    fontSize: 12,
    letterSpacing: 0.2,
  },
});
