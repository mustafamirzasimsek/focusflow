import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Titreşimin ağırlığı. Ses ve hareketle aynı anda gelir, onların ağırlığını taşır. */
export type Touch = 'select' | 'tick' | 'detent' | 'light' | 'soft' | 'medium' | 'firm' | 'stop' | 'success' | 'glass';

const { ImpactFeedbackStyle: Impact, NotificationFeedbackType: Notice } = Haptics;

/** iPhone: Taptic Engine'in kendi sözleri. */
const IOS: Record<Exclude<Touch, 'glass'>, () => Promise<void>> = {
  select: () => Haptics.selectionAsync(),
  tick: () => Haptics.selectionAsync(),
  detent: () => Haptics.impactAsync(Impact.Rigid),
  light: () => Haptics.impactAsync(Impact.Light),
  soft: () => Haptics.impactAsync(Impact.Soft),
  medium: () => Haptics.impactAsync(Impact.Medium),
  firm: () => Haptics.impactAsync(Impact.Heavy),
  stop: () => Haptics.impactAsync(Impact.Rigid),
  success: () => Haptics.notificationAsync(Notice.Success),
};

/**
 * Tarayıcı titreşimi yalnız süre alır (Android Chrome); iPhone tarayıcısında yoktur. Kısa tutulur ki
 * motor vızıldamasın.
 */
const WEB: Record<Touch, number | number[]> = {
  select: 7, tick: 5, detent: 10, light: 9, soft: 8, medium: 14, firm: 18, stop: 16, success: [10, 70, 16], glass: [8, 77, 10],
};

export async function triggerTouch(touch: Touch, enabled: boolean): Promise<void> {
  if (!enabled) return;
  try {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && navigator.userActivation?.hasBeenActive) {
        navigator.vibrate(WEB[touch]);
      }
      return;
    }
    if (touch === 'glass') {
      // Yumuşak bir dokunuş, hemen ardından ince bir tık. Cam bardağa değmek gibi.
      await Haptics.impactAsync(Impact.Soft);
      await new Promise((resolve) => setTimeout(resolve, 85));
      await Haptics.impactAsync(Impact.Rigid);
      return;
    }
    await IOS[touch]();
  } catch {
    // Haptik desteklemeyen cihazlarda sessizce devam et
  }
}

export const triggerSelectHaptic = (enabled: boolean) => triggerTouch('select', enabled);
export const triggerSuccessHaptic = (enabled: boolean) => triggerTouch('success', enabled);
export const triggerImpactHaptic = (enabled: boolean) => triggerTouch('light', enabled);
