import { KV_ASSET_SYNC_CURSOR, KV_SYNC_CURSOR } from './schema.js';
import type { SqlDriver } from './sql.js';

export async function readKv(db: SqlDriver, key: string): Promise<string | null> {
  const row = await db.get<{ value: string }>(`SELECT value FROM kv WHERE key = ?`, [key]);
  return row?.value ?? null;
}

export async function writeKv(db: SqlDriver, key: string, cursor: string): Promise<void> {
  await db.run(
    `INSERT INTO kv (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, cursor],
  );
}

/** Note pull cursor (note_changes.seq) reserved for future multi-device sync. */
export async function readSyncCursor(db: SqlDriver): Promise<string | null> {
  return readKv(db, KV_SYNC_CURSOR);
}

export async function writeSyncCursor(db: SqlDriver, cursor: string): Promise<void> {
  return writeKv(db, KV_SYNC_CURSOR, cursor);
}

/** Asset pull cursor (asset_changes.seq) reserved for future multi-device sync. */
export async function readAssetSyncCursor(db: SqlDriver): Promise<string | null> {
  return readKv(db, KV_ASSET_SYNC_CURSOR);
}

export async function writeAssetSyncCursor(db: SqlDriver, cursor: string): Promise<void> {
  return writeKv(db, KV_ASSET_SYNC_CURSOR, cursor);
}
