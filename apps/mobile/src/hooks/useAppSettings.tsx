import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Appearance, useColorScheme } from 'react-native';
import type { CodeHighlightSettings } from '@umean-note/shared';
import {
  CODE_HIGHLIGHT_KEY,
  defaultMobileCodeHighlight,
  parseMobileCodeHighlight,
  serializeMobileCodeHighlight,
} from '../lib/codeHighlightSettings';
import { getSetting, setSetting } from '../settingsStore';
import {
  colorsFor,
  isThemePref,
  resolveTheme,
  type ColorTokens,
  type ResolvedTheme,
  type ThemePref,
} from '../theme';

const THEME_KEY = 'theme';
const SYNC_URL_KEY = 'sync.serverUrl';
const SYNC_API_KEY = 'sync.apiKey';
const READ_ONLY_KEY = 'editor.readOnly';

type AppSettingsValue = {
  ready: boolean;
  themePref: ThemePref;
  resolved: ResolvedTheme;
  colors: ColorTokens;
  setThemePref: (pref: ThemePref) => void;
  syncServerUrl: string;
  setSyncServerUrl: (value: string) => void;
  syncApiKey: string;
  setSyncApiKey: (value: string) => void;
  codeHighlight: CodeHighlightSettings;
  setCodeHighlight: (settings: CodeHighlightSettings) => void;
  readOnly: boolean;
  setReadOnly: (value: boolean) => void;
};

const AppSettingsContext = createContext<AppSettingsValue | null>(null);

export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const systemDark = systemScheme === 'dark';

  const [ready, setReady] = useState(false);
  const [themePref, setThemePrefState] = useState<ThemePref>('system');
  const [syncServerUrl, setSyncServerUrlState] = useState('');
  const [syncApiKey, setSyncApiKeyState] = useState('');
  const [codeHighlight, setCodeHighlightState] = useState<CodeHighlightSettings>(
    () => defaultMobileCodeHighlight(),
  );
  const [readOnly, setReadOnlyState] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [themeRaw, urlRaw, keyRaw, highlightRaw, readOnlyRaw] = await Promise.all([
          getSetting(THEME_KEY),
          getSetting(SYNC_URL_KEY),
          getSetting(SYNC_API_KEY),
          getSetting(CODE_HIGHLIGHT_KEY),
          getSetting(READ_ONLY_KEY),
        ]);
        if (cancelled) {
          return;
        }
        if (isThemePref(themeRaw)) {
          setThemePrefState(themeRaw);
        }
        setSyncServerUrlState(urlRaw ?? '');
        setSyncApiKeyState(keyRaw ?? '');
        setCodeHighlightState(parseMobileCodeHighlight(highlightRaw));
        setReadOnlyState(readOnlyRaw === '1');
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const sub = Appearance.addChangeListener(() => {
      /* useColorScheme updates; force consumers via resolved memo */
    });
    return () => sub.remove();
  }, []);

  const setThemePref = useCallback((pref: ThemePref) => {
    setThemePrefState(pref);
    void setSetting(THEME_KEY, pref);
  }, []);

  const setSyncServerUrl = useCallback((value: string) => {
    setSyncServerUrlState(value);
    void setSetting(SYNC_URL_KEY, value);
  }, []);

  const setSyncApiKey = useCallback((value: string) => {
    setSyncApiKeyState(value);
    void setSetting(SYNC_API_KEY, value);
  }, []);

  const setCodeHighlight = useCallback((settings: CodeHighlightSettings) => {
    setCodeHighlightState(settings);
    void setSetting(CODE_HIGHLIGHT_KEY, serializeMobileCodeHighlight(settings));
  }, []);

  const setReadOnly = useCallback((value: boolean) => {
    setReadOnlyState(value);
    void setSetting(READ_ONLY_KEY, value ? '1' : '0');
  }, []);

  const resolved = resolveTheme(themePref, systemDark);
  const colors = colorsFor(resolved);

  const value = useMemo<AppSettingsValue>(
    () => ({
      ready,
      themePref,
      resolved,
      colors,
      setThemePref,
      syncServerUrl,
      setSyncServerUrl,
      syncApiKey,
      setSyncApiKey,
      codeHighlight,
      setCodeHighlight,
      readOnly,
      setReadOnly,
    }),
    [
      ready,
      themePref,
      resolved,
      colors,
      setThemePref,
      syncServerUrl,
      setSyncServerUrl,
      syncApiKey,
      setSyncApiKey,
      codeHighlight,
      setCodeHighlight,
      readOnly,
      setReadOnly,
    ],
  );

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export function useAppSettings(): AppSettingsValue {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    throw new Error('useAppSettings must be used within AppSettingsProvider');
  }
  return ctx;
}
