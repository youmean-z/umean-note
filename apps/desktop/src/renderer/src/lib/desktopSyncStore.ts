import type {
  Asset,
  CreateNoteInput,
  Note,
  NoteId,
  SyncStore,
  UpdateNoteInput,
} from '@umean-note/shared';

/** Renderer sync store. No-ops are avoided: returns null when IPC is missing. */
export function createDesktopSyncStore(): SyncStore | null {
  if (typeof window === 'undefined' || typeof window.umeanNote?.kv?.read !== 'function') {
    return null;
  }
  const bridge = window.umeanNote;
  return {
    readKv: (key) => bridge.kv.read(key),
    writeKv: (key, value) => bridge.kv.write(key, value),
    listNotes: () => bridge.notes.list({ includeDeleted: true }),
    getNote: (id) => bridge.notes.get(id, { includeDeleted: true }),
    insertNote: (input: CreateNoteInput) => bridge.notes.create(input),
    updateNote: (id: NoteId, patch: UpdateNoteInput) => bridge.notes.update(id, patch),
    applyRemoteNote: (note: Note) => bridge.notes.applyRemote(note),
    markNoteClean: (id, version) => bridge.notes.markClean([{ id, version }]),
    markForResync: () => bridge.sync.markForResync(),
    remapDevices: async (mapping) => {
      await bridge.sync.remap(mapping);
    },
    listDirtyAssets: () => bridge.assets.listDirty(),
    listAssets: () => bridge.assets.list(),
    getAsset: (storageKey) => bridge.assets.get(storageKey),
    applyRemoteAsset: (asset: Asset) => bridge.assets.applyRemote(asset),
    markAssetClean: (storageKey, version) =>
      bridge.assets.markClean([{ storageKey, version }]),
    readAssetBytes: async (storageKey) => {
      const bytes = await bridge.assets.read(storageKey);
      return bytes ? new Uint8Array(bytes) : null;
    },
    writeAssetFile: async (storageKey, bytes, noteId) => {
      const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      await bridge.assets.write(storageKey, copy, noteId);
    },
    hardDeleteAsset: (storageKey) => bridge.assets.hardDelete(storageKey),
  };
}
