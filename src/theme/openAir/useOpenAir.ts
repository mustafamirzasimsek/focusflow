import { useAppTheme } from '@/theme/ThemeContext';
import { isOpenAir } from '@/types/todo';

/** Açık Hava'da mıyız? Simgeler, kadran ve başlıklar dilini buna göre seçer. */
export function useOpenAir(): boolean {
  return isOpenAir(useAppTheme().palette.mode);
}
