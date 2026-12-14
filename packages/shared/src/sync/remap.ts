import { decodeId, encodeId } from '../id/encode.js';
import { LIBRARY_NOTE_ID, type Note, type NoteId } from '../types/note.js';
import type { Asset } from '../types/asset.js';
import { noteFromRow, noteToRowValues } from '../storage/row.js';
import type { SqlDriver } from '../storage/sql.js';

export type RemapResult = {
  notes: Note[];
  assets: Asset[];
  noteIdMap: Record<number, number>;
};

function deviceMapping(mapping: Readonly<Record<number, number>>, deviceId: number): number | null {
  const next = mapping[deviceId];
  if (next == null || next === deviceId) {
    return null;
  }
  return next;
}

function mapNoteId(
  id: NoteId,
  mapping: Readonly<Record<number, number>>,
  noteIdMap: Record<number, number>,
): NoteId {
  if (noteIdMap[id] != null) {
    return noteIdMap[id];
  }
  if (id === LIBRARY_NOTE_ID) {
    return id;
  }
  try {
    const decoded = decodeId(id);
    const nextDevice = deviceMapping(mapping, decoded.deviceId);
    if (nextDevice == null) {
      return id;
    }
    const mapped = encodeId(decoded.timestamp, nextDevice, decoded.seq);
    noteIdMap[id] = mapped;
    return mapped;
  } catch {
    return id;
  }
}

/** Rewrite snowflake ids whose device id is in `mapping`. Library id 1 stays put. */
export function remapRecords(
  notes: Note[],
  assets: Asset[],
  mapping: Readonly<Record<number, number>>,
): RemapResult {
  const noteIdMap: Record<number, number> = {};
  for (const note of notes) {
    if (note.id === LIBRARY_NOTE_ID) {
      continue;
    }
    let decoded: { timestamp: number; deviceId: number; seq: number };
    try {
      decoded = decodeId(note.id);
    } catch {
      continue;
    }
    const nextDevice = deviceMapping(mapping, decoded.deviceId);
    if (nextDevice == null) {
      continue;
    }
    noteIdMap[note.id] = encodeId(decoded.timestamp, nextDevice, decoded.seq);
  }

  const nextNotes = notes.map((note) => ({
    ...note,
    id: note.id === LIBRARY_NOTE_ID ? note.id : mapNoteId(note.id, mapping, noteIdMap),
    parentId: note.parentId == null ? null : mapNoteId(note.parentId, mapping, noteIdMap),
    citedIn: note.citedIn.map((id) => mapNoteId(id, mapping, noteIdMap)),
    childOrder: note.childOrder.map((id) => mapNoteId(id, mapping, noteIdMap)),
  }));
  const nextAssets = assets.map((asset) => ({
    ...asset,
    noteId: mapNoteId(asset.noteId, mapping, noteIdMap),
  }));
  return { notes: nextNotes, assets: nextAssets, noteIdMap };
}

type NoteTableRow = {
  id: number;
  kind: string;
  parent_id: number | null;
  title: string;
  content: string;
  tags: string;
  cited_in: string;
  child_order: string;
  created_at: string;
  updated_at: string;
  version: number;
  dirty: number;
  acked_version: number;
  deleted_at: string | null;
};

type AssetTableRow = {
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

/** Apply a device-id mapping to every note reference in one transaction. */
export async function applyDeviceRemap(
  db: SqlDriver,
  mapping: Readonly<Record<number, number>>,
): Promise<Record<number, number>> {
  const noteRows = await db.all<NoteTableRow>(
    `SELECT id, kind, parent_id, title, content, tags, cited_in, child_order,
            created_at, updated_at, version, dirty, acked_version, deleted_at
     FROM notes`,
  );
  const assetRows = await db.all<AssetTableRow>(
    `SELECT storage_key, note_id, mime, size, created_at, updated_at, version, dirty, acked_version, deleted_at
     FROM assets`,
  );
  const notes = noteRows.map((row) => noteFromRow(row));
  const assets: Asset[] = assetRows.map((row) => ({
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
  }));
  const result = remapRecords(notes, assets, mapping);
  const idMap = result.noteIdMap;
  if (Object.keys(idMap).length === 0) {
    return idMap;
  }

  await db.exec('BEGIN');
  try {
    for (const oldIdText of Object.keys(idMap)) {
      const oldId = Number(oldIdText);
      await db.run(`UPDATE notes SET id = ? WHERE id = ?`, [-oldId, oldId]);
      await db.run(`UPDATE assets SET note_id = ? WHERE note_id = ?`, [-oldId, oldId]);
      await db.run(`UPDATE note_tags SET note_id = ? WHERE note_id = ?`, [-oldId, oldId]);
    }
    for (const note of result.notes) {
      const original = notes.find((item) => (idMap[item.id] ?? item.id) === note.id);
      const currentId = original && idMap[original.id] != null ? -original.id : note.id;
      const values = noteToRowValues(note);
      await db.run(
        `UPDATE notes SET
          id = ?, parent_id = ?, cited_in = ?, child_order = ?
        WHERE id = ?`,
        [values.id, values.parent_id, values.cited_in, values.child_order, currentId],
      );
    }
    for (const asset of result.assets) {
      await db.run(`UPDATE assets SET note_id = ? WHERE storage_key = ?`, [
        asset.noteId,
        asset.storageKey,
      ]);
    }
    for (const oldIdText of Object.keys(idMap)) {
      const oldId = Number(oldIdText);
      await db.run(`UPDATE note_tags SET note_id = ? WHERE note_id = ?`, [idMap[oldId], -oldId]);
    }
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }
  return idMap;
}
