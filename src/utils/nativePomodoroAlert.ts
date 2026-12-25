import type { NativePomodoroAlertState, NativePomodoroPlan } from './nativePomodoroAlertTypes';

// The web has its own alert (webPomodoroAlert.ts). Nothing native may be imported here: it would join the web download.
export async function getNativePomodoroAlertState(): Promise<NativePomodoroAlertState> { return 'unsupported'; }
export const enableNativePomodoroAlerts = getNativePomodoroAlertState;
export const enableNativePreciseAlarm = getNativePomodoroAlertState;
export function subscribeNativePomodoroAlerts(_listener: () => void): () => void { return () => {}; }
export function syncNativePomodoroAlert(_plan: NativePomodoroPlan | null, _returned?: boolean): void {}
export function settleNativePomodoroFinish(_deadline: number, _ring: () => void): void {}
export async function offerNativePomodoroAlerts(_show: (accept: () => void) => void): Promise<void> {}
