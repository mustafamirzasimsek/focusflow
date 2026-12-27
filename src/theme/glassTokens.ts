/** Reserve clearance for the overlay dock without blocking the scrolling canvas. */
export const LIQUID_DOCK_CLEARANCE = 80;

/** Use enough white in the light shell to preserve ink contrast over changing content. */
export const LIQUID_GLASS_FILL = 'rgba(255, 255, 255, 0.62)';

/** Keep glass highly opaque so busy content behind it cannot wash out controls. */
export function glassTint(hex: string, isDark: boolean, enabled: boolean) {
  if (!enabled || !/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${isDark ? 0.87 : 0.91})`;
}

export const GLASS_FINISH_ALPHA = {
  light: { center: .70, dock: .68, glint: .30 },
  crystal: { center: .62, dock: .58 },
  dark: { center: .89, dock: .88, glint: .12 },
  /** Üstünde form olan pencereler, her temada. */
  sheet: .96,
} as const;
