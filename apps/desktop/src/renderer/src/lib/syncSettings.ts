const SYNC_URL_KEY = 'umean-note.sync.serverUrl';
const SYNC_API_KEY = 'umean-note.sync.apiKey';

export type SyncSettings = {
  serverUrl: string;
  apiKey: string;
};

function readKey(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function writeKey(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore quota / private mode */
  }
}

export function readSyncSettings(): SyncSettings {
  return {
    serverUrl: readKey(SYNC_URL_KEY),
    apiKey: readKey(SYNC_API_KEY),
  };
}

export function writeSyncSettings(next: SyncSettings): void {
  writeKey(SYNC_URL_KEY, next.serverUrl.trim());
  writeKey(SYNC_API_KEY, next.apiKey);
}
