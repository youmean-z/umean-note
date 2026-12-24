import { ipcMain } from 'electron';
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
import { deleteAssetFile, readAssetBytes, saveAssetBytes, writeAssetFile } from './assets';
import { dbApi } from './db';

export function registerDbIpc(): void {
  ipcMain.handle('notes:list', (_event, options?: ListNotesOptions) => dbApi.notes.list(options));
  ipcMain.handle('notes:get', (_event, id: NoteId, options?: { includeDeleted?: boolean }) =>
    dbApi.notes.get(id, options),
  );
  ipcMain.handle('notes:create', (_event, input?: CreateNoteInput) => dbApi.notes.create(input));
  ipcMain.handle('notes:update', (_event, id: NoteId, patch: UpdateNoteInput) =>
    dbApi.notes.update(id, patch),
  );
  ipcMain.handle('notes:remove', (_event, id: NoteId) => dbApi.notes.remove(id));
  ipcMain.handle('notes:listDirty', () => dbApi.notes.listDirty());
  ipcMain.handle('notes:markClean', (_event, entries: Array<{ id: NoteId; version: number }>) =>
    dbApi.notes.markClean(entries),
  );
  ipcMain.handle('notes:applyRemote', (_event, note: Note) => dbApi.notes.applyRemote(note));
  ipcMain.handle('notes:listByTag', (_event, tag: string) => dbApi.notes.listByTag(tag));
  ipcMain.handle('notes:tagCounts', (): Promise<TagCount[]> => dbApi.notes.tagCounts());
  ipcMain.handle('notes:renameTag', (_event, from: string, to: string) =>
    dbApi.notes.renameTag(from, to),
  );

  ipcMain.handle('idState:read', () => dbApi.idState.read());
  ipcMain.handle('idState:write', (_event, state: IdGeneratorState) => {
    dbApi.idState.write(state);
  });
  ipcMain.handle('idState:flush', () => dbApi.idState.flush());

  ipcMain.handle('kv:read', (_event, key: string) => dbApi.kv.read(key));
  ipcMain.handle('kv:write', (_event, key: string, value: string) => dbApi.kv.write(key, value));
  ipcMain.handle('sync:remap', (_event, mapping: Record<number, number>) => dbApi.remapDevices(mapping));
  ipcMain.handle('sync:markForResync', async () => {
    await dbApi.notes.markForResync();
    await dbApi.assets.markForResync();
  });

  ipcMain.handle('assets:save', (_event, bytes: ArrayBuffer, noteId: NoteId) =>
    saveAssetBytes(bytes, noteId),
  );
  ipcMain.handle('assets:get', (_event, storageKey: string) => dbApi.assets.get(storageKey));
  ipcMain.handle('assets:listDirty', () => dbApi.assets.listDirty());
  ipcMain.handle('assets:list', () => dbApi.assets.list());
  ipcMain.handle('assets:applyRemote', (_event, asset: Asset) => dbApi.assets.applyRemote(asset));
  ipcMain.handle('assets:markClean', (_event, entries: Array<{ storageKey: string; version: number }>) =>
    dbApi.assets.markClean(entries),
  );
  ipcMain.handle('assets:read', (_event, storageKey: string) => {
    const bytes = readAssetBytes(storageKey);
    return bytes ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) : null;
  });
  ipcMain.handle('assets:write', (_event, storageKey: string, bytes: ArrayBuffer, noteId: NoteId) =>
    writeAssetFile(storageKey, new Uint8Array(bytes), noteId),
  );
  ipcMain.handle('assets:hardDelete', async (_event, storageKey: string) => {
    await dbApi.assets.hardDelete(storageKey);
    deleteAssetFile(storageKey);
  });
}
