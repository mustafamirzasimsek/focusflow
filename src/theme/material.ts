import { Platform, type TextStyle, type ViewStyle } from 'react-native';
import { isOpenAir, isUltraTheme } from '@/types/todo';
import { surfaceRecipes, type Finish, type SurfaceRecipe } from './surfaceRecipes';
import { useAppTheme } from './ThemeContext';
import type { Palette } from './tokens';

/** Işık katmanı: tarayıcı ve telefon aynı degradeyi farklı adla tanır. */
export function lightLayer(value: string): ViewStyle {
  return (Platform.OS === 'web' ? { backgroundImage: value } : { experimental_backgroundImage: value }) as ViewStyle;
}

const surface = ({ light, shadow }: SurfaceRecipe): ViewStyle => ({ ...lightLayer(light), boxShadow: shadow });

/** Gölge listesinin yüzeye işleyen (inset) ya da dışarı düşen parçaları. */
export function shadowParts(shadow: string, inset: boolean): string {
  return shadow.split(/,(?![^(]*\))/).map((part) => part.trim()).filter((part) => part.startsWith('inset') === inset).join(', ');
}

export interface Material {
  finish: Finish;
  card: ViewStyle;
  row: ViewStyle;
  /** Satırın yalnız kendi yüzeyi ve yalnız yere düşen gölgesi; biten görev zemine inerken gölgesi söner. */
  rowFace: ViewStyle;
  rowLift: ViewStyle;
  well: ViewStyle;
  key: ViewStyle;
  accent: ViewStyle;
  thumb: ViewStyle;
  float: ViewStyle;
  lip: number;
  /** Ekrandaki rakamlar; koyu temalarda kendi ışığıyla yanar. */
  digits: TextStyle;
}

const made = new Map<string, Material>();

export function materialFor(palette: Palette, finish: Finish): Material {
  const id = `${palette.mode}:${finish}`;
  const known = made.get(id);
  if (known) return known;
  const { lip, ...recipes } = surfaceRecipes(finish, palette.isDark, palette.shade);
  const glow = palette.display.glow;
  const material: Material = {
    finish,
    lip,
    card: surface(recipes.card),
    row: surface(recipes.row),
    rowFace: { ...lightLayer(recipes.row.light), boxShadow: shadowParts(recipes.row.shadow, true) },
    rowLift: { boxShadow: shadowParts(recipes.row.shadow, false) },
    well: surface(recipes.well),
    key: surface(recipes.key),
    accent: surface(recipes.accent),
    thumb: surface(recipes.thumb),
    float: surface(recipes.float),
    digits: glow === 'transparent' ? {} : Platform.OS === 'web'
      ? ({ textShadow: `0px 0px 16px ${glow}` } as TextStyle)
      : { textShadowColor: glow, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 14 },
  };
  made.set(id, material);
  return material;
}

export function finishOf(mode: Palette['mode'], liquidGlass: boolean): Finish {
  return isOpenAir(mode) ? 'air' : isUltraTheme(mode) ? 'ultra' : liquidGlass ? 'glass' : 'matte';
}

export function useMaterial(): Material {
  const { palette, settings } = useAppTheme();
  return materialFor(palette, finishOf(palette.mode, settings.liquidGlass));
}
