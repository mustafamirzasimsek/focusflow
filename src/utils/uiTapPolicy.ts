/** Kendi sesi olan denetim (Başlat, onay kutusu, anahtar): genel tuş sesi onun üstüne binmez. */
export const OWN_SOUND = { dataSet: { ownSound: '' } } as object;

/** Tarayıcıda basma, kaydırma olabilir diye 50 ms bekletilir; düğmeler beklemeden batar. Yerelde karşılığı yoktur. */
export const PRESS_AT_ONCE = { delayPressIn: 0 } as object;

/** İşaretler aynı `dataSet` içinde durur; ayrı yayılırsa sonuncusu öncekini siler ve iki ses birden çıkar. */
export function withOwnSound(own: boolean | undefined, props: { dataSet?: object }): object {
  return own ? { ...props, dataSet: { ...props.dataSet, ownSound: '' } } : props;
}

type ElementTarget = Pick<Element, 'closest'>;
const controls = 'button,[role="button"],[role="tab"],[role="switch"],[role="checkbox"],[role="radio"],[role="menuitem"]';

export function isAudibleUiControl(event: Pick<MouseEvent, 'isTrusted' | 'button' | 'target'>) {
  if (!event.isTrusted || event.button !== 0) return false;
  const target = event.target as ElementTarget | null;
  const control = target?.closest?.(controls);
  return Boolean(control && !control.closest('[disabled],[aria-disabled="true"],[aria-hidden="true"],[inert],[data-own-sound]'));
}

export function soundPriority(isAlert: boolean, isTap: boolean, preview: boolean) {
  return preview ? 0 : isAlert ? 1 : isTap ? -1 : 0;
}
