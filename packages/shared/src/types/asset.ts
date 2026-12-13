import type { NoteId } from './note.js';

/** Local / sync asset metadata. `storageKey` matches `asset:` relative path. */
export type Asset = {
  storageKey: string;
  noteId: NoteId;
  mime: string;
  size: number;
  createdAt: string;
  updatedAt: string;
  version: number;
  /** Last version the sync server has acknowledged. 0 means never synced. */
  ackedVersion: number;
  dirty: boolean;
  deletedAt: string | null;
};

export type UpsertAssetInput = {
  storageKey: string;
  noteId: NoteId;
  mime: string;
  size: number;
  /** When omitted, defaults to now. */
  createdAt?: string;
  updatedAt?: string;
  version?: number;
  ackedVersion?: number;
  dirty?: boolean;
  deletedAt?: string | null;
};
