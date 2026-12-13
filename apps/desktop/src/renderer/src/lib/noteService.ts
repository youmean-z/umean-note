import {
  configureIdGenerator,
  createMemoryIdStateStore,
  KV_SYNC_ORIGIN,
  LocalRandomAllocator,
  MemoryNoteRepository,
  NoteService,
  SnowflakeIdGenerator,
  syncIdGenerator,
} from '@umean-note/shared';
import { IpcIdStateStore, IpcNoteRepository } from './ipcStorage';

let booted = false;

function hasIpcBridge(): boolean {
  return typeof window !== 'undefined' && typeof window.umeanNote?.notes?.list === 'function';
}

/** Open SQLite-backed ids (via IPC) once per renderer; memory fallback for bare Vite. */
export async function bootDesktopIds(): Promise<void> {
  if (!booted) {
    if (hasIpcBridge()) {
      const initial = await window.umeanNote.idState.read();
      const origin = await window.umeanNote.kv.read(KV_SYNC_ORIGIN);
      configureIdGenerator(
        new SnowflakeIdGenerator({
          store: new IpcIdStateStore(initial),
          allocator: new LocalRandomAllocator(),
          localPoolSync: !origin,
        }),
      );
    } else {
      configureIdGenerator(
        new SnowflakeIdGenerator({
          store: createMemoryIdStateStore(),
          allocator: new LocalRandomAllocator(),
        }),
      );
    }
    booted = true;
  }
  await syncIdGenerator();
}

export function createNoteService(): NoteService {
  if (hasIpcBridge()) {
    return new NoteService(new IpcNoteRepository());
  }
  return new NoteService(new MemoryNoteRepository([]));
}
