import type { SurfaceRecipes } from '../surfaceRecipes';

const white = (alpha: number) => `rgba(255, 255, 255, ${alpha})`;
const rgba = (color: string, alpha: number) => `rgba(${color}, ${alpha})`;

/**
 * Açık Hava'nın malzemesi: üstüne gökyüzü vuran jel ve ıslak cam. Işığın kesildiği yatay çizgi tuşun tam
 * ortasındadır; altta suyun geri verdiği ışık toplanır. Renk paletten gelir, bu katmanlar yalnız ışıktır.
 */
export function airRecipes(dark: boolean, shadeRgb: string): SurfaceRecipes {
  const shade = (alpha: number) => rgba(shadeRgb, alpha);
  if (dark) {
    const water = '100, 255, 224';
    const accent = {
      light: `radial-gradient(ellipse 72% 56% at 50% 108%, rgba(244, 255, 198, 0.9) 0%, rgba(190, 255, 206, 0.4) 48%, rgba(190, 255, 206, 0) 100%), `
        + `linear-gradient(180deg, ${white(0.74)} 0%, ${white(0.4)} 26%, ${white(0.22)} 49%, rgba(0, 74, 84, 0.2) 51%, rgba(0, 74, 84, 0.04) 78%, ${white(0.2)} 100%)`,
      shadow: `inset 0px 1px 0px ${white(0.95)}, 0px 0px 22px -5px ${rgba(water, 0.55)}, 0px 8px 16px -8px ${shade(0.9)}`,
    };
    return {
      card: {
        light: `radial-gradient(ellipse 120% 44px at 50% 0%, rgba(214, 246, 255, 0.3) 0%, rgba(214, 246, 255, 0) 100%), `
          + `linear-gradient(180deg, rgba(120, 214, 238, 0.13) 0%, rgba(120, 214, 238, 0) 48%, rgba(60, 200, 196, 0.13) 100%)`,
        shadow: `inset 0px 1px 0px rgba(214, 246, 255, 0.6), inset 0px -16px 22px -16px ${rgba(water, 0.34)}, 0px 14px 24px -14px ${shade(0.95)}`,
      },
      row: {
        light: `radial-gradient(ellipse 120% 32px at 50% 0%, rgba(214, 246, 255, 0.24) 0%, rgba(214, 246, 255, 0) 100%), `
          + `linear-gradient(180deg, rgba(120, 214, 238, 0.1) 0%, rgba(120, 214, 238, 0) 50%, rgba(60, 200, 196, 0.11) 100%)`,
        shadow: `inset 0px 1px 0px rgba(214, 246, 255, 0.5), inset 0px -12px 16px -14px ${rgba(water, 0.28)}, 0px 8px 16px -11px ${shade(0.95)}`,
      },
      well: {
        light: `linear-gradient(180deg, ${shade(0.5)} 0%, ${shade(0.16)} 46%, rgba(96, 190, 220, 0.1) 100%)`,
        shadow: `inset 0px 2px 5px ${shade(0.8)}, 0px 1px 0px rgba(176, 232, 255, 0.3)`,
      },
      key: {
        light: `radial-gradient(ellipse 74% 56% at 50% 110%, ${rgba(water, 0.42)} 0%, ${rgba(water, 0)} 100%), `
          + `linear-gradient(180deg, rgba(196, 232, 252, 0.5) 0%, rgba(150, 204, 238, 0.2) 48%, ${shade(0.3)} 51%, ${shade(0.06)} 100%)`,
        shadow: `inset 0px 1px 0px rgba(226, 248, 255, 0.75), 0px 4px 9px -4px ${shade(0.95)}`,
      },
      accent,
      thumb: {
        light: `linear-gradient(180deg, rgba(196, 232, 252, 0.58) 0%, rgba(150, 204, 238, 0.26) 48%, ${shade(0.16)} 51%, rgba(96, 200, 214, 0.26) 100%)`,
        shadow: `inset 0px 1px 0px rgba(226, 248, 255, 0.8), 0px 0px 0px 1px ${shade(0.6)}, 0px 3px 7px -2px ${shade(0.9)}`,
      },
      float: { light: accent.light, shadow: `inset 0px 1px 0px ${white(0.95)}, 0px 0px 26px -4px ${rgba(water, 0.6)}, 0px 14px 22px -9px ${shade(1)}` },
      lip: 0,
    };
  }
  const sky = '96, 206, 255';
  const accent = {
    light: `radial-gradient(ellipse 74% 52% at 50% 108%, rgba(168, 255, 255, 0.86) 0%, rgba(108, 226, 255, 0.42) 48%, rgba(108, 226, 255, 0) 100%), `
      + `linear-gradient(180deg, ${white(0.66)} 0%, ${white(0.3)} 22%, ${white(0.12)} 36%, ${white(0.08)} 49%, rgba(0, 30, 90, 0.16) 51%, rgba(0, 30, 90, 0) 76%, ${white(0.14)} 100%)`,
    shadow: `inset 0px 1px 0px ${white(0.92)}, inset 0px 0px 0px 1px ${white(0.22)}, 0px 8px 16px -7px rgba(0, 62, 142, 0.68)`,
  };
  return {
    card: {
      light: `radial-gradient(ellipse 120% 46px at 50% 0%, ${white(0.9)} 0%, ${white(0)} 100%), `
        + `linear-gradient(180deg, ${white(0.4)} 0%, ${white(0)} 44%, rgba(190, 236, 255, 0.36) 100%)`,
      shadow: `inset 0px 1px 0px ${white(1)}, inset 0px 0px 0px 1px ${white(0.66)}, inset 0px -16px 22px -16px ${rgba(sky, 0.62)}, 0px 14px 24px -14px ${shade(0.55)}`,
    },
    row: {
      light: `radial-gradient(ellipse 120% 34px at 50% 0%, ${white(0.85)} 0%, ${white(0)} 100%), `
        + `linear-gradient(180deg, ${white(0.36)} 0%, ${white(0)} 46%, rgba(190, 236, 255, 0.34) 100%)`,
      shadow: `inset 0px 1px 0px ${white(1)}, inset 0px 0px 0px 1px ${white(0.55)}, inset 0px -12px 16px -14px ${rgba(sky, 0.6)}, 0px 8px 16px -11px ${shade(0.5)}`,
    },
    well: {
      light: `linear-gradient(180deg, rgba(88, 200, 248, 0.62) 0%, rgba(150, 226, 253, 0.42) 46%, ${white(0.34)} 100%)`,
      shadow: `inset 0px 2px 5px rgba(10, 98, 188, 0.34), inset 0px 0px 0px 1px rgba(40, 140, 208, 0.2), 0px 1px 0px ${white(0.85)}`,
    },
    key: {
      light: `linear-gradient(180deg, ${white(0.96)} 0%, ${white(0.56)} 48%, rgba(150, 208, 242, 0.36) 51%, ${white(0.34)} 80%, ${white(0.78)} 100%)`,
      shadow: `inset 0px 1px 0px ${white(1)}, inset 0px -3px 6px ${rgba(sky, 0.5)}, 0px 4px 8px -4px ${shade(0.5)}`,
    },
    accent,
    thumb: {
      light: `linear-gradient(180deg, ${white(1)} 0%, ${white(0.7)} 48%, rgba(164, 216, 246, 0.42) 51%, ${white(0.8)} 100%)`,
      shadow: `inset 0px 1px 0px ${white(1)}, 0px 0px 0px 1px rgba(26, 110, 176, 0.32), 0px 2px 5px rgba(4, 50, 100, 0.34)`,
    },
    float: { light: accent.light, shadow: `inset 0px 1px 0px ${white(0.92)}, inset 0px 0px 0px 1px ${white(0.24)}, 0px 14px 22px -9px rgba(0, 62, 142, 0.8)` },
    lip: 0,
  };
}

/** Yüzeylerin ne kadar gökyüzü geçirdiği. Yazı, dünyanın en koyu ve en parlak yerinin üstünde de okunur. */
export const AIR_BODY = {
  light: { surface: 0.68, surfaceSecondary: 0.68, surfaceAlt: 0.68, bgSecondary: 0.78, divider: 0.8, borderSubtle: 0.72 },
  dark: { surface: 0.75, surfaceSecondary: 0.75, surfaceAlt: 0.75, bgSecondary: 0.6, divider: 0.7, borderSubtle: 0.72 },
} as const;

/** Rakamların ve durum yazısının rengi: suyun ve camın üstünde gündüz de gece de lacivert. */
export const GLOBE_INK = '#06284A';
/** Kürenin üstünde soru sorulurken. */
export const GLOBE_ASK = '#8C0F22';
