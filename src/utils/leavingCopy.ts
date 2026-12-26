import { Platform } from 'react-native';
import { MOTION_CURVES_CSS, MOTION_DURATIONS } from '@/theme/motion';

/** Yerini bırakan içeriğin son görüntüsü (yalnız web). Tek karede kaybolmasın diye yeni içeriğin üstünde söner. */
export interface LeavingCopy { copy: HTMLElement; host: HTMLElement }

const FADE_MS = 150;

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

/** Kopya söner. `shift` verilirse içeriğin geri kalanıyla birlikte kayar. */
export function fadeCopy({ copy, host }: LeavingCopy, duration = FADE_MS, shift = 0): void {
  host.appendChild(copy);
  if (shift) {
    copy.animate([{ transform: 'none' }, { transform: `translateY(${shift}px)` }],
      { duration: MOTION_DURATIONS.reorder, easing: MOTION_CURVES_CSS.glide, fill: 'forwards' });
  }
  const fade = copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: 'ease-out', fill: 'forwards' });
  fade.onfinish = fade.oncancel = () => copy.remove();
}
