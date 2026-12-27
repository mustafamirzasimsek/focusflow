/**
 * At narrow widths actionable notices sit above the add button, not beside it.
 * `deck`: height of pinned controls at the bottom of the screen; a notice never covers Start.
 */
export function getToastLayout(width: number, fontScale: number, hasFab: boolean, hasButton: boolean, deck = 0) {
  const aboveFab = hasFab && hasButton && (width < 416 || fontScale >= 1.25);
  const right = hasFab && !aboveFab ? 88 : 16;
  const available = width - 16 - right;
  const stacked = hasButton && available / Math.max(1, fontScale) < 260;
  return { right, bottom: (aboveFab ? 82 : 16) + deck, stacked };
}

/** Basılacak düğmesi olan bildirim, okuyup karar verecek kadar kalır. */
export function toastMs(hasButton: boolean): number {
  return hasButton ? 8000 : 3200;
}

/** Bildirimde adı geçen görev uzunsa sonu üç noktayla kısalır. */
export function shortTitle(title: string, max = 32): string {
  const letters = [...title.trim()];
  return letters.length <= max ? letters.join('') : `${letters.slice(0, max - 1).join('').trimEnd()}…`;
}
