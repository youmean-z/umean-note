import { openDatabaseAsync } from 'expo-sqlite';
import {
  configureIdGenerator,
  LocalRandomAllocator,
  migrateDatabase,
  NoteService,
  SnowflakeIdGenerator,
  SqliteIdStateStore,
  SqliteNoteRepository,
  syncIdGenerator,
} from '@umean-note/shared';
import { createExpoSqliteDriver } from './sqliteDriver';

let servicePromise: Promise<NoteService> | null = null;

export async function getMobileNoteService(): Promise<NoteService> {
  if (!servicePromise) {
    servicePromise = (async () => {
      const db = await openDatabaseAsync('umean-note.sqlite');
      const driver = createExpoSqliteDriver(db);
      await migrateDatabase(driver);
      const idStore = new SqliteIdStateStore(driver);
      await idStore.hydrate();
      configureIdGenerator(
        new SnowflakeIdGenerator({
          store: idStore,
          allocator: new LocalRandomAllocator(),
        }),
      );
      await syncIdGenerator();
      return new NoteService(new SqliteNoteRepository(driver));
    })();
  }
  return servicePromise;
}
