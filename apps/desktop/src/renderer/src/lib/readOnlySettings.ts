const READ_ONLY_KEY = 'umean-note.readOnly';

export function readReadOnly(): boolean {
  try {
    return localStorage.getItem(READ_ONLY_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeReadOnly(value: boolean): void {
  localStorage.setItem(READ_ONLY_KEY, value ? '1' : '0');
}
