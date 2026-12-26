import { Platform, type TextStyle, type ViewStyle } from 'react-native';
import type { ThemeMode } from '@/types/todo';

export interface BrandAccentTokens {
  primary: string;
  primaryHover: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  primaryBorder: string;
  primaryMuted: string;
}

/**
 * Butino özgün marka aksanı — Cobalt (#2C5CE6) temel alınarak açık/koyu temalarda
 * WCAG AA kontrastına göre rafine edilmiş tekil aksan paleti.
 */
export const BRAND_ACCENT = {
  base: '#2C5CE6',
  light: {
    primary: '#2C5CE6',
    primaryHover: '#234DCA',
    primaryPressed: '#1C40AE',
    primarySoft: '#E6ECFD',
    onPrimary: '#F7F9FF',
    primaryBorder: '#A6BDF7',
    primaryMuted: '#4A6FD1',
  } satisfies BrandAccentTokens,
  dark: {
    primary: '#638CF4',
    primaryHover: '#779BF6',
    primaryPressed: '#4C76E8',
    primarySoft: '#1B253A',
    onPrimary: '#0E1218',
    primaryBorder: '#324878',
    primaryMuted: '#89A8F6',
  } satisfies BrandAccentTokens,
  amber: {
    primary: '#E5A93B',
    primaryHover: '#EDB857',
    primaryPressed: '#C99028',
    primarySoft: '#2E2516',
    onPrimary: '#14110C',
    primaryBorder: '#695023',
    primaryMuted: '#EBC273',
  } satisfies BrandAccentTokens,
  sage: {
    primary: '#5CC49A',
    primaryHover: '#72CFA9',
    primaryPressed: '#44A87F',
    primarySoft: '#172C23',
    onPrimary: '#0D1511',
    primaryBorder: '#2D614B',
    primaryMuted: '#86D6B5',
  } satisfies BrandAccentTokens,
  lilac: {
    primary: '#643B9F', primaryHover: '#572F8F', primaryPressed: '#4F2784',
    primarySoft: '#ECE6F9', onPrimary: '#FBFAFF', primaryBorder: '#B8A5E0', primaryMuted: '#7558A7',
  } satisfies BrandAccentTokens,
  peach: {
    primary: '#9D3B27', primaryHover: '#8C2F1C', primaryPressed: '#822614',
    primarySoft: '#F8E4E0', onPrimary: '#FEFAF9', primaryBorder: '#DCA093', primaryMuted: '#A95948',
  } satisfies BrandAccentTokens,
  ultraLight: {
    primary: '#2E508E', primaryHover: '#264579', primaryPressed: '#203968',
    primarySoft: '#E4EDFF', onPrimary: '#FFFFFF', primaryBorder: '#9CB2D4', primaryMuted: '#426197',
  } satisfies BrandAccentTokens,
  ultra: {
    primary: '#A3E3FA', primaryHover: '#C5F4FF', primaryPressed: '#80C8E4',
    primarySoft: '#172B44', onPrimary: '#071321', primaryBorder: '#78A9C1', primaryMuted: '#BBE9FA',
  } satisfies BrandAccentTokens,
  liquid: {
    primary: '#134A9C', primaryHover: '#053D8B', primaryPressed: '#00357F',
    primarySoft: '#E0EAFB', onPrimary: '#F9FBFE', primaryBorder: '#93B3E4', primaryMuted: '#3761A3',
  } satisfies BrandAccentTokens,
  air: {
    primary: '#0A62BC', primaryHover: '#0957A8', primaryPressed: '#084D96',
    primarySoft: '#D6EEFC', onPrimary: '#FAFEFF', primaryBorder: '#5FAEE6', primaryMuted: '#1E6FB8',
  } satisfies BrandAccentTokens,
  airNight: {
    primary: '#7DEBD2', primaryHover: '#96F2DD', primaryPressed: '#5FD6BC',
    primarySoft: '#124459', onPrimary: '#04203E', primaryBorder: '#3FA79C', primaryMuted: '#A6F5E2',
  } satisfies BrandAccentTokens,
  rose: {
    primary: '#972954', primaryHover: '#871C48', primaryPressed: '#7D1140',
    primarySoft: '#F9E3E8', onPrimary: '#FFF9FB', primaryBorder: '#DE9BAE', primaryMuted: '#A44C69',
  } satisfies BrandAccentTokens,
} as const;

/** Ekranın dokusu: her temanın kendine ait tek ayrıntısı. `ghost`, sönük LCD hücreleridir. */
export type ScreenTextureKind = 'none' | 'ghost' | 'scan' | 'dots' | 'grid' | 'grain' | 'satin';

