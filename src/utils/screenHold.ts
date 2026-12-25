type WakeNavigator = { wakeLock?: Pick<WakeLock, 'request'> };
type WakePage = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;

export function canHoldScreen(nav: WakeNavigator | undefined): boolean {
  return Boolean(nav?.wakeLock);
}

const letGo = (lock: WakeLockSentinel) => void lock.release().catch(() => undefined);

/**
 * Dönen işlev çağrılana kadar tarayıcının ekranını açık tutar. Her çağrının kendi kilidi vardır; biri
 * bırakılınca öbürü durur. Sekme gizlenince tarayıcı kilidi kendisi bırakır, sekme dönünce yeniden istenir.
 */
export function holdScreen(nav: WakeNavigator, page: WakePage): () => void {
  const { wakeLock } = nav;
  if (!wakeLock) return () => undefined;
  let wanted = true;
  let held: WakeLockSentinel | null = null;

  const ask = () => {
    page.removeEventListener('click', ask, true);
    if (page.visibilityState !== 'visible' || (held && !held.released)) return;
    wakeLock.request('screen').then((lock) => {
      // Cevap geç gelebilir: o arada sayaç durmuş ya da başka bir istek kilidi almış olabilir.
      if (wanted && (!held || held.released)) held = lock;
      else letGo(lock);
    }, () => {
      // Pil azken reddedilir. Safari ilk isteği yalnız bir dokunuşta kabul eder; sayaç işlerken
      // yenilenen sayfa bu yüzden sıradaki dokunuşta bir kez daha ister.
      if (wanted) page.addEventListener('click', ask, true);
    });
  };

  page.addEventListener('visibilitychange', ask);
  ask();
  return () => {
    wanted = false;
    page.removeEventListener('visibilitychange', ask);
    page.removeEventListener('click', ask, true);
    if (held) letGo(held);
  };
}
