import type { JSONContent } from '@tiptap/core';

/** TipTap document JSON — single source of truth for note body across desktop & mobile. */
export type NoteContent = JSONContent;

export type NoteKind = 'shelf' | 'book' | 'note' | 'snippet';

/** 53-bit snowflake: 38-bit seconds from year 0 + 8-bit device + 7-bit sequence. */
export type NoteId = number;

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
  createdAt: string;
  updatedAt: string;
  /** Monotonic revision for sync conflict detection. */
  version: number;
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
  version?: number;
  dirty?: boolean;
  deletedAt?: string | null;
}

export interface UpdateNoteInput {
  parentId?: NoteId | null;
  title?: string;
  content?: NoteContent;
  tags?: string[];
  citedIn?: NoteId[];
  /** When set, replaces version instead of bumping (remote apply). */
  version?: number;
  dirty?: boolean;
  deletedAt?: string | null;
}
