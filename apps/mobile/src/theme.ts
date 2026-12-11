export type ThemePref = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export type ColorTokens = {
  bg: string;
  panel: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  accentSoft: string;
  danger: string;
  paper: string;
  dangerBg: string;
};

export const THEME_ORDER: ThemePref[] = ['light', 'dark', 'system'];

export const THEME_LABEL: Record<ThemePref, string> = {
  light: '亮色',
  dark: '暗色',
  system: '跟随系统',
};

export const lightColors: ColorTokens = {
  bg: '#F6F4EF',
  panel: '#FFFCF7',
  ink: '#1C1917',
  muted: '#78716C',
  line: '#E7E5E4',
  accent: '#0F766E',
  accentSoft: '#CCFBF1',
  danger: '#B91C1C',
  paper: '#FFFFFF',
  dangerBg: '#FEE2E2',
};

export const darkColors: ColorTokens = {
  bg: '#0F172A',
  panel: '#1E293B',
  ink: '#E2E8F0',
  muted: '#94A3B8',
  line: '#334155',
  accent: '#14B8A6',
  accentSoft: '#134E4A',
  danger: '#FECACA',
  paper: '#1E293B',
  dangerBg: '#7F1D1D',
};

/** Default light palette for modules that still import a static snapshot. */
export const colors = lightColors;

export function isThemePref(value: string | null | undefined): value is ThemePref {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function resolveTheme(pref: ThemePref, systemDark: boolean): ResolvedTheme {
  if (pref === 'system') {
    return systemDark ? 'dark' : 'light';
  }
  return pref;
}

export function colorsFor(resolved: ResolvedTheme): ColorTokens {
  return resolved === 'dark' ? darkColors : lightColors;
}
