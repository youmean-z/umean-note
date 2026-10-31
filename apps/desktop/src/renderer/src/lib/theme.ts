export type ThemePref = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_KEY = 'umean-note.theme';
export const THEME_ORDER: ThemePref[] = ['light', 'dark', 'system'];

const THEME_LABEL: Record<ThemePref, string> = {
  light: '亮色',
  dark: '暗色',
  system: '跟随系统',
};

export function isThemePref(value: string | null): value is ThemePref {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function readThemePref(): ThemePref {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return isThemePref(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

export function writeThemePref(pref: ThemePref): void {
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {
    /* ignore quota / private mode */
  }
}

export function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveTheme(pref: ThemePref): ResolvedTheme {
  if (pref === 'system') {
    return systemPrefersDark() ? 'dark' : 'light';
  }
  return pref;
}

export function applyTheme(pref: ThemePref): ResolvedTheme {
  const resolved = resolveTheme(pref);
  document.documentElement.dataset.theme = resolved;
  return resolved;
}

export function nextThemePref(pref: ThemePref): ThemePref {
  const index = THEME_ORDER.indexOf(pref);
  return THEME_ORDER[(index + 1) % THEME_ORDER.length]!;
}

export function themePrefLabel(pref: ThemePref): string {
  return THEME_LABEL[pref];
}

export function themeToggleTitle(pref: ThemePref): string {
  const resolved = resolveTheme(pref);
  const resolvedLabel = THEME_LABEL[resolved];
  const nextLabel = THEME_LABEL[nextThemePref(pref)];
  if (pref === 'system') {
    return `主题：跟随系统（当前${resolvedLabel}），点击切换为${nextLabel}`;
  }
  return `主题：${THEME_LABEL[pref]}，点击切换为${nextLabel}`;
}
