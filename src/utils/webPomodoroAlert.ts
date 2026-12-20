import Constants from 'expo-constants';

type WebNotificationStatus = NotificationPermission | 'unsupported';
let workerPromise: Promise<ServiceWorkerRegistration> | undefined;

export function getWebPomodoroNotifications(): WebNotificationStatus {
  if (typeof window === 'undefined' || !window.isSecureContext ||
    !('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported';
  return Notification.permission;
}

function prepareWorker() {
  const basePath = Constants.expoConfig?.experiments?.baseUrl ?? '';
  workerPromise ??= navigator.serviceWorker.register(`${basePath}/notifications/pomodoro.js`)
    .catch((error: unknown) => { workerPromise = undefined; throw error; });
  return workerPromise;
}

export function primeWebPomodoroNotification(): void {
  if (getWebPomodoroNotifications() === 'granted') void prepareWorker().catch(() => {});
}

export async function requestWebPomodoroNotifications(): Promise<WebNotificationStatus> {
  const current = getWebPomodoroNotifications();
  try {
    const permission = current === 'default' ? await Notification.requestPermission() : current;
    if (permission === 'granted') primeWebPomodoroNotification();
    return permission;
  } catch {
    return getWebPomodoroNotifications();
  }
}

export async function showWebPomodoroNotification(body: string, soundEnabled: boolean): Promise<boolean> {
  if (getWebPomodoroNotifications() !== 'granted') return false;
  try {
    const registration = await prepareWorker();
    if (!registration.active || !document.hidden || Notification.permission !== 'granted') return false;
    await registration.showNotification('Butino', {
      body,
      tag: 'butino-pomodoro',
      // Let the OS choose its notification sound, while honoring Butino mute.
      silent: !soundEnabled,
    });
    return true;
  } catch {
    return false;
  }
}
