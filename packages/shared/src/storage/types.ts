import type { CreateNoteInput, Note, NoteId, UpdateNoteInput } from '../types/note.js';

export type ListNotesOptions = {
  /** When true, include soft-deleted rows (for sync). Default false. */
  includeDeleted?: boolean;
};

/** Platform-agnostic note persistence. Desktop/mobile provide concrete adapters. */
export interface NoteRepository {
  list(options?: ListNotesOptions): Promise<Note[]>;
  get(id: NoteId, options?: { includeDeleted?: boolean }): Promise<Note | null>;
  create(input?: CreateNoteInput): Promise<Note>;
  update(id: NoteId, patch: UpdateNoteInput): Promise<Note>;
  /** Soft-delete for sync tombstones (sets deletedAt + dirty). */
  remove(id: NoteId): Promise<void>;
  /** Notes waiting to be pushed. Includes tombstones. */
  listDirty(): Promise<Note[]>;
  /** Clear dirty after the server acknowledged these exact versions. */
  markClean(entries: Array<{ id: NoteId; version: number }>): Promise<void>;
  /** Write a server snapshot, including tombstones, without bumping version. */
  applyRemote(note: Note): Promise<void>;
}
