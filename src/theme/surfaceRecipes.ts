import { AIR_BODY, airRecipes } from './openAir/airRecipes.ts';

/** Yüzeyin yapıldığı malzeme: kalıplanmış gövde, renkli reçine, optik cam ya da Açık Hava'nın parlak jeli. */
export type Finish = 'matte' | 'glass' | 'ultra' | 'air';

/** Bir yüzeyin üstüne düşen ışık ve bıraktığı gölge. Renk ayrıca paletten gelir. */
export interface SurfaceRecipe {
  light: string;
  shadow: string;
}

export interface SurfaceRecipes {
  /** Zeminin üstünde duran ana yüzey. */
  card: SurfaceRecipe;
  /** Listedeki satır: karttan daha alçak. */
  row: SurfaceRecipe;
  /** Gövdeye gömülü alan: kadran kuyusu, anahtar yolu, yazı alanı. */
  well: SurfaceRecipe;
  key: SurfaceRecipe;
  accent: SurfaceRecipe;
  /** Oyuğun içinde kayan kapsül. */
  thumb: SurfaceRecipe;
  /** Ekranın üstünde yüzen düğme. */
  float: SurfaceRecipe;
  /** Tuşun altından görünen kenar, piksel. Cam tuşların kenarı yoktur. */
  lip: number;
}

const white = (alpha: number) => `rgba(255, 255, 255, ${alpha})`;

