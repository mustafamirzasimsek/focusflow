import React, { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';

/** Çift dokunuşun ikincisi bu süre içinde gelir. */
const DOUBLE_TAP_MS = 330;
let raised = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const raise = (next: boolean) => {
  if (raised === next) return;
  raised = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** Bir pencere kapanmaya başlarken çağrılır: aynı düğmeye ikinci dokunuş, açılan ekrana düşmez. */
export function shieldTaps() {
  clearTimeout(timer);
  raise(true);
  timer = setTimeout(() => raise(false), DOUBLE_TAP_MS);
}

/** Sekmelerin üstünde durur, yalnız pencere kapanırken dokunuşu tutar. */
export function TapShield() {
  const up = useSyncExternalStore(subscribe, () => raised, () => false);
  return up ? (
    <View style={[StyleSheet.absoluteFill, styles.shield]} onStartShouldSetResponder={() => true}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
  ) : null;
}

const styles = StyleSheet.create({ shield: { zIndex: 200 } });
