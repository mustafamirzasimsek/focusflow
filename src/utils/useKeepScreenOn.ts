import { useEffect, useId } from 'react';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

/** `active` iken telefonun ekranı kararmaz. Her kullanan kendi etiketini taşır, biri öbürünün kilidini açmaz. */
export function useKeepScreenOn(active: boolean): void {
  const tag = `butino-${useId()}`;
  useEffect(() => {
    if (!active) return;
    void activateKeepAwakeAsync(tag).catch(() => undefined);
    return () => { void deactivateKeepAwake(tag).catch(() => undefined); };
  }, [active, tag]);
}

/** Telefonda hep vardır; tarayıcıdaki karşılığı `useKeepScreenOn.web.ts`. */
export function useCanKeepScreenOn(): boolean {
  return true;
}
