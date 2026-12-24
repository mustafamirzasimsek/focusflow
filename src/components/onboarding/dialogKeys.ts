/** Tam ekran bir sayfada Tab tuşu sayfanın içinde döner; arkadaki ekrana geçmez. */
export function keepTabInside(root: HTMLElement | null, event: KeyboardEvent): void {
  if (!root) return;
  const controls = Array.from(root.querySelectorAll<HTMLElement>('button, a[href], input, [tabindex="0"]'))
    .filter((control) => control.tabIndex >= 0 && control.getClientRects().length > 0
      && !control.hasAttribute('disabled') && control.getAttribute('aria-disabled') !== 'true');
  const active = document.activeElement;
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (!first || !last || !root.contains(active) || (event.shiftKey ? active === first || active === root : active === last)) {
    event.preventDefault();
    (event.shiftKey ? last ?? root : first ?? root).focus({ preventScroll: true });
  }
}
