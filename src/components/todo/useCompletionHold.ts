import { useEffect, useState } from 'react';
import type { TodoItem } from '@/types/todo';

/** Bir görev bitince ya da açılınca kısa bir an eski sırasında tutar: damga ve çizgi yerinde görülür. */
export function useCompletionHold(items: TodoItem[], holdMs: number, enabled: boolean): TodoItem[] {
  const [seen, setSeen] = useState(items);
  const [held, setHeld] = useState<{ items: TodoItem[]; order: string[] } | null>(null);
  if (seen !== items) {
    setSeen(items);
    const order = held?.order ?? seen.map((item) => item.id);
    setHeld(enabled && completionFlipped(seen, items) ? { items, order } : null);
  }
  useEffect(() => {
    if (!held) return;
    const timer = setTimeout(() => setHeld(null), holdMs);
    return () => clearTimeout(timer);
  }, [held, holdMs]);
  return held?.items === items ? keepOrder(items, held.order) : items;
}

export function completionFlipped(before: readonly TodoItem[], after: readonly TodoItem[]): boolean {
  const done = new Map(before.map((item) => [item.id, item.completed]));
  return after.some((item) => done.has(item.id) && done.get(item.id) !== item.completed);
}

/** Bilinen satırlar eski sırasında, yeni gelenler kendi yerlerinde. */
export function keepOrder(items: readonly TodoItem[], order: readonly string[]): TodoItem[] {
  const place = new Map(order.map((id, index) => [id, index]));
  const known = items.filter((item) => place.has(item.id)).sort((a, b) => place.get(a.id)! - place.get(b.id)!);
  let next = 0;
  return items.map((item) => (place.has(item.id) ? known[next++] : item));
}
