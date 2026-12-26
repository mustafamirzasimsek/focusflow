import { useEffect, useMemo } from 'react';
import { Platform } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { cancelAnimation, type SharedValue, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { MOTION_SPRINGS } from '@/theme/motion';
import { classifyDockMove, DOCK_DRAG_THRESHOLD, dockProgressAtX, dockSelectionAtX, isDockDropInBounds } from './dockScrubGeometry';

export function useDockScrub({
  track, width, height, tabWidth, gap, count, enabled, onCommit, onTap,
  pagerProgress, activeIndex, reducedMotion,
}: {
  track: React.RefObject<unknown>;
  width: SharedValue<number>;
  height: SharedValue<number>;
  tabWidth: SharedValue<number>;
  gap: number;
  count: number;
  enabled: boolean;
  onCommit: (target: number) => void;
  onTap: (target: number) => void;
  pagerProgress: SharedValue<number>;
  activeIndex: SharedValue<number>;
  reducedMotion: boolean;
}) {
  const previewIndex = useSharedValue(-1);
  const scrubbing = useSharedValue(false);

  const setPreview = useMemo(() => (x: number) => {
    'worklet';
    const w = tabWidth.get();
    if (w <= 0) return;

    if (!scrubbing.get()) {
      cancelAnimation(pagerProgress);
      scrubbing.set(true);
    }
    const index = dockSelectionAtX(x, w, gap, count, previewIndex.get());
    const pos = dockProgressAtX(x, w, gap, count);
    previewIndex.set(index);
    // Both the page track and the existing tile consume this same position.
    pagerProgress.set(reducedMotion ? index : pos);
  }, [count, gap, pagerProgress, previewIndex, reducedMotion, scrubbing, tabWidth]);

  const finish = useMemo(() => (candidate: number) => {
    'worklet';
    if (!scrubbing.get()) return -1;
    const previous = activeIndex.get();
    const target = candidate < 0 ? previous : candidate;
    activeIndex.set(target);
    pagerProgress.set(reducedMotion ? target : withSpring(target, {
      ...MOTION_SPRINGS.snappy,
      overshootClamping: true,
    }));
    scrubbing.set(false);
    previewIndex.set(-1);
    return target !== previous ? target : -1;
  }, [activeIndex, pagerProgress, previewIndex, reducedMotion, scrubbing]);

  const nativeGesture = useMemo(() => Gesture.Pan()
    .enabled(enabled)
    .activeOffsetX([-DOCK_DRAG_THRESHOLD, DOCK_DRAG_THRESHOLD])
    .failOffsetY([-DOCK_DRAG_THRESHOLD, DOCK_DRAG_THRESHOLD])
    .maxPointers(1)
    .shouldCancelWhenOutside(false)
    .onStart((event) => setPreview(event.x))
    .onTouchesDown((event, manager) => {
      if (event.numberOfTouches > 1) manager.fail();
    })
    .onUpdate((event) => setPreview(event.x))
    .onEnd((event, success) => {
      if (!success) return;
      const validDrop = isDockDropInBounds(event.x, event.y, width.get(), height.get());
      if (validDrop) setPreview(event.x);
      const target = finish(validDrop ? previewIndex.get() : -1);
      if (target >= 0) scheduleOnRN(onCommit, target);
    })
    .onFinalize(() => { finish(-1); }),
    [enabled, finish, height, onCommit, previewIndex, setPreview, width]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof HTMLElement === 'undefined') return;
    const element = track.current;
    if (!(element instanceof HTMLElement) || !enabled) return;

    let press: {
      id: number;
      startX: number;
      startY: number;
      left: number;
      top: number;
      startTab: Element | null;
      moved: boolean;
    } | undefined;
    // The browser may synthesize a compatibility click after touch. Keyboard
    // and assistive software generate click events with detail === 0.
    let suppressPointerClick = false;

    function reset(suppress = false) {
      finish(-1);
      if (suppress) suppressPointerClick = true;
      const id = press?.id;
      press = undefined;
      if (id !== undefined && element instanceof HTMLElement && element.hasPointerCapture(id)) {
        element.releasePointerCapture(id);
      }
    }

    function tabAt(x: number, y: number): Element | null {
      const tab = document.elementFromPoint(x, y)?.closest('[role="button"]');
      return tab && element instanceof HTMLElement && element.contains(tab) ? tab : null;
    }

    function pointerDown(event: PointerEvent) {
      if (press && event.pointerId !== press.id) {
        reset(true);
        return;
      }
      if (!event.isPrimary || !(element instanceof HTMLElement)) return;
      suppressPointerClick = false;
      if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
      const rect = element.getBoundingClientRect();

      press = {
        id: event.pointerId, startX: event.clientX, startY: event.clientY,
        left: rect.left, top: rect.top,
        startTab: tabAt(event.clientX, event.clientY), moved: false,
      };
    }

    function pointerMove(event: PointerEvent) {
      if (!press || press.id !== event.pointerId || !(element instanceof HTMLElement)) return;
      const mode = classifyDockMove(event.clientX - press.startX, event.clientY - press.startY, press.moved);
      if (mode === 'cancel') { reset(true); return; }
      if (mode !== 'drag') return;
      if (!press.moved) {
        press.moved = true;
        suppressPointerClick = true;
        // Transfer capture once horizontal movement distinguishes this from a tap.
        // Window listeners also cover browsers without pointer capture.
        try { element.setPointerCapture(press.id); } catch { /* pointer ended */ }
      }
      setPreview(event.clientX - press.left);
    }

    function pointerUp(event: PointerEvent) {
      if (!press || press.id !== event.pointerId || !(element instanceof HTMLElement)) return;
      let index = -1;
      let target = -1;
      const mode = classifyDockMove(event.clientX - press.startX, event.clientY - press.startY, press.moved);
      if (mode === 'drag') {
        const x = event.clientX - press.left;
        const y = event.clientY - press.top;
        const validDrop = isDockDropInBounds(x, y, width.get(), height.get());
        if (validDrop) setPreview(x);
        target = finish(validDrop ? previewIndex.get() : -1);
      } else if (mode === 'tap' && press.startTab &&
        tabAt(event.clientX, event.clientY) === press.startTab) {
        // Some browsers omit the compatibility click after a preceding swipe.
        // Complete a short, stationary touch here; mouse and keyboard still click.
        index = Array.from(element.querySelectorAll('[role="button"]')).indexOf(press.startTab);
      }
      reset(true);
      if (target >= 0) onCommit(target);
      if (index >= 0 && index < count) onTap(index);
    }

    function pointerLoss(event: PointerEvent) {
      if (event.type === 'lostpointercapture' && event.target !== element) return;
      if (press?.id === event.pointerId) reset(true);
    }

    function interrupt() {
      if (press) reset(true);
    }

    function contextMenu(event: MouseEvent) {
      if (press) event.preventDefault();
    }

    function captureClick(event: MouseEvent) {
      if (!suppressPointerClick || event.detail === 0) return;
      suppressPointerClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }

    element.addEventListener('pointerdown', pointerDown);
    window.addEventListener('pointerdown', interruptSecondary);
    function interruptSecondary(event: PointerEvent) {
      if (press && event.pointerId !== press.id) reset(true);
    }
    window.addEventListener('pointermove', pointerMove);
    window.addEventListener('pointerup', pointerUp);
    window.addEventListener('pointercancel', pointerLoss);
    element.addEventListener('lostpointercapture', pointerLoss);
    element.addEventListener('contextmenu', contextMenu);
    element.addEventListener('click', captureClick, true);
    window.addEventListener('blur', interrupt);
    window.addEventListener('resize', interrupt);
    document.addEventListener('visibilitychange', interrupt);

    return () => {
      reset();
      element.removeEventListener('pointerdown', pointerDown);
      window.removeEventListener('pointerdown', interruptSecondary);
      window.removeEventListener('pointermove', pointerMove);
      window.removeEventListener('pointerup', pointerUp);
      window.removeEventListener('pointercancel', pointerLoss);
      element.removeEventListener('lostpointercapture', pointerLoss);
      element.removeEventListener('contextmenu', contextMenu);
      element.removeEventListener('click', captureClick, true);
      window.removeEventListener('blur', interrupt);
      window.removeEventListener('resize', interrupt);
      document.removeEventListener('visibilitychange', interrupt);
    };
  }, [count, enabled, finish, height, onCommit, onTap, previewIndex, setPreview, track, width]);

  return { nativeGesture, scrubbing };
}
