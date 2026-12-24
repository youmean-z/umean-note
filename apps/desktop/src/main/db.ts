import { app } from 'electron';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  migrateDatabase,
  SqliteAssetRepository,
  SqliteIdStateStore,
  SqliteNoteRepository,
  applyDeviceRemap,
  readKv,
  writeKv,
  type CreateNoteInput,
  type IdGeneratorState,
  type ListNotesOptions,
  type Note,
  type NoteId,
  type UpsertAssetInput,
  type UpdateNoteInput,
  type Asset,
} from '@umean-note/shared';
import { createNodeSqliteDriver } from './sqliteDriver';
import type { SqlDriver } from '@umean-note/shared';

let database: DatabaseSync | null = null;
let driverRef: SqlDriver | null = null;
let notes: SqliteNoteRepository | null = null;
let assets: SqliteAssetRepository | null = null;
let idStore: SqliteIdStateStore | null = null;

function requireNotes(): SqliteNoteRepository {
  if (!notes) {
    throw new Error('database not initialized');
  }
  return notes;
}

function requireAssets(): SqliteAssetRepository {
  if (!assets) {
    throw new Error('database not initialized');
  }
  return assets;
}

function requireDriver(): SqlDriver {
  if (!driverRef) {
    throw new Error('database not initialized');
  }
  return driverRef;
}

function requireIdStore(): SqliteIdStateStore {
  if (!idStore) {
    throw new Error('database not initialized');
  }
  return idStore;
}

export async function initDatabase(): Promise<void> {
  if (database) {
    return;
  }
  const dir = app.getPath('userData');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'umean-note.sqlite');
  database = new DatabaseSync(file);
  driverRef = createNodeSqliteDriver(database);
  await migrateDatabase(driverRef);
  notes = new SqliteNoteRepository(driverRef);
  assets = new SqliteAssetRepository(driverRef);
  idStore = new SqliteIdStateStore(driverRef);
  await idStore.hydrate();
}

export const dbApi = {
  notes: {
    list: (options?: ListNotesOptions) => requireNotes().list(options),
    get: (id: NoteId, options?: { includeDeleted?: boolean }) => requireNotes().get(id, options),
    create: (input?: CreateNoteInput) => requireNotes().create(input),
    update: (id: NoteId, patch: UpdateNoteInput) => requireNotes().update(id, patch),
    remove: (id: NoteId) => requireNotes().remove(id),
    listDirty: () => requireNotes().listDirty(),
    markClean: (entries: Array<{ id: NoteId; version: number }>) => requireNotes().markClean(entries),
    markForResync: () => requireNotes().markForResync(),
    applyRemote: (note: Note) => requireNotes().applyRemote(note),
    listByTag: (tag: string) => requireNotes().listByTag(tag),
    tagCounts: () => requireNotes().tagCounts(),
    renameTag: (from: string, to: string) => requireNotes().renameTag(from, to),
  },
  assets: {
    upsert: (input: UpsertAssetInput) => requireAssets().upsert(input),
    get: (storageKey: string) => requireAssets().get(storageKey),
    listByNote: (noteId: NoteId) => requireAssets().listByNote(noteId),
    listDirty: () => requireAssets().listDirty(),
    list: () => requireAssets().list(),
    markClean: (entries: Array<{ storageKey: string; version: number }>) =>
      requireAssets().markClean(entries),
    markForResync: () => requireAssets().markForResync(),
    applyRemote: (asset: Asset) => requireAssets().applyRemote(asset),
    hardDelete: (storageKey: string) => requireAssets().hardDelete(storageKey),
  },
  kv: {
    read: (key: string) => readKv(requireDriver(), key),
    write: (key: string, value: string) => writeKv(requireDriver(), key, value),
  },
  remapDevices: (mapping: Record<number, number>) => applyDeviceRemap(requireDriver(), mapping),
  idState: {
    read: (): IdGeneratorState => requireIdStore().read(),
    write: (state: IdGeneratorState): void => {
      requireIdStore().write(state);
    },
    flush: (): Promise<void> => requireIdStore().flush(),
  },
};
