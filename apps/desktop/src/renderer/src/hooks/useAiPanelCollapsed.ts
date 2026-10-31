import { useCallback, useEffect, useState } from 'react';
import {
  aiPanelShortcutLabel,
  readAiPanelCollapsed,
  writeAiPanelCollapsed,
} from '../lib/aiPanelStorage';

/** Narrow AI rail in normal layout. ⌘L is owned by layout split mode. */
export function useAiPanelCollapsed(enabled: boolean) {
  const [collapsed, setCollapsed] = useState(readAiPanelCollapsed);
  const shortcut = aiPanelShortcutLabel();

  const toggle = useCallback(() => {
    if (!enabled) return;
    setCollapsed((value) => !value);
  }, [enabled]);

  const open = useCallback(() => {
    setCollapsed(false);
  }, []);

  const close = useCallback(() => {
    setCollapsed(true);
  }, []);

  useEffect(() => {
    writeAiPanelCollapsed(collapsed);
  }, [collapsed]);

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'j') {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, toggle]);

  return { collapsed, toggle, open, close, shortcut };
}
