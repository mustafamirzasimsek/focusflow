import { hasOwnFinish } from '@/types/todo';
import { Platform } from 'react-native';
import type { ThemeMode } from '@/types/todo';

export type UltraRole = 'dock' | 'hero' | 'card' | 'pill' | 'hero-pill' | 'recessed' | 'modal' | 'row' | 'row-rest' | 'indicator';

/** Kendi yüzeyiyle gelen temalarda (Ultra, Açık Hava) yüzeyin görevini tarayıcıya bildirir. */
export function ultraSurface(mode: ThemeMode, role: UltraRole, accent = false) {
  if (Platform.OS !== 'web' || !hasOwnFinish(mode)) return {};
  return { dataSet: { ultraSurface: role, ...(accent ? { ultraAccent: 'yes' } : {}) } };
}
