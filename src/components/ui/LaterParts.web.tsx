import { useEffect, useState, useSyncExternalStore, type ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppData } from '@/context/AppDataContext';
import { useOnboarding } from '@/context/OnboardingContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { useI18n } from '@/i18n/useI18n';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, RADIUS, SPACING } from '@/theme/tokens';
import { createLaterPart, type PartDownload } from '@/utils/laterPart';

/** Bu sürede inmeyen parça yok sayılır; sonraki dokunuş yeniden dener. */
const PART_LIMIT_MS = 8000;
/** Hızlı hatta parça bundan önce gelir ve bekleme satırı hiç görünmez. */
const QUIET_MS = 300;

/**
 * Paketleyici, inmekte olan bir dosyayı ikinci kez istemez. Takılan dosyanın etiketine "inmedi" denince
 * onu unutur ve sonraki istek gerçekten yeniden başlar.
 */
function download(fetchPart: () => Promise<ComponentType>): PartDownload<ComponentType> {
  const before = new Set<HTMLScriptElement>(document.scripts);
  const part = fetchPart();
  const files = [...document.scripts].filter((script) => !before.has(script));
  return { part, cancel: () => files.forEach((script) => { if (script.isConnected) script.dispatchEvent(new Event('error')); }) };
}

const onboarding = createLaterPart(() => download(() => import('@/components/onboarding/OnboardingStoryModal').then((source) => source.OnboardingStoryModal)));
const paywall = createLaterPart(() => download(() => import('@/components/pro/PaywallModal').then((source) => source.PaywallModal)));

/** İlk ziyarette maskot seçilirken iner; ilk sayfa beklemeden açılır. */
export function preloadOnboarding() {
  onboarding.load().catch(() => {});
}

/** Parça indi mi: açılan tanıtım arkadaki ekranı ancak o zaman kilitler. */
export function useOnboardingReady(): boolean {
  return useSyncExternalStore(onboarding.subscribe, onboarding.ready, onboarding.ready) !== null;
}

function useLaterPart(source: typeof onboarding) {
  const part = useSyncExternalStore(source.subscribe, source.ready, source.ready);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (part) return;
    let waiting = true;
    const fail = () => {
      if (!waiting) return;
      waiting = false;
      setFailed(true);
    };
    const limit = setTimeout(() => {
      fail();
      source.giveUp();
    }, PART_LIMIT_MS);
    source.load().catch(fail);
    return () => {
      waiting = false;
      clearTimeout(limit);
    };
  }, [part, source]);
  return { part, failed };
}

/** Parça inerken alttaki denetimlerin üstünde duran sessiz satır. Dokunuşu tutmaz. */
function Opening() {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), QUIET_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite" testID="part-opening" style={styles.opening}>
      {shown ? (
        <Text style={[styles.line, { color: palette.inkMuted, backgroundColor: palette.surfaceElevated, borderColor: palette.borderSubtle }]}>
          {t('Açılıyor…', 'Opening…')}
        </Text>
      ) : null}
    </View>
  );
}

/** İnmeyen tanıtım kapanır ama görülmüş sayılmaz. */
function OnboardingUnavailable() {
  const { closePreview, isPreviewMode } = useOnboarding();
  const { showToast } = useAppData();
  const { t } = useI18n();
  useEffect(() => {
    // Kendiliğinden açılan tanıtım sessizce sonraki ziyarete kalır; kişinin istediği bir cevap alır.
    if (isPreviewMode) showToast(t('Açılamadı. Bağlantını kontrol edip yeniden dene.', 'Could not open. Check your connection and try again.'));
    closePreview();
  }, [closePreview, isPreviewMode, showToast, t]);
  return null;
}

function OnboardingWhenLoaded() {
  const { part: Story, failed } = useLaterPart(onboarding);
  if (Story) return <Story />;
  return failed ? <OnboardingUnavailable /> : <Opening />;
}

export function OnboardingPart() {
  const { isVisible } = useOnboarding();
  return isVisible ? <OnboardingWhenLoaded /> : null;
}

function PaywallUnavailable() {
  const { closePaywall } = useSubscription();
  useEffect(() => { closePaywall(); }, [closePaywall]);
  return null;
}

function PaywallWhenLoaded() {
  const { part: Paywall, failed } = useLaterPart(paywall);
  if (Paywall) return <Paywall />;
  return failed ? <PaywallUnavailable /> : <Opening />;
}

export function PaywallPart() {
  const { paywallVisible } = useSubscription();
  return paywallVisible ? <PaywallWhenLoaded /> : null;
}

const styles = StyleSheet.create({
  // Alt menünün ve Odak'taki Başlat satırının üstü.
  opening: { position: 'absolute', left: 0, right: 0, bottom: 142, alignItems: 'center', zIndex: 105 },
  line: {
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderWidth: 1, borderRadius: RADIUS.md,
    fontSize: 13, lineHeight: 18, fontFamily: FONTS.uiMedium, overflow: 'hidden',
  },
});
