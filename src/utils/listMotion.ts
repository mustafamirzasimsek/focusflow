export interface RowMove {
  id: string;
  /** Satırın eski yerinden yeni yerine kalan fark (piksel). */
  fromY: number;
}

export interface ListMotionPlan {
  moved: RowMove[];
  entered: string[];
}

/**
 * Veri değiştiğinde hangi satırın kayacağını, hangisinin yeni geldiğini hesaplar.
 * Yalnızca önceki veride hiç bulunmayan kimlik "yeni" sayılır: sanal listede kaydırınca
 * yeniden kurulan satır önceki veride vardır ve hareket etmez.
 * `maxTravel` bir ekran boyudur; satır listenin öbür ucundan uçarak gelmez.
 */
export function planListMotion(
  previousIds: readonly string[],
  previousTops: ReadonlyMap<string, number>,
  nextIds: readonly string[],
  nextTops: ReadonlyMap<string, number>,
  maxTravel: number
): ListMotionPlan {
  const known = new Set(previousIds);
  const moved: RowMove[] = [];
  const entered: string[] = [];
  for (const id of nextIds) {
    const top = nextTops.get(id);
    if (top === undefined) continue;
    if (!known.has(id)) {
      entered.push(id);
      continue;
    }
    const before = previousTops.get(id);
    if (before === undefined) continue;
    const delta = before - top;
    if (Math.abs(delta) < 1) continue;
    moved.push({ id, fromY: Math.max(-maxTravel, Math.min(maxTravel, delta)) });
  }
  return { moved, entered };
}

export function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}
