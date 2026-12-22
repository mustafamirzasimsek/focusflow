/** Tema değişiminin görüntüsü: mat temalar satır satır taranır, camlar dokunulan yerden açılır. */
export type StageLook = 'scan' | 'bloom';

/** Tarayıcı dışında geçişi `ThemeCurtain` yapar; bu dosyanın web karşılığı `themeStage.web.ts`. */
export const THEME_STAGE_CSS = '';

export function trackStageOrigin(): (() => void) | undefined {
  return undefined;
}

export function stageTheme(apply: () => void, _look: StageLook, _still: boolean): void {
  apply();
}
