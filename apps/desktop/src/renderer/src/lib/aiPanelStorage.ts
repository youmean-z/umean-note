const AI_PANEL_KEY = 'umean-note.aiPanelCollapsed';

export function readAiPanelCollapsed(): boolean {
  try {
    return localStorage.getItem(AI_PANEL_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeAiPanelCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(AI_PANEL_KEY, collapsed ? '1' : '0');
  } catch {
    /* ignore quota / private mode */
  }
}

export function aiPanelShortcutLabel(): string {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
    ? '⌘J'
    : 'Ctrl+J';
}
