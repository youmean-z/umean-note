import { SCHEMA_SQL, SCHEMA_VERSION } from './schema.js';
import type { SqlDriver } from './sql.js';

export async function migrateDatabase(db: SqlDriver): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON;');
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current >= SCHEMA_VERSION) {
    return;
  }
  await db.exec(SCHEMA_SQL);
  await db.exec(`PRAGMA user_version = ${SCHEMA_VERSION};`);
}
