import { openDatabaseAsync } from 'expo-sqlite';
import { migrateDatabase, SqliteAssetRepository } from '@umean-note/shared';
import { createExpoSqliteDriver } from './sqliteDriver';

let assetsPromise: Promise<SqliteAssetRepository> | null = null;

/** Same SQLite file as notes; separate repo handle. */
export async function getMobileAssetRepository(): Promise<SqliteAssetRepository> {
  if (!assetsPromise) {
    assetsPromise = (async () => {
      const db = await openDatabaseAsync('umean-note.sqlite');
      const driver = createExpoSqliteDriver(db);
      await migrateDatabase(driver);
      return new SqliteAssetRepository(driver);
    })();
  }
  return assetsPromise;
}