/** Anlam renklerinin yazı hâli. Dolgu, simge ve çizgiler kendi renginde kalır; aynı renk yazı olunca her zeminde 4,5:1 okunur. */
export interface TextTones {
  primary: string;
  success: string;
  warning: string;
  danger: string;
  violet: string;
}

/** Açık temaların ortak yazı tonları; vurgu yazısı her temanın kendi rengidir. */
const LIGHT_TEXT = {
  primary: BRAND_ACCENT.light.primaryHover, success: '#136446', warning: '#80490A', danger: '#A62A3C', violet: '#5244A8',
} satisfies TextTones;

export interface Palette {
  mode: ThemeMode;
  label: string;
  shortTag: string;
  isDark: boolean;
  // Yüzey hiyerarşisi (Layer 0 -> Layer 5)
  bg: string;
  bgSecondary: string;
  surface: string;
  surfaceAlt: string;
  surfaceSecondary: string;
  surfaceElevated: string;
  surfaceInteractive: string;
  surfacePressed: string;
  // Çerçeve ve ayırıcılar
  borderSubtle: string;
  divider: string;
  bevelLight: string;
  bevelDark: string;
  bevelOutline: string;
  glowSoft: string;
  // Tipografi hiyerarşisi
  ink: string;
  inkMuted: string;
  inkSubtle: string;
  // Yapılandırılmış marka aksanı + geriye dönük uyumlu kısa yollar
  brand: BrandAccentTokens;
  primary: string;
  primarySoft: string;
  primaryText: string;
  // Sakin, doğal anlamsal renkler
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  violet: string;
  violetSoft: string;
  /** Yukarıdaki renkler yazı olarak kullanılınca. */
  text: TextTones;
  // Ultra hafif doku katmanı ve modal arka plan örtüsü
  crtLine: string;
  scrim: string;
  /** Kadranın ve geri sayımın ekranı: gövdeden ayrı, temanın kendi ışığıyla yanar. */
  display: { face: string; ink: string; idle: string; glow: string; texture: ScreenTextureKind };
  /** Cam görünümde yüzeylerin arkasında duran üç ışık. */
  ambient: readonly [string, string, string];
  /** Gölge ve oyuk rengi, "kırmızı, yeşil, mavi". Nötr siyah yerine temanın koyusu. */
  shade: string;
}

