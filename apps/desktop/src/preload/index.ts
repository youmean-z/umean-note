import { contextBridge, ipcRenderer } from 'electron';
import type {
  CreateNoteInput,
  IdGeneratorState,
  ListNotesOptions,
  Note,
  NoteId,
  UpdateNoteInput,
} from '@umean-note/shared';

const umeanNote = {
  platform: process.platform as NodeJS.Platform,
  notes: {
    list: (options?: ListNotesOptions): Promise<Note[]> =>
      ipcRenderer.invoke('notes:list', options),
    get: (id: NoteId): Promise<Note | null> => ipcRenderer.invoke('notes:get', id),
    create: (input?: CreateNoteInput): Promise<Note> => ipcRenderer.invoke('notes:create', input),
    update: (id: NoteId, patch: UpdateNoteInput): Promise<Note> =>
      ipcRenderer.invoke('notes:update', id, patch),
    remove: (id: NoteId): Promise<void> => ipcRenderer.invoke('notes:remove', id),
    listDirty: (): Promise<Note[]> => ipcRenderer.invoke('notes:listDirty'),
    markClean: (ids: NoteId[]): Promise<void> => ipcRenderer.invoke('notes:markClean', ids),
  },
  idState: {
    read: (): Promise<IdGeneratorState> => ipcRenderer.invoke('idState:read'),
    write: (state: IdGeneratorState): Promise<void> => ipcRenderer.invoke('idState:write', state),
    flush: (): Promise<void> => ipcRenderer.invoke('idState:flush'),
  },
  assets: {
    save: (bytes: ArrayBuffer, noteId: NoteId): Promise<string> =>
      ipcRenderer.invoke('assets:save', bytes, noteId),
  },
};

contextBridge.exposeInMainWorld('umeanNote', umeanNote);

export type UmeanNoteBridge = typeof umeanNote;
