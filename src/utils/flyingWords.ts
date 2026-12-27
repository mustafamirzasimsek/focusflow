import { MOTION_CURVES_CSS } from '@/theme/motion';

/*
 * Bir yazının iki yer arasında taşınması (yalnız web). Yazı yolda küçük bir etiket gibi durur: arkası doludur,
 * üstünden geçtiği yazıyla karışmaz. Hareketi tarayıcı çizer; ekran o sırada kurulsa da takılmaz.
 */

export interface WordsPlace { x: number; middle: number; size: number }

/** Etiketin yazının dışına taşan payı. */
const PAD_X = 9;
const PAD_Y = 5;

/** Yazının altındaki ilk dolu yüzey. Cam yarı saydamdır; etiket onun rengini dolu taşır. */
export function plateUnder(node: HTMLElement): string {
  for (let box: HTMLElement | null = node; box; box = box.parentElement) {
    const parts = getComputedStyle(box).backgroundColor.match(/[\d.]+/g);
    if (parts && Number(parts[3] ?? 1) > 0.5) return `rgb(${parts.slice(0, 3).join(', ')})`;
  }
  return getComputedStyle(document.body).backgroundColor;
}

export function flyWords({ words, look, height, size, from, to, plates: colors, duration, host }: {
  words: string;
  look: Partial<CSSStyleDeclaration>;
  /** Etiketin çizildiği satır yüksekliği ve yazı boyu; yolda yalnız ölçeği değişir. */
  height: number;
  size: number;
  from: WordsPlace;
  to: WordsPlace;
  /** Kalktığı ve oturduğu yüzeyin rengi. */
  plates: readonly [string, string];
  duration: number;
  /** Verilirse etiket onunla birlikte kayar; yoksa ekrana sabittir. */
  host?: HTMLElement;
}): { ghost: HTMLElement; flight: Animation } {
  const ghost = document.createElement('span');
  ghost.textContent = words;
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, look, {
    position: host ? 'absolute' : 'fixed', left: '0', top: '0', zIndex: '10001', whiteSpace: 'pre', pointerEvents: 'none',
    fontSize: `${size}px`, lineHeight: `${height}px`, transformOrigin: '0 50%', willChange: 'transform',
  });
  // İki plaka: kalktığı kartın rengi, yolun sonunda oturduğu yüzeyin rengine döner.
  const plates = colors.map((color) => {
    const plate = document.createElement('span');
    Object.assign(plate.style, {
      position: 'absolute', zIndex: '-1', left: `-${PAD_X}px`, right: `-${PAD_X}px`, top: `-${PAD_Y}px`, bottom: `-${PAD_Y}px`,
      borderRadius: '8px', background: color,
    });
    ghost.appendChild(plate);
    return plate;
  });
  const at = (place: WordsPlace) => `translate(${place.x}px, ${place.middle - height / 2}px) scale(${place.size / size})`;
  (host ?? document.body).appendChild(ghost);
  const timing = { duration, fill: 'both' as const };
  const [down, up] = ['0 0 0 rgba(12, 16, 24, 0)', '0 8px 18px rgba(12, 16, 24, 0.22)'];
  plates[0].animate([{ boxShadow: down }, { boxShadow: up, offset: 0.25 }, { boxShadow: up, offset: 0.55 }, { boxShadow: down }], timing);
  plates[1].animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1, offset: 0.75 }, { opacity: 1 }], timing);
  const flight = ghost.animate([{ transform: at(from) }, { transform: at(to) }], { ...timing, easing: MOTION_CURVES_CSS.glide });
  return { ghost, flight };
}
