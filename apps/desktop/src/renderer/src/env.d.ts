/// <reference types="vite/client" />

import type {
  Asset,
  CreateNoteInput,
  IdGeneratorState,
  ListNotesOptions,
  Note,
  NoteId,
  TagCount,
  UpdateNoteInput,
} from '@umean-note/shared';

export interface UmeanNoteBridge {
  platform: NodeJS.Platform;
  notes: {
    list(options?: ListNotesOptions): Promise<Note[]>;
    get(id: NoteId, options?: { includeDeleted?: boolean }): Promise<Note | null>;
    create(input?: CreateNoteInput): Promise<Note>;
    update(id: NoteId, patch: UpdateNoteInput): Promise<Note>;
    remove(id: NoteId): Promise<void>;
    listDirty(): Promise<Note[]>;
    markClean(entries: Array<{ id: NoteId; version: number }>): Promise<void>;
    applyRemote(note: Note): Promise<void>;
    listByTag(tag: string): Promise<Note[]>;
    tagCounts(): Promise<TagCount[]>;
    renameTag(from: string, to: string): Promise<number>;
  };
  idState: {
    read(): Promise<IdGeneratorState>;
    write(state: IdGeneratorState): Promise<void>;
    flush(): Promise<void>;
  };
  kv: {
    read(key: string): Promise<string | null>;
    write(key: string, value: string): Promise<void>;
  };
  sync: {
    remap(mapping: Record<number, number>): Promise<Record<number, number>>;
    markForResync(): Promise<void>;
  };
  assets: {
    /** Persist compressed JPEG bytes; returns relative key `YYYY/MM/DD/<id>.jpg`. */
    save(bytes: ArrayBuffer, noteId: NoteId): Promise<string>;
    get(storageKey: string): Promise<Asset | null>;
    listDirty(): Promise<Asset[]>;
    list(): Promise<Asset[]>;
    applyRemote(asset: Asset): Promise<void>;
    markClean(entries: Array<{ storageKey: string; version: number }>): Promise<void>;
    read(storageKey: string): Promise<ArrayBuffer | null>;
    write(storageKey: string, bytes: ArrayBuffer, noteId: NoteId): Promise<void>;
    hardDelete(storageKey: string): Promise<void>;
  };
}

declare global {
  interface Window {
    umeanNote: UmeanNoteBridge;
  }
}

export {};