/** Işık her temada yukarıdan gelir: üst kenar parlar, alt kenar gölgede kalır. */
export function surfaceRecipes(finish: Finish, dark: boolean, shadeRgb: string): SurfaceRecipes {
  if (finish === 'air') return airRecipes(dark, shadeRgb);
  const shade = (alpha: number) => `rgba(${shadeRgb}, ${alpha})`;
  if (finish === 'matte') {
    return dark ? {
      card: {
        light: `linear-gradient(180deg, ${white(0.05)} 0%, ${white(0.012)} 38%, ${shade(0.14)} 100%)`,
        shadow: `inset 0px 1px 0px ${white(0.085)}, 0px 1px 0px ${shade(0.6)}, 0px 14px 26px -16px ${shade(0.9)}`,
      },
      row: {
        light: `linear-gradient(180deg, ${white(0.04)} 0%, ${white(0)} 60%)`,
        shadow: `inset 0px 1px 0px ${white(0.07)}, 0px 1px 0px ${shade(0.55)}, 0px 6px 12px -9px ${shade(0.85)}`,
      },
      well: {
        light: `linear-gradient(180deg, ${shade(0.34)} 0%, ${shade(0)} 26%)`,
        shadow: `inset 0px 2px 5px ${shade(0.75)}, inset 0px 0px 0px 1px ${shade(0.35)}, 0px 1px 0px ${white(0.055)}`,
      },
      key: {
        light: `linear-gradient(180deg, ${white(0.075)} 0%, ${white(0.02)} 55%, ${shade(0.12)} 100%)`,
        shadow: `inset 0px 1px 0px ${white(0.12)}`,
      },
      accent: {
        light: `linear-gradient(180deg, ${white(0.24)} 0%, ${white(0.03)} 52%, ${shade(0.14)} 100%)`,
        shadow: `inset 0px 1px 0px ${white(0.42)}`,
      },
      thumb: {
        light: `linear-gradient(180deg, ${white(0.07)} 0%, ${white(0)} 70%)`,
        shadow: `inset 0px 1px 0px ${white(0.12)}, 0px 1px 3px ${shade(0.7)}`,
      },
      float: {
        light: `linear-gradient(180deg, ${white(0.24)} 0%, ${white(0.03)} 52%, ${shade(0.14)} 100%)`,
        shadow: `0px 12px 22px -8px ${shade(0.95)}, 0px 3px 6px ${shade(0.5)}`,
      },
      lip: 3,
    } : {
      card: {
        light: `linear-gradient(180deg, ${white(0.85)} 0%, ${white(0)} 44%, ${shade(0.028)} 100%)`,
        shadow: `inset 0px 1px 0px ${white(1)}, 0px 1px 0px ${shade(0.13)}, 0px 2px 5px -1px ${shade(0.09)}, 0px 16px 28px -20px ${shade(0.42)}`,
      },
      row: {
        light: `linear-gradient(180deg, ${white(0.8)} 0%, ${white(0)} 62%)`,
        shadow: `inset 0px 1px 0px ${white(1)}, 0px 1px 0px ${shade(0.1)}, 0px 7px 12px -10px ${shade(0.34)}`,
      },
      well: {
        light: `linear-gradient(180deg, ${shade(0.075)} 0%, ${shade(0)} 24%)`,
        shadow: `inset 0px 1.5px 4px ${shade(0.22)}, inset 0px 0px 0px 1px ${shade(0.05)}, 0px 1px 0px ${white(0.9)}`,
      },
      key: {
        light: `linear-gradient(180deg, ${white(0.9)} 0%, ${white(0.1)} 60%, ${shade(0.03)} 100%)`,
        shadow: `inset 0px 1px 0px ${white(1)}`,
      },
      // Işık yazının üstünde biter; dolu tuşun yazısı kendi zemininde okunur.
      accent: {
        light: `linear-gradient(180deg, ${white(0.2)} 0%, ${white(0.02)} 34%, ${shade(0.12)} 100%)`,
        shadow: `inset 0px 1px 0px ${white(0.4)}`,
      },
      thumb: {
        light: `linear-gradient(180deg, ${white(0.9)} 0%, ${white(0)} 80%)`,
        shadow: `inset 0px 1px 0px ${white(1)}, 0px 1px 3px ${shade(0.26)}, 0px 0px 0px 0.5px ${shade(0.08)}`,
      },
      float: {
        light: `linear-gradient(180deg, ${white(0.2)} 0%, ${white(0.02)} 52%, ${shade(0.12)} 100%)`,
        shadow: `0px 12px 22px -8px ${shade(0.5)}, 0px 3px 6px ${shade(0.16)}`,
      },
      lip: 3,
    };
  }
  const strong = finish === 'ultra' ? 1.25 : 1;
  // Ultra kesme camdır: ışığa bakan kenar parlar, karşı kenar ışığı renklerine ayırır.
  const cut = finish !== 'ultra' ? '' : dark
    ? `inset 1px 1px 0px ${white(0.3)}, inset -1px -1px 0px rgba(178, 196, 255, 0.24), `
    : 'inset -1px -1px 0px rgba(142, 150, 226, 0.34), ';
  return dark ? {
    card: {
      light: `linear-gradient(160deg, ${white(0.13 * strong)} 0%, ${white(0.025)} 36%, ${white(0.05)} 100%)`,
      shadow: `${cut}inset 0px 1px 0px ${white(0.26 * strong)}, inset 0px 0px 0px 1px ${white(0.045)}, 0px 22px 38px -22px ${shade(0.95)}`,
    },
    row: {
      light: `linear-gradient(170deg, ${white(0.09 * strong)} 0%, ${white(0.02)} 60%)`,
      shadow: `${cut}inset 0px 1px 0px ${white(0.18 * strong)}, 0px 10px 18px -14px ${shade(0.9)}`,
    },
    well: {
      light: `linear-gradient(180deg, ${shade(0.3)} 0%, ${shade(0.06)} 40%)`,
      shadow: `inset 0px 1.5px 5px ${shade(0.6)}, 0px 1px 0px ${white(0.1)}`,
    },
    key: {
      light: `linear-gradient(170deg, ${white(0.17)} 0%, ${white(0.05)} 60%)`,
      shadow: `${cut}inset 0px 1px 0px ${white(0.3)}, 0px 6px 12px -8px ${shade(0.8)}`,
    },
    accent: {
      light: `linear-gradient(170deg, ${white(0.36)} 0%, ${white(0.02)} 56%, ${shade(0.12)} 100%)`,
      shadow: `inset 0px 1px 0px ${white(0.6)}, 0px 10px 20px -10px ${shade(0.85)}`,
    },
    thumb: {
      light: `linear-gradient(170deg, ${white(0.2)} 0%, ${white(0.06)} 70%)`,
      shadow: `inset 0px 1px 0px ${white(0.34)}, 0px 3px 8px -2px ${shade(0.8)}`,
    },
    float: {
      light: `linear-gradient(170deg, ${white(0.36)} 0%, ${white(0.02)} 56%, ${shade(0.12)} 100%)`,
      shadow: `inset 0px 1px 0px ${white(0.6)}, 0px 16px 28px -10px ${shade(1)}`,
    },
    lip: 0,
  } : {
    card: {
      light: `linear-gradient(160deg, ${white(0.78)} 0%, ${white(0.14)} 42%, ${white(0.4)} 100%)`,
      shadow: `${cut}inset 0px 1px 0px ${white(1)}, inset 0px 0px 0px 1px ${white(0.4)}, 0px 1px 2px ${shade(0.05)}, 0px 22px 36px -24px ${shade(0.45)}`,
    },
    row: {
      light: `linear-gradient(170deg, ${white(0.7)} 0%, ${white(0.1)} 66%)`,
      shadow: `${cut}inset 0px 1px 0px ${white(1)}, 0px 1px 2px ${shade(0.05)}, 0px 12px 20px -16px ${shade(0.4)}`,
    },
    well: {
      light: `linear-gradient(180deg, ${shade(0.09)} 0%, ${shade(0.015)} 36%)`,
      shadow: `inset 0px 1.5px 4px ${shade(0.17)}, 0px 1px 0px ${white(0.85)}`,
    },
    key: {
      light: `linear-gradient(170deg, ${white(0.95)} 0%, ${white(0.3)} 70%)`,
      shadow: `${cut}inset 0px 1px 0px ${white(1)}, 0px 1px 2px ${shade(0.08)}, 0px 7px 12px -9px ${shade(0.4)}`,
    },
    accent: {
      light: `linear-gradient(170deg, ${white(0.34)} 0%, ${white(0.02)} 34%, ${shade(0.12)} 100%)`,
      shadow: `inset 0px 1px 0px ${white(0.6)}, 0px 12px 20px -12px ${shade(0.7)}`,
    },
    thumb: {
      light: `linear-gradient(170deg, ${white(1)} 0%, ${white(0.5)} 100%)`,
      shadow: `inset 0px 1px 0px ${white(1)}, 0px 1px 2px ${shade(0.1)}, 0px 5px 10px -5px ${shade(0.34)}`,
    },
    float: {
      light: `linear-gradient(170deg, ${white(0.34)} 0%, ${white(0.02)} 54%, ${shade(0.12)} 100%)`,
      shadow: `inset 0px 1px 0px ${white(0.6)}, 0px 16px 26px -10px ${shade(0.62)}`,
    },
    lip: 0,
  };
}

