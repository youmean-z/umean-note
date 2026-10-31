import { useCallback, useEffect, useState } from 'react';
import {
  applyTheme,
  nextThemePref,
  readThemePref,
  writeThemePref,
  type ThemePref,
} from '../lib/theme';

export function useAppTheme() {
  const [pref, setPref] = useState<ThemePref>(readThemePref);

  const cycle = useCallback(() => {
    setPref((current) => nextThemePref(current));
  }, []);

  useEffect(() => {
    applyTheme(pref);
    writeThemePref(pref);
    if (pref !== 'system') {
      return;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [pref]);

  return { pref, cycle };
}
