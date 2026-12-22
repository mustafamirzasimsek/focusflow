import React, { type ReactNode } from 'react';
import { Platform } from 'react-native';
import { MOTION_CURVES_CSS, MOTION_DURATIONS } from '@/theme/motion';
import type { TodoItem } from '@/types/todo';
import { planListMotion, sameOrder } from '@/utils/listMotion';

/** Satırın dış kutusuna verilir; web tarafında satırı kimliğiyle bulmaya yarar. */
export function listRowMarker(id: string): object {
  return Platform.OS === 'web' ? { dataSet: { todoRow: id } } : {};
}

interface Snapshot {
  tops: Map<string, number>;
  ghosts: { node: HTMLElement; top: number }[];
}

interface ListMotionProps {
  items: readonly TodoItem[];
  enabled: boolean;
  children: ReactNode;
}

const HOST = '[data-testid="todo-list"]';
/** Tamamlanan görev yerinden ayrılmadan önce damgası görünsün. */
const COMPLETE_HOLD_MS = 210;
const MAX_STAGGERED_ROWS = 8;

function readRows(): Map<string, HTMLElement> {
  const rows = new Map<string, HTMLElement>();
  document.querySelector(HOST)?.querySelectorAll<HTMLElement>('[data-todo-row]:not([data-todo-ghost])').forEach((row) => {
    const id = row.dataset.todoRow;
    if (id) rows.set(id, row);
  });
  return rows;
}

/** Dönüşümlerden bağımsız yer: satırın hücre içindeki ve hücrenin listedeki konumu. */
const topOf = (row: HTMLElement) => row.offsetTop + (row.parentElement?.offsetTop ?? 0);

function currentShift(row: HTMLElement): number {
  if (!row.getAnimations?.().length) return 0;
  const { transform } = getComputedStyle(row);
  return transform && transform !== 'none' ? new DOMMatrix(transform).m42 : 0;
}

/**
 * Web görev listesinin geçişleri. Yerel uygulamada bu işi Reanimated'ın düzen geçişi yapar; web'de
 * sanal liste satırları yeniden kurduğu için o geçiş kapalıdır ve satırlar yerine zıplardı.
 *
 * Yalnızca liste verisi değişince çalışır: kalan satır eski yerinden kayar, yeni satır belirir,
 * giden satır soluklaşır. Kaydırma hiçbir şeyi oynatmaz.
 */
export class ListMotion extends React.Component<ListMotionProps> {
  getSnapshotBeforeUpdate(previous: ListMotionProps): Snapshot | null {
    if (Platform.OS !== 'web' || !this.props.enabled || previous.items === this.props.items) return null;
    if (sameOrder(previous.items.map((item) => item.id), this.props.items.map((item) => item.id))) return null;
    const next = new Set(this.props.items.map((item) => item.id));
    const tops = new Map<string, number>();
    const ghosts: Snapshot['ghosts'] = [];
    readRows().forEach((row, id) => {
      tops.set(id, topOf(row) + currentShift(row));
      if (!next.has(id)) ghosts.push({ node: row.cloneNode(true) as HTMLElement, top: topOf(row) });
    });
    return { tops, ghosts };
  }

  componentDidUpdate(previous: ListMotionProps, _state: unknown, snapshot: Snapshot | null) {
    if (!snapshot) return;
    const rows = readRows();
    const nextTops = new Map<string, number>();
    rows.forEach((row, id) => nextTops.set(id, topOf(row)));
    const plan = planListMotion(previous.items.map((item) => item.id), snapshot.tops,
      this.props.items.map((item) => item.id), nextTops, window.innerHeight);

    const wasDone = new Map(previous.items.map((item) => [item.id, item.completed]));
    const filtered = snapshot.ghosts.length > 1;
    const toggled = this.props.items.some((item) => wasDone.has(item.id) && wasDone.get(item.id) !== item.completed);
    const delay = toggled ? COMPLETE_HOLD_MS : filtered ? 20 : 0;

    for (const { id, fromY } of plan.moved) {
      const row = rows.get(id);
      row?.getAnimations?.().forEach((animation) => animation.cancel());
      row?.animate?.([{ transform: `translateY(${fromY}px)` }, { transform: 'none' }],
        { duration: MOTION_DURATIONS.reorder, delay, easing: MOTION_CURVES_CSS.enter, fill: 'backwards' });
    }
    plan.entered.slice(0, MAX_STAGGERED_ROWS).forEach((id, order) => {
      rows.get(id)?.animate?.([
        { opacity: 0, transform: 'translateY(-10px) scale(0.975)' },
        { opacity: 1, transform: 'none' },
      ], { duration: MOTION_DURATIONS.reveal, delay: 40 + delay + order * 26, easing: MOTION_CURVES_CSS.enter, fill: 'backwards' });
    });
    this.fadeOut(snapshot.ghosts, filtered ? MOTION_DURATIONS.instant : MOTION_DURATIONS.fast);
  }

  /** Süzgeç değişiminde birçok satır birden gider; yazılar üst üste binmesin diye daha hızlı çekilir. */
  private fadeOut(ghosts: Snapshot['ghosts'], duration: number) {
    const content = document.querySelector(HOST)?.firstElementChild;
    if (!(content instanceof HTMLElement)) return;
    for (const { node, top } of ghosts) {
      if (!node.animate) continue;
      node.dataset.todoGhost = '';
      node.setAttribute('aria-hidden', 'true');
      node.inert = true;
      Object.assign(node.style, { position: 'absolute', top: `${top}px`, left: '0', right: '0', pointerEvents: 'none' });
      content.appendChild(node);
      const fade = node.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.97)' }],
        { duration, easing: MOTION_CURVES_CSS.move, fill: 'forwards' });
      fade.onfinish = fade.oncancel = () => node.remove();
    }
  }

  render() {
    return this.props.children;
  }
}
