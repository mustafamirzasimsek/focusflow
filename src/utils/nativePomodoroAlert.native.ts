import { requireOptionalNativeModule } from 'expo';
import { AppState, Platform } from 'react-native';
import { localJson } from '@/storage/localJson';
import type { NativePomodoroAlertState, NativePomodoroPlan } from './nativePomodoroAlertTypes';
import { alertStep, ANSWERED, countFocusStart, finishBell, phoneRang } from './nativePomodoroPolicy';

const ALERT_ID = 'butino-pomodoro-finish';
const FOCUS_SOUND = 'pomodoro_done.wav';
const BREAK_SOUND = 'break_done.wav';
const ASK_KEY = '@butino/pomodoro_alert_ask_v1';
const moduleAvailable = !!requireOptionalNativeModule('ExpoNotificationScheduler');
const indicator = Platform.OS === 'android'
  ? requireOptionalNativeModule<{ sync: (deadline: number | null, label: string) => Promise<void> }>('ButinoTimerIndicator')
  : null;
const observers = new Set<() => void>();
let pending: Promise<unknown> = Promise.resolve();
let revision = 0;
let lastScheduled = '';
let desired: NativePomodoroPlan | null = null;
/** The app came back: a clock or exact-alarm change may have moved the alert, so it is set again. */
let recheck = false;
/** The deadline the phone holds an alert for. `undefined`: this launch has not set one, an earlier one may have. */
let scheduledFor: number | null | undefined;
let hushedFor: unknown = null;
/** A phase that ran out and that nobody has announced yet, with the app's own chime for it. */
let finish: { deadline: number; ring: () => void } | null = null;
const onScreen = () => AppState.currentState === 'active';
let activeSince = onScreen() ? Date.now() : Infinity;
const liveWidgetAvailable = Platform.OS === 'ios' && !!requireOptionalNativeModule('ExpoWidgets');

async function syncRunningIndicator(plan: NativePomodoroPlan | null) {
  if (liveWidgetAvailable) {
    try {
      await (await import('./pomodoroLiveActivity')).syncPomodoroLiveActivity(plan
        ? { deadline: plan.deadline, label: plan.label } : null);
    } catch { /* Live Activities can be disabled independently in iOS. */ }
  } else {
    try { await indicator?.sync(plan?.deadline ?? null, plan?.label ?? ''); }
    catch { /* The countdown is a view of the alert, never a reason to lose it. */ }
  }
}

