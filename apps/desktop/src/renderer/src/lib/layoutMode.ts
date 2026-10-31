export type LayoutMode = 'normal' | 'focus' | 'split';

const LAYOUT_MODE_KEY = 'umean-note.layoutMode';

export function isLayoutMode(value: string | null): value is LayoutMode {
  return value === 'normal' || value === 'focus' || value === 'split';
}

export function readLayoutMode(): LayoutMode {
  try {
    const stored = localStorage.getItem(LAYOUT_MODE_KEY);
    return isLayoutMode(stored) ? stored : 'normal';
  } catch {
    return 'normal';
  }
}

export function writeLayoutMode(mode: LayoutMode): void {
  try {
    localStorage.setItem(LAYOUT_MODE_KEY, mode);
  } catch {
    /* ignore quota / private mode */
  }
}

export function focusShortcutLabel(): string {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
    ? '⌘⇧F'
    : 'Ctrl+Shift+F';
}

export function splitShortcutLabel(): string {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
    ? '⌘L'
    : 'Ctrl+L';
}
