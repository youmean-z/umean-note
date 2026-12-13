/// <reference types="vite/client" />

import type {
  CreateNoteInput,
  IdGeneratorState,
  ListNotesOptions,
  Note,
  NoteId,
  UpdateNoteInput,
} from '@umean-note/shared';

export interface UmeanNoteBridge {
  platform: NodeJS.Platform;
  notes: {
    list(options?: ListNotesOptions): Promise<Note[]>;
    get(id: NoteId): Promise<Note | null>;
    create(input?: CreateNoteInput): Promise<Note>;
    update(id: NoteId, patch: UpdateNoteInput): Promise<Note>;
    remove(id: NoteId): Promise<void>;
    listDirty(): Promise<Note[]>;
    markClean(ids: NoteId[]): Promise<void>;
  };
  idState: {
    read(): Promise<IdGeneratorState>;
    write(state: IdGeneratorState): Promise<void>;
    flush(): Promise<void>;
  };
  assets: {
    /** Persist compressed JPEG bytes; returns relative key `YYYY/MM/DD/<id>.jpg`. */
    save(bytes: ArrayBuffer, noteId: NoteId): Promise<string>;
  };
}

declare global {
  interface Window {
    umeanNote: UmeanNoteBridge;
  }
}

export {};
