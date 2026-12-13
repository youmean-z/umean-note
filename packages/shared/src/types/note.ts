import type { JSONContent } from '@tiptap/core';

/** TipTap document JSON — single source of truth for note body across desktop & mobile. */
export type NoteContent = JSONContent;

export type NoteKind = 'library' | 'shelf' | 'book' | 'note' | 'snippet';

/** 53-bit snowflake: 38-bit seconds from year 0 + 8-bit device + 7-bit sequence. */
export type NoteId = number;

/** Reserved system note id — holds shelf order in `childOrder`. */
export const LIBRARY_NOTE_ID: NoteId = 1;

export const emptyDoc: NoteContent = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
};

export interface Note {
  id: NoteId;
  kind: NoteKind;
  /** book → shelf, note → book, snippet / shelf → null */
  parentId: NoteId | null;
  title: string;
  content: NoteContent;
  tags: string[];
  /** snippet only: article ids this snippet was written into */
  citedIn: NoteId[];
  /**
   * Manual sibling order for children.
   * library → shelf ids; shelf → book ids; book → note ids; note/snippet → [].
   */
  childOrder: NoteId[];
  createdAt: string;
  updatedAt: string;
  /** Monotonic revision for sync conflict detection. */
  version: number;
  /** Last version the sync server has acknowledged. 0 means never synced. */
  ackedVersion: number;
  /** Local edits not yet acknowledged by the sync server. */
  dirty: boolean;
  /** Tombstone timestamp; null means active. */
  deletedAt: string | null;
}

export interface CreateNoteInput {
  id?: NoteId;
  kind?: NoteKind;
  parentId?: NoteId | null;
  title?: string;
  content?: NoteContent;
  tags?: string[];
  citedIn?: NoteId[];
  childOrder?: NoteId[];
  version?: number;
  ackedVersion?: number;
  dirty?: boolean;
  deletedAt?: string | null;
}

export interface UpdateNoteInput {
  parentId?: NoteId | null;
  title?: string;
  content?: NoteContent;
  tags?: string[];
  citedIn?: NoteId[];
  childOrder?: NoteId[];
  /** When set, replaces version instead of bumping (remote apply). */
  version?: number;
  ackedVersion?: number;
  dirty?: boolean;
  deletedAt?: string | null;
}
