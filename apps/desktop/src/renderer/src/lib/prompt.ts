export function renameWithPrompt(current: string, label: string): string | null {
  const next = window.prompt(label, current)?.trim();
  return next ? next : null;
}
