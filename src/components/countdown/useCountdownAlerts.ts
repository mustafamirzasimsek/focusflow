import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { triggerSuccessHaptic } from '@/utils/haptics';
import { playSoundEffect } from '@/utils/soundEffects';
import { createCountdownAlerts } from '@/utils/countdownAlerts';
import type { CountdownEvent } from '@/utils/countdown';

export function useCountdownAlerts(
  events: readonly CountdownEvent[],
  ready: boolean,
  soundEnabled: boolean,
  hapticsEnabled: boolean,
  announce: (titles: readonly string[]) => void
) {
  const tracker = useRef(createCountdownAlerts());
  const preferences = useRef({ soundEnabled, hapticsEnabled, announce });
  useEffect(() => {
    preferences.current = { soundEnabled, hapticsEnabled, announce };
  }, [soundEnabled, hapticsEnabled, announce]);

  useEffect(() => {
    if (!ready) return;
    const web = Platform.OS === 'web' && typeof document !== 'undefined';
    let foreground = web ? !document.hidden : AppState.currentState == null || AppState.currentState === 'active';
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cancel = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };
    const poll = () => {
      cancel();
      if (!foreground || (web && document.hidden)) return;
      const now = Date.now();
      const { due, nextTarget } = tracker.current.tick(now);
      if (due.length) {
        const current = preferences.current;
        void triggerSuccessHaptic(current.hapticsEnabled);
        void playSoundEffect('countdownDone', current.soundEnabled);
        current.announce(due.map(({ title }) => title));
      }
      if (Number.isFinite(nextTarget)) timer = setTimeout(poll, Math.min(15_000, Math.max(0, nextTarget - now)));
    };
    const setForeground = (value: boolean) => {
      if (value === foreground) return;
      foreground = value;
      // This is in-app feedback only; don’t surprise users with stale alerts on return.
      tracker.current.sync(events, Date.now(), true);
      poll();
    };
    tracker.current.sync(events, Date.now(), !foreground);
    poll();
    const visibility = () => setForeground(!document.hidden);
    if (web) document.addEventListener('visibilitychange', visibility);
    const lifecycle = web ? undefined : AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => {
      cancel();
      if (web) document.removeEventListener('visibilitychange', visibility);
      lifecycle?.remove();
    };
  }, [events, ready]);
}
