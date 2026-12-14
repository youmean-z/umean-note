import { collectImageSrcs, parseAssetSrc } from '../asset/index.js';
import { normalizeTags } from '../note/tags.js';
import { LIBRARY_NOTE_ID, type NoteContent } from '../types/note.js';
import { ASSETS_TABLE_SQL, SCHEMA_SQL, SCHEMA_VERSION, KV_SHELF_ORDER } from './schema.js';
import type { SqlDriver } from './sql.js';

type MigrateRow = {
  id: number;
  kind: string;
  parent_id: number | null;
  updated_at: string;
  deleted_at: string | null;
};

function byUpdatedDesc(a: MigrateRow, b: MigrateRow): number {
  return b.updated_at.localeCompare(a.updated_at);
}

function parseIdList(raw: string | undefined): number[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is number => typeof item === 'number' && Number.isFinite(item));
  } catch {
    return [];
  }
}

async function backfillChildOrders(db: SqlDriver): Promise<void> {
  const rows = await db.all<MigrateRow>(
    `SELECT id, kind, parent_id, updated_at, deleted_at FROM notes WHERE deleted_at IS NULL`,
  );
  const shelves = rows.filter((row) => row.kind === 'shelf').sort(byUpdatedDesc);
  const books = rows.filter((row) => row.kind === 'book').sort(byUpdatedDesc);
  const notes = rows.filter((row) => row.kind === 'note').sort(byUpdatedDesc);

  await db.run(
    `INSERT INTO kv (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [KV_SHELF_ORDER, JSON.stringify(shelves.map((row) => row.id))],
  );

  for (const shelf of shelves) {
    const childIds = books.filter((book) => book.parent_id === shelf.id).map((book) => book.id);
    await db.run(`UPDATE notes SET child_order = ? WHERE id = ?`, [
      JSON.stringify(childIds),
      shelf.id,
    ]);
  }

  for (const book of books) {
    const childIds = notes.filter((note) => note.parent_id === book.id).map((note) => note.id);
    await db.run(`UPDATE notes SET child_order = ? WHERE id = ?`, [
      JSON.stringify(childIds),
      book.id,
    ]);
  }
}

async function migrateToV2(db: SqlDriver): Promise<void> {
  const cols = await db.all<{ name: string }>(`PRAGMA table_info(notes)`);
  const hasChildOrder = cols.some((col) => col.name === 'child_order');
  if (!hasChildOrder) {
    await db.exec(`ALTER TABLE notes ADD COLUMN child_order TEXT NOT NULL DEFAULT '[]'`);
  }
  await backfillChildOrders(db);
}

async function migrateToV3(db: SqlDriver): Promise<void> {
  const existing = await db.get<{ id: number }>(
    `SELECT id FROM notes WHERE kind = 'library' AND deleted_at IS NULL LIMIT 1`,
  );
  if (existing) {
    await db.run(`DELETE FROM kv WHERE key = ?`, [KV_SHELF_ORDER]);
    return;
  }

  const kv = await db.get<{ value: string }>(`SELECT value FROM kv WHERE key = ?`, [
    KV_SHELF_ORDER,
  ]);
  let shelfIds = parseIdList(kv?.value);
  if (shelfIds.length === 0) {
    const shelves = await db.all<{ id: number; updated_at: string }>(
      `SELECT id, updated_at FROM notes WHERE kind = 'shelf' AND deleted_at IS NULL ORDER BY updated_at DESC`,
    );
    shelfIds = shelves.map((row) => row.id);
  }

  const taken = await db.get<{ id: number }>(`SELECT id FROM notes WHERE id = ?`, [
    LIBRARY_NOTE_ID,
  ]);
  const stamp = new Date().toISOString();
  const libraryId = taken ? null : LIBRARY_NOTE_ID;

  if (libraryId != null) {
    await db.run(
      `INSERT INTO notes (
        id, kind, parent_id, title, content, tags, cited_in, child_order,
        created_at, updated_at, version, dirty, deleted_at
      ) VALUES (?, 'library', NULL, 'Library', ?, '[]', '[]', ?, ?, ?, 1, 1, NULL)`,
      [
        libraryId,
        JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] }),
        JSON.stringify(shelfIds),
        stamp,
        stamp,
      ],
    );
  } else {
    // id=1 occupied — allocate a fresh snowflake-unrelated high id via max+1 fallback
    const maxRow = await db.get<{ max_id: number | null }>(`SELECT MAX(id) AS max_id FROM notes`);
    const fallbackId = Math.max((maxRow?.max_id ?? 0) + 1, LIBRARY_NOTE_ID + 1);
    await db.run(
      `INSERT INTO notes (
        id, kind, parent_id, title, content, tags, cited_in, child_order,
        created_at, updated_at, version, dirty, deleted_at
      ) VALUES (?, 'library', NULL, 'Library', ?, '[]', '[]', ?, ?, ?, 1, 1, NULL)`,
      [
        fallbackId,
        JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] }),
        JSON.stringify(shelfIds),
        stamp,
        stamp,
      ],
    );
  }

  await db.run(`DELETE FROM kv WHERE key = ?`, [KV_SHELF_ORDER]);
}

async function migrateToV4(db: SqlDriver): Promise<void> {
  await db.exec(ASSETS_TABLE_SQL);

  const notes = await db.all<{ id: number; content: string }>(
    `SELECT id, content FROM notes WHERE deleted_at IS NULL`,
  );
  const stamp = new Date().toISOString();

  for (const note of notes) {
    let doc: NoteContent;
    try {
      doc = JSON.parse(note.content) as NoteContent;
    } catch {
      continue;
    }
    if (!doc || typeof doc !== 'object') {
      continue;
    }
    for (const src of collectImageSrcs(doc)) {
      const key = parseAssetSrc(src);
      if (!key) {
        continue;
      }
      await db.run(
        `INSERT INTO assets (
          storage_key, note_id, mime, size, created_at, updated_at, version, dirty, deleted_at
        ) VALUES (?, ?, 'image/jpeg', 0, ?, ?, 1, 1, NULL)
        ON CONFLICT(storage_key) DO NOTHING`,
        [key, note.id, stamp, stamp],
      );
    }
  }
}

async function addColumnIfMissing(
  db: SqlDriver,
  table: string,
  column: string,
  definition: string,
): Promise<void> {
  const cols = await db.all<{ name: string }>(`PRAGMA table_info(${table})`);
  if (cols.some((col) => col.name === column)) {
    return;
  }
  await db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

async function migrateToV6(db: SqlDriver): Promise<void> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS note_tags (
      note_id INTEGER NOT NULL,
      pos     INTEGER NOT NULL,
      tag     TEXT NOT NULL,
      PRIMARY KEY (note_id, tag)
    );
    CREATE INDEX IF NOT EXISTS idx_note_tags_tag ON note_tags(tag);
  `);
  const rows = await db.all<{ id: number; tags: string }>(
    `SELECT id, tags FROM notes WHERE deleted_at IS NULL`,
  );
  for (const row of rows) {
    let parsed: unknown = [];
    try {
      parsed = JSON.parse(row.tags);
    } catch {
      parsed = [];
    }
    if (!Array.isArray(parsed)) {
      continue;
    }
    const tags = normalizeTags(parsed.filter((item): item is string => typeof item === 'string'));
    for (let pos = 0; pos < tags.length; pos += 1) {
      await db.run(`INSERT OR IGNORE INTO note_tags (note_id, pos, tag) VALUES (?, ?, ?)`, [
        row.id,
        pos,
        tags[pos],
      ]);
    }
  }
}

async function migrateToV5(db: SqlDriver): Promise<void> {
  await addColumnIfMissing(db, 'notes', 'acked_version', 'INTEGER NOT NULL DEFAULT 0');
  const assetTable = await db.get<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'assets'`,
  );
  if (assetTable) {
    await addColumnIfMissing(db, 'assets', 'acked_version', 'INTEGER NOT NULL DEFAULT 0');
  }
}

export async function migrateDatabase(db: SqlDriver): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON;');
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  let current = row?.user_version ?? 0;

  if (current >= SCHEMA_VERSION) {
    return;
  }

  if (current === 0) {
    await db.exec(SCHEMA_SQL);
    current = 2;
  }
  if (current === 1) {
    await migrateToV2(db);
    current = 2;
  }
  if (current === 2) {
    await migrateToV3(db);
    current = 3;
  }
  if (current === 3) {
    await migrateToV4(db);
    current = 4;
  }
  if (current === 4) {
    await migrateToV5(db);
    current = 5;
  }
  if (current === 5) {
    await migrateToV6(db);
    current = 6;
  }

  await db.exec(`PRAGMA user_version = ${SCHEMA_VERSION};`);
}
