import { nextId } from '../id/index.js';
import { normalizeTags, tagsAfterRename, type TagCount } from '../note/tags.js';
import { titleFromContent, UNTITLED_NOTE_TITLE } from '../note/title.js';
import {
  emptyDoc,
  type CreateNoteInput,
  type Note,
  type NoteId,
  type UpdateNoteInput,
} from '../types/note.js';
import { noteFromRow, noteToRowValues, type NoteRow } from './row.js';
import type { SqlDriver } from './sql.js';
import type { ListNotesOptions, NoteRepository } from './types.js';

function nowIso(): string {
  return new Date().toISOString();
}

const NOTE_COLUMNS = `
  id, kind, parent_id, title, content, tags, cited_in, child_order,
  created_at, updated_at, version, dirty, acked_version, deleted_at
`;

export class SqliteNoteRepository implements NoteRepository {
  constructor(private readonly db: SqlDriver) {}

  private async transaction(work: () => Promise<void>): Promise<void> {
    await this.db.exec('BEGIN');
    try {
      await work();
      await this.db.exec('COMMIT');
    } catch (error) {
      try {
        await this.db.exec('ROLLBACK');
      } catch {
        // The original error is the one that matters.
      }
      throw error;
    }
  }

  private async replaceNoteTags(noteId: NoteId, tags: string[], deleted: boolean): Promise<void> {
    await this.db.run(`DELETE FROM note_tags WHERE note_id = ?`, [noteId]);
    if (deleted) {
      return;
    }
    const seen = new Set<string>();
    let pos = 0;
    for (const tag of tags) {
      if (!tag || seen.has(tag)) {
        continue;
      }
      seen.add(tag);
      await this.db.run(`INSERT INTO note_tags (note_id, pos, tag) VALUES (?, ?, ?)`, [
        noteId,
        pos,
        tag,
      ]);
      pos += 1;
    }
  }

  async list(options: ListNotesOptions = {}): Promise<Note[]> {
    const sql = options.includeDeleted
      ? `SELECT ${NOTE_COLUMNS} FROM notes ORDER BY updated_at DESC`
      : `SELECT ${NOTE_COLUMNS} FROM notes WHERE deleted_at IS NULL ORDER BY updated_at DESC`;
    const rows = await this.db.all<NoteRow>(sql);
    return rows.map(noteFromRow);
  }

  async get(id: NoteId, options?: { includeDeleted?: boolean }): Promise<Note | null> {
    const sql = options?.includeDeleted
      ? `SELECT ${NOTE_COLUMNS} FROM notes WHERE id = ?`
      : `SELECT ${NOTE_COLUMNS} FROM notes WHERE id = ? AND deleted_at IS NULL`;
    const row = await this.db.get<NoteRow>(sql, [id]);
    return row ? noteFromRow(row) : null;
  }