const HARDWARE_PALETTES = {
  klasik: {
    mode: 'klasik',
    label: 'Fildişi Açık',
    shortTag: 'AÇIK',
    isDark: false,
    bg: '#EAE7DF',
    bgSecondary: '#DDDAD1',
    surface: '#FAF9F6',
    surfaceAlt: '#E6E3DA',
    surfaceSecondary: '#F1EFEA',
    surfaceElevated: '#FEFEFC',
    surfaceInteractive: '#DFDBD1',
    surfacePressed: '#DAD6CB',
    borderSubtle: '#CECABF',
    divider: '#DBD8CF',
    bevelLight: '#FFFEFE',
    bevelDark: '#BFBAAE',
    bevelOutline: '#BCB7AB',
    glowSoft: 'rgba(44, 92, 230, 0.08)',
    ink: '#211E16',
    inkMuted: '#4C4940',
    inkSubtle: '#5D5950',
    brand: BRAND_ACCENT.light,
    primary: BRAND_ACCENT.light.primary,
    primarySoft: BRAND_ACCENT.light.primarySoft,
    primaryText: BRAND_ACCENT.light.onPrimary,
    success: '#1B7F5A',
    successSoft: '#DFF2EA',
    warning: '#A66312',
    warningSoft: '#F7EBD6',
    danger: '#C4384B',
    dangerSoft: '#F9DFE3',
    violet: '#5D4EB5',
    violetSoft: '#ECE9FA',
    text: LIGHT_TEXT,
    crtLine: 'rgba(26, 29, 33, 0.015)',
    scrim: 'rgba(26, 29, 33, 0.44)',
    display: { face: '#D3D5C7', ink: '#1F2417', idle: '#1F2417', glow: 'transparent', texture: 'ghost' },
    ambient: ['#CFE0FC', '#FDDDB6', '#DFE7F5'], shade: '58, 48, 26',
  },
  bios: {
    mode: 'bios',
    label: 'Grafit Gece',
    shortTag: 'GRAFİT',
    isDark: true,
    bg: '#0C0F13',
    bgSecondary: '#070A0E',
    surface: '#1A1E23',
    surfaceAlt: '#14171D',
    surfaceSecondary: '#22262C',
    surfaceElevated: '#2A2F35',
    surfaceInteractive: '#343A41',
    surfacePressed: '#2F353C',
    borderSubtle: '#363C43',
    divider: '#292E34',
    bevelLight: '#4D535C',
    bevelDark: '#020204',
    bevelOutline: '#3D434B',
    glowSoft: 'rgba(99, 140, 244, 0.10)',
    ink: '#EEF0F4',
    inkMuted: '#B5B9BF',
    inkSubtle: '#A1A6AC',
    brand: BRAND_ACCENT.dark,
    primary: BRAND_ACCENT.dark.primary,
    primarySoft: BRAND_ACCENT.dark.primarySoft,
    primaryText: BRAND_ACCENT.dark.onPrimary,
    success: '#4CC38A',
    successSoft: '#172E24',
    warning: '#E2AC54',
    warningSoft: '#302719',
    danger: '#E46E7B',
    dangerSoft: '#341D22',
    violet: '#9A8FF0',
    violetSoft: '#24223A',
    text: { primary: BRAND_ACCENT.dark.primaryMuted, success: '#4CC38A', warning: '#E2AC54', danger: '#EC949E', violet: '#ABA2F3' },
    crtLine: 'rgba(240, 240, 236, 0.014)',
    scrim: 'rgba(6, 7, 9, 0.72)',
    display: { face: '#040810', ink: '#E1ECFF', idle: '#E1ECFF', glow: 'rgba(99, 140, 244, 0.42)', texture: 'none' },
    ambient: ['#19356B', '#2C1D43', '#02343E'], shade: '0, 3, 10',
  },
  amber: {
    mode: 'amber',
    label: 'Obsidyen Kehribar',
    shortTag: 'KEHRİBAR',
    isDark: true,
    bg: '#150D09',
    bgSecondary: '#0F0805',
    surface: '#251B15',
    surfaceAlt: '#1E150F',
    surfaceSecondary: '#2E231D',
    surfaceElevated: '#382B24',
    surfaceInteractive: '#44362E',
    surfacePressed: '#3E3129',
    borderSubtle: '#46382F',
    divider: '#362A23',
    bevelLight: '#5F4F46',
    bevelDark: '#040201',
    bevelOutline: '#4E3F36',
    glowSoft: 'rgba(229, 169, 59, 0.10)',
    ink: '#F5EFEB',
    inkMuted: '#C2B6B0',
    inkSubtle: '#AFA29B',
    brand: BRAND_ACCENT.amber,
    primary: BRAND_ACCENT.amber.primary,
    primarySoft: BRAND_ACCENT.amber.primarySoft,
    primaryText: BRAND_ACCENT.amber.onPrimary,
    success: '#55C48F',
    successSoft: '#192D23',
    warning: '#E5A93B',
    warningSoft: '#2E2516',
    danger: '#E6737F',
    dangerSoft: '#351D21',
    violet: '#A99CE8',
    violetSoft: '#262339',
    text: { primary: BRAND_ACCENT.amber.primary, success: '#55C48F', warning: '#E5A93B', danger: '#EC949E', violet: '#ADA1E9' },
    crtLine: 'rgba(242, 239, 233, 0.014)',
    scrim: 'rgba(8, 7, 6, 0.74)',
    display: { face: '#0D0704', ink: '#FACC83', idle: '#FACC83', glow: 'rgba(229, 169, 59, 0.40)', texture: 'scan' },
    ambient: ['#613201', '#4F1A16', '#433302'], shade: '8, 3, 0',
  },
  sage: {
    mode: 'sage',
    label: 'Stüdyo Adaçayı',
    shortTag: 'ADAÇAYI',
    isDark: true,
    bg: '#09110D',
    bgSecondary: '#050B08',
    surface: '#15201A',
    surfaceAlt: '#101A14',
    surfaceSecondary: '#1D2923',
    surfaceElevated: '#25322B',
    surfaceInteractive: '#2F3D35',
    surfacePressed: '#2A3830',
    borderSubtle: '#303F37',
    divider: '#24312A',
    bevelLight: '#47574E',
    bevelDark: '#010302',
    bevelOutline: '#37463E',
    glowSoft: 'rgba(92, 196, 154, 0.10)',
    ink: '#EBF2EE',
    inkMuted: '#B1BCB6',
    inkSubtle: '#9CA9A2',
    brand: BRAND_ACCENT.sage,
    primary: BRAND_ACCENT.sage.primary,
    primarySoft: BRAND_ACCENT.sage.primarySoft,
    primaryText: BRAND_ACCENT.sage.onPrimary,
    success: '#5CC49A',
    successSoft: '#172C23',
    warning: '#E2B45A',
    warningSoft: '#2F2718',
    danger: '#E57582',
    dangerSoft: '#341E22',
    violet: '#9F96EB',
    violetSoft: '#23233A',
    text: { primary: BRAND_ACCENT.sage.primary, success: '#5CC49A', warning: '#E2B45A', danger: '#EC949E', violet: '#ABA3ED' },
    crtLine: 'rgba(238, 242, 240, 0.014)',
    scrim: 'rgba(6, 9, 8, 0.74)',
    display: { face: '#020B06', ink: '#B2F3CB', idle: '#B2F3CB', glow: 'rgba(92, 196, 154, 0.38)', texture: 'dots' },
    ambient: ['#014933', '#02353A', '#293C12'], shade: '0, 7, 3',
  },
} satisfies Record<'klasik' | 'bios' | 'amber' | 'sage', Palette>;

