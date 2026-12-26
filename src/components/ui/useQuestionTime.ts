import { useCallback, useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

const TO_READ_MS = 5000;
/** Ekran okuyucu soruyu sonuna kadar söyler, kişi sonra tuşu yeniden bulup iki kez dokunur. */
const TO_LISTEN_MS = 15000;

/** "Tekrar dokun" sorusunun ne kadar bekleyeceği. Tarayıcı ekran okuyucuyu söylemez; orada okuma süresi geçerlidir. */
export function useQuestionTime(): () => number {
  const listening = useRef(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => { if (active) listening.current = on; }, () => undefined);
    const listener = AccessibilityInfo.addEventListener('screenReaderChanged', (on) => { listening.current = on; });
    return () => { active = false; listener.remove(); };
  }, []);
  return useCallback(() => listening.current ? TO_LISTEN_MS : TO_READ_MS, []);
}
