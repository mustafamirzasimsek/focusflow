/** Telefonda her parça uygulamanın içindedir. Web'de ayrı iner: `LaterParts.web.tsx`. */
export { OnboardingStoryModal as OnboardingPart } from '@/components/onboarding/OnboardingStoryModal';
export { PaywallModal as PaywallPart } from '@/components/pro/PaywallModal';
export function preloadOnboarding() {}
export const useOnboardingReady = () => true;