export const PALETTES: Record<ThemeMode, Palette> = {
  ...HARDWARE_PALETTES,
  lilac: {
    ...HARDWARE_PALETTES.klasik,
    mode: 'lilac', label: 'Leylak Bulutu', shortTag: 'LEYLAK',
    bg: '#EAE4F5', bgSecondary: '#DED6EB', surface: '#FAF8FF', surfaceAlt: '#E6DFF2',
    surfaceSecondary: '#F2EDFA', surfaceElevated: '#FCFAFF', surfaceInteractive: '#E0D7EE',
    surfacePressed: '#DAD1EA', borderSubtle: '#CEC5DE', divider: '#DCD4E8',
    bevelLight: '#FEFEFF', bevelDark: '#C0B5D1', bevelOutline: '#BCB2CD',
    glowSoft: 'rgba(104, 67, 152, 0.10)', ink: '#211A2C', inkMuted: '#4D4459', inkSubtle: '#5D556A',
    brand: BRAND_ACCENT.lilac, primary: BRAND_ACCENT.lilac.primary,
    primarySoft: BRAND_ACCENT.lilac.primarySoft, primaryText: BRAND_ACCENT.lilac.onPrimary,
    text: { ...LIGHT_TEXT, primary: BRAND_ACCENT.lilac.primary, danger: '#A02839' },
    crtLine: 'rgba(39, 28, 52, 0.015)', scrim: 'rgba(39, 28, 52, 0.44)',
    display: { face: '#D5CDE6', ink: '#2B1746', idle: '#2B1746', glow: 'transparent', texture: 'grid' },
    ambient: ['#D9C6FE', '#FFCDE8', '#C9E0FE'], shade: '48, 28, 78',
  },
  peach: {
    ...HARDWARE_PALETTES.klasik,
    mode: 'peach', label: 'Şeftali Kremi', shortTag: 'ŞEFTALİ',
    bg: '#F5E3D8', bgSecondary: '#EBD5C8', surface: '#FFF7F3', surfaceAlt: '#F2DFD3',
    surfaceSecondary: '#FAEDE4', surfaceElevated: '#FFFBF8', surfaceInteractive: '#EED7C8',
    surfacePressed: '#E9D1C1', borderSubtle: '#DDC4B4', divider: '#E8D4C7',
    bevelLight: '#FFFEFE', bevelDark: '#D0B4A2', bevelOutline: '#CDB19F',
    glowSoft: 'rgba(148, 70, 56, 0.09)', ink: '#2B190D', inkMuted: '#594436', inkSubtle: '#6A5446',
    brand: BRAND_ACCENT.peach, primary: BRAND_ACCENT.peach.primary,
    primarySoft: BRAND_ACCENT.peach.primarySoft, primaryText: BRAND_ACCENT.peach.onPrimary,
    text: { ...LIGHT_TEXT, primary: BRAND_ACCENT.peach.primary },
    crtLine: 'rgba(49, 33, 28, 0.012)', scrim: 'rgba(49, 33, 28, 0.43)',
    display: { face: '#EDD8C3', ink: '#421D0F', idle: '#421D0F', glow: 'transparent', texture: 'grain' },
    ambient: ['#FFCEBD', '#FEE5B3', '#FCD0E3'], shade: '88, 44, 20',
  },
  rose: {
    ...HARDWARE_PALETTES.klasik,
    mode: 'rose', label: 'Pudra Pembe', shortTag: 'PUDRA',
    bg: '#F4E1E8', bgSecondary: '#EAD3DB', surface: '#FFF7F9', surfaceAlt: '#F1DDE4',
    surfaceSecondary: '#F9EBF0', surfaceElevated: '#FFFAFC', surfaceInteractive: '#EDD4DD',
    surfacePressed: '#E9CED8', borderSubtle: '#DDC1CB', divider: '#E8D1D9',
    bevelLight: '#FEFEFE', bevelDark: '#D0B1BC', bevelOutline: '#CCAEB9',
    glowSoft: 'rgba(148, 63, 96, 0.09)', ink: '#2B171F', inkMuted: '#58424A', inkSubtle: '#69525B',
    brand: BRAND_ACCENT.rose, primary: BRAND_ACCENT.rose.primary,
    primarySoft: BRAND_ACCENT.rose.primarySoft, primaryText: BRAND_ACCENT.rose.onPrimary,
    text: { ...LIGHT_TEXT, primary: BRAND_ACCENT.rose.primary },
    crtLine: 'rgba(64, 42, 52, 0.012)', scrim: 'rgba(64, 42, 52, 0.43)',
    display: { face: '#E9D1DC', ink: '#451627', idle: '#451627', glow: 'transparent', texture: 'satin' },
    ambient: ['#FFC5DA', '#FFDCCD', '#E5D6F9'], shade: '88, 26, 48',
  },
  liquid: {
    ...HARDWARE_PALETTES.klasik,
    mode: 'liquid', label: 'Kristal', shortTag: 'KRİSTAL',
    bg: '#DDE9F4', bgSecondary: '#CDDCEA', surface: '#F5FAFF', surfaceAlt: '#D8E5F1',
    surfaceSecondary: '#E8F1F9', surfaceElevated: '#FDFEFF', surfaceInteractive: '#CEDEED',
    surfacePressed: '#C7D9E9', borderSubtle: '#BBCCDD', divider: '#CCDAE7',
    bevelLight: '#FEFEFE', bevelDark: '#A9BDD0', bevelOutline: '#A6BACC',
    glowSoft: 'rgba(69, 119, 192, 0.12)', ink: '#101F36', inkMuted: '#21344D', inkSubtle: '#25364D',
    brand: BRAND_ACCENT.liquid, primary: BRAND_ACCENT.liquid.primary,
    primarySoft: BRAND_ACCENT.liquid.primarySoft, primaryText: BRAND_ACCENT.liquid.onPrimary,
    text: { ...LIGHT_TEXT, primary: BRAND_ACCENT.liquid.primary },
    crtLine: 'transparent', scrim: 'rgba(23, 40, 68, 0.29)',
    display: { face: '#C5DAEA', ink: '#0A2140', idle: '#0A2140', glow: 'transparent', texture: 'none' },
    ambient: ['#B2DFFA', '#BCECEB', '#DAD6FA'], shade: '20, 46, 84',
  },
  'ultra-liquid': {
    ...HARDWARE_PALETTES.bios,
    mode: 'ultra-liquid', label: 'Ultra Liquid Glass · Koyu', shortTag: 'ULTRA CAM', isDark: true,
    bg: '#05060A', bgSecondary: '#0F192B', surface: '#172337', surfaceAlt: '#182438',
    surfaceSecondary: '#1C2A42', surfaceElevated: '#23314A', surfaceInteractive: '#273E56',
    surfacePressed: '#294861', borderSubtle: '#607B96', divider: '#48627D',
    bevelLight: '#ACC5DA', bevelDark: '#13263C', bevelOutline: '#7496B5',
    glowSoft: 'rgba(140,208,252,.18)', ink: '#F5FAFF', inkMuted: '#E0ECFC', inkSubtle: '#C6D8F1',
    brand: BRAND_ACCENT.ultra, primary: BRAND_ACCENT.ultra.primary,
    primarySoft: BRAND_ACCENT.ultra.primarySoft, primaryText: BRAND_ACCENT.ultra.onPrimary,
    success: '#99F1CE', successSoft: '#153A34', warning: '#FFDB98', warningSoft: '#3A2C20',
    danger: '#FFB7C7', dangerSoft: '#432438', violet: '#D7BEFF', violetSoft: '#30254A',
    text: { primary: BRAND_ACCENT.ultra.primary, success: '#99F1CE', warning: '#FFDB98', danger: '#FFBECC', violet: '#DAC4FF' },
    crtLine: 'transparent', scrim: 'rgba(3,6,15,.78)',
    display: { face: 'rgba(8, 14, 32, 0.46)', ink: '#F5FAFF', idle: '#BFD6F2', glow: 'rgba(140, 214, 255, 0.45)', texture: 'none' },
    ambient: ['#3B46A8', '#1F7C9C', '#7A3FA6'], shade: '0, 4, 16',
  },
  'ultra-liquid-light': {
    ...HARDWARE_PALETTES.klasik,
    mode: 'ultra-liquid-light', label: 'Ultra Liquid Glass · Açık', shortTag: 'ULTRA CAM', isDark: false,
    bg: '#EDF4FC', bgSecondary: '#DFEAF8', surface: '#F6FAFF', surfaceAlt: '#E8F0FB',
    surfaceSecondary: '#EAF2FE', surfaceElevated: '#F8FBFF', surfaceInteractive: '#DEEAF9',
    surfacePressed: '#D8E5F7', borderSubtle: '#AABEDB', divider: '#C9D8ED',
    bevelLight: '#FFFFFF', bevelDark: '#A7BBD7', bevelOutline: '#8BA6CD',
    glowSoft: 'rgba(90,139,211,.16)', ink: '#14233D', inkMuted: '#364764', inkSubtle: '#394A67',
    brand: BRAND_ACCENT.ultraLight, primary: BRAND_ACCENT.ultraLight.primary,
    primarySoft: BRAND_ACCENT.ultraLight.primarySoft, primaryText: BRAND_ACCENT.ultraLight.onPrimary,
    text: { primary: BRAND_ACCENT.ultraLight.primary, success: '#115E41', warning: '#7B4609', danger: '#9B2637', violet: '#5244A8' },
    crtLine: 'transparent', scrim: 'rgba(32,49,82,.38)',
    display: { face: 'rgba(196, 213, 238, 0.55)', ink: '#14233D', idle: '#3C5680', glow: 'transparent', texture: 'none' },
    ambient: ['#B9C6FA', '#A9E2F0', '#E0C8F6'], shade: '28, 52, 96',
  },
  'open-air': {
    ...HARDWARE_PALETTES.klasik,
    mode: 'open-air', label: 'Açık Hava', shortTag: 'AÇIK HAVA', isDark: false,
    bg: '#A9DDF9', bgSecondary: '#CDEAF9', surface: '#F8FDFF', surfaceAlt: '#E2F4FD',
    surfaceSecondary: '#EBF7FE', surfaceElevated: '#FCFEFF', surfaceInteractive: '#CFE9F8',
    surfacePressed: '#C6E4F6', borderSubtle: '#8ABDDD', divider: '#B4D7EA',
    bevelLight: '#FFFFFF', bevelDark: '#6FA6CB', bevelOutline: '#7FB4D8',
    glowSoft: 'rgba(24, 136, 214, .16)', ink: '#06284A', inkMuted: '#0C3357', inkSubtle: '#103A60',
    brand: BRAND_ACCENT.air, primary: BRAND_ACCENT.air.primary,
    primarySoft: BRAND_ACCENT.air.primarySoft, primaryText: BRAND_ACCENT.air.onPrimary,
    success: '#26700F', successSoft: '#E1F6CE', warning: '#824806', warningSoft: '#FFEFC9',
    danger: '#B51F34', dangerSoft: '#FFE2E5', violet: '#5C3AB8', violetSoft: '#EBE5FC',
    text: { primary: '#083F7E', success: '#174B08', warning: '#643700', danger: '#861122', violet: '#462B9C' },
    crtLine: 'transparent', scrim: 'rgba(5, 66, 118, .42)',
    display: { face: 'rgba(214, 240, 252, 0.72)', ink: '#06284A', idle: '#2C6C9C', glow: 'transparent', texture: 'none' },
    ambient: ['#8FD3F9', '#BFE8FC', '#DDF6FE'], shade: '6, 62, 116',
  },
  'open-air-night': {
    ...HARDWARE_PALETTES.bios,
    mode: 'open-air-night', label: 'Açık Hava · Gece', shortTag: 'AÇIK HAVA', isDark: true,
    bg: '#0B2147', bgSecondary: '#071A3A', surface: '#103359', surfaceAlt: '#0E2D51',
    surfaceSecondary: '#12375F', surfaceElevated: '#173F6B', surfaceInteractive: '#1F4F7E',
    surfacePressed: '#1C4975', borderSubtle: '#4F86AE', divider: '#33658E',
    bevelLight: '#BFE6FA', bevelDark: '#041230', bevelOutline: '#5E95BC',
    glowSoft: 'rgba(110, 255, 226, .16)', ink: '#F2FAFF', inkMuted: '#D3E8F7', inkSubtle: '#C2DDEF',
    brand: BRAND_ACCENT.airNight, primary: BRAND_ACCENT.airNight.primary,
    primarySoft: BRAND_ACCENT.airNight.primarySoft, primaryText: BRAND_ACCENT.airNight.onPrimary,
    success: '#B4F07A', successSoft: '#23503A', warning: '#FFD37A', warningSoft: '#4A3D2A',
    danger: '#FFB3BF', dangerSoft: '#4C2A44', violet: '#D3C2FF', violetSoft: '#352F63',
    text: { primary: BRAND_ACCENT.airNight.primaryMuted, success: '#B4F07A', warning: '#FFD98C', danger: '#FFC2CB', violet: '#D8C9FF' },
    crtLine: 'transparent', scrim: 'rgba(2, 12, 34, .68)',
    display: { face: 'rgba(8, 30, 66, 0.52)', ink: '#F2FAFF', idle: '#9CCBE6', glow: 'transparent', texture: 'none' },
    ambient: ['#12507A', '#0F5F70', '#1B3F86'], shade: '1, 10, 34',
  },
};

