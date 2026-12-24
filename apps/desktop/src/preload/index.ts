import { contextBridge, ipcRenderer } from 'electron';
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

const umeanNote = {
  platform: process.platform as NodeJS.Platform,
  notes: {
    list: (options?: ListNotesOptions): Promise<Note[]> =>
      ipcRenderer.invoke('notes:list', options),
    get: (id: NoteId, options?: { includeDeleted?: boolean }): Promise<Note | null> =>
      ipcRenderer.invoke('notes:get', id, options),
    create: (input?: CreateNoteInput): Promise<Note> => ipcRenderer.invoke('notes:create', input),
    update: (id: NoteId, patch: UpdateNoteInput): Promise<Note> =>
      ipcRenderer.invoke('notes:update', id, patch),
    remove: (id: NoteId): Promise<void> => ipcRenderer.invoke('notes:remove', id),
    listDirty: (): Promise<Note[]> => ipcRenderer.invoke('notes:listDirty'),
    markClean: (entries: Array<{ id: NoteId; version: number }>): Promise<void> =>
      ipcRenderer.invoke('notes:markClean', entries),
    applyRemote: (note: Note): Promise<void> => ipcRenderer.invoke('notes:applyRemote', note),
    listByTag: (tag: string): Promise<Note[]> => ipcRenderer.invoke('notes:listByTag', tag),
    tagCounts: (): Promise<TagCount[]> => ipcRenderer.invoke('notes:tagCounts'),
    renameTag: (from: string, to: string): Promise<number> =>
      ipcRenderer.invoke('notes:renameTag', from, to),
  },
  idState: {
    read: (): Promise<IdGeneratorState> => ipcRenderer.invoke('idState:read'),
    write: (state: IdGeneratorState): Promise<void> => ipcRenderer.invoke('idState:write', state),
    flush: (): Promise<void> => ipcRenderer.invoke('idState:flush'),
  },
  kv: {
    read: (key: string): Promise<string | null> => ipcRenderer.invoke('kv:read', key),
    write: (key: string, value: string): Promise<void> => ipcRenderer.invoke('kv:write', key, value),
  },
  sync: {
    remap: (mapping: Record<number, number>): Promise<Record<number, number>> =>
      ipcRenderer.invoke('sync:remap', mapping),
    markForResync: (): Promise<void> => ipcRenderer.invoke('sync:markForResync'),
  },
  assets: {
    save: (bytes: ArrayBuffer, noteId: NoteId): Promise<string> =>
      ipcRenderer.invoke('assets:save', bytes, noteId),
    get: (storageKey: string): Promise<Asset | null> => ipcRenderer.invoke('assets:get', storageKey),
    listDirty: (): Promise<Asset[]> => ipcRenderer.invoke('assets:listDirty'),
    list: (): Promise<Asset[]> => ipcRenderer.invoke('assets:list'),
    applyRemote: (asset: Asset): Promise<void> => ipcRenderer.invoke('assets:applyRemote', asset),
    markClean: (entries: Array<{ storageKey: string; version: number }>): Promise<void> =>
      ipcRenderer.invoke('assets:markClean', entries),
    read: (storageKey: string): Promise<ArrayBuffer | null> =>
      ipcRenderer.invoke('assets:read', storageKey),
    write: (storageKey: string, bytes: ArrayBuffer, noteId: NoteId): Promise<void> =>
      ipcRenderer.invoke('assets:write', storageKey, bytes, noteId),
    hardDelete: (storageKey: string): Promise<void> =>
      ipcRenderer.invoke('assets:hardDelete', storageKey),
  },
};

contextBridge.exposeInMainWorld('umeanNote', umeanNote);

export type UmeanNoteBridge = typeof umeanNote;
