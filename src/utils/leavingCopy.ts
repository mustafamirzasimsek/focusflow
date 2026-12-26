import { Platform } from 'react-native';
import { MOTION_CURVES_CSS, MOTION_DURATIONS } from '@/theme/motion';

/** Yerini bırakan içeriğin son görüntüsü (yalnız web). Tek karede kaybolmasın diye yeni içeriğin üstünde söner. */
export interface LeavingCopy { copy: HTMLElement; host: HTMLElement }

export function takeCopy(source: unknown): LeavingCopy | null {
  if (Platform.OS !== 'web' || !(source instanceof HTMLElement) || !source.animate) return null;
  const host = source.offsetParent;
  if (!(host instanceof HTMLElement)) return null;
  const copy = source.cloneNode(true) as HTMLElement;
  copy.removeAttribute('data-testid');
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  Object.assign(copy.style, {
    position: 'absolute', left: `${source.offsetLeft}px`, top: `${source.offsetTop}px`,
    width: `${source.offsetWidth}px`, height: `${source.offsetHeight}px`, margin: '0', pointerEvents: 'none', zIndex: '1',
  });
  return { copy, host };
}

/** Kopya söner. `shift` verilirse içeriğin geri kalanıyla birlikte kayar; kendi yerinin üstüne taşmaz. */
export function fadeCopy({ copy, host }: LeavingCopy, duration: number = MOTION_DURATIONS.instant, shift = 0): void {
  let leaving = copy;
  if (shift) {
    leaving = document.createElement('div');
    leaving.inert = true;
    Object.assign(leaving.style, {
      position: 'absolute', left: copy.style.left, top: copy.style.top, width: copy.style.width,
      height: `${parseFloat(copy.style.height) + Math.max(0, shift)}px`, overflow: 'hidden', pointerEvents: 'none', zIndex: '1',
    });
    Object.assign(copy.style, { left: '0', top: '0' });
    leaving.appendChild(copy);
  }
  host.appendChild(leaving);
  if (shift) {
    copy.animate([{ transform: 'none' }, { transform: `translateY(${shift}px)` }],
      { duration: MOTION_DURATIONS.reorder, easing: MOTION_CURVES_CSS.glide, fill: 'forwards' });
  }
  const fade = leaving.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: 'ease-out', fill: 'forwards' });
  fade.onfinish = fade.oncancel = () => leaving.remove();
}

/** Yeni içeriğin yazıları, eskisi söndükten sonra belirir; iki yazı üst üste okunmaz. */
export function revealWords(inside: unknown, delay: number = MOTION_DURATIONS.instant): void {
  if (!(inside instanceof HTMLElement)) return;
  for (const words of inside.querySelectorAll<HTMLElement>('[dir="auto"]')) {
    if (words.parentElement?.closest('[dir="auto"]')) continue;
    words.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOTION_DURATIONS.fast, delay, easing: 'ease-out', fill: 'backwards' });
  }
}
