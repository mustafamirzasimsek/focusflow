/**
 * Tema değişiminin görüntüsü: mat temalar satır satır taranır, camlar dokunulan yerden açılır. Açık Hava'ya
 * basılan düğmeden büyüyen bir baloncukla çıkılır (`bubble`), baloncuk aynı yere küçülünce içeri dönülür (`pop`).
 */
export type StageLook = 'scan' | 'bloom' | 'bubble' | 'pop';

/** Tarayıcı dışında geçişi `ThemeCurtain` yapar; bu dosyanın web karşılığı `themeStage.web.ts`. */
export const THEME_STAGE_CSS = '';

export function trackStageOrigin(): (() => void) | undefined {
  return undefined;
}

export function stageTheme(apply: () => void, _look: StageLook, _still: boolean): void {
  apply();
}
