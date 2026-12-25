import { useEffect, useSyncExternalStore } from 'react';
import { canHoldScreen, holdScreen } from './screenHold';

export function useKeepScreenOn(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    return holdScreen(navigator, document);
  }, [active]);
}

const neverChanges = () => () => undefined;
const supported = () => canHoldScreen(typeof navigator === 'undefined' ? undefined : navigator);
const onServer = () => false;

/** Desteklemeyen tarayıcıda ayar söz vermez. */
export function useCanKeepScreenOn(): boolean {
  return useSyncExternalStore(neverChanges, supported, onServer);
}
