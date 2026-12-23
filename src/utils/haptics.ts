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
 * Android: eski çağrılar motoru 40-60 ms çalıştırır, kadranı çevirirken vızıldar. Sistemin kendi dokunuşları
 * kısa ve nettir; telefonun dokunma titreşimi ayarına da uyar. Eski sürümde bulunmayan için `IOS` yolu kalır.
 */
const { AndroidHaptics: System } = Haptics;
const ANDROID: Record<Exclude<Touch, 'glass'>, Haptics.AndroidHaptics> = {
  select: System.Clock_Tick,
  tick: System.Clock_Tick,
  detent: System.Context_Click,
  light: System.Keyboard_Tap,
  soft: System.Clock_Tick,
  medium: System.Context_Click,
  firm: System.Confirm,
  stop: System.Long_Press,
  success: System.Confirm,
};

async function touchNative(touch: Exclude<Touch, 'glass'>): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      await Haptics.performAndroidHapticsAsync(ANDROID[touch]);
      return;
    } catch {
      // Bu dokunuş telefonun Android sürümünde yok.
    }
  }
  await IOS[touch]();
}

/**
 * Tarayıcı titreşimi yalnız süre alır (Android Chrome); iPhone tarayıcısında yoktur. Kısa tutulur ki
 * motor vızıldamasın.
 */
const WEB: Record<Touch, number | number[]> = {
  select: 7, tick: 5, detent: 10, light: 9, soft: 8, medium: 14, firm: 18, stop: 16, success: [10, 70, 16], glass: [8, 77, 10],
};

/** Kol hızlı çevrilince dişler birbirine karışıp vızıldamasın diye iki tık arasında kalan süre. */
const TICK_GAP_MS = 28;
let tickedAt = 0;

export async function triggerTouch(touch: Touch, enabled: boolean): Promise<void> {
  if (!enabled) return;
  if (touch === 'tick') {
    const now = Date.now();
    if (now - tickedAt < TICK_GAP_MS && now >= tickedAt) return;
    tickedAt = now;
  }
  try {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && navigator.userActivation?.hasBeenActive) {
        navigator.vibrate(WEB[touch]);
      }
      return;
    }
    if (touch === 'success' && Platform.OS === 'android') {
      // Android'de tek vuruş görev damgasıyla aynı hissedilir; bitiş iki vuruştur.
      await touchNative('medium');
      await new Promise((resolve) => setTimeout(resolve, 90));
      await touchNative('success');
      return;
    }
    if (touch === 'glass') {
      // Yumuşak bir dokunuş, hemen ardından ince bir tık. Cam bardağa değmek gibi.
      await touchNative('soft');
      await new Promise((resolve) => setTimeout(resolve, 85));
      await touchNative('detent');
      return;
    }
    await touchNative(touch);
  } catch {
    // Haptik desteklemeyen cihazlarda sessizce devam et
  }
}

export const triggerSelectHaptic = (enabled: boolean) => triggerTouch('select', enabled);
export const triggerSuccessHaptic = (enabled: boolean) => triggerTouch('success', enabled);
export const triggerImpactHaptic = (enabled: boolean) => triggerTouch('light', enabled);
