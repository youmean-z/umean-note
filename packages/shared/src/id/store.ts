import { isDeviceId } from './encode.js';

export type IdGeneratorState = {
  /** Currently issuing worker id. */
  active: number | null;
  /** Spare worker ids for large clock rollback / refill. */
  reserve: number[];
  /** Last issued timestamp (seconds from year 0). */
  lastTimestamp: number;
  /** Last issued sequence within lastTimestamp. */
  lastSequence: number;
  /** Retired ids waiting to be reported to the server. */
  pendingRetire: number[];
};

export type IdStateStore = {
  read(): IdGeneratorState | null;
  write(state: IdGeneratorState): void;
};

export function emptyIdState(): IdGeneratorState {
  return {
    active: null,
    reserve: [],
    lastTimestamp: -1,
    lastSequence: 0,
    pendingRetire: [],
  };
}

function sanitizeDeviceList(values: unknown): number[] {
  if (!Array.isArray(values)) {
    return [];
  }
  const seen = new Set<number>();
  const next: number[] = [];
  for (const value of values) {
    const id = typeof value === 'number' ? value : Number(value);
    if (!isDeviceId(id) || seen.has(id)) {
      continue;
    }
    seen.add(id);
    next.push(id);
  }
  return next;
}

export function normalizeIdState(raw: unknown): IdGeneratorState {
  if (!raw || typeof raw !== 'object') {
    return emptyIdState();
  }
  const record = raw as Record<string, unknown>;
  const activeRaw = record.active;
  const active =
    typeof activeRaw === 'number' && isDeviceId(activeRaw)
      ? activeRaw
      : activeRaw == null
        ? null
        : null;
  const lastTimestamp =
    typeof record.lastTimestamp === 'number' && Number.isFinite(record.lastTimestamp)
      ? Math.trunc(record.lastTimestamp)
      : -1;
  const lastSequence =
    typeof record.lastSequence === 'number' && Number.isFinite(record.lastSequence)
      ? Math.max(0, Math.trunc(record.lastSequence))
      : 0;
  return {
    active,
    reserve: sanitizeDeviceList(record.reserve).filter((id) => id !== active),
    lastTimestamp,
    lastSequence,
    pendingRetire: sanitizeDeviceList(record.pendingRetire),
  };
}

export function createMemoryIdStateStore(initial?: IdGeneratorState): IdStateStore {
  let state = initial ? normalizeIdState(initial) : emptyIdState();
  return {
    read: () => ({
      active: state.active,
      reserve: [...state.reserve],
      lastTimestamp: state.lastTimestamp,
      lastSequence: state.lastSequence,
      pendingRetire: [...state.pendingRetire],
    }),
    write: (next) => {
      state = normalizeIdState(next);
    },
  };
}

type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

function getLocalStorage(): StorageLike | null {
  try {
    const storage = (globalThis as typeof globalThis & { localStorage?: StorageLike })
      .localStorage;
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
      return null;
    }
    return storage;
  } catch {
    return null;
  }
}

export function createLocalStorageIdStateStore(key: string): IdStateStore {
  return {
    read: () => {
      try {
        const storage = getLocalStorage();
        if (!storage) {
          return null;
        }
        const raw = storage.getItem(key);
        if (!raw) {
          return null;
        }
        return normalizeIdState(JSON.parse(raw) as unknown);
      } catch {
        return null;
      }
    },
    write: (state) => {
      try {
        getLocalStorage()?.setItem(key, JSON.stringify(normalizeIdState(state)));
      } catch {
        /* ignore quota / private mode */
      }
    },
  };
}

export function createDefaultIdStateStore(key = 'umean-note.idState'): IdStateStore {
  if (getLocalStorage()) {
    return createLocalStorageIdStateStore(key);
  }
  return createMemoryIdStateStore();
}
