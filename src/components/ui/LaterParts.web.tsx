import { useEffect, useState, type ComponentType } from 'react';
import { useAppData } from '@/context/AppDataContext';
import { useOnboarding } from '@/context/OnboardingContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { useI18n } from '@/i18n/useI18n';

/** Bu sürede inmeyen parça yok sayılır; arkadaki ekran kilitli kalmaz. */
const PART_LIMIT_MS = 8000;

/** Yalnızca istenince inen ekran. İnmezse sonraki istek yeniden dener. */
function laterPart(fetchPart: () => Promise<ComponentType>) {
  let ready: ComponentType | null = null;
  let pending: Promise<ComponentType> | null = null;
  return {
    ready: () => ready,
    load: () => {
      pending ??= fetchPart().then((part) => (ready = part), (error: unknown) => {
        pending = null;
        throw error;
      });
      return pending;
    },
  };
}
type LaterPart = ReturnType<typeof laterPart>;

const onboarding = laterPart(() => import('@/components/onboarding/OnboardingStoryModal').then((source) => source.OnboardingStoryModal));
const paywall = laterPart(() => import('@/components/pro/PaywallModal').then((source) => source.PaywallModal));

/** İlk ziyarette maskot seçilirken iner; tanıtım beklemeden başlar. */
export function preloadOnboarding() {
  onboarding.load().catch(() => {});
}

function useLaterPart(source: LaterPart) {
  const [state, setState] = useState<{ part: ComponentType | null; failed: boolean }>(() => ({ part: source.ready(), failed: false }));
  const { part } = state;
  useEffect(() => {
    if (part) return;
    let waiting = true;
    const settle = (next: ComponentType | null) => {
      if (!waiting) return;
      waiting = false;
      clearTimeout(limit);
      setState({ part: next, failed: next === null });
    };
    const limit = setTimeout(() => settle(null), PART_LIMIT_MS);
    source.load().then(settle, () => settle(null));
    return () => {
      waiting = false;
      clearTimeout(limit);
    };
  }, [part, source]);
  return state;
}

/** Açık sayılan tanıtım arkadaki ekranı kilitler. İnmediyse kapanır ama görülmüş sayılmaz. */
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
  return failed ? <OnboardingUnavailable /> : null;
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
  return failed ? <PaywallUnavailable /> : null;
}

export function PaywallPart() {
  const { paywallVisible } = useSubscription();
  return paywallVisible ? <PaywallWhenLoaded /> : null;
}
