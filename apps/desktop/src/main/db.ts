import { app } from 'electron';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  migrateDatabase,
  SqliteIdStateStore,
  SqliteNoteRepository,
  type CreateNoteInput,
  type IdGeneratorState,
  type ListNotesOptions,
  type NoteId,
  type UpdateNoteInput,
} from '@umean-note/shared';
import { createNodeSqliteDriver } from './sqliteDriver';

let database: DatabaseSync | null = null;
let notes: SqliteNoteRepository | null = null;
let idStore: SqliteIdStateStore | null = null;

function requireNotes(): SqliteNoteRepository {
  if (!notes) {
    throw new Error('database not initialized');
  }
  return notes;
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
  const driver = createNodeSqliteDriver(database);
  await migrateDatabase(driver);
  notes = new SqliteNoteRepository(driver);
  idStore = new SqliteIdStateStore(driver);
  await idStore.hydrate();
}

export const dbApi = {
  notes: {
    list: (options?: ListNotesOptions) => requireNotes().list(options),
    get: (id: NoteId) => requireNotes().get(id),
    create: (input?: CreateNoteInput) => requireNotes().create(input),
    update: (id: NoteId, patch: UpdateNoteInput) => requireNotes().update(id, patch),
    remove: (id: NoteId) => requireNotes().remove(id),
    listDirty: () => requireNotes().listDirty(),
    markClean: (ids: NoteId[]) => requireNotes().markClean(ids),
  },
  idState: {
    read: (): IdGeneratorState => requireIdStore().read(),
    write: (state: IdGeneratorState): void => {
      requireIdStore().write(state);
    },
    flush: (): Promise<void> => requireIdStore().flush(),
  },
};
