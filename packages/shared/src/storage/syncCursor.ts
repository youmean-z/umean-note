import { KV_SYNC_CURSOR } from './schema.js';
import type { SqlDriver } from './sql.js';

/** Pull cursor reserved for future multi-device sync. */
export async function readSyncCursor(db: SqlDriver): Promise<string | null> {
  const row = await db.get<{ value: string }>(`SELECT value FROM kv WHERE key = ?`, [
    KV_SYNC_CURSOR,
  ]);
  return row?.value ?? null;
}

export async function writeSyncCursor(db: SqlDriver, cursor: string): Promise<void> {
  await db.run(
    `INSERT INTO kv (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [KV_SYNC_CURSOR, cursor],
  );
}