const UI_SANS_REGULAR =
  Platform.select({
    ios: 'System',
    android: 'sans-serif',
    default: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  }) ?? 'System';

const UI_SANS_MEDIUM =
  Platform.select({
    ios: 'System',
    android: 'sans-serif-medium',
    default: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  }) ?? 'System';

/** Kendi yazı tipi inene kadar tarayıcının yazacağı yedek. Rakamlar yedekte de eş genişliktedir, satır zıplamaz. */
const UI_MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Roboto Mono", monospace';
/**
 * Web'de her yazı türü bir değişkendir: Açık Hava kendi yazısını `--butino-face-…` ile verir, öbür temalarda
 * değişken boştur ve yazı değişmez. Telefonda yazı tipi sabittir.
 */
const webFace = (role: 'title' | 'digits' | 'text' | 'strong' | 'ui', face: string, fallback?: string) =>
  (Platform.OS === 'web' ? `var(--butino-face-${role}, ${fallback ? `${face}, ${fallback}` : face})` : face);

export const FONTS = {
  displayBold: webFace('title', 'PixelifySans_700Bold', UI_SANS_REGULAR),
  ui: webFace('ui', UI_SANS_REGULAR),
  uiMedium: webFace('ui', UI_SANS_MEDIUM),
  uiSemiBold: webFace('ui', UI_SANS_MEDIUM),
  uiBold: webFace('ui', UI_SANS_REGULAR),
  mono: webFace('text', 'IBMPlexMono_400Regular', UI_MONO),
  monoMedium: webFace('text', 'IBMPlexMono_500Medium', UI_MONO),
  monoSemiBold: webFace('strong', 'IBMPlexMono_600SemiBold', UI_MONO),
  monoBold: webFace('strong', 'IBMPlexMono_700Bold', UI_MONO),
  numeric: webFace('digits', 'IBMPlexMono_600SemiBold', UI_MONO),
  numericBold: webFace('digits', 'IBMPlexMono_700Bold', UI_MONO),
} as const;

