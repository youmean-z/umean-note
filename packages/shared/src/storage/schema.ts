/** Current schema revision stored in SQLite `PRAGMA user_version`. */
export const SCHEMA_VERSION = 6;

export const KV_ID_STATE = 'idState';
export const KV_SYNC_CURSOR = 'syncCursor';
export const KV_ASSET_SYNC_CURSOR = 'assetSyncCursor';
export const KV_INSTALL_ID = 'installId';
export const KV_SYNC_ORIGIN = 'syncOrigin';
export const KV_SYNC_EPOCH = 'syncEpoch';
/** Pending reserve-refill keys, JSON string array. */
export const KV_SYNC_ALLOCATE = 'syncAllocate';
/** @deprecated Migrated into library note childOrder in schema v3. */
export const KV_SHELF_ORDER = 'shelfOrder';

/** Shared DDL — desktop (node:sqlite) and mobile (expo-sqlite) both run this. */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  parent_id INTEGER,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  cited_in TEXT NOT NULL DEFAULT '[]',
  child_order TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  dirty INTEGER NOT NULL DEFAULT 1,
  acked_version INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_notes_kind ON notes(kind);
CREATE INDEX IF NOT EXISTS idx_notes_parent_id ON notes(parent_id);
CREATE INDEX IF NOT EXISTS idx_notes_updated_at ON notes(updated_at);
CREATE INDEX IF NOT EXISTS idx_notes_dirty ON notes(dirty);
CREATE INDEX IF NOT EXISTS idx_notes_deleted_at ON notes(deleted_at);

CREATE TABLE IF NOT EXISTS assets (
  storage_key TEXT PRIMARY KEY NOT NULL,
  note_id INTEGER NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  dirty INTEGER NOT NULL DEFAULT 1,
  acked_version INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_assets_note_id ON assets(note_id);
CREATE INDEX IF NOT EXISTS idx_assets_dirty ON assets(dirty);
CREATE INDEX IF NOT EXISTS idx_assets_deleted_at ON assets(deleted_at);

CREATE TABLE IF NOT EXISTS kv (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS note_tags (
  note_id INTEGER NOT NULL,
  pos     INTEGER NOT NULL,
  tag     TEXT NOT NULL,
  PRIMARY KEY (note_id, tag)
);

CREATE INDEX IF NOT EXISTS idx_note_tags_tag ON note_tags(tag);
`;

/** Assets DDL only — used by migrateToV4 on existing DBs. */
export const ASSETS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS assets (
  storage_key TEXT PRIMARY KEY NOT NULL,
  note_id INTEGER NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  dirty INTEGER NOT NULL DEFAULT 1,
  acked_version INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_assets_note_id ON assets(note_id);
CREATE INDEX IF NOT EXISTS idx_assets_dirty ON assets(dirty);
CREATE INDEX IF NOT EXISTS idx_assets_deleted_at ON assets(deleted_at);
`;
