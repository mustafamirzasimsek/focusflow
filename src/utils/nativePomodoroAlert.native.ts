import { requireOptionalNativeModule } from 'expo';
import { AppState, Platform } from 'react-native';
import type { NativePomodoroAlertState, NativePomodoroPlan } from './nativePomodoroAlertTypes';

const ALERT_ID = 'butino-pomodoro-finish';
const FOCUS_SOUND = 'pomodoro_done.wav';
const BREAK_SOUND = 'break_done.wav';
const moduleAvailable = !!requireOptionalNativeModule('ExpoNotificationScheduler');
const indicator = Platform.OS === 'android'
  ? requireOptionalNativeModule<{ sync: (deadline: number | null, label: string) => Promise<void> }>('ButinoTimerIndicator')
  : null;
const observers = new Set<() => void>();
let pending: Promise<unknown> = Promise.resolve();
let revision = 0;
let lastScheduled = '';
let desired: NativePomodoroPlan | null = null;
let foregroundHandlerReady = false;
const liveWidgetAvailable = Platform.OS === 'ios' && !!requireOptionalNativeModule('ExpoWidgets');

async function syncRunningIndicator(plan: NativePomodoroPlan | null) {
  if (liveWidgetAvailable) {
    try {
      await (await import('./pomodoroLiveActivity')).syncPomodoroLiveActivity(plan
        ? { deadline: plan.deadline, label: plan.label } : null);
    } catch { /* Live Activities can be disabled independently in iOS. */ }
  } else {
    await indicator?.sync(plan?.deadline ?? null, plan?.label ?? '');
  }
}

async function notifications() {
  return moduleAvailable ? import('expo-notifications') : null;
}

export async function getNativePomodoroAlertState(): Promise<NativePomodoroAlertState> {
  try {
    const api = await notifications();
    if (!api) return 'unsupported';
    const status = await api.getPermissionsAsync();
    if (!status.granted) return status.canAskAgain ? 'ask' : 'blocked';
    if (Platform.OS === 'android' && !(await api.getExactAlarmPermissionsAsync()).granted) return 'approximate';
    return 'allowed';
  } catch { return 'unsupported'; }
}

function refresh() {
  lastScheduled = '';
  syncNativePomodoroAlert(desired);
  for (const listener of observers) listener();
}

export function subscribeNativePomodoroAlerts(listener: () => void) {
  observers.add(listener);
  return () => { observers.delete(listener); };
}

export async function enableNativePomodoroAlerts() {
  try {
    const api = await notifications();
    if (api) {
      if (Platform.OS === 'android') {
        await api.setNotificationChannelAsync('butino-pomodoro-alarms-v1', {
          name: 'Butino · Pomodoro', importance: api.AndroidImportance.HIGH,
        });
      }
      await api.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } });
      refresh();
    }
  } catch { /* The in-app timer is independent of notification permission. */ }
  return getNativePomodoroAlertState();
}

export async function enableNativePreciseAlarm() {
  try { await (await notifications())?.requestExactAlarmPermissionsAsync(); refresh(); }
  catch { /* Approximate alarms remain available. */ }
  return getNativePomodoroAlertState();
}

export function syncNativePomodoroAlert(plan: NativePomodoroPlan | null): void {
  desired = plan;
  if (!moduleAvailable) return;
  const job = ++revision;
  pending = pending.then(async () => {
    if (job !== revision) return;
    const api = await notifications();
    if (!api || job !== revision) return;
    const permission = await api.getPermissionsAsync();
    if (job !== revision) return;
    if (!plan || !permission.granted || plan.deadline <= Date.now()) {
      await Promise.allSettled([
        api.cancelScheduledNotificationAsync(ALERT_ID),
        syncRunningIndicator(null),
      ]);
      lastScheduled = '';
      return;
    }
    if (!foregroundHandlerReady) {
      api.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false,
        }),
      });
      foregroundHandlerReady = true;
    }
    const key = JSON.stringify(plan);
    if (key === lastScheduled) {
      if (liveWidgetAvailable) await syncRunningIndicator(plan);
      return;
    }
    const sound = !plan.sound ? undefined : plan.focus ? FOCUS_SOUND : BREAK_SOUND;
    let channelId: string | undefined;
    if (Platform.OS === 'android') {
      channelId = `butino-${!plan.sound ? 'silent' : plan.focus ? 'focus' : 'break'}-${plan.vibration ? 'vibrate' : 'steady'}-v1`;
      await api.setNotificationChannelAsync(channelId, {
        name: 'Butino · Pomodoro', importance: api.AndroidImportance.HIGH,
        sound: sound ?? null, enableVibrate: plan.vibration,
        vibrationPattern: plan.vibration ? [0, 220, 115, 180] : null,
      });
    }
    if (job !== revision || plan.deadline <= Date.now()) return;
    await Promise.all([
      api.scheduleNotificationAsync({
        identifier: ALERT_ID,
        content: { title: 'Butino', body: plan.message, sound: sound ?? false, data: { deadline: plan.deadline } },
        trigger: { type: api.SchedulableTriggerInputTypes.DATE, date: plan.deadline, channelId },
      }),
      syncRunningIndicator(plan),
    ]);
    lastScheduled = key;
  }).catch(() => { lastScheduled = ''; });
}

export async function wasNativePomodoroAlertPresented(deadline: number): Promise<boolean> {
  if (!moduleAvailable) return false;
  // If the app is still in the background, let the OS notification alert.
  if (AppState.currentState && AppState.currentState !== 'active') return true;
  try {
    const api = await notifications();
    const shown = await api?.getPresentedNotificationsAsync();
    return !!shown?.some(({ request }) => request.identifier === ALERT_ID && request.content.data?.deadline === deadline);
  } catch { return false; }
}