export const NUMERIC_TEXT_STYLE: Pick<TextStyle, 'fontVariant'> = {
  fontVariant: ['tabular-nums'],
};

export const TYPE_SCALE = {
  caption: { fontSize: 11, lineHeight: 15 },
  meta: { fontSize: 12, lineHeight: 16 },
  body: { fontSize: 13, lineHeight: 19 },
  label: { fontSize: 13, lineHeight: 17 },
  title: { fontSize: 16, lineHeight: 21 },
  heading: { fontSize: 21, lineHeight: 25 },
  stat: { fontSize: 24, lineHeight: 28 },
  clock: { fontSize: 48, lineHeight: 54 },
} as const;

/** Minimum interactive target; glyphs remain intentionally smaller. */
export const MIN_TOUCH_TARGET = 44;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

const CORNERS = { sm: 6, md: 10, lg: 14 } as const;

/**
 * Köşeler. Web'de yüzey türüne göre değişir (mat, cam, Ultra): değerler `SURFACE_CSS` içindeki
 * değişkenlerden gelir ve bütün ekranlar birlikte yuvarlanır. Telefonda ölçüler sabittir.
 * Web değeri metindir; üzerine sayı eklenmez, `insetRadius` kullanılır.
 */
export const RADIUS = Platform.select({
  web: {
    sm: `var(--butino-r-sm, ${CORNERS.sm}px)`,
    md: `var(--butino-r-md, ${CORNERS.md}px)`,
    lg: `var(--butino-r-lg, ${CORNERS.lg}px)`,
  } as unknown as Record<keyof typeof CORNERS, number>,
  default: CORNERS as Record<keyof typeof CORNERS, number>,
});

