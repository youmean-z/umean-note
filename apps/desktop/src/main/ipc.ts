import { ipcMain } from 'electron';
import type {
  CreateNoteInput,
  IdGeneratorState,
  ListNotesOptions,
  NoteId,
  UpdateNoteInput,
} from '@umean-note/shared';
import { saveAssetBytes } from './assets';
import { dbApi } from './db';

export function registerDbIpc(): void {
  ipcMain.handle('notes:list', (_event, options?: ListNotesOptions) => dbApi.notes.list(options));
  ipcMain.handle('notes:get', (_event, id: NoteId) => dbApi.notes.get(id));
  ipcMain.handle('notes:create', (_event, input?: CreateNoteInput) => dbApi.notes.create(input));
  ipcMain.handle('notes:update', (_event, id: NoteId, patch: UpdateNoteInput) =>
    dbApi.notes.update(id, patch),
  );
  ipcMain.handle('notes:remove', (_event, id: NoteId) => dbApi.notes.remove(id));
  ipcMain.handle('notes:listDirty', () => dbApi.notes.listDirty());
  ipcMain.handle('notes:markClean', (_event, ids: NoteId[]) => dbApi.notes.markClean(ids));

  ipcMain.handle('idState:read', () => dbApi.idState.read());
  ipcMain.handle('idState:write', (_event, state: IdGeneratorState) => {
    dbApi.idState.write(state);
  });
  ipcMain.handle('idState:flush', () => dbApi.idState.flush());

  ipcMain.handle('assets:save', (_event, bytes: ArrayBuffer, noteId: NoteId) =>
    saveAssetBytes(bytes, noteId),
  );
}
