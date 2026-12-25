/** Bildirimin, yanında "Geri al" varken de ekranda kaldığı süre. */
export const TOAST_MS = 3200;

/**
 * At narrow widths actionable notices sit above the add button, not beside it.
 * `deck`: height of pinned controls at the bottom of the screen; a notice never covers Start.
 */
export function getToastLayout(width: number, fontScale: number, hasFab: boolean, hasUndo: boolean, deck = 0) {
  const aboveFab = hasFab && hasUndo && (width < 416 || fontScale >= 1.25);
  const right = hasFab && !aboveFab ? 88 : 16;
  const available = width - 16 - right;
  const stacked = hasUndo && available / Math.max(1, fontScale) < 260;
  return { right, bottom: (aboveFab ? 82 : 16) + deck, stacked };
}