/**
 * Tek işaretlik küçük tuşların (kapat, önceki, takvim günü) ve küçük kutuların köşesi. `rest` verilen temalardaki
 * ölçüdür; Açık Hava'da tuşlar su damlası gibi yuvarlak, kutular kabarcık gibi yumuşaktır (yalnız web).
 */
export function airRadius(part: 'key' | 'box', rest?: number): number {
  const usual = rest ?? CORNERS.sm;
  if (Platform.OS !== 'web') return usual;
  const own = rest === undefined ? `var(--butino-r-sm, ${CORNERS.sm}px)` : `${rest}px`;
  return `var(--butino-air-${part}, ${own})` as unknown as number;
}

/** Alttan açılan sayfanın üst köşeleri: kartlardan bir adım yuvarlak. */
export const SHEET_RADIUS: number = Platform.OS === 'web'
  ? `calc(var(--butino-r-lg, ${CORNERS.lg}px) + 6px)` as unknown as number
  : CORNERS.lg + 6;

/** İç içe duran yüzeyin köşesi: dıştakinden aradaki boşluk kadar küçük. */
export function insetRadius(size: keyof typeof CORNERS, gap: number): number {
  return Platform.OS === 'web'
    ? `max(3px, calc(var(--butino-r-${size}, ${CORNERS[size]}px) - ${gap}px))` as unknown as number
    : Math.max(3, CORNERS[size] - gap);
}