/** `#RRGGBB` rengini saydamlaştırır. Zaten saydam olan renge dokunmaz. */
export function withAlpha(hex: string, alpha: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Tuşun yan yüzü: aynı renk, ışık almayan taraf. Saydam ya da adla verilen renge dokunmaz. */
export function darken(hex: string, amount: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = Number.parseInt(hex.slice(1), 16);
  const part = (shift: number) => Math.round(((n >> shift) & 255) * (1 - amount)).toString(16).padStart(2, '0');
  return `#${part(16)}${part(8)}${part(0)}`;
}

/** Cam görünümde hangi yüzey ne kadar ışık geçirir. Yazı taşıyanlar, zeminin en uç renginde de okunur kalır. */
export const GLASS_BODY = {
  light: { surface: 0.66, surfaceSecondary: 0.6, surfaceAlt: 0.56, bgSecondary: 0.42, borderSubtle: 0.62, divider: 0.6 },
  dark: { surface: 0.6, surfaceSecondary: 0.58, surfaceAlt: 0.5, bgSecondary: 0.5, borderSubtle: 0.62, divider: 0.6 },
} as const;

type GlassKey = keyof typeof GLASS_BODY.light;

/** Aynı palet, cam gövdeyle. Ana zemin ve açılan pencereler opak kalır. */
export function glassPalette<P extends { isDark: boolean } & Record<GlassKey, string>>(palette: P, bodies: typeof GLASS_BODY | typeof AIR_BODY = GLASS_BODY): P {
  const body = palette.isDark ? bodies.dark : bodies.light;
  const next = { ...palette };
  for (const key of Object.keys(body) as GlassKey[]) next[key] = withAlpha(palette[key], body[key]) as P[GlassKey];
  return next;
}

/** Köşeler yüzey türüyle birlikte değişir; `RADIUS` bu değişkenleri okur. */
export const SURFACE_CSS = `
  html[data-butino-finish="glass"] { --butino-r-sm: 9px; --butino-r-md: 15px; --butino-r-lg: 22px; }
  html[data-butino-finish="ultra"] { --butino-r-sm: 10px; --butino-r-md: 17px; --butino-r-lg: 26px; }
  html[data-butino-finish="air"] { --butino-r-sm: 13px; --butino-r-md: 22px; --butino-r-lg: 26px; --butino-air-key: 9999px; --butino-air-box: 18px; }
`;
