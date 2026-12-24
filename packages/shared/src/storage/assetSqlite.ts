import type { NoteId } from '../types/note.js';
import type { Asset, UpsertAssetInput } from '../types/asset.js';
import type { SqlDriver } from './sql.js';

type AssetRow = {
  storage_key: string;
  note_id: number;
  mime: string;
  size: number;
  created_at: string;
  updated_at: string;
  version: number;
  dirty: number;
  acked_version: number;
  deleted_at: string | null;
};

const ASSET_COLUMNS = `
  storage_key, note_id, mime, size, created_at, updated_at, version, dirty, acked_version, deleted_at
`;

function nowIso(): string {
  return new Date().toISOString();
}

function assetFromRow(row: AssetRow): Asset {
  return {
    storageKey: row.storage_key,
    noteId: row.note_id,
    mime: row.mime,
    size: row.size,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    version: row.version,
    ackedVersion: row.acked_version ?? 0,
    dirty: row.dirty !== 0,
    deletedAt: row.deleted_at,
  };
}

export class SqliteAssetRepository {
  constructor(private readonly db: SqlDriver) {}

  async get(storageKey: string): Promise<Asset | null> {
    const row = await this.db.get<AssetRow>(
      `SELECT ${ASSET_COLUMNS} FROM assets WHERE storage_key = ?`,
      [storageKey],
    );
    return row ? assetFromRow(row) : null;
  }

  async listByNote(noteId: NoteId): Promise<Asset[]> {
    const rows = await this.db.all<AssetRow>(
      `SELECT ${ASSET_COLUMNS} FROM assets
       WHERE note_id = ? AND deleted_at IS NULL
       ORDER BY created_at ASC`,
      [noteId],
    );
    return rows.map(assetFromRow);
  }

  async listDirty(): Promise<Asset[]> {
    const rows = await this.db.all<AssetRow>(
      `SELECT ${ASSET_COLUMNS} FROM assets WHERE dirty = 1 ORDER BY updated_at ASC`,
    );
    return rows.map(assetFromRow);
  }

  async list(): Promise<Asset[]> {
    const rows = await this.db.all<AssetRow>(
      `SELECT ${ASSET_COLUMNS} FROM assets ORDER BY updated_at ASC`,
    );
    return rows.map(assetFromRow);
  }

  /** Queue every row for sync again without changing bytes metadata time or version. */
  async markForResync(): Promise<void> {
    await this.db.run(`UPDATE assets SET dirty = 1, acked_version = 0`);
  }

  /**
   * Insert a new asset row. If `storage_key` already exists, leave ownership
   * (`note_id`) unchanged; optionally refresh size/mime when provided via a
   * separate update path — this method is insert-or-ignore for ownership.
   */
  async upsert(input: UpsertAssetInput): Promise<Asset> {
    const stamp = nowIso();
    const createdAt = input.createdAt ?? stamp;
    const updatedAt = input.updatedAt ?? stamp;
    const version = input.version ?? 1;
    const ackedVersion = input.ackedVersion ?? 0;
    const dirty = input.dirty ?? true;
    const deletedAt = input.deletedAt ?? null;

    await this.db.run(
      `INSERT INTO assets (
        storage_key, note_id, mime, size, created_at, updated_at, version, dirty, acked_version, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(storage_key) DO NOTHING`,
      [
        input.storageKey,
        input.noteId,
        input.mime,
        input.size,
        createdAt,
        updatedAt,
        version,
        dirty ? 1 : 0,
        ackedVersion,
        deletedAt,
      ],
    );

    // If row existed with size 0, refresh size/mime/dirty without touching note_id.
    const existing = await this.get(input.storageKey);
    if (!existing) {
      throw new Error(`asset upsert failed: ${input.storageKey}`);
    }
    if (existing.size === 0 && input.size > 0) {
      await this.db.run(
        `UPDATE assets SET mime = ?, size = ?, updated_at = ?, dirty = 1 WHERE storage_key = ?`,
        [input.mime, input.size, stamp, input.storageKey],
      );
      return (await this.get(input.storageKey))!;
    }
    return existing;
  }

  async markClean(entries: Array<{ storageKey: string; version: number }>): Promise<void> {
    for (const entry of entries) {
      await this.db.run(
        `UPDATE assets SET dirty = 0, acked_version = version WHERE storage_key = ? AND version = ?`,
        [entry.storageKey, entry.version],
      );
    }
  }

  async applyRemote(asset: Asset): Promise<void> {
    const stamp = asset.updatedAt || nowIso();
    await this.db.run(
      `INSERT INTO assets (
        storage_key, note_id, mime, size, created_at, updated_at, version, dirty, acked_version, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      ON CONFLICT(storage_key) DO UPDATE SET
        note_id = excluded.note_id,
        mime = excluded.mime,
        size = excluded.size,
        created_at = excluded.created_at,
        updated_at = excluded.updated_at,
        version = excluded.version,
        dirty = 0,
        acked_version = excluded.acked_version,
        deleted_at = excluded.deleted_at`,
      [
        asset.storageKey,
        asset.noteId,
        asset.mime,
        asset.size,
        asset.createdAt || stamp,
        stamp,
        asset.version,
        asset.version,
        asset.deletedAt,
      ],
    );
  }

  async hardDelete(storageKey: string): Promise<void> {
    await this.db.run(`DELETE FROM assets WHERE storage_key = ?`, [storageKey]);
  }

  async softDelete(storageKey: string): Promise<void> {
    const stamp = nowIso();
    await this.db.run(
      `UPDATE assets
       SET deleted_at = ?, updated_at = ?, version = version + 1, dirty = 1
       WHERE storage_key = ? AND deleted_at IS NULL`,
      [stamp, stamp, storageKey],
    );
  }
}