/**
 * Konsol etiketlerinin açık harf aralığı. Açık Hava kendi yazısını sıkıştırmadan yazar; orada aralık kalkar (yalnız web).
 */
export function tracking(px: number): number {
  return Platform.OS === 'web' ? `var(--butino-track, ${px}px)` as unknown as number : px;
}

export interface ShadowPresets {
  card: ViewStyle;
  elevated: ViewStyle;
  floating: ViewStyle;
}

function createShadow(
  ios: Pick<ViewStyle, 'shadowColor' | 'shadowOffset' | 'shadowOpacity' | 'shadowRadius'>,
  androidElevation: number,
  webBoxShadow: string
): ViewStyle {
  return (
    Platform.select<ViewStyle>({
      web: {
        boxShadow: webBoxShadow,
      },
      android: {
        elevation: androidElevation,
        shadowColor: ios.shadowColor,
      },
      default: {
        ...ios,
      },
    }) ?? {}
  );
}

/**
 * Grafit Premium & Sıcak Fildişi yüzeyler için abartısız, rafine derinlik katmanları.
 */
export const SHADOWS: ShadowPresets = {
  card: createShadow(
    {
      shadowColor: '#0B0D0F',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 3,
    },
    1,
    '0px 1px 3px rgba(11, 13, 15, 0.10)'
  ),
  elevated: createShadow(
    {
      shadowColor: '#0B0D0F',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.18,
      shadowRadius: 10,
    },
    4,
    '0px 4px 12px rgba(11, 13, 15, 0.18)'
  ),
  floating: createShadow(
    {
      shadowColor: '#060708',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.28,
      shadowRadius: 22,
    },
    8,
    '0px 12px 28px rgba(6, 7, 8, 0.28)'
  ),
};

/** Gölge siyah değildir; her tema kendi zemininin koyusuyla gölgelenir. */
function themeShadows({ shade, isDark }: Palette): ShadowPresets {
  const cast = (y: number, blur: number, spread: number, alpha: number, elevation: number) => createShadow({
    shadowColor: `rgb(${shade})`, shadowOffset: { width: 0, height: y }, shadowOpacity: alpha, shadowRadius: blur / 2,
  }, elevation, `0px ${y}px ${blur}px ${spread}px rgba(${shade}, ${alpha})`);
  return isDark ? {
    card: cast(2, 6, 0, 0.38, 2), elevated: cast(6, 16, -2, 0.5, 5), floating: cast(26, 50, -18, 0.9, 10),
  } : {
    card: cast(1, 3, 0, 0.09, 1), elevated: cast(5, 14, -4, 0.2, 3), floating: cast(26, 50, -20, 0.46, 6),
  };
}

export const THEME_SHADOWS = Object.fromEntries(
  Object.values(PALETTES).map((palette) => [palette.mode, themeShadows(palette)])
) as Record<ThemeMode, ShadowPresets>;
