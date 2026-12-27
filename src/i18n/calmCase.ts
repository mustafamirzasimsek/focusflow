import type { AppLanguage } from './core';

const KEEP: Record<string, string> = { BUTINO: 'Butino', PRO: 'Pro' };
const LETTER = /\p{L}+/gu;

/** Bütünüyle büyük harfle yazılmış, en az üç harfli etiket mi? İki harfli kısaltmalar (XP, YZ) sayılmaz. */
function shouts(text: string): boolean {
  const letters = text.match(/\p{L}/gu);
  return letters !== null && letters.length >= 3 && !/\p{Ll}/u.test(text);
}

/**
 * Büyük harfli etiketi cümle düzenine indirir: `ODAK GÖREVİ` → `Odak görevi`. Küçük harf dilin kendi kuralıyla
 * yapılır; Türkçede I → ı, İ → i olur. Zaten küçük harfli yazıya dokunmaz.
 */
export function calmCase(text: string, lang: AppLanguage): string {
  if (!shouts(text)) return text;
  const quiet = text.replace(LETTER, (word) => KEEP[word] ?? word.toLocaleLowerCase(lang));
  const first = quiet.search(/\p{L}/u);
  return quiet.slice(0, first) + quiet.charAt(first).toLocaleUpperCase(lang) + quiet.slice(first + 1);
}
