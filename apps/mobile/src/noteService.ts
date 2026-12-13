import { openDatabaseAsync } from 'expo-sqlite';
import {
  configureIdGenerator,
  KV_SYNC_ORIGIN,
  LocalRandomAllocator,
  migrateDatabase,
  NoteService,
  readKv,
  SnowflakeIdGenerator,
  SqliteAssetRepository,
  SqliteIdStateStore,
  SqliteNoteRepository,
  syncIdGenerator,
  type SqlDriver,
} from '@umean-note/shared';
import { createExpoSqliteDriver } from './sqliteDriver';

export type MobileBackend = {
  service: NoteService;
  driver: SqlDriver;
  notes: SqliteNoteRepository;
  assets: SqliteAssetRepository;
};

let backendPromise: Promise<MobileBackend> | null = null;

export function getMobileBackend(): Promise<MobileBackend> {
  if (!backendPromise) {
    backendPromise = (async () => {
      const db = await openDatabaseAsync('umean-note.sqlite');
      const driver = createExpoSqliteDriver(db);
      await migrateDatabase(driver);
      const idStore = new SqliteIdStateStore(driver);
      await idStore.hydrate();
      const origin = await readKv(driver, KV_SYNC_ORIGIN);
      configureIdGenerator(
        new SnowflakeIdGenerator({
          store: idStore,
          allocator: new LocalRandomAllocator(),
          localPoolSync: !origin,
        }),
      );
      await syncIdGenerator();
      return {
        service: new NoteService(new SqliteNoteRepository(driver)),
        driver,
        notes: new SqliteNoteRepository(driver),
        assets: new SqliteAssetRepository(driver),
      };
    })();
  }
  return backendPromise;
}

export async function getMobileNoteService(): Promise<NoteService> {
  return (await getMobileBackend()).service;
}
