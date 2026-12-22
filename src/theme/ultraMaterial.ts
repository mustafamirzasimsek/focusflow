import { isUltraTheme } from '@/types/todo';
import { Platform } from 'react-native';
import type { ThemeMode } from '@/types/todo';

export type UltraRole = 'dock' | 'hero' | 'card' | 'pill' | 'hero-pill' | 'recessed' | 'modal' | 'row' | 'row-rest' | 'indicator';

export function ultraSurface(mode: ThemeMode, role: UltraRole, accent = false) {
  if (Platform.OS !== 'web' || !isUltraTheme(mode)) return {};
  return { dataSet: { ultraSurface: role, ...(accent ? { ultraAccent: 'yes' } : {}) } };
}
