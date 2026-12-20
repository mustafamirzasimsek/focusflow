import type { NativePomodoroAlertState, NativePomodoroPlan } from './nativePomodoroAlertTypes';

export async function getNativePomodoroAlertState(): Promise<NativePomodoroAlertState> { return 'unsupported'; }
export const enableNativePomodoroAlerts = getNativePomodoroAlertState;
export const enableNativePreciseAlarm = getNativePomodoroAlertState;
export function subscribeNativePomodoroAlerts(_listener: () => void): () => void { return () => {}; }
export function syncNativePomodoroAlert(_plan: NativePomodoroPlan | null): void {}
export async function wasNativePomodoroAlertPresented(_deadline: number): Promise<boolean> { return false; }
