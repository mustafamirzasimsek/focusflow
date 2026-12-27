import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/**
 * Ekran çizilmezken uçuş ilerlemez. "Molayı başlat"a basıp telefonu hemen kilitleyen kişinin molası, kadran
 * yerine dönene kadar değil, o anda başlar. `leaving` hangi kapanışın yolda olduğunu söyler; yoksa `null`.
 */
export function useExitWhenHidden(leaving: () => boolean | null, exit: (starting: boolean) => void): void {
  const latest = useRef({ leaving, exit });
  useEffect(() => { latest.current = { leaving, exit }; }, [exit, leaving]);
  useEffect(() => {
    const phone = AppState.addEventListener('change', (state) => {
      if (state === 'active') return;
      const starting = latest.current.leaving();
      if (starting !== null) latest.current.exit(starting);
    });
    return () => phone.remove();
  }, []);
}
