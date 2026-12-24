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
import type { ListNotesOptions, NoteRepository } from './types.js';

function nowIso(): string {
  return new Date().toISOString();
}

function sortByUpdatedDesc(a: Note, b: Note): number {
  return b.updatedAt.localeCompare(a.updatedAt);
}

/** In-memory repository for tests and scaffolding. Mirrors sqlite sync fields. */
export class MemoryNoteRepository implements NoteRepository {
  private notes = new Map<NoteId, Note>();

  constructor(seed: Note[] = []) {
    for (const note of seed) {
      this.notes.set(note.id, {
        ...note,
        childOrder: note.childOrder ?? [],
        version: note.version ?? 1,
        ackedVersion: note.ackedVersion ?? 0,
        dirty: note.dirty ?? true,
        deletedAt: note.deletedAt ?? null,
      });
    }
  }

  async list(options: ListNotesOptions = {}): Promise<Note[]> {
    const all = [...this.notes.values()];
    const filtered = options.includeDeleted ? all : all.filter((item) => item.deletedAt == null);
    return filtered.sort(sortByUpdatedDesc);
  }

  async get(id: NoteId, options?: { includeDeleted?: boolean }): Promise<Note | null> {
    const note = this.notes.get(id);
    if (!note || (!options?.includeDeleted && note.deletedAt)) {
      return null;
    }
    return note;
  }

  async create(input: CreateNoteInput = {}): Promise<Note> {
    const stamp = nowIso();
    const kind = input.kind ?? 'note';
    const content = input.content ?? emptyDoc;
    const id = input.id ?? nextId();
    if (this.notes.has(id)) {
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
    this.notes.set(note.id, note);
    return note;
  }

  async update(id: NoteId, patch: UpdateNoteInput): Promise<Note> {
    const existing = this.notes.get(id);
    if (!existing || existing.deletedAt) {
      throw new Error(`Note not found: ${id}`);
    }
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
    this.notes.set(id, next);
    return next;
  }

  async remove(id: NoteId): Promise<void> {
    const existing = this.notes.get(id);
    if (!existing || existing.deletedAt) {
      return;
    }
    this.notes.set(id, {
      ...existing,
      deletedAt: nowIso(),
      updatedAt: nowIso(),
      version: existing.version + 1,
      dirty: true,
    });
  }

  async listDirty(): Promise<Note[]> {
    return [...this.notes.values()]
      .filter((item) => item.dirty)
      .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  }

  /** Queue every row for sync again without changing content, version, or updatedAt. */
  async markForResync(): Promise<void> {
    for (const [id, note] of this.notes) {
      this.notes.set(id, { ...note, dirty: true, ackedVersion: 0 });
    }
  }

  async markClean(entries: Array<{ id: NoteId; version: number }>): Promise<void> {
    for (const entry of entries) {
      const note = this.notes.get(entry.id);
      if (!note || note.version !== entry.version) {
        continue;
      }
      this.notes.set(entry.id, { ...note, dirty: false, ackedVersion: note.version });
    }
  }

  async applyRemote(note: Note): Promise<void> {
    this.notes.set(note.id, {
      ...note,
      tags: note.tags ?? [],
      dirty: false,
      ackedVersion: note.version,
    });
  }

  async listByTag(tag: string): Promise<Note[]> {
    if (!tag) {
      return [];
    }
    return [...this.notes.values()]
      .filter((item) => item.deletedAt == null && item.tags.includes(tag))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id);
  }

  async tagCounts(): Promise<TagCount[]> {
    const counts = new Map<string, number>();
    for (const note of this.notes.values()) {
      if (note.deletedAt) {
        continue;
      }
      for (const tag of note.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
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
