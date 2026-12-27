import { useCallback } from 'react';
import { useAppTheme } from '@/theme/ThemeContext';
import { isOpenAir } from '@/types/todo';
import { calmCase } from './calmCase';
import { translateText, type AppLanguage } from './core';

export function useI18n() {
  const { settings, setLanguage, toggleLanguage } = useAppTheme();
  const lang: AppLanguage = settings.language;

  // Açık Hava bağırmaz: konsolun büyük harfli etiketleri orada cümle düzeninde yazılır.
  const calm = isOpenAir(settings.themeMode);
  const t = useCallback((tr: string, en: string) => {
    const text = translateText(lang, tr, en);
    return calm ? calmCase(text, lang) : text;
  }, [calm, lang]);

  return {
    lang,
    isEn: lang === 'en',
    setLanguage,
    toggleLanguage,
    t,
  };
}
