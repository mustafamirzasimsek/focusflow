export interface RollingSlot {
  /** Sağdan sayılan yer; basamak eklenince diğer basamaklar kendi yerinde kalır. */
  key: number;
  char: string;
}

/** Metni sağdan numaralanan karakter yuvalarına ayırır (9 → 10 geçişinde birler basamağı sabit kalır). */
export function toRollingSlots(text: string, cells = 0): RollingSlot[] {
  const chars = Array.from(text);
  while (chars.length < cells) chars.unshift('');
  return chars.map((char, index) => ({ key: chars.length - 1 - index, char }));
}

/** Değer artınca yukarı (1), azalınca aşağı (-1) döner. Sayı olmayan metin yukarı döner. */
export function rollDirection(previous: string, next: string): 1 | -1 {
  const before = Number.parseFloat(previous.replace(/[^\d.-]/g, ''));
  const after = Number.parseFloat(next.replace(/[^\d.-]/g, ''));
  return Number.isFinite(before) && Number.isFinite(after) && after < before ? -1 : 1;
}