let loaded: Promise<typeof import('expo-notifications')> | undefined;
/** Loaded on first use, and never without the rule for an alert that arrives while the app is open. */
async function notifications() {
  if (!moduleAvailable) return null;
  loaded ??= import('expo-notifications').then((api) => {
    api.setNotificationHandler({
      handleNotification: async ({ request }) => {
        // On screen the app rings by itself. In any other state, also behind Control Center, the phone does.
        const show = !onScreen();
        if (!show) hushedFor = request.content.data?.deadline;
        return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
      },
    });
    return api;
  });
  return loaded;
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

/** Follows the timer. `null`: it is not running. `returned`: the app has just come back to the screen. */
export function syncNativePomodoroAlert(plan: NativePomodoroPlan | null, returned = false): void {
  desired = plan;
  if (!moduleAvailable) return;
  if (returned) recheck = true;
  const step = alertStep({ deadline: plan?.deadline ?? null, now: Date.now(), finishing: finish !== null });
  if (step === 'keep') return;
  finish = null;
  setAlert(plan);
}

function setAlert(plan: NativePomodoroPlan | null): void {
  const job = ++revision;
  pending = pending.then(async () => {
    if (job !== revision) return;
    const api = await notifications();
    if (!api || job !== revision) return;
    if (!plan || !(await api.getPermissionsAsync()).granted) {
      if (job !== revision) return;
      lastScheduled = '';
      scheduledFor = null;
      await Promise.allSettled([
        api.cancelScheduledNotificationAsync(ALERT_ID),
        api.dismissNotificationAsync(ALERT_ID),
        syncRunningIndicator(null),
      ]);
      return;
    }
    if (job !== revision) return;
    const key = JSON.stringify(plan);
    const shown = key === lastScheduled;
    if (shown && !recheck) {
      if (liveWidgetAvailable) await syncRunningIndicator(plan);
      return;
    }
    const sound = !plan.sound ? undefined : plan.focus ? FOCUS_SOUND : BREAK_SOUND;
    let channelId: string | undefined;
    let audible = true;
    if (Platform.OS === 'android') {
      channelId = `butino-${!plan.sound ? 'silent' : plan.focus ? 'focus' : 'break'}-${plan.vibration ? 'vibrate' : 'steady'}-v1`;
      const channel = await api.setNotificationChannelAsync(channelId, {
        name: 'Butino · Pomodoro', importance: api.AndroidImportance.HIGH,
        sound: sound ?? null, enableVibrate: plan.vibration,
        vibrationPattern: plan.vibration ? [0, 220, 115, 180] : null,
      });
      audible = channel?.importance !== api.AndroidImportance.NONE;
    }
    if (job !== revision || alertStep({ deadline: plan.deadline, now: Date.now(), finishing: false }) !== 'schedule') return;
    // The same identifier replaces the alert that was set before, so there is never a second one.
    await api.scheduleNotificationAsync({
      identifier: ALERT_ID,
      content: { title: 'Butino', body: plan.message, sound: sound ?? false, data: { deadline: plan.deadline } },
      trigger: { type: api.SchedulableTriggerInputTypes.DATE, date: plan.deadline, channelId },
    });
    // A category the user switched off in the phone's settings stays silent, so the app must not count on it.
    scheduledFor = audible ? plan.deadline : null;
    lastScheduled = key;
    recheck = false;
    // Android leaves a countdown the user swiped away alone.
    if (!shown || liveWidgetAvailable) await syncRunningIndicator(plan);
  }).catch(() => { lastScheduled = ''; scheduledFor = null; });
}

/** Whether the phone itself has announced this finish. Anything unknown counts as no: the app then rings. */
export async function wasNativePomodoroAlertPresented(deadline: number): Promise<boolean> {
  try {
    const api = await notifications();
    if (!api) return false;
    const [permission, shown, waiting] = await Promise.all([
      api.getPermissionsAsync(), api.getPresentedNotificationsAsync(), api.getAllScheduledNotificationsAsync(),
    ]);
    const isThis = ({ identifier, content }: (typeof waiting)[number]) =>
      identifier === ALERT_ID && content.data?.deadline === deadline;
    return phoneRang({
      allowed: permission.granted,
      shown: shown.some(({ request }) => isThis(request)),
      waiting: waiting.some(isThis),
      hushed: hushedFor === deadline,
      missed: scheduledFor !== undefined && scheduledFor !== deadline,
    });
  } catch { return false; }
}

/** On screen: decides who rings, and only then takes the alert back. Off screen it stays, so the phone can ring. */
async function announceFinish(): Promise<void> {
  const due = finish;
  if (!due || !onScreen()) return;
  const bell = finishBell({ deadline: due.deadline, now: Date.now(), activeSince });
  if (bell === 'ring') due.ring();
  else if (bell === 'check' && !(await wasNativePomodoroAlertPresented(due.deadline))) {
    // Left again meanwhile, or a new phase has started: this finish is no longer the app's to announce here.
    if (finish !== due || !onScreen()) return;
    due.ring();
  }
  if (finish !== due) return;
  finish = null;
  if (moduleAvailable) setAlert(null);
}

/** The timer ran out by itself. Exactly one of the two rings: the app with `ring`, or the phone's own alert. */
export function settleNativePomodoroFinish(deadline: number, ring: () => void): void {
  finish = { deadline, ring };
  void announceFinish();
}

AppState.addEventListener('change', (state) => {
  if (state !== 'active') { activeSince = Infinity; return; }
  if (activeSince === Infinity) activeSince = Date.now();
  void announceFinish();
});

/**
 * A focus has just started. When it is time to ask, `show` puts the app's own question on screen;
 * the phone's permission window opens only after its `accept`.
 */
export async function offerNativePomodoroAlerts(show: (accept: () => void) => void): Promise<void> {
  if (await getNativePomodoroAlertState() !== 'ask') return;
  const saved = await localJson.read(ASK_KEY);
  if (saved.status === 'unreadable') return;
  const start = countFocusStart(saved.status === 'ok' ? saved.value : null);
  // A question that cannot be remembered would come back at every start.
  if (!start || !(await localJson.write(ASK_KEY, start.record)) || !start.ask) return;
  show(() => {
    void localJson.write(ASK_KEY, ANSWERED);
    void enableNativePomodoroAlerts();
  });
}