  async create(input: CreateNoteInput = {}): Promise<Note> {
    const stamp = nowIso();
    const kind = input.kind ?? 'note';
    const content = input.content ?? emptyDoc;
    const id = input.id ?? nextId();
    const existing = await this.db.get<{ id: number }>(`SELECT id FROM notes WHERE id = ?`, [id]);
    if (existing) {
      throw new Error(`Note already exists: ${id}`);
    }
    const note: Note = {
      id,
      kind,
      parentId: input.parentId ?? null,
      title: input.title?.trim() || titleFromContent(content),
      content,
      tags: normalizeTags(input.tags ?? []),
      citedIn: input.citedIn ?? [],
      childOrder: input.childOrder ?? [],
      createdAt: stamp,
      updatedAt: stamp,
      version: input.version ?? 1,
      ackedVersion: input.ackedVersion ?? 0,
      dirty: input.dirty ?? true,
      deletedAt: input.deletedAt ?? null,
    };
    const values = noteToRowValues(note);
    await this.transaction(async () => {
      await this.db.run(
        `INSERT INTO notes (
          id, kind, parent_id, title, content, tags, cited_in, child_order,
          created_at, updated_at, version, dirty, acked_version, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          values.id,
          values.kind,
          values.parent_id,
          values.title,
          values.content,
          values.tags,
          values.cited_in,
          values.child_order,
          values.created_at,
          values.updated_at,
          values.version,
          values.dirty,
          values.acked_version,
          values.deleted_at,
        ],
      );
      await this.replaceNoteTags(note.id, note.tags, note.deletedAt != null);
    });
    return note;
  }

  async update(id: NoteId, patch: UpdateNoteInput): Promise<Note> {
    const row = await this.db.get<NoteRow>(
      `SELECT ${NOTE_COLUMNS} FROM notes WHERE id = ?`,
      [id],
    );
    if (!row || row.deleted_at) {
      throw new Error(`Note not found: ${id}`);
    }
    const existing = noteFromRow(row);
    const remoteApply = patch.version !== undefined && patch.dirty === false;
    const next: Note = {
      ...existing,
      parentId: patch.parentId !== undefined ? patch.parentId : existing.parentId,
      title:
        patch.title !== undefined
          ? patch.title.trim() || UNTITLED_NOTE_TITLE
          : existing.title,
      content: patch.content ?? existing.content,
      tags: patch.tags !== undefined ? normalizeTags(patch.tags) : existing.tags,
      citedIn: patch.citedIn ?? existing.citedIn,
      childOrder: patch.childOrder ?? existing.childOrder,
      updatedAt: nowIso(),
      version: patch.version !== undefined ? patch.version : existing.version + 1,
      dirty: patch.dirty !== undefined ? patch.dirty : remoteApply ? false : true,
      ackedVersion:
        patch.ackedVersion !== undefined
          ? patch.ackedVersion
          : remoteApply
            ? (patch.version ?? existing.version)
            : existing.ackedVersion,
      deletedAt: patch.deletedAt !== undefined ? patch.deletedAt : existing.deletedAt,
    };
    const values = noteToRowValues(next);
    await this.transaction(async () => {
      await this.db.run(
        `UPDATE notes SET
          parent_id = ?, title = ?, content = ?, tags = ?, cited_in = ?, child_order = ?,
          updated_at = ?, version = ?, dirty = ?, acked_version = ?, deleted_at = ?
        WHERE id = ?`,
        [
          values.parent_id,
          values.title,
          values.content,
          values.tags,
          values.cited_in,
          values.child_order,
          values.updated_at,
          values.version,
          values.dirty,
          values.acked_version,
          values.deleted_at,
          id,
        ],
      );
      await this.replaceNoteTags(id, next.tags, next.deletedAt != null);
    });
    return next;
  }

  async remove(id: NoteId): Promise<void> {
    const stamp = nowIso();
    await this.transaction(async () => {
      await this.db.run(
        `UPDATE notes SET
          deleted_at = ?, updated_at = ?, version = version + 1, dirty = 1
        WHERE id = ? AND deleted_at IS NULL`,
        [stamp, stamp, id],
      );
      await this.replaceNoteTags(id, [], true);
    });
  }

  async listDirty(): Promise<Note[]> {
    const rows = await this.db.all<NoteRow>(
      `SELECT ${NOTE_COLUMNS} FROM notes WHERE dirty = 1 ORDER BY updated_at ASC`,
    );
    return rows.map(noteFromRow);
  }

  /** Queue every row for sync again without changing content, version, or updatedAt. */
  async markForResync(): Promise<void> {
    await this.db.run(`UPDATE notes SET dirty = 1, acked_version = 0`);
  }

  async markClean(entries: Array<{ id: NoteId; version: number }>): Promise<void> {
    for (const entry of entries) {
      await this.db.run(
        `UPDATE notes SET dirty = 0, acked_version = version WHERE id = ? AND version = ?`,
        [entry.id, entry.version],
      );
    }
  }

  async applyRemote(note: Note): Promise<void> {
    const stored: Note = {
      ...note,
      tags: note.tags ?? [],
      dirty: false,
      ackedVersion: note.version,
    };
    const values = noteToRowValues(stored);
    await this.transaction(async () => {
      await this.db.run(
        `INSERT INTO notes (
        id, kind, parent_id, title, content, tags, cited_in, child_order,
        created_at, updated_at, version, dirty, acked_version, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        kind = excluded.kind,
        parent_id = excluded.parent_id,
        title = excluded.title,
        content = excluded.content,
        tags = excluded.tags,
        cited_in = excluded.cited_in,
        child_order = excluded.child_order,
        created_at = excluded.created_at,
        updated_at = excluded.updated_at,
        version = excluded.version,
        dirty = 0,
        acked_version = excluded.acked_version,
        deleted_at = excluded.deleted_at`,
      [
        values.id,
        values.kind,
        values.parent_id,
        values.title,
        values.content,
        values.tags,
        values.cited_in,
        values.child_order,
        values.created_at,
        values.updated_at,
        values.version,
        values.dirty,
        values.acked_version,
        values.deleted_at,
      ],
      );
      await this.replaceNoteTags(stored.id, stored.tags, stored.deletedAt != null);
    });
  }

  async listByTag(tag: string): Promise<Note[]> {
    if (!tag) {
      return [];
    }
    const rows = await this.db.all<NoteRow>(
      `SELECT ${NOTE_COLUMNS}
       FROM notes
       WHERE deleted_at IS NULL
         AND id IN (SELECT note_id FROM note_tags WHERE tag = ?)
       ORDER BY updated_at DESC, id DESC`,
      [tag],
    );
    return rows.map(noteFromRow);
  }

  async tagCounts(): Promise<TagCount[]> {
    const rows = await this.db.all<{ tag: string; count: number | bigint }>(
      `SELECT t.tag AS tag, COUNT(*) AS count
       FROM note_tags t
       JOIN notes n ON n.id = t.note_id
       WHERE n.deleted_at IS NULL
       GROUP BY t.tag
       ORDER BY COUNT(*) DESC, t.tag ASC`,
    );
    return rows.map((row) => ({ tag: row.tag, count: Number(row.count) }));
  }

  async renameTag(from: string, to: string): Promise<number> {
    const source = from.trim();
    const target = to.trim();
    if (!source || source === target) {
      return 0;
    }
    const notes = await this.listByTag(source);
    let changed = 0;
    for (const note of notes) {
      const next = tagsAfterRename(note.tags, source, target);
      if (next.join('\0') === note.tags.join('\0')) {
        continue;
      }
      await this.update(note.id, { tags: next });
      changed += 1;
    }
    return changed;
  }
}
