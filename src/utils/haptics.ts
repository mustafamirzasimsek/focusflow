import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Web ortamında sessizce atlanan, mobilde DualShock tarzı hafif titreşim veren yardımcı.
 */
export async function triggerSelectHaptic(enabled: boolean): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.selectionAsync();
  } catch {
    // Haptik desteklemeyen cihazlarda sessizce devam et
  }
}

export async function triggerSuccessHaptic(enabled: boolean): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Haptik desteklemeyen cihazlarda sessizce devam et
  }
}

export async function triggerImpactHaptic(enabled: boolean): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Haptik desteklemeyen cihazlarda sessizce devam et
  }
}

/** Ultra'nın kendi başlangıcı: yumuşak bir dokunuş, hemen ardından ince bir tık. Cam bardağa değmek gibi. */
export async function triggerGlassHaptic(enabled: boolean): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    await new Promise((resolve) => setTimeout(resolve, 85));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
  } catch {
    // Haptik desteklemeyen cihazlarda sessizce devam et
  }
}
