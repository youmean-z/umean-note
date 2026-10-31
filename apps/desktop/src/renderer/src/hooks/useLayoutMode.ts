import { useCallback, useEffect, useState } from 'react';
import {
  focusShortcutLabel,
  readLayoutMode,
  splitShortcutLabel,
  writeLayoutMode,
  type LayoutMode,
} from '../lib/layoutMode';

export function useLayoutMode(enabled: boolean) {
  const [mode, setMode] = useState<LayoutMode>(readLayoutMode);

  useEffect(() => {
    if (enabled) {
      writeLayoutMode(mode);
    }
  }, [enabled, mode]);

  const exitToNormal = useCallback(() => {
    setMode('normal');
  }, []);

  const toggleFocus = useCallback(() => {
    if (!enabled) return;
    setMode((current) => (current === 'focus' ? 'normal' : 'focus'));
  }, [enabled]);

  const toggleSplit = useCallback(() => {
    if (!enabled) return;
    setMode((current) => (current === 'split' ? 'normal' : 'split'));
  }, [enabled]);

  const enterFocus = useCallback(() => {
    if (!enabled) return;
    setMode('focus');
  }, [enabled]);

  const enterSplit = useCallback(() => {
    if (!enabled) return;
    setMode('split');
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (event.key === 'Escape' && mode !== 'normal') {
        event.preventDefault();
        exitToNormal();
        return;
      }

      if (mod && event.shiftKey && key === 'f') {
        event.preventDefault();
        toggleFocus();
        return;
      }

      if (mod && !event.shiftKey && key === 'l') {
        event.preventDefault();
        toggleSplit();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, mode, exitToNormal, toggleFocus, toggleSplit]);

  const activeMode: LayoutMode = enabled ? mode : 'normal';

  return {
    mode: activeMode,
    isSpecial: activeMode !== 'normal',
    exitToNormal,
    toggleFocus,
    toggleSplit,
    enterFocus,
    enterSplit,
    focusShortcut: focusShortcutLabel(),
    splitShortcut: splitShortcutLabel(),
  };
}
