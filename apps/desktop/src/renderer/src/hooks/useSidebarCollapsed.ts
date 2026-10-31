import { useCallback, useEffect, useState } from 'react';
import {
  readSidebarCollapsed,
  sidebarShortcutLabel,
  writeSidebarCollapsed,
} from '../lib/sidebarStorage';

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(readSidebarCollapsed);
  const shortcut = sidebarShortcutLabel();

  const toggle = useCallback(() => {
    setCollapsed((value) => !value);
  }, []);

  const open = useCallback(() => {
    setCollapsed(false);
  }, []);

  const close = useCallback(() => {
    setCollapsed(true);
  }, []);

  useEffect(() => {
    writeSidebarCollapsed(collapsed);
  }, [collapsed]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === '\\') {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggle]);

  return { collapsed, toggle, open, close, shortcut };
}
